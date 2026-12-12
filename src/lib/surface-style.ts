import { SOLID_COLOR_WALLPAPERS } from "@/features/wallpapers";

export const DEFAULT_GLASS_BG_HEX = "#ffffff";
export const DEFAULT_GLASS_BG_OPACITY = 8;

/** Strengthens a solid-wallpaper hex so UI surfaces stand out clearly over matching wallpapers. */
function strengthenHexForSurface(hex: string, theme: "light" | "dark"): string {
  const clean = hex.replace("#", "");
  const r = (parseInt(clean.slice(0, 2), 16) || 0) / 255;
  const g = (parseInt(clean.slice(2, 4), 16) || 0) / 255;
  const b = (parseInt(clean.slice(4, 6), 16) || 0) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  // Subtly boost saturation and adjust lightness so surfaces stand out gently
  s = Math.min(1, s + (s > 0.15 ? 0.07 : 0.02));
  l = theme === "light" ? Math.max(0.12, l - 0.03) : Math.min(0.88, l + 0.02);

  const hue2rgb = (p: number, q: number, t: number) => {
    const nt = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (nt < 1 / 6) return p + (q - p) * 6 * nt;
    if (nt < 1 / 2) return q;
    if (nt < 2 / 3) return p + (q - p) * (2 / 3 - nt) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(hue2rgb(p, q, h + 1 / 3))}${toHex(hue2rgb(p, q, h))}${toHex(hue2rgb(p, q, h - 1 / 3))}`;
}

/** Resolves a stored background color setting (solid wallpaper id or hex) for the active theme. */
export function resolveSurfaceBgHex(
  value: string | undefined,
  theme: "light" | "dark"
): string | undefined {
  if (!value) return undefined;
  if (value.startsWith("#")) return value;

  const wp = SOLID_COLOR_WALLPAPERS.find((item) => item.id === value);
  const rawHex = wp?.variants[theme] ?? wp?.variants.light ?? wp?.variants.dark;
  return rawHex ? strengthenHexForSurface(rawHex, theme) : undefined;
}

/** Converts a hex color and 0–100 opacity percentage into an `rgba(...)` CSS value. */
export function hexToRgba(hex: string, alphaPercent: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const alpha = Math.max(0, Math.min(1, alphaPercent / 100));
  return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(2))})`;
}
