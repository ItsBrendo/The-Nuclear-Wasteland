"""Draws the mod's textures and icon and makes its sounds. Needs numpy, Pillow and ffmpeg.

Run from the project folder: python3 art/make_assets.py
"""
import os
import subprocess
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ASSETS = "src/main/resources/assets/corrosiverain/"
TEX = ASSETS + "textures/"
COLORS = {"green": (155, 214, 47), "yellow": (217, 204, 51), "brown": (169, 121, 58)}


def rain(rgb):
    """64x256, tiles top to bottom. Long streaks with a bright drop at the lower end."""
    rng = np.random.default_rng(7)
    img = np.zeros((256, 64, 4), float)
    base = np.array(rgb, float)
    for _ in range(75):
        x, y, length = rng.integers(64), rng.integers(256), rng.integers(8, 26)
        strength = rng.uniform(0.45, 1.0)
        for i in range(length):
            t = i / (length - 1)
            color = base * (0.62 + 0.38 * t) + (255 - base) * (0.55 if i >= length - 2 else 0)
            alpha = 200 * strength * (0.25 + 0.75 * t)
            yy = (y + i) % 256
            if alpha > img[yy, x, 3]:
                img[yy, x] = [*color, alpha]
    return Image.fromarray(img.clip(0, 255).astype(np.uint8))


def from_rows(rows, palette):
    img = Image.new("RGBA", (len(rows[0]), len(rows)))
    for y, row in enumerate(rows):
        for x, char in enumerate(row):
            if char != ".":
                img.putpixel((x, y), palette[char])
    return img


SPLASHES = [
    ["........", "........", "........", "...a....", "..aba...", "..bbb...", "...a....", "........"],
    ["........", "........", "..a..a..", "........", ".a.bb.a.", "..bbbb..", "...aa...", "........"],
    ["........", ".a....a.", "........", "a..a...a", "........", ".b.bb.b.", "..abba..", "........"],
    ["........", "........", "........", ".a....a.", "........", "a......a", ".b.ab.b.", "........"],
]
SPLASH_PALETTE = {"a": (205, 205, 205, 255), "b": (255, 255, 255, 255)}


def fume(step):
    yy, xx = np.mgrid[0:8, 0:8]
    rng = np.random.default_rng(step)
    radius = 1.8 + step * 0.65
    distance = np.hypot(xx - 3.5, yy - 3.5) + rng.uniform(-0.7, 0.7, (8, 8))
    alpha = np.where(distance < radius, 230 - step * 35, 0)
    shade = np.where(distance < radius * 0.55, 255, 215)
    return Image.fromarray(np.dstack([shade] * 3 + [alpha]).astype(np.uint8))


UMBRELLA = [
    ".......k........",
    ".....kkgkk......",
    "...kkgglggkk....",
    "..kgglglglggk...",
    ".kggglggglggdk..",
    ".kgglggggglgdk..",
    "kggglggggglgddk.",
    "kdkkdkkgkkdkkdk.",
    "k..k..kpk..k..k.",
    ".......p........",
    ".......p........",
    ".......p........",
    ".......p........",
    ".....h.h........",
    ".....h.h........",
    "......h.........",
]
UMBRELLA_PALETTE = {
    "k": (38, 44, 22, 255), "g": (196, 178, 44, 255), "l": (232, 218, 96, 255), "d": (148, 130, 30, 255),
    "p": (150, 154, 158, 255), "h": (94, 62, 36, 255),
}


def noise_texture(rgb, seed, seams=False):
    rng = np.random.default_rng(seed)
    img = np.array(rgb, float) + rng.integers(-7, 8, (16, 16, 1))
    if seams:
        for i in range(16):
            img[i, i] *= 0.8
            img[i, 15 - i] *= 0.8
        img[[0, 15]] *= 0.75
        img[:, [0, 15]] *= 0.75
    return Image.fromarray(np.dstack([img.clip(0, 255), np.full((16, 16), 255)]).astype(np.uint8))


def icon(size=512):
    """A pixel-art cloud raining on a dying sprout, drawn on a 32x32 grid."""
    grid = Image.new("RGB", (32, 32))
    for y in range(32):
        t = y / 31
        for x in range(32):
            grid.putpixel((x, y), (int(24 + 30 * t), int(32 + 44 * t), int(20 + 8 * t)))
    draw = ImageDraw.Draw(grid)
    draw.rectangle([0, 27, 31, 31], fill=(74, 56, 38))
    rng = np.random.default_rng(3)
    for x in range(32):
        draw.line([x, 27, x, 27 + int(rng.integers(0, 2))], fill=(104, 96, 44))
        for y in range(29, 32):
            if rng.random() < 0.25:
                grid.putpixel((x, y), (58, 44, 30))
    dark, mid, light = (54, 66, 42), (84, 102, 58), (122, 142, 80)
    for box in ([5, 8, 27, 13], [8, 5, 16, 12], [14, 3, 23, 12], [3, 9, 29, 12]):
        draw.rectangle(box, fill=mid)
    for box in ([15, 3, 22, 4], [9, 5, 13, 6], [4, 9, 7, 9]):
        draw.rectangle(box, fill=light)
    draw.rectangle([4, 12, 28, 13], fill=dark)
    acid, bright = (155, 214, 47), (222, 255, 140)
    for x, y, length in [(5, 16, 4), (8, 20, 5), (11, 15, 4), (14, 18, 3), (18, 15, 4), (21, 19, 5), (24, 15, 4), (27, 20, 4)]:
        draw.line([x, y, x, y + length], fill=acid)
        grid.putpixel((x, y + length), bright)
    # A wilting sprout
    for x, y in [(16, 26), (16, 25), (16, 24), (16, 23), (17, 22), (18, 22), (19, 23), (14, 24), (15, 24), (13, 25)]:
        grid.putpixel((x, y), (134, 122, 52))
    for x, y in [(3, 26), (8, 26), (21, 26), (28, 26), (11, 26)]:
        grid.putpixel((x, y), bright)
    big = grid.resize((size, size), Image.NEAREST)
    glow = big.point(lambda v: v if v > 140 else 0).resize((size // 4, size // 4)).filter(ImageFilter.GaussianBlur(size / 100))
    glow = np.asarray(glow.resize((size, size), Image.BILINEAR)).astype(np.uint16) // 2
    return Image.fromarray(np.minimum(np.asarray(big).astype(np.uint16) + glow, 255).astype(np.uint8))


def sizzle(index):
    """A drop hitting something and fizzing away: bright noise that crackles and fades."""
    rng = np.random.default_rng(index)
    rate = 44100
    seconds = 0.55 + 0.15 * index
    count = int(rate * seconds)
    spectrum = np.fft.rfft(rng.normal(size=count))
    freq = np.fft.rfftfreq(count, 1 / rate)
    spectrum *= np.exp(-((freq - 6500 - 500 * index) / 3000) ** 2)
    fizz = np.fft.irfft(spectrum, count)
    fizz /= np.abs(fizz).max()
    crackle = np.convolve(rng.random(count) < 0.0025, np.exp(-np.arange(500) / 90), "same")
    t = np.arange(count) / rate
    envelope = np.minimum(t / 0.012, 1) * np.exp(-t * 5.5 / seconds) * np.minimum((seconds - t) / 0.03, 1)
    out = fizz * envelope * (0.55 + 0.6 * crackle)
    path = f"/tmp/sizzle_{index}.wav"
    with wave.open(path, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes((out / np.abs(out).max() * 26000).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-c:a", "libvorbis", "-q:a", "4",
                    f"{ASSETS}sounds/sizzle_{index}.ogg"], check=True)


if __name__ == "__main__":
    for folder in ("textures/environment", "textures/particle", "textures/item", "sounds"):
        os.makedirs(ASSETS + folder, exist_ok=True)
    for name, rgb in COLORS.items():
        rain(rgb).save(f"{TEX}environment/acid_rain_{name}.png")
    for i in range(4):
        from_rows(SPLASHES[i], SPLASH_PALETTE).save(f"{TEX}particle/acid_splash_{i}.png")
        fume(i).save(f"{TEX}particle/acid_fume_{i}.png")
    from_rows(UMBRELLA, UMBRELLA_PALETTE).save(TEX + "item/umbrella.png")
    noise_texture((200, 182, 48), 1, seams=True).save(TEX + "item/umbrella_canopy.png")
    noise_texture((150, 154, 158), 2).save(TEX + "item/umbrella_pole.png")
    noise_texture((94, 62, 36), 3).save(TEX + "item/umbrella_handle.png")
    icon().save("art/icon.png")
    icon(128).save("src/main/resources/corrosiverain_logo.png")
    for i in range(1, 4):
        sizzle(i)
