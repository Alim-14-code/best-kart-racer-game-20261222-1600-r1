// SAMBAL GP - audio-synth.js
// WebAudio synth: engine hum, beeps, SFX, music loop, mute toggle
// Exposes global AudioSys

(function () {
  'use strict';

  let audioCtx = null;
  let masterGain = null;
  let engineOsc = null;
  let engineGain = null;
  let musicOsc = null;
  let musicGain = null;
  let musicInterval = null;
  let isMuted = false;
  let isInitialized = false;

  const PENTATONIC = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  let musicNoteIndex = 0;

  function ensureAudioContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.connect(audioCtx.destination);
      masterGain.gain.value = 0.35;
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function init() {
    if (isInitialized) return;
    ensureAudioContext();
    isInitialized = true;

    document.addEventListener('click', initOnInteraction, { once: true });
    document.addEventListener('keydown', initOnInteraction, { once: true });
    document.addEventListener('touchstart', initOnInteraction, { once: true });
  }

  function initOnInteraction() {
    ensureAudioContext();
    document.removeEventListener('click', initOnInteraction);
    document.removeEventListener('keydown', initOnInteraction);
    document.removeEventListener('touchstart', initOnInteraction);
  }

  function setEngine(speed01) {
    if (!audioCtx || isMuted) return;
    ensureAudioContext();

    if (!engineOsc) {
      engineOsc = audioCtx.createOscillator();
      engineGain = audioCtx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
    }

    const baseFreq = 55;
    const maxFreq = 220;
    engineOsc.frequency.setTargetAtTime(baseFreq + (maxFreq - baseFreq) * speed01, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.15 + 0.25 * speed01, audioCtx.currentTime, 0.05);
  }

  function stopEngine() {
    if (engineOsc) {
      engineOsc.stop();
      engineOsc.disconnect();
      engineOsc = null;
      engineGain = null;
    }
  }

  function beep(freq, dur) {
    if (!audioCtx || isMuted) return;
    ensureAudioContext();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.value = 0.2;
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + dur + 0.02);
  }

  function playCountdownBeeps() {
    beep(880, 0.15);
    setTimeout(() => beep(880, 0.15), 500);
    setTimeout(() => beep(880, 0.15), 1000);
    setTimeout(() => beep(1320, 0.3), 1500);
  }

  function sfx(name) {
    if (!audioCtx || isMuted) return;
    ensureAudioContext();

    const now = audioCtx.currentTime;

    switch (name) {
      case 'pickup': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case 'boost': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.2);
        break;
      }
      case 'rocket': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.3);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(2000, now + 0.3);
        filter.Q.value = 8;
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.5);
        break;
      }
      case 'shield': {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.value = 523.25;
        osc2.frequency.value = 659.25;
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(masterGain);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.4);
        osc2.stop(now + 0.4);
        break;
      }
      case 'spin': {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }
      case 'finish': {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const t = now + i * 0.12;
          gain.gain.setValueAtTime(0.2, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t);
          osc.stop(t + 0.3);
        });
        break;
      }
    }
  }

  function playMusicNote() {
    if (!audioCtx || isMuted) return;
    ensureAudioContext();

    if (!musicOsc) {
      musicOsc = audioCtx.createOscillator();
      musicGain = audioCtx.createGain();
      musicOsc.type = 'sine';
      musicGain.gain.value = 0.08;
      musicOsc.connect(musicGain);
      musicGain.connect(masterGain);
    }

    const freq = PENTATONIC[musicNoteIndex % PENTATONIC.length];
    musicOsc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    musicGain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);

    musicNoteIndex++;
  }

  function startMusic() {
    if (!audioCtx || isMuted) return;
    ensureAudioContext();

    if (musicInterval) return;

    playMusicNote();
    musicInterval = setInterval(playMusicNote, 600);
  }

  function stopMusic() {
    if (musicInterval) {
      clearInterval(musicInterval);
      musicInterval = null;
    }
    if (musicOsc) {
      musicOsc.stop();
      musicOsc.disconnect();
      musicOsc = null;
      musicGain = null;
    }
    musicNoteIndex = 0;
  }

  function toggleMute() {
    isMuted = !isMuted;
    if (masterGain) {
      masterGain.gain.value = isMuted ? 0 : 0.35;
    }
    if (isMuted) {
      stopEngine();
      stopMusic();
    }
    return isMuted;
  }

  function setMasterVolume(vol) {
    if (masterGain) {
      masterGain.gain.value = isMuted ? 0 : clamp(vol, 0, 1);
    }
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  window.AudioSys = {
    init,
    setEngine,
    stopEngine,
    beep,
    playCountdownBeeps,
    sfx,
    startMusic,
    stopMusic,
    toggleMute,
    setMasterVolume,
    get isMuted() { return isMuted; },
    get isInitialized() { return isInitialized; },
  };
})();