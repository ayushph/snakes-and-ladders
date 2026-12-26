/* ===========================================================
   Audio — all sounds synthesized with the Web Audio API.
   No external files, works fully offline.
   =========================================================== */
const Sound = (() => {
  let ctx = null;
  let enabled = true;

  function ensure(){
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch(e){ ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type='sine', gain=0.2, slideTo=null){
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1,slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(start, dur, gain=0.15, filterFreq=1200){
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=filterFreq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t0);
  }

  const api = {
    setEnabled(v){ enabled = v; },
    unlock(){ ensure(); }, // call on first user gesture

    dice(){
      if(!enabled || !ensure()) return;
      for (let i=0;i<5;i++) noise(i*0.07, 0.06, 0.12, 2200);
      tone(180, 0.36, 0.12, 'square', 0.12, 120);
    },
    step(){
      if(!enabled || !ensure()) return;
      tone(520, 0, 0.07, 'triangle', 0.12);
    },
    ladder(){
      if(!enabled || !ensure()) return;
      [392,523,659,784,1046].forEach((f,i)=> tone(f, i*0.08, 0.14, 'triangle', 0.18));
      tone(1318, 0.42, 0.25, 'sine', 0.15);
    },
    snake(){
      if(!enabled || !ensure()) return;
      tone(400, 0, 0.5, 'sawtooth', 0.18, 90);   // descending slide
      noise(0.05, 0.4, 0.12, 900);                 // hiss
      tone(140, 0.42, 0.18, 'square', 0.14, 70);   // funny "boing" bottom
    },
    win(){
      if(!enabled || !ensure()) return;
      const n=[523,659,784,1046,1318,1568];
      n.forEach((f,i)=> tone(f, i*0.12, 0.26, 'triangle', 0.2));
      [523,659,784].forEach(f=> tone(f, 0.72, 0.6, 'sine', 0.12));
    },
    click(){
      if(!enabled || !ensure()) return;
      tone(660, 0, 0.05, 'sine', 0.1);
    }
  };
  return api;
})();
