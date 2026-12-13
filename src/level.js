// Procedural level layout. All z values are negative (the squad marches towards -Z).
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LANES = [[-6, -2], [-2, 2], [2, 6]];

export function buildLevel(L) {
  const r = mulberry32(L * 7919 + 17);
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const d = { start: 3, gates: [], hordes: [], lanes: [], pickups: [], barriers: [], boss: null };
  let z = -22;

  let firstGate = true;
  const gatePair = () => {
    const good = [
      { op: '+', v: ri(4, 8) + L * 2 },
      { op: 'x', v: 2 },
      { op: '+', v: ri(10, 14) + L * 3 },
    ];
    const bad = [{ op: '-', v: ri(3, 6) + L * 2 }, { op: '÷', v: 2 }];
    const a = good[ri(0, good.length - 1)];
    let b;
    do {
      b = !firstGate && r() < 0.3 + Math.min(0.2, L * 0.03) ? bad[ri(0, bad.length - 1)] : good[ri(0, good.length - 1)];
    } while (b.op === a.op && b.v === a.v);
    const flip = r() < 0.5;
    d.gates.push({ z, left: flip ? a : b, right: flip ? b : a });
    firstGate = false;
  };

  const horde = (cols, rows, x0, x1, tough) => {
    d.hordes.push({ z, cols, rows, x0, x1, tough, spacing: 0.75 });
    z -= rows * 0.75;
  };

  const lanes = () => {
    const z0 = z, len = 46, z1 = z0 - len;
    const sides = r() < 0.5 ? ['boards', 'horde', 'crates'] : ['crates', 'horde', 'boards'];
    sides.forEach((kind, i) => {
      const [a, b] = LANES[i];
      const cx = (a + b) / 2;
      if (kind === 'boards') {
        const v = L >= 4 ? 2 : 1;
        d.barriers.push({ x0: a, x1: b, z: z0, hp: ri(1, 6) + L * 3 });
        for (let k = 0; k < 12; k++) d.pickups.push({ x: cx, z: z0 - 5 - k * 3.2, op: '+', v, color: 'blue' });
      } else if (kind === 'crates') {
        const v = 20 + L * 10;
        const n = 4;
        d.barriers.push({ x0: a, x1: b, z: z0, hp: Math.round(v * n * (1.2 + L * 0.15)) });
        for (let k = 0; k < n; k++) d.pickups.push({ x: cx, z: z0 - 8 - k * 5, op: '+', v, color: 'yellow' });
      } else {
        // centre: a packed horde waiting inside the lane, x2 reward at the end
        d.hordes.push({ z: z0 - 3, cols: 5, rows: 16 + L * 3, x0: a + 0.35, x1: b - 0.35, tough: Math.min(0.3, L * 0.04), spacing: 0.6, lane: { zMax: z0 - 0.4 } });
        d.pickups.push({ x: cx, z: z1 + 4, op: 'x', v: 2, color: 'green' });
      }
    });
    d.lanes.push({ z0, z1 });
    z = z1;
  };

  gatePair();
  z -= 24;
  horde(10, Math.min(3 + L, 12), -4.5, 4.5, 0);
  z -= 16;
  gatePair();
  z -= 18;
  lanes();
  z -= 14;
  gatePair();
  z -= 22;
  horde(12, Math.min(5 + Math.round(L * 1.5), 30), -5.2, 5.2, Math.min(0.4, 0.06 * L));
  z -= 16;
  if (L >= 3) {
    gatePair();
    z -= 18;
    lanes();
    z -= 14;
  }
  gatePair();
  z -= 34;
  d.boss = { z, hp: 500 + L * 650, arenaStop: z + 24 };
  d.end = z - 10;
  return d;
}
