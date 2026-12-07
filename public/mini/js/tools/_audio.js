import { loadScript } from '../kit.js';

export async function decodeFile(file) {
  const buf = await file.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  try {
    return await new Promise((ok, no) => { const p = ac.decodeAudioData(buf, ok, no); if (p && p.then) p.then(ok, no); });
  } catch { throw new Error('ما كدرت أقرا الصوت من هذا الملف — جرّب صيغة MP4 أو MP3'); }
  finally { ac.close?.(); }
}

// يقص جزء من الصوت ويرجعه قنوات Float32
export function slice(ab, start = 0, end = ab.duration, fadeIn = 0, fadeOut = 0) {
  const sr = ab.sampleRate, a = Math.floor(start * sr), b = Math.min(ab.length, Math.floor(end * sr)), n = Math.max(0, b - a);
  const chans = [];
  for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) {
    const d = ab.getChannelData(c).subarray(a, b), o = new Float32Array(n); o.set(d);
    const fi = Math.floor(fadeIn * sr), fo = Math.floor(fadeOut * sr);
    for (let i = 0; i < fi && i < n; i++) o[i] *= i / fi;
    for (let i = 0; i < fo && i < n; i++) o[n - 1 - i] *= i / fo;
    chans.push(o);
  }
  return { chans, sr };
}

const toI16 = (f) => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7fff; } return o; };

export async function toMp3({ chans, sr }, kbps = 192, onProgress) {
  await loadScript('vendor/lame.min.js');
  const L = window.lamejs, nc = chans.length;
  const enc = new L.Mp3Encoder(nc, sr, kbps);
  const l = toI16(chans[0]), r = nc > 1 ? toI16(chans[1]) : null;
  const out = [], block = 1152 * 40;
  for (let i = 0; i < l.length; i += block) {
    const a = l.subarray(i, i + block);
    const m = nc > 1 ? enc.encodeBuffer(a, r.subarray(i, i + block)) : enc.encodeBuffer(a);
    if (m.length) out.push(new Uint8Array(m));
    if ((i / block) % 20 === 0) { onProgress?.(i / l.length); await new Promise((z) => setTimeout(z, 0)); }
  }
  const e = enc.flush(); if (e.length) out.push(new Uint8Array(e));
  onProgress?.(1);
  return new Blob(out, { type: 'audio/mpeg' });
}

export function toWav({ chans, sr }) {
  const nc = chans.length, n = chans[0].length, buf = new ArrayBuffer(44 + n * nc * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * nc * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, nc, true); v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * nc * 2, true);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Blob([buf], { type: 'audio/wav' });
}

export function drawWave(cv, ab, sel) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, d = ab.getChannelData(0), step = Math.max(1, Math.floor(d.length / W));
  const css = getComputedStyle(document.documentElement);
  x.clearRect(0, 0, W, H);
  for (let i = 0; i < W; i++) {
    let mx = 0; const o = i * step; for (let j = 0; j < step; j += 16) { const s = Math.abs(d[o + j] || 0); if (s > mx) mx = s; }
    const t = i / W * ab.duration, inSel = sel && t >= sel[0] && t <= sel[1];
    x.fillStyle = inSel ? '#e60012' : (css.getPropertyValue('--muted').trim() || '#888');
    x.globalAlpha = inSel ? 1 : 0.4;
    const bh = Math.max(1, mx * H * 0.92); x.fillRect(i, (H - bh) / 2, 1, bh);
  }
  x.globalAlpha = 1;
}
export const mmss = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = (s % 60).toFixed(1); return `${m}:${r.padStart(4, '0')}`; };
