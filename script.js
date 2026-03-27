
// ─── Pad config ──────────────────────────────────────────────────────────────
const PADS = [
  { id:1, name:'KICK',    key:'1', color:'r', freq:55,   type:'kick'   },
  { id:2, name:'SNARE',   key:'2', color:'o', freq:200,  type:'snare'  },
  { id:3, name:'HI-HAT',  key:'3', color:'c', freq:8000, type:'hat'    },
  { id:4, name:'OPEN HH', key:'4', color:'p', freq:5000, type:'openhat'},
  { id:5, name:'TOM HI',  key:'5', color:'r', freq:300,  type:'tom'    },
  { id:6, name:'TOM MID', key:'6', color:'o', freq:200,  type:'tom'    },
  { id:7, name:'TOM LO',  key:'7', color:'c', freq:120,  type:'tom'    },
  { id:8, name:'CRASH',   key:'8', color:'p', freq:3000, type:'crash'  },
];

// ─── Audio ───────────────────────────────────────────────────────────────────
let ctx = null;
let analyser = null;
let masterGain = null;
let reverbNode = null;
let distortionNode = null;
let reverbAmount = 0.2;
let distAmount = 0;
let hitCount = 0;
let volume = 0.8;

function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  masterGain = ctx.createGain();
  masterGain.gain.value = volume;

  // Convolver for reverb
  reverbNode = ctx.createConvolver();
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = reverbAmount;

  // Distortion
  distortionNode = ctx.createWaveShaper();
  distortionNode.curve = makeDistortionCurve(distAmount * 400);
  distortionNode.oversample = '4x';

  // Chain: masterGain → distortion → analyser → destination
  masterGain.connect(distortionNode);
  distortionNode.connect(analyser);
  analyser.connect(ctx.destination);

  createReverb();
}

function makeDistortionCurve(amount) {
  const n = 256, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = amount === 0 ? x : ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

async function createReverb() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  }
  reverbNode.buffer = buf;
  reverbNode.connect(masterGain);
}

function playSound(pad) {
  if (!ctx) initAudio();
  if (ctx.state === 'suspended') ctx.resume();

  const g = ctx.createGain();
  g.connect(masterGain);

  switch (pad.type) {
    case 'kick':    playKick(g, pad.freq); break;
    case 'snare':   playSnare(g); break;
    case 'hat':     playHat(g, 0.08); break;
    case 'openhat': playHat(g, 0.3);  break;
    case 'tom':     playTom(g, pad.freq); break;
    case 'crash':   playCrash(g); break;
  }
}

function playKick(dst, freq) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.connect(env); env.connect(dst);
  osc.frequency.setValueAtTime(freq * 3, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq, ctx.currentTime + 0.05);
  osc.frequency.exponentialRampToValueAtTime(1, ctx.currentTime + 0.4);
  env.gain.setValueAtTime(1, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
  osc.start(); osc.stop(ctx.currentTime + 0.5);
}

function playSnare(dst) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = 3000;
  const env = ctx.createGain();
  src.connect(filt); filt.connect(env); env.connect(dst);
  env.gain.setValueAtTime(0.9, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
  src.start(); src.stop(ctx.currentTime + 0.2);

  const osc = ctx.createOscillator();
  const env2 = ctx.createGain();
  osc.connect(env2); env2.connect(dst);
  osc.frequency.value = 180;
  env2.gain.setValueAtTime(0.7, ctx.currentTime);
  env2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.start(); osc.stop(ctx.currentTime + 0.15);
}

function playHat(dst, decay) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * decay, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'highpass'; filt.frequency.value = 7000;
  const env = ctx.createGain();
  src.connect(filt); filt.connect(env); env.connect(dst);
  env.gain.setValueAtTime(0.6, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + decay);
  src.start(); src.stop(ctx.currentTime + decay);
}

function playTom(dst, freq) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.connect(env); env.connect(dst);
  osc.frequency.setValueAtTime(freq * 2, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq, ctx.currentTime + 0.1);
  env.gain.setValueAtTime(0.9, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
  osc.start(); osc.stop(ctx.currentTime + 0.4);
}

function playCrash(dst) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = 5000; filt.Q.value = 0.5;
  const env = ctx.createGain();
  src.connect(filt); filt.connect(env); env.connect(dst);
  env.gain.setValueAtTime(0.5, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
  src.start(); src.stop(ctx.currentTime + 1.5);
}

// ─── Build pads ──────────────────────────────────────────────────────────────
const grid = document.getElementById('padGrid');
const keyMap = {};

PADS.forEach(pad => {
  const el = document.createElement('div');
  el.className = 'pad';
  el.setAttribute('data-color', pad.color);
  el.setAttribute('data-id', pad.id);
  el.innerHTML = `
    <span class="pad-number">${pad.id}</span>
    <span class="pad-name">${pad.name}</span>
    <span class="pad-key">${pad.key}</span>
  `;

  const triggerPad = (e) => {
    if (e) {
      e.preventDefault();
      // Ripple
      const rect = el.getBoundingClientRect();
      const cx = (e.clientX || (e.touches && e.touches[0].clientX) || rect.left + rect.width/2) - rect.left;
      const cy = (e.clientY || (e.touches && e.touches[0].clientY) || rect.top + rect.height/2) - rect.top;
      const r = document.createElement('div');
      r.className = 'ripple';
      const colors = {r:'#ff3c3c', o:'#ff8c00', c:'#00e5ff', p:'#b400ff'};
      r.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[pad.color]}33;`;
      el.appendChild(r);
      setTimeout(() => r.remove(), 400);
    }

    el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 120);

    playSound(pad);
    hitCount++;

    // Display update
    document.getElementById('disp-pad').textContent = pad.id.toString().padStart(2, '0');
    document.getElementById('disp-sound').textContent = pad.name;
    document.getElementById('disp-hits').textContent = hitCount.toString().padStart(4, '0');

    // LED flash
    const ledMap = {r:'led-r', o:'led-r', c:'led-c', p:'led-p'};
    const classMap = {r:'on-r', o:'on-r', c:'on-c', p:'on-p'};
    const led = document.getElementById(ledMap[pad.color]);
    led.classList.add(classMap[pad.color]);
    setTimeout(() => led.classList.remove(classMap[pad.color]), 120);

    // Recording
    if (recording) {
      const t = Date.now() - recStart;
      recBuffer.push({pad, time: t});
    }
  };

  el.addEventListener('mousedown', triggerPad);
  el.addEventListener('touchstart', triggerPad, {passive: false});
  grid.appendChild(el);
  keyMap[pad.key.toLowerCase()] = triggerPad;
});

// Keyboard
document.addEventListener('keydown', e => {
  if (e.repeat) return;
  const fn = keyMap[e.key.toLowerCase()];
  if (fn) fn(null);
});

// ─── Volume ──────────────────────────────────────────────────────────────────
document.getElementById('volSlider').addEventListener('input', e => {
  volume = e.target.value / 100;
  if (masterGain) masterGain.gain.value = volume;
});

// ─── Knobs (visual only drag) ────────────────────────────────────────────────
document.querySelectorAll('.knob').forEach(knob => {
  let dragging = false, startY = 0, rot = 0;
  knob.addEventListener('mousedown', e => { dragging = true; startY = e.clientY; e.preventDefault(); });
  document.addEventListener('mousemove', e => {
    if (!dragging) return;
    rot = Math.max(-135, Math.min(135, rot + (startY - e.clientY)));
    startY = e.clientY;
    knob.style.setProperty('transform', `rotate(${rot}deg)`);
    if (knob.id === 'knob-dist' && distortionNode) {
      distAmount = (rot + 135) / 270;
      distortionNode.curve = makeDistortionCurve(distAmount * 400);
    }
  });
  document.addEventListener('mouseup', () => dragging = false);
});

// ─── Record / Play ───────────────────────────────────────────────────────────
let recording = false, playing = false;
let recBuffer = [], recStart = 0;
let playTimers = [];

document.getElementById('btn-rec').addEventListener('click', () => {
  const btn = document.getElementById('btn-rec');
  if (!recording) {
    recording = true; recBuffer = []; recStart = Date.now();
    btn.classList.add('active'); btn.textContent = '● REC…';
  } else {
    recording = false;
    btn.classList.remove('active'); btn.textContent = '● REC';
  }
});

document.getElementById('btn-play').addEventListener('click', () => {
  if (!recBuffer.length) return;
  playTimers.forEach(clearTimeout); playTimers = [];
  recBuffer.forEach(({pad, time}) => {
    playTimers.push(setTimeout(() => {
      playSound(pad);
      const el = document.querySelector(`.pad[data-id="${pad.id}"]`);
      el.classList.add('hit');
      setTimeout(() => el.classList.remove('hit'), 120);
    }, time));
  });
});

document.getElementById('btn-clear').addEventListener('click', () => {
  playTimers.forEach(clearTimeout); playTimers = [];
  recBuffer = [];
  document.getElementById('btn-rec').classList.remove('active');
  document.getElementById('btn-rec').textContent = '● REC';
  recording = false;
  hitCount = 0;
  document.getElementById('disp-hits').textContent = '0000';
  document.getElementById('disp-pad').textContent = '--';
  document.getElementById('disp-sound').textContent = 'READY';
});

// ─── Waveform visualizer ─────────────────────────────────────────────────────
const canvas = document.getElementById('viz');
const ctx2 = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = canvas.offsetWidth * window.devicePixelRatio;
  canvas.height = canvas.offsetHeight * window.devicePixelRatio;
  ctx2.scale(window.devicePixelRatio, window.devicePixelRatio);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function drawViz() {
  requestAnimationFrame(drawViz);
  const W = canvas.offsetWidth, H = canvas.offsetHeight;
  ctx2.clearRect(0, 0, W, H);

  if (!analyser) {
    // idle: flat line
    ctx2.strokeStyle = '#1a1a28';
    ctx2.lineWidth = 1;
    ctx2.beginPath();
    ctx2.moveTo(0, H/2); ctx2.lineTo(W, H/2);
    ctx2.stroke();
    return;
  }

  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteTimeDomainData(data);

  ctx2.strokeStyle = '#00e5ff66';
  ctx2.lineWidth = 1.5;
  ctx2.shadowColor = '#00e5ff';
  ctx2.shadowBlur = 4;
  ctx2.beginPath();
  const step = W / data.length;
  for (let i = 0; i < data.length; i++) {
    const y = (data[i] / 128) * (H / 2);
    i === 0 ? ctx2.moveTo(0, y) : ctx2.lineTo(i * step, y);
  }
  ctx2.stroke();
  ctx2.shadowBlur = 0;
}
drawViz();
