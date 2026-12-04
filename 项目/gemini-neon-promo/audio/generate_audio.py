#!/usr/bin/env python3
"""
Synthesize a bespoke 15.00s 48kHz stereo electronic promo soundtrack + frame-synced
Apple-style tactile UI Foley SFX for the Gemini 4 Neon 9:16 promo video.
Pure NumPy + stdlib wave (zero external audio dependencies).
"""

import math
import os
import wave
import numpy as np

SR = 48000
DURATION = 15.0
N = int(SR * DURATION)

rng = np.random.default_rng(20260404)


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_stereo(buf: np.ndarray, start_s: float, sig: np.ndarray, pan: float = 0.0, gain: float = 1.0):
    """Mix mono or stereo signal into stereo buffer buf[N, 2] at start_s."""
    idx = int(round(start_s * SR))
    if idx >= N:
        return
    if sig.ndim == 1:
        # Constant-power pan (-1 left .. +1 right)
        angle = (pan + 1.0) * math.pi * 0.25
        l_g = math.cos(angle) * gain
        r_g = math.sin(angle) * gain
        end = min(N, idx + len(sig))
        sl = end - idx
        if sl > 0:
            buf[idx:end, 0] += sig[:sl] * l_g
            buf[idx:end, 1] += sig[:sl] * r_g
    else:
        end = min(N, idx + sig.shape[0])
        sl = end - idx
        if sl > 0:
            buf[idx:end] += sig[:sl] * gain


def one_pole_lp(x: np.ndarray, cutoff_hz: float) -> np.ndarray:
    """Fast smooth first-order low-pass filter via FFT (zero-phase/clean studio tone)."""
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    spec = np.fft.rfft(x)
    h = 1.0 / np.sqrt(1.0 + (freqs / max(20.0, cutoff_hz)) ** 4)
    return np.fft.irfft(spec * h, n=len(x))


def band_pass(x: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    spec = np.fft.rfft(x)
    hp = 1.0 / np.sqrt(1.0 + (max(20.0, low_hz) / np.maximum(freqs, 1.0)) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(40.0, high_hz)) ** 4)
    return np.fft.irfft(spec * hp * lp, n=len(x))


def synth_pad_chord(midis, dur_s: float, bright: float = 1.0) -> np.ndarray:
    """Warm detuned studio pad with subtle stereo spread."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    l = np.zeros(n)
    r = np.zeros(n)
    atk = min(0.45, dur_s * 0.25)
    rel = min(0.75, dur_s * 0.35)
    env = np.ones(n)
    atk_n = max(1, int(atk * SR))
    rel_n = max(1, int(rel * SR))
    env[:atk_n] = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, atk_n))
    env[-rel_n:] = 0.5 + 0.5 * np.cos(np.linspace(0, math.pi, rel_n))

    for i, m in enumerate(midis):
        f = midi_to_hz(m)
        det = 1.0 + (0.0022 if i % 2 == 0 else -0.0020)
        ph1 = rng.uniform(0, 2 * math.pi)
        ph2 = rng.uniform(0, 2 * math.pi)
        w_l = (
            0.60 * np.sin(2 * math.pi * f * t + ph1)
            + 0.26 * bright * np.sin(2 * math.pi * f * 2.0 * det * t + ph2)
            + 0.10 * bright * np.sin(2 * math.pi * f * 3.0 * t + ph1 * 0.5)
        )
        w_r = (
            0.60 * np.sin(2 * math.pi * f * det * t + ph2)
            + 0.26 * bright * np.sin(2 * math.pi * f * 2.0 * t + ph1)
            + 0.10 * bright * np.sin(2 * math.pi * f * 3.0 * det * t + ph2 * 0.5)
        )
        l += w_l
        r += w_r

    norm = max(1.0, len(midis) * 0.72)
    l = one_pole_lp((l / norm) * env, 1650.0 * bright + 450.0)
    r = one_pole_lp((r / norm) * env, 1650.0 * bright + 450.0)
    return np.stack([l, r], axis=1)


def synth_pluck(midi: float, dur_s: float = 0.42, brightness: float = 1.0) -> np.ndarray:
    """Clean Apple-keynote glassy Rhodes/marimba pluck."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    f = midi_to_hz(midi)
    atk = np.minimum(1.0, t / 0.004)
    env_body = atk * np.exp(-t / 0.18)
    env_tine = atk * np.exp(-t / 0.045)
    sig = (
        0.72 * np.sin(2 * math.pi * f * t) * env_body
        + 0.22 * brightness * np.sin(2 * math.pi * f * 2.0 * t) * env_body * np.exp(-t / 0.12)
        + 0.14 * brightness * np.sin(2 * math.pi * f * 3.98 * t) * env_tine
    )
    return sig


def synth_kick(dur_s: float = 0.26) -> np.ndarray:
    """Warm, tight modern sub-kick (never muddy)."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    f = 46.0 + 98.0 * np.exp(-t / 0.022)
    phase = 2 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.003) * np.exp(-t / 0.095)
    click = np.exp(-t / 0.006) * np.sin(2 * math.pi * 190.0 * t) * 0.22
    return (np.sin(phase) * env + click) * 0.9


def synth_tick(dur_s: float = 0.055) -> np.ndarray:
    """Ultra-crisp minimalist studio micro-shaker / hi-hat tick."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    env = np.minimum(1.0, t / 0.0015) * np.exp(-t / 0.015)
    return band_pass(noise * env, 4800.0, 11500.0) * 0.45


def synth_whoosh(dur_s: float = 0.42, f_start: float = 280.0, f_end: float = 1900.0) -> np.ndarray:
    """Velvety filtered-noise air swish for smooth UI transitions."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    u = t / dur_s
    env = np.sin(u * math.pi) ** 1.6
    # Modulated warm breathy swoosh using layered narrow-band sweeps
    noise = rng.standard_normal(n)
    low_band = band_pass(noise, min(f_start, f_end) * 0.7, max(f_start, f_end)) * env
    # Subtle tonal air whistle
    sweep_f = f_start * ((f_end / f_start) ** u)
    tone = np.sin(2 * math.pi * np.cumsum(sweep_f) / SR) * env * 0.14
    return (low_band * 0.78 + tone) * 0.75


def synth_neon_ignite(dur_s: float = 0.65) -> np.ndarray:
    """Warm incandescent neon tube strike + sparkling harmonic halo."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    # Micro electrical strike transients at 0.0s & 0.11s matching visual flicker
    spark1 = np.exp(-t / 0.012) * band_pass(rng.standard_normal(n), 1800, 6500) * 0.45
    t2 = np.maximum(0.0, t - 0.11)
    spark2 = (t >= 0.11) * np.exp(-t2 / 0.016) * band_pass(rng.standard_normal(n), 2200, 7200) * 0.35
    # Warm harmonic bloom (D5 + A5 + F#6)
    bloom_env = np.minimum(1.0, t / 0.14) * np.exp(-t / 0.34)
    bloom = (
        0.5 * np.sin(2 * math.pi * midi_to_hz(74) * t)
        + 0.3 * np.sin(2 * math.pi * midi_to_hz(81) * t)
        + 0.2 * np.sin(2 * math.pi * midi_to_hz(90) * t)
    ) * bloom_env
    return spark1 + spark2 + bloom * 0.55


def synth_snap_click(pitch_hz: float = 1350.0) -> np.ndarray:
    """Crisp tactile macOS snap/pop sound."""
    n = int(SR * 0.07)
    t = np.arange(n) / SR
    f = pitch_hz * (1.0 + 0.35 * np.exp(-t / 0.005))
    sig = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.014)
    return sig * 0.65


def synth_magnetic_dock() -> np.ndarray:
    """Satisfying damped wooden-magnetic thud when blue folder snaps onto window."""
    n = int(SR * 0.16)
    t = np.arange(n) / SR
    f = 130.0 + 190.0 * np.exp(-t / 0.014)
    thud = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.042)
    pop = np.sin(2 * math.pi * 680.0 * t) * np.exp(-t / 0.016) * 0.35
    return (thud * 0.8 + pop) * 0.85


def synth_glass_chime(midi: float, dur_s: float = 1.1) -> np.ndarray:
    """Radiant Apple-style crystalline checkmark chime."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    f = midi_to_hz(midi)
    atk = np.minimum(1.0, t / 0.004)
    sig = (
        0.64 * np.sin(2 * math.pi * f * t) * atk * np.exp(-t / 0.42)
        + 0.24 * np.sin(2 * math.pi * f * 2.0 * t) * atk * np.exp(-t / 0.26)
        + 0.12 * np.sin(2 * math.pi * f * 3.004 * t) * atk * np.exp(-t / 0.15)
        + 0.06 * np.sin(2 * math.pi * f * 4.98 * t) * atk * np.exp(-t / 0.08)
    )
    return sig


def synth_impact_bloom(dur_s: float = 2.2) -> np.ndarray:
    """Warm cinematic sub-drop + resolving halo shimmer for Act 5 finale."""
    n = int(SR * dur_s)
    t = np.arange(n) / SR
    f = 36.7 + 64.0 * np.exp(-t / 0.08)  # lands on deep D1 (36.7Hz)
    sub = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.minimum(1.0, t / 0.01) * np.exp(-t / 0.72)
    shimmer = np.zeros(n)
    for m, w in [(74, 0.32), (78, 0.26), (81, 0.24), (85, 0.18), (88, 0.14)]:
        shimmer += w * np.sin(2 * math.pi * midi_to_hz(m) * t)
    shimmer *= np.minimum(1.0, t / 0.18) * np.exp(-t / 1.15)
    return sub * 0.72 + shimmer * 0.38


def add_studio_delay(stereo: np.ndarray) -> np.ndarray:
    """Clean subtle stereo multi-tap studio room ambience (adds polish without mud)."""
    out = stereo.copy()
    taps = [
        (0.125, 0.18, 0.10),
        (0.250, 0.10, 0.16),
        (0.375, 0.09, 0.06),
        (0.500, 0.05, 0.08),
    ]
    for delay_s, g_l, g_r in taps:
        d = int(delay_s * SR)
        if d < N:
            out[d:, 0] += stereo[:-d, 1] * g_l
            out[d:, 1] += stereo[:-d, 0] * g_r
    return out


def main():
    music = np.zeros((N, 2), dtype=np.float64)
    sfx = np.zeros((N, 2), dtype=np.float64)

    # -----------------------------------------------------------------
    # 1. HARMONIC PAD PROGRESSION (120 BPM, warm uplifting Dmaj9 palette)
    # -----------------------------------------------------------------
    chords = [
        (0.00, 3.05, [50, 57, 61, 64, 66], 0.85, 0.26),  # Act 1: Dmaj9
        (2.85, 3.65, [47, 54, 57, 61, 66], 0.95, 0.27),  # Act 2: Bm9
        (6.25, 3.55, [43, 50, 54, 57, 64], 1.15, 0.29),  # Act 3: Gmaj9 (energy lift)
        (9.60, 3.25, [45, 52, 57, 61, 64], 1.15, 0.30),  # Act 4: A6/9 (bright peak)
        (12.65, 2.35, [50, 57, 62, 66, 69, 73], 1.00, 0.33),  # Act 5: Lush Dmaj9 finale
    ]
    for start, dur, notes, bright, gain in chords:
        add_stereo(music, start, synth_pad_chord(notes, dur, bright), gain=gain)

    # -----------------------------------------------------------------
    # 2. CLEAN MODERN PLUCK ARPEGGIO (120 BPM = 0.25s 8th notes)
    # -----------------------------------------------------------------
    arp_patterns = [
        # Act 1 (0.50 -> 2.75): gentle welcoming arpeggio
        (0.50, 2.75, [74, 78, 81, 85, 81, 78, 74, 81], 0.25, 0.16, 0.85),
        # Act 2 (3.00 -> 6.00): focused crisp tech rhythm
        (3.00, 6.00, [71, 74, 78, 81, 78, 74, 73, 78], 0.25, 0.19, 1.00),
        # Act 3 (6.50 -> 9.50): driving parallel momentum (16th-feel crisp bounce)
        (6.50, 9.50, [67, 74, 78, 81, 83, 81, 78, 74], 0.1875, 0.21, 1.12),
        # Act 4 (9.75 -> 12.25): radiant triumphant cascade
        (9.75, 12.25, [69, 73, 76, 81, 85, 81, 76, 73], 0.25, 0.18, 1.08),
    ]
    for t_start, t_end, notes, step, gain, bright in arp_patterns:
        idx = 0
        t = t_start
        while t < t_end - 0.01:
            pan = -0.35 if idx % 2 == 0 else 0.35
            vel = 1.0 if idx % 2 == 0 else 0.72
            add_stereo(music, t, synth_pluck(notes[idx % len(notes)], 0.38, bright), pan=pan, gain=gain * vel)
            t += step
            idx += 1

    # -----------------------------------------------------------------
    # 3. MINIMALIST PULSE: WARM SUB-KICK & CRISP MICRO-TICK
    # -----------------------------------------------------------------
    kick = synth_kick()
    tick = synth_tick()
    # Gentle pulse in Act 2, confident clean groove in Act 3 & Act 4
    beat = 3.0
    while beat <= 12.0:
        if beat < 6.0:
            # Half-time clean pulse in Act 2
            if int(round(beat * 2)) % 2 == 0:
                add_stereo(music, beat, kick, pan=0.0, gain=0.28)
            add_stereo(music, beat + 0.25, tick, pan=0.18, gain=0.14)
        else:
            # Driving 120 BPM clean four-on-the-floor pulse in Act 3 & 4
            add_stereo(music, beat, kick, pan=0.0, gain=0.35)
            add_stereo(music, beat + 0.25, tick, pan=-0.20 if int(beat) % 2 == 0 else 0.20, gain=0.18)
        beat += 0.50

    # Gentle studio room space on music bus
    music = add_studio_delay(music)

    # -----------------------------------------------------------------
    # 4. FRAME-SYNCED TACTILE UI FOLEY & TRANSITION SFX
    # -----------------------------------------------------------------
    # Act 1: Hero card glides in, Gemini 4 Neon ignites, smooth pull-out reveals title & chips
    add_stereo(sfx, 0.04, synth_whoosh(0.45, 220, 1200), pan=0.0, gain=0.22)
    add_stereo(sfx, 0.44, synth_neon_ignite(0.68), pan=0.0, gain=0.34)
    add_stereo(sfx, 0.90, synth_whoosh(0.55, 1100, 320), pan=0.0, gain=0.14)
    add_stereo(sfx, 1.18, synth_snap_click(1180), pan=-0.25, gain=0.11)
    add_stereo(sfx, 1.30, synth_snap_click(1320), pan=0.0, gain=0.11)
    add_stereo(sfx, 1.42, synth_snap_click(1480), pan=0.25, gain=0.11)

    # Act 2: IDE morph, 3.38s hard-cut close-up (.agents/skills), pull-out folder dock,
    # 4.76s fast push-in (+ 1.0s Gaussian blur) -> 5.76s crisp rack-focus lock!
    add_stereo(sfx, 2.66, synth_whoosh(0.42, 320, 1850), pan=0.0, gain=0.25)
    add_stereo(sfx, 3.38, synth_snap_click(1520), pan=-0.22, gain=0.22)
    add_stereo(sfx, 4.12, synth_whoosh(0.38, 1450, 380), pan=0.24, gain=0.17)
    add_stereo(sfx, 4.18, synth_magnetic_dock(), pan=0.28, gain=0.32)
    add_stereo(sfx, 4.76, synth_whoosh(0.38, 280, 2150), pan=0.18, gain=0.24)
    add_stereo(sfx, 5.26, synth_glass_chime(93, 0.46), pan=0.12, gain=0.09)

    # Act 3: 6.24s wide pull-out reveal, 7.35s fast push-in (+ 0.5s Gaussian blur) -> 7.85s focus lock,
    # 9.08s smooth pull-out back to full 3-row wide framing
    add_stereo(sfx, 6.18, synth_whoosh(0.48, 1600, 320), pan=0.0, gain=0.26)
    add_stereo(sfx, 6.30, synth_snap_click(980), pan=-0.25, gain=0.14)
    add_stereo(sfx, 6.43, synth_snap_click(1120), pan=0.25, gain=0.14)
    add_stereo(sfx, 6.56, synth_snap_click(1260), pan=-0.20, gain=0.14)
    add_stereo(sfx, 7.35, synth_whoosh(0.38, 300, 2250), pan=0.18, gain=0.25)
    add_stereo(sfx, 7.85, synth_glass_chime(90, 0.46), pan=0.15, gain=0.09)
    add_stereo(sfx, 9.08, synth_whoosh(0.42, 1650, 360), pan=0.0, gain=0.18)

    # Act 4: Staggered 3D physical card flips -> 3 ascending crystalline chimes -> dual hard-cut close-ups
    add_stereo(sfx, 9.58, synth_whoosh(0.34, 420, 1750), pan=-0.18, gain=0.24)
    add_stereo(sfx, 9.75, synth_whoosh(0.34, 480, 1900), pan=0.0, gain=0.24)
    add_stereo(sfx, 9.92, synth_whoosh(0.34, 540, 2050), pan=0.18, gain=0.24)

    # Iconic ascending D-major crystalline chimes synced to checkmark rings (10.42, 10.64, 10.86)
    add_stereo(sfx, 10.42, synth_glass_chime(81, 1.15), pan=-0.22, gain=0.28)  # A5
    add_stereo(sfx, 10.64, synth_glass_chime(83, 1.15), pan=0.00, gain=0.28)   # B5
    add_stereo(sfx, 10.86, synth_glass_chime(86, 1.35), pan=0.22, gain=0.32)   # D6 (rides into 10.88s hard cut!)
    add_stereo(sfx, 11.72, synth_snap_click(1420), pan=0.18, gain=0.16)        # 11.72s hard cut to Paper + Checkmark

    # Act 5: 12.56s fast push-in (+ 0.5s Gaussian blur) -> 13.06s crisp lock shimmer -> 13.80s grand pull-out
    add_stereo(sfx, 12.54, synth_whoosh(0.44, 300, 2200), pan=0.0, gain=0.28)
    add_stereo(sfx, 12.82, synth_impact_bloom(2.15), pan=0.0, gain=0.40)
    add_stereo(sfx, 13.06, synth_glass_chime(86, 1.40), pan=0.0, gain=0.18)
    add_stereo(sfx, 13.80, synth_whoosh(0.55, 1300, 340), pan=0.0, gain=0.14)

    # Subtle room ambience on chimes/SFX
    sfx = add_studio_delay(sfx * 0.92)

    # -----------------------------------------------------------------
    # 5. MASTERING BUS (Soft limiter, clean micro-fades, zero clipping)
    # -----------------------------------------------------------------
    mix = music * 0.95 + sfx * 1.0

    # Gentle fade-in (40ms) and smooth natural tail fade-out (last 650ms)
    fi_n = int(0.04 * SR)
    fo_n = int(0.65 * SR)
    mix[:fi_n] *= np.linspace(0.0, 1.0, fi_n)[:, None]
    mix[-fo_n:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, fo_n)))[:, None]

    # Soft analog saturation / peak safety -> -1.5 dBFS
    peak = float(np.max(np.abs(mix)))
    if peak > 1e-6:
        mix = mix / peak * 0.92
    mix = np.tanh(mix * 1.12) / np.tanh(1.12) * 0.85

    pcm = np.clip(np.round(mix * 32767.0), -32768, 32767).astype(np.int16)
    out_wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "soundtrack.wav")
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    rms_db = 20.0 * math.log10(float(np.sqrt(np.mean(mix ** 2))) + 1e-9)
    peak_db = 20.0 * math.log10(float(np.max(np.abs(mix))) + 1e-9)
    print(f"Generated {out_wav}: {DURATION:.2f}s, {SR}Hz stereo, peak={peak_db:.1f} dBFS, rms={rms_db:.1f} dBFS")


if __name__ == "__main__":
    main()
