import { CUBE_RGB, CUP_RGB, SKIN_RGB, type CubeKey } from "./color.ts";

export type CupId = keyof typeof CUP_RGB;

export type SimCube = {
  id: Extract<CubeKey, "red" | "yellow">;
  x: number;
  y: number;
  size: number;
  carrier: { kind: "cup"; id: CupId } | { kind: "hand" } | null;
};

export type SimCup = {
  id: CupId;
  name: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  lift: number;
  target: number;
};

export type Drag =
  | { kind: "cup"; id: CupId; dx: number; dy: number }
  | { kind: "hand"; dx: number; dy: number }
  | { kind: "cube"; id: SimCube["id"]; dx: number; dy: number };

type Phase = { from: { x: number; y: number }[]; to: { x: number; y: number }[]; dur: number };

export type Sim = {
  t: number;
  auto: boolean;
  user: boolean;
  handDown: boolean;
  hand: { x: number; y: number };
  cubes: SimCube[];
  cups: SimCup[];
  drag: Drag | null;
  shuffle: { phases: Phase[]; index: number; u: number } | null;
};

const CUP_NAMES: Record<CupId, string> = {
  bone: "Костяной",
  purple: "Фиолетовый",
  teal: "Бирюза",
};

export function createSim(): Sim {
  return {
    t: 0,
    auto: true,
    user: false,
    handDown: false,
    hand: { x: 0.16, y: 0.8 },
    cubes: [
      { id: "red", x: 0.38, y: 0.5, size: 0.064, carrier: null },
      { id: "yellow", x: 0.7, y: 0.32, size: 0.058, carrier: null },
    ],
    cups: [
      { id: "bone", name: CUP_NAMES.bone, x: 0.16, y: 0.5, rx: 0.11, ry: 0.15, lift: 0, target: 0 },
      { id: "purple", name: CUP_NAMES.purple, x: 0.58, y: 0.66, rx: 0.1, ry: 0.14, lift: 0, target: 0 },
      { id: "teal", name: CUP_NAMES.teal, x: 0.8, y: 0.46, rx: 0.1, ry: 0.14, lift: 0, target: 0 },
    ],
    drag: null,
    shuffle: null,
  };
}

export function resetSim(sim: Sim) {
  const next = createSim();
  Object.assign(sim, next);
  sim.cubes = next.cubes;
  sim.cups = next.cups;
  sim.hand = next.hand;
}

function ease(u: number) {
  return u * u * (3 - 2 * u);
}

function cupById(sim: Sim, id: CupId) {
  return sim.cups.find((c) => c.id === id)!;
}

export function cubeHidden(sim: Sim, cube: SimCube) {
  if (!cube.carrier) return false;
  if (cube.carrier.kind === "hand") return sim.handDown;
  return cupById(sim, cube.carrier.id).lift < 0.58;
}

function updateCarriers(sim: Sim) {
  for (const cube of sim.cubes) {
    const current = cube.carrier;
    if (current?.kind === "cup") {
      const cup = cupById(sim, current.id);
      const dx = (cube.x - cup.x) / cup.rx;
      const dy = (cube.y - cup.y) / cup.ry;
      if (cup.lift < 0.5 && dx * dx + dy * dy <= 1.15) {
        cube.x = cup.x;
        cube.y = cup.y;
        continue;
      }
      cube.carrier = null;
    } else if (current?.kind === "hand") {
      const dx = (cube.x - sim.hand.x) / 0.09;
      const dy = (cube.y - sim.hand.y) / 0.12;
      if (sim.handDown && dx * dx + dy * dy <= 1.3) {
        cube.x = sim.hand.x;
        cube.y = sim.hand.y;
        continue;
      }
      cube.carrier = null;
    }

    if (sim.handDown) {
      const dx = (cube.x - sim.hand.x) / 0.08;
      const dy = (cube.y - sim.hand.y) / 0.11;
      if (dx * dx + dy * dy <= 1) {
        cube.carrier = { kind: "hand" };
        cube.x = sim.hand.x;
        cube.y = sim.hand.y;
        continue;
      }
    }

    let best: SimCup | null = null;
    let bestD = 1e9;
    for (const cup of sim.cups) {
      if (cup.lift > 0.42) continue;
      const dx = (cube.x - cup.x) / cup.rx;
      const dy = (cube.y - cup.y) / cup.ry;
      const d = dx * dx + dy * dy;
      if (d < 0.42 && d < bestD) {
        best = cup;
        bestD = d;
      }
    }
    if (best) {
      cube.carrier = { kind: "cup", id: best.id };
      cube.x = best.x;
      cube.y = best.y;
    }
  }
}

export function tickSim(sim: Sim, dt: number) {
  sim.t += dt;
  if (sim.shuffle) {
    const phase = sim.shuffle.phases[sim.shuffle.index];
    sim.shuffle.u += dt / phase.dur;
    const u = ease(Math.min(1, sim.shuffle.u));
    sim.cups.forEach((cup, i) => {
      cup.x = phase.from[i].x + (phase.to[i].x - phase.from[i].x) * u;
      cup.y = phase.from[i].y + (phase.to[i].y - phase.from[i].y) * u;
    });
    if (sim.shuffle.u >= 1) {
      sim.shuffle.index += 1;
      sim.shuffle.u = 0;
      if (sim.shuffle.index >= sim.shuffle.phases.length) sim.shuffle = null;
    }
  } else if (sim.auto && !sim.user && !sim.drag) {
    const red = sim.cubes[0];
    const cup = sim.cups[0];
    if (sim.t < 0.22) {
      const u = ease(sim.t / 0.22);
      cup.x = 0.16 + (0.27 - 0.16) * u;
      cup.y = red.y;
    } else if (sim.t < 0.48) {
      const u = ease((sim.t - 0.22) / 0.26);
      cup.x = 0.27 + (red.x - 0.27) * u;
      cup.y = red.y;
    } else {
      const k = sim.t - 0.48;
      cup.x = 0.38 + Math.sin(k * 0.8) * 0.16;
      cup.y = 0.5 + Math.sin(k * 0.52) * 0.06;
    }
  }

  for (const cup of sim.cups) {
    cup.lift += (cup.target - cup.lift) * Math.min(1, dt * 7);
  }
  updateCarriers(sim);
}

export function grab(sim: Sim, x: number, y: number) {
  sim.user = true;
  sim.auto = false;
  sim.shuffle = null;
  const handDx = (x - sim.hand.x) / 0.07;
  const handDy = (y - sim.hand.y) / 0.09;
  if (handDx * handDx + handDy * handDy <= 1) {
    sim.drag = { kind: "hand", dx: sim.hand.x - x, dy: sim.hand.y - y };
    return;
  }
  for (let i = sim.cups.length - 1; i >= 0; i--) {
    const cup = sim.cups[i];
    const dx = (x - cup.x) / cup.rx;
    const dy = (y - (cup.y - cup.lift * 0.16)) / cup.ry;
    if (dx * dx + dy * dy <= 1) {
      sim.drag = { kind: "cup", id: cup.id, dx: cup.x - x, dy: cup.y - y };
      return;
    }
  }
  for (const cube of sim.cubes) {
    if (cubeHidden(sim, cube)) continue;
    const s = cube.size * 0.7;
    if (Math.abs(x - cube.x) < s && Math.abs(y - cube.y) < s * 1.4) {
      sim.drag = { kind: "cube", id: cube.id, dx: cube.x - x, dy: cube.y - y };
      return;
    }
  }
  sim.drag = null;
}

export function moveDrag(sim: Sim, x: number, y: number) {
  const drag = sim.drag;
  if (!drag) return;
  const nx = Math.min(0.94, Math.max(0.06, x + drag.dx));
  const ny = Math.min(0.92, Math.max(0.08, y + drag.dy));
  if (drag.kind === "hand") {
    sim.hand.x = nx;
    sim.hand.y = ny;
  } else if (drag.kind === "cup") {
    const cup = cupById(sim, drag.id);
    cup.x = nx;
    cup.y = ny;
  } else {
    const cube = sim.cubes.find((c) => c.id === drag.id);
    if (!cube || cube.carrier) return;
    cube.x = nx;
    cube.y = ny;
  }
}

export function endDrag(sim: Sim) {
  sim.drag = null;
}

export function toggleCup(sim: Sim, id: CupId) {
  sim.user = true;
  sim.auto = false;
  const cup = cupById(sim, id);
  cup.target = cup.target > 0.5 ? 0 : 1;
}

export function setAllLifts(sim: Sim, up: boolean) {
  sim.user = true;
  sim.auto = false;
  for (const cup of sim.cups) cup.target = up ? 1 : 0;
}

export function toggleHand(sim: Sim) {
  sim.user = true;
  sim.auto = false;
  sim.handDown = !sim.handDown;
}

export function startShuffle(sim: Sim) {
  sim.user = true;
  sim.auto = false;
  sim.drag = null;
  for (const cup of sim.cups) cup.target = 0;
  const pos = sim.cups.map((c) => ({ x: c.x, y: c.y }));
  const phases: Phase[] = [];
  let cursor = pos.map((p) => ({ ...p }));
  const pairs: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 2],
    [0, 1],
  ];
  for (const [a, b] of pairs) {
    const next = cursor.map((p) => ({ ...p }));
    const swap = next[a];
    next[a] = next[b];
    next[b] = swap;
    phases.push({ from: cursor, to: next, dur: 0.62 });
    cursor = next;
  }
  sim.shuffle = { phases, index: 0, u: 0 };
}

export function carrierLabel(sim: Sim, id: SimCube["id"]) {
  const cube = sim.cubes.find((c) => c.id === id);
  if (!cube?.carrier) return "на столе";
  if (cube.carrier.kind === "hand") return "в руке";
  return `в стакане «${cupById(sim, cube.carrier.id).name}»`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  rgb: readonly [number, number, number],
) {
  ctx.fillStyle = `rgb(${Math.max(0, rgb[0] - 36)},${Math.max(0, rgb[1] - 30)},${Math.max(0, rgb[2] - 30)})`;
  roundRect(ctx, cx - s / 2, cy - s * 0.28, s, s * 0.86, s * 0.12);
  ctx.fill();
  ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  roundRect(ctx, cx - s / 2, cy - s * 0.55, s, s * 0.7, s * 0.12);
  ctx.fill();
}

function drawCup(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rgb: readonly [number, number, number]) {
  ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  const rim = rgb.map((v) => Math.max(0, v - 28)) as [number, number, number];
  ctx.strokeStyle = `rgb(${rim[0]},${rim[1]},${rim[2]})`;
  ctx.lineWidth = Math.max(2, rx * 0.07);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y - ry * 0.04, rx * 0.68, ry * 0.58, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHand(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: boolean) {
  ctx.save();
  ctx.translate(x, y);
  const palm = () => {
    ctx.beginPath();
    ctx.ellipse(0, s * 0.12, s * 0.72, s * 0.5, 0, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) {
      const fx = -s * 0.42 + i * s * 0.28;
      ctx.ellipse(fx, -s * 0.48, s * 0.13, s * 0.36, 0, 0, Math.PI * 2);
    }
  };
  palm();
  if (fill) {
    ctx.fillStyle = `rgb(${SKIN_RGB[0]},${SKIN_RGB[1]},${SKIN_RGB[2]})`;
    ctx.fill();
  } else {
    ctx.strokeStyle = "rgba(226, 160, 74, 0.9)";
    ctx.lineWidth = Math.max(1.5, s * 0.06);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sim: Sim,
  layer: "view" | "analyze",
) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0c1114";
  ctx.fillRect(0, 0, w, h);
  const pad = Math.min(w, h) * 0.045;
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, Math.min(22, w * 0.03));
  ctx.fillStyle = "#13201b";
  ctx.fill();

  for (const cup of sim.cups) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(cup.x * w, cup.y * h + cup.ry * h * 0.15, cup.rx * w * 0.85, cup.ry * h * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const cube of sim.cubes) {
    if (cubeHidden(sim, cube)) continue;
    const s = cube.size * w;
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(cube.x * w, cube.y * h + s * 0.45, s * 0.46, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCube(ctx, cube.x * w, cube.y * h, s, CUBE_RGB[cube.id]);
  }

  for (const cup of sim.cups) {
    const y = (cup.y - cup.lift * 0.16) * h;
    drawCup(ctx, cup.x * w, y, cup.rx * w, cup.ry * h, CUP_RGB[cup.id]);
    if (layer === "view") {
      ctx.fillStyle = "#1a140f";
      ctx.font = `600 ${Math.max(11, w * 0.018)}px Manrope, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cup.name, cup.x * w, y);
    }
  }

  const hs = Math.min(w, h) * 0.16;
  if (sim.handDown) drawHand(ctx, sim.hand.x * w, sim.hand.y * h, hs, true);
  else if (layer === "view") drawHand(ctx, sim.hand.x * w, sim.hand.y * h, hs, false);
}
