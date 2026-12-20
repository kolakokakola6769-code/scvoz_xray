export type HSV = { h: number; s: number; v: number };

export type TargetSpec = {
  id: string;
  label: string;
  h: number;
  hueTol: number;
  sMin: number;
  sMax: number;
  vMin: number;
  vMax: number;
};

export type CubeKey = "red" | "yellow" | "green" | "blue";

export const CUBE_RGB: Record<CubeKey, [number, number, number]> = {
  red: [226, 48, 52],
  yellow: [240, 196, 48],
  green: [40, 190, 96],
  blue: [52, 120, 255],
};

export const CUBE_LABEL: Record<CubeKey, string> = {
  red: "Красный кубик",
  yellow: "Жёлтый кубик",
  green: "Зелёный кубик",
  blue: "Синий кубик",
};

export const CUP_RGB = {
  bone: [232, 226, 214],
  purple: [124, 86, 176],
  teal: [32, 150, 136],
} as const;

export const SKIN_RGB: [number, number, number] = [232, 164, 132];

export const ANALYZE_W = 240;
export const ANALYZE_H = 135;

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hueDist(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function isSkin(hsv: HSV): boolean {
  return (hsv.h < 48 || hsv.h > 350) && hsv.s >= 0.2 && hsv.s <= 0.68 && hsv.v >= 0.42;
}

export function isPale(hsv: HSV): boolean {
  return hsv.s < 0.16 && hsv.v > 0.72;
}

export function isBackground(hsv: HSV): boolean {
  return hsv.v < 0.2;
}

export function matchesTarget(hsv: HSV, spec: TargetSpec): boolean {
  return (
    hueDist(hsv.h, spec.h) <= spec.hueTol &&
    hsv.s >= spec.sMin &&
    hsv.s <= spec.sMax &&
    hsv.v >= spec.vMin &&
    hsv.v <= spec.vMax
  );
}

export function cubeSpec(key: CubeKey): TargetSpec {
  const hsv = rgbToHsv(...CUBE_RGB[key]);
  return {
    id: key,
    label: CUBE_LABEL[key],
    h: hsv.h,
    hueTol: 14,
    sMin: 0.48,
    sMax: 1,
    vMin: 0.38,
    vMax: 1,
  };
}

export function specFromSample(id: string, label: string, hsv: HSV): TargetSpec {
  // Neutral gray / low-saturation objects have unstable hue values; match them by
  // a bounded saturation and brightness band instead of rejecting them at s >= 0.3.
  const neutral = hsv.s < 0.24;
  return {
    id,
    label,
    h: hsv.h,
    hueTol: neutral ? 180 : 16,
    sMin: neutral ? 0 : Math.max(0.3, hsv.s * 0.62),
    sMax: neutral ? 0.32 : 1,
    vMin: Math.max(0.12, hsv.v * (neutral ? 0.42 : 0.5)),
    vMax: 1,
  };
}
