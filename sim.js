// Kıvılcım simulation: the run, the player, weapons, enemies, the spawner and pickups. No drawing here.
import { WEAPONS, WEAPON_MAX, WEAPON_SLOTS, PASSIVE_SLOTS, PASSIVES, ENEMIES, WAVES, EVENTS, BOSSES, LAKE_WAVES, LAKE_EVENTS, LAKE_BOSSES, STAGES, CHARS, xpNeed } from './data.js';
import { SND } from './audio.js';

const TAU = Math.PI * 2, rnd = Math.random;
export let R = null;
let H = {};
export const setHooks = h => { H = h; };
const emit = (n, a, b) => { if (H[n]) H[n](a, b); };
const sfx = n => { if (R && !R.attract) SND.play(n); };

/* ---------------- spatial grid ---------------- */
const CELL = 64, cells = new Map(), pool = []; let used = [];
const gkey = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
function buildGrid() {
  for (const a of used) { a.length = 0; pool.push(a); }
  used = []; cells.clear();
  for (const e of R.enemies) {
    if (e.dead) continue;
    const k = gkey(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
    let a = cells.get(k); if (!a) { a = pool.pop() || []; used.push(a); cells.set(k, a); }
    a.push(e);
  }
}
function query(x, y, r, fn) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const a = cells.get(gkey(cx, cy)); if (!a) continue;
    for (let i = 0; i < a.length; i++) if (!a[i].dead) fn(a[i]);
  }
}
function compact(a, keep) { let j = 0; for (let i = 0; i < a.length; i++) { const o = a[i]; if (keep(o)) a[j++] = o; } a.length = j; }

/* ---------------- ice patches on the Frozen Lake (same layout every time) ---------------- */
const ICE_C = 440;
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// Calls fn(x, y, rx, ry, seed) for every ice patch that may touch the box.
export function icePatches(x0, y0, x1, y1, fn) {
  for (let cx = Math.floor(x0 / ICE_C) - 1; cx <= Math.floor(x1 / ICE_C) + 1; cx++) for (let cy = Math.floor(y0 / ICE_C) - 1; cy <= Math.floor(y1 / ICE_C) + 1; cy++) {
    if ((cx === 0 || cx === -1) && (cy === 0 || cy === -1)) continue; // never under the starting spot
    if (hash(cx * 3 + 11, cy * 5 + 7) > 0.4) continue;
    const x = cx * ICE_C + ICE_C * (0.25 + 0.5 * hash(cx + 31, cy)), y = cy * ICE_C + ICE_C * (0.25 + 0.5 * hash(cx, cy + 37));
    const rx = 120 + 130 * hash(cx + 5, cy + 9), ry = rx * (0.55 + 0.35 * hash(cx + 13, cy + 3));
    fn(x, y, rx, ry, hash(cx + 17, cy + 23));
  }
}
function onIce(x, y) { let on = false; icePatches(x, y, x, y, (px, py, rx, ry) => { const dx = (x - px) / rx, dy = (y - py) / ry; if (dx * dx + dy * dy < 1) on = true; }); return on; }

/* ---------------- run setup ---------------- */
export function newRun(o) {
  const cd = CHARS[o.char] || CHARS.spark, sd = STAGES[o.stage] || STAGES.meadow;
  R = {
    stage: o.stage, sd, char: o.char, cd, demo: !!o.demo, attract: !!o.attract, shop: o.shop || {}, endless: !!o.endless,
    waves: sd.waves === 'lake' ? LAKE_WAVES : WAVES, events: sd.waves === 'lake' ? LAKE_EVENTS : EVENTS, bosses: sd.waves === 'lake' ? LAKE_BOSSES : BOSSES,
    t: 0, over: false, won: false, wonOnce: false, final: false, endT: 0, nid: 0, viewR: 900, god: false, loop: 0, nextBoss: 0, bossCycle: 0,
    P: { x: 0, y: 0, vx: 0, vy: 0, r: 14, hp: 100, fx: 1, fy: 0, moving: false, inv: 0, hurt: 0, slowT: 0, level: 1, xp: 0, need: xpNeed(1), pend: 0, revives: (o.shop || {}).revive || 0, rerolls: (o.shop || {}).reroll || 0 },
    weapons: [], passives: {}, st: null,
    enemies: [], proj: [], eproj: [], gems: [], drops: [], zones: [], fx: [], parts: [], nums: [],
    kills: 0, coins: 0, bossKills: 0, dmgBy: {}, evI: 0, bossI: 0, eliteT: 120, spawnAcc: 0, boss: null, shake: 0, flash: 0, big: null, bombs: 0,
    lanT: 8, lanterns: 0, evos: 0, lastHurt: 0
  };
  calcStats(); R.P.hp = R.st.maxHp;
  addWeapon(cd.weapon);
  return R;
}
export const endRun = () => { R = null; };

function calcStats() {
  const p = R.passives, s = R.shop, b = R.cd.bonus, old = R.st ? R.st.maxHp : 0;
  R.st = {
    might: 1 + 0.1 * (p.might || 0) + 0.04 * (s.might || 0) + (b.might || 0),
    cd: Math.pow(0.93, p.haste || 0),
    area: 1 + 0.1 * (p.reach || 0) + (b.area || 0),
    maxHp: 100 + 10 * (s.health || 0) + 20 * (p.vitality || 0),
    regen: 0.1 * (s.recovery || 0) + 0.15 * (p.vitality || 0),
    magnet: 70 * (1 + 0.3 * (p.magnet || 0) + 0.15 * (s.magnet || 0)),
    speed: 150 * (1 + 0.08 * (p.swift || 0) + 0.04 * (s.speed || 0) + (b.speed || 0)),
    crit: 0.05 + 0.08 * (p.luck || 0),
    coin: 1 + 0.1 * (s.greed || 0) + 0.1 * (p.luck || 0),
    xp: 1 + 0.05 * (s.growth || 0) + 0.08 * (p.wisdom || 0) + (b.xp || 0),
    amount: p.echo || 0,
    tempo: 1 + 0.1 * (p.tempo || 0),
    armor: (p.armor || 0) + (b.armor || 0),
    luck: p.luck || 0
  };
  if (old && R.st.maxHp > old) R.P.hp += R.st.maxHp - old;
}

export function wStats(id, lv, evo) {
  const W = WEAPONS[id], s = Object.assign({ pierce: 0, speed: 0, dur: 0, slow: 0 }, W.base);
  for (let i = 0; i < lv - 1 && i < W.lv.length; i++) {
    const u = W.lv[i];
    for (const k in u) {
      if (k === 'dmg' || k === 'count' || k === 'pierce') s[k] += u[k];
      else if (k === 'cd') s.cd *= 1 - u.cd / 100;
      else if (k === 'slow') s.slow += u.slow / 100;
      else s[k] *= 1 + u[k] / 100;
    }
  }
  if (evo) switch (id) {
    case 'bolt': s.ring = 10; s.dmg *= 1.25; s.pierce += 1; break;
    case 'orbit': s.count += 2; s.area *= 1.4; s.dmg *= 1.5; break;
    case 'nova': s.area *= 1.6; s.dmg *= 1.6; s.heal = 4; break;
    case 'chain': s.mult = 3; s.count += 3; break;
    case 'fireflies': s.count *= 2; s.dur *= 1.5; s.pierce += 2; break;
    case 'lance': s.both = true; s.area *= 1.5; s.dmg *= 1.5; break;
    case 'ember': s.burn = true; s.count += 1; break;
    case 'frost': s.area *= 1.5; s.freeze = 0.08; s.dmg *= 1.5; break;
    case 'disc': s.count += 2; s.area *= 1.5; s.dmg *= 1.4; s.eclipse = true; break;
    case 'prism': s.count += 2; s.area *= 1.3; s.dmg *= 1.4; s.rainbow = true; break;
    case 'mine': s.count += 1; s.dmg *= 1.4; s.shards = 8; break;
  }
  return s;
}
function addWeapon(id) { const w = { id, lv: 1, evo: false, t: 0.4, ang: 0, pts: [], s: wStats(id, 1, false) }; R.weapons.push(w); R.dmgBy[id] = R.dmgBy[id] || 0; if (!R.attract) emit('weapon', id); return w; }
const weapon = id => R.weapons.find(w => w.id === id);
export const canEvolve = w => w.lv >= WEAPON_MAX && !w.evo && (R.passives[WEAPONS[w.id].evo] || 0) > 0;

/* ---------------- level-up choices and chests ---------------- */
export function rollChoices(n) {
  const pool = [];
  for (const w of R.weapons) if (w.lv < WEAPON_MAX) pool.push({ k: 'w', id: w.id, wt: 3 });
  if (R.weapons.length < WEAPON_SLOTS) for (const id in WEAPONS) if (!weapon(id)) pool.push({ k: 'w', id, wt: 1.3 });
  for (const id in R.passives) if (R.passives[id] < PASSIVES[id].max) pool.push({ k: 'p', id, wt: 2 });
  if (Object.keys(R.passives).length < PASSIVE_SLOTS) for (const id in PASSIVES) if (!(id in R.passives)) pool.push({ k: 'p', id, wt: 1 });
  if (n == null) n = 3 + (rnd() < R.st.luck * 0.2 ? 1 : 0);
  const out = [];
  while (out.length < n && pool.length) {
    let sum = 0; for (const c of pool) sum += c.wt;
    let r = rnd() * sum, i = 0; for (; i < pool.length - 1; i++) { r -= pool[i].wt; if (r <= 0) break; }
    out.push(pool.splice(i, 1)[0]);
  }
  if (!out.length) out.push({ k: 'heal' }, { k: 'bag' });
  return out;
}
export function applyChoice(c) {
  if (c.k === 'w') { const w = weapon(c.id); if (w) { w.lv++; w.s = wStats(w.id, w.lv, w.evo); } else addWeapon(c.id); }
  else if (c.k === 'p') { R.passives[c.id] = (R.passives[c.id] || 0) + 1; calcStats(); }
  else if (c.k === 'heal') R.P.hp = Math.min(R.st.maxHp, R.P.hp + 30);
  else if (c.k === 'bag') R.coins += 25;
}
function openChest(count) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const w = R.weapons.find(canEvolve);
    if (w) { w.evo = true; w.s = wStats(w.id, w.lv, true); items.push({ k: 'evo', id: w.id }); R.evos++; if (!R.attract) emit('evolve', w.id); continue; }
    const pool = rollChoices(4).filter(c => c.k === 'p' ? R.passives[c.id] : c.k === 'w' ? weapon(c.id) : false);
    const c = pool[0];
    if (c) { applyChoice(c); items.push(c); } else { R.coins += 25; items.push({ k: 'bag' }); }
  }
  return items;
}

/* ---------------- enemies ---------------- */
function makeEnemy(type, x, y, o) {
  const E = ENEMIES[type], t = R.t, sd = R.sd;
  if (!E.boss && R.enemies.length >= 580) return null;
  // Past the 15 minutes of Endless Night everything keeps getting tougher.
  const late = t > 900 ? 1 + (t - 900) / 200 : 1, lateD = t > 900 ? 1 + (t - 900) / 900 : 1;
  const hpMul = E.prop ? 1 : E.boss ? sd.hp : (1 + t / 240) * sd.hp * late, dmgMul = (E.boss ? 1 : (1 + t / 600) * lateD) * sd.dmg;
  const e = { id: ++R.nid, type, x, y, kind: E.kind, color: E.color, r: E.r, hp: E.hp * hpMul, maxHp: E.hp * hpMul, spd: E.speed * (0.9 + rnd() * 0.2) * (E.boss ? 1 : 1 + t / 1800), dmg: E.dmg * dmgMul,
    xp: E.xp, hitCd: 0, flash: 0, slowT: 0, slow: 0, freezeT: 0, kx: 0, ky: 0, orbT: 0, burnT: 0, ph: rnd() * TAU, shoot: E.shoot || null, shootT: E.shoot ? 1 + rnd() * E.shoot.cd : 0,
    boss: E.boss || 0, elite: false, dead: false, ghost: E.kind === 'ghost', split: E.split || null, flock: null, life: 0, a: [3, 3, 3],
    prop: !!E.prop, charge: !!E.charge, dashT: E.charge ? 2 + rnd() * 3 : 0, wind: 0, dash: 0, prT: 0 };
  if (E.prop) e.spd = 0;
  if (o && o.elite) { e.elite = true; e.hp *= 14; e.maxHp = e.hp; e.r *= 1.5; e.dmg *= 1.4; e.xp *= 8; e.spd *= 0.95; }
  R.enemies.push(e); return e;
}
function edgePoint(spread) { const a = rnd() * TAU, d = R.viewR + 30 + rnd() * (spread || 90); return [R.P.x + Math.cos(a) * d, R.P.y + Math.sin(a) * d]; }
function pickW(w) { let s = 0; for (const k in w) s += w[k]; let r = rnd() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }
function curWave() { const m = R.t / 60; let wv = R.waves[0]; for (const w of R.waves) if (m >= w.at) wv = w; return wv; }

function spawner(dt) {
  const t = R.t, m = t / 60, wave = curWave();
  const target = Math.min(400, (12 + t * 0.45) * R.sd.count) * (R.final ? 0.6 : 1);
  const alive = R.enemies.length;
  if (alive < target && alive < 520) {
    R.spawnAcc += dt * (2 + (target - alive) * 1.6);
    while (R.spawnAcc >= 1) { R.spawnAcc--; const [x, y] = edgePoint(); makeEnemy(pickW(wave.w), x, y); }
  }
  while (R.evI < R.events.length && m >= R.events[R.evI].at) doEvent(R.events[R.evI++]);
  while (R.bossI < R.bosses.length && m >= R.bosses[R.bossI].at) spawnBoss(R.bosses[R.bossI++]);
  // Endless Night: after the final boss, the bosses keep coming back, stronger each time.
  if (R.endless && R.wonOnce && !R.boss && t >= R.nextBoss) { const b = R.bosses[R.bossCycle++ % R.bosses.length]; spawnBoss({ type: b.type }); R.nextBoss = t + 150; }
  // Lanterns to break for treats.
  R.lanT -= dt;
  if (R.lanT <= 0) {
    R.lanT = 20 + rnd() * 10;
    let n = 0; for (const e of R.enemies) if (e.prop) n++;
    if (n < 3) { const a = rnd() * TAU, d = R.viewR * (0.45 + rnd() * 0.4); makeEnemy('lantern', R.P.x + Math.cos(a) * d, R.P.y + Math.sin(a) * d); }
  }
  R.eliteT -= dt;
  if (R.eliteT <= 0) {
    R.eliteT = 60;
    const types = Object.keys(wave.w).filter(k => k !== 'mini'), [x, y] = edgePoint();
    makeEnemy(types[Math.floor(rnd() * types.length)], x, y, { elite: true });
  }
}
function doEvent(ev) {
  const P = R.P, n = Math.round(ev.n * R.sd.count);
  if (ev.kind === 'ring') {
    const rad = R.viewR + 10;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; makeEnemy(ev.type, P.x + Math.cos(a) * rad, P.y + Math.sin(a) * rad); }
  } else {
    const a = rnd() * TAU, dx = Math.cos(a), dy = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const side = (rnd() - 0.5) * R.viewR * 1.4, back = R.viewR + 40 + rnd() * 160;
      const e = makeEnemy(ev.type, P.x - dx * back - dy * side, P.y - dy * back + dx * side); if (!e) break;
      const sp = e.spd * 1.7 + 40; e.flock = [dx * sp, dy * sp];
    }
  }
}
function spawnBoss(b) {
  const [x, y] = edgePoint(10), e = makeEnemy(b.type, x, y);
  e.sumT = 4; e.dashT = 3; e.dash = 0; e.wind = 0; e.ringT = 5; e.spiral = 0; e.spT = 0; e.spA = 0;
  e.final = !!b.final;
  if (R.loop) { const k = 1 + R.loop * 0.7 + Math.max(0, R.t - 900) / 500; e.hp *= k; e.maxHp = e.hp; e.dmg *= 1 + R.loop * 0.15; }
  R.boss = e; if (b.final) R.final = true;
  emit('boss', e); sfx('boss'); if (!R.attract) SND.bossMusic(true);
}

function bossAI(e, dt, dx, dy, d) {
  e.sumT -= dt; e.dashT -= dt;
  if (e.boss === 1) {
    if (e.sumT <= 0) { e.sumT = 7; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; makeEnemy('shade', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90); } }
    if (e.dashT <= 0) { e.dashT = 5.5; e.wind = 0.7; e.dashSp = 260; e.dashLen = 0.7; }
  } else if (e.boss === 2) {
    if (e.sumT <= 0) { e.sumT = 8; for (let i = 0; i < 6; i++) makeEnemy('bat', e.x + (rnd() - 0.5) * 120, e.y + (rnd() - 0.5) * 120); }
    if (e.dashT <= 0) { e.dashT = 4.6; e.wind = 0.75; e.dashSp = 380; e.dashLen = 0.6; }
  } else if (e.boss === 3) {
    e.ringT -= dt;
    if (e.ringT <= 0) { e.ringT = 6; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + e.ph; eshot(e, Math.cos(a), Math.sin(a), 150, e.shoot.dmg); } }
    if (e.sumT <= 0) { e.sumT = 9; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; makeEnemy('ghost', e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110); } }
  } else {
    // The Frost Giant: an ice spiral, charges and a guard of yetis and wisps.
    e.ringT -= dt;
    if (e.ringT <= 0) { e.ringT = 8; e.spiral = 3; }
    if (e.spiral > 0) {
      e.spiral -= dt; e.spT -= dt;
      if (e.spT <= 0) { e.spT = 0.14; e.spA += 0.42; for (let k = 0; k < 3; k++) { const a = e.spA + k * TAU / 3; eshot(e, Math.cos(a), Math.sin(a), 140, e.shoot.dmg, true); } }
    }
    if (e.sumT <= 0) { e.sumT = 10; for (let i = 0; i < 2; i++) makeEnemy('yeti', e.x + (rnd() - 0.5) * 160, e.y + (rnd() - 0.5) * 160); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; makeEnemy('wisp', e.x + Math.cos(a) * 120, e.y + Math.sin(a) * 120); } }
    if (e.dashT <= 0 && e.spiral <= 0) { e.dashT = 6; e.wind = 0.8; e.dashSp = 340; e.dashLen = 0.7; }
  }
}
function eshot(e, ux, uy, sp, dmg, ice) { R.eproj.push({ x: e.x + ux * e.r, y: e.y + uy * e.r, vx: ux * sp, vy: uy * sp, r: 7, dmg: dmg * R.sd.dmg * (e.boss ? 1 : 1 + R.t / 600), life: 6, c: e.color, ice: !!(ice || (e.shoot && e.shoot.ice)) }); }

function updateEnemies(dt) {
  const P = R.P, far = R.viewR * 1.9, far2 = far * far;
  for (const e of R.enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt); e.hitCd -= dt; e.slowT -= dt; e.freezeT -= dt; e.life += dt;
    let dx = P.x - e.x, dy = P.y - e.y; const d = Math.hypot(dx, dy) || 1;
    if (e.prop) { if (d * d > far2 * 1.4) e.dead = true; continue; }
    if (e.flock) {
      e.x += e.flock[0] * dt; e.y += e.flock[1] * dt;
      if (e.life > 4 && d > R.viewR * 2.2) e.dead = true;
    } else {
      if (!e.boss && d * d > far2) {
        // Too far behind: bring it back in front of the player so the swarm never thins out.
        const a = Math.atan2(P.fy, P.fx) + (rnd() - 0.5) * 2, rr = R.viewR + 40 + rnd() * 60;
        e.x = P.x + Math.cos(a) * rr; e.y = P.y + Math.sin(a) * rr; continue;
      }
      let sp = e.spd * (e.slowT > 0 ? 1 - e.slow : 1); if (e.freezeT > 0) sp = 0;
      if (e.boss && d > 360) sp *= 2.4; // bosses never lose track of you
      let ux = dx / d, uy = dy / d;
      if (e.boss) bossAI(e, dt, dx, dy, d);
      else if (e.charge && d < 430 && e.wind <= 0 && e.dash <= 0 && e.freezeT <= 0) { e.dashT -= dt; if (e.dashT <= 0) { e.dashT = 4.5 + rnd() * 1.5; e.wind = 0.6; e.dashSp = 330; e.dashLen = 0.55; } }
      if (e.wind > 0) { e.wind -= dt; e.aimX = dx / d; e.aimY = dy / d; if (e.wind <= 0) { e.dash = e.dashLen; e.dvx = e.aimX * e.dashSp; e.dvy = e.aimY * e.dashSp; } }
      else if (e.dash > 0) { e.dash -= dt; if (e.freezeT <= 0) { e.x += e.dvx * dt; e.y += e.dvy * dt; } }
      else {
        if (e.kind === 'bat') { const w = Math.sin(R.t * 5 + e.ph) * 0.6; const ox = ux - uy * w, oy = uy + ux * w, l = Math.hypot(ox, oy); ux = ox / l; uy = oy / l; }
        if (e.shoot && !e.boss && d < 250) { ux = -uy * 0.8 - ux * 0.3; uy = (dx / d) * 0.8 - uy * 0.3; }
        e.x += ux * sp * dt; e.y += uy * sp * dt;
      }
      if (e.shoot && e.freezeT <= 0) {
        e.shootT -= dt;
        if (e.shootT <= 0 && d < e.shoot.range) {
          e.shootT = e.shoot.cd;
          if (e.boss === 3 || e.boss === 4) for (let i = -2; i <= 2; i++) { const a = Math.atan2(dy, dx) + i * 0.16; eshot(e, Math.cos(a), Math.sin(a), e.shoot.speed, e.shoot.dmg); }
          else eshot(e, dx / d, dy / d, e.shoot.speed, e.shoot.dmg);
        }
      }
    }
    e.x += e.kx * dt; e.y += e.ky * dt; const kd = Math.exp(-9 * dt); e.kx *= kd; e.ky *= kd;
  }
  // Keep the swarm from stacking into one blob.
  for (const e of R.enemies) {
    if (e.dead || e.ghost || e.flock || e.prop) continue;
    query(e.x, e.y, e.r + 30, o => {
      if (o.id <= e.id || o.ghost || o.flock || o.prop) return;
      const dx = o.x - e.x, dy = o.y - e.y, rr = e.r + o.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 === 0) return;
      const d = Math.sqrt(d2), push = (rr - d) * 0.5, me = e.r * e.r * (e.boss ? 40 : 1), mo = o.r * o.r * (o.boss ? 40 : 1), f = 1 / (me + mo);
      const px = dx / d * push, py = dy / d * push;
      e.x -= px * mo * f * 2; e.y -= py * mo * f * 2; o.x += px * me * f * 2; o.y += py * me * f * 2;
    });
  }
}

/* ---------------- damage ---------------- */
function hit(e, dmg, wid, kb, ax, ay) {
  if (e.dead) return;
  const crit = rnd() < R.st.crit; if (crit) dmg *= 2;
  dmg = Math.max(1, dmg);
  if (!e.prop) R.dmgBy[wid] = (R.dmgBy[wid] || 0) + Math.min(dmg, e.hp);
  e.hp -= dmg; e.flash = 0.09;
  if (kb && !e.boss && !e.prop) { const k = kb * (e.elite ? 0.25 : 1); e.kx += ax * k; e.ky += ay * k; }
  if (R.nums.length < 90) R.nums.push({ x: e.x + (rnd() - 0.5) * 10, y: e.y - e.r, v: Math.round(dmg), t: 0.7, crit });
  if (e.hp <= 0) kill(e); else sfx('hit');
}
const TREATS = [['coin', 38], ['heart', 24], ['magnet', 14], ['clock', 12], ['bomb', 8], ['chest', 4]];
function kill(e) {
  if (e.dead) return;
  if (e.prop) {
    e.dead = true; R.lanterns++; burst(e.x, e.y, '#ffcf6b', 16, 200); sfx('lantern');
    const k = pickW(Object.fromEntries(TREATS));
    if (k === 'coin') for (let i = 0; i < 5; i++) drop('coin', e.x + (rnd() - 0.5) * 40, e.y + (rnd() - 0.5) * 40, 1); else drop(k, e.x, e.y, 1);
    return;
  }
  e.dead = true; R.kills++;
  burst(e.x, e.y, e.color, e.boss ? 70 : e.elite ? 26 : 5, e.boss ? 380 : 160);
  if (e.boss) {
    R.bossKills++; R.shake = Math.max(R.shake, 16); R.flash = 0.35;
    drop('chest', e.x, e.y, 3);
    for (let i = 0; i < 18; i++) drop('coin', e.x + (rnd() - 0.5) * 120, e.y + (rnd() - 0.5) * 120, 1);
    if (R.boss === e) { R.boss = null; if (!R.attract) SND.bossMusic(false); }
    sfx('boom'); emit('bossDead', e);
    if (e.final) {
      if (R.endless) { R.wonOnce = true; R.final = false; R.loop++; R.nextBoss = R.t + 150; sfx('win'); emit('endless', e); }
      else { R.won = true; R.wonOnce = true; R.endT = 1.6; sfx('win'); }
    }
  } else if (e.elite) { drop('chest', e.x, e.y, rnd() < 0.1 + 0.08 * R.st.luck ? 3 : 1); for (let i = 0; i < 4; i++) drop('coin', e.x + (rnd() - 0.5) * 60, e.y + (rnd() - 0.5) * 60, 1); sfx('boom'); }
  gem(e.x, e.y, Math.round(e.xp * (1 + R.t / 450)));
  const cc = 0.045 * R.st.coin; if (rnd() < cc) drop('coin', e.x, e.y, 1);
  if (e.type === 'brute') for (let i = 0; i < 2; i++) drop('coin', e.x + (rnd() - 0.5) * 30, e.y + (rnd() - 0.5) * 30, 1);
  const rare = rnd();
  if (R.drops.length < 40) {
    if (rare < 0.004) drop('heart', e.x, e.y, 1);
    else if (rare < 0.0055) drop('magnet', e.x, e.y, 1);
    else if (rare < 0.0067) drop('bomb', e.x, e.y, 1);
  }
  if (e.split) for (let i = 0; i < 3; i++) makeEnemy(e.split, e.x + (rnd() - 0.5) * 24, e.y + (rnd() - 0.5) * 24);
  sfx('kill');
}
function burst(x, y, c, n, sp) {
  for (let i = 0; i < n; i++) {
    if (R.parts.length > 700) R.parts.shift();
    const a = rnd() * TAU, v = sp * (0.3 + rnd() * 0.7);
    R.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.35 + rnd() * 0.35, max: 0.7, c, s: 2 + rnd() * 3 });
  }
}
function gem(x, y, v) { R.gems.push({ x: x + (rnd() - 0.5) * 8, y: y + (rnd() - 0.5) * 8, v, mag: false, sp: 0 }); }
function drop(k, x, y, v) { R.drops.push({ k, x, y, v, mag: false, sp: 0, ph: rnd() * TAU }); }

/* ---------------- weapons ---------------- */
function nearestN(x, y, maxR, n) {
  const out = [], ds = [], m2 = maxR * maxR;
  for (const e of R.enemies) {
    if (e.dead || e.prop) continue;
    const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy; if (d2 > m2) continue;
    if (out.length < n || d2 < ds[ds.length - 1]) {
      let i = out.length; while (i > 0 && ds[i - 1] > d2) i--;
      out.splice(i, 0, e); ds.splice(i, 0, d2); if (out.length > n) { out.pop(); ds.pop(); }
    }
  }
  return out;
}
function shoot(w, a, sp, r, dmg, pierce, life, kind) {
  R.proj.push({ x: R.P.x, y: R.P.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, dmg, pierce: Math.max(1, pierce), life, wid: w.id, hit: new Set(), kind: kind || w.id, c: WEAPONS[w.id].color, home: w.id === 'fireflies', tg: null, tgT: 0, sp });
}
function fire(w) {
  const s = w.s, P = R.P, st = R.st, dm = s.dmg * st.might, A = s.area * st.area;
  switch (w.id) {
    case 'bolt': {
      const n = s.count + st.amount, tg = nearestN(P.x, P.y, 650, n);
      if (!tg.length) { w.t = 0.15; return; }
      for (let i = 0; i < n; i++) {
        const e = tg[i % tg.length], a = Math.atan2(e.y - P.y, e.x - P.x) + (i >= tg.length ? (rnd() - 0.5) * 0.5 : 0);
        shoot(w, a, s.speed * st.tempo, 6 * A, dm, s.pierce, s.dur * st.tempo);
      }
      if (s.ring) for (let i = 0; i < s.ring; i++) shoot(w, i / s.ring * TAU + R.t, s.speed * 0.8 * st.tempo, 5 * A, dm * 0.6, 1, s.dur * 0.7 * st.tempo, 'star');
      sfx('shoot'); break;
    }
    case 'nova': {
      const rad = 105 * A;
      query(P.x, P.y, rad + 60, e => { const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1; if (d < rad + e.r) hit(e, dm, 'nova', 260, dx / d, dy / d); });
      R.fx.push({ k: 'nova', x: P.x, y: P.y, r: rad, t: 0, max: s.dur, c: WEAPONS.nova.color });
      if (s.heal) P.hp = Math.min(st.maxHp, P.hp + s.heal);
      sfx('nova'); break;
    }
    case 'chain': {
      const first = nearestN(P.x, P.y, 420, 1)[0]; if (!first) { w.t = 0.2; return; }
      const pts = [P.x, P.y], done = new Set(); let cur = first;
      for (let j = 0; j < s.count + st.amount && cur; j++) {
        done.add(cur.id); pts.push(cur.x, cur.y);
        for (let m = 0; m < (s.mult || 1); m++) hit(cur, dm, 'chain', 40, 0, 0);
        let best = null, bd = 180 * 180;
        query(cur.x, cur.y, 180, o => { if (done.has(o.id) || o.prop) return; const dx = o.x - cur.x, dy = o.y - cur.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = o; } });
        cur = best;
      }
      R.fx.push({ k: 'zap', pts, t: 0, max: 0.22, c: WEAPONS.chain.color, w: s.mult ? 4 : 2.5 });
      sfx('zap'); break;
    }
    case 'fireflies': {
      for (let i = 0; i < s.count + st.amount; i++) shoot(w, rnd() * TAU, s.speed * st.tempo, 6 * A, dm, s.pierce, s.dur * st.tempo);
      break;
    }
    case 'lance': {
      const L = 330 * A, W = 22 * A, dirs = s.both ? [1, -1] : [1];
      for (const sg of dirs) {
        const fx = P.fx * sg, fy = P.fy * sg;
        for (const e of R.enemies) {
          if (e.dead) continue;
          const dx = e.x - P.x, dy = e.y - P.y, along = dx * fx + dy * fy; if (along < -e.r || along > L + e.r) continue;
          const perp = Math.abs(dx * -fy + dy * fx); if (perp < W / 2 + e.r) hit(e, dm, 'lance', 200, fx, fy);
        }
        R.fx.push({ k: 'lance', x: P.x, y: P.y, dx: fx, dy: fy, L, W, t: 0, max: 0.25, c: WEAPONS.lance.color });
      }
      sfx('lance'); break;
    }
    case 'ember': {
      const pool = nearestN(P.x, P.y, R.viewR * 0.9, 40);
      for (let i = 0; i < s.count + st.amount; i++) {
        let x, y; const e = pool.length ? pool[Math.floor(rnd() * pool.length)] : null;
        if (e) { x = e.x; y = e.y; } else { const a = rnd() * TAU, d = 80 + rnd() * 220; x = P.x + Math.cos(a) * d; y = P.y + Math.sin(a) * d; }
        R.zones.push({ k: 'meteor', x, y, r: 58 * A, t: 0.55 + i * 0.12, max: 0.55 + i * 0.12, dmg: dm, burn: s.burn });
      }
      break;
    }
    case 'frost': {
      const rad = 92 * A;
      query(P.x, P.y, rad + 60, e => {
        const dx = e.x - P.x, dy = e.y - P.y; if (dx * dx + dy * dy > (rad + e.r) ** 2) return;
        e.slowT = 0.8; e.slow = Math.min(0.8, s.slow); if (s.freeze && !e.boss && rnd() < s.freeze) e.freezeT = 1.5;
        hit(e, dm, 'frost', 0, 0, 0);
      });
      break;
    }
    case 'disc': {
      const n = s.count + st.amount, tg = nearestN(P.x, P.y, 600, n), sp = s.speed * st.tempo, out = s.dur * st.tempo;
      for (let i = 0; i < n; i++) {
        let a;
        if (tg.length) { const e = tg[i % tg.length]; a = Math.atan2(e.y - P.y, e.x - P.x) + (i >= tg.length ? (i - tg.length + 1) * 0.7 : 0); }
        else a = Math.atan2(P.fy, P.fx) + i * TAU / n;
        R.proj.push({ x: P.x, y: P.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 11 * A, dmg: dm, pierce: 9999, life: out * 4 + 1, wid: 'disc', hit: new Set(), kind: 'disc', c: s.eclipse ? '#ffe9a6' : WEAPONS.disc.color, disc: true, out, out0: out, sp, ux: Math.cos(a), uy: Math.sin(a), rs: 0, back: false });
      }
      sfx('disc'); break;
    }
    case 'mine': {
      let mines = 0; for (const z of R.zones) if (z.k === 'mine') mines++;
      const n = s.count + st.amount;
      for (let i = 0; i < n && mines < 36; i++, mines++) {
        const a = rnd() * TAU, d = i === 0 ? 10 : 40 + rnd() * 80;
        R.zones.push({ k: 'mine', x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d, r: 72 * A, tr: 24, arm: 0.35, t: s.dur * st.tempo, max: s.dur * st.tempo, dmg: dm, shards: s.shards || 0, ph: rnd() * TAU });
      }
      break;
    }
  }
}
function updateWeapons(dt) {
  const P = R.P, st = R.st;
  for (const w of R.weapons) {
    if (w.id === 'prism') {
      // Beams of light sweep around the spark and burn everything they cross.
      const s = w.s, A = s.area * st.area, L = 240 * A, Wd = 18 * A, n = s.count + st.amount, dm = s.dmg * st.might;
      w.ang += s.speed * st.tempo * dt / Math.sqrt(st.cd); w.n = n; w.L = L; w.W = Wd;
      query(P.x, P.y, L + 40, e => {
        if (e.prT > R.t) return;
        const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1; if (d > L + e.r) return;
        const ea = Math.atan2(dy, dx);
        for (let i = 0; i < n; i++) {
          let da = ea - (w.ang + i * TAU / n); da = ((da + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (Math.abs(da) > Math.PI / 2) continue;
          if (Math.abs(Math.sin(da)) * d < Wd / 2 + e.r) { e.prT = R.t + 0.25; hit(e, dm, 'prism', 40, dx / d, dy / d); break; }
        }
      });
      continue;
    }
    if (w.id === 'orbit') {
      const s = w.s, A = s.area * st.area, rad = 62 * A + 12, fr = 11 * A, dm = s.dmg * st.might, n = s.count + st.amount;
      w.ang += s.speed * st.tempo * dt / Math.sqrt(st.cd); w.pts.length = 0;
      for (let i = 0; i < n; i++) {
        const a = w.ang + i / n * TAU, x = P.x + Math.cos(a) * rad, y = P.y + Math.sin(a) * rad; w.pts.push(x, y);
        query(x, y, fr + 60, e => {
          if (e.orbT > R.t) return; const dx = e.x - x, dy = e.y - y;
          if (dx * dx + dy * dy < (fr + e.r) ** 2) { e.orbT = R.t + 0.5; const d = Math.hypot(e.x - P.x, e.y - P.y) || 1; hit(e, dm, 'orbit', 120, (e.x - P.x) / d, (e.y - P.y) / d); }
        });
      }
      w.r = fr; continue;
    }
    w.t -= dt; if (w.t > 0) continue;
    w.t = w.s.cd * st.cd; fire(w);
  }
}
function updateProj(dt) {
  for (const p of R.proj) {
    p.life -= dt;
    if (p.home) {
      p.tgT -= dt;
      if (!p.tg || p.tg.dead || p.tgT <= 0) { p.tg = nearestN(p.x, p.y, 520, 1)[0] || null; p.tgT = 0.25; }
      if (p.tg) {
        const want = Math.atan2(p.tg.y - p.y, p.tg.x - p.x), cur = Math.atan2(p.vy, p.vx);
        let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const na = cur + Math.max(-7 * dt, Math.min(7 * dt, da)); p.vx = Math.cos(na) * p.sp; p.vy = Math.sin(na) * p.sp;
      }
    }
    if (p.disc) {
      // Out, slowing down, then back to the spark; every enemy can be hit on the way out and again on the way back.
      const P = R.P;
      p.out -= dt;
      if (p.out > 0) { const v = p.sp * (0.3 + 0.7 * p.out / p.out0); p.vx = p.ux * v; p.vy = p.uy * v; }
      else {
        if (!p.back) { p.back = true; p.hit.clear(); }
        const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.rs = Math.min(p.sp * 1.5, p.rs + p.sp * 2.4 * dt); p.vx = dx / d * p.rs; p.vy = dy / d * p.rs;
        if (d < P.r + 12) p.life = 0;
      }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    query(p.x, p.y, p.r + 64, e => {
      if (p.pierce <= 0 || p.hit.has(e.id)) return;
      const dx = e.x - p.x, dy = e.y - p.y;
      if (dx * dx + dy * dy < (p.r + e.r) ** 2) { p.hit.add(e.id); p.pierce--; const v = Math.hypot(p.vx, p.vy) || 1; hit(e, p.dmg, p.wid, 90, p.vx / v, p.vy / v); }
    });
  }
  compact(R.proj, p => p.life > 0 && p.pierce > 0);
  const P = R.P;
  for (const b of R.eproj) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const dx = b.x - P.x, dy = b.y - P.y;
    if (dx * dx + dy * dy < (b.r + P.r) ** 2) { b.life = 0; hurt(b.dmg); if (b.ice && !R.god) P.slowT = 1.2; }
  }
  compact(R.eproj, b => b.life > 0);
}
function updateZones(dt) {
  for (const z of R.zones) {
    z.t -= dt;
    if (z.k === 'meteor' && z.t <= 0) {
      query(z.x, z.y, z.r + 60, e => { const dx = e.x - z.x, dy = e.y - z.y, d = Math.hypot(dx, dy) || 1; if (d < z.r + e.r) hit(e, z.dmg, 'ember', 180, dx / d, dy / d); });
      R.fx.push({ k: 'boom', x: z.x, y: z.y, r: z.r, t: 0, max: 0.35, c: WEAPONS.ember.color });
      burst(z.x, z.y, '#ffb04a', 10, 220); sfx('boom'); R.shake = Math.max(R.shake, 2.5);
      if (z.burn) R.zones.push({ k: 'burn', x: z.x, y: z.y, r: z.r * 0.9, t: 2.6, max: 2.6, tick: 0, dmg: z.dmg * 0.3 });
    } else if (z.k === 'mine') {
      z.arm -= dt; let trig = z.t <= 0;
      if (!trig && z.arm <= 0) query(z.x, z.y, z.tr + 50, e => { if (trig || e.prop) return; const dx = e.x - z.x, dy = e.y - z.y; if (dx * dx + dy * dy < (z.tr + e.r) ** 2) trig = true; });
      if (trig) {
        z.t = 0;
        query(z.x, z.y, z.r + 60, e => { const dx = e.x - z.x, dy = e.y - z.y, d = Math.hypot(dx, dy) || 1; if (d < z.r + e.r) hit(e, z.dmg, 'mine', 220, dx / d, dy / d); });
        R.fx.push({ k: 'boom', x: z.x, y: z.y, r: z.r, t: 0, max: 0.35, c: WEAPONS.mine.color });
        burst(z.x, z.y, '#ff9ae8', 10, 240); sfx('mine');
        for (let i = 0; i < z.shards; i++) { const a = i / z.shards * TAU + z.ph; R.proj.push({ x: z.x, y: z.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 5, dmg: z.dmg * 0.45, pierce: 2, life: 0.6, wid: 'mine', hit: new Set(), kind: 'star', c: WEAPONS.mine.color, home: false, sp: 380 }); }
      }
    } else if (z.k === 'burn') {
      z.tick -= dt;
      if (z.tick <= 0) { z.tick = 0.4; query(z.x, z.y, z.r + 60, e => { const dx = e.x - z.x, dy = e.y - z.y; if (dx * dx + dy * dy < (z.r + e.r) ** 2) hit(e, z.dmg, 'ember', 0, 0, 0); }); }
    }
  }
  compact(R.zones, z => z.t > 0);
}

/* ---------------- player ---------------- */
function hurt(dmg) {
  const P = R.P; if (P.inv > 0 || R.god || R.won) return;
  dmg = Math.max(1, dmg - R.st.armor);
  P.hp -= dmg; R.lastHurt = R.t; P.inv = dmg >= 12 ? 0.45 : 0.12; P.hurt = 0.25; R.shake = Math.max(R.shake, 4); sfx('hurt');
  if (P.hp <= 0) {
    if (P.revives > 0) {
      P.revives--; P.hp = R.st.maxHp * 0.6; P.inv = 2;
      for (const e of R.enemies) { if (e.dead) continue; const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1; if (d < 340) { if (e.boss) { e.kx = dx / d * 300; } else hit(e, 9999, 'revive', 0, 0, 0); } }
      R.fx.push({ k: 'nova', x: P.x, y: P.y, r: 340, t: 0, max: 0.6, c: '#ffffff' }); R.flash = 0.4; emit('revive');
    } else { P.hp = 0; R.over = true; sfx('death'); emit('end', false); }
  }
}
function updatePickups(dt) {
  const P = R.P, mag = R.st.magnet, m2 = mag * mag;
  let gotGem = false;
  for (const g of R.gems) {
    const dx = P.x - g.x, dy = P.y - g.y, d2 = dx * dx + dy * dy;
    if (!g.mag && d2 < m2) g.mag = true;
    if (g.mag) {
      g.sp = Math.min(1400, g.sp + 1100 * dt); const d = Math.sqrt(d2) || 1, step = Math.min(d, g.sp * dt);
      g.x += dx / d * step; g.y += dy / d * step;
      if (d < P.r + 8) { gainXp(g.v); g.v = 0; gotGem = true; }
    }
  }
  if (gotGem) sfx('gem');
  compact(R.gems, g => g.v > 0);
  if (R.big && R.big.v <= 0) R.big = null;
  // Too many gems on the ground: fold the far ones into one big red gem.
  if (R.gems.length > 320) {
    let sum = 0; const vr2 = R.viewR * R.viewR;
    for (const g of R.gems) { if (g === R.big || g.mag) continue; const dx = g.x - P.x, dy = g.y - P.y; if (dx * dx + dy * dy > vr2 * 0.5) { sum += g.v; g.v = 0; } }
    compact(R.gems, g => g.v > 0);
    if (sum) { if (!R.big) { const a = rnd() * TAU; R.big = { x: P.x + Math.cos(a) * R.viewR * 0.6, y: P.y + Math.sin(a) * R.viewR * 0.6, v: 0, mag: false, sp: 0, big: true }; R.gems.push(R.big); } R.big.v += sum; }
  }
  for (const k of R.drops) {
    const dx = P.x - k.x, dy = P.y - k.y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
    if (k.k === 'coin' && !k.mag && d2 < m2) k.mag = true;
    if (k.mag) { k.sp = Math.min(1400, k.sp + 1100 * dt); const step = Math.min(d, k.sp * dt); k.x += dx / d * step; k.y += dy / d * step; }
    if (d < P.r + (k.k === 'chest' ? 26 : 14)) { k.got = true; collect(k); }
  }
  compact(R.drops, k => !k.got);
}
function gainXp(v) {
  const P = R.P; P.xp += v * R.st.xp;
  while (P.xp >= P.need) { P.xp -= P.need; P.level++; P.need = xpNeed(P.level); P.pend++; }
}
function collect(k) {
  const P = R.P;
  if (k.k === 'coin') { R.coins += k.v; sfx('pick'); }
  else if (k.k === 'heart') { P.hp = Math.min(R.st.maxHp, P.hp + 30); sfx('pick'); burst(P.x, P.y, '#ff6b8a', 10, 120); }
  else if (k.k === 'clock') {
    for (const e of R.enemies) { if (e.dead || e.prop) continue; if (e.boss) { e.slowT = 5; e.slow = 0.6; } else e.freezeT = 5; }
    R.flash = 0.2; sfx('clock'); emit('clock');
  }
  else if (k.k === 'magnet') { for (const g of R.gems) g.mag = true; for (const c of R.drops) if (c.k === 'coin') c.mag = true; sfx('pick'); }
  else if (k.k === 'bomb') {
    R.flash = 0.35; R.shake = Math.max(R.shake, 10); sfx('bomb'); R.bombs++;
    const vr2 = R.viewR * R.viewR;
    for (const e of R.enemies) { if (e.dead || e.prop) continue; const dx = e.x - P.x, dy = e.y - P.y; if (dx * dx + dy * dy < vr2) { if (e.boss) hit(e, e.maxHp * 0.05, 'bomb', 0, 0, 0); else kill(e); } }
  } else if (k.k === 'chest') {
    const items = openChest(k.v); sfx('chest');
    burst(k.x, k.y, '#ffd84a', 30, 260);
    if (items.some(i => i.k === 'evo')) sfx('evolve');
    emit('chest', items);
  }
}

/* ---------------- autopilot (attract mode and tests) ---------------- */
function autopilot() {
  const P = R.P; let ax = 0, ay = 0;
  query(P.x, P.y, 230, e => { if (e.prop) return; const dx = P.x - e.x, dy = P.y - e.y, d2 = dx * dx + dy * dy + 1, d = Math.sqrt(d2), w = ((e.r + 46) ** 2) / d2; ax += dx / d * w; ay += dy / d * w; });
  for (const b of R.eproj) { const dx = P.x - b.x, dy = P.y - b.y, d2 = dx * dx + dy * dy + 1; if (d2 < 160 * 160) { const d = Math.sqrt(d2), w = 1600 / d2; ax += dx / d * w; ay += dy / d * w; } }
  let best = null, bd = 560 * 560;
  for (let i = 0; i < R.gems.length; i += 2) { const g = R.gems[i], dx = g.x - P.x, dy = g.y - P.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = g; } }
  for (const k of R.drops) { const dx = k.x - P.x, dy = k.y - P.y, d2 = (dx * dx + dy * dy) * 0.5; if (d2 < bd) { bd = d2; best = k; } }
  if (best) { const d = Math.sqrt(bd) || 1; ax += (best.x - P.x) / d * 0.8; ay += (best.y - P.y) / d * 0.8; }
  ax += Math.cos(R.t * 0.21) * 0.3; ay += Math.sin(R.t * 0.21) * 0.3;
  const l = Math.hypot(ax, ay); return l > 0.05 ? [ax / l, ay / l] : [0, 0];
}

/* ---------------- one simulation step ---------------- */
export function step(dt, ix, iy, auto) {
  if (!R) return;
  const P = R.P;
  if (R.endT > 0) { R.endT -= dt; if (R.endT <= 0) { R.over = true; emit('end', true); } dt *= 0.35; }
  if (R.over) return;
  R.t += dt;
  if (R.demo && R.t >= 600) { R.over = true; emit('demoEnd'); return; }
  buildGrid();
  if (auto) [ix, iy] = autopilot();
  const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
  P.moving = il > 0.1;
  if (P.moving) { const l = Math.hypot(ix, iy); P.fx = ix / l; P.fy = iy / l; }
  const spd = R.st.speed * (P.slowT > 0 ? 0.72 : 1);
  P.ice = R.sd.ice && onIce(P.x, P.y);
  if (P.ice) { const k = 1 - Math.exp(-2.4 * dt); P.vx += (ix * spd * 1.15 - P.vx) * k; P.vy += (iy * spd * 1.15 - P.vy) * k; } // slippery ice
  else { P.vx = ix * spd; P.vy = iy * spd; }
  P.x += P.vx * dt; P.y += P.vy * dt;
  P.inv -= dt; P.hurt = Math.max(0, P.hurt - dt); P.slowT -= dt;
  P.hp = Math.min(R.st.maxHp, P.hp + R.st.regen * dt);
  if (!R.won) spawner(dt);
  updateEnemies(dt);
  buildGrid();
  updateWeapons(dt);
  updateProj(dt);
  updateZones(dt);
  // Touching enemies hurts.
  query(P.x, P.y, P.r + 70, e => {
    if (e.hitCd > 0 || e.prop) return; const dx = e.x - P.x, dy = e.y - P.y;
    if (dx * dx + dy * dy < (e.r + P.r - 3) ** 2) { e.hitCd = e.boss ? 1 : 0.75; hurt(e.dmg); }
  });
  compact(R.enemies, e => !e.dead);
  updatePickups(dt);
  for (const f of R.fx) f.t += dt;
  compact(R.fx, f => f.t < f.max);
  for (const p of R.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
  compact(R.parts, p => p.t > 0);
  for (const n of R.nums) { n.t -= dt; n.y -= 40 * dt; }
  compact(R.nums, n => n.t > 0);
  R.shake = Math.max(0, R.shake - dt * 30); R.flash = Math.max(0, R.flash - dt);
}
