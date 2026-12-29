// Abyss Glass Curling core logic: physics, rules, AI shot search.
// Shared by the browser game and the Node test suite. No network, no deps.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AbyssGlassCurling = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HOUSE = { x: 905, y: 418, r: 152 };
  const HACK = { x: 168, y: 418 };
  const SHEET = { x0: 72, y0: 118, x1: 1078, y1: 718 };
  const HOG_FAR = 620;          // far hog line: stone must cross it to stay
  const BACK_LINE = HOUSE.x + HOUSE.r + 14;
  const STONE_R = 24;
  const FRICTION = 52;          // px/s^2 on standard ice
  const CURL_ACCEL = 15;        // max lateral accel as the stone slows

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function cloneStones(stones) { return stones.map(s => ({ ...s })); }

  // One physics step. stones: [{x,y,vx,vy,team,spin,moving}]
  // opts: {ice (friction multiplier), sweepingId}
  function step(stones, dt, opts) {
    opts = opts || {};
    const ice = opts.ice || 1;
    for (const s of stones) {
      const sp = Math.hypot(s.vx, s.vy);
      if (sp <= 0) continue;
      const sweeping = opts.sweepingId === s.id;
      // curl grows as the stone slows: the break comes late
      const slow = Math.max(0, Math.min(1, 1 - sp / 620));
      const curl = (s.spin || 0) * CURL_ACCEL * slow * (sweeping ? 0.12 : 1);
      const px = -s.vy / sp, py = s.vx / sp; // spin +1 curls right (+y on screen)
      s.vx += px * curl * dt;
      s.vy += py * curl * dt;
      const dec = FRICTION * ice * (sweeping ? 0.55 : 1) * dt;
      const nsp = Math.hypot(s.vx, s.vy);
      if (nsp <= dec || nsp < 4) { s.vx = 0; s.vy = 0; }
      else { const k = (nsp - dec) / nsp; s.vx *= k; s.vy *= k; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    // collisions: equal mass, near-elastic, momentum visibly transfers
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const min = STONE_R * 2;
        if (d >= min) continue;
        if (d < 0.001) { dx = 1; dy = 0; d = 1; }
        const nx = dx / d, ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
        const along = rvx * nx + rvy * ny;
        if (along < 0) {
          const rest = 0.94;
          const imp = -(1 + rest) / 2 * along;
          a.vx -= imp * nx; a.vy -= imp * ny;
          b.vx += imp * nx; b.vy += imp * ny;
          a.hit = b.hit = true;
        }
      }
    }
  }

  function anyMoving(stones) {
    return stones.some(s => Math.hypot(s.vx, s.vy) > 0.5);
  }

  // Simulate a delivery to rest. Returns final stones (clones).
  function simulate(stones, shot, opts) {
    opts = opts || {};
    const sim = cloneStones(stones);
    const s = {
      id: shot.id != null ? shot.id : 999, team: shot.team,
      x: HACK.x, y: HACK.y,
      vx: Math.cos(shot.angle) * shot.speed,
      vy: Math.sin(shot.angle) * shot.speed,
      spin: shot.spin || 0,
    };
    sim.push(s);
    let t = 0;
    while (anyMoving(sim) && t < 30) {
      step(sim, 1 / 120, { ice: opts.ice || 1, sweepingId: opts.sweep ? s.id : null });
      t += 1 / 120;
      prune(sim);
    }
    return sim;
  }

  // Stones out of play: sides, past the back line.
  function prune(stones) {
    for (let i = stones.length - 1; i >= 0; i--) {
      const s = stones[i];
      if (s.y < SHEET.y0 - 6 || s.y > SHEET.y1 + 6 || s.x > BACK_LINE + STONE_R) {
        stones.splice(i, 1);
      }
    }
  }

  function inHouse(s) { return dist(s, HOUSE) <= HOUSE.r + STONE_R; }
  function inFGZ(s) {
    return s.x > HOG_FAR && s.x < HOUSE.x - HOUSE.r && !inHouse(s) &&
      s.y > SHEET.y0 && s.y < SHEET.y1;
  }

  // Scoring: only the team with shot rock scores, one per stone
  // closer than the opponent's best.
  function scoreEnd(stones) {
    const inH = stones.filter(inHouse)
      .map(s => ({ team: s.team, d: dist(s, HOUSE) }))
      .sort((a, b) => a.d - b.d);
    if (!inH.length) return { team: null, points: 0 };
    const team = inH[0].team;
    const oppBest = (inH.find(s => s.team !== team) || { d: Infinity }).d;
    const points = inH.filter(s => s.team === team && s.d < oppBest).length;
    return { team, points };
  }

  function shotRock(stones) {
    const inH = stones.filter(inHouse).sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
    return inH[0] || null;
  }

  // Free-guard zone + no-tick ruling for the first five stones of an end.
  // before/after: stone arrays; deliveredId: the stone just thrown.
  function applyFGZ(before, after, deliveredId, thrownCount) {
    if (thrownCount > 5) return { stones: after, violation: null };
    const delivered = after.find(s => s.id === deliveredId);
    if (!delivered) return { stones: after, violation: null };
    for (const b of before) {
      if (b.team === delivered.team || !inFGZ(b)) continue;
      const a = after.find(s => s.id === b.id);
      const onCentre = Math.abs(b.y - HOUSE.y) <= STONE_R;
      if (!a) {
        // guard removed: restore it, remove the delivered stone
        return {
          stones: after.filter(s => s.id !== deliveredId).concat([{ ...b, vx: 0, vy: 0 }]),
          violation: 'free-guard',
        };
      }
      if (onCentre && dist(a, b) > 2) {
        // no-tick: centre-line guard moved
        a.x = b.x; a.y = b.y; a.vx = 0; a.vy = 0;
        return { stones: after.filter(s => s.id !== deliveredId), violation: 'no-tick' };
      }
    }
    return { stones: after, violation: null };
  }

  // Weight needed to stop at a given x on this ice (no curl, no sweep).
  function speedForX(x, ice) {
    const d = Math.max(10, x - HACK.x);
    return Math.sqrt(2 * FRICTION * (ice || 1) * d);
  }

  // AI / preset shot search: try a fan of deliveries, keep the best
  // by an objective that depends on the called shot.
  function searchShot(stones, team, call, opts) {
    opts = opts || {};
    const ice = opts.ice || 1;
    const opp = team === 'you' ? 'rival' : 'you';
    const target = opts.target || null;
    let best = null;
    const baseAngle = target
      ? Math.atan2(target.y - HACK.y, target.x - HACK.x) : 0;
    const baseSpeed = target
      ? speedForX(target.x + (call === 'takeout' ? 260 : 0), ice)
      : speedForX(HOUSE.x, ice);
    for (let da = -0.055; da <= 0.055; da += 0.011) {
      for (let ds = -46; ds <= 46; ds += 11.5) {
        for (const spin of [-1, 1]) {
          const shot = { team, angle: baseAngle + da, speed: baseSpeed + ds, spin, id: 999 };
          const end = simulate(stones, shot, { ice });
          const mine = end.find(s => s.id === 999);
          let value = -Infinity;
          const sc = scoreEnd(end);
          const myPts = sc.team === team ? sc.points : 0;
          const oppPts = sc.team === opp ? sc.points : 0;
          if (call === 'draw') {
            value = myPts * 300 - oppPts * 260 -
              (mine ? dist(mine, HOUSE) : 900);
          } else if (call === 'guard') {
            const gx = HOUSE.x - HOUSE.r - 95;
            value = (mine && inFGZ(mine) ? 500 : 0) - oppPts * 200 -
              (mine ? Math.abs(mine.x - gx) + Math.abs(mine.y - HOUSE.y) * 0.6 : 900);
          } else if (call === 'takeout') {
            const oppIn = end.filter(s => s.team === opp && inHouse(s)).length;
            const oppBefore = stones.filter(s => s.team === opp && inHouse(s)).length;
            value = (oppBefore - oppIn) * 420 + myPts * 160 - oppPts * 220 +
              (mine && inHouse(mine) ? 90 : 0);
          } else if (call === 'freeze') {
            const t = target || shotRock(stones);
            value = myPts * 260 - oppPts * 200 -
              (mine && t ? Math.abs(dist(mine, t) - STONE_R * 2) : 900);
          }
          if (!best || value > best.value) best = { ...shot, value, call };
        }
      }
    }
    return best;
  }

  // AI skip decision from the state of the house.
  function chooseCall(stones, team, ctx) {
    ctx = ctx || {};
    const opp = team === 'you' ? 'rival' : 'you';
    const shot = shotRock(stones);
    const thrown = ctx.thrown || 0;
    const lastStone = thrown >= 15;
    if (!shot) return thrown < 4 ? 'guard' : 'draw';
    if (shot.team === team) {
      // sitting shot: protect it early, add another late
      const guards = stones.filter(s => s.team === team && inFGZ(s)).length;
      if (!guards && thrown < 10) return 'guard';
      return 'draw';
    }
    // opponent has shot rock
    const guarded = stones.some(s => s.team === opp && inFGZ(s) &&
      Math.abs(s.y - HOUSE.y) < 70);
    if (guarded && thrown >= 5) return 'freeze';
    if (lastStone && ctx.hammer === team) return 'draw';
    return thrown >= 5 ? 'takeout' : 'draw';
  }

  const CHALLENGES = [
    { name: 'Draw to the Button', goal: 'Finish closest to the button.',
      setup: [{ team: 'rival', x: 952, y: 478 }],
      test: (end) => { const s = shotRock(end); return !!s && s.team === 'you'; } },
    { name: 'Set the Guard', goal: 'Stop a guard in front of the house.',
      setup: [{ team: 'you', x: 890, y: 400 }],
      test: (end) => end.some(s => s.team === 'you' && inFGZ(s)) },
    { name: 'Takeout', goal: 'Remove the rival stone from the house.',
      setup: [{ team: 'rival', x: 905, y: 418 }],
      test: (end) => !end.some(s => s.team === 'rival' && inHouse(s)) },
    { name: 'Freeze', goal: 'Stop touching the rival shot rock.',
      setup: [{ team: 'rival', x: 918, y: 452 }],
      test: (end) => {
        const r = end.find(s => s.team === 'rival');
        const m = end.filter(s => s.team === 'you')
          .sort((a, b) => dist(a, r) - dist(b, r))[0];
        return !!r && !!m && dist(m, r) <= STONE_R * 2 + 14 && inHouse(m);
      } },
    { name: 'Double Takeout', goal: 'Clear both rival stones out.',
      setup: [{ team: 'rival', x: 880, y: 392 }, { team: 'rival', x: 934, y: 446 }],
      test: (end) => !end.some(s => s.team === 'rival' && inHouse(s)) },
    { name: 'Hammer Steal', goal: 'Steal the end: finish with shot rock.',
      setup: [{ team: 'rival', x: 884, y: 446 }, { team: 'rival', x: 948, y: 386 },
              { team: 'you', x: 800, y: 418 }],
      test: (end) => { const s = shotRock(end); return !!s && s.team === 'you'; } },
  ];

  return {
    HOUSE, HACK, SHEET, HOG_FAR, BACK_LINE, STONE_R, FRICTION,
    dist, step, simulate, prune, anyMoving, inHouse, inFGZ,
    scoreEnd, shotRock, applyFGZ, speedForX, searchShot, chooseCall,
    CHALLENGES, cloneStones,
  };
});
