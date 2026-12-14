// Procedural level layout. All z values are negative (the squad marches towards -Z).
// Each level is a random sequence of sections drawn from a pool, seeded by the level number,
// so a level is the same on retry but levels differ from each other.
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LANES = [[-6, -2], [-2, 2], [2, 6]];

// New elements are introduced one at a time: on its first level an element always appears in its simplest
// form, the level after brings variations, then the next one is introduced. (Levels 1-4 each bring a new boss.)
export const UNLOCKS = [
  { key: 'saws', level: 3, name: 'SAW BLADES' },
  { key: 'wall', level: 5, name: 'TROTRO WALLS' },
  { key: 'turrets', level: 7, name: 'SLINGSHOT TOWERS' },
  { key: 'barrels', level: 9, name: 'PALM-OIL DRUMS' },
  { key: 'brutes', level: 11, name: 'COCKROACHES' },
  { key: 'spikes', level: 13, name: 'SPIKE TRAPS' },
  { key: 'grow', level: 15, name: 'SHOOT GATES TO GROW THEM' },
  { key: 'bigGates', level: 17, name: '3-WAY GATES' },
  { key: 'cycle', level: 19, name: 'SWAPPING GATES' },
];
const UNLOCK_AT = Object.fromEntries(UNLOCKS.map((u) => [u.key, u.level]));

export const BOSS_KINDS = ['sasabonsam', 'tank', 'ananse', 'bull'];

// Ghana-themed weapons (same fire rates as before): bullet colour, gun colour / length, projectile shape
export const WEAPONS = [
  { name: 'SLINGSHOT', rate: 1.0, bullet: [0.62, 0.6, 0.58], gun: 0x8a5a2a, len: 0.3, shape: 'pebble', icon: '🪨' },
  { name: 'PURE WATER', rate: 1.6, bullet: [0.75, 0.9, 1.0], gun: 0x2f8fd0, len: 0.34, shape: 'sachet', icon: '💧' },
  { name: 'COCOA CANNON', rate: 2.4, bullet: [0.95, 0.6, 0.15], gun: 0x6b3f1f, len: 0.55, shape: 'pod', icon: '🍫' },
  { name: 'KENTE BEAM', rate: 3.3, bullet: [1.0, 0.82, 0.1], gun: 0xf2c418, len: 0.5, shape: 'beam', icon: '✨' },
];

// places in Ghana: sky / ground / road colours and which roadside props to use (see ghana.js)
export const THEMES = [
  { name: 'accra', title: 'ACCRA', sky: 0xf3dcb4, ground: 0xb4653a, road: 0x6f6b68 },
  { name: 'kumasi', title: 'KUMASI MARKET', sky: 0xf2e2c4, ground: 0xa85c34, road: 0x77716c },
  { name: 'savanna', title: 'NORTHERN SAVANNA', sky: 0xf6dfae, ground: 0xd4ac68, road: 0xb07a4a },
  { name: 'kakum', title: 'KAKUM FOREST', sky: 0xcfe2d0, ground: 0x41733a, road: 0x9a6a46 },
  { name: 'coast', title: 'THE COAST', sky: 0xc6e6f2, ground: 0xefd9a8, road: 0x8f8c88 },
];

// level: the level number (place, boss order, layout seed). D: difficulty (float, see difficultyFor in main.js);
// enemy counts, HP and which obstacles appear scale with D, so a weaker player gets an easier level.
export function buildLevel(level, D = level) {
  const L = Math.max(1, Math.round(D)); // whole-number difficulty for counts and unlocks
  const r = mulberry32(level * 7919 + 17);
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

  const d = {
    start: 2 + L, gates: [], hordes: [], lanes: [], pickups: [], barriers: [], boss: null,
    saws: [], spikes: [], turrets: [], barrels: [],
    theme: level === 1 ? 0 : (level - 1 + ri(0, THEMES.length - 1)) % THEMES.length,
  };
  let z = -22;
  let weaponTier = 1; // next weapon handed out in this level
  const has = (k) => level >= UNLOCK_AT[k]; // unlocked
  const isNew = (k) => level === UNLOCK_AT[k]; // introduced in this level: always shown, simplest form
  const varied = (k) => level > UNLOCK_AT[k]; // variations (more of it, faster) from the next level on
  d.newElement = UNLOCKS.find((u) => u.level === level)?.name || null;

  // ---- gates: 2 or 3 options across the road ----
  let firstGate = true;
  const goodOps = () => {
    const g = [{ op: '+', v: ri(4, 8) + L * 2 }, { op: 'x', v: 2 }, { op: '+', v: ri(10, 14) + L * 3 }];
    if (varied('bigGates') && L >= 4 && r() < 0.25) g.push({ op: 'x', v: 3 });
    return g;
  };
  const badOps = () => [{ op: '-', v: ri(3, 6) + L * 2 }, { op: '÷', v: 2 }, { op: '-', v: ri(8, 14) + L * 3 }];
  const gates = () => {
    const n = !firstGate && has('bigGates') && (isNew('bigGates') || r() < 0.35) ? 3 : 2;
    const opts = [];
    const good = goodOps(), bad = badOps();
    opts.push(pick(good));
    while (opts.length < n) {
      const o = !firstGate && r() < 0.3 + Math.min(0.2, L * 0.03) ? pick(bad) : pick(good);
      if (!opts.some((p) => p.op === o.op && p.v === o.v)) opts.push(o);
    }
    const gate = { z, options: shuffle(opts) };
    // variants: shoot the gate to raise its +/- values, or options that keep swapping places
    if (!firstGate && has('grow') && r() < (isNew('grow') ? 0.6 : 0.3) && opts.some((o) => o.op === '+' || o.op === '-')) gate.grow = true;
    else if (!firstGate && has('cycle') && r() < (isNew('cycle') ? 0.5 : 0.3)) gate.cycle = true;
    d.gates.push(gate);
    firstGate = false;
    z -= 20;
  };

  // ---- hordes in different shapes ----
  const horde = (big) => {
    const rows = big ? Math.min(4 + L, 24) : Math.min(2 + Math.ceil(L / 2), 8);
    const tough = big ? Math.min(0.4, 0.06 * L) : Math.min(0.2, 0.03 * L);
    const shape = L === 1 && !big ? 'block' : pick(['block', 'block', 'wedge', 'split', 'side', 'scatter', 'column']);
    const h = { z, shape, rows, tough, spacing: 0.75, x0: -5.2, x1: 5.2, cols: big ? 12 : 10 };
    if (shape === 'side') { const left = r() < 0.5; h.x0 = left ? -5.4 : 0.6; h.x1 = left ? -0.6 : 5.4; h.cols = 6; h.rows = Math.round(rows * 1.6); }
    if (shape === 'column') { const c = pick([-3.5, 0, 3.5]); h.x0 = c - 1.6; h.x1 = c + 1.6; h.cols = 5; h.rows = Math.round(rows * 2); }
    if (shape === 'scatter') h.rows = Math.round(rows * 1.4);
    // occasionally a few brutes (very tough, big) lead the horde
    h.brutes = big && has('brutes') && (isNew('brutes') || r() < 0.5) ? (varied('brutes') ? ri(1, Math.min(4, 1 + Math.floor(L / 2))) : 1) : 0;
    d.hordes.push(h);
    // explosive barrels hidden in bigger hordes: shoot them to blow up the enemies around them
    if (big && has('barrels')) {
      const n = varied('barrels') ? ri(1, 3) : 2;
      for (let i = 0; i < n; i++) d.barrels.push({ x: h.x0 + r() * (h.x1 - h.x0), z: h.z - (0.3 + r() * 0.6) * h.rows * h.spacing });
    }
    z -= h.rows * h.spacing + 18;
  };

  // ---- lane section: walls split the road, each lane has different content ----
  const crateReward = () => 20 + L * 10;
  const lanes = () => {
    const z0 = z, len = 46, z1 = z0 - len;
    const pool = ['boards', 'crates', 'horde', 'weapon'];
    // always at least one "safe" lane, the rest random
    const kinds = shuffle([pick(['boards', 'boards', 'weapon']), ...shuffle(pool.slice()).slice(0, 2)]);
    kinds.forEach((kind, i) => {
      const [a, b] = LANES[i];
      const cx = (a + b) / 2;
      if (kind === 'boards') {
        const v = L >= 4 ? 2 : 1;
        d.barriers.push({ x0: a, x1: b, z: z0, hp: ri(1, 6) + L * 3 });
        const n = ri(9, 13);
        for (let k = 0; k < n; k++) d.pickups.push({ x: cx, z: z0 - 5 - k * 3.2, op: '+', v, color: 'blue' });
      } else if (kind === 'crates') {
        const v = crateReward();
        const n = ri(3, 5);
        d.barriers.push({ x0: a, x1: b, z: z0, hp: Math.round(v * n * (1.2 + L * 0.15)) });
        for (let k = 0; k < n; k++) d.pickups.push({ x: cx, z: z0 - 8 - k * 5, op: '+', v, color: 'yellow' });
      } else if (kind === 'weapon') {
        d.barriers.push({ x0: a, x1: b, z: z0, hp: 40 + L * 35, weapon: Math.min(3, weaponTier++) });
        for (let k = 0; k < 5; k++) d.pickups.push({ x: cx, z: z0 - 8 - k * 3.2, op: '+', v: 1, color: 'blue' });
      } else {
        d.hordes.push({ z: z0 - 3, shape: 'block', cols: 5, rows: 16 + L * 3, x0: a + 0.35, x1: b - 0.35, tough: Math.min(0.3, L * 0.04), spacing: 0.6, lane: { zMax: z0 - 0.4 }, brutes: 0 });
        d.pickups.push({ x: cx, z: z1 + 4, op: 'x', v: 2, color: 'green' });
      }
    });
    d.lanes.push({ z0, z1 });
    z = z1 - 16;
  };

  // ---- full-width wall: three segments with different HP, the cheap one hides nothing ----
  const wall = () => {
    // first wall ever: softer, and the cheap segment is in the middle where the squad usually walks
    const hps = isNew('wall') ? [25 + L * 12, 8 + L * 4, 15 + L * 7] : shuffle([10 + L * 6, 60 + L * 40, 25 + L * 15]);
    if (isNew('wall') && r() < 0.5) hps.reverse();
    const best = hps.indexOf(Math.max(...hps));
    LANES.forEach(([a, b], i) => {
      d.barriers.push({ x0: a, x1: b, z, hp: hps[i] });
      if (i === best) d.pickups.push({ x: (a + b) / 2, z: z - 4, op: 'x', v: 2, color: 'green' });
    });
    z -= 22;
  };

  // ---- weapon crate on the open road: shoot it open to upgrade ----
  const weaponCrate = () => {
    const x = pick([-3.6, 0, 3.6]);
    d.barriers.push({ x0: x - 1.5, x1: x + 1.5, z, hp: 30 + L * 30, weapon: Math.min(3, weaponTier++), optional: true });
    z -= 20;
  };

  // ---- saw blades sliding across the road ----
  const saws = () => {
    const n = varied('saws') && L >= 3 && r() < 0.5 ? 2 : 1;
    for (let k = 0; k < n; k++) d.saws.push({ z: z - k * 6, phase: r() * 6.28, speed: (isNew('saws') ? 1.0 : 1.2 + r() * 0.6) + Math.min(0.6, L * 0.05) });
    z -= 16 + (n - 1) * 6;
  };

  // ---- spike traps popping up in one or two lanes (at least one lane stays safe) ----
  const spikes = () => {
    const rows = varied('spikes') && L >= 5 && r() < 0.5 ? 2 : 1;
    for (let k = 0; k < rows; k++) {
      const covered = shuffle([0, 1, 2]).slice(0, varied('spikes') && r() < 0.5 ? 2 : 1);
      d.spikes.push({ z: z - k * 8, len: 4, lanes: covered, period: 2.6, phase: r() * 2.6 });
    }
    z -= 14 + (rows - 1) * 8;
  };

  // ---- enemy turrets that shoot at the squad until destroyed ----
  const turrets = () => {
    const n = varied('turrets') && L >= 4 ? 2 : 1;
    shuffle([-3.8, 0, 3.8]).slice(0, n).forEach((x, k) => d.turrets.push({ x, z: z - k * 4, hp: 25 + L * 25 }));
    z -= 20 + (n - 1) * 4;
  };

  // ---- assemble ----
  gates();
  z -= 4;
  horde(false);
  const middle = ['lanes', 'gates', 'weapon', 'horde', 'gates'];
  // longer levels as the difficulty rises
  if (L >= 2) middle.push(pick(varied('wall') ? ['wall', 'horde', 'weapon'] : ['horde', 'weapon']));
  if (L >= 3) middle.push('lanes', 'gates');
  if (L >= 5) middle.push(pick(varied('wall') ? ['wall', 'horde'] : ['horde', 'gates']));
  // obstacles: a newly introduced one is always there, otherwise random picks from the unlocked ones
  const extras = ['saws', 'turrets', 'spikes'].filter(has);
  const fresh = ['saws', 'wall', 'turrets', 'spikes'].find(isNew);
  if (fresh && !middle.includes(fresh)) middle.push(fresh);
  const others = extras.filter((k) => k !== fresh);
  if (others.length) {
    if (!fresh) middle.push(pick(others));
    if (level >= 6 && L >= 3) middle.push(pick(others));
  }
  // shuffle but never two identical sections in a row
  let seq;
  for (let tries = 0; tries < 20; tries++) {
    seq = shuffle(middle.slice());
    if (seq.every((s, i) => i === 0 || s !== seq[i - 1])) break;
  }
  for (const s of seq) {
    if (s === 'gates') gates();
    else if (s === 'horde') horde(true);
    else if (s === 'lanes') lanes();
    else if (s === 'wall') wall();
    else if (s === 'weapon') weaponCrate();
    else if (s === 'saws') saws();
    else if (s === 'spikes') spikes();
    else if (s === 'turrets') turrets();
  }
  gates();
  z -= 14;

  // boss: levels 1-4 introduce each type once, afterwards every block of 4 levels has all 4 in random order
  let kind;
  if (level <= 4) kind = BOSS_KINDS[level - 1];
  else {
    const rc = mulberry32(Math.floor((level - 1) / 4) * 31 + 7);
    const order = BOSS_KINDS.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rc() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    kind = order[(level - 1) % 4];
  }
  const looks = {
    sasabonsam: [0x3a2a22, 0x2a2a2e, 0x4a3020],
    tank: [0x5d6b3a, 0x6b6f78, 0x8a6a3a, 0x3d4f6b],
    ananse: [0x3a2a1e, 0x2a2420, 0x4a321e],
    bull: [0x5a3424, 0x2f2f35, 0x7a5a3a],
  }[kind];
  const hpMul = { sasabonsam: 1, tank: 0.9, ananse: 0.85, bull: 0.9 }[kind];
  d.boss = {
    kind, z, hp: Math.round((700 + D * 950) * (1 + Math.max(0, D - 2) * 0.1) * hpMul * (0.9 + r() * 0.3)), arenaStop: z + 24,
    color: level <= 4 ? looks[0] : pick(looks), scale: 1.05 + r() * 0.3, speed: 1.8 + r() * 1.0,
  };
  d.end = z - 10;
  return d;
}
