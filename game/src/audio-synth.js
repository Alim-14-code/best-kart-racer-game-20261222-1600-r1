// SAMBAL GP - WebAudio synth: engine hum, countdown beeps, item sounds, finish
// jingle and a tiny pentatonic music loop. All sounds are generated, no files.
// Audio only starts after a user gesture (key/click), so headless renders stay silent.
'use strict';
(function () {
  var SG = window.SG = window.SG || {};
  var ctx = null, master = null, engineOsc = null, engineOsc2 = null, engineGain = null;
  var musicTimer = null, musicStep = 0;

  SG.AudioEngine = {
    muted: false,
    // Create/resume the context on first gesture; safe to call repeatedly.
    ensureAudioContext: function () {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = SG.AudioEngine.muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    },
    toggleMute: function () {
      SG.AudioEngine.muted = !SG.AudioEngine.muted;
      if (master) master.gain.value = SG.AudioEngine.muted ? 0 : 0.5;
      return SG.AudioEngine.muted;
    },
    // One enveloped oscillator note with optional pitch slide.
    playTone: function (freq, dur, type, vol, slideTo, delay) {
      if (!ctx || SG.AudioEngine.muted) return;
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain); gain.connect(master);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    },
    // Filtered noise burst for boost flames, rocket whoosh and spin-outs.
    playNoise: function (dur, filterFreq, vol, delay) {
      if (!ctx || SG.AudioEngine.muted) return;
      var t0 = ctx.currentTime + (delay || 0);
      var len = Math.floor(ctx.sampleRate * dur);
      var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = filterFreq || 900; filter.Q.value = 0.8;
      var gain = ctx.createGain(); gain.gain.value = vol || 0.2;
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start(t0);
    },
    // Continuous two-oscillator engine whose pitch follows kart speed.
    startEngineSound: function () {
      if (!ctx || engineOsc) return;
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator(); engineOsc2.type = 'square';
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      var filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
      engineOsc.connect(filter); engineOsc2.connect(filter);
      filter.connect(engineGain); engineGain.connect(master);
      engineOsc.start(); engineOsc2.start();
    },
    updateEngineSound: function (speedPercent, drifting, boosting) {
      if (!ctx || !engineOsc) return;
      var base = 55 + speedPercent * 165 + (boosting ? 40 : 0);
      engineOsc.frequency.setTargetAtTime(base, ctx.currentTime, 0.05);
      engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(SG.AudioEngine.muted ? 0 : 0.028 + speedPercent * 0.05, ctx.currentTime, 0.08);
      if (drifting && Math.random() < 0.3) SG.AudioEngine.playNoise(0.08, 2400, 0.05);
    },
    stopEngineSound: function () {
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    playCountdownBeep: function (isGo) {
      SG.AudioEngine.playTone(isGo ? 880 : 440, isGo ? 0.45 : 0.18, 'square', 0.18);
    },
    playMenuClick: function () { SG.AudioEngine.playTone(660, 0.07, 'triangle', 0.12, 880); },
    playItemPickup: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        SG.AudioEngine.playTone(f, 0.12, 'triangle', 0.16, null, i * 0.06);
      });
    },
    playChiliBoost: function () {
      SG.AudioEngine.playNoise(0.55, 700, 0.28);
      SG.AudioEngine.playTone(220, 0.5, 'sawtooth', 0.10, 720);
    },
    playRocketLaunch: function () {
      SG.AudioEngine.playNoise(0.7, 1500, 0.24);
      SG.AudioEngine.playTone(900, 0.6, 'sine', 0.14, 180);
    },
    playShieldUp: function () { SG.AudioEngine.playTone(392, 0.35, 'sine', 0.16, 784); },
    playDurianDrop: function () { SG.AudioEngine.playTone(300, 0.25, 'triangle', 0.16, 90); },
    playSpinOut: function () {
      SG.AudioEngine.playTone(700, 0.55, 'square', 0.13, 120);
      SG.AudioEngine.playNoise(0.4, 500, 0.18);
    },
    playKartBump: function () { SG.AudioEngine.playNoise(0.12, 300, 0.22); },
    playLapChime: function () {
      SG.AudioEngine.playTone(784, 0.16, 'triangle', 0.16);
      SG.AudioEngine.playTone(1046, 0.22, 'triangle', 0.16, null, 0.12);
    },
    playFinishJingle: function () {
      [523, 659, 784, 1046, 784, 1046, 1318].forEach(function (f, i) {
        SG.AudioEngine.playTone(f, 0.28, 'square', 0.13, null, i * 0.16);
      });
    },
    // Simple 8-step pentatonic bass+lead loop under the race.
    startMusicLoop: function () {
      if (!ctx || musicTimer) return;
      var bass = [110, 0, 110, 0, 131, 0, 98, 0, 110, 0, 110, 0, 147, 0, 131, 0];
      var lead = [440, 0, 523, 659, 0, 587, 523, 0, 440, 0, 523, 784, 659, 587, 523, 0];
      musicTimer = setInterval(function () {
        if (SG.AudioEngine.muted) return;
        var b = bass[musicStep % bass.length], l = lead[musicStep % lead.length];
        if (b) SG.AudioEngine.playTone(b, 0.16, 'triangle', 0.10);
        if (l) SG.AudioEngine.playTone(l, 0.14, 'square', 0.035);
        musicStep++;
      }, 190);
    },
    stopMusicLoop: function () {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    }
  };
})();
