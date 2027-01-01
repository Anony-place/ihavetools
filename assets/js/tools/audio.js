// =============================================================================
// iHaveTools — Audio & Video engines (client-side, dependency-free).
//   • Pure DSP/parsing helpers are exported for tests and run anywhere.
//   • Web Audio API is used lazily (only on user action) so pages never crash
//     in environments without audio hardware.
//   • Video tools use the browser's built-in decoders (decodeAudioData for
//     audio tracks) and a hand-written ISO-BMFF/MP4 box parser — no uploads.
// =============================================================================
import {
  h, field, input, textarea, select, resultPanel, segControl, btn, actionsRow, statusLine, statsGrid, table,
  toast, copyText, downloadText, privacyNote, mountTool, dropzone, readFile, fmtBytes, downloadBlob,
} from '../ui.js';

/* ═══════════════════════════ Pure audio helpers ═══════════════════════════ */

/** Render a waveform to Float32 samples. Pure — used for the tone generator. */
export function synthesizeSamples({ freq = 440, wave = 'sine', seconds = 2, sampleRate = 44100, volume = 0.8 }) {
  if (!(freq >= 1 && freq <= 20000)) throw new Error('Frequency must be between 1 and 20000 Hz.');
  if (!(volume >= 0 && volume <= 1)) throw new Error('Volume must be between 0 and 100%.');
  if (!(seconds >= 0.01 && seconds <= 60)) throw new Error('Duration must be between 0.01 and 60 seconds.');
  if (!Number.isInteger(sampleRate) || sampleRate < 1 || sampleRate > 384000) throw new Error('Sample rate must be a whole number between 1 and 384000 Hz.');
  if (freq > sampleRate / 2) throw new Error('Frequency must not exceed half the sample rate (Nyquist limit).');
  if (!['sine', 'square', 'sawtooth', 'triangle'].includes(wave)) throw new Error('Choose a valid waveform.');
  const n = Math.max(1, Math.round(seconds * sampleRate));
  if (n > 30000000) throw new Error('Generated audio exceeds 30 million samples.');
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const ph = (t * freq) % 1;
    let v;
    switch (wave) {
      case 'square': v = ph < 0.5 ? 1 : -1; break;
      case 'sawtooth': v = 2 * ph - 1; break;
      case 'triangle': v = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; break;
      default: v = Math.sin(2 * Math.PI * freq * t); // sine
    }
    out[i] = v * volume;
  }
  // 3 ms fade-in/out to avoid clicks at the edges
  const fade = Math.min(Math.round(sampleRate * 0.003), Math.floor(n / 2));
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    out[i] *= g;
    out[n - 1 - i] *= g;
  }
  return out;
}

/** Change playback speed by linear resampling (pitch shifts, like “speed” in players). */
export function resampleLinear(data, rate) {
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('Speed must be finite and greater than 0.');
  if (!data.length || data.length / rate > 30000000) throw new Error('Audio is empty or output exceeds 30 million samples.');
  if (rate === 1) return data.slice();
  const outLen = Math.max(1, Math.floor(data.length / rate));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const src = i * rate;
    const i0 = Math.floor(src);
    const frac = src - i0;
    const a = data[i0] ?? 0;
    const b = data[i0 + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Multiply samples by a gain, hard-clamped to [-1, 1] to avoid clipping. */
export function applyGain(data, gain) {
  if (!Number.isFinite(gain) || gain < 0) throw new Error('Volume factor must be finite and non-negative.');
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = Math.max(-1, Math.min(1, data[i] * gain));
  return out;
}

/** Encode planar channel data into a 16-bit PCM WAV ArrayBuffer. Pure. */
export function encodeWav(channels, sampleRate) {
  const nCh = channels.length;
  if (!nCh || nCh > 32) throw new Error('Audio must have between 1 and 32 channels.');
  if (!Number.isInteger(sampleRate) || sampleRate < 1 || sampleRate > 384000) throw new Error('Invalid WAV sample rate.');
  const n = channels[0].length;
  if (!n || n * nCh > 30000000) throw new Error('Audio is empty or exceeds 30 million total samples.');
  if (channels.some(ch => ch.length !== n)) throw new Error('All audio channels must have the same length.');
  const bytesPerSample = 2;
  const dataSize = n * nCh * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const dv = new DataView(buf);
  const wstr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); dv.setUint32(4, 36 + dataSize, true); wstr(8, 'WAVE');
  wstr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, nCh, true); dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * nCh * bytesPerSample, true);
  dv.setUint16(32, nCh * bytesPerSample, true); dv.setUint16(34, 16, true);
  wstr(36, 'data'); dv.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nCh; c++) {
      const sample = channels[c][i];
      if (!Number.isFinite(sample)) throw new Error('Audio contains an invalid sample.');
      const s = Math.max(-1, Math.min(1, sample));
      dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      off += 2;
    }
  }
  return buf;
}

/** Slice an AudioBuffer-like {sampleRate, numberOfChannels, getChannelData} between two times. */
export function sliceBuffer(buf, startSec, endSec) {
  const sr = buf.sampleRate;
  if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || startSec < 0 || endSec <= startSec || endSec > buf.length / sr) throw new Error('Choose a valid range within the audio duration; end must be after start.');
  const s0 = Math.max(0, Math.round(startSec * sr));
  const s1 = Math.min(buf.length, Math.round(endSec * sr));
  if (s1 <= s0) throw new Error('The selected range is too short.');
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c).slice(s0, s1));
  return { channels: chans, sampleRate: sr };
}

/* ═══════════════════════════ MP4 / ISO-BMFF parser ═══════════════════════════ */

function fourcc(dv, off) { return String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3)); }

/** Parse the interesting parts of an MP4/MOV file. Pure — throws readable errors. */
export function parseMp4(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 8) throw new Error('File is too small to be an MP4.');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), total = bytes.byteLength;
  const topBoxes = [], tracks = [], warnings = []; let ftyp = null, mvhd = null, boxCount = 0;
  const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
  const read64 = (offset, isDuration = false) => {
    const v = dv.getBigUint64(offset);
    if (isDuration && v === 0xffffffffffffffffn) return null;
    if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('MP4 contains a size or duration too large to inspect safely.');
    return Number(v);
  };
  const walk = (start, end, depth, track = null) => {
    if (depth > 6) throw new Error('MP4 box nesting exceeds the supported limit.');
    for (let pos = start; pos < end;) {
      if (++boxCount > 50000) throw new Error('MP4 contains too many boxes to inspect.');
      if (end - pos < 8) throw new Error('MP4 is truncated or has an incomplete box header.');
      const declared = dv.getUint32(pos), type = fourcc(dv, pos + 4);
      let header = 8, size = declared;
      if (declared === 1) { if (end-pos < 16) throw new Error('MP4 has a truncated extended box header.'); header = 16; size = read64(pos+8); }
      else if (declared === 0) size = end-pos;
      if (size < header || size > end-pos) throw new Error(`MP4 box “${type}” has an invalid or truncated size.`);
      const body=pos+header, limit=pos+size, available=limit-body;
      const need = (n) => { if (available < n) throw new Error(`MP4 box “${type}” is truncated.`); };
      if (depth === 0) topBoxes.push({type,size});
      if (type === 'ftyp' && !ftyp) {need(4);ftyp=fourcc(dv,body);}
      if (type === 'trak') { track={}; tracks.push(track); }
      if (type === 'mvhd' && !mvhd) {
        need(4); const v=dv.getUint8(body); if(v!==0 && v!==1) throw new Error('Unsupported MP4 movie header version.');
        need(v===1 ? 32 : 20); const duration=v===1 ? read64(body+24, true) : dv.getUint32(body+16);
        mvhd={timescale:dv.getUint32(body+(v===1?20:12)),duration:duration === 0xffffffff && v === 0 ? null : duration};
      }
      if (type === 'tkhd' && track) {
        need(4);const v=dv.getUint8(body);if(v!==0 && v!==1) throw new Error('Unsupported MP4 track header version.');
        const base=body+(v===1?88:76);need((v===1?88:76)+8);
        Object.assign(track,{id:dv.getUint32(body+(v===1?20:12)),width:dv.getUint32(base)/65536,height:dv.getUint32(base+4)/65536});
      }
      if (type === 'mdhd' && track) {
        need(4);const v=dv.getUint8(body);if(v!==0 && v!==1) throw new Error('Unsupported MP4 media header version.');
        need(v===1 ? 32 : 20); track.timescale=dv.getUint32(body+(v===1?20:12));
        const duration=v===1 ? read64(body+24, true) : dv.getUint32(body+16);track.duration=duration===0xffffffff && v===0 ? null : duration;
      }
      if (type === 'hdlr' && track) {need(12);track.handler=fourcc(dv,body+8);}
      if (type === 'stsd' && track) {
        need(8);const entries=dv.getUint32(body+4);
        if(entries) {need(16); const entrySize=dv.getUint32(body+8);if(entrySize<8 || entrySize>available-8) throw new Error('MP4 sample description is truncated.');track.codec=fourcc(dv,body+12);}
      }
      if (containers.has(type)) walk(body,limit,depth+1,track);
      pos=limit;
    }
  };
  walk(0,total,0);
  if (!topBoxes.some(b => ['ftyp','moov'].includes(b.type))) throw new Error('This does not look like an MP4/MOV file (no file type or movie box found).');
  if (!topBoxes.some(b=>b.type==='moov')) warnings.push('Movie metadata box not found; track details may be unavailable.');
  if (topBoxes.some(b=>b.type==='moof')) warnings.push('Fragmented MP4: duration and track metadata may be incomplete.');
  return {ftyp,mvhd,tracks,topBoxes,size:total,warnings};
}

function secFmt(sec) {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? `${h}h ` : '') + `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** Decode a file with the browser's audio decoder. Lazily creates/closes an AudioContext. */
async function decodeAudio(file, status) {
  if (file.size > 100 * 1024 * 1024) throw new Error('Choose a file no larger than 100 MiB.');
  const bytes = await readFile(file, 'buffer');
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error('This browser cannot decode audio (no Web Audio support).');
  const ctx = new Ctx();
  try {
    const buf = await new Promise((resolve, reject) => {
      ctx.decodeAudioData(bytes, resolve, () => reject(new Error('The browser could not decode this file’s audio. It may be an unsupported format, DRM-protected, or have no audio track.')));
    });
    if (buf.length * buf.numberOfChannels > 30000000) throw new Error('Decoded audio is too large; use a shorter or lower-channel file (maximum 30 million total samples).');
    return buf;
  } finally { ctx.close().catch(() => {}); }
}

// Deliberately narrow plain-text subtitle subset: reject rather than silently
// discard WebVTT settings, metadata or markup during conversion.
export function convertSimpleSubtitles(raw, source, target, offsetText) {
  if (!['srt','vtt'].includes(source) || !['srt','vtt'].includes(target)) throw new Error('Choose SRT or WebVTT formats.');
  raw=String(raw); if(raw.length>1000000) throw new Error('Subtitle text exceeds 1,000,000 characters.');
  const offset=String(offsetText).trim();
  if (!/^[+-]?\d{1,6}(?:\.\d{1,3})?$/.test(offset)) throw new Error('Offset must be seconds with at most 3 decimal places, up to 999999 seconds.');
  const shift=Math.round(Number(offset)*1000), normalized=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  let blocks=normalized.split(/\n[ \t]*\n/);
  if(source==='vtt') { if(blocks.shift()!=='WEBVTT') throw new Error('WebVTT must start with a plain WEBVTT header; metadata is not supported.'); }
  if(!blocks.length || blocks.length>10000 || !blocks[0]) throw new Error('Enter 1–10,000 subtitle cues.');
  let previous=-1;
  const readTime=(t)=>{const m=source==='srt' ? /^(\d{2,4}):([0-5]\d):([0-5]\d),(\d{3})$/.exec(t) : /^(?:(\d{2,4}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/.exec(t); if(!m) throw new Error(`Invalid ${source.toUpperCase()} timestamp: ${t}.`); return ((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);};
  const format=(ms)=>{const h=Math.floor(ms/3600000);if(h>9999) throw new Error('Shifted timestamp exceeds 9999 hours.'); const m=Math.floor(ms/60000)%60, sec=Math.floor(ms/1000)%60, milli=ms%1000;return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}${target==='srt'?',':'.'}${String(milli).padStart(3,'0')}`;};
  const cues=blocks.map((block,i)=>{const lines=block.split('\n'); let ident=null;
    if(!lines[0].includes('-->')) ident=lines.shift();
    if(source==='srt' && !/^\d+$/.test(ident||'')) throw new Error(`Cue ${i+1}: SRT needs a numeric cue identifier.`);
    if(source==='vtt' && ident && (/^(NOTE|STYLE|REGION)(?:[ \t]|$)/.test(ident) || ident.includes('-->'))) throw new Error('WebVTT metadata blocks are not supported.');
    const match=/^(\S+) +--> +(\S+)$/.exec(lines.shift()||''); if(!match) throw new Error(`Cue ${i+1}: invalid timing or unsupported cue settings.`);
    const start=readTime(match[1]), end=readTime(match[2]);
    if(end<=start) throw new Error(`Cue ${i+1}: end must be after start.`);
    if((source==='vtt' || target==='vtt') && start<previous) throw new Error(`Cue ${i+1}: WebVTT cue starts must be in order.`);
    previous=start;
    if(!lines.length || lines.some(line=>!line.trim() || /[<>]|-->/.test(line))) throw new Error(`Cue ${i+1}: plain text only; markup or empty cue text is not supported.`);
    if(start+shift<0) throw new Error(`Cue ${i+1}: shift would place a timestamp before zero; choose a smaller offset.`);
    return `${target==='srt'?`${i+1}\n`:''}${format(start+shift)} --> ${format(end+shift)}\n${lines.join('\n')}`;
  });
  return {text:(target==='vtt'?'WEBVTT\n\n':'')+cues.join('\n\n')+'\n',count:cues.length};
}

export function videoBitratePlan({seconds, audioKbps, videoMbps, targetMB, mode}) {
  for(const [name,value,min,max] of [['Duration',seconds,0.001,3600000],['Audio bitrate',audioKbps,0,100000], ...(mode==='size'?[['Video bitrate',videoMbps,0,100000]]:[['Target size',targetMB,0.001,100000000]])])
    if(!Number.isFinite(value)||value<min||value>max) throw new Error(`${name} must be between ${min} and ${max}.`);
  if(!['size','bitrate'].includes(mode)) throw new Error('Choose a calculation mode.');
  const video=mode==='size'?videoMbps:(targetMB*8/seconds-audioKbps/1000);
  if(video<0) throw new Error('Audio alone exceeds the target size; increase the size or reduce audio bitrate.');
  return { videoMbps:video, audioKbps, seconds, sizeMB:(video+audioKbps/1000)*seconds/8, videoMB:video*seconds/8, audioMB:audioKbps*seconds/8000 };
}

export function slowMotionPlan(seconds, captureFps, playbackFps) {
  for(const [label,n,min,max] of [['Duration',seconds,0.001,360000],['Capture FPS',captureFps,0.001,1000],['Playback FPS',playbackFps,0.001,1000]]) if(!Number.isFinite(n)||n<min||n>max)throw new Error(`${label} must be between ${min} and ${max}.`);
  const exactFrames=seconds*captureFps, frames=Math.round(exactFrames); if(frames<1)throw new Error('Duration and capture FPS must represent at least one whole frame.');
  return {frames,seconds:frames/playbackFps,sourceSeconds:frames/captureFps,speedPercent:playbackFps/captureFps*100,rounded:Math.abs(exactFrames-frames)>1e-8};
}

export function formatRecDuration(ms) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const totalTenths = Math.floor(safe / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function mergeFloat32Chunks(chunks = []) {
  if (!Array.isArray(chunks) || !chunks.length) return new Float32Array(0);
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/* ═══════════════════════════ Tool definitions ═══════════════════════════ */
const defs = {
  'slow-motion-calculator'(root) {
    const duration=input({type:'number',min:'0.001',max:'360000',step:'any',value:'10'}),capture=input({type:'number',min:'0.001',max:'1000',step:'any',value:'120'}),playback=input({type:'number',min:'0.001',max:'1000',step:'any',value:'24'}),out=resultPanel({label:'Conform estimate'}),status=statusLine('');
    const change=()=>{out.placeholder();status.set('Inputs changed. Calculate again.');}; for(const el of [duration,capture,playback])el.addEventListener('input',change);
    const run=()=>{try{const number=el=>el.value.trim()===''?NaN:Number(el.value);const r=slowMotionPlan(number(duration),number(capture),number(playback)),fmt=n=>Number(n.toPrecision(10)).toLocaleString('en-US',{maximumFractionDigits:6});out.set(`Frames: ${r.frames.toLocaleString('en-US')}\nConformed duration: ${fmt(r.seconds)} seconds\nEffective source duration: ${fmt(r.sourceSeconds)} seconds\nPlayback speed: ${fmt(r.speedPercent)}%`);status.set(`${r.rounded?'Frame count rounded to the nearest whole frame. ':'Exact whole-frame count. '}Assumes every frame is retained and played at a constant target rate.`, 'info');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(h('div',{class:'field-row'},field({label:'Recorded duration (seconds)',control:duration}),field({label:'Capture frame rate (fps)',control:capture}),field({label:'Playback frame rate (fps)',control:playback})),actionsRow(btn({label:'Calculate slow motion',onClick:run})),status,out.panel);
  },

  'subtitle-converter'(root) {
    const text=textarea({rows:12,placeholder:'1\n00:00:01,000 --> 00:00:03,000\nHello!'}), source=select({options:[{v:'srt',t:'SRT'},{v:'vtt',t:'WebVTT'}],value:'srt'}), target=select({options:[{v:'vtt',t:'WebVTT'},{v:'srt',t:'SRT'}],value:'vtt'}), offset=input({type:'text',value:'0',inputmode:'decimal'}), out=resultPanel({label:'Converted subtitles'}), status=statusLine('');
    const clear=()=>{out.placeholder();status.set('Input changed. Convert again.');};
    for(const el of [text,source,target,offset]) el.addEventListener(el.tagName==='SELECT'?'change':'input',clear);
    const run=()=>{try{const r=convertSimpleSubtitles(text.value,source.value,target.value,offset.value);out.set(r.text);status.set(`${r.count} cues converted. Copy or download the .${target.value} file. Review in your player.`, 'success');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(field({label:'Subtitle text',control:text,hint:'Paste plain-text SRT or WebVTT. No styles, cue settings or metadata; max 1,000,000 characters.'}),h('div',{class:'field-row'},field({label:'Input format',control:source}),field({label:'Output format',control:target}),field({label:'Shift seconds',control:offset,hint:'Positive delays; negative advances. Up to 3 decimals.'})),actionsRow(btn({label:'Convert subtitles',onClick:run}),btn({label:'Download subtitles',variant:'secondary',onClick:()=>{if(!out.text){status.set('Convert subtitles before downloading.','error');return;} downloadText(out.text,`subtitles.${target.value}`);}}),btn({label:'Clear',variant:'ghost',onClick:()=>{text.value='';out.placeholder();status.set('Cleared.');}})),status,out.panel);
  },
  'video-bitrate-calculator'(root) {
    const mode=select({options:[{v:'size',t:'Estimate file size'},{v:'bitrate',t:'Find video bitrate for target size'}],value:'size'}), duration=input({type:'number',min:'0.001',max:'3600000',step:'any',value:'600'}), audio=input({type:'number',min:'0',max:'100000',step:'any',value:'128'}), video=input({type:'number',min:'0',max:'100000',step:'any',value:'10'}), size=input({type:'number',min:'0.001',max:'100000000',step:'any',value:'750'}), videoField=field({label:'Video bitrate (Mbps)',control:video}), sizeField=field({label:'Target file size (decimal MB)',control:size}), out=resultPanel({label:'Bitrate estimate'}),status=statusLine('');
    const update=()=>{videoField.hidden=mode.value!=='size';sizeField.hidden=mode.value!=='bitrate';out.placeholder();status.set('Inputs changed. Calculate again.');};
    mode.addEventListener('change',update);for(const el of [duration,audio,video,size])el.addEventListener('input',update);
    const run=()=>{try{const num=(el)=>el.value.trim()===''?NaN:Number(el.value);const r=videoBitratePlan({mode:mode.value,seconds:num(duration),audioKbps:num(audio),videoMbps:num(video),targetMB:num(size)}); const f=n=>Number(n.toPrecision(9)).toLocaleString('en-US',{maximumFractionDigits:8});out.set(`Estimated total: ${f(r.sizeMB)} MB (${f(r.sizeMB*1000000/1073741824)} GiB)\nVideo bitrate: ${f(r.videoMbps)} Mbps\nVideo data: ${f(r.videoMB)} MB\nAudio data: ${f(r.audioMB)} MB`);status.set('Ideal estimate only: container overhead and variable bitrate can change the final size. Leave headroom.', 'info');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(h('div',{class:'field-row'},field({label:'Calculation',control:mode}),field({label:'Duration (seconds)',control:duration}),field({label:'Audio bitrate (kbps)',control:audio}),videoField,sizeField),actionsRow(btn({label:'Calculate estimate',onClick:run})),status,out.panel);update();
  },

  /* ---------- Tone generator ---------- */
  'tone-generator'(root) {
    let wave = 'sine', revision = 0, ctx = null, activeSource = null;
    const stopPlaying = () => { if (activeSource) { try { activeSource.stop(); } catch {} activeSource = null; } };
    const freq = input({ type: 'number', min: 1, max: 20000, step: '1', value: '440' });
    const slider = input({ type: 'range', min: '20', max: '2000', step: '1', value: '440' });
    const vol = input({ type: 'range', min: '0', max: '100', step: '1', value: '60' });
    const dur = input({ type: 'number', min: 0.1, max: 60, step: '0.1', value: '2' });
    const grid = statsGrid();
    const status = statusLine('Pick a frequency, then play it or download it as a WAV file.');
    slider.addEventListener('input', () => { freq.value = slider.value; });
    freq.addEventListener('input', () => { const v = Number(freq.value); if (v >= 20 && v <= 2000) slider.value = String(v); });
    const build = () => {
      if (!freq.value.trim() || !dur.value.trim()) throw new Error('Enter a frequency and duration.');
      const hz = Number(freq.value), seconds = Number(dur.value);
      if (!Number.isFinite(seconds) || seconds < 0.1 || seconds > 60) throw new Error('Duration must be between 0.1 and 60 seconds.');
      const samples = synthesizeSamples({ freq: hz, wave, seconds, volume: Number(vol.value) / 100 });
      const wav = encodeWav([samples], 44100);
      grid.set([
        { label: 'Frequency', value: `${freq.value} Hz` },
        { label: 'Waveform', value: wave },
        { label: 'Duration', value: `${dur.value} s` },
        { label: 'WAV size', value: fmtBytes(wav.byteLength) },
      ]);
      return wav;
    };
    const invalidate = () => { revision++; stopPlaying(); grid.replaceChildren(); status.set('Settings changed. Play or download again.', 'info'); };
    root.addEventListener('input', invalidate); root.addEventListener('change', invalidate);
    window.addEventListener('pagehide', () => { revision++; stopPlaying(); if (ctx) { ctx.close().catch(() => {}); ctx = null; } });
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Waveform', control: segControl({
          options: [{ v: 'sine', t: 'Sine' }, { v: 'square', t: 'Square' }, { v: 'sawtooth', t: 'Sawtooth' }, { v: 'triangle', t: 'Triangle' }],
          value: 'sine', onChange: (v) => { wave = v; invalidate(); },
        }) }),
        field({ label: 'Frequency (Hz, 1–20000)', hint: 'A4 = 440 Hz. Middle C ≈ 261.6 Hz.', control: freq }),
        field({ label: 'Duration (seconds, 0.1–60)', control: dur })),
      h('div', { class: 'field-row' },
        field({ label: 'Fine tune (20–2000 Hz)', control: slider }),
        field({ label: 'Volume (%)', control: vol })),
      grid,
      actionsRow(
        btn({ label: 'Play tone', icon: 'zap', onClick: () => {
          const token = ++revision; stopPlaying();
          try {
            const wav = build();
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) { status.set('This browser cannot play audio. You can still download the WAV.', 'error'); return; }
            ctx = ctx || new Ctx();
            const playContext = ctx, description = `${freq.value} Hz ${wave} for ${dur.value} s`;
            status.set('Preparing audio…', 'info');
            playContext.decodeAudioData(wav, (buf) => {
              if (token !== revision) return;
              try {
                const src = playContext.createBufferSource();
                activeSource = src;
                src.buffer = buf; src.connect(playContext.destination);
                src.onended = () => { if (activeSource === src) activeSource = null; };
                src.start();
                status.set(`Playing ${description}…`, 'success');
              } catch (e) { if (token === revision) status.set(e.message, 'error'); }
            }, () => { if (token === revision) status.set('Playback failed — try downloading the WAV instead.', 'error'); });
          } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
        } }),
        btn({ label: 'Download WAV', variant: 'secondary', icon: 'download', onClick: () => {
          try {
            const wav = build();
            if (!downloadBlob(new Blob([wav], { type: 'audio/wav' }), `tone-${freq.value}hz-${wave}.wav`)) throw new Error('Could not start the WAV download in this browser.');
            status.set(`WAV download requested — ${fmtBytes(wav.byteLength)}.`, 'success');
          } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
        } })),
      status, privacyNote('The tone is generated mathematically in your browser. Nothing is recorded or sent anywhere.'));
    try { build(); } catch { /* keep the empty grid if defaults are invalid */ }
  },

  /* ---------- Audio trimmer ---------- */
  'audio-trimmer'(root) {
    let audio = null, revision = 0, playing = null;
    const stopPlaying = () => {
      const active = playing; playing = null;
      if (active) { try { active.source.stop(); } catch {} active.ctx.close().catch(() => {}); }
    };
    window.addEventListener('pagehide', () => { revision++; stopPlaying(); }, { once: true });
    const info = statsGrid();
    const start = input({ type: 'number', min: 0, step: '0.01', value: '0' });
    const end = input({ type: 'number', min: 0, step: '0.01', value: '0' });
    const status = statusLine('Drop an audio file to get started. Decoding happens in your browser. Files up to 100 MiB and 30 million decoded samples are supported.');
    const zone = dropzone({
      accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac',
      title: 'Choose an audio file or drop it here',
      sub: 'MP3, WAV, OGG, M4A… — decoded locally by your browser, never uploaded',
      onReject: () => { revision++; stopPlaying(); audio = null; info.replaceChildren(); zone.clear(); status.set('Selection rejected. Choose a file no larger than 100 MiB.', 'error'); },
      onFiles: async ([file]) => {
        zone.clear(); stopPlaying();
        const token = ++revision; audio = null; info.replaceChildren();
        try {
          status.set(`Decoding “${file.name}” (${fmtBytes(file.size)})…`);
          const decoded = await decodeAudio(file, status);
          if (token !== revision) return;
          audio = decoded;
          info.set([
            { label: 'Duration', value: secFmt(audio.duration), kind: 'good' },
            { label: 'Channels', value: audio.numberOfChannels === 1 ? 'Mono' : audio.numberOfChannels === 2 ? 'Stereo' : String(audio.numberOfChannels) },
            { label: 'Sample rate', value: `${audio.sampleRate.toLocaleString()} Hz` },
            { label: 'File', value: fmtBytes(file.size) },
          ]);
          start.value = '0';
          end.value = String(audio.duration);
          status.set(`Loaded “${file.name}”. Choose the part to keep, then export.`, 'success');
        } catch (e) { if (token === revision) { audio = null; info.replaceChildren(); status.set(e.message, 'error'); } }
      },
    });
    for (const el of [start, end]) el.addEventListener('input', () => { stopPlaying(); status.set('Selection changed. Play or export again.', 'info'); });
    const playBtn = btn({ label: 'Play selection', variant: 'secondary', icon: 'zap', onClick: () => {
      try {
        if (!audio) { status.set('Load an audio file first.', 'error'); return; }
        const sel = sliceBuffer(audio, start.value === '' ? NaN : Number(start.value), end.value === '' ? NaN : Number(end.value));
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) throw new Error('This browser cannot play audio.');
        stopPlaying();
        const ctx = new Ctx();
        try {
          const buf = ctx.createBuffer(sel.channels.length, sel.channels[0].length, sel.sampleRate);
          sel.channels.forEach((ch, c) => buf.copyToChannel(ch, c));
          const src = ctx.createBufferSource();
          src.buffer = buf; src.connect(ctx.destination);
          playing = { ctx, source: src };
          src.onended = () => { if (playing?.source === src) { playing = null; ctx.close().catch(() => {}); } };
          src.start();
        } catch (err) { if (playing?.ctx === ctx) playing = null; ctx.close().catch(() => {}); throw err; }
        status.set(`Playback requested for ${secFmt(Number(end.value) - Number(start.value))} selection.`, 'success');
      } catch (e) { status.set(e.message, 'error'); }
    } });
    root.append(
      zone, info,
      h('div', { class: 'field-row' },
        field({ label: 'Keep from (seconds)', control: start }),
        field({ label: 'Keep until (seconds)', control: end })),
      actionsRow(
        btn({ label: 'Export WAV of selection', icon: 'download', onClick: () => {
          try {
            if (!audio) { status.set('Load an audio file first.', 'error'); return; }
            const sel = sliceBuffer(audio, start.value === '' ? NaN : Number(start.value), end.value === '' ? NaN : Number(end.value));
            const wav = encodeWav(sel.channels, sel.sampleRate);
            if (!downloadBlob(new Blob([wav], { type: 'audio/wav' }), 'trimmed.wav')) throw new Error('Could not start the WAV download in this browser.');
            status.set(`WAV download requested for ${secFmt(Number(end.value) - Number(start.value))} (${fmtBytes(wav.byteLength)}).`, 'success');
          } catch (e) { status.set(e.message, 'error'); }
        } }),
        playBtn),
      status, privacyNote('Your audio file is decoded and cut entirely in your browser memory. It is never uploaded. Exported files are 16-bit WAV.'));
  },

  /* ---------- Audio speed & volume changer ---------- */
  'audio-speed-changer'(root) {
    let audio = null, revision = 0;
    window.addEventListener('pagehide', () => { revision++; }, { once: true });
    const info = statsGrid();
    const speed = input({ type: 'range', min: '25', max: '400', step: '5', value: '100' });
    const gain = input({ type: 'range', min: '10', max: '300', step: '5', value: '100' });
    const speedOut = h('span', { class: 'hint', text: '1.00× — output 0:00' });
    const status = statusLine('Drop an audio file (up to 100 MiB and 30 million decoded samples), pick a speed and volume, then export a WAV.');
    const update = () => {
      const f = (Number(speed.value) || 100) / 100;
      const g = (Number(gain.value) || 100) / 100;
      const outDur = audio ? audio.duration / f : 0;
      speedOut.textContent = `${f.toFixed(2)}× · volume ${Math.round(g * 100)}%${audio ? ` — output length ${secFmt(outDur)}` : ''}`;
    };
    speed.addEventListener('input', update);
    gain.addEventListener('input', update);
    const zone = dropzone({
      accept: 'audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac',
      title: 'Choose an audio file or drop it here',
      sub: 'Speed and volume are applied locally — nothing is uploaded',
      onReject: () => { revision++; audio = null; info.replaceChildren(); update(); zone.clear(); status.set('Selection rejected. Choose a file no larger than 100 MiB.', 'error'); },
      onFiles: async ([file]) => {
        zone.clear();
        const token = ++revision; audio = null; info.replaceChildren(); update();
        try {
          status.set(`Decoding “${file.name}”…`);
          const decoded = await decodeAudio(file, status);
          if (token !== revision) return;
          audio = decoded;
          info.set([
            { label: 'Original duration', value: secFmt(audio.duration) },
            { label: 'Channels', value: String(audio.numberOfChannels) },
            { label: 'Sample rate', value: `${audio.sampleRate.toLocaleString()} Hz` },
            { label: 'File', value: fmtBytes(file.size) },
          ]);
          update();
          status.set(`Loaded “${file.name}”.`, 'success');
        } catch (e) { if (token === revision) { audio = null; info.replaceChildren(); update(); status.set(e.message, 'error'); } }
      },
    });
    root.append(
      zone, info,
      h('div', { class: 'field-row' },
        field({ label: 'Speed (0.25×–4×)', hint: 'Higher speed raises pitch; linear resampling has no anti-alias filter and may reduce fidelity.', control: speed }),
        field({ label: 'Volume (10%–300%)', hint: 'Above 100%, peaks beyond full scale are hard-clipped and may distort.', control: gain })),
      h('p', { class: 'hint', text: '' }, speedOut),
      actionsRow(btn({ label: 'Export WAV', icon: 'download', onClick: () => {
        try {
          if (!audio) { status.set('Load an audio file first.', 'error'); return; }
          const f = (Number(speed.value) || 100) / 100;
          const g = (Number(gain.value) || 100) / 100;
          if (Math.floor(audio.length / f) * audio.numberOfChannels > 30000000) throw new Error('The slowed output is too large; use a shorter audio file or a faster speed.');
          const chans = [];
          for (let c = 0; c < audio.numberOfChannels; c++) chans.push(applyGain(resampleLinear(audio.getChannelData(c), f), g));
          const wav = encodeWav(chans, audio.sampleRate);
          if (!downloadBlob(new Blob([wav], { type: 'audio/wav' }), `speed-${f.toFixed(2)}x.wav`)) throw new Error('Could not start the WAV download in this browser.');
          status.set(`WAV download requested for ${secFmt(audio.duration / f)} (${fmtBytes(wav.byteLength)}).`, 'success');
        } catch (e) { status.set(e.message, 'error'); }
      } })),
      status, privacyNote('Audio processing happens entirely in your browser. Files are never uploaded.'));
  },

  /* ---------- Extract audio from video ---------- */
  'extract-audio'(root) {
    let audio = null, revision = 0;
    window.addEventListener('pagehide', () => { revision++; }, { once: true });
    let srcName = 'video';
    const info = statsGrid();
    const status = statusLine('Drop a video up to 100 MiB — if your browser can decode its audio track (up to 30 million samples), you can export it as WAV.');
    const zone = dropzone({
      accept: 'video/*,.mp4,.webm,.mov,.m4v,.mkv',
      title: 'Choose a video file or drop it here',
      sub: 'The audio track is decoded locally by your browser — the video is never uploaded',
      onReject: () => { revision++; audio = null; info.replaceChildren(); zone.clear(); status.set('Selection rejected. Choose a file no larger than 100 MiB.', 'error'); },
      onFiles: async ([file]) => {
        zone.clear();
        const token = ++revision; audio = null; info.replaceChildren();
        try {
          status.set(`Reading “${file.name}” (${fmtBytes(file.size)})…`);
          srcName = file.name.replace(/\.[^.]+$/, '');
          const decoded = await decodeAudio(file, status);
          if (token !== revision) return;
          audio = decoded;
          info.set([
            { label: 'Audio duration', value: secFmt(audio.duration), kind: 'good' },
            { label: 'Channels', value: audio.numberOfChannels === 2 ? 'Stereo' : String(audio.numberOfChannels) },
            { label: 'Sample rate', value: `${audio.sampleRate.toLocaleString()} Hz` },
            { label: 'File', value: fmtBytes(file.size) },
          ]);
          status.set(`Audio track decoded from “${file.name}”. Export it as WAV below.`, 'success');
        } catch (e) { if (token === revision) { info.replaceChildren(); audio = null; status.set(e.message, 'error'); } }
      },
    });
    root.append(
      zone, info,
      actionsRow(btn({ label: 'Export audio as WAV', icon: 'download', onClick: () => {
        try {
          if (!audio) { status.set('Load a video file first.', 'error'); return; }
          const chans = [];
          for (let c = 0; c < audio.numberOfChannels; c++) chans.push(audio.getChannelData(c));
          const wav = encodeWav(chans, audio.sampleRate);
          if (!downloadBlob(new Blob([wav], { type: 'audio/wav' }), `${srcName}-audio.wav`)) throw new Error('Could not start the WAV download in this browser.');
          status.set(`WAV download requested for ${secFmt(audio.duration)} (${fmtBytes(wav.byteLength)}).`, 'success');
        } catch (e) { status.set(e.message, 'error'); }
      } })),
      status, privacyNote('Your video never leaves the browser. Only its decoded audio is written to a WAV file.'));
  },

  /* ---------- MP4 inspector ---------- */
  'mp4-inspector'(root) {
    let revision = 0;
    window.addEventListener('pagehide', () => { revision++; }, { once: true });
    const info = statsGrid();
    const boxes = table({ headers: ['Box', 'Size'], rows: [], caption: 'Top-level boxes' });
    const status = statusLine('Drop an MP4/M4V/MOV file to read its structure — parsed locally, no upload.');
    const zone = dropzone({
      accept: 'video/mp4,.mp4,.m4v,.mov,.m4a',
      title: 'Choose an MP4/MOV file or drop it here',
      sub: 'Parsed byte-by-byte in your browser — nothing is uploaded',
      onReject: () => { revision++; info.replaceChildren(); boxes.update([]); zone.clear(); status.set('Selection rejected. Choose a file no larger than 100 MiB.', 'error'); },
      onFiles: async ([file]) => {
        zone.clear();
        const token = ++revision; info.replaceChildren(); boxes.update([]);
        try {
          if (file.size > 100 * 1024 * 1024) throw new Error('Choose a file no larger than 100 MiB.');
          status.set(`Parsing “${file.name}”…`);
          const bytes = new Uint8Array(await readFile(file, 'buffer'));
          if (token !== revision) return;
          const p = parseMp4(bytes);
          const duration = p.mvhd && p.mvhd.timescale && p.mvhd.duration != null ? p.mvhd.duration / p.mvhd.timescale : null;
          const kbps = duration ? Math.round((file.size * 8) / duration / 1000) : null;
          const vTrack = p.tracks.find((t) => t.width > 0);
          const codec = p.tracks.map((t) => t.codec).filter(Boolean);
          info.set([
            { label: 'Duration', value: secFmt(duration), kind: 'good' },
            { label: 'Video', value: vTrack ? `${vTrack.width}×${vTrack.height}` : 'not available' },
            { label: 'Codecs', value: codec.length ? codec.join(', ') : '—' },
            { label: 'Avg bitrate', value: kbps ? `${kbps.toLocaleString()} kbps` : '—' },
            { label: 'Brand', value: p.ftyp || '—' },
            { label: 'File size', value: fmtBytes(file.size) },
          ]);
          boxes.update(p.topBoxes.slice(0, 20).map((b) => [b.type, fmtBytes(b.size)]));
          status.set(`Parsed ${p.topBoxes.length} top-level boxes, ${p.tracks.length} track${p.tracks.length === 1 ? '' : 's'}. ${p.warnings.join(' ')} Only the first sample description per track is shown.`, p.warnings.length ? 'warning' : 'success');
        } catch (e) { if (token === revision) { info.replaceChildren(); boxes.update([]); status.set(e.message, 'error'); } }
      },
    });
    root.append(zone, info, boxes, status,
      privacyNote('The file is inspected in your browser memory only — nothing is uploaded or stored.'));
  },

  'voice-recorder'(root) {
    let stream = null;
    let audioCtx = null;
    let analyser = null;
    let mediaRecorder = null;
    let rawChunks = [];
    let rafId = null;
    let timerId = null;
    let recording = false;
    let paused = false;
    let elapsedMs = 0;
    let lastTick = 0;
    let wavBlob = null;
    let rawBlob = null;
    let objectUrl = null;
    let revision = 0;
    let pending = false;
    let recordedMime = 'audio/wav';
    const maxRecordMs = 5 * 60 * 1000;

    const dot = h('span', { class: 'rec-dot', 'aria-hidden': 'true' });
    const stateLabel = h('span', { text: 'Ready to record' });
    const clock = h('div', { class: 'rec-clock', text: '00:00.0', 'aria-live': 'off' });
    const waveCanvas = h('canvas', { class: 'rec-wave', width: '640', height: '120', 'aria-label': 'Live microphone waveform' });
    const waveCtx = waveCanvas.getContext?.('2d');
    const playbackWrap = h('div', { class: 'rec-playback' });
    const grid = statsGrid();
    const status = statusLine('Click Start recording to capture up to five minutes of microphone audio locally. Nothing is uploaded.');

    const startBtn = btn({ label: 'Start recording', icon: 'play', onClick: () => startRecording() });
    const pauseBtn = btn({ label: 'Pause', variant: 'secondary', onClick: () => togglePause(), disabled: true });
    const stopBtn = btn({ label: 'Stop & prepare WAV', variant: 'danger', onClick: () => stopRecording(), disabled: true });
    const dlWavBtn = btn({
      label: 'Download WAV',
      variant: 'secondary',
      icon: 'download',
      disabled: true,
      onClick: () => {
        if (!wavBlob) { status.set('Record and stop first to export WAV.', 'warning'); return; }
        const type=recordedMime.split(';')[0].toLowerCase();
        const ext=type==='audio/wav'?'wav':type.includes('webm')?'webm':type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':null;
        if(!ext){status.set('This browser returned an unknown recording format. WAV export is unavailable.','error');return;}
        if(!downloadBlob(wavBlob,`voice-recording-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') }.${ext}`)) status.set('Could not start the recording download.','error');
      },
    });
    const clearBtn = btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => resetAll() });

    const drawIdleWave = () => {
      if (!waveCtx) return;
      waveCtx.clearRect(0, 0, waveCanvas.width, waveCanvas.height);
      waveCtx.strokeStyle = 'rgba(128, 128, 150, 0.35)';
      waveCtx.lineWidth = 2;
      waveCtx.beginPath();
      waveCtx.moveTo(0, waveCanvas.height / 2);
      waveCtx.lineTo(waveCanvas.width, waveCanvas.height / 2);
      waveCtx.stroke();
    };
    drawIdleWave();

    const drawLiveWave = () => {
      if (!recording || !analyser || !waveCtx) return;
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      waveCtx.clearRect(0, 0, waveCanvas.width, waveCanvas.height);
      waveCtx.strokeStyle = paused ? '#94a3b8' : '#4f46e5';
      waveCtx.lineWidth = 2.5;
      waveCtx.beginPath();
      const sliceW = waveCanvas.width / data.length;
      for (let i = 0; i < data.length; i++) {
        const y = ((data[i] - 128) / 128) * (waveCanvas.height * 0.42) + waveCanvas.height / 2;
        if (i === 0) waveCtx.moveTo(0, y);
        else waveCtx.lineTo(i * sliceW, y);
      }
      waveCtx.stroke();
      rafId = requestAnimationFrame(drawLiveWave);
    };

    const cleanupHardware = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
      analyser = null;
    };

    const resetAll = () => {
      revision++; pending=false;
      if (recording && mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch { /* ignore */ }
      }
      mediaRecorder=null; rawChunks=[]; recordedMime='audio/wav';
      cleanupHardware();
      recording = false;
      paused = false;
      elapsedMs = 0;
      wavBlob = null;
      rawBlob = null;
      if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
      dot.classList.remove('is-live');
      stateLabel.textContent = 'Ready to record';
      clock.textContent = '00:00.0';
      playbackWrap.replaceChildren();
      grid.replaceChildren();
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      pauseBtn.textContent = 'Pause';
      stopBtn.disabled = true;
      dlWavBtn.disabled = true;
      dlWavBtn.textContent='Download WAV';
      drawIdleWave();
      status.set('Cleared. Click Start recording whenever you are ready.', 'info');
    };

    const startRecording = async () => {
      if (recording || pending) return;
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        status.set('This browser does not support microphone recording (requires HTTPS and MediaRecorder).', 'error');
        return;
      }
      resetAll();
      const token=revision; pending=true; startBtn.disabled=true;
      status.set('Requesting microphone permission…', 'info');
      try {
        const granted = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if(token!==revision){granted.getTracks().forEach(t=>t.stop());return;}
        stream=granted;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          audioCtx = new Ctx();
          const src = audioCtx.createMediaStreamSource(stream);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);
        }
        rawChunks = [];
        const mime = MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported?.('audio/mp4') ? 'audio/mp4' : '';
        mediaRecorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        const recorder=mediaRecorder;
        recorder.ondataavailable = e => { if(token===revision && e.data?.size>0)rawChunks.push(e.data); };
        recorder.onerror = () => { if(token===revision){resetAll();status.set('Microphone recording failed. Please try again.','error');} };
        recorder.onstop = async () => {
          if(token!==revision)return;
          pending=true; startBtn.disabled=true;
          const captured = rawChunks.slice();
          const finalElapsed = elapsedMs;
          cleanupHardware();
          recording = false;
          paused = false;
          dot.classList.remove('is-live');
          pauseBtn.disabled = true;
          stopBtn.disabled = true;
          if (!captured.length) { pending=false;startBtn.disabled=false;stateLabel.textContent='Ready to record';status.set('No audio captured.', 'warning'); return; }
          const nativeData = new Blob(captured, { type: recorder.mimeType || captured[0].type || 'application/octet-stream' });
          rawBlob=nativeData;
          status.set('Encoding 16-bit PCM WAV locally…', 'info');
          try {
            const Ctx2 = window.AudioContext || window.webkitAudioContext;
            const decCtx = new Ctx2();
            try {
              const ab = await nativeData.arrayBuffer();
              const decoded = await new Promise((res, rej) => decCtx.decodeAudioData(ab, res, rej));
              if(token!==revision)return;
              if(decoded.length*decoded.numberOfChannels>30000000)throw new Error('Recording too large for WAV export.');
              const chans = [];
              for (let c = 0; c < decoded.numberOfChannels; c++) chans.push(decoded.getChannelData(c));
              const wavBuf = encodeWav(chans, decoded.sampleRate);
              wavBlob = new Blob([wavBuf], { type: 'audio/wav' });
              recordedMime='audio/wav'; dlWavBtn.textContent='Download WAV';
              objectUrl = URL.createObjectURL(wavBlob);
              const player = h('audio', { controls: true, src: objectUrl, style: 'width:100%' });
              playbackWrap.replaceChildren(player);
              dlWavBtn.disabled = false;
              grid.set([
                { label: 'Duration', value: formatRecDuration(decoded.duration * 1000), kind: 'good' },
                { label: 'Sample rate', value: `${decoded.sampleRate.toLocaleString('en-US')} Hz` },
                { label: 'Channels', value: decoded.numberOfChannels === 1 ? 'Mono' : `${decoded.numberOfChannels} ch` },
                { label: 'WAV size', value: fmtBytes(wavBlob.size) },
              ]);
              stateLabel.textContent = 'Recording ready';
              status.set(`Recorded ${formatRecDuration(finalElapsed)} and encoded uncompressed WAV locally ✓`, 'success');
            } finally { decCtx.close().catch(() => {}); }
          } catch {
            if(token!==revision)return;
            // Never masquerade a compressed native container as PCM WAV.
            wavBlob = nativeData; recordedMime=nativeData.type;
            objectUrl = URL.createObjectURL(nativeData);
            playbackWrap.replaceChildren(h('audio', { controls: true, src: objectUrl, style: 'width:100%' }));
            dlWavBtn.textContent='Download native recording';
            dlWavBtn.disabled = false;
            stateLabel.textContent = 'Recording ready';
            status.set(`WAV encoding unavailable. Download the actual native recording (${recordedMime || 'unknown format'}, ${fmtBytes(nativeData.size)}).`, 'warning');
          } finally {if(token===revision){pending=false;startBtn.disabled=false;}}
        };
        recorder.start(250);
        pending=false; recording = true;
        paused = false;
        elapsedMs = 0;
        lastTick = Date.now();
        dot.classList.add('is-live');
        stateLabel.textContent = 'Recording live…';
        startBtn.disabled = true;
        pauseBtn.disabled = false;
        stopBtn.disabled = false;
        status.set('Recording in progress locally — click Stop when finished.', 'success');
        timerId = setInterval(() => {
          if (!recording || paused) return;
          const now = Date.now();
          elapsedMs += now - lastTick;
          lastTick = now;
          clock.textContent = formatRecDuration(elapsedMs);
          if(elapsedMs>=maxRecordMs)stopRecording();
        }, 100);
        drawLiveWave();
      } catch (e) {
        if(token!==revision)return; pending=false; startBtn.disabled=false;
        cleanupHardware();
        status.set(e.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow microphone permission in your browser bar and try again.'
          : (e.message || 'Could not access microphone.'), 'error');
      }
    };

    const togglePause = () => {
      if (!recording || !mediaRecorder) return;
      if (!paused) {
        if (mediaRecorder.state === 'recording') mediaRecorder.pause();
        elapsedMs += Math.max(0,Date.now()-lastTick);
        paused = true;
        dot.classList.remove('is-live');
        stateLabel.textContent = 'Paused';
        pauseBtn.textContent = 'Resume';
        status.set('Recording paused.', 'info');
      } else {
        if (mediaRecorder.state === 'paused') mediaRecorder.resume();
        paused = false;
        lastTick = Date.now();
        dot.classList.add('is-live');
        stateLabel.textContent = 'Recording live…';
        pauseBtn.textContent = 'Pause';
        status.set('Recording resumed.', 'success');
      }
    };

    const stopRecording = () => {
      if (!recording || !mediaRecorder) return;
      if (mediaRecorder.state !== 'inactive') {
        if(!paused)elapsedMs+=Math.max(0,Date.now()-lastTick);
        recording=false; pending=true; pauseBtn.disabled=true; stopBtn.disabled=true;
        mediaRecorder.stop();
      }
    };

    window.addEventListener('pagehide', resetAll, {once:true});

    root.append(
      h('div', { class: 'rec-stage' },
        h('div', { class: 'rec-status-row' }, dot, stateLabel),
        clock,
        waveCanvas,
        actionsRow(startBtn, pauseBtn, stopBtn, dlWavBtn, clearBtn)),
      playbackWrap,
      grid,
      status,
      privacyNote('Audio is captured and encoded to WAV directly in your browser memory — nothing is uploaded or stored on any server.')
    );
  },
};

export function mount(id) { mountTool(id, defs); }
export const __test = { synthesizeSamples, resampleLinear, applyGain, encodeWav, sliceBuffer, parseMp4, secFmt, formatRecDuration, mergeFloat32Chunks };
