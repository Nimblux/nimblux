/**
 * Pure pixel-processing helpers for signature images:
 * - White / near-white paper background removal (turns background pixels transparent)
 * - Bounding-box ink crop trim
 * Works cleanly on RGBA pixel buffers in both browser Canvas ImageData and Node PNG tests.
 */

export function removeLightBackgroundRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  threshold = 225,
  softFeather = 28
): void {
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    if (a === 0) continue;

    // Luminance & color saturation check so colored blue/gold ink stays opaque while white/gray paper turns alpha 0
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = maxC - minC;

    if (lum >= threshold && chroma < 38) {
      rgba[i + 3] = 0;
    } else if (lum >= threshold - softFeather && chroma < 42) {
      const ratio = (threshold - lum) / Math.max(1, softFeather);
      rgba[i + 3] = Math.round(a * Math.max(0, Math.min(1, ratio)));
    }
  }
}

export function findNonTransparentBounds(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  padding = 6
): { x: number; y: number; width: number; height: number } {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height };
  }

  const cropX = Math.max(0, minX - padding);
  const cropY = Math.max(0, minY - padding);
  const cropMaxX = Math.min(width - 1, maxX + padding);
  const cropMaxY = Math.min(height - 1, maxY + padding);

  return {
    x: cropX,
    y: cropY,
    width: Math.max(1, cropMaxX - cropX + 1),
    height: Math.max(1, cropMaxY - cropY + 1),
  };
}
