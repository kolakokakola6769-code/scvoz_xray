import assert from "node:assert/strict";
import test from "node:test";
import {
  CUBE_RGB,
  CUP_RGB,
  SKIN_RGB,
  cubeSpec,
  isPale,
  isSkin,
  rgbToHsv,
} from "./color.ts";
import { FLAGS_ON, createTracker, estimateCameraShift, stepTracker, type Frame, type VisionFlags } from "./tracker.ts";

const W = 240;
const H = 135;

function frame(): Frame {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    data[i * 4] = 16;
    data[i * 4 + 1] = 24;
    data[i * 4 + 2] = 28;
    data[i * 4 + 3] = 255;
  }
  return { width: W, height: H, data };
}

function put(f: Frame, x: number, y: number, rgb: readonly [number, number, number]) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const p = (y * W + x) * 4;
  f.data[p] = rgb[0];
  f.data[p + 1] = rgb[1];
  f.data[p + 2] = rgb[2];
  f.data[p + 3] = 255;
}

function fillRect(f: Frame, x: number, y: number, w: number, h: number, rgb: readonly [number, number, number]) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(f, xx, yy, rgb);
}

function fillCircle(f: Frame, cx: number, cy: number, r: number, rgb: readonly [number, number, number]) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) put(f, x, y, rgb);
    }
  }
}

test("visual odometry estimates global camera pan from textured background", () => {
  const tr = createTracker();
  const textured = (offsetX: number): Frame => {
    const f = frame();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const sx = x - offsetX;
        const value = (Math.floor(sx / 7) * 73 + Math.floor(y / 9) * 131 + (Math.floor(sx / 5) % 2) * 57 + (Math.floor(y / 6) % 2) * 41) % 256;
        put(f, x, y, [value, value, value]);
      }
    }
    return f;
  };
  assert.deepEqual(estimateCameraShift(tr, textured(0)), { dx: 0, dy: 0 });
  const shift = estimateCameraShift(tr, textured(10));
  assert.ok(shift.dx >= 1 && shift.dx <= 3, `expected a positive pan estimate, dx=${shift.dx}`);
  assert.equal(shift.dy, 0);
});

test("palette classes stay separable", () => {
  assert.equal(isSkin(rgbToHsv(...SKIN_RGB)), true);
  assert.equal(isPale(rgbToHsv(...CUP_RGB.bone)), true);
  assert.equal(isSkin(rgbToHsv(...CUBE_RGB.red)), false);
  assert.equal(isPale(rgbToHsv(...CUBE_RGB.yellow)), false);
  assert.equal(isSkin(rgbToHsv(...CUP_RGB.bone)), false);
});

test("cube stays locked under a moving cup", () => {
  const tr = createTracker();
  const spec = [cubeSpec("red")];
  const dt = 1 / 30;
  let seen = false;
  for (let i = 0; i < 8; i++) {
    const f = frame();
    fillRect(f, 36, 40, 28, 28, CUBE_RGB.red);
    const res = stepTracker(tr, f, spec, FLAGS_ON, dt);
    if (res.tracks[0].state === "visible") seen = true;
  }
  assert.equal(seen, true);

  let xray = false;
  for (let i = 0; i < 4; i++) {
    const f = frame();
    fillCircle(f, 50, 54, 26, CUP_RGB.bone);
    const res = stepTracker(tr, f, spec, FLAGS_ON, dt);
    if (res.tracks[0].state === "xray") xray = true;
  }
  assert.equal(xray, true);
  assert.equal(stepTracker(tr, frame(), spec, FLAGS_ON, dt).tracks[0].occluder === "hand", false);

  let lastX = 0;
  for (let i = 0; i < 14; i++) {
    const cx = 50 + i * 7;
    const f = frame();
    fillCircle(f, cx, 54, 26, CUP_RGB.bone);
    const res = stepTracker(tr, f, spec, FLAGS_ON, dt);
    const track = res.tracks[0];
    assert.equal(track.state, "xray");
    assert.equal(track.occluder === "hand", false);
    lastX = track.x;
  }
  assert.ok(lastX > 0.35, `expected the ghost to travel, x=${lastX}`);
});

test("a hand carries the hidden cube", () => {
  const tr = createTracker();
  const spec = [cubeSpec("yellow")];
  const dt = 1 / 30;
  for (let i = 0; i < 6; i++) {
    const f = frame();
    fillRect(f, 100, 40, 26, 26, CUBE_RGB.yellow);
    stepTracker(tr, f, spec, FLAGS_ON, dt);
  }
  let label = "";
  for (let i = 0; i < 10; i++) {
    const cx = 112 + i * 6;
    const f = frame();
    fillCircle(f, cx, 52, 24, SKIN_RGB);
    const res = stepTracker(tr, f, spec, FLAGS_ON, dt);
    label = res.tracks[0].occluderLabel;
    assert.equal(res.tracks[0].state, "xray");
  }
  assert.equal(label, "рука");
});

test("without x-ray the hidden cube is lost, not followed", () => {
  const tr = createTracker();
  const spec = [cubeSpec("red")];
  const flags: VisionFlags = { ...FLAGS_ON, xray: false };
  const dt = 1 / 30;
  for (let i = 0; i < 6; i++) {
    const f = frame();
    fillRect(f, 36, 40, 28, 28, CUBE_RGB.red);
    stepTracker(tr, f, spec, flags, dt);
  }
  let state = "";
  for (let i = 0; i < 20; i++) {
    const f = frame();
    fillCircle(f, 50 + i * 4, 54, 26, CUP_RGB.bone);
    state = stepTracker(tr, f, spec, flags, dt).tracks[0].state;
  }
  assert.equal(state, "lost");
});
