"""Generate all app icons (web/PWA, iOS home screen, Android launcher, Windows) from code.

Run: python3 scripts/make-icons.py   (needs Pillow)
Layers: a full-bleed background (sky + road) and a foreground (horde, bullets, squad) that stays
inside the central safe zone so Android adaptive icons / maskable PWA icons can crop freely.
"""
import os
from PIL import Image, ImageDraw, ImageFilter

S = 1024  # master size
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def background():
    img = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(img)
    top, bottom = (255, 196, 120), (240, 140, 70)
    for y in range(S):
        d.line([(0, y), (S, y)], fill=lerp(top, bottom, y / S) + (255,))
    # road converging to the horizon
    d.polygon([(S * 0.36, 0), (S * 0.64, 0), (S * 1.02, S), (S * -0.02, S)], fill=(176, 178, 186, 255))
    d.polygon([(S * 0.36, 0), (S * 0.39, 0), (S * 0.06, S), (S * -0.02, S)], fill=(110, 113, 124, 255))
    d.polygon([(S * 0.61, 0), (S * 0.64, 0), (S * 1.02, S), (S * 0.94, S)], fill=(110, 113, 124, 255))
    return img


def trooper(d, cx, cy, r, body, helmet, outline=(20, 28, 52, 255)):
    w = max(2, int(r * 0.22))
    d.ellipse([cx - r, cy - r * 0.2, cx + r, cy + r * 1.5], fill=body, outline=outline, width=w)  # body
    d.ellipse([cx - r * 0.78, cy - r * 1.25, cx + r * 0.78, cy + r * 0.3], fill=(242, 196, 155, 255), outline=outline, width=w)  # head
    d.chord([cx - r * 0.86, cy - r * 1.35, cx + r * 0.86, cy + r * 0.2], 180, 360, fill=helmet, outline=outline, width=w)  # helmet / hair


def foreground():
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # safe zone for adaptive/maskable icons: keep everything within ~ the central 62%
    # horde (red) in the back
    for row in range(3):
        y = S * 0.3 + row * S * 0.055
        n = 6 - row
        for i in range(n):
            x = S * 0.5 + (i - (n - 1) / 2) * S * 0.068 * (1 + row * 0.12)
            trooper(d, x, y, S * (0.026 + row * 0.004), (214, 48, 43, 255), (138, 42, 16, 255))
    # bullets
    for bx, by in [(0.43, 0.5), (0.5, 0.46), (0.57, 0.52), (0.47, 0.57), (0.54, 0.6)]:
        x, y = S * bx, S * by
        d.rounded_rectangle([x - S * 0.008, y - S * 0.035, x + S * 0.008, y + S * 0.035], radius=S * 0.008, fill=(255, 222, 90, 255))
    # squad (blue) in front
    for row, (n, y) in enumerate([(3, 0.66), (4, 0.73)]):
        for i in range(n):
            x = S * 0.5 + (i - (n - 1) / 2) * S * 0.085
            trooper(d, x, S * y, S * 0.042, (47, 111, 224, 255), (36, 86, 190, 255))
    # soft drop shadow so the units read on any background
    shadow = img.split()[3].filter(ImageFilter.GaussianBlur(S * 0.01)).point(lambda a: a * 0.45)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.paste((0, 0, 0, 255), (int(S * 0.006), int(S * 0.012)), shadow)
    out.alpha_composite(img)
    return out


def save(img, rel, size):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.resize((size, size), Image.LANCZOS).save(path)


bg, fg = background(), foreground()
full = bg.copy(); full.alpha_composite(fg)
# zoomed variant for non-maskable uses: units fill more of the square
zoom = full.crop((int(S * 0.14), int(S * 0.14), int(S * 0.86), int(S * 0.86))).resize((S, S), Image.LANCZOS)

# web / PWA / iOS
save(zoom.convert('RGB'), 'public/icons/apple-touch-icon.png', 180)
save(zoom, 'public/icons/icon-192.png', 192)
save(zoom, 'public/icons/icon-512.png', 512)
save(full, 'public/icons/maskable-512.png', 512)
save(zoom, 'public/icons/favicon-64.png', 64)

# Windows / Electron (electron-builder picks up build/icon.png)
save(zoom, 'build/icon.png', 512)

# Android launcher icons
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
res = 'android/app/src/main/res'
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).ellipse([0, 0, S - 1, S - 1], fill=255)
round_icon = zoom.copy(); round_icon.putalpha(mask)
for name, k in dens.items():
    save(zoom, f'{res}/mipmap-{name}/ic_launcher.png', int(48 * k))
    save(round_icon, f'{res}/mipmap-{name}/ic_launcher_round.png', int(48 * k))
    save(fg, f'{res}/mipmap-{name}/ic_launcher_foreground.png', int(108 * k))
    save(bg, f'{res}/mipmap-{name}/ic_launcher_background.png', int(108 * k))
print('icons written')
