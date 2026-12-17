// Kıvılcım – Swarm Survivors. Menus, input, saving and the main loop.
import { WEAPONS, WEAPON_MAX, PASSIVES, STAGES, CHARS, SHOP, ACHS, shopCost } from './data.js';
import { t, pickLang, setLang, lang, LANGS } from './i18n.js';
import { SND } from './audio.js';
import { R, newRun, step, setHooks, rollChoices, applyChoice, wStats } from './sim.js';
import { initDraw, draw, resize, view, setQuality, heroIcon } from './draw.js';

export const VERSION = '1.1.0';
const DESKTOP = !!window.kvDesktop;
let DEMO = !DESKTOP;                 // the website is a free demo; the Microsoft Store app is the full game
const STORE_LIVE = false;            // flip once the paid Store listing is published
const STORE_URL = 'https://apps.microsoft.com/detail/9N986Q6C9269';
const NAMES = { spark: 'Kıvılcım', ember: 'Kor', frost: 'Ayaz', volt: 'Şimşek', luna: 'Ay', nur: 'Nur' };
const STAGE_IC = { meadow: '🌙', cave: '💎', volcano: '🌋', lake: '🧊' };

/* ---------------- saving ---------------- */
const KEY = 'kivilcim:save';
const fresh = () => ({ v: 1, coins: 0, shop: {}, unlocked: { chars: ['spark'], stages: ['meadow'] }, best: {}, wins: {}, endBest: {}, ach: {}, seen: { w: [], e: [] },
  stats: { kills: 0, runs: 0, wins: 0, bosses: 0, bestAny: 0, lanterns: 0, evos: 0, bestKills: 0, bestEvos: 0, bestLevel: 0, bestNoHit: 0, bestCoins: 0, bestSlots: 0 }, set: { music: 0.6, sfx: 0.8, shake: true, nums: true, lang: null } });
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === 1) { const d = fresh(); return { ...d, ...s, unlocked: { ...d.unlocked, ...s.unlocked }, seen: { ...d.seen, ...s.seen }, stats: { ...d.stats, ...s.stats }, set: { ...d.set, ...s.set } }; }
  } catch (e) { /* storage blocked */ }
  return fresh();
}
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ } };
pickLang(S.set.lang);
document.documentElement.lang = lang();

/* ---------------- elements ---------------- */
const $ = id => document.getElementById(id);
const cv = $('c'), ui = $('ui'), hud = $('hud'), toastEl = $('toast'), bannerEl = $('banner');
initDraw(cv);
const uiScale = () => document.documentElement.style.setProperty('--uiz', Math.max(1, Math.min(1.7, Math.min(innerWidth / 1280, innerHeight / 720))).toFixed(3));
uiScale();
addEventListener('resize', () => { resize(); uiScale(); if (R && !R.attract) R.viewR = Math.max(900, view.viewR + 40); });

let mode = 'menu', back = null, choices = [], pendingChest = null, autoplay = false, shotMode = false;
const sel = { char: 'spark', stage: 'meadow', endless: false };
const fmt = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- music: starts with the first click or key press (browsers block sound before that) ---------------- */
let song = 3;
function playSong(n) { song = n; SND.music(n); }
function stopSong() { song = -1; SND.stopMusic(); }
function audioOn() { SND.init(); if (song >= 0) SND.music(song); }

/* ---------------- toasts and banners ---------------- */
const toasts = []; let toastT = 0;
function toast(msg) { toasts.push(msg); if (toastT <= 0) nextToast(); }
function nextToast() { const m = toasts.shift(); if (!m) { toastEl.hidden = true; toastT = 0; return; } toastEl.textContent = m; toastEl.hidden = false; toastT = 2.4; }
let bannerT = 0;
function banner(msg) { bannerEl.textContent = msg; bannerEl.classList.add('show'); bannerT = 2.6; }

/* ---------------- the background run behind the menus ---------------- */
function attract() {
  newRun({ stage: 'meadow', char: 'spark', attract: true });
  R.god = true; R.t = 140; R.eliteT = 9999;
  for (const c of [{ k: 'w', id: 'orbit' }, { k: 'w', id: 'orbit' }, { k: 'w', id: 'fireflies' }, { k: 'w', id: 'nova' }, { k: 'w', id: 'bolt' }, { k: 'w', id: 'bolt' }]) applyChoice(c);
}

/* ---------------- hooks from the simulation ---------------- */
setHooks({
  boss: e => { if (R.attract || shotMode) return; banner(t('bossIn')); },
  bossDead: e => { if (R.attract || shotMode) return; if (e.final && !R.endless) banner(t('felled', { b: t('b_boss' + e.boss) })); },
  endless: e => { if (R.attract || shotMode) return; banner(t('endlessOn')); },
  weapon: id => { if (!shotMode && !S.seen.w.includes(id)) S.seen.w.push(id); },
  evolve: id => { if (!shotMode && !S.seen.e.includes(id)) S.seen.e.push(id); },
  chest: items => { if (R.attract || shotMode || autoplay === 'test') return; pendingChest = items; },
  revive: () => { if (!R.attract) toast(t('revived')); },
  end: won => { if (R.attract) { attract(); return; } if (autoplay === 'test') return; setTimeout(() => finishRun(won, false), won ? 200 : 900); },
  demoEnd: () => { if (autoplay === 'test') return; finishRun(false, true); }
});

/* ---------------- UI helpers ---------------- */
function show(html, dim = true) {
  ui.innerHTML = html; ui.hidden = false; ui.classList.toggle('dim', dim);
  focused = null; const f = defaultEl();
  if (f && lastInput !== 'mouse') focusEl(f);
}
const defaultEl = () => ui.querySelector('button.btn.primary:not([disabled])') || ui.querySelector('button.card:not([disabled])') || ui.querySelector('button.btn:not([disabled])');
function hideUI() { ui.hidden = true; ui.innerHTML = ''; }
let focused = null;
function focusEl(el) { if (focused) focused.classList.remove('focus'); focused = el; if (el) { el.classList.add('focus'); el.focus({ preventScroll: false }); } }
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  SND.init(); SND.play('click'); act(b.dataset.act, b.dataset.v, b);
});
ui.addEventListener('input', e => {
  const k = e.target.dataset.set; if (!k) return;
  S.set[k] = +e.target.value / 100; SND.setVolumes(S.set.music, S.set.sfx); save();
});
ui.addEventListener('pointermove', e => { const b = e.target.closest('.btn,.card'); if (b && b !== focused && !b.disabled) { if (focused) focused.classList.remove('focus'); focused = null; } });

/* ---------------- screens ---------------- */
function menu() {
  mode = 'menu'; back = null; hud.hidden = true;
  if (!R || !R.attract) attract();
  playSong(3);
  show(`<div class="panel menu">
    <h1 class="logo">Kıvılcım</h1><div class="sub">${esc(t('sub'))}</div>
    ${DEMO ? `<div style="text-align:center"><span class="tagdemo">${esc(t('demoTag'))}</span></div>` : ''}
    <div class="coinsline">🪙 ${S.coins}</div>
    <button class="btn primary" data-act="play">${esc(t('play'))}</button>
    <button class="btn" data-act="shop">${esc(t('shop'))}</button>
    <div class="row"><button class="btn" data-act="achs">🏆 ${esc(t('ach'))}</button><button class="btn" data-act="coll">📖 ${esc(t('coll'))}</button></div>
    <div class="row"><button class="btn" data-act="records">${esc(t('stats'))}</button><button class="btn" data-act="settings">${esc(t('settings'))}</button></div>
    ${DEMO ? fullBtn() : ''}
    ${DESKTOP ? `<button class="btn" data-act="quit">${esc(t('quit'))}</button>` : ''}
    <div class="small">© 2026 Miava · v${VERSION}${DESKTOP ? '' : ' · <a href="privacy.html" style="color:#aab3e0">Privacy</a>'}</div>
  </div>`, false);
}
function fullBtn() {
  return STORE_LIVE ? `<button class="btn primary" data-act="store">⭐ ${esc(t('getFull'))}</button>`
    : `<button class="btn" disabled>⭐ ${esc(t('getFull'))}</button><div class="small" style="margin-top:0">${esc(t('storeSoon'))}</div>`;
}
const heroPics = {};
const heroPic = id => heroPics[id] || (heroPics[id] = heroIcon(id, 96));
function charLock(id) {
  const c = CHARS[id].unlock; if (!c) return '';
  if (c.time) return t('uTime', { m: c.time / 60 }); if (c.kills) return t('uKills', { n: c.kills }); if (c.boss) return t('uBoss');
  if (c.evo) return t('uEvo'); if (c.win) return t('uStageWin', { s: t('s_' + c.win) }); return '';
}
function stageLock(id) { const c = STAGES[id].unlock; if (!c) return ''; return c.win ? t('uStageWin', { s: t('s_' + c.stage) }) : t('uStageTime', { s: t('s_' + c.stage) }); }
function chars() {
  back = menu;
  const cards = Object.keys(CHARS).map(id => {
    const C = CHARS[id], W = WEAPONS[C.weapon], open = S.unlocked.chars.includes(id) && !(DEMO && id !== 'spark');
    const lock = DEMO && id !== 'spark' ? t('fullOnly') : charLock(id);
    return `<button class="card${sel.char === id ? ' sel' : ''}" data-act="char" data-v="${id}" ${open ? '' : 'disabled'}>
      <img src="${heroPic(id)}" width="64" height="64" alt="" style="display:block;margin:-6px 0 4px -6px">
      <div class="nm">${esc(NAMES[id])}</div><span class="tg">${W.icon} ${esc(t('w_' + C.weapon))}</span>
      <div class="ds">${esc(t('cd_' + id))}</div>${open ? '' : `<div class="lock">🔒 ${esc(lock)}</div>`}</button>`;
  }).join('');
  show(`<div class="panel"><h2>${esc(t('chooseChar'))}</h2><div class="cards">${cards}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div></div>`);
}
function stages() {
  back = chars;
  const canEnd = !DEMO && Object.keys(S.wins).length > 0; if (!canEnd) sel.endless = false;
  const cards = Object.keys(STAGES).map(id => {
    let open = S.unlocked.stages.includes(id) && !(DEMO && id !== 'meadow'), lock = DEMO && id !== 'meadow' ? t('fullOnly') : stageLock(id);
    if (open && sel.endless && !S.wins[id]) { open = false; lock = t('endlessLock'); }
    const sd = STAGES[id], best = sel.endless ? S.endBest[id] : S.best[id];
    return `<button class="card${sel.stage === id ? ' sel' : ''}" data-act="stage" data-v="${id}" ${open ? '' : 'disabled'} style="background:linear-gradient(180deg,${sd.ground2},${sd.ground})">
      <div class="ic">${STAGE_IC[id]}</div><div class="nm">${esc(t('s_' + id))}</div>
      <div class="ds">${esc(t('sd_' + id))}</div>${best ? `<span class="tg">${sel.endless ? '∞ ' : ''}${esc(t('best', { t: fmt(best) }))}${!sel.endless && S.wins[id] ? ' 👑' : ''}</span>` : ''}
      ${open ? '' : `<div class="lock">🔒 ${esc(lock)}</div>`}</button>`;
  }).join('');
  const endRow = canEnd ? `<div class="endrow"><span>🌌 ${esc(t('endless'))}</span><button class="toggle${sel.endless ? ' on' : ''}" data-act="toggle" data-v="endless" aria-pressed="${sel.endless}"></button></div><p class="small" style="margin:-4px 0 10px">${esc(t('endlessD'))}</p>` : '';
  show(`<div class="panel"><h2>${esc(t('chooseStage'))}</h2><p class="howto">${esc(t('howto'))}</p>${endRow}<div class="cards">${cards}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div></div>`);
}
function shop() {
  back = menu;
  const cards = Object.keys(SHOP).map(id => {
    const it = SHOP[id], lv = S.shop[id] || 0, max = lv >= it.max, cost = shopCost(id, lv);
    return `<button class="card" data-act="buy" data-v="${id}" ${max || S.coins < cost ? 'disabled' : ''}>
      <div class="ic">${it.icon}</div><div class="nm">${esc(t('sh_' + id))}</div><div class="pips">${Array.from({ length: it.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ds">${esc(t('shd_' + id))}</div><span class="tg">${max ? esc(t('maxed')) : `🪙 ${cost}`}</span></button>`;
  }).join('');
  show(`<div class="panel"><h2>${esc(t('shop'))}</h2><div class="coinsline">🪙 ${S.coins}</div><div class="cards">${cards}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div></div>`);
}
function records() {
  back = menu; const st = S.stats;
  const rows = [[t('statRuns'), st.runs], [t('statWins'), st.wins], [t('statKills'), st.kills.toLocaleString()], [t('statLanterns'), st.lanterns || 0], ...Object.keys(STAGES).map(id => [t('s_' + id), S.best[id] ? fmt(S.best[id]) + (S.wins[id] ? ' 👑' : '') : '—']),
    ...Object.keys(STAGES).filter(id => S.endBest[id]).map(id => ['∞ ' + t('s_' + id), fmt(S.endBest[id])])];
  show(`<div class="panel narrow"><h2>${esc(t('stats'))}</h2><div class="res">${rows.map(([a, b]) => `<span>${esc(a)}</span><b>${esc(b)}</b>`).join('')}</div>
    <button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div>`);
}
/* achievements and the collection */
const maxOf = o => Math.max(0, ...Object.values(o || {}));
function achVal(a, run) {
  const st = S.stats;
  switch (a.k) {
    case 'runs': return st.runs;
    case 'time': return Math.max(st.bestAny, run ? run.t : 0);
    case 'win': return S.wins[a.s] ? 1 : 0;
    case 'runKills': return Math.max(st.bestKills, run ? run.kills : 0);
    case 'kills': return st.kills + (run ? run.kills : 0);
    case 'runEvos': return Math.max(st.bestEvos, run ? run.evos : 0);
    case 'seenEvos': return S.seen.e.length;
    case 'level': return Math.max(st.bestLevel, run ? run.P.level : 0);
    case 'bosses': return st.bosses + (run ? run.bossKills : 0);
    case 'lanterns': return st.lanterns + (run ? run.lanterns : 0);
    case 'nohit': return Math.max(st.bestNoHit, run ? run.t - run.lastHurt : 0);
    case 'runCoins': return st.bestCoins;
    case 'slots': return Math.max(st.bestSlots, run ? run.weapons.length : 0);
    case 'shopMax': return Object.keys(SHOP).every(id => (S.shop[id] || 0) >= SHOP[id].max) ? 1 : 0;
    case 'heroes': return S.unlocked.chars.length;
    case 'endless': return Math.max(maxOf(S.endBest), run && run.endless ? run.t : 0);
  }
  return 0;
}
const achGoal = a => (a.k === 'win' || a.k === 'shopMax') ? 1 : a.n;
function achDesc(a) {
  if (a.k === 'win') return t('ad_win', { s: t('s_' + a.s) });
  if (a.k === 'runEvos' && a.n === 1) return t('ad_evo1');
  return t('ad_' + a.k, { n: a.n.toLocaleString(), m: Math.round(a.n / 60) });
}
// Pays out every achievement that is now reached. run is the live run (or null once its numbers are saved).
function checkAch(run) {
  if (shotMode || autoplay === 'test') return;
  let got = false;
  for (const a of ACHS) {
    if (S.ach[a.id] || achVal(a, run) < achGoal(a)) continue;
    S.ach[a.id] = 1; S.coins += a.c; got = true;
    toast('🏆 ' + t('achGot', { x: t('a_' + a.id) }) + '  +' + a.c + ' 🪙'); SND.play('ach');
  }
  if (got) save();
}
function achs() {
  back = menu; checkAch(null);
  const done = ACHS.filter(a => S.ach[a.id]).length;
  const rows = ACHS.map(a => {
    const ok = !!S.ach[a.id], goal = achGoal(a), v = Math.min(goal, achVal(a, null)), pct = ok ? 100 : Math.floor(v / goal * 100);
    const prog = goal > 1 && !ok ? `<div class="bar"><i style="width:${pct}%"></i></div><div class="pv">${a.k === 'time' || a.k === 'nohit' || a.k === 'endless' ? fmt(v) + ' / ' + fmt(goal) : Math.floor(v).toLocaleString() + ' / ' + goal.toLocaleString()}</div>` : '';
    return `<div class="ach${ok ? ' ok' : ''}"><div class="ai">${ok ? '🏆' : '🔒'}</div><div class="at"><b>${esc(t('a_' + a.id))}</b><span>${esc(achDesc(a))}</span>${prog}</div><div class="ar">🪙 ${a.c}</div></div>`;
  }).join('');
  show(`<div class="panel"><h2>🏆 ${esc(t('ach'))} <span class="cnt">${done}/${ACHS.length}</span></h2><div class="achs">${rows}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div></div>`);
}
function coll() {
  back = menu;
  const ids = Object.keys(WEAPONS), evos = S.seen.e.length;
  const cards = ids.map(id => {
    const W = WEAPONS[id], seen = S.seen.w.includes(id), evo = S.seen.e.includes(id), P = PASSIVES[W.evo];
    if (!seen) return `<div class="card coll dim"><div class="ic">❔</div><div class="nm">${esc(t('unknown'))}</div></div>`;
    return `<div class="card coll"><div class="ic">${W.icon}</div><div class="nm">${esc(t('w_' + id))}</div><div class="ds">${esc(t('wd_' + id))}</div>
      <div class="evo${evo ? ' on' : ''}">${evo ? `<span class="tg evo">${esc(t('evoTag'))}</span> <b>${esc(t('e_' + id))}</b><div class="ds">${esc(t('ed_' + id))}</div>` : `<span class="tg">${esc(t('evoTag'))}</span> ${esc(t('evoWith', { p: P.icon + ' ' + t('p_' + W.evo) }))}`}</div></div>`;
  }).join('');
  show(`<div class="panel"><h2>📖 ${esc(t('coll'))}</h2><div class="small" style="margin:-8px 0 12px">${esc(t('collEvos', { n: evos, m: ids.length }))} · ${esc(t('collHint'))}</div><div class="cards">${cards}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="back" data-back>${esc(t('back'))}</button></div></div>`);
}
function settings(from) {
  back = from || menu; const s = S.set;
  const tg = (k, on) => `<button class="toggle${on ? ' on' : ''}" data-act="toggle" data-v="${k}" aria-pressed="${on}"></button>`;
  const fs = !!(document.fullscreenElement || (window.kvDesktop && window.kvDesktop.isFullscreen && window.kvDesktop.isFullscreen()));
  show(`<div class="panel narrow"><h2>${esc(t('settings'))}</h2>
    <div class="field">${esc(t('music'))}<input type="range" min="0" max="100" value="${Math.round(s.music * 100)}" data-set="music"></div>
    <div class="field">${esc(t('sfx'))}<input type="range" min="0" max="100" value="${Math.round(s.sfx * 100)}" data-set="sfx"></div>
    <div class="field">${esc(t('shake'))}${tg('shake', s.shake)}</div>
    <div class="field">${esc(t('dmgNums'))}${tg('nums', s.nums)}</div>
    <div class="field">${esc(t('fullscreen'))}${tg('fullscreen', fs)}</div>
    <div class="field">${esc(t('language'))}<div class="langs">${Object.entries(LANGS).map(([k, n]) => `<button class="btn small${k === lang() ? ' primary' : ''}" data-act="lang" data-v="${k}">${n}</button>`).join('')}</div></div>
    <button class="btn" data-act="back" data-back style="margin-top:14px">${esc(t('back'))}</button></div>`);
}
function pauseMenu() {
  mode = 'pause'; back = resume; SND.suspend(true);
  const build = R.weapons.map(w => `<span class="tg">${WEAPONS[w.id].icon} ${w.evo ? '★' : w.lv}</span>`).join(' ') + ' ' + Object.keys(R.passives).map(p => `<span class="tg">${PASSIVES[p].icon} ${R.passives[p]}</span>`).join(' ');
  show(`<div class="panel narrow"><h2>${esc(t('pause'))}</h2><div style="text-align:center;margin-bottom:10px">${build}</div>
    <button class="btn primary" data-act="resume" data-back>${esc(t('resume'))}</button>
    <button class="btn" data-act="psettings">${esc(t('settings'))}</button>
    <button class="btn" data-act="restart">${esc(t('restart'))}</button>
    <button class="btn" data-act="tomenu">${esc(t('menu'))}</button></div>`);
}
function resume() { mode = 'play'; hideUI(); SND.suspend(false); last = performance.now(); }

/* level up */
function upText(c) {
  if (c.k === 'heal') return { ic: '💖', nm: t('heal'), tg: '', ds: t('healD') };
  if (c.k === 'bag') return { ic: '💰', nm: t('bag'), tg: '', ds: t('bagD') };
  if (c.k === 'p') { const lv = R.passives[c.id] || 0; return { ic: PASSIVES[c.id].icon, nm: t('p_' + c.id), tg: lv ? t('level', { n: lv + 1 }) : t('newTag'), nw: !lv, ds: t('pd_' + c.id) }; }
  const W = WEAPONS[c.id], w = R.weapons.find(x => x.id === c.id), evoHint = t('evoNeed', { p: PASSIVES[W.evo].icon + ' ' + t('p_' + W.evo) });
  if (!w) return { ic: W.icon, nm: t('w_' + c.id), tg: t('newTag'), nw: true, ds: t('wd_' + c.id), hint: evoHint };
  const u = W.lv[w.lv - 1] || {}, parts = Object.keys(u).map(k => t('up_' + k, { n: u[k] }));
  return { ic: W.icon, nm: t('w_' + c.id), tg: t('level', { n: w.lv + 1 }), ds: parts.join(' · '), hint: w.lv + 1 >= WEAPON_MAX ? evoHint : '' };
}
function openLevel() {
  mode = 'level'; SND.play('level'); choices = rollChoices(); renderLevel();
}
function renderLevel() {
  const cards = choices.map((c, i) => {
    const u = upText(c);
    return `<button class="card" data-act="pick" data-v="${i}"><span class="key">${i + 1}</span><div class="ic">${u.ic}</div><div class="nm">${esc(u.nm)}</div>
      ${u.tg ? `<span class="tg${u.nw ? ' new' : ''}">${esc(u.tg)}</span>` : ''}<div class="ds">${esc(u.ds)}</div>${u.hint ? `<div class="ds" style="margin-top:6px;color:#ffd9a0;font-size:12px">${esc(u.hint)}</div>` : ''}</button>`;
  }).join('');
  show(`<div class="panel"><h2>${esc(t('levelUp'))}</h2><div class="small" style="margin:-8px 0 14px">${esc(t('chooseUp'))}</div><div class="cards lvcards">${cards}</div>
    ${R.P.rerolls > 0 ? `<div style="text-align:center;margin-top:10px"><button class="btn small" data-act="reroll">🎲 ${esc(t('reroll', { n: R.P.rerolls }))}</button></div>` : ''}</div>`);
}
function pick(i) {
  const c = choices[i]; if (!c) return;
  applyChoice(c); R.P.pend--; SND.play('pick');
  if (R.P.pend > 0) { choices = rollChoices(); renderLevel(); } else resume();
}
function openChest(items) {
  mode = 'chest';
  const rows = items.map(c => {
    if (c.k === 'evo') return `<div class="card" style="cursor:default"><div class="ic">${WEAPONS[c.id].icon}</div><div class="nm">${esc(t('e_' + c.id))}</div><span class="tg evo">${esc(t('evoTag'))}</span><div class="ds">${esc(t('ed_' + c.id))}</div></div>`;
    const u = upText(c.k === 'w' ? { k: 'w', id: c.id } : c);
    const lvNow = c.k === 'w' ? R.weapons.find(x => x.id === c.id).lv : c.k === 'p' ? R.passives[c.id] : 0;
    return `<div class="card" style="cursor:default"><div class="ic">${u.ic}</div><div class="nm">${esc(u.nm)}</div>${lvNow ? `<span class="tg">${esc(t('level', { n: lvNow }))}</span>` : ''}</div>`;
  }).join('');
  show(`<div class="panel"><h2>🎁 ${esc(t('chest'))}</h2><div class="cards">${rows}</div><button class="btn primary" data-act="chestok" style="margin-top:14px">OK</button></div>`);
}

/* results */
function finishRun(won, demoEnd) {
  if (mode === 'over' || !R || R.attract) return;
  mode = 'over'; hud.hidden = true; stopSong(); SND.bossMusic(false); SND.suspend(false);
  const beat = won || R.wonOnce;
  const secs = Math.floor(R.t), earned = Math.round(R.coins * R.st.coin) + Math.floor(secs / 6) + R.bossKills * 40 + (beat ? 300 : 0);
  const st = S.stats;
  S.coins += earned; st.runs++; st.kills += R.kills; st.bosses += R.bossKills; st.lanterns += R.lanterns; st.evos += R.evos;
  st.bestKills = Math.max(st.bestKills, R.kills); st.bestEvos = Math.max(st.bestEvos, R.evos); st.bestLevel = Math.max(st.bestLevel, R.P.level);
  st.bestNoHit = Math.max(st.bestNoHit, R.t - R.lastHurt); st.bestCoins = Math.max(st.bestCoins, earned); st.bestSlots = Math.max(st.bestSlots, R.weapons.length);
  if (beat) { st.wins++; S.wins[R.stage] = true; }
  let newBest;
  if (R.endless) { newBest = secs > (S.endBest[R.stage] || 0); if (newBest) S.endBest[R.stage] = secs; }
  else { newBest = secs > (S.best[R.stage] || 0); if (newBest) S.best[R.stage] = secs; }
  st.bestAny = Math.max(st.bestAny, Math.min(secs, 900));
  const un = unlockCheck(); save(); checkAch(null);
  const dmg = Object.entries(R.dmgBy).filter(([k]) => WEAPONS[k]).sort((a, b) => b[1] - a[1]);
  const title = won ? t('victory') : demoEnd ? t('demoEnd') : R.endless ? t('endless') : t('defeat');
  show(`<div class="panel narrow"><h2>${won ? '👑 ' : R.endless ? '🌌 ' : ''}${esc(title)}</h2>
    ${demoEnd ? `<p class="howto">${esc(t('demoText'))}</p>` : ''}
    <div class="res"><span>${esc(t('time'))}</span><b>${fmt(secs)}${newBest && secs > 30 ? ' ⭐' : ''}</b><span>${esc(t('resLevel'))}</span><b>${R.P.level}</b><span>${esc(t('resKills'))}</span><b>${R.kills.toLocaleString()}</b><span>${esc(t('resCoins'))}</span><b>🪙 ${earned}</b></div>
    ${newBest && secs > 30 ? `<div class="coinsline" style="margin:0 0 8px">${esc(t('newBest'))}</div>` : ''}
    <table class="dmg"><tr><td colspan="2" style="color:#aab3e0">${esc(t('resDamage'))}</td></tr>${dmg.map(([k, v]) => { const w = R.weapons.find(x => x.id === k); return `<tr><td>${WEAPONS[k].icon} ${esc(w && w.evo ? t('e_' + k) : t('w_' + k))}</td><td>${Math.round(v).toLocaleString()}</td></tr>`; }).join('')}</table>
    ${demoEnd ? fullBtn() : ''}
    <div class="row"><button class="btn${demoEnd ? '' : ' primary'}" data-act="retry">${esc(t('retry'))}</button><button class="btn" data-act="tomenu" data-back>${esc(t('menu'))}</button></div></div>`);
  if (!DEMO) un.forEach(n => toast('🔓 ' + t('unlocked', { x: n })));
  if (newBest && secs > 30) SND.play('level');
}
function unlockCheck() {
  const out = [], st = S.stats;
  for (const id in CHARS) {
    const c = CHARS[id].unlock; if (!c || S.unlocked.chars.includes(id)) continue;
    if ((c.time && st.bestAny >= c.time) || (c.kills && st.kills >= c.kills) || (c.boss && st.bosses >= c.boss) || (c.evo && st.evos >= c.evo) || (c.win && S.wins[c.win])) { S.unlocked.chars.push(id); out.push(NAMES[id]); }
  }
  for (const id in STAGES) {
    const c = STAGES[id].unlock; if (!c || S.unlocked.stages.includes(id)) continue;
    if ((c.time && (S.best[c.stage] || 0) >= c.time) || (c.win && S.wins[c.stage])) { S.unlocked.stages.push(id); out.push(t('s_' + id)); }
  }
  return out;
}

/* ---------------- actions ---------------- */
function startRun() {
  SND.init(); SND.bossMusic(false);
  newRun({ stage: sel.stage, char: sel.char, shop: S.shop, demo: DEMO, endless: sel.endless && !DEMO && !!S.wins[sel.stage] });
  R.viewR = Math.max(900, view.viewR + 40); achT = 1;
  mode = 'play'; hideUI(); hud.hidden = false; slotSig = ''; playSong(STAGES[sel.stage].song); SND.suspend(false);
  last = performance.now();
}
function toggleFullscreen() {
  if (window.kvDesktop && window.kvDesktop.toggleFullscreen) { window.kvDesktop.toggleFullscreen(); return; }
  if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
}
function act(a, v, el) {
  switch (a) {
    case 'play': chars(); break;
    case 'char': sel.char = v; stages(); break;
    case 'stage': sel.stage = v; startRun(); break;
    case 'shop': shop(); break;
    case 'records': records(); break;
    case 'achs': achs(); break;
    case 'coll': coll(); break;
    case 'settings': settings(menu); break;
    case 'psettings': settings(pauseMenu); break;
    case 'back': (back || menu)(); break;
    case 'buy': {
      const lv = S.shop[v] || 0, cost = shopCost(v, lv);
      if (lv < SHOP[v].max && S.coins >= cost) { S.coins -= cost; S.shop[v] = lv + 1; save(); SND.play('buy'); checkAch(null); shop(); const n = ui.querySelector(`[data-v="${v}"]`); if (n && !n.disabled) focusEl(n); }
      break;
    }
    case 'toggle':
      if (v === 'fullscreen') { toggleFullscreen(); setTimeout(() => settings(back), 300); break; }
      if (v === 'endless') { sel.endless = !sel.endless; stages(); const n = ui.querySelector('[data-v="endless"]'); if (n) focusEl(n); break; }
      S.set[v] = !S.set[v]; save(); el.classList.toggle('on', S.set[v]); break;
    case 'lang': S.set.lang = v; setLang(v); document.documentElement.lang = v; save(); settings(back); break;
    case 'resume': resume(); break;
    case 'restart': startRun(); break;
    case 'retry': startRun(); break;
    case 'tomenu': stopSong(); SND.suspend(false); attract(); menu(); break;
    case 'pick': pick(+v); break;
    case 'reroll': if (R.P.rerolls > 0) { R.P.rerolls--; choices = rollChoices(); renderLevel(); } break;
    case 'chestok': pendingChest = null; resume(); break;
    case 'store': window.open(STORE_URL, '_blank', 'noopener'); break;
    case 'quit': if (window.kvDesktop) window.kvDesktop.quit(); break;
  }
}

/* ---------------- input ---------------- */
const keys = {}; let lastInput = 'mouse', joy = null, padMove = [0, 0];
addEventListener('keydown', e => {
  lastInput = 'key'; audioOn();
  if (e.repeat && mode === 'play') return;
  keys[e.code] = true;
  if (e.code === 'F11') { e.preventDefault(); toggleFullscreen(); return; }
  if (mode === 'play') { if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pauseMenu(); } return; }
  if (mode === 'level' && /^Digit[1-4]$/.test(e.code)) { pick(+e.code.slice(5) - 1); return; }
  if (mode === 'level' && e.code === 'KeyR') { act('reroll'); return; }
  if (ui.hidden) return;
  const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code];
  if (dir) { if (document.activeElement && document.activeElement.type === 'range' && dir[0]) return; e.preventDefault(); nav(dir); return; }
  if (e.code === 'Escape') { e.preventDefault(); escBack(); return; }
  if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
    e.preventDefault();
    if (focused && ui.contains(focused)) focused.click(); else { const d = defaultEl(); if (d) focusEl(d); }
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'play') pauseMenu(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseMenu(); });
function escBack() { const b = ui.querySelector('[data-back]'); if (b) b.click(); else if (mode === 'pause') resume(); }
function nav([dx, dy]) {
  const els = [...ui.querySelectorAll('button.btn:not([disabled]), button.card:not([disabled]), .toggle, input[type=range]')].filter(el => el.offsetParent);
  if (!els.length) return;
  if (!focused || !ui.contains(focused)) { focusEl(defaultEl() || els[0]); return; }
  const r0 = focused.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bs = Infinity;
  for (const el of els) {
    if (el === focused) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
    const along = x * dx + y * dy; if (along <= 4) continue;
    const off = Math.abs(x * dy) + Math.abs(y * dx), sc = along + off * 2.2;
    if (sc < bs) { bs = sc; best = el; }
  }
  if (best) { focusEl(best); SND.play('click'); }
}
cv.addEventListener('pointerdown', e => {
  SND.init(); lastInput = e.pointerType === 'mouse' ? 'mouse' : 'touch';
  if (e.pointerType !== 'mouse') document.body.classList.add('touch');
  if (mode !== 'play') return;
  joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!joy || e.pointerId !== joy.id) return;
  let dx = (e.clientX - joy.x0) / 52, dy = (e.clientY - joy.y0) / 52; const l = Math.hypot(dx, dy);
  if (l > 1) { joy.x0 += (dx / l) * (l - 1) * 52; joy.y0 += (dy / l) * (l - 1) * 52; dx /= l; dy /= l; }
  joy.dx = dx; joy.dy = dy;
});
const endJoy = e => { if (joy && e.pointerId === joy.id) joy = null; };
cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') document.body.classList.add('touch'); lastInput = e.pointerType === 'mouse' ? 'mouse' : 'touch'; audioOn(); }, true);
$('pauseBtn').addEventListener('click', () => { if (mode === 'play') pauseMenu(); });
cv.addEventListener('contextmenu', e => e.preventDefault());

let padPrev = [], padNavT = 0;
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null;
  for (const g of pads) if (g && g.connected) { p = g; break; }
  if (!p) { padMove = [0, 0]; return; }
  const btn = i => !!(p.buttons[i] && p.buttons[i].pressed), edge = i => btn(i) && !padPrev[i];
  let ax = p.axes[0] || 0, ay = p.axes[1] || 0; if (Math.hypot(ax, ay) < 0.22) ax = ay = 0;
  if (btn(14)) ax = -1; if (btn(15)) ax = 1; if (btn(12)) ay = -1; if (btn(13)) ay = 1;
  padMove = [ax, ay];
  if (p.buttons.some(b => b.pressed)) { lastInput = 'pad'; audioOn(); }
  if (mode === 'play') { if (edge(9) || edge(8)) pauseMenu(); }
  else if (!ui.hidden) {
    padNavT -= dt;
    const m = Math.hypot(ax, ay);
    if (m > 0.5 && padNavT <= 0) { nav(Math.abs(ax) > Math.abs(ay) ? [Math.sign(ax), 0] : [0, Math.sign(ay)]); padNavT = 0.22; }
    if (m <= 0.5) padNavT = 0;
    if (edge(0) && focused && ui.contains(focused)) focused.click();
    if (edge(1)) escBack();
    if (edge(9) && mode === 'pause') resume();
    if (mode === 'level' && edge(3)) act('reroll');
  }
  padPrev = p.buttons.map(b => b.pressed);
}
function moveInput() {
  let x = 0, y = 0;
  if (keys.KeyA || keys.ArrowLeft) x--; if (keys.KeyD || keys.ArrowRight) x++;
  if (keys.KeyW || keys.ArrowUp) y--; if (keys.KeyS || keys.ArrowDown) y++;
  x += padMove[0]; y += padMove[1];
  if (joy) { x += joy.dx; y += joy.dy; }
  return [x, y];
}

/* ---------------- HUD ---------------- */
let slotSig = '', hudCache = {};
function setText(id, s) { if (hudCache[id] !== s) { hudCache[id] = s; $(id).textContent = s; } }
function hudUpdate() {
  if (!R || R.attract || hud.hidden) return;
  $('xpfill').style.width = Math.min(100, R.P.xp / R.P.need * 100).toFixed(1) + '%';
  setText('lvl', t('level', { n: R.P.level }));
  setText('timer', (R.endless ? '∞ ' : '') + fmt(R.t));
  setText('kills', '💀 ' + R.kills.toLocaleString());
  setText('coins', '🪙 ' + R.coins);
  const sig = R.weapons.map(w => w.id + w.lv + (w.evo ? 'e' : '')).join() + '|' + Object.entries(R.passives).join();
  if (sig !== slotSig) {
    slotSig = sig;
    $('wslots').innerHTML = R.weapons.map(w => `<div class="slot${w.evo ? ' evo' : ''}">${WEAPONS[w.id].icon}<b>${w.evo ? '★' : w.lv}</b></div>`).join('');
    $('pslots').innerHTML = Object.keys(R.passives).map(p => `<div class="slot">${PASSIVES[p].icon}<b>${R.passives[p]}</b></div>`).join('');
  }
  const bb = $('bossbar');
  if (R.boss) { bb.hidden = false; setText('bossname', t('b_boss' + R.boss.boss)); $('bossfill').style.width = Math.max(0, R.boss.hp / R.boss.maxHp * 100).toFixed(1) + '%'; }
  else bb.hidden = true;
}

/* ---------------- main loop ---------------- */
let last = performance.now(), perfAcc = 0, perfN = 0, perfT = 0, achT = 1;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  const stalled = dt > 0.25; if (dt > 0.05) dt = 0.05; if (dt < 0) dt = 0;
  pollPad(dt);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) nextToast(); }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) bannerEl.classList.remove('show'); }
  if (!R) return;
  if (!shotMode) {
    if (mode === 'play') {
      const [ix, iy] = moveInput(); step(dt, ix, iy, !!autoplay);
      achT -= dt; if (achT <= 0 && R && !R.over) { achT = 1; checkAch(R); }
      if (R && !R.over && pendingChest) openChest(pendingChest);
      else if (R && !R.over && !R.won && R.P.pend > 0 && autoplay !== 'test') openLevel();
    } else if (mode === 'menu') {
      step(dt, 0, 0, true);
      while (R.P.pend > 0) { applyChoice(rollChoices(1)[0]); R.P.pend--; }
      if (R.t > 600) attract();
    } else if (mode === 'over' && R.won) step(dt * 0.3, 0, 0, false);
  }
  draw(R, { shake: S.set.shake, nums: S.set.nums && !R.attract, joy: mode === 'play' && joy && (joy.dx || joy.dy) ? joy : null });
  hudUpdate();
  if (!stalled && mode === 'play') {
    perfAcc += dt; perfN++; perfT += dt;
    if (perfT > 3) { const avg = perfAcc / perfN; if (avg > 1 / 38 && view.q > 0) setQuality(view.q - 1); perfAcc = perfN = perfT = 0; }
  }
}

/* ---------------- start ---------------- */
SND.setVolumes(S.set.music, S.set.sfx);
attract(); menu();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------------- test hook (used by the screenshot and balance scripts) ---------------- */
window.__kv = {
  get R() { return R; }, get mode() { return mode; }, get S() { return S; }, VERSION,
  start(o) { Object.assign(sel, o || {}); startRun(); },
  // Runs the game quickly without drawing; picks the first upgrade each time.
  sim(sec, opt = {}) {
    autoplay = 'test'; const dt = 1 / 30;
    for (let i = 0; i < sec * 30 && R && !R.over; i++) {
      step(dt, 0, 0, true);
      while (R.P.pend > 0) { const c = rollChoices(); applyChoice(opt.pick ? opt.pick(c) : c[0]); R.P.pend--; }
    }
    autoplay = false;
    return { t: R.t, hp: R.P.hp, level: R.P.level, kills: R.kills, enemies: R.enemies.length, over: R.over, won: R.won, weapons: R.weapons.map(w => w.id + w.lv + (w.evo ? '*' : '')), passives: { ...R.passives }, coins: R.coins };
  },
  auto(on) { autoplay = on; },
  full() { DEMO = false; },
  apply(c) { applyChoice(c); },
  shot(scene, o = {}) {
    DEMO = false; shotMode = false; hideUI(); hud.hidden = true; pendingChest = null; bannerT = 0; bannerEl.classList.remove('show'); toasts.length = 0; toastT = 0; toastEl.hidden = true;
    S.unlocked = { chars: Object.keys(CHARS), stages: Object.keys(STAGES) }; S.coins = o.coins ?? 1240; S.best = { meadow: 900, cave: 900, volcano: 655 }; S.wins = { meadow: true, cave: true }; S.ach = {};
    S.shop = { might: 3, health: 2, recovery: 1, speed: 1, magnet: 2, growth: 2, greed: 1 };
    const run = (stage, char, t0, build, sec) => {
      sel.stage = stage; sel.char = char; startRun(); R.god = true; R.t = t0; R.evI = 99; R.bossI = 99; R.eliteT = 999;
      for (const [k, id, n, evo] of build) { for (let i = 0; i < n; i++) applyChoice({ k, id }); if (evo) { const w = R.weapons.find(x => x.id === id); w.evo = true; } }
      R.weapons.forEach(w => { w.s = wStats(w.id, w.lv, w.evo); });
      autoplay = 'test'; for (let i = 0; i < sec * 30; i++) { step(1 / 30, 0, 0, true); R.P.pend = 0; } autoplay = false; pendingChest = null;
      R.P.hp = R.st.maxHp * 0.8; mode = 'play'; hud.hidden = false; slotSig = ''; hudCache = {}; shotMode = true; R.nums.length = Math.min(R.nums.length, 14);
      R.P.level = Math.max(R.P.level, Math.round(t0 / 16)); R.kills = Math.max(R.kills, Math.round(t0 * 5.2)); R.coins = Math.max(R.coins, Math.round(t0 / 7)); R.P.xp = R.P.need * 0.62; R.enemies.forEach(e => { e.flash = 0; });
    };
    if (scene === 'title') { attract(); for (let i = 0; i < 300; i++) step(1 / 30, 0, 0, true); menu(); shotMode = true; }
    else if (scene === 'meadow') run('meadow', 'spark', 400, [['w', 'bolt', 6], ['w', 'orbit', 5], ['w', 'fireflies', 4], ['w', 'nova', 3], ['p', 'might', 3], ['p', 'haste', 2], ['p', 'magnet', 2]], 14);
    else if (scene === 'cave') run('cave', 'volt', 560, [['w', 'chain', 7, true], ['w', 'frost', 5], ['w', 'lance', 5], ['w', 'orbit', 4], ['p', 'might', 5], ['p', 'reach', 3], ['p', 'armor', 2]], 14);
    else if (scene === 'volcano') run('volcano', 'ember', 780, [['w', 'ember', 7, true], ['w', 'orbit', 7, true], ['w', 'bolt', 6], ['w', 'nova', 5], ['w', 'fireflies', 5], ['p', 'luck', 5], ['p', 'reach', 5], ['p', 'might', 4]], 14);
    else if (scene === 'boss') { run('meadow', 'frost', 300, [['w', 'frost', 6], ['w', 'bolt', 5], ['w', 'nova', 4], ['w', 'lance', 3], ['p', 'armor', 3], ['p', 'might', 2]], 4); shotMode = false; R.bossI = 0; R.t = 299.9; autoplay = 'test'; for (let i = 0; i < 260; i++) { step(1 / 30, 0, 0, true); R.P.pend = 0; } if (R.boss) { R.boss.x = R.P.x + 260; R.boss.y = R.P.y - 90; } step(1 / 30, 0, 0, true); autoplay = false; shotMode = true; hudCache = {}; }
    else if (scene === 'artbg') { run('cave', 'spark', 620, [['w', 'bolt', 8, true], ['w', 'orbit', 6], ['w', 'fireflies', 5], ['w', 'nova', 4], ['w', 'chain', 4], ['p', 'might', 3]], 14); hud.hidden = true; R.nums.length = 0; }
    else if (scene === 'levelup') { run('meadow', 'spark', 260, [['w', 'bolt', 4], ['w', 'orbit', 3], ['w', 'fireflies', 2], ['p', 'might', 1]], 8); shotMode = true; R.P.pend = 1; choices = [{ k: 'w', id: 'orbit' }, { k: 'w', id: 'chain' }, { k: 'p', id: 'haste' }]; mode = 'level'; renderLevel(); }
    else if (scene === 'lake') run('lake', 'luna', 700, [['w', 'disc', 7, true], ['w', 'prism', 7, true], ['w', 'mine', 6], ['w', 'frost', 4], ['w', 'orbit', 3], ['p', 'wisdom', 3], ['p', 'echo', 2], ['p', 'tempo', 3], ['p', 'might', 3]], 14);
    else if (scene === 'achs') { attract(); for (let i = 0; i < 200; i++) step(1 / 30, 0, 0, true); mode = 'menu'; ['first', 'surv5', 'surv10', 'meadow', 'cave', 'kills1k', 'total25k', 'evo1', 'evo3', 'lantern', 'slots', 'boss10', 'lv50', 'rich', 'heroes'].forEach(id => { S.ach[id] = 1; }); S.stats.kills = 61250; S.stats.lanterns = 50; S.stats.bestNoHit = 214; S.endBest = { meadow: 1015 }; S.seen = { w: Object.keys(WEAPONS), e: ['bolt', 'orbit', 'chain', 'disc', 'nova', 'prism'] }; shotMode = true; achs(); ui.querySelectorAll('.panel').forEach(p => { p.scrollTop = 0; }); ui.scrollTop = 0; }
    else if (scene === 'chars') { attract(); for (let i = 0; i < 200; i++) step(1 / 30, 0, 0, true); mode = 'menu'; chars(); shotMode = true; }
    else if (scene === 'shop') { attract(); for (let i = 0; i < 200; i++) step(1 / 30, 0, 0, true); mode = 'menu'; shop(); shotMode = true; }
    hudUpdate();
    return true;
  },
  lang(l) { setLang(l); S.set.lang = l; document.documentElement.lang = l; hudCache = {}; }
};
