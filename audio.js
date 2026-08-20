/**
 * Audio Synthesizer Engine for BLUR: Cyber Overdrive
 * Generates all SFX and dynamic synthwave soundtrack via Web Audio API.
 */

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this.masterGain = null;
        this.sfxGain = null;
        this.musicGain = null;
        this.engineOsc1 = null;
        this.engineOsc2 = null;
        this.engineFilter = null;
        this.engineGain = null;
        this.skidSource = null;
        this.skidGain = null;
        this.bgmPlaying = false;
        this.bgmTimer = null;
        this.bgmStep = 0;
    }

    init() {
        if (this.initialized) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.setValueAtTime(0.8, this.ctx.currentTime);
            this.sfxGain.connect(this.masterGain);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.setValueAtTime(0.45, this.ctx.currentTime);
            this.musicGain.connect(this.masterGain);

            this.setupEngineSound();
            this.setupSkidSound();
            this.initialized = true;
        } catch (e) {
            console.warn("Web Audio API initialization failed:", e);
        }
    }

    ensureContext() {
        if (!this.initialized) {
            this.init();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Realistic Procedural Engine Sound
    setupEngineSound() {
        if (!this.ctx) return;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(300, this.ctx.currentTime);
        this.engineFilter.Q.setValueAtTime(2.5, this.ctx.currentTime);

        // Low rumble oscillator (Sawtooth)
        this.engineOsc1 = this.ctx.createOscillator();
        this.engineOsc1.type = 'sawtooth';
        this.engineOsc1.frequency.setValueAtTime(45, this.ctx.currentTime);

        // High harmonics oscillator (Triangle / Square hybrid)
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineOsc2.type = 'triangle';
        this.engineOsc2.frequency.setValueAtTime(90, this.ctx.currentTime);

        this.engineOsc1.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.sfxGain);

        this.engineOsc1.start();
        this.engineOsc2.start();
    }

    updateEngine(speedKmh, throttle, isBoosting) {
        if (!this.initialized || !this.engineGain) return;
        const now = this.ctx.currentTime;
        const absSpeed = Math.abs(speedKmh);
        
        // Volume
        const targetVol = 0.15 + Math.min(absSpeed / 250, 0.4) + (throttle > 0 ? 0.15 : 0);
        this.engineGain.gain.setTargetAtTime(targetVol, now, 0.05);

        // Pitch & RPM calculation
        const baseFreq = 40 + (absSpeed * 0.8) + (throttle > 0 ? 25 : 0) + (isBoosting ? 60 : 0);
        this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.05);

        // Filter cutoff gives aggression under throttle
        const filterCutoff = 350 + (absSpeed * 6) + (throttle > 0 ? 800 : 0) + (isBoosting ? 1500 : 0);
        this.engineFilter.frequency.setTargetAtTime(Math.min(filterCutoff, 4000), now, 0.05);
    }

    // Tire Screech Sound for Drifting
    setupSkidSound() {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const bandpass = this.ctx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.setValueAtTime(1000, this.ctx.currentTime);
        bandpass.Q.setValueAtTime(4.0, this.ctx.currentTime);

        this.skidGain = this.ctx.createGain();
        this.skidGain.gain.setValueAtTime(0, this.ctx.currentTime);

        whiteNoise.connect(bandpass);
        bandpass.connect(this.skidGain);
        this.skidGain.connect(this.sfxGain);

        whiteNoise.start();
    }

    updateSkid(isDrifting, intensity = 1.0) {
        if (!this.initialized || !this.skidGain) return;
        const targetVol = isDrifting ? Math.min(0.35 * intensity, 0.4) : 0;
        this.skidGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.04);
    }

    // Powerup Sounds
    playNitro() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.4);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(500, now);
        filter.frequency.exponentialRampToValueAtTime(3500, now + 0.4);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1.2);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 1.2);
    }

    playPickup() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.05);

            gain.gain.setValueAtTime(0.2, now + idx * 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.2);

            osc.connect(gain);
            gain.connect(this.sfxGain);

            osc.start(now + idx * 0.05);
            osc.stop(now + idx * 0.05 + 0.2);
        });
    }

    playShuntFire() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(900, now + 0.35);

        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.4);
    }

    playExplosion() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        
        // Deep sub-bass drop
        const subOsc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(140, now);
        subOsc.frequency.exponentialRampToValueAtTime(25, now + 0.6);

        subGain.gain.setValueAtTime(0.7, now);
        subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.7);

        subOsc.connect(subGain);
        subGain.connect(this.sfxGain);

        subOsc.start(now);
        subOsc.stop(now + 0.7);

        // Crash noise
        const bufferSize = this.ctx.sampleRate * 0.5;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(1200, now);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.6, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.sfxGain);

        noise.start(now);
    }

    playShield() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.3);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.6);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.6);
    }

    playBarge() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(80, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.5);

        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.55);
    }

    playBolt() {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + 0.12);
    }

    playCountdown(isFinal = false) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = isFinal ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isFinal ? 880 : 440, now);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + (isFinal ? 0.6 : 0.25));

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(now);
        osc.stop(now + (isFinal ? 0.6 : 0.25));
    }

    // Dynamic Cyber Synthwave Soundtrack Generator
    startSynthwaveBGM() {
        if (!this.initialized || this.bgmPlaying) return;
        this.bgmPlaying = true;
        this.bgmStep = 0;

        const bpm = 135;
        const stepTime = (60 / bpm) / 4; // 16th note

        // Bassline progression (F#m - D - A - E)
        const bassFreqs = [
            92.50, 92.50, 92.50, 92.50, // F#2
            73.42, 73.42, 73.42, 73.42, // D2
            110.0, 110.0, 110.0, 110.0, // A2
            82.41, 82.41, 82.41, 92.50  // E2
        ];

        const arprNotes = [370.0, 440.0, 554.37, 740.0]; // F#4, A4, C#5, F#5

        const playStep = () => {
            if (!this.bgmPlaying) return;
            const now = this.ctx.currentTime;
            const beat = this.bgmStep % 16;
            const bar = Math.floor(this.bgmStep / 16) % 4;

            // 1. Kick on 0, 4, 8, 12
            if (beat % 4 === 0) {
                const kickOsc = this.ctx.createOscillator();
                const kickGain = this.ctx.createGain();
                kickOsc.type = 'sine';
                kickOsc.frequency.setValueAtTime(150, now);
                kickOsc.frequency.exponentialRampToValueAtTime(30, now + 0.15);

                kickGain.gain.setValueAtTime(0.5, now);
                kickGain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

                kickOsc.connect(kickGain);
                kickGain.connect(this.musicGain);

                kickOsc.start(now);
                kickOsc.stop(now + 0.18);
            }

            // 2. Snare / Clap on 4, 12
            if (beat === 4 || beat === 12) {
                const noiseSize = this.ctx.sampleRate * 0.1;
                const buffer = this.ctx.createBuffer(1, noiseSize, this.ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < noiseSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (noiseSize * 0.4));
                const snare = this.ctx.createBufferSource();
                snare.buffer = buffer;
                const snareGain = this.ctx.createGain();
                snareGain.gain.setValueAtTime(0.22, now);
                snareGain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                snare.connect(snareGain);
                snareGain.connect(this.musicGain);
                snare.start(now);
            }

            // 3. Hi-hats on offbeats (2, 6, 10, 14)
            if (beat % 2 === 1) {
                const hatSize = this.ctx.sampleRate * 0.03;
                const hBuffer = this.ctx.createBuffer(1, hatSize, this.ctx.sampleRate);
                const hData = hBuffer.getChannelData(0);
                for (let i = 0; i < hatSize; i++) hData[i] = (Math.random() * 2 - 1);
                const hat = this.ctx.createBufferSource();
                hat.buffer = hBuffer;
                const filter = this.ctx.createBiquadFilter();
                filter.type = 'highpass';
                filter.frequency.setValueAtTime(7000, now);
                const hatGain = this.ctx.createGain();
                hatGain.gain.setValueAtTime(0.12, now);
                hatGain.gain.exponentialRampToValueAtTime(0.005, now + 0.03);
                hat.connect(filter);
                filter.connect(hatGain);
                hatGain.connect(this.musicGain);
                hat.start(now);
            }

            // 4. Rolling Synth Bass
            if (beat % 2 === 0) {
                const bassOsc = this.ctx.createOscillator();
                const bGain = this.ctx.createGain();
                const bFilter = this.ctx.createBiquadFilter();

                bassOsc.type = 'sawtooth';
                bassOsc.frequency.setValueAtTime(bassFreqs[bar * 4 + Math.floor(beat / 4)], now);

                bFilter.type = 'lowpass';
                bFilter.frequency.setValueAtTime(450, now);

                bGain.gain.setValueAtTime(0.2, now);
                bGain.gain.exponentialRampToValueAtTime(0.01, now + stepTime * 1.5);

                bassOsc.connect(bFilter);
                bFilter.connect(bGain);
                bGain.connect(this.musicGain);

                bassOsc.start(now);
                bassOsc.stop(now + stepTime * 1.5);
            }

            // 5. Cyber Arp
            if (beat % 2 === 1) {
                const arpOsc = this.ctx.createOscillator();
                const aGain = this.ctx.createGain();
                arpOsc.type = 'sine';
                arpOsc.frequency.setValueAtTime(arprNotes[(this.bgmStep % 4)], now);

                aGain.gain.setValueAtTime(0.08, now);
                aGain.gain.exponentialRampToValueAtTime(0.001, now + stepTime * 0.9);

                arpOsc.connect(aGain);
                aGain.connect(this.musicGain);

                arpOsc.start(now);
                arpOsc.stop(now + stepTime * 0.9);
            }

            this.bgmStep = (this.bgmStep + 1) % 64;
            this.bgmTimer = setTimeout(playStep, stepTime * 1000);
        };

        playStep();
    }

    stopBGM() {
        this.bgmPlaying = false;
        if (this.bgmTimer) {
            clearTimeout(this.bgmTimer);
            this.bgmTimer = null;
        }
    }
}

// Global Audio Instance
window.soundEngine = new SoundEngine();
