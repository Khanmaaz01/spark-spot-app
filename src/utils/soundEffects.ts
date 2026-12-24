import { Platform } from 'react-native';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';

export type SoundType = 'tap' | 'snap' | 'error' | 'clear' | 'coin' | 'blast' | 'pour' | 'jump' | 'shuffle';

const SOUND_ASSETS: Record<SoundType, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  snap: require('../../assets/sounds/snap.wav'),
  error: require('../../assets/sounds/error.wav'),
  clear: require('../../assets/sounds/clear.wav'),
  coin: require('../../assets/sounds/coin.wav'),
  blast: require('../../assets/sounds/snap.wav'),
  pour: require('../../assets/sounds/pour.wav'),
  jump: require('../../assets/sounds/snap.wav'),
  shuffle: require('../../assets/sounds/snap.wav'),
};

const BGM_ASSET = require('../../assets/sounds/bgm.wav') as number;
const nativePlayers: Partial<Record<SoundType, AudioPlayer>> = {};
let bgmPlayer: AudioPlayer | null = null;
let bgmEnabledState = false;
let webBgmTimer: ReturnType<typeof setInterval> | null = null;
let webBgmStep = 0;

let webAudioCtx: AudioContext | null = null;

function getWebAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!webAudioCtx) {
    webAudioCtx = new Ctx();
  }
  if (webAudioCtx.state === 'suspended') {
    webAudioCtx.resume().catch(() => {});
  }
  return webAudioCtx;
}

function playWebSound(type: SoundType) {
  const ctx = getWebAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playTone = (freq: number, start: number, duration: number, vol = 0.16, oscType: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  };

  if (type === 'tap') {
    playTone(540, now, 0.055, 0.16, 'triangle');
  } else if (type === 'snap') {
    playTone(760, now, 0.07, 0.19, 'triangle');
    playTone(1180, now + 0.015, 0.06, 0.13, 'sine');
  } else if (type === 'error') {
    playTone(210, now, 0.12, 0.19, 'sawtooth');
    playTone(150, now + 0.11, 0.18, 0.18, 'sawtooth');
  } else if (type === 'clear') {
    playTone(523.25, now, 0.14, 0.19, 'triangle');
    playTone(659.25, now + 0.09, 0.14, 0.19, 'triangle');
    playTone(783.99, now + 0.18, 0.16, 0.2, 'triangle');
    playTone(1046.5, now + 0.28, 0.34, 0.22, 'triangle');
  } else if (type === 'coin') {
    playTone(1174.66, now, 0.07, 0.17, 'sine');
    playTone(1567.98, now + 0.06, 0.09, 0.18, 'sine');
    playTone(2093.0, now + 0.12, 0.16, 0.17, 'sine');
  } else if (type === 'blast') {
    playTone(260, now, 0.09, 0.18, 'square');
    playTone(140, now + 0.03, 0.12, 0.16, 'sawtooth');
    playTone(620, now + 0.02, 0.08, 0.1, 'triangle');
  } else if (type === 'shuffle') {
    playTone(380, now, 0.055, 0.14, 'triangle');
    playTone(560, now + 0.035, 0.06, 0.12, 'sine');
  } else if (type === 'jump') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    playTone(680, now + 0.09, 0.05, 0.12, 'triangle');
  } else if (type === 'pour') {
    // Filtered water flow noise + rising droplet bubbles
    const bufLen = Math.floor(ctx.sampleRate * 0.44);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.linearRampToValueAtTime(1250, now + 0.35);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.18, now + 0.06);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.44);
    playTone(390, now + 0.04, 0.06, 0.09, 'sine');
    playTone(520, now + 0.13, 0.07, 0.1, 'sine');
    playTone(680, now + 0.24, 0.08, 0.1, 'sine');
  }
}

export function playSoundEffect(type: SoundType, enabled: boolean): void {
  if (!enabled) return;

  try {
    if (Platform.OS === 'web') {
      playWebSound(type);
      return;
    }

    let player = nativePlayers[type];
    if (!player) {
      player = createAudioPlayer(SOUND_ASSETS[type]);
      nativePlayers[type] = player;
    }
    player.seekTo(0);
    player.play();
  } catch {
    // Ignore audio playback errors gracefully
  }
}

export function syncBackgroundMusic(enabled: boolean): void {
  bgmEnabledState = enabled;
  try {
    if (Platform.OS === 'web') {
      if (!enabled) {
        if (webBgmTimer) {
          clearInterval(webBgmTimer);
          webBgmTimer = null;
        }
        return;
      }
      if (webBgmTimer) return;
      const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0];
      webBgmTimer = setInterval(() => {
        if (!bgmEnabledState) return;
        const ctx = getWebAudioContext();
        if (!ctx || ctx.state !== 'running') return;
        const freq = melody[webBgmStep % melody.length];
        webBgmStep++;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.42);
      }, 500);
      return;
    }

    if (!enabled) {
      bgmPlayer?.pause();
      return;
    }

    if (!bgmPlayer) {
      bgmPlayer = createAudioPlayer(BGM_ASSET);
      bgmPlayer.loop = true;
      bgmPlayer.volume = 0.35;
    }
    bgmPlayer.play();
  } catch {
    // Ignore background music errors gracefully
  }
}

export function pauseAllSoundEffects(): void {
  if (Platform.OS === 'web') {
    if (webBgmTimer) {
      clearInterval(webBgmTimer);
      webBgmTimer = null;
    }
    return;
  }
  try {
    bgmPlayer?.pause();
  } catch {
    // Ignore pause errors
  }
  Object.values(nativePlayers).forEach((player) => {
    try {
      player?.pause();
    } catch {
      // Ignore pause errors on background transition
    }
  });
}
