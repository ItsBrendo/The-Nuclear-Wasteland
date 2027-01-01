"""Makes the storm siren and the black fog sounds (all synthesised, no samples).

Usage: python make-sounds.py [output folder]      needs numpy, scipy and ffmpeg
The files are mono, because Minecraft only places mono sounds in the world.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
import scipy.signal as sig

SR = 44100
rng = np.random.default_rng(1986)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else (
    Path(__file__).resolve().parent.parent / 'overrides/kubejs/assets/tnw/sounds')
out.mkdir(parents=True, exist_ok=True)


def times(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def env(d, *points): return np.interp(times(d), *zip(*points))
def band(x, lo, hi, order=2): return sig.sosfilt(sig.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def low(x, hi, order=2): return sig.sosfilt(sig.butter(order, hi, 'low', fs=SR, output='sos'), x)


def echo(x, d=3.0, wet=0.6, lo=150, hi=3000):
    ir = band(noise(d) * np.exp(-times(d) * 6.9 / d), lo, hi)
    ir /= np.sqrt((ir ** 2).sum())
    x = np.pad(x, (0, len(ir)))
    return x * (1 - wet * 0.5) + sig.fftconvolve(x, ir)[:len(x)] * wet


def save(name, x, peak=0.9):
    x = x / np.abs(x).max() * peak
    fade = int(0.02 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '3', str(out / f'{name}.ogg')],
                   input=x.astype(np.float32).tobytes(), check=True)


def siren():
    """Two rotors a minor third apart that wind up, wail three times and run down: 27 s."""
    d = 27.0
    f = np.interp(times(d), [0, 4.5, 6.5, 9.5, 12, 14.5, 17, 19.5, 21, 27],
                  [45, 400, 400, 270, 400, 400, 270, 400, 390, 70])
    f *= 1 + 0.004 * np.sin(2 * np.pi * 0.9 * times(d))
    wave = 0
    for ratio, volume in ((1, 1), (1.19, 0.7)):
        phase = np.cumsum(f * ratio) / SR
        wave = wave + volume * sum(np.sin(2 * np.pi * phase * k) / k ** 1.25 for k in range(1, 9))
    wave = np.tanh(wave * 0.7) * env(d, (0, 0), (1.5, 0.2), (4.5, 1), (21, 1), (24.5, 0.35), (27, 0))
    # The far bank of hills sends it back a moment later.
    wave = np.pad(wave, (0, int(0.6 * SR)))
    late = np.roll(wave, int(0.43 * SR))
    late[:int(0.43 * SR)] = 0
    return echo(band(wave + 0.35 * late, 170, 2600), 3.0, 0.7)


x = siren()
save('storm_siren', x)
save('storm_siren_inside', low(x, 420, 3), 0.75)


def swell(d, *notes):
    q = times(d)
    x = sum(np.sin(2 * np.pi * n * q + 3 * np.sin(2 * np.pi * 0.11 * (i + 1) * q)) / (1 + i * 0.5) for i, n in enumerate(notes))
    return x


# The fog rolls in: a low swell that grows out of nothing.
d = 14.0
x = swell(d, 41, 43.7, 61.5, 87) * 0.5 + low(noise(d), 160) * 2.2 + band(noise(d), 300, 900) * 0.25
save('fog_in', echo(x * env(d, (0, 0), (8, 1), (10, 0.8), (14, 0)), 3, 0.6, 40, 1500))

# Something breathes, close by.
for n, (a, b, lo, hi) in enumerate(((1.3, 1.7, 220, 900), (1.0, 2.1, 180, 700), (1.6, 1.4, 260, 1100)), 1):
    x = np.concatenate([band(noise(a), lo * 1.6, hi * 1.7) * env(a, (0, 0), (0.6 * a, 0.8), (0.95 * a, 0.3), (a, 0)),
                        np.zeros(int(0.25 * SR)),
                        band(noise(b), lo, hi) * env(b, (0, 0), (0.15 * b, 1), (0.6 * b, 0.5), (b, 0))])
    rattle = 0.65 + 0.35 * np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(np.arange(len(x)) / SR, [0, 3], [31, 19])) / SR))
    save(f'fog_breath{n}', echo(x * rattle, 1.2, 0.35, 150, 2000), 0.8)


def voice(d, pitch, formants, rough):
    """A throat: a buzzing source through moving resonances."""
    q = times(d)
    f = np.interp(q, [p[0] * d for p in pitch], [p[1] for p in pitch])
    f = f * (1 + rough * low(noise(d), 25) * 8)
    phase = np.cumsum(f) / SR
    source = sum(np.sin(2 * np.pi * phase * k) / k for k in range(1, 24)) + noise(d) * 0.25
    return sum(band(source, c - w, c + w) * g for c, w, g in formants)


# A call from far away, answered by nobody.
for n, (d, pitch) in enumerate(((3.6, ((0, 190), (0.3, 330), (0.7, 300), (1, 120))),
                                (4.4, ((0, 240), (0.2, 260), (0.5, 420), (1, 150))),
                                (3.0, ((0, 120), (0.4, 170), (1, 80)))), 1):
    x = voice(d, pitch, ((520, 110, 1), (980, 140, 0.7), (2300, 250, 0.2)), 0.05)
    save(f'fog_call{n}', echo(x * env(d, (0, 0), (0.15 * d, 1), (0.7 * d, 0.7), (d, 0)), 3.5, 0.85, 200, 1800), 0.85)

# Whispering without words.
for n in (1, 2):
    d = 3.4
    q = times(d)
    x = np.zeros(len(q))
    at = 0.1
    while at < d - 0.45:
        s = rng.uniform(0.09, 0.28)
        c = rng.uniform(900, 4200)
        i = int(at * SR)
        part = band(noise(s), c * 0.7, c * 1.3) * env(s, (0, 0), (s * 0.3, 1), (s, 0))
        x[i:i + len(part)] += part * rng.uniform(0.5, 1)
        at += s + rng.uniform(0.0, 0.14)
    save(f'fog_whisper{n}', echo(x, 1.0, 0.4, 500, 4000), 0.7)

# Metal, dragged and let go.
d = 3.2
q = times(d)
f = 170 + 60 * low(noise(d), 3) * 20
x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.4 + low(np.abs(noise(d)), 12) * 1.2)
x = sum(band(x, c * 0.97, c * 1.03) for c in (430, 1130, 1790, 2610)) * env(d, (0, 0), (0.4, 1), (2.2, 0.7), (2.6, 0), (3.2, 0))
save('fog_metal', echo(x, 2.5, 0.7, 200, 3500), 0.7)

# --- caves (cave_sounds.js and cave_in.js) ---

# A pickaxe on the other side of the rock: a dull thump, a thin ring, and the tunnel around it.
for n, pitch in enumerate((1.0, 0.94, 1.07), 1):
    d = 0.5
    q = times(d)
    thump = band(noise(d), 110, 420) * np.exp(-q * 38)
    ring = sum(np.sin(2 * np.pi * f * pitch * q) * g for f, g in ((910, 1), (1470, 0.6), (2230, 0.3))) * np.exp(-q * 30)
    chip = band(noise(d), 900, 2600) * np.exp(-q * 70)
    save(f'cave_pick{n}', echo(low(thump * 1.6 + ring * 0.35 + chip * 0.7, 1700), 1.4, 0.6, 120, 1500), 0.9)

# The roof before it gives way: a deep groan with cracks that come faster and faster.
for n in (1, 2):
    d = 3.4
    q = times(d)
    f = np.interp(q, [0, 1.6, d], [46, 38, 58]) * (1 + low(noise(d), 9) * 3)
    groan = sum(np.sin(2 * np.pi * np.cumsum(f) / SR * k) / k for k in range(1, 9)) * env(d, (0, 0), (0.5, 0.7), (2.8, 1), (d, 0.5))
    rumble = band(noise(d), 35, 190) * env(d, (0, 0.2), (2.4, 1), (d, 1.4)) * 1.5
    x = band(groan, 40, 700) * 0.9 + rumble
    at = 0.15
    while at < d - 0.2:
        c = band(noise(0.16), rng.uniform(500, 900), rng.uniform(2200, 4200)) * np.exp(-times(0.16) * 45)
        i = int(at * SR)
        x[i:i + len(c)] += c * rng.uniform(1.5, 4)
        at += rng.uniform(0.25, 0.6) * (1.1 - at / d)
    save(f'cave_groan{n}', echo(x, 1.6, 0.4, 60, 2500), 0.95)

# And when it comes down.
d = 2.6
x = band(noise(d), 45, 900) * env(d, (0, 0), (0.05, 1), (0.5, 0.7), (d, 0)) * 1.3
for i in range(60):
    c = band(noise(0.12), 200, rng.uniform(900, 3500)) * np.exp(-times(0.12) * 40)
    j = int(min(rng.exponential(0.45), d - 0.2) * SR)
    x[j:j + len(c)] += c * rng.uniform(0.5, 2.5)
save('cave_fall', echo(x, 2.2, 0.45, 60, 3000), 0.95)

# The warnings before that: stone splitting overhead, then pebbles that run down the wall.
def pebbles(d, count, first):
    x = np.zeros(int(d * SR))
    for _ in range(count):
        c = band(noise(0.07), rng.uniform(900, 1800), rng.uniform(3000, 6000)) * np.exp(-times(0.07) * 75)
        j = int(min(first + rng.exponential(d / 4), d - 0.1) * SR)
        x[j:j + len(c)] += c * rng.uniform(0.1, 0.6)
    return x


for n in (1, 2, 3):
    d = 2.4
    x = pebbles(d, 26, 0.5)
    at = 0.05
    for k in range(rng.integers(4, 7)):
        t = times(0.3)
        c = band(noise(0.3), 250, 3200) * np.exp(-t * 32) + np.sin(2 * np.pi * rng.uniform(60, 95) * t) * np.exp(-t * 16) * 0.8
        x[int(at * SR):int(at * SR) + len(c)] += c * (3 if k == 0 else rng.uniform(0.8, 2))
        at += rng.uniform(0.04, 0.16)
    save(f'cave_crack{n}', echo(x, 1.8, 0.5, 90, 3000), 0.95)

d = 2.5
x = pebbles(d, 40, 0) * env(d, (0, 1), (d, 0.2)) + band(noise(d), 40, 160) * env(d, (0, 0.5), (1.2, 0), (d, 0)) * 0.5
save('cave_settle', echo(x, 1.6, 0.5, 90, 3500), 0.8)
