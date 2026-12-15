let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = "triangle",
  gainPeak: number = 0.08,
  delaySec: number = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + durationSec
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Efek suara klik menu / HUD ala Pause Menu GTA V
 */
export function playGtaMenuTick() {
  playTone(760, 520, 0.045, "triangle", 0.06);
}

/**
 * Efek suara memasang Waypoint / Objective di peta GTA
 */
export function playGtaWaypointSound() {
  playTone(660, 660, 0.055, "sine", 0.08, 0);
  playTone(990, 990, 0.085, "sine", 0.08, 0.055);
}

/**
 * Efek suara menutup / menghapus Waypoint
 */
export function playGtaClearSound() {
  playTone(540, 340, 0.085, "triangle", 0.06);
}

/**
 * Efek suara saat memasuki wilayah geng (GTA San Andreas style synth chime)
 */
export function playGtaTerritorySound() {
  playTone(330, 330, 0.16, "sawtooth", 0.035, 0);
  playTone(440, 440, 0.22, "triangle", 0.05, 0.06);
}

/**
 * Efek suara saat tiba di Destinasi (Mission Passed style chime)
 */
export function playGtaMissionPassedSound() {
  playTone(523.25, 523.25, 0.11, "triangle", 0.08, 0);
  playTone(659.25, 659.25, 0.11, "triangle", 0.08, 0.11);
  playTone(783.99, 783.99, 0.24, "triangle", 0.09, 0.22);
}

/**
 * Efek suara singkat saat ada pesan Quick Radio masuk
 */
export function playGtaRadioSound() {
  playTone(880, 880, 0.04, "square", 0.03, 0);
  playTone(1100, 1100, 0.055, "square", 0.035, 0.05);
}
