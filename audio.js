// Kıvılcım sound: every effect and the music are synthesised with Web Audio (no audio files to download).
let ac = null, master, sfxGain, musGain, musFilter;
const last = {};
let gemCombo = 0, gemT = 0;
const vol = { music: 0.55, sfx: 0.8 };

function init() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C();
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = vol.sfx; sfxGain.connect(comp);
  musFilter = ac.createBiquadFilter(); musFilter.type = 'lowpass'; musFilter.frequency.value = 5200; musFilter.connect(comp);
  musGain = ac.createGain(); musGain.gain.value = vol.music * 0.5; musGain.connect(musFilter);
}
function setVolumes(music, sfx) { vol.music = music; vol.sfx = sfx; if (!ac) return; musGain.gain.setTargetAtTime(music * 0.5, ac.currentTime, 0.05); sfxGain.gain.setTargetAtTime(sfx, ac.currentTime, 0.05); }
function suspend(on) { if (!ac) return; if (on) ac.suspend(); else ac.resume(); }

function tone(f0, f1, dur, type, v, out = sfxGain, at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.012, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, v, freq, type = 'highpass', out = sfxGain, at = 0) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const GAP = { shoot: 0.07, hit: 0.035, kill: 0.04, gem: 0.025, hurt: 0.22, lance: 0.1, zap: 0.08, nova: 0.15, boom: 0.08, click: 0.03, disc: 0.12, mine: 0.07, lantern: 0.05 };
function play(name) {
  if (!ac || ac.state !== 'running') return;
  const now = ac.currentTime; if (GAP[name] && now - (last[name] || -9) < GAP[name]) return; last[name] = now;
  switch (name) {
    case 'shoot': tone(980, 640, 0.06, 'square', 0.03); break;
    case 'hit': noise(0.035, 0.05, 2400); break;
    case 'kill': tone(320, 110, 0.09, 'triangle', 0.05); break;
    case 'gem': { if (now - gemT > 0.6) gemCombo = 0; gemT = now; gemCombo = Math.min(gemCombo + 1, 24); tone(880 * Math.pow(2, gemCombo / 24), 1400 * Math.pow(2, gemCombo / 24), 0.07, 'sine', 0.05); break; }
    case 'hurt': tone(220, 80, 0.18, 'sawtooth', 0.09); noise(0.12, 0.08, 600, 'lowpass'); break;
    case 'lance': tone(1400, 300, 0.18, 'sawtooth', 0.035); break;
    case 'zap': noise(0.12, 0.07, 3000); tone(1800, 600, 0.1, 'square', 0.025); break;
    case 'nova': tone(240, 720, 0.25, 'sine', 0.07); break;
    case 'boom': noise(0.35, 0.16, 900, 'lowpass'); tone(110, 40, 0.3, 'sine', 0.12); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.08, sfxGain, i * 0.07)); break;
    case 'pick': [784, 988, 1318].forEach((f, i) => tone(f, f, 0.1, 'sine', 0.08, sfxGain, i * 0.05)); break;
    case 'chest': [523, 659, 784, 988, 1175, 1568].forEach((f, i) => tone(f, f * 1.01, 0.16, 'triangle', 0.07, sfxGain, i * 0.06)); break;
    case 'evolve': [392, 523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, f, 0.22, 'sawtooth', 0.05, sfxGain, i * 0.06)); break;
    case 'boss': tone(90, 45, 1.3, 'sawtooth', 0.14); noise(1.0, 0.08, 300, 'lowpass'); break;
    case 'bomb': noise(0.8, 0.25, 700, 'lowpass'); tone(160, 30, 0.7, 'sine', 0.2); break;
    case 'click': tone(700, 700, 0.04, 'triangle', 0.05); break;
    case 'buy': [660, 880, 1320].forEach((f, i) => tone(f, f, 0.08, 'square', 0.04, sfxGain, i * 0.05)); break;
    case 'death': [440, 370, 311, 262, 196].forEach((f, i) => tone(f, f * 0.98, 0.3, 'triangle', 0.09, sfxGain, i * 0.16)); break;
    case 'disc': noise(0.16, 0.05, 1800, 'bandpass'); tone(520, 900, 0.14, 'sine', 0.035); break;
    case 'mine': noise(0.22, 0.11, 1200, 'lowpass'); tone(300, 90, 0.2, 'triangle', 0.07); break;
    case 'lantern': [1568, 2093, 2637].forEach((f, i) => tone(f, f * 0.98, 0.12, 'sine', 0.05, sfxGain, i * 0.03)); noise(0.1, 0.05, 5000); break;
    case 'clock': [1318, 988, 1318, 1760].forEach((f, i) => tone(f, f, 0.16, 'sine', 0.07, sfxGain, i * 0.08)); break;
    case 'ach': [659, 784, 988, 1318].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.08, sfxGain, i * 0.09)); tone(1318, 1318, 0.5, 'sine', 0.05, sfxGain, 0.36); break;
    case 'win': [523, 523, 784, 784, 880, 1046, 1318, 1568].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.09, sfxGain, i * 0.11)); break;
  }
}

/* ---------------- music: a small four-chord loop per world, a little busier in boss fights ---------------- */
const SONGS = [
  { bpm: 112, root: 45, prog: [0, 8, 3, 10], scale: [0, 3, 7, 10, 12, 15] },   // A minor, the meadow at night
  { bpm: 104, root: 47, prog: [0, 5, 8, 7], scale: [0, 3, 7, 12, 14, 15] },     // B minor, the crystal caves
  { bpm: 126, root: 43, prog: [0, 1, 8, 7], scale: [0, 1, 7, 10, 12, 13] },     // G phrygian, the volcano
  { bpm: 92, root: 50, prog: [0, 7, 9, 5], scale: [0, 4, 7, 11, 12, 16] },      // D major, the menu
  { bpm: 98, root: 42, prog: [0, 3, 10, 5], scale: [0, 2, 3, 7, 10, 14] }       // F# minor, the frozen lake
];
const mt = { on: false, song: 0, step: 0, next: 0, boss: false, timer: 0 };
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function schedule() {
  if (!mt.on || !ac) return;
  const S = SONGS[mt.song], spb = 60 / S.bpm / 4;
  while (mt.next < ac.currentTime + 0.25) {
    const at = mt.next - ac.currentTime, st = mt.step % 64, bar = Math.floor(st / 16), beat = st % 16, ch = S.root + S.prog[bar];
    if (beat % 4 === 0) tone(midi(ch - 12), midi(ch - 12), spb * 3.2, 'triangle', 0.16, musGain, at);
    if (mt.boss && beat % 2 === 1) tone(midi(ch - 12), midi(ch - 12), spb * 0.8, 'square', 0.05, musGain, at);
    if (beat % 2 === 0) { const n = ch + 12 + S.scale[(beat / 2 + bar) % S.scale.length]; tone(midi(n), midi(n), spb * 1.6, 'square', 0.025, musGain, at); }
    if (beat === 0) [0, 7, 12].forEach(iv => tone(midi(ch + iv), midi(ch + iv), spb * 14, 'sine', 0.03, musGain, at));
    if (beat % 4 === 2 || (mt.boss && beat % 2 === 1)) noise(0.04, mt.boss ? 0.05 : 0.03, 7000, 'highpass', musGain, at);
    if (mt.boss && beat % 8 === 0) { noise(0.12, 0.1, 140, 'lowpass', musGain, at); tone(70, 40, 0.15, 'sine', 0.18, musGain, at); }
    mt.next += spb; mt.step++;
  }
}
function music(song) {
  if (!ac) return; if (mt.on && mt.song === song) return;
  mt.on = true; mt.song = song; mt.step = 0; mt.next = ac.currentTime + 0.1; mt.boss = false;
  if (!mt.timer) mt.timer = setInterval(schedule, 60);
}
function stopMusic() { mt.on = false; }
function bossMusic(on) { mt.boss = on; }

export const SND = { init, play, setVolumes, music, stopMusic, bossMusic, suspend };
