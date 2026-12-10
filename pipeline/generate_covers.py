#!/usr/bin/env python3
"""
V5 One-Click Multi-Platform High-Res Cover Generator for Marble Music Studio.

Automatically extracts the sharpest hero impact frame from a rendered MP4 and composes
platform-native covers saved under `output/covers/<slug>/`:
  1. `<prefix>_cover_xhs_3x4.jpg`        (1080x1440 clean 3:4 smart crop for Xiaohongshu)
  2. `<prefix>_cover_xhs_3x4_titled.jpg` (1080x1440 editorial 3:4 cover with banner-safe smart crop)
  3. `<prefix>_cover_douyin_9x16.jpg`    (1080x1920 Douyin/Reels safe-zone vertical cover)
  4. `<prefix>_cover_bili_16x9.jpg`      (1920x1080 Bilibili/YouTube editorial widescreen cover)
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT_DIR = Path(__file__).resolve().parent.parent


def load_local_env() -> dict[str, str]:
    env_path = ROOT_DIR / ".env.local"
    out: dict[str, str] = {}
    if not env_path.is_file():
        return out
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == '"' and val[-1] == '"':
            val = val[1:-1].replace('\\"', '"')
        elif len(val) >= 2 and val[0] == "'" and val[-1] == "'":
            val = val[1:-1]
        if key:
            out[key] = val
    return out


def resolve_vault_root(cli_vault: Path | None) -> Path | None:
    if cli_vault is not None:
        resolved = cli_vault.resolve() if cli_vault.is_absolute() else (ROOT_DIR / cli_vault).resolve()
        return resolved if resolved.exists() else None
    if "MARBLE_VAULT_DIR" in os.environ:
        raw = os.environ.get("MARBLE_VAULT_DIR", "").strip()
    else:
        raw = load_local_env().get("MARBLE_VAULT_DIR", "").strip()
    if not raw:
        return None
    p = Path(raw)
    resolved = p.resolve() if p.is_absolute() else (ROOT_DIR / p).resolve()
    return resolved if resolved.exists() else None


def find_ffmpeg() -> str:
    local_env = load_local_env()
    env_bin = os.environ["FFMPEG_BIN"] if "FFMPEG_BIN" in os.environ else local_env.get("FFMPEG_BIN")
    if env_bin and Path(env_bin).exists():
        return env_bin
    exe_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    node_static = ROOT_DIR / "node_modules" / "ffmpeg-static" / exe_name
    if node_static.exists():
        return str(node_static)
    found = shutil.which("ffmpeg")
    if found:
        return found
    return "ffmpeg"


def get_font_candidates(serif: bool = True, bold: bool = True) -> list[tuple[str, int]]:
    """
    Cross-platform CJK + Latin font candidate chain (env override -> macOS -> Windows -> Linux).

    Users may pin an explicit TTF/OTF/TTC font file via `MARBLE_FONT_SERIF` or `MARBLE_FONT_SANS`
    (in the shell environment or `.env.local`).
    """
    local_env = load_local_env()
    env_key = "MARBLE_FONT_SERIF" if serif else "MARBLE_FONT_SANS"
    explicit = os.environ[env_key] if env_key in os.environ else local_env.get(env_key)
    out: list[tuple[str, int]] = []
    if explicit and explicit.strip():
        out.append((explicit.strip(), 0))

    win_dir = os.environ.get("WINDIR", "C:\\Windows")
    win_fonts = Path(win_dir) / "Fonts"
    home_fonts = Path.home() / ".local" / "share" / "fonts"

    if serif:
        out.extend([
            # macOS
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 6 if bold else 0),
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 0),
            ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
            ("/System/Library/Fonts/Hiragino Sans GB.ttc", 1 if bold else 0),
            # Windows
            (str(win_fonts / "simsun.ttc"), 0),
            (str(win_fonts / "STSONG.TTF"), 0),
            (str(win_fonts / "simkai.ttf"), 0),
            (str(win_fonts / "msyhbd.ttc" if bold else win_fonts / "msyh.ttc"), 0),
            (str(win_fonts / "msyh.ttc"), 0),
            (str(win_fonts / ("timesbd.ttf" if bold else "times.ttf")), 0),
            (str(win_fonts / "segoeui.ttf"), 0),
            # Linux (Noto CJK / Source Han / WenQuanYi / DejaVu)
            (str(home_fonts / ("NotoSerifCJK-Bold.ttc" if bold else "NotoSerifCJK-Regular.ttc")), 0),
            ("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc", 0),
            ("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc", 0),
            ("/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc" if bold else "/usr/share/fonts/noto-cjk/NotoSerifCJK-Regular.ttc", 0),
            ("/usr/share/fonts/google-noto-cjk/NotoSerifCJK-Bold.ttc" if bold else "/usr/share/fonts/google-noto-cjk/NotoSerifCJK-Regular.ttc", 0),
            ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", 0),
            ("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", 0),
            ("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", 0),
        ])
    else:
        out.extend([
            # macOS
            ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
            ("/System/Library/Fonts/Hiragino Sans GB.ttc", 2 if bold else 0),
            ("/System/Library/Fonts/PingFang.ttc", 0),
            ("/System/Library/Fonts/Supplemental/Songti.ttc", 6 if bold else 0),
            # Windows
            (str(win_fonts / ("msyhbd.ttc" if bold else "msyh.ttc")), 0),
            (str(win_fonts / "msyh.ttc"), 0),
            (str(win_fonts / ("Dengb.ttf" if bold else "Deng.ttf")), 0),
            (str(win_fonts / "simhei.ttf"), 0),
            (str(win_fonts / ("segoeuib.ttf" if bold else "segoeui.ttf")), 0),
            # Linux (Noto CJK / Source Han / WenQuanYi / DejaVu)
            (str(home_fonts / ("NotoSansCJK-Bold.ttc" if bold else "NotoSansCJK-Regular.ttc")), 0),
            ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", 0),
            ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", 0),
            ("/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc", 0),
            ("/usr/share/fonts/google-noto-cjk/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/google-noto-cjk/NotoSansCJK-Regular.ttc", 0),
            ("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc", 0),
            ("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", 0),
            ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 0),
        ])
    return out


def load_cjk_font(size: int, serif: bool = True, bold: bool = True) -> ImageFont.FreeTypeFont:
    for path_str, idx in get_font_candidates(serif=serif, bold=bold):
        p = Path(path_str)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size, index=idx)
            except Exception:
                try:
                    return ImageFont.truetype(str(p), size=size, index=0)
                except Exception:
                    continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def probe_duration(ffmpeg: str, mp4: Path) -> float:
    proc = subprocess.run(
        [ffmpeg, "-i", str(mp4)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    for line in proc.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 30.0


def extract_frame(ffmpeg: str, mp4: Path, t_sec: float, tmp_dir: Path) -> Image.Image:
    out_img = tmp_dir / f"frame_{int(t_sec * 1000)}.png"
    subprocess.run(
        [ffmpeg, "-y", "-v", "error", "-ss", f"{max(0.0, t_sec):.3f}", "-i", str(mp4), "-frames:v", "1", str(out_img)],
        check=True,
    )
    return Image.open(out_img).convert("RGB")


def score_hero_frame(im: Image.Image) -> float:
    """Prefer vivid, crisp, well-balanced mid-frame compositions (rejects fadeout or empty frames)."""
    arr = np.asarray(im.resize((270, 480)), dtype=np.float32) / 255.0
    # Focus on central visual band [y=12%..84%]
    mid = arr[58:404, 20:250, :]
    # Color richness (saturation proxy) + crisp edge contrast
    sat = float(np.mean(np.max(mid, axis=2) - np.min(mid, axis=2)))
    gx = np.abs(np.diff(mid.mean(axis=2), axis=1)).mean()
    gy = np.abs(np.diff(mid.mean(axis=2), axis=0)).mean()
    edge = float(gx + gy)
    return sat * 2.2 + edge * 6.5


def pick_hero_timestamp(ffmpeg: str, mp4: Path, song_meta: dict, explicit_t: float | None, tmp_dir: Path) -> tuple[float, Image.Image]:
    dur = probe_duration(ffmpeg, mp4)
    if explicit_t is not None:
        t = max(0.2, min(dur - 0.5, explicit_t))
        return t, extract_frame(ffmpeg, mp4, t, tmp_dir)

    # Declarative per-song hero timestamp override (`song.json`: coverHeroTime)
    # e.g. `coverHeroTime: 5.2` OR `coverHeroTime: {"clip": 5.2, "full": 69.1}`
    hero_cfg = song_meta.get("coverHeroTime")
    curated_t = None
    if isinstance(hero_cfg, (int, float)):
        curated_t = float(hero_cfg)
    elif isinstance(hero_cfg, dict):
        if 30 <= dur < 40 and "chorus" in hero_cfg:
            curated_t = float(hero_cfg["chorus"])
        elif 34 <= dur <= 56 and "clip" in hero_cfg:
            curated_t = float(hero_cfg["clip"])
        elif "full" in hero_cfg:
            curated_t = float(hero_cfg["full"])

    if curated_t is not None and curated_t < dur - 1.5:
        return curated_t, extract_frame(ffmpeg, mp4, curated_t, tmp_dir)

    candidates = [dur * f for f in (0.12, 0.28, 0.48, 0.68, 0.80)]
    best_t, best_im, best_sc = candidates[0], None, -1.0
    for cand in candidates:
        t = max(0.3, min(dur - 1.8, cand))
        im = extract_frame(ffmpeg, mp4, t, tmp_dir)
        sc = score_hero_frame(im)
        if sc > best_sc:
            best_sc = sc
            best_t = t
            best_im = im
    assert best_im is not None
    return best_t, best_im


def smart_crop_3x4(im: Image.Image, reserve_top_px: int = 0) -> tuple[Image.Image, dict]:
    """Smart 1080x1440 vertical crop centering around active content while keeping banner band clean.

    When ``reserve_top_px > 0`` (used for XHS editorial titled covers), strongly penalizes
    high-contrast foreground ink/text/prop strokes inside ``[36..reserve_top_px]`` so the
    top editorial title ribbon never clips lyrics or primary props.
    """
    w, h = im.size
    if w > h:
        # Landscape 16:9 source -> smart horizontal 3:4 window (810x1080 -> 1080x1440)
        target_w = int(round(h * 3 / 4))
        arr = np.asarray(im.resize((480, 270)), dtype=np.float32) / 255.0
        bg = np.median(arr.reshape(-1, 3), axis=0)
        diff_col = np.linalg.norm(arr - bg, axis=2).mean(axis=0)
        win = int(round(480 * (target_w / w)))
        best_x, best_sum = int((480 - win) * 0.25), -1.0
        for x0 in range(0, 480 - win + 1, 4):
            bias = 1.0 - 0.10 * abs((x0 / max(1, 480 - win)) - 0.28)
            s = float(diff_col[x0 : x0 + win].sum()) * bias
            if s > best_sum:
                best_sum = s
                best_x = x0
        crop_x = max(0, min(w - target_w, int(round((best_x / 480.0) * w))))
        return im.crop((crop_x, 0, crop_x + target_w, h)).resize((1080, 1440), Image.Resampling.LANCZOS), {
            "crop_y": 0,
            "crop_x": crop_x,
            "banner_ink": 0.0,
            "banner_edge": 0.0,
        }
    target_h = int(round(w * 4 / 3))
    if h <= target_h:
        return im.resize((1080, 1440), Image.Resampling.LANCZOS), {"crop_y": 0, "banner_ink": 0.0, "banner_edge": 0.0}

    arr = np.asarray(im.resize((270, 480)), dtype=np.float32) / 255.0
    bg = np.median(arr.reshape(-1, 3), axis=0)
    diff_map = np.linalg.norm(arr - bg, axis=2)
    diff = diff_map.mean(axis=1)
    win = int(round(480 * (target_h / h)))
    res_rows = int(round(reserve_top_px * (480.0 / h)))
    top_pad_rows = int(round(36 * (480.0 / h)))

    best_y, best_score = int((480 - win) * 0.42), -1e9
    best_stats = {"crop_y": 0, "banner_ink": 0.0, "banner_edge": 0.0}
    for y0 in range(0, 480 - win + 1, 2):
        bias = 1.0 - 0.08 * abs((y0 / max(1, 480 - win)) - 0.36)
        if res_rows > top_pad_rows:
            body_sum = float(diff[y0 + res_rows : y0 + win].sum())
            b_diff = diff_map[y0 + top_pad_rows : y0 + res_rows, 14:256]
            b_luma = arr[y0 + top_pad_rows : y0 + res_rows, 14:256, :].mean(axis=2)
            # Detect dark ink strokes / dense props in banner zone + boundary margin
            banner_ink = float((b_diff > 0.12).mean())
            banner_edge = float(
                np.abs(np.diff(b_luma, axis=1)).mean() + np.abs(np.diff(b_luma, axis=0)).mean()
            )
            # Also check bottom skirt of banner [res_rows-10..res_rows+6] to prevent grazing lyric tops
            skirt = diff_map[max(0, y0 + res_rows - 10) : min(480, y0 + res_rows + 8), 14:256]
            skirt_ink = float((skirt > 0.14).mean())
            penalty = banner_ink * 140.0 + banner_edge * 850.0 + skirt_ink * 180.0
            score = body_sum * bias - penalty
        else:
            banner_ink = 0.0
            banner_edge = 0.0
            score = float(diff[y0 : y0 + win].sum()) * bias

        if score > best_score:
            best_score = score
            best_y = y0
            best_stats = {
                "crop_y": int(round((y0 / 480.0) * h)),
                "banner_ink": banner_ink,
                "banner_edge": banner_edge,
            }

    crop_y = max(0, min(h - target_h, int(round((best_y / 480.0) * h))))
    best_stats["crop_y"] = crop_y
    return im.crop((0, crop_y, w, crop_y + target_h)).resize((1080, 1440), Image.Resampling.LANCZOS), best_stats


WIDE_SCRIPT_RE = re.compile(
    r"[\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fd-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]"
)


def get_palette(song_meta: dict, mp4_stem: str = "", theme_override: dict | None = None) -> dict:
    stem = str(mp4_stem).lower()
    cover_theme = str(
        song_meta.get("coverTheme")
        or (theme_override or {}).get("visualFamily")
        or song_meta.get("themeId")
        or "botanical-summer"
    ).lower()
    title_txt = str(song_meta.get("title") or "").strip()
    is_wide = bool(WIDE_SCRIPT_RE.search(title_txt))
    explicit_seal = str(song_meta.get("sealChar") or (theme_override or {}).get("sealChar") or "").strip()
    ascii_lead = title_txt[0].upper() if title_txt and title_txt[0].isascii() and title_txt[0].isalpha() else ""
    latin_fallback_seal = ascii_lead or "♪"
    default_seal = explicit_seal or ((title_txt[0] if title_txt else "乐") if is_wide else latin_fallback_seal)

    if cover_theme in ("moonlit-nocturne", "nocturne"):
        return {
            "dark": False,
            "serif": True,
            "accent": (143, 36, 56),
            "accent_hex": "#8f2438",
            "seal": (146, 37, 58),
            "ink": (34, 42, 66),
            "muted": (92, 98, 120),
            "pill_bg": (252, 249, 242, 238),
            "pill_border": (143, 36, 56, 108),
            "chip_bg": (255, 253, 248, 232),
            "card_outline": (255, 253, 248, 228),
            "wash_rgba": (244, 240, 232, 162),
            "tagline": "月光琴键手账 · 3D 物理音乐弹珠" if is_wide else "Moonlit Piano · 3D Physics Marble",
            "seal_char": explicit_seal or ("月" if is_wide else latin_fallback_seal),
        }
    if cover_theme in ("midnight-crystal", "crystal") or any(k in stem for k in ("smash_crystal", "cyber")):
        return {
            "dark": True,
            "serif": False,
            "accent": (214, 34, 86),
            "accent_hex": "#d62256",
            "seal": (184, 24, 72),
            "ink": (246, 248, 255),
            "muted": (182, 198, 222),
            "pill_bg": (14, 18, 30, 226),
            "pill_border": (255, 92, 138, 138),
            "chip_bg": (22, 28, 44, 218),
            "card_outline": (255, 206, 220, 175),
            "wash_rgba": (10, 14, 24, 182),
            "tagline": "暗夜水晶长廊 · 3D 物理碎裂弹珠" if is_wide else "Crystal Corridor · 3D Shatter Marble",
            "seal_char": explicit_seal or ("晶" if is_wide else latin_fallback_seal),
        }
    if cover_theme in ("ink-porcelain", "porcelain"):
        return {
            "dark": False,
            "serif": True,
            "accent": (30, 80, 152),
            "accent_hex": "#1e5098",
            "seal": (196, 59, 52),
            "ink": (26, 40, 62),
            "muted": (78, 96, 122),
            "pill_bg": (250, 248, 242, 234),
            "pill_border": (36, 82, 148, 95),
            "chip_bg": (255, 253, 248, 228),
            "card_outline": (255, 253, 248, 225),
            "wash_rgba": (250, 248, 242, 158),
            "tagline": "新中式青花釉面 · 3D 物理音乐弹珠" if is_wide else "Ink & Porcelain · 3D Physics Marble",
            "seal_char": explicit_seal or ("青" if is_wide else latin_fallback_seal),
        }
    return {
        "dark": False,
        "serif": False,
        "accent": (212, 86, 60),
        "accent_hex": "#d4563c",
        "seal": (228, 122, 68),
        "ink": (44, 36, 32),
        "muted": (110, 94, 84),
        "pill_bg": (254, 249, 240, 236),
        "pill_border": (176, 124, 82, 95),
        "chip_bg": (255, 253, 248, 228),
        "card_outline": (255, 253, 248, 225),
        "wash_rgba": (254, 249, 240, 158),
        "tagline": "暖阳软陶手账 · 3D 物理音乐弹珠" if is_wide else "Botanical Studio · 3D Physics Marble",
        "seal_char": default_seal,
    }


def format_display_title(title: str | None) -> str:
    clean = str(title or "").strip() or "Marble Music Studio"
    return f"《{clean}》" if WIDE_SCRIPT_RE.search(clean) else clean


def fit_pil_font(
    draw: ImageDraw.ImageDraw,
    text: str,
    max_width: int,
    base_size: int,
    serif: bool = True,
    bold: bool = True,
    min_size: int = 20,
) -> ImageFont.FreeTypeFont:
    size = base_size
    while size >= min_size:
        font = load_cjk_font(size, serif=serif, bold=bold)
        bbox = draw.textbbox((0, 0), text, font=font)
        if (bbox[2] - bbox[0]) <= max_width or size == min_size:
            return font
        size = max(min_size, size - max(2, int((size - min_size) * 0.16)))
    return load_cjk_font(min_size, serif=serif, bold=bold)


def make_xhs_titled(clean_3x4: Image.Image, song_meta: dict, pal: dict) -> Image.Image:
    out = clean_3x4.convert("RGBA")
    overlay = Image.new("RGBA", out.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Top editorial frosted Xuan-paper ribbon (stays cleanly in y=44..176)
    box = [58, 44, 1022, 178]
    draw.rounded_rectangle([box[0] + 4, box[1] + 8, box[2] + 4, box[3] + 8], radius=34, fill=(24, 34, 52, 34))
    draw.rounded_rectangle(box, radius=34, fill=pal["pill_bg"], outline=pal["pill_border"], width=3)

    # Left seal emblem
    draw.rounded_rectangle([92, 74, 162, 144], radius=14, fill=pal["seal"] + (255,))
    draw.rounded_rectangle([99, 81, 155, 137], radius=9, outline=(255, 250, 242, 215), width=2)
    f_seal = load_cjk_font(38, serif=pal["serif"], bold=True)
    draw.text((127, 109), pal["seal_char"], font=f_seal, fill=(252, 248, 240, 255), anchor="mm")

    title = str(song_meta.get("title") or "").strip()
    artist = str(song_meta.get("artist") or "").strip()
    disp_title = format_display_title(title)
    if WIDE_SCRIPT_RE.search(title):
        headline = f"用代码给{disp_title}造了颗 3D 弹珠"
        sub = f"{artist} · 60FPS 逐字咬合 · 戴耳机看" if artist else "60FPS 逐字咬合 · 戴耳机看"
    else:
        headline = f"{disp_title} · 3D Physics Marble"
        sub = f"{artist} · 60FPS Sync · Headphones On" if artist else "60FPS Physics Sync · Headphones On"
    f_head = fit_pil_font(draw, headline, max_width=790, base_size=44, serif=pal["serif"], bold=True, min_size=24)
    f_sub = fit_pil_font(draw, sub, max_width=790, base_size=26, serif=False, bold=False, min_size=18)

    draw.text((190, 91), headline, font=f_head, fill=pal["ink"] + (255,), anchor="lm")
    draw.text((190, 141), sub, font=f_sub, fill=pal["muted"] + (255,), anchor="lm")

    return Image.alpha_composite(out, overlay).convert("RGB")


def make_bili_16x9(hero_frame: Image.Image, song_meta: dict, pal: dict) -> Image.Image:
    W, H = 1920, 1080
    # Native 16:9 landscape hero: full-bleed panorama with dynamic-width auto-placed editorial title card!
    if hero_frame.width > hero_frame.height:
        base = hero_frame.resize((W, H), Image.Resampling.LANCZOS).convert("RGBA")
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)

        title = str(song_meta.get("title") or "").strip()
        artist = str(song_meta.get("artist") or "").strip()
        disp_title = format_display_title(title)
        if WIDE_SCRIPT_RE.search(title):
            headline = f"{disp_title} · 3D 横卷物理弹珠"
            sub = f"{artist} · 1080P60 横版长卷 · 物理音画同步 · 戴耳机看" if artist else "1080P60 横版长卷 · 物理音画同步"
        else:
            headline = f"{disp_title} · 3D Horizontal Marble Runner"
            sub = f"{artist} · 1080P60 · True-Physics Audio Sync" if artist else "1080P60 · True-Physics Audio Sync"
        f_title = fit_pil_font(draw, headline, max_width=1420, base_size=50, serif=pal["serif"], bold=True, min_size=28)
        f_sub = fit_pil_font(draw, sub, max_width=1420, base_size=26, serif=False, bold=False, min_size=18)

        tb_h = draw.textbbox((0, 0), headline, font=f_title)
        tb_s = draw.textbbox((0, 0), sub, font=f_sub)
        text_w = max(tb_h[2] - tb_h[0], tb_s[2] - tb_s[0])
        pill_w = min(W - 108, max(780, text_w + 220))
        pill_h = 162

        # Pick cleanest top corner (left vs center vs right) with lowest foreground ink/sticker overlap!
        arr = np.asarray(hero_frame.resize((W, H), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
        bg = np.median(arr.reshape(-1, 3), axis=0)
        diff = np.linalg.norm(arr - bg, axis=2)
        y0, y1 = 44, 44 + pill_h
        cand_xs = [54, (W - pill_w) // 2, W - 54 - pill_w]
        best_x = cand_xs[0]
        best_ink = 1e9
        for cx0 in cand_xs:
            ink = float((diff[y0:y1, cx0 : cx0 + pill_w] > 0.12).mean())
            if ink < best_ink:
                best_ink = ink
                best_x = cx0

        box = [best_x, y0, best_x + pill_w, y1]
        draw.rounded_rectangle([box[0] + 5, box[1] + 9, box[2] + 5, box[3] + 9], radius=34, fill=(20, 32, 50, 34))
        draw.rounded_rectangle(box, radius=34, fill=pal["pill_bg"], outline=pal["pill_border"], width=3)

        sx0, sy0 = best_x + 34, y0 + 36
        draw.rounded_rectangle([sx0, sy0, sx0 + 78, sy0 + 78], radius=16, fill=pal["seal"] + (255,))
        draw.rounded_rectangle([sx0 + 8, sy0 + 8, sx0 + 70, sy0 + 70], radius=10, outline=(255, 250, 242, 220), width=2)
        f_seal = load_cjk_font(44, serif=pal["serif"], bold=True)
        draw.text((sx0 + 39, sy0 + 39), pal["seal_char"], font=f_seal, fill=(252, 248, 240, 255), anchor="mm")

        tx = sx0 + 106
        draw.text((tx, y0 + 58), headline, font=f_title, fill=pal["ink"] + (255,), anchor="lm")
        draw.text((tx, y0 + 116), sub, font=f_sub, fill=pal["muted"] + (255,), anchor="lm")

        return Image.alpha_composite(base, overlay).convert("RGB")

    hero_9x16 = hero_frame
    # 1. Atmospheric softly blurred full-bleed backdrop from hero palette
    bg = hero_9x16.resize((W, int(W * 16 / 9)), Image.Resampling.LANCZOS)
    top_off = (bg.height - H) // 2
    bg = bg.crop((0, top_off, W, top_off + H)).filter(ImageFilter.GaussianBlur(radius=38))
    # Atmospheric paper/obsidian wash so typography pops cleanly
    wash = Image.new("RGBA", (W, H), pal.get("wash_rgba", pal["pill_bg"][:3] + (158,)))
    canvas = Image.alpha_composite(bg.convert("RGBA"), wash)

    # 2. Right-side crisp rounded vertical hero frame card with soft 3D drop shadow
    card_h = 964
    card_w = int(round(card_h * 9 / 16))  # 542
    card_x = 1230
    card_y = (H - card_h) // 2

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    sdraw.rounded_rectangle(
        [card_x + 14, card_y + 22, card_x + card_w + 14, card_y + card_h + 22],
        radius=42,
        fill=(22, 34, 54, 72),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=24))
    canvas = Image.alpha_composite(canvas, shadow)

    # Rounded mask for hero card
    card_img = hero_9x16.resize((card_w, card_h), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (card_w, card_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, card_w - 1, card_h - 1], radius=38, fill=255)
    canvas.paste(card_img, (card_x, card_y), mask)

    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle(
        [card_x, card_y, card_x + card_w, card_y + card_h],
        radius=38,
        outline=pal.get("card_outline", (255, 253, 248, 225)),
        width=5,
    )

    # 3. Left-side bold editorial typography
    lx = 126
    title = str(song_meta.get("title") or "").strip()
    artist = str(song_meta.get("artist") or "").strip()
    is_wide = bool(WIDE_SCRIPT_RE.search(title))

    # Eyebrow badge
    eyebrow = "极度舒适 · 3D 物理弹珠可视化" if is_wide else "True-Physics · 3D Marble Visualizer"
    f_eye = fit_pil_font(draw, eyebrow, max_width=480, base_size=30, serif=False, bold=True, min_size=22)
    eye_bb = draw.textbbox((0, 0), eyebrow, font=f_eye)
    eye_w = max(462, (eye_bb[2] - eye_bb[0]) + 64)
    draw.rounded_rectangle([lx, 178, lx + eye_w, 238], radius=30, fill=pal["accent"] + (235,))
    draw.text((lx + eye_w // 2, 208), eyebrow, font=f_eye, fill=(252, 250, 245, 255), anchor="mm")

    # Giant Title (auto-fitted so long English/CJK titles never collide with right-hand hero card)
    disp_title = format_display_title(title)
    f_title = fit_pil_font(draw, disp_title, max_width=1020, base_size=124, serif=pal["serif"], bold=True, min_size=52)
    draw.text((lx - 14 if disp_title.startswith("《") else lx, 385), disp_title, font=f_title, fill=pal["ink"] + (255,), anchor="lm")

    # Artist & Theme Subtitle
    sub_text = f"{artist}  ·  {pal['tagline']}" if artist else pal["tagline"]
    f_sub = fit_pil_font(draw, sub_text, max_width=1020, base_size=44, serif=pal["serif"], bold=False, min_size=24)
    draw.text((lx, 522), sub_text, font=f_sub, fill=pal["muted"] + (255,), anchor="lm")

    # Minimal accent divider rule
    draw.rounded_rectangle([lx, 594, lx + 168, 604], radius=5, fill=pal["seal"] + (235,))

    # 3 crisp feature pills
    f_tag = load_cjk_font(28 if not is_wide else 30, serif=False, bold=True)
    tags = (
        ["真牛顿弹性物理", "物理音画同步", "60FPS · ASMR 拟音"]
        if is_wide
        else ["Newtonian Physics", "Audio-Synced", "60FPS · ASMR Foley"]
    )
    tx = lx
    ty = 668
    for tag in tags:
        bbox = draw.textbbox((0, 0), tag, font=f_tag)
        tw = bbox[2] - bbox[0]
        pw = tw + 52
        draw.rounded_rectangle(
            [tx, ty, tx + pw, ty + 64],
            radius=32,
            fill=pal.get("chip_bg", (255, 253, 248, 228)),
            outline=pal["pill_border"],
            width=3,
        )
        draw.text((tx + pw // 2, ty + 32), tag, font=f_tag, fill=pal["ink"] + (255,), anchor="mm")
        tx += pw + 20

    # Bottom footer callout
    footer_text = (
        "建议佩戴耳机开启 1080P60 观看  ·  Marble Music Studio"
        if is_wide
        else "Best with headphones @ 1080P60  ·  Marble Music Studio"
    )
    f_foot = fit_pil_font(draw, footer_text, max_width=1020, base_size=32, serif=False, bold=False, min_size=22)
    draw.text((lx, 845), footer_text, font=f_foot, fill=pal["muted"] + (230,), anchor="lm")

    return canvas.convert("RGB")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate multi-platform covers (XHS 3:4, Douyin 9:16, Bilibili 16:9)")
    parser.add_argument("--song", required=True, help="Song slug (under demos/<slug> or <vault>/songs/<slug>)")
    parser.add_argument("--song-dir", type=Path, default=None, help="Explicit song directory path (overrides default lookup)")
    parser.add_argument("--vault", type=Path, default=None, help="Optional Private Vault root directory")
    parser.add_argument("--mp4", type=Path, required=True, help="Rendered 1080x1920 MP4 source")
    parser.add_argument("--time", type=float, default=None, help="Optional explicit hero frame timestamp (sec)")
    parser.add_argument("--out-dir", type=Path, default=None, help="Output directory (default output/covers/<slug>)")
    parser.add_argument("--prefix", type=str, default=None, help="Filename prefix (default MP4 stem)")
    args = parser.parse_args()

    vault_root = resolve_vault_root(args.vault)
    song_dir = args.song_dir
    from_vault = False
    if song_dir is None:
        if vault_root and (vault_root / "songs" / args.song / "song.json").is_file():
            song_dir = vault_root / "songs" / args.song
            from_vault = True
        else:
            song_dir = ROOT_DIR / "demos" / args.song
    elif vault_root:
        try:
            song_dir.resolve().relative_to((vault_root / "songs").resolve())
            from_vault = True
        except ValueError:
            from_vault = False
    song_meta = json.loads((song_dir / "song.json").read_text(encoding="utf-8"))
    theme_path = song_dir / song_meta.get("themeFile", "theme.json")
    theme_override = json.loads(theme_path.read_text(encoding="utf-8")) if theme_path.is_file() else None
    default_out_root = (vault_root / "output") if (from_vault and vault_root) else (ROOT_DIR / "output")
    out_dir = args.out_dir or (default_out_root / "covers" / args.song)
    out_dir.mkdir(parents=True, exist_ok=True)
    prefix = args.prefix or args.mp4.stem
    ffmpeg = find_ffmpeg()
    pal = get_palette(song_meta, prefix, theme_override)

    with tempfile.TemporaryDirectory() as td:
        hero_t, hero_im = pick_hero_timestamp(ffmpeg, args.mp4, song_meta, args.time, Path(td))

    # 1. XHS 3:4 clean & editorial titled (editorial crop reserves clean top banner band y=36..218)
    xhs_clean, clean_stats = smart_crop_3x4(hero_im, reserve_top_px=0)
    xhs_titled_base, titled_stats = smart_crop_3x4(hero_im, reserve_top_px=218)
    xhs_titled = make_xhs_titled(xhs_titled_base, song_meta, pal)
    p_xhs_clean = out_dir / f"{prefix}_cover_xhs_3x4.jpg"
    p_xhs_titled = out_dir / f"{prefix}_cover_xhs_3x4_titled.jpg"
    xhs_clean.save(p_xhs_clean, quality=94, subsampling=0)
    xhs_titled.save(p_xhs_titled, quality=94, subsampling=0)

    # 2. Native full-frame clean cover (9:16 Douyin for portrait source; 16:9 clean still for landscape source)
    is_landscape = hero_im.width > hero_im.height
    if is_landscape:
        p_native = out_dir / f"{prefix}_cover_16x9_clean.jpg"
        hero_im.resize((1920, 1080), Image.Resampling.LANCZOS).save(p_native, quality=94, subsampling=0)
    else:
        p_native = out_dir / f"{prefix}_cover_douyin_9x16.jpg"
        hero_im.resize((1080, 1920), Image.Resampling.LANCZOS).save(p_native, quality=94, subsampling=0)

    # 3. Bilibili / YouTube 16:9 cinema editorial widescreen
    bili_16x9 = make_bili_16x9(hero_im, song_meta, pal)
    p_bili = out_dir / f"{prefix}_cover_bili_16x9.jpg"
    bili_16x9.save(p_bili, quality=94, subsampling=0)

    print(f"[Covers V6] Hero frame @ {hero_t:.2f}s ({hero_im.width}x{hero_im.height}) -> generated 4 covers in {out_dir}:", flush=True)
    print(f"  - XHS 3:4 Clean:    {p_xhs_clean.name} (1080x1440)", flush=True)
    print(
        f"  - XHS 3:4 Editorial:{p_xhs_titled.name} (1080x1440, crop_y={titled_stats['crop_y']}, "
        f"banner_ink={titled_stats['banner_ink']*100:.2f}%, edge={titled_stats['banner_edge']:.4f})",
        flush=True,
    )
    print(f"  - Native Clean:     {p_native.name} ({'1920x1080' if is_landscape else '1080x1920'})", flush=True)
    print(f"  - Bilibili 16:9:    {p_bili.name} (1920x1080)", flush=True)


if __name__ == "__main__":
    main()
