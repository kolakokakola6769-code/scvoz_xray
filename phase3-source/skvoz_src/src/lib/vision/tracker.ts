import {
  hueDist,
  isBackground,
  isPale,
  isSkin,
  matchesTarget,
  rgbToHsv,
  type TargetSpec,
} from "./color.ts";

export type VisionFlags = {
  reid: boolean;
  partial: boolean;
  inherit: boolean;
  split: boolean;
  xray: boolean;
};

export const FLAGS_ON: VisionFlags = {
  reid: true,
  partial: true,
  inherit: true,
  split: true,
  xray: true,
};

export type TrackState = "seek" | "visible" | "partial" | "xray" | "lost";
export type OccKind = "none" | "hand" | "cup" | "cover";

export type TrackSnapshot = {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  state: TrackState;
  occluder: OccKind;
  occluderLabel: string;
  confidence: number;
  relation: string;
  chain: string[];
  trail: { x: number; y: number }[];
  split: { x: number; y: number; p: number; label: string } | null;
  primaryP: number;
  speed: number;
  occ: { x: number; y: number; w: number; h: number } | null;
};

export type StepResult = {
  tracks: TrackSnapshot[];
  events: string[];
};

export type Frame = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

type Sig = { k: "skin" } | { k: "pale" } | { k: "hue"; bin: number };

type Blob = {
  x: number;
  y: number;
  w: number;
  h: number;
  cells: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

type Live = {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  state: TrackState;
  seen: boolean;
  miss: number;
  areaEma: number;
  sig: Sig | null;
  sigKey: string;
  occKind: OccKind;
  occLabel: string;
  chain: string[];
  trail: { x: number; y: number }[];
  trailAcc: number;
  confidence: number;
  offsetX: number;
  offsetY: number;
  split: TrackSnapshot["split"];
  primaryP: number;
  occ: TrackSnapshot["occ"];
};

const COLS = 48;
const ROWS = 27;
const BINS = 12;
const MAX_T = 4;

type Scratch = {
  n: Int16Array;
  skin: Int16Array;
  pale: Int16Array;
  tgt: Int16Array;
  bins: Int16Array;
  mark: Uint8Array;
  seen: Uint8Array;
};

function makeScratch(): Scratch {
  const cells = COLS * ROWS;
  return {
    n: new Int16Array(cells),
    skin: new Int16Array(cells),
    pale: new Int16Array(cells),
    tgt: new Int16Array(cells * MAX_T),
    bins: new Int16Array(cells * BINS),
    mark: new Uint8Array(cells),
    seen: new Uint8Array(cells),
  };
}

export type Tracker = {
  lives: Map<string, Live>;
  scratch: Scratch;
  mask: Uint8Array;
  cols: number;
  rows: number;
  previousGray: Uint8Array;
  hasPreviousFrame: boolean;
};

export function createTracker(): Tracker {
  return {
    lives: new Map(),
    scratch: makeScratch(),
    mask: new Uint8Array(COLS * ROWS),
    cols: COLS,
    rows: ROWS,
    previousGray: new Uint8Array(COLS * ROWS),
    hasPreviousFrame: false,
  };
}

export function resetTracker(tr: Tracker) {
  tr.lives.clear();
  tr.mask.fill(0);
  tr.previousGray.fill(0);
  tr.hasPreviousFrame = false;
}

function sigKey(sig: Sig): string {
  return sig.k === "hue" ? `hue:${sig.bin}` : sig.k;
}

function blankLive(spec: TargetSpec): Live {
  return {
    id: spec.id,
    label: spec.label,
    x: 0.5,
    y: 0.5,
    vx: 0,
    vy: 0,
    w: 0.06,
    h: 0.08,
    state: "seek",
    seen: false,
    miss: 0,
    areaEma: 0,
    sig: null,
    sigKey: "",
    occKind: "none",
    occLabel: "",
    chain: [],
    trail: [],
    trailAcc: 0,
    confidence: 0,
    offsetX: 0,
    offsetY: 0,
    split: null,
    primaryP: 1,
    occ: null,
  };
}

function scan(frame: Frame, targets: TargetSpec[], s: Scratch) {
  s.n.fill(0);
  s.skin.fill(0);
  s.pale.fill(0);
  s.tgt.fill(0);
  s.bins.fill(0);
  const w = frame.width;
  const h = frame.height;
  const data = frame.data;
  const tCount = Math.min(MAX_T, targets.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const cy = Math.min(ROWS - 1, (y * ROWS) / h) | 0;
    for (let x = 0; x < w; x++) {
      const p = (row + x) * 4;
      const hsv = rgbToHsv(data[p], data[p + 1], data[p + 2]);
      if (isBackground(hsv)) continue;
      const cx = Math.min(COLS - 1, (x * COLS) / w) | 0;
      const ci = cy * COLS + cx;
      s.n[ci]++;
      let hit = false;
      for (let t = 0; t < tCount; t++) {
        if (matchesTarget(hsv, targets[t])) {
          s.tgt[t * COLS * ROWS + ci]++;
          hit = true;
          break;
        }
      }
      if (hit) continue;
      if (isSkin(hsv)) s.skin[ci]++;
      else if (isPale(hsv)) s.pale[ci]++;
      else if (hsv.s > 0.28 && hsv.v > 0.25) {
        const bin = Math.min(BINS - 1, (hsv.h / (360 / BINS)) | 0);
        s.bins[ci * BINS + bin]++;
      }
    }
  }
}

function blobsFromMark(s: Scratch, minCells: number): Blob[] {
  const seen = s.seen;
  seen.fill(0);
  const out: Blob[] = [];
  const qx = new Int16Array(COLS * ROWS);
  const qy = new Int16Array(COLS * ROWS);
  for (let start = 0; start < COLS * ROWS; start++) {
    if (!s.mark[start] || seen[start]) continue;
    let qs = 0;
    let qe = 0;
    qx[qe] = start % COLS;
    qy[qe] = (start / COLS) | 0;
    qe++;
    seen[start] = 1;
    let cells = 0;
    let sumX = 0;
    let sumY = 0;
    let minX = COLS;
    let minY = ROWS;
    let maxX = 0;
    let maxY = 0;
    while (qs < qe) {
      const x = qx[qs];
      const y = qy[qs];
      qs++;
      cells++;
      sumX += x + 0.5;
      sumY += y + 0.5;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      const nbs: [number, number][] = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ];
      for (const [nx, ny] of nbs) {
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const ni = ny * COLS + nx;
        if (!s.mark[ni] || seen[ni]) continue;
        seen[ni] = 1;
        qx[qe] = nx;
        qy[qe] = ny;
        qe++;
      }
    }
    if (cells >= minCells) {
      out.push({
        x: sumX / cells / COLS,
        y: sumY / cells / ROWS,
        w: (maxX - minX + 1) / COLS,
        h: (maxY - minY + 1) / ROWS,
        cells,
        minX,
        minY,
        maxX,
        maxY,
      });
    }
  }
  return out;
}

function targetBlobs(s: Scratch, t: number): Blob[] {
  const mark = s.mark;
  const base = t * COLS * ROWS;
  for (let i = 0; i < COLS * ROWS; i++) {
    const hits = s.tgt[base + i];
    mark[i] = hits >= 3 && s.n[i] > 0 && hits > s.n[i] * 0.22 ? 1 : 0;
  }
  return blobsFromMark(s, 2);
}

function markSig(s: Scratch, sig: Sig) {
  const mark = s.mark;
  for (let i = 0; i < COLS * ROWS; i++) {
    const n = s.n[i];
    if (n < 6) {
      mark[i] = 0;
      continue;
    }
    if (sig.k === "skin") mark[i] = s.skin[i] > n * 0.32 ? 1 : 0;
    else if (sig.k === "pale") mark[i] = s.pale[i] > n * 0.32 ? 1 : 0;
    else {
      const base = i * BINS;
      const b = sig.bin;
      const sum = s.bins[base + b] + s.bins[base + ((b + 1) % BINS)] + s.bins[base + ((b + 11) % BINS)];
      mark[i] = sum > n * 0.32 ? 1 : 0;
    }
  }
}

function sigBlobs(s: Scratch, sig: Sig): Blob[] {
  markSig(s, sig);
  return blobsFromMark(s, 3);
}

function pickBlob(blobs: Blob[], x: number, y: number, maxDist: number | null): Blob | null {
  if (!blobs.length) return null;
  if (maxDist == null) {
    let best = blobs[0];
    for (const b of blobs) if (b.cells > best.cells) best = b;
    return best;
  }
  let best: Blob | null = null;
  let bestD = maxDist;
  for (const b of blobs) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d <= bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function dominantSig(s: Scratch, x: number, y: number): Sig | null {
  let skin = 0;
  let pale = 0;
  const bins = new Array<number>(BINS).fill(0);
  let counted = 0;
  const cx = x * COLS;
  const cy = y * ROWS;
  const rx = 0.14 * COLS;
  const ry = 0.18 * ROWS;
  for (let j = 0; j < ROWS; j++) {
    if (Math.abs(j - cy) > ry) continue;
    for (let i = 0; i < COLS; i++) {
      if (Math.abs(i - cx) > rx) continue;
      const ci = j * COLS + i;
      const n = s.n[ci];
      if (n < 6) continue;
      let tgtHits = 0;
      for (let t = 0; t < MAX_T; t++) tgtHits += s.tgt[t * COLS * ROWS + ci];
      if (tgtHits > n * 0.28) continue;
      skin += s.skin[ci];
      pale += s.pale[ci];
      const base = ci * BINS;
      for (let b = 0; b < BINS; b++) bins[b] += s.bins[base + b];
      counted += n;
    }
  }
  if (counted < 24) return null;
  let bestBin = 0;
  for (let b = 1; b < BINS; b++) if (bins[b] > bins[bestBin]) bestBin = b;
  const top = Math.max(skin, pale, bins[bestBin]);
  if (top < counted * 0.16) return null;
  if (skin >= pale && skin >= bins[bestBin]) return { k: "skin" };
  if (pale >= bins[bestBin]) return { k: "pale" };
  return { k: "hue", bin: bestBin };
}

function describe(sig: Sig, blob: Blob): { kind: OccKind; label: string } {
  if (sig.k === "skin") return { kind: "hand", label: "рука" };
  const bw = blob.maxX - blob.minX + 1;
  const bh = blob.maxY - blob.minY + 1;
  const compact = blob.cells / Math.max(1, bw * bh);
  const aspect = blob.w / Math.max(0.001, blob.h);
  if (compact > 0.28 && aspect < 2.8 && aspect > 0.28) return { kind: "cup", label: "стакан" };
  return { kind: "cover", label: "крышка" };
}

function contains(blob: Blob, x: number, y: number, pad: number): boolean {
  const nx = x * COLS;
  const ny = y * ROWS;
  return nx >= blob.minX - pad && nx <= blob.maxX + 1 + pad && ny >= blob.minY - pad && ny <= blob.maxY + 1 + pad;
}

function glide(live: Live, mx: number, my: number, dt: number, gain: number) {
  const nx = live.x + (mx - live.x) * gain;
  const ny = live.y + (my - live.y) * gain;
  const safe = Math.max(dt, 1 / 120);
  live.vx = (nx - live.x) / safe;
  live.vy = (ny - live.y) / safe;
  live.x = Math.min(0.98, Math.max(0.02, nx));
  live.y = Math.min(0.98, Math.max(0.02, ny));
}

function pushTrail(live: Live, dt: number) {
  live.trailAcc += dt;
  if (live.trailAcc < 0.045) return;
  live.trailAcc = 0;
  const last = live.trail[live.trail.length - 1];
  if (last && Math.hypot(last.x - live.x, last.y - live.y) < 0.003) return;
  live.trail.push({ x: live.x, y: live.y });
  if (live.trail.length > 64) live.trail.shift();
}

function relation(live: Live): string {
  if (live.state === "visible") return `${live.label} на столе`;
  if (live.state === "partial") return `${live.label} частично закрыт`;
  if (live.state === "xray" && live.occKind === "hand") return `${live.label} под рукой`;
  if (live.state === "xray" && live.occKind === "cup") return `${live.label} под стаканом`;
  if (live.state === "xray") return `${live.label} под крышкой`;
  if (live.state === "lost") return `${live.label} потерян`;
  return `ищу ${live.label.toLowerCase()}`;
}

function adoptOcc(live: Live, sig: Sig, blob: Blob, events: string[]) {
  const key = sigKey(sig);
  const info = describe(sig, blob);
  const changed = live.sigKey !== "" && live.sigKey !== key;
  const from = live.occLabel;
  live.sig = sig;
  live.sigKey = key;
  live.occKind = info.kind;
  live.occLabel = info.label;
  if (!from) live.chain = [info.label];
  else if (changed && from !== info.label) {
    live.chain = [...live.chain, info.label].slice(-5);
    events.push(`Передача · ${from} → ${info.label}`);
  }
  live.offsetX = Math.max(-0.09, Math.min(0.09, live.x - blob.x));
  live.offsetY = Math.max(-0.09, Math.min(0.09, live.y - blob.y));
}

function findAlt(s: Scratch, sig: Sig, x: number, y: number): TrackSnapshot["split"] {
  const other = dominantSig(s, x, y);
  if (!other || sigKey(other) === sigKey(sig)) return null;
  const blobs = sigBlobs(s, other);
  const blob = pickBlob(blobs, x, y, 0.16);
  if (!blob || !contains(blob, x, y, 2)) return null;
  const info = describe(other, blob);
  return { x: blob.x, y: blob.y, p: 0.26, label: info.label };
}

function followLocked(s: Scratch, live: Live): Blob | null {
  if (!live.sig) return null;
  const blobs = sigBlobs(s, live.sig);
  const anchorX = live.x - live.offsetX;
  const anchorY = live.y - live.offsetY;
  const blob = pickBlob(blobs, anchorX, anchorY, 0.22);
  if (!blob) return null;
  return blob;
}

function stepLive(
  live: Live,
  s: Scratch,
  tIndex: number,
  flags: VisionFlags,
  dt: number,
  events: string[],
) {
  const prev = live.state;
  const prevLabel = live.occLabel;
  const blobs = targetBlobs(s, tIndex);
  const maxDist = !live.seen ? null : flags.reid || live.state === "visible" || live.state === "partial" ? 0.55 : 0.3;
  const blob = pickBlob(blobs, live.x, live.y, maxDist);
  if (blob) {
    const ratio = live.areaEma > 4 ? blob.cells / live.areaEma : 1;
    const asPartial = flags.partial && live.seen && ratio < 0.58 && ratio >= 0.2;
    if (!asPartial && (ratio >= 0.2 || !live.seen || live.areaEma <= 4)) {
      const fromLost = prev === "lost" || (prev === "seek" && live.seen);
      const jumped = Math.hypot(blob.x - live.x, blob.y - live.y) > 0.22;
      glide(live, blob.x, blob.y, dt, 0.68);
      live.w = blob.w;
      live.h = blob.h;
      live.state = "visible";
      live.miss = 0;
      live.sig = null;
      live.sigKey = "";
      live.offsetX = 0;
      live.offsetY = 0;
      live.occKind = "none";
      live.occLabel = "";
      live.occ = null;
      live.split = null;
      live.primaryP = 1;
      if (ratio > 0.45 || live.areaEma <= 4) live.areaEma = live.areaEma * 0.82 + blob.cells * 0.18;
      live.confidence = Math.max(0.62, Math.min(0.98, 0.72 + 0.2 * Math.min(1, ratio)));
      const was = live.seen;
      live.seen = true;
      if (!was) events.push(`${live.label} найден`);
      else if (fromLost && flags.reid && jumped) events.push(`${live.label}: реидентификация`);
      else if (fromLost) events.push(`${live.label} снова виден`);
      pushTrail(live, dt);
      return;
    }
    if (asPartial) {
      glide(live, blob.x, blob.y, dt, 0.5);
      live.w = blob.w;
      live.h = blob.h;
      live.state = "partial";
      live.miss = 0;
      live.confidence = 0.48 + 0.3 * ratio;
      live.occ = null;
      live.split = null;
      if (prev !== "partial") events.push(`${live.label} частично закрыт`);
      pushTrail(live, dt);
      return;
    }
  }

  if (!live.seen || !flags.xray) {
    live.miss += dt;
    if (!live.seen) {
      live.state = "seek";
      live.confidence = 0;
      return;
    }
    if (live.miss > 0.45) {
      if (prev !== "lost") events.push(`${live.label} потерян`);
      live.state = "lost";
      live.occKind = "none";
      live.occ = null;
      live.sig = null;
      live.sigKey = "";
    }
    live.confidence = Math.max(0, live.confidence - dt * 1.1);
    return;
  }

  let occ = followLocked(s, live);
  if (!occ) {
    const sig = dominantSig(s, live.x, live.y);
    if (sig) {
      const found = pickBlob(sigBlobs(s, sig), live.x, live.y, 0.2);
      if (found && contains(found, live.x, live.y, 3)) {
        adoptOcc(live, sig, found, events);
        occ = found;
      }
    }
  }

  if (occ && live.sig) {
    if (live.occKind !== "hand") {
      live.offsetX *= 0.88;
      live.offsetY *= 0.88;
    }
    const info = describe(live.sig, occ);
    if (live.occLabel === "" || live.sigKey === sigKey(live.sig)) {
      if (live.occLabel === "") live.chain = [info.label];
      live.occKind = info.kind;
      live.occLabel = info.label;
    }
    const mx = flags.inherit ? occ.x + live.offsetX : live.x;
    const my = flags.inherit ? occ.y + live.offsetY : live.y;
    if (flags.inherit) glide(live, mx, my, dt, 0.62);
    live.state = "xray";
    live.miss = 0;
    live.occ = { x: occ.x, y: occ.y, w: occ.w, h: occ.h };
    live.confidence = Math.max(0.5, Math.min(0.9, 0.58 + occ.cells / 90));
    if (flags.split) {
      live.split = findAlt(s, live.sig, live.x, live.y);
      live.primaryP = live.split ? 0.74 : 1;
    } else {
      live.split = null;
      live.primaryP = 1;
    }
    if (prev !== "xray") events.push(`${live.label} скрыт · ${live.occLabel}`);
    else if (prevLabel && live.occLabel !== prevLabel) {
      /* adoptOcc already logged a transfer when the signature flipped */
    }
    pushTrail(live, dt);
    return;
  }

  live.miss += dt;
  if (flags.inherit && live.miss < 0.4) {
    live.x = Math.min(0.98, Math.max(0.02, live.x + live.vx * dt));
    live.y = Math.min(0.98, Math.max(0.02, live.y + live.vy * dt));
    live.vx *= 0.9;
    live.vy *= 0.9;
    live.state = "xray";
    live.confidence = Math.max(0.25, live.confidence - dt * 0.6);
    pushTrail(live, dt);
    return;
  }
  if (prev !== "lost") events.push(`${live.label} потерян`);
  live.state = "lost";
  live.sig = null;
  live.sigKey = "";
  live.occ = null;
  live.occKind = "none";
  live.confidence = Math.max(0, live.confidence - dt);
}

function paintMask(s: Scratch, targets: number, mask: Uint8Array) {
  mask.fill(0);
  for (let t = 0; t < targets; t++) {
    const base = t * COLS * ROWS;
    for (let i = 0; i < COLS * ROWS; i++) {
      const hits = s.tgt[base + i];
      if (hits >= 3 && s.n[i] > 0 && hits > s.n[i] * 0.22) mask[i] = t + 1;
    }
  }
}

function snapshot(live: Live): TrackSnapshot {
  const speed = Math.hypot(live.vx, live.vy);
  return {
    id: live.id,
    label: live.label,
    x: live.x,
    y: live.y,
    vx: live.vx,
    vy: live.vy,
    w: live.w,
    h: live.h,
    state: live.state,
    occluder: live.occKind,
    occluderLabel: live.occLabel,
    confidence: live.confidence,
    relation: relation(live),
    chain: live.chain.slice(),
    trail: live.trail.slice(),
    split: live.split ? { ...live.split } : null,
    primaryP: live.primaryP,
    speed,
    occ: live.occ ? { ...live.occ } : null,
  };
}

/**
 * Robust image-plane visual odometry approximation.
 * Tracks textured corners between consecutive luminance grids using patch matching,
 * then estimates dominant camera translation with a median consensus. Object-local
 * motion is rejected as an outlier when most scene features belong to the background.
 * This is 2D translational VO; it does not recover metric 3D camera pose.
 */
export function estimateCameraShift(tr: Tracker, frame: Frame): { dx: number; dy: number } {
  const current = new Uint8Array(COLS * ROWS);
  const { width, height, data } = frame;
  for (let gy = 0; gy < ROWS; gy++) {
    const py = Math.min(height - 1, Math.floor((gy + 0.5) * height / ROWS));
    for (let gx = 0; gx < COLS; gx++) {
      const px = Math.min(width - 1, Math.floor((gx + 0.5) * width / COLS));
      const i = (py * width + px) * 4;
      current[gy * COLS + gx] = Math.round((data[i] * 3 + data[i + 1] * 6 + data[i + 2]) / 10);
    }
  }
  if (!tr.hasPreviousFrame) {
    tr.previousGray.set(current);
    tr.hasPreviousFrame = true;
    return { dx: 0, dy: 0 };
  }

  const prev = tr.previousGray;
  const candidates: { x: number; y: number; strength: number }[] = [];
  // Shi–Tomasi-like corner score on the current frame; corners are more reliable
  // than uniform areas or single-direction edges for matching.
  for (let y = 2; y < ROWS - 2; y += 1) {
    for (let x = 2; x < COLS - 2; x += 1) {
      let xx = 0, yy = 0, xy = 0;
      for (let py = -1; py <= 1; py++) {
        for (let px = -1; px <= 1; px++) {
          const idx = (y + py) * COLS + x + px;
          const gx = current[idx + 1] - current[idx - 1];
          const gy = current[idx + COLS] - current[idx - COLS];
          xx += gx * gx; yy += gy * gy; xy += gx * gy;
        }
      }
      const det = xx * yy - xy * xy;
      const trace = xx + yy;
      const score = trace > 0 ? (trace - Math.sqrt(Math.max(0, trace * trace - 4 * det))) / 2 : 0;
      if (score > 1800) candidates.push({ x, y, strength: score });
    }
  }
  candidates.sort((a, b) => b.strength - a.strength);

  const flows: { dx: number; dy: number; error: number }[] = [];
  const patchRadius = 1;
  const searchRadius = 4;
  const maxFeatures = 28;
  // Spatially thin the strongest corners so one textured region cannot dominate.
  const occupied = new Uint8Array(COLS * ROWS);
  for (const point of candidates) {
    if (flows.length >= maxFeatures) break;
    let crowded = false;
    for (let oy = -2; oy <= 2 && !crowded; oy++) {
      for (let ox = -2; ox <= 2; ox++) {
        const nx = point.x + ox, ny = point.y + oy;
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && occupied[ny * COLS + nx]) { crowded = true; break; }
      }
    }
    if (crowded) continue;
    occupied[point.y * COLS + point.x] = 1;

    let bestDx = 0, bestDy = 0;
    let best = Number.POSITIVE_INFINITY, second = Number.POSITIVE_INFINITY;
    for (let dy = -searchRadius; dy <= searchRadius; dy++) {
      for (let dx = -searchRadius; dx <= searchRadius; dx++) {
        const oldX = point.x - dx, oldY = point.y - dy;
        if (oldX < patchRadius || oldY < patchRadius || oldX >= COLS - patchRadius || oldY >= ROWS - patchRadius) continue;
        let error = 0, count = 0;
        for (let py = -patchRadius; py <= patchRadius; py++) {
          for (let px = -patchRadius; px <= patchRadius; px++) {
            const ci = (point.y + py) * COLS + point.x + px;
            const pi = (oldY + py) * COLS + oldX + px;
            error += Math.abs(current[ci] - prev[pi]);
            count++;
          }
        }
        error /= count;
        if (error < best) { second = best; best = error; bestDx = dx; bestDy = dy; }
        else if (error < second) second = error;
      }
    }
    // Reject low-quality matches and ambiguous repeated-texture matches.
    if (best <= 24 && (second === Number.POSITIVE_INFINITY || best < second * 0.92)) {
      flows.push({ dx: bestDx, dy: bestDy, error: best });
    }
  }

  tr.previousGray.set(current);
  if (flows.length < 5) return { dx: 0, dy: 0 };
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  };
  const medX = median(flows.map((flow) => flow.dx));
  const medY = median(flows.map((flow) => flow.dy));
  const devX = median(flows.map((flow) => Math.abs(flow.dx - medX)));
  const devY = median(flows.map((flow) => Math.abs(flow.dy - medY)));
  const inliers = flows.filter((flow) => Math.abs(flow.dx - medX) <= Math.max(1.5, 2.5 * devX) && Math.abs(flow.dy - medY) <= Math.max(1.5, 2.5 * devY));
  if (inliers.length < 5) return { dx: 0, dy: 0 };
  const dx = median(inliers.map((flow) => flow.dx));
  const dy = median(inliers.map((flow) => flow.dy));
  // Avoid abrupt camera-motion spikes caused by a scene cut/exposure shift.
  if (Math.abs(dx) > searchRadius || Math.abs(dy) > searchRadius) return { dx: 0, dy: 0 };
  return { dx, dy };
}

export function stepTracker(
  tr: Tracker,
  frame: Frame,
  targets: TargetSpec[],
  flags: VisionFlags,
  dt: number,
): StepResult {
  const list = targets.slice(0, MAX_T);
  const keep = new Set(list.map((t) => t.id));
  for (const id of tr.lives.keys()) if (!keep.has(id)) tr.lives.delete(id);
  const cameraShift = estimateCameraShift(tr, frame);
  // Move predictions with dominant scene motion before matching target-color blobs.
  for (const live of tr.lives.values()) {
    if (!live.seen || live.state === "seek") continue;
    live.x = Math.min(0.98, Math.max(0.02, live.x + cameraShift.dx / COLS));
    live.y = Math.min(0.98, Math.max(0.02, live.y + cameraShift.dy / ROWS));
  }
  scan(frame, list, tr.scratch);
  const events: string[] = [];
  const safeDt = Math.max(0.001, Math.min(0.05, dt));
  list.forEach((spec, index) => {
    let live = tr.lives.get(spec.id);
    if (!live) {
      live = blankLive(spec);
      tr.lives.set(spec.id, live);
    }
    live.label = spec.label;
    stepLive(live, tr.scratch, index, flags, safeDt, events);
  });
  paintMask(tr.scratch, list.length, tr.mask);
  const tracks = list.map((spec) => snapshot(tr.lives.get(spec.id)!));
  return { tracks, events };
}

export function sampleHsv(frame: Frame, nx: number, ny: number): { h: number; s: number; v: number } | null {
  const x0 = Math.round(nx * frame.width);
  const y0 = Math.round(ny * frame.height);
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let n = 0;
  for (let y = y0 - 2; y <= y0 + 2; y++) {
    if (y < 0 || y >= frame.height) continue;
    for (let x = x0 - 2; x <= x0 + 2; x++) {
      if (x < 0 || x >= frame.width) continue;
      const p = (y * frame.width + x) * 4;
      sr += frame.data[p];
      sg += frame.data[p + 1];
      sb += frame.data[p + 2];
      n++;
    }
  }
  if (!n) return null;
  return rgbToHsv(sr / n, sg / n, sb / n);
}

export { hueDist };
