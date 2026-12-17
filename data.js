// Kıvılcım game data: weapons, passives, enemies, worlds, heroes and the shop.

// Weapon stats: dmg (per hit), cd (seconds between uses), count, area (x radius/size), speed, pierce, dur (seconds).
// lv lists what each of the seven upgrades adds: dmg +n, cd -n%, count +n, area +n%, pierce +n, dur +n%, speed +n%, slow +n%.
export const WEAPONS = {
  bolt: { icon: '✨', color: '#ffe27a', evo: 'haste', base: { dmg: 10, cd: 1.0, count: 1, speed: 470, pierce: 1, area: 1, dur: 1.4 },
    lv: [{ count: 1 }, { dmg: 4 }, { cd: 12 }, { count: 1 }, { pierce: 1 }, { dmg: 5 }, { count: 1 }] },
  orbit: { icon: '🔥', color: '#ff8a3d', evo: 'reach', base: { dmg: 9, cd: 0, count: 2, speed: 3.3, area: 1, dur: 0 },
    lv: [{ count: 1 }, { area: 20 }, { dmg: 4 }, { speed: 20 }, { count: 1 }, { dmg: 5 }, { count: 1 }] },
  nova: { icon: '💫', color: '#b98aff', evo: 'vitality', base: { dmg: 15, cd: 2.6, count: 1, area: 1, dur: 0.35 },
    lv: [{ area: 15 }, { dmg: 6 }, { cd: 12 }, { area: 15 }, { dmg: 8 }, { cd: 12 }, { dmg: 10 }] },
  chain: { icon: '⚡', color: '#7fd8ff', evo: 'might', base: { dmg: 16, cd: 1.6, count: 2, area: 1 },
    lv: [{ count: 1 }, { dmg: 6 }, { cd: 12 }, { count: 2 }, { dmg: 8 }, { cd: 12 }, { count: 2 }] },
  fireflies: { icon: '🌟', color: '#c6ff6b', evo: 'magnet', base: { dmg: 8, cd: 1.4, count: 2, speed: 270, pierce: 1, area: 1, dur: 2.6 },
    lv: [{ count: 1 }, { dmg: 3 }, { dur: 25 }, { count: 1 }, { cd: 12 }, { dmg: 4 }, { count: 2 }] },
  lance: { icon: '🗡️', color: '#fff6d6', evo: 'swift', base: { dmg: 20, cd: 1.5, count: 1, area: 1 },
    lv: [{ dmg: 6 }, { area: 20 }, { cd: 12 }, { dmg: 8 }, { area: 20 }, { cd: 12 }, { dmg: 12 }] },
  ember: { icon: '☄️', color: '#ff5a3c', evo: 'luck', base: { dmg: 22, cd: 2.2, count: 1, area: 1 },
    lv: [{ count: 1 }, { area: 15 }, { dmg: 8 }, { count: 1 }, { cd: 12 }, { dmg: 10 }, { count: 2 }] },
  frost: { icon: '❄️', color: '#9ee8ff', evo: 'armor', base: { dmg: 5, cd: 0.5, count: 1, area: 1, slow: 0.35 },
    lv: [{ area: 15 }, { dmg: 2 }, { area: 15 }, { dmg: 2 }, { slow: 10 }, { dmg: 3 }, { area: 20 }] },
  // 1.1: a returning moon disc, sweeping prism beams and star mines.
  disc: { icon: '🌙', color: '#cfe0ff', evo: 'wisdom', base: { dmg: 14, cd: 1.7, count: 1, speed: 520, area: 1, dur: 0.7 },
    lv: [{ count: 1 }, { dmg: 5 }, { area: 15 }, { cd: 12 }, { count: 1 }, { dmg: 7 }, { speed: 15 }] },
  prism: { icon: '🔷', color: '#7dfff2', evo: 'echo', base: { dmg: 9, cd: 0, count: 1, speed: 2.4, area: 1 },
    lv: [{ dmg: 3 }, { area: 15 }, { count: 1 }, { speed: 20 }, { dmg: 4 }, { area: 20 }, { count: 1 }] },
  mine: { icon: '💠', color: '#ff7ae0', evo: 'tempo', base: { dmg: 26, cd: 1.3, count: 1, area: 1, dur: 8 },
    lv: [{ dmg: 8 }, { area: 15 }, { cd: 12 }, { count: 1 }, { dmg: 10 }, { area: 20 }, { count: 1 }] }
};
export const WEAPON_MAX = 8, WEAPON_SLOTS = 6, PASSIVE_SLOTS = 6;

// Passives, five levels each.
export const PASSIVES = {
  might: { icon: '💪', max: 5 }, haste: { icon: '⏱️', max: 5 }, reach: { icon: '🎯', max: 5 }, vitality: { icon: '❤️', max: 5 },
  magnet: { icon: '🧲', max: 5 }, swift: { icon: '👟', max: 5 }, luck: { icon: '🍀', max: 5 }, armor: { icon: '🛡️', max: 5 },
  wisdom: { icon: '🦉', max: 5 }, echo: { icon: '🔁', max: 2 }, tempo: { icon: '🎵', max: 5 }
};

// Enemies. hp/dmg grow with the run time and the world.
export const ENEMIES = {
  shade: { hp: 8, speed: 54, dmg: 6, r: 12, xp: 1, color: '#7d5cff', kind: 'blob' },
  bat: { hp: 6, speed: 98, dmg: 5, r: 10, xp: 1, color: '#ff5c8a', kind: 'bat' },
  splitter: { hp: 28, speed: 46, dmg: 8, r: 16, xp: 2, color: '#3cc8ff', kind: 'blob', split: 'mini' },
  mini: { hp: 6, speed: 78, dmg: 4, r: 8, xp: 1, color: '#3cc8ff', kind: 'blob' },
  eye: { hp: 24, speed: 40, dmg: 6, r: 14, xp: 3, color: '#ffb347', kind: 'eye', shoot: { cd: 3.2, speed: 160, dmg: 8, range: 360 } },
  shroom: { hp: 42, speed: 36, dmg: 10, r: 18, xp: 3, color: '#3fd18b', kind: 'shroom' },
  ghost: { hp: 20, speed: 74, dmg: 8, r: 13, xp: 2, color: '#d8e6ff', kind: 'ghost' },
  brute: { hp: 150, speed: 42, dmg: 16, r: 24, xp: 12, color: '#ff7a3d', kind: 'brute' },
  boss1: { hp: 1500, speed: 58, dmg: 18, r: 50, xp: 120, color: '#9b6bff', kind: 'blob', boss: 1 },
  boss2: { hp: 3600, speed: 76, dmg: 20, r: 44, xp: 220, color: '#ff4f86', kind: 'bat', boss: 2 },
  boss3: { hp: 10000, speed: 46, dmg: 24, r: 58, xp: 500, color: '#ffcf4d', kind: 'eye', boss: 3, shoot: { cd: 2.2, speed: 190, dmg: 14, range: 900 } },
  // Frozen Lake
  wisp: { hp: 16, speed: 70, dmg: 6, r: 11, xp: 2, color: '#9ee8ff', kind: 'wisp', shoot: { cd: 4.2, speed: 150, dmg: 6, range: 330, ice: true } },
  yeti: { hp: 120, speed: 40, dmg: 14, r: 22, xp: 8, color: '#e8f4ff', kind: 'yeti', charge: true },
  boss4: { hp: 12000, speed: 44, dmg: 26, r: 62, xp: 600, color: '#8fd8ff', kind: 'yeti', boss: 4, shoot: { cd: 1.6, speed: 180, dmg: 14, range: 900, ice: true } },
  // A breakable lantern: no harm, drops a treat.
  lantern: { hp: 10, speed: 0, dmg: 0, r: 14, xp: 0, color: '#ffcf6b', kind: 'lantern', prop: true }
};

// What spawns when (minutes into the run). Weights per type.
export const WAVES = [
  { at: 0, w: { shade: 1 } },
  { at: 1, w: { shade: 3, bat: 1 } },
  { at: 2.5, w: { shade: 2, bat: 2, splitter: 1 } },
  { at: 5, w: { bat: 2, splitter: 2, eye: 1, shade: 1 } },
  { at: 7, w: { shroom: 2, eye: 1, ghost: 2, bat: 2 } },
  { at: 10, w: { ghost: 2, shroom: 2, eye: 1, splitter: 2, bat: 1 } },
  { at: 12.5, w: { ghost: 2, shroom: 2, eye: 2, splitter: 2, brute: 0.3 } }
];
// One-off swarms: a ring of enemies closing in, or a flock rushing across.
export const EVENTS = [
  { at: 2.5, kind: 'ring', type: 'shade', n: 36 },
  { at: 4, kind: 'flock', type: 'bat', n: 30 },
  { at: 6.5, kind: 'ring', type: 'splitter', n: 26 },
  { at: 8.5, kind: 'flock', type: 'ghost', n: 34 },
  { at: 11.5, kind: 'ring', type: 'shroom', n: 30 },
  { at: 13.5, kind: 'flock', type: 'bat', n: 60 },
  { at: 14.2, kind: 'ring', type: 'ghost', n: 44 }
];
export const BOSSES = [{ at: 5, type: 'boss1' }, { at: 10, type: 'boss2' }, { at: 15, type: 'boss3', final: true }];
// The Frozen Lake has its own swarms and ends with the Frost Giant.
export const LAKE_WAVES = [
  { at: 0, w: { shade: 2, wisp: 1 } },
  { at: 1.5, w: { wisp: 2, bat: 2, shade: 1 } },
  { at: 3, w: { wisp: 2, splitter: 2, yeti: 0.25 } },
  { at: 6, w: { ghost: 2, wisp: 2, yeti: 0.4, eye: 1 } },
  { at: 9, w: { ghost: 2, shroom: 2, wisp: 2, yeti: 0.6 } },
  { at: 12, w: { ghost: 2, wisp: 2, yeti: 0.8, brute: 0.3, eye: 1 } }
];
export const LAKE_EVENTS = [
  { at: 2, kind: 'ring', type: 'wisp', n: 30 },
  { at: 4, kind: 'flock', type: 'bat', n: 34 },
  { at: 7, kind: 'ring', type: 'yeti', n: 12 },
  { at: 8.5, kind: 'flock', type: 'ghost', n: 40 },
  { at: 11.5, kind: 'ring', type: 'wisp', n: 50 },
  { at: 13.5, kind: 'flock', type: 'bat', n: 66 },
  { at: 14.2, kind: 'ring', type: 'yeti', n: 18 }
];
export const LAKE_BOSSES = [{ at: 5, type: 'boss1' }, { at: 10, type: 'boss2' }, { at: 15, type: 'boss4', final: true }];
export const RUN_LEN = 15 * 60;

// Worlds: the colours of the ground and props, and how tough everything is there.
export const STAGES = {
  meadow: { hp: 1, dmg: 1, count: 1, song: 0, ground: '#16233a', ground2: '#1b2c47', dot: '#2c4a66', prop: 'tree', glow: '#8ffff0', fog: [8, 12, 28] },
  cave: { hp: 1.7, dmg: 1.3, count: 1.15, song: 1, ground: '#1d1636', ground2: '#251d45', dot: '#3d2f6e', prop: 'crystal', glow: '#c9a6ff', fog: [10, 6, 26], unlock: { stage: 'meadow', time: 600 } },
  volcano: { hp: 2.6, dmg: 1.6, count: 1.3, song: 2, ground: '#2a1416', ground2: '#341a1a', dot: '#5a2a22', prop: 'rock', glow: '#ff9a4d', fog: [26, 8, 6], unlock: { stage: 'cave', win: true } },
  lake: { hp: 2.4, dmg: 1.55, count: 1.25, song: 4, ground: '#142436', ground2: '#1c3350', dot: '#4f7da6', prop: 'pine', glow: '#bfefff', fog: [6, 14, 30], ice: true, snow: true, waves: 'lake', unlock: { stage: 'volcano', win: true } }
};

// Heroes: each starts with its own weapon and a little bonus.
export const CHARS = {
  spark: { weapon: 'bolt', color: '#ffd84a', bonus: {} },
  ember: { weapon: 'ember', color: '#ff7a3d', bonus: { might: 0.1 }, unlock: { time: 300 } },
  frost: { weapon: 'frost', color: '#8fe3ff', bonus: { armor: 2, speed: -0.05 }, unlock: { kills: 2000 } },
  volt: { weapon: 'chain', color: '#b8a2ff', bonus: { speed: 0.1 }, unlock: { boss: 1 } },
  luna: { weapon: 'disc', color: '#d9e4ff', bonus: { xp: 0.1 }, unlock: { evo: 1 } },
  nur: { weapon: 'prism', color: '#7dfff2', bonus: { area: 0.1 }, unlock: { win: 'cave' } }
};

// Achievements: each pays out coins once. k = what is measured, n = how much.
export const ACHS = [
  { id: 'first', k: 'runs', n: 1, c: 50 },
  { id: 'surv5', k: 'time', n: 300, c: 80 },
  { id: 'surv10', k: 'time', n: 600, c: 120 },
  { id: 'meadow', k: 'win', s: 'meadow', c: 200 },
  { id: 'cave', k: 'win', s: 'cave', c: 300 },
  { id: 'volcano', k: 'win', s: 'volcano', c: 400 },
  { id: 'lake', k: 'win', s: 'lake', c: 600 },
  { id: 'kills1k', k: 'runKills', n: 1000, c: 100 },
  { id: 'kills3k', k: 'runKills', n: 3000, c: 200 },
  { id: 'total25k', k: 'kills', n: 25000, c: 300 },
  { id: 'total100k', k: 'kills', n: 100000, c: 600 },
  { id: 'evo1', k: 'runEvos', n: 1, c: 100 },
  { id: 'evo3', k: 'runEvos', n: 3, c: 250 },
  { id: 'evoAll', k: 'seenEvos', n: 11, c: 800 },
  { id: 'lv50', k: 'level', n: 50, c: 200 },
  { id: 'boss10', k: 'bosses', n: 10, c: 200 },
  { id: 'lantern', k: 'lanterns', n: 50, c: 100 },
  { id: 'nohit', k: 'nohit', n: 300, c: 250 },
  { id: 'rich', k: 'runCoins', n: 1000, c: 150 },
  { id: 'slots', k: 'slots', n: 6, c: 80 },
  { id: 'shopMax', k: 'shopMax', n: 1, c: 500 },
  { id: 'heroes', k: 'heroes', n: 6, c: 300 },
  { id: 'end20', k: 'endless', n: 1200, c: 400 },
  { id: 'end30', k: 'endless', n: 1800, c: 800 }
];

// Permanent upgrades bought with coins between runs.
export const SHOP = {
  might: { icon: '💪', max: 5, cost: 90 },
  health: { icon: '❤️', max: 5, cost: 70 },
  recovery: { icon: '💚', max: 3, cost: 120 },
  speed: { icon: '👟', max: 3, cost: 100 },
  magnet: { icon: '🧲', max: 3, cost: 80 },
  growth: { icon: '📈', max: 5, cost: 110 },
  greed: { icon: '🪙', max: 5, cost: 110 },
  reroll: { icon: '🎲', max: 3, cost: 150 },
  revive: { icon: '🕊️', max: 1, cost: 600 }
};
export const shopCost = (id, lv) => Math.round(SHOP[id].cost * (1 + lv * 0.9));

// Experience needed for the next level.
export const xpNeed = L => Math.floor(4 + L * 3 + L * L * 0.35);
