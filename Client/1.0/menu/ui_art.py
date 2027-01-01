"""Draws the menu's buttons, bars, panels and tiles. Usage: python ui_art.py <font folder> <output folder>"""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
fonts, out = sys.argv[1:3]
STENCIL = fonts + '/SairaStencilOne-Regular.ttf'; TEXT = fonts + '/SairaCondensed-SemiBold.ttf'
YELLOW = (255, 214, 10); AMBER = (255, 160, 20); GREEN = (150, 255, 40); INK = (16, 14, 9)
rng = np.random.RandomState(7)

def grime(w, h, cell):
    n = np.zeros((h, w))
    for k, a in ((14, .5), (6, .3), (2, .2)):
        g = rng.rand(h // (cell * k) + 2, w // (cell * k) + 2)
        n += np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.NEAREST if k == 2 else Image.BICUBIC)) / 255 * a
    return n

def plate(w, h, base, px=4, edge=(74, 66, 44), top=(116, 104, 70), alpha=235):
    """Dark weathered steel with a pixel bevel, drawn on a px-sized grid like a game texture."""
    n = grime(w, h, px); a = np.zeros((h, w, 4))
    a[..., :3] = np.array(base) * (.72 + .55 * n[..., None]); a[..., 3] = alpha
    a[:px] = (*edge, 255); a[-px:] = (*[c * .45 for c in edge], 255); a[:, :px] = (*edge, 255); a[:, -px:] = (*[c * .45 for c in edge], 255)
    a[px:2 * px, px:-px, :3] = np.array(top) * .8
    rust = (n > .66)[..., None]; a[..., :3] = np.where(rust, a[..., :3] * .55 + np.array((120, 62, 20)) * .45, a[..., :3])
    for y in (0, h - px):
        for x in (0, w - px): a[y:y + px, x:x + px, 3] = 0
    return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')

def hazard(w, h, step, on=YELLOW, off=INK):
    y, x = np.mgrid[0:h, 0:w]; s = ((x + y) // step) % 2
    a = np.where(s[..., None], np.array(on), np.array(off)).astype(float); a *= (.75 + .4 * grime(w, h, 4))[..., None]
    return Image.fromarray(a.clip(0, 255).astype('uint8'))

def rivet(d, x, y):
    d.rectangle((x, y, x + 7, y + 7), fill=(28, 25, 17)); d.rectangle((x, y, x + 4, y + 4), fill=(140, 126, 86))

def text(img, xy, s, font, fill, glow=None):
    if glow:
        g = Image.new('RGBA', img.size); ImageDraw.Draw(g).text(xy, s, font=font, fill=(*glow, 170)); img.alpha_composite(g.filter(ImageFilter.GaussianBlur(9)))
    sh = Image.new('RGBA', img.size); ImageDraw.Draw(sh).text((xy[0] + 3, xy[1] + 4), s, font=font, fill=(0, 0, 0, 200)); img.alpha_composite(sh)
    ImageDraw.Draw(img).text(xy, s, font=font, fill=(*fill, 255))

def menu_button(name, label, sub=None, w=1200, h=176, size=92, icon=None):
    """Two states: worn plate, and the same plate powered on."""
    for hover in (False, True):
        im = plate(w, h, (66, 54, 18) if hover else (40, 36, 25), edge=(196, 150, 14) if hover else (84, 75, 50), top=(255, 214, 60) if hover else (120, 108, 74), alpha=246 if hover else 226)
        bar = 44 if h > 120 else 26
        im.paste(hazard(bar, h - 16, 16 if h > 120 else 10, on=YELLOW if hover else (176, 136, 14)), (8, 8))
        d = ImageDraw.Draw(im)
        for y in (18, h - 26): rivet(d, w - 30, y)
        f = ImageFont.truetype(STENCIL, size); fill = (255, 244, 190) if hover else YELLOW
        x = bar + 34
        if sub:
            text(im, (x, h * .44 - size * .80), label, f, fill, AMBER if hover else None)
            text(im, (x + 3, h * .70 - 8), sub, ImageFont.truetype(TEXT, 40), (226, 196, 120) if hover else (168, 150, 104))
        else:
            b = f.getbbox(label); tx = x + (w - x - 30 - (b[2] - b[0])) / 2 if h <= 130 else x
            text(im, (tx, h / 2 - (b[1] + b[3]) / 2), label, f, fill, AMBER if hover else None)
        if sub:
            cx, cy = w - 86, h / 2
            col = GREEN if hover else (112, 100, 66)
            d.polygon([(cx - 14, cy - 26), (cx + 18, cy), (cx - 14, cy + 26)], fill=col)
        im.save(f'{out}/{name}{"_hover" if hover else ""}.png')

menu_button('btn_continue', 'CONTINUE', 'Pick up where you left off', h=176)
menu_button('btn_singleplayer', 'SINGLEPLAYER', 'Face the wasteland alone')
menu_button('btn_multiplayer', 'MULTIPLAYER', 'Find other survivors')
for n, l in (('options', 'OPTIONS'), ('mods', 'MODS'), ('quit', 'QUIT')): menu_button('btn_' + n, l, w=384, h=112, size=56)
for n, l in (('discord', 'DISCORD'), ('bugs', 'REPORT A BUG')): menu_button('btn_' + n, l, w=440, h=88, size=42)
menu_button('btn_server', 'RENT A SERVER', 'BisectHosting partner link', w=800, h=152, size=70)

# Buttons, sliders and bars used on every screen (small, stretched by nine-slice; 1 image pixel = 1 GUI pixel).
def small(name, w, h, base, edge, top, dark, stripe=None, notch=False):
    a = np.zeros((h, w, 4)); r = np.random.RandomState(len(name)); n = r.rand(h, w)
    a[..., :3] = np.array(base) * (.86 + .26 * n[..., None]); a[..., 3] = 240
    a[0] = a[:, 0] = (*edge, 255); a[-1] = a[:, -1] = (*dark, 255); a[1, 1:-1, :3] = top; a[-2, 1:-1, :3] = np.array(base) * .6
    if stripe is not None:
        for y in range(2, h - 2):
            for x in (2, 3): a[y, x, :3] = stripe if ((x + y) // 2) % 2 else INK
            for x in (w - 4, w - 3): a[y, x, :3] = stripe if ((x + y) // 2) % 2 else INK
    if notch:
        for y in range(5, h - 5, 2): a[y, w // 2 - 1:w // 2 + 1, :3] = dark
    Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA').save(f'{out}/{name}.png')
small('ui_button', 200, 20, (52, 46, 31), (96, 85, 56), (108, 96, 64), (18, 16, 10), (150, 116, 14))
small('ui_button_hover', 200, 20, (84, 67, 20), (255, 208, 40), (196, 156, 40), (120, 84, 8), YELLOW)
small('ui_button_off', 200, 20, (30, 28, 23), (48, 45, 36), (42, 39, 31), (14, 13, 10), (52, 47, 34))
small('ui_slider', 200, 20, (24, 22, 16), (60, 54, 38), (16, 14, 10), (74, 66, 46))
small('ui_handle', 8, 20, (150, 116, 18), (228, 184, 50), (200, 160, 40), (70, 50, 6), notch=True)
small('ui_handle_hover', 8, 20, (214, 255, 90), (250, 255, 210), (240, 255, 170), (84, 140, 10), notch=True)
small('ui_handle_off', 8, 20, (60, 56, 44), (84, 78, 60), (76, 70, 54), (26, 24, 18), notch=True)

# Loading bar.
small('bar_back', 200, 12, (18, 16, 11), (96, 85, 56), (10, 9, 6), (60, 53, 36))
hazard(800, 48, 24).save(f'{out}/bar_fill.png')

# Panels and shades.
def shade(name, w, h, f):
    y, x = np.mgrid[0:h, 0:w]; al = f(x / (w - 1), y / (h - 1)); a = np.zeros((h, w, 4)); a[..., :3] = (10, 8, 4); a[..., 3] = al * 255
    a[..., 3] += rng.rand(h, w) - .5; Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA').save(f'{out}/{name}.png')
# Pause screen: an even dim with a darker top, and a nearly solid strip that covers the hotbar behind the tip.
shade('shade_pause', 64, 512, lambda x, y: .46 + .34 * np.clip(1 - y / .3, 0, 1) ** 1.3)
shade('shade_strip', 64, 256, lambda x, y: .95 * np.clip(y / .22, 0, 1) ** .8)
y, x = np.mgrid[0:360, 0:640]; r = np.hypot((x / 639 - .5) * 1.15, y / 359 - .5); a = np.zeros((360, 640, 4))
k = np.clip((r - .16) / .52, 0, 1); a[..., 0] = 92 - 70 * k; a[..., 1] = 34 - 26 * k; a[..., 2] = 6; a[..., 3] = 22 + 218 * k + rng.rand(360, 640) * 3
Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA').save(f'{out}/death.png')
panel = plate(1000, 300, (22, 24, 14), edge=(70, 84, 36), top=(60, 74, 30), alpha=206)
d = ImageDraw.Draw(panel); 
for y in range(12, 292, 8): d.line((8, y, 991, y), fill=(12, 14, 8, 214), width=2)
panel.save(f'{out}/panel.png')

# Repeating tile behind plain screens and lists: dirty shelter wall, seamless.
def tile(name, light):
    N = 128; g = np.zeros((N, N))
    for k, am in ((8, .5), (16, .3), (64, .28), (128, .22)):
        q = rng.rand(k, k); g += np.kron(q, np.ones((N // k, N // k))) * am if k > 16 else np.asarray(Image.fromarray((np.tile(q, (3, 3)) * 255).astype('uint8')).resize((3 * N, 3 * N), Image.BICUBIC))[N:2 * N, N:2 * N] / 255 * am
    a = np.array((58, 51, 33)) * light * (.55 + .62 * g[..., None])
    for e in (0, 64):
        a[e] *= .50; a[(e + 1) % N] *= 1.22; a[:, e] *= .50; a[:, (e + 1) % N] *= 1.22
    for cy in (5, 57, 69, 121):
        for cx in (5, 57, 69, 121): a[cy:cy + 2, cx:cx + 2] *= 1.7; a[cy + 2, cx:cx + 3] *= .5
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(f'{out}/{name}.png')
tile('wall', .62)

# Vanilla's own dirt backgrounds, tabs and tick boxes, replaced through KubeJS so screens FancyMenu can't reach match too.
if len(sys.argv) > 3:
    gui = sys.argv[3]
    wall = Image.open(f'{out}/wall.png').resize((64, 64), Image.BOX)
    wall.point(lambda v: min(255, int(v * 2.1))).save(f'{gui}/options_background.png')  # the game darkens this one itself
    wall.save(f'{gui}/light_dirt_background.png')
    tabs = Image.new('RGBA', (256, 256))
    # From the top: selected, selected + hover, not selected, not selected + hover
    for row, (base, edge, top_gap) in enumerate((((62, 54, 34), YELLOW, 0), ((84, 67, 20), (255, 236, 120), 0),
                                                 ((30, 28, 23), (74, 66, 44), 4), ((52, 46, 31), (196, 156, 40), 4))):
        n = np.random.RandomState(row).rand(24, 130); a = np.zeros((24, 130, 4))
        a[..., :3] = np.array(base) * (.86 + .26 * n[..., None]); a[..., 3] = 245
        a[top_gap] = a[top_gap:, 0] = a[top_gap:, -1] = (*edge, 255); a[:top_gap] = 0
        if top_gap: a[-2:] = 0
        tabs.paste(Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA'), (0, row * 24))
    tabs.save(f'{gui}/tab_button.png')
    boxes = Image.new('RGBA', (64, 64)); d = ImageDraw.Draw(boxes)
    for x, edge in ((0, (116, 104, 70)), (20, YELLOW)):
        for y in (0, 20):
            d.rectangle((x, y, x + 19, y + 19), fill=(24, 22, 16), outline=(16, 14, 10)); d.rectangle((x + 1, y + 1, x + 18, y + 18), outline=edge)
            if y:  # a tick in the pack's yellow
                for i in range(4): d.rectangle((x + 4 + i, y + 9 + i, x + 5 + i, y + 11 + i), fill=YELLOW)
                for i in range(7): d.rectangle((x + 8 + i, y + 12 - i, x + 9 + i, y + 14 - i), fill=YELLOW)
    boxes.save(f'{gui}/checkbox.png')
