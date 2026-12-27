"""Composes the menu music and the button sounds from scratch. Usage: python audio.py <output folder>"""
import sys, numpy as np, subprocess, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; out = sys.argv[1]; rng = np.random.RandomState(86)
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def save(name, x, q):
    x = np.clip(x, -1, 1); x = np.stack([x, x], 1) if x.ndim == 1 else x
    with wave.open('/tmp/tnw_audio.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/tnw_audio.wav', '-c:a', 'libvorbis', '-q:a', str(q), f'{out}/{name}.ogg'], check=True)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

BAR = 8.0; CHORDS = [(38, 50, 57, 65), (34, 50, 58, 65), (41, 48, 57, 64), (36, 48, 55, 63),
                     (38, 50, 57, 65), (34, 53, 58, 62), (31, 50, 55, 58), (33, 49, 57, 64),
                     (38, 50, 57, 65), (34, 50, 58, 65), (31, 46, 55, 62), (38, 50, 57, 62)]
L = int(SR * (BAR * len(CHORDS) + 10)); t = np.arange(L) / SR; mix = np.zeros((L, 2))
def place(sig, at, pan=0., g=1.):
    i = int(at * SR); n = min(len(sig), L - i)
    if n > 0: mix[i:i + n, 0] += sig[:n] * g * np.sqrt((1 - pan) / 2); mix[i:i + n, 1] += sig[:n] * g * np.sqrt((1 + pan) / 2)
# Slow bowed pads, each note a cluster of slightly detuned voices.
for b, ch in enumerate(CHORDS):
    n = int(SR * (BAR + 4)); tt = np.arange(n) / SR; env = np.clip(tt / 3.2, 0, 1) ** 1.5 * np.clip((BAR + 4 - tt) / 4, 0, 1) ** 1.3
    for k, m in enumerate(ch):
        for c in (-7, 4):
            f = hz(m) * 2 ** (c / 1200); ph = 2 * np.pi * f * tt + .6 * np.sin(2 * np.pi * (4.1 + .3 * k) * tt) * np.clip(tt / 5, 0, 1) * .12
            s = sum(np.sin(ph * h + rng.rand() * 6) / h ** (1.9 if k else 1.35) for h in range(1, 7 if k else 9))
            place(s * env, b * BAR, (k - 1.5) * .22 + c * .04, .030 if k else .060)
# A worn piano: few notes, long gaps.
def piano(m, v=1.):
    n = int(SR * 5); tt = np.arange(n) / SR; f = hz(m); s = np.zeros(n)
    for h in range(1, 9):
        fh = f * h * np.sqrt(1 + .0007 * h * h)
        for d in (-1.6, 1.9): s += np.sin(2 * np.pi * fh * 2 ** (d / 1200) * tt + rng.rand()) * np.exp(-tt * (.55 + .42 * h)) / h ** 1.35
    hammer = filt(rng.randn(n), 'bandpass', (300, 1500)) * np.exp(-tt * 70) * .6
    return filt((s + hammer) * np.clip(tt / .004, 0, 1), 'lowpass', 2600) * v
TUNE = [(8, 69), (9.5, 65), (11, 64), (12.5, 62), (24, 67), (25.5, 63), (27, 62), (28.5, 60), (32, 74), (34, 72), (35, 69), (36.5, 65), (41, 70), (42.5, 69), (44, 65), (45.5, 62),
        (48, 67), (50, 70), (51.5, 69), (53, 67), (56, 69), (57.5, 64), (59, 61), (64, 74), (65.5, 69), (67, 65), (68.5, 64), (72, 65), (74, 62), (76, 58), (80, 62), (82, 58), (84, 55), (88, 62), (90, 57), (92, 50)]
for a, m in TUNE: place(piano(m, .8 + .25 * rng.rand()), a + rng.rand() * .05, rng.uniform(-.25, .25), .16)
for b in (2, 4, 6, 8, 10, 11): place(piano(CHORDS[b][0]), b * BAR, -.15, .15)
# Long hall.
n = int(SR * 4.5); tt = np.arange(n) / SR
wet = np.stack([fftconvolve(mix[:, c], filt(rng.randn(n), 'lowpass', 3200) * np.exp(-tt * 1.25) * np.clip(tt / .02, 0, 1))[:L] for c in (0, 1)], 1)
mix = mix * .8 + wet / np.abs(wet).max() * np.abs(mix).max() * .75
# Wind over open ground.
for c in (0, 1):
    w = rng.randn(L); lfo = np.interp(t, np.arange(0, t[-1] + 4, 3.5), rng.rand(len(np.arange(0, t[-1] + 4, 3.5))))
    mix[:, c] += filt(w, 'bandpass', (140, 520)) * (.018 + .055 * lfo ** 2) + filt(w, 'bandpass', (900, 1500)) * .010 * lfo ** 3
# A Geiger counter somewhere to the right, busier now and then.
rate = 1.1 + 5 * np.clip(np.sin(2 * np.pi * t / 41 - 1.2), 0, 1) ** 3
tick = filt(rng.randn(500), 'bandpass', (1800, 5200)) * np.exp(-np.arange(500) / 60)
for i in np.nonzero(rng.rand(L) < rate / SR)[0]: place(tick, i / SR, .45, .032 * (.5 + rng.rand()))
# Distant metal groans.
for a in (17., 39.5, 61., 78.):
    n = int(SR * 5); tt = np.arange(n) / SR; s = sum(np.sin(2 * np.pi * f * (tt + .012 * np.sin(2 * np.pi * .7 * tt + f))) for f in (73.4, 110.9, 164.2, 233.7)); place(filt(s * np.sin(np.pi * tt / 5) ** 2, 'lowpass', 500), a, rng.uniform(-.6, .6), .030)
fade = np.clip(t / 3, 0, 1) * np.clip((t[-1] - t) / 7, 0, 1); mix *= fade[:, None]; mix = filt(mix.T, 'highpass', 32).T
mix = np.tanh(mix / np.abs(mix).max() * 1.25) * .46
save('ashes', mix, 4)

# Buttons: a heavy relay click, and a faint tick on hover.
n = int(SR * .16); tt = np.arange(n) / SR
click = filt(rng.randn(n), 'bandpass', (900, 4200)) * np.exp(-tt * 190) + np.sin(2 * np.pi * 150 * np.exp(-tt * 9) * tt) * np.exp(-tt * 48) * .9
j = int(SR * .045); click[j:] += filt(rng.randn(n - j), 'bandpass', (1600, 5200)) * np.exp(-np.arange(n - j) / SR * 260) * .55
save('click', click / np.abs(click).max() * .55, 4)
n = int(SR * .05); tt = np.arange(n) / SR; h = filt(rng.randn(n), 'bandpass', (2200, 6000)) * np.exp(-tt * 300); save('hover', h / np.abs(h).max() * .20, 4)
