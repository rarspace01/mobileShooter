// Boss types. Each one has its own model and attack pattern; every attack is telegraphed with a
// danger zone on the ground so the player can steer out of it.
import * as THREE from 'three';
import { makeSasabonsam, makeTank, makeAnanse, makeBull } from './models.js';


export const BOSS_NAMES = { sasabonsam: 'SASABONSAM', tank: 'IRON TANK', ananse: 'KWAKU ANANSE', bull: 'RAMPAGE BULL' };

export function createBoss(def, api) {
  const kind = def.kind || 'sasabonsam';
  const scale = def.scale;
  const obj = kind === 'tank' ? makeTank({ color: def.color })
    : kind === 'ananse' ? makeAnanse({ color: def.color })
      : kind === 'bull' ? makeBull({ color: def.color })
        : makeSasabonsam({ color: def.color });
  obj.scale.setScalar(scale);
  obj.position.set(0, 0, def.z);
  api.group.add(obj);
  const u = obj.userData;

  const boss = {
    kind, name: BOSS_NAMES[kind], obj,
    x: 0, z: def.z, hp: def.hp, maxHp: def.hp,
    active: false, dead: false, flashT: 0, deathT: 0, t: 0,
    halfWidth: { sasabonsam: 1.3, tank: 1.6, ananse: 1.6, bull: 1.3 }[kind] * scale,
    barHeight: { sasabonsam: 6.4, tank: 4.2, ananse: 4.4, bull: 4.6 }[kind] * scale,
  };
  const sq = () => api.G.squad;
  const L = () => api.G.D;
  const rage = () => (boss.hp / boss.maxHp < 0.4 ? 1 : 0); // faster / extra attacks when hurt
  // difficulty pacing: at low difficulty bosses move and attack slower, warn longer and hit softer
  const k = THREE.MathUtils.clamp((api.G.D - 1) / 5, 0, 1);
  const pace = 0.6 + 0.4 * k; // speed of movement and attacks
  const warn = 1 + 0.5 * (1 - k); // how long attacks are marked on the ground
  const BOSS_HIT = 0.3 + 0.2 * k; // share of the squad one hit can take at most
  let strafe = 0; // phase of side-to-side movement

  // ---------------- SASABONSAM: drops from the trees, shockwave stomps with one safe gap, throws rocks ----------------
  let slam = null, attackT = 1.0, throwNext = false, drop = null;
  if (kind === 'sasabonsam') obj.visible = false; // hiding up in the trees until the fight starts
  function brute(dt) {
    const s = sq();
    const holdZ = s.z - 11;
    if (!drop) { drop = { y: 18, vy: 0, landed: false }; boss.z = holdZ; boss.x = s.x; obj.visible = true; }
    if (!drop.landed) {
      drop.vy -= 40 * dt; drop.y += drop.vy * dt;
      u.armL.rotation.x = u.armR.rotation.x = -2.6; // arms up while falling
      if (drop.y <= 0) {
        drop.y = 0; drop.landed = true;
        api.shake(0.6); api.sfx.boom();
        api.burst(boss.x, 0.3, boss.z, 24, 0.55, 0.42, 0.3, 9);
        u.armL.rotation.x = u.armR.rotation.x = 0;
      }
      obj.position.y = drop.y;
      return;
    }
    if (!slam) boss.x += (s.x - boss.x) * Math.min(1, dt * 1.6 * pace);
    if (boss.z < holdZ - 0.2) {
      boss.z += Math.min(holdZ - boss.z, def.speed * 2.2 * dt);
      boss.t += dt * 6;
      u.legL.rotation.x = Math.sin(boss.t) * 0.5;
      u.legR.rotation.x = -Math.sin(boss.t) * 0.5;
      u.armL.rotation.x = -Math.sin(boss.t) * 0.4;
      u.armR.rotation.x = Math.sin(boss.t) * 0.4;
      u.body.position.y = Math.abs(Math.sin(boss.t)) * 0.12;
    } else {
      boss.z = holdZ;
      u.legL.rotation.x = u.legR.rotation.x = 0;
      u.body.position.y = 0;
    }
    if (slam) {
      slam.t += dt;
      const k = slam.t / slam.delay;
      // raise both arms during the warning, smash down at the end
      u.armL.rotation.x = u.armR.rotation.x = k < 1 ? -2.8 * Math.min(1, k * 1.6) : -2.8 + Math.min(1, (k - 1) * 6) * 2.8;
      if (slam.t > slam.delay + 0.35) slam = null;
      return;
    }
    attackT -= dt;
    if (attackT > 0) return;
    if (throwNext) {
      // boulder at the squad's current position
      attackT = (rage() ? 1.0 : 1.4) / pace;
      lob(boss.x + 0.9 * scale, 3.2 * scale, boss.z + 0.5, s.x, s.z - 0.3, 1.6, 1.1 * warn, 0x7a6a58, 0.45);
      u.armR.rotation.x = -2.6;
    } else {
      // shockwave across the whole road, except one gap away from the squad
      attackT = (rage() ? 1.1 : 1.6) / pace;
      const gaps = [-3.7, 0, 3.7].filter((g) => Math.abs(g - s.x) > 1.5); // a gap is wide enough for a full squad
      const gap = gaps[Math.floor(Math.random() * gaps.length)];
      const delay = (rage() ? 1.15 : 1.4) * warn;
      const z0 = s.z + s.rz + 0.6, z1 = s.z - s.rz - 0.6;
      slam = { t: 0, delay };
      for (const [x0, x1] of [[-6, gap - 2.3], [gap + 2.3, 6]]) {
        if (x1 - x0 < 0.2) continue;
        api.addZone({ x0, x1, z0, z1, delay });
      }
      api.anim((dt2) => {
        if (!slam || slam.t < delay) return !!slam;
        api.shake(0.45); api.sfx.boom();
        api.burst(boss.x, 0.3, boss.z + 2, 20, 0.85, 0.75, 0.55, 8);
        api.killInArea((x, z) => z < z0 && z > z1 && (x < gap - 2.3 || x > gap + 2.3), s.x, s.z, BOSS_HIT);
        return false;
      });
    }
    throwNext = !throwNext;
  }

  // ---------------- IRON TANK: keeps distance, strafes, shells the squad ----------------
  let fireT = 1.5;
  function tank(dt, time) {
    const s = sq();
    const targetZ = s.z - 17;
    boss.z += Math.sign(targetZ - boss.z) * Math.min(Math.abs(targetZ - boss.z), def.speed * 1.5 * pace * dt);
    strafe += dt * 0.55 * pace;
    boss.x = Math.sin(strafe) * 3.2;
    u.turret.rotation.y = Math.atan2(s.x - boss.x, s.z - boss.z);
    u.barrel.position.z += (0.6 - u.barrel.position.z) * Math.min(1, dt * 6);
    fireT -= dt;
    if (fireT <= 0) {
      fireT = (rage() ? 1.5 : 1.9) / pace;
      // enraged: a second shell to one side, so there is always a gap to dodge into
      const side = s.x > 2 ? -1 : s.x < -2 ? 1 : Math.random() < 0.5 ? -1 : 1;
      const targets = rage() ? [s.x, s.x + side * 3.4] : [s.x];
      for (const tx of targets) shell(tx, s.z - 0.3);
      u.barrel.position.z = 0.1; // recoil
      api.sfx.boom();
      api.burst(boss.x, 2.4 * scale, boss.z + 2.6 * scale, 6, 1, 0.7, 0.2, 3);
    }
  }
  function shell(tx, tz) {
    lob(boss.x, 2.3 * scale, boss.z + 2.5 * scale, tx, tz, 1.7, 1.2 * warn, 0x2b2b2b, 0.28);
  }
  // a projectile in an arc that lands on a telegraphed zone
  function lob(sx, sy, sz, tx, tz, r, delay, color, size, onHit, zoneColor) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), new THREE.MeshLambertMaterial({ color }));
    api.group.add(mesh);
    let t = 0;
    const zone = api.addZone({
      x: tx, z: tz, r, delay, color: zoneColor,
      onTrigger: onHit || ((inside) => {
        api.shake(0.3); api.sfx.boom();
        api.burst(tx, 0.4, tz, 16, 1, 0.55, 0.1, 7);
        api.killInArea(inside, tx, tz, BOSS_HIT);
      }),
    });
    api.anim((dt) => {
      t += dt;
      const k = Math.min(1, t / delay);
      mesh.position.set(sx + (tx - sx) * k, sy + Math.sin(k * Math.PI) * 6 * (1 - k * 0.3), sz + (tz - sz) * k);
      if (k >= 1 || zone.done) { api.group.remove(mesh); mesh.geometry.dispose(); return false; }
      return true;
    });
  }

  // ---------------- KWAKU ANANSE: scuttles side to side, shoots webs that slow the squad, sends spiderlings ----------------
  let summonT = 2.0, webT = 2.6;
  function ananse(dt, time) {
    const s = sq();
    const targetZ = s.z - 18;
    boss.z += Math.sign(targetZ - boss.z) * Math.min(Math.abs(targetZ - boss.z), 4 * pace * dt);
    const px = boss.x;
    strafe += dt * 0.7 * pace;
    boss.x = Math.sin(strafe) * 3;
    const speed = Math.abs(boss.x - px) / Math.max(dt, 1e-4);
    boss.t += dt * (4 + speed * 3);
    for (const l of u.legs) { // walking legs, alternating
      const ph = boss.t + (l.k % 2 ? Math.PI : 0) + (l.sx < 0 ? 0 : Math.PI / 2);
      l.hip.rotation.x = Math.sin(ph) * 0.3;
      l.leg.position.y = 0.3 + Math.max(0, Math.sin(ph)) * 0.15;
    }
    u.body.position.y = 1.6 + Math.sin(time * 3) * 0.06;
    summonT -= dt;
    u.eyeMat.color.setHex(summonT < 0.8 ? 0xffffff : 0xffd23a); // eyes flash before the spiderlings come
    if (summonT <= 0) {
      summonT = (rage() ? 3.2 : 4.5) / pace;
      const n = Math.round(6 + Math.min(12, L() * 2));
      for (let i = 0; i < n; i++) {
        const x = -4.8 + (i % 8) * (9.6 / 7) + (Math.random() - 0.5) * 0.3;
        api.spawnEnemy(x, boss.z + 2.2 + Math.floor(i / 8) * 0.8, 3);
      }
      api.burst(boss.x, 2 * scale, boss.z + 1, 16, 0.3, 0.22, 0.15, 6);
      api.sfx.hit();
    }
    webT -= dt;
    if (webT <= 0) {
      webT = (rage() ? 1.4 : 2.1) / pace;
      const tx = THREE.MathUtils.clamp(s.x + (Math.random() - 0.5) * 2, -5, 5), tz = s.z - 0.3;
      lob(boss.x, 2.0 * scale, boss.z + 1.8 * scale, tx, tz, 1.7, 1.1 * warn, 0xf4f4f0, 0.3, (inside) => {
        api.sfx.hit();
        webDecal(tx, tz);
        api.burst(tx, 0.4, tz, 12, 0.95, 0.95, 0.95, 5);
        if (api.killInArea(inside, tx, tz, BOSS_HIT)) api.web(2.5);
      }, 0xf4f4f0);
    }
  }
  // a sticky web left on the ground for a few seconds
  function webDecal(x, z) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 3.4), m);
      line.rotation.x = -Math.PI / 2; line.rotation.z = (i / 6) * Math.PI;
      g.add(line);
    }
    for (const r of [0.5, 1.0, 1.5]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.03, r + 0.03, 6), m);
      ring.rotation.x = -Math.PI / 2;
      g.add(ring);
    }
    g.position.set(x, 0.06, z);
    api.group.add(g);
    let t = 0;
    api.anim((dt) => {
      t += dt;
      m.opacity = 0.85 * Math.min(1, (3 - t) / 0.6);
      if (t > 3) { api.group.remove(g); g.traverse((o) => o.geometry && o.geometry.dispose()); m.dispose(); return false; }
      return true;
    });
  }

  // ---------------- RAMPAGE BULL: marks a lane, then charges through it ----------------
  const chargeSpeed = 28 * (0.7 + 0.3 * k);
  let bullState = 'approach', bullT = 0, chargeX = 0, hitDone = false;
  function bull(dt) {
    const s = sq();
    const homeZ = s.z - 20;
    const legs = u.legs;
    const gallop = (speed) => { boss.t += dt * speed; legs.forEach((l, i) => { l.rotation.x = Math.sin(boss.t + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * 0.7; }); };
    if (bullState === 'approach') {
      boss.z += Math.min(homeZ - boss.z, 13 * pace * dt);
      obj.rotation.y = 0;
      gallop(10);
      if (boss.z >= homeZ - 0.2) { bullState = 'aim'; bullT = (rage() ? 0.45 : 0.8) / pace; }
    } else if (bullState === 'aim') {
      boss.z = homeZ;
      boss.x += (s.x - boss.x) * Math.min(1, dt * 2.5);
      u.head.rotation.x = Math.sin(performance.now() / 70) * 0.12; // pawing / snorting
      legs[0].rotation.x = Math.sin(performance.now() / 120) * 0.5;
      bullT -= dt;
      if (bullT <= 0) {
        chargeX = THREE.MathUtils.clamp(boss.x, -4.7, 4.7);
        boss.x = chargeX;
        bullState = 'warn';
        const chargeZone = api.addZone({ x0: chargeX - 1.5, x1: chargeX + 1.5, z0: s.z + s.rz + 1, z1: boss.z + 2, delay: 0, color: 0xff6a1a });
        bullT = (rage() ? 0.75 : 1.0) * warn;
        // the lane stays marked until the bull has run through the squad
        chargeZone.delay = bullT + Math.max(0, s.z - s.rz - boss.z - 2 * scale) / chargeSpeed + 0.15;
      }
    } else if (bullState === 'warn') {
      u.head.rotation.x = 0.35; // head down
      bullT -= dt;
      if (bullT <= 0) { bullState = 'charge'; hitDone = false; api.sfx.boom(); }
    } else if (bullState === 'charge') {
      boss.z += chargeSpeed * dt;
      gallop(30);
      if (!hitDone && boss.z + 2 * scale >= s.z - s.rz) {
        hitDone = true;
        api.shake(0.45);
        api.killInArea((x) => Math.abs(x - chargeX) < 1.5, chargeX, s.z, BOSS_HIT);
        api.burst(chargeX, 0.5, s.z, 16, 0.6, 0.45, 0.3, 8);
      }
      if (boss.z > s.z + 12) { bullState = 'approach'; boss.z = s.z - 32; u.head.rotation.x = 0; }
    }
  }

  boss.update = function (dt, time) {
    if (kind === 'tank') tank(dt, time);
    else if (kind === 'ananse') ananse(dt, time);
    else if (kind === 'bull') bull(dt);
    else brute(dt);
    obj.position.set(boss.x, obj.position.y, boss.z);
  };
  // only the bull runs past the squad, the others stay in front
  boss.inFront = () => !(kind === 'bull' && boss.z > sq().z - 2);

  boss.flash = function (dt) {
    if (boss.flashT <= 0) return;
    boss.flashT -= dt;
    const f = boss.flashT > 0 ? 0.22 : 0;
    u.mat.emissive.setRGB(f, f, f);
  };

  boss.deathUpdate = function (dt) {
    boss.deathT += dt;
    if (kind === 'ananse') obj.rotation.z = Math.min(Math.PI, boss.deathT * 4); // flips onto its back
    else obj.rotation.x = -Math.min(Math.PI / 2, boss.deathT * 3) * (kind === 'tank' ? 0.15 : 1);
    obj.position.y = -Math.max(0, boss.deathT - 0.6) * 2;
  };

  return boss;
}
