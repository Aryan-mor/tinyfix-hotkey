"""Writes the ad's sounds to demo/public/audio: UI effects and a 120 BPM music bed, all synthesised here.

Run: python scripts/make-sounds.py   (needs numpy)
Nothing is downloaded, so the sounds carry no licence of their own.
"""

import wave
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "audio"
BPM = 120
BEAT = 60 / BPM
# The ad is 690 frames at 30 fps; one extra bar lets the last note ring out.
MUSIC_SECONDS = 24.0

rng = np.random.default_rng(7)


def seconds(n: float) -> np.ndarray:
    return np.arange(int(n * RATE)) / RATE


def env(t: np.ndarray, attack: float, decay: float) -> np.ndarray:
    """A quick rise, then an exponential fall."""
    rise = np.clip(t / max(attack, 1e-4), 0, 1)
    return rise * np.exp(-np.maximum(t - attack, 0) / decay)


def lowpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    a = np.exp(-2 * np.pi * cutoff / RATE)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def highpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    return x - lowpass(x, cutoff)


def write(name: str, mono: np.ndarray, peak: float = 0.9) -> None:
    x = mono / (np.max(np.abs(mono)) or 1) * peak
    stereo = np.repeat((x * 32767).astype(np.int16)[:, None], 2, axis=1)
    with wave.open(str(OUT / name), "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(stereo.tobytes())


def click() -> np.ndarray:
    """A mouse click: a bright press, then a softer release 55 ms later."""
    t = seconds(0.12)

    def tick(at: float, gain: float) -> np.ndarray:
        u = np.maximum(t - at, 0)
        burst = highpass(rng.standard_normal(t.size), 1800) * env(u, 0.0005, 0.006)
        ping = np.sin(2 * np.pi * 3200 * u) * env(u, 0.0003, 0.004)
        return (burst + 0.6 * ping) * gain * (t >= at)

    return tick(0, 1.0) + tick(0.055, 0.45)


def key() -> np.ndarray:
    """A keyboard key: a short, rounded thock."""
    t = seconds(0.09)
    body = lowpass(rng.standard_normal(t.size), 2500) * env(t, 0.001, 0.012)
    thump = np.sin(2 * np.pi * 180 * t) * env(t, 0.001, 0.02)
    return body + 0.8 * thump


def pop() -> np.ndarray:
    """The donut opening: a rising, bubbly sweep."""
    t = seconds(0.22)
    freq = 320 + 900 * (t / t[-1]) ** 0.6
    phase = 2 * np.pi * np.cumsum(freq) / RATE
    return np.sin(phase) * env(t, 0.01, 0.06) + 0.25 * np.sin(2 * phase) * env(t, 0.01, 0.04)


def chime() -> np.ndarray:
    """Done: two bell notes, a fifth apart."""
    t = seconds(0.9)

    def bell(f: float, at: float) -> np.ndarray:
        u = np.maximum(t - at, 0)
        tone = np.sin(2 * np.pi * f * u) + 0.35 * np.sin(2 * np.pi * f * 2.76 * u) * np.exp(-u / 0.08)
        return tone * env(u, 0.002, 0.28) * (t >= at)

    return bell(1318.5, 0) + 0.9 * bell(1975.5, 0.07)


def whoosh() -> np.ndarray:
    """A soft swell of air between scenes."""
    t = seconds(0.5)
    shape = np.sin(np.pi * t / t[-1]) ** 2
    return lowpass(highpass(rng.standard_normal(t.size), 400), 3000) * shape


def music() -> np.ndarray:
    """Four chords (Am F C G), one per bar, with kick, clap, hats, bass and a pluck."""
    n = int(MUSIC_SECONDS * RATE)
    mix = np.zeros(n)

    def place(sound: np.ndarray, at: float, gain: float) -> None:
        i = int(at * RATE)
        if i >= n:
            return
        part = sound[: n - i]
        mix[i : i + part.size] += part * gain

    kick_t = seconds(0.35)
    kick = np.sin(2 * np.pi * np.cumsum(45 + 110 * np.exp(-kick_t / 0.03)) / RATE) * env(kick_t, 0.002, 0.12)
    hat_t = seconds(0.06)
    hat = highpass(rng.standard_normal(hat_t.size), 7000) * env(hat_t, 0.0005, 0.012)
    clap_t = seconds(0.2)
    clap = lowpass(highpass(rng.standard_normal(clap_t.size), 900), 5000) * env(clap_t, 0.002, 0.05)

    chords = [(57, [69, 72, 76]), (53, [65, 69, 72]), (48, [60, 64, 67]), (55, [62, 67, 71])]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)  # noqa: E731

    def pluck(f: float, length: float) -> np.ndarray:
        t = seconds(length)
        saw = 2 * ((f * t) % 1) - 1
        return lowpass(saw, 1800) * env(t, 0.004, 0.18)

    def bass(f: float, length: float) -> np.ndarray:
        t = seconds(length)
        return np.tanh(1.6 * np.sin(2 * np.pi * f * t)) * env(t, 0.005, 0.25)

    bars = int(MUSIC_SECONDS / (4 * BEAT)) + 1
    for bar in range(bars):
        root, notes = chords[bar % 4]
        start = bar * 4 * BEAT
        intro = bar == 0
        for beat in range(4):
            at = start + beat * BEAT
            place(kick, at, 0.0 if intro and beat < 2 else 0.9)
            if beat in (1, 3) and not intro:
                place(clap, at, 0.35)
            for off in (0, 0.5):
                place(hat, at + off * BEAT, 0.16 if off else 0.09)
            place(bass(hz(root - 12), BEAT * 0.9), at + 0.5 * BEAT, 0.45)
        for step, note in enumerate([0, 1, 2, 1, 0, 2, 1, 2]):
            place(pluck(hz(notes[note] + 12), 0.4), start + step * BEAT / 2, 0.22)

    t = np.arange(n) / RATE
    fade = np.clip((MUSIC_SECONDS - t) / 1.5, 0, 1)
    return mix * fade


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    write("click.wav", click())
    write("key.wav", key(), 0.7)
    write("pop.wav", pop(), 0.6)
    write("chime.wav", chime(), 0.55)
    write("whoosh.wav", whoosh(), 0.5)
    write("music.wav", music(), 0.8)
    print(f"Wrote 6 sounds to {OUT}")


if __name__ == "__main__":
    main()
