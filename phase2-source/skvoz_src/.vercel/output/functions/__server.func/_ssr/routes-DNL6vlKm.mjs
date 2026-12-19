import { r as __toESM } from "../_runtime.mjs";
import { Wt as require_react, y as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as Hand, c as Camera, i as RotateCcw, l as ArrowUp, n as Shuffle, o as GitFork, r as Scan, s as Crosshair } from "../_libs/lucide-react.mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-DNL6vlKm.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var CUBE_RGB = {
	red: [
		226,
		48,
		52
	],
	yellow: [
		240,
		196,
		48
	],
	green: [
		40,
		190,
		96
	],
	blue: [
		52,
		120,
		255
	]
};
var CUBE_LABEL = {
	red: "Красный кубик",
	yellow: "Жёлтый кубик",
	green: "Зелёный кубик",
	blue: "Синий кубик"
};
var CUP_RGB = {
	bone: [
		232,
		226,
		214
	],
	purple: [
		124,
		86,
		176
	],
	teal: [
		32,
		150,
		136
	]
};
var SKIN_RGB = [
	232,
	164,
	132
];
function rgbToHsv(r, g, b) {
	const rn = r / 255;
	const gn = g / 255;
	const bn = b / 255;
	const max = Math.max(rn, gn, bn);
	const d = max - Math.min(rn, gn, bn);
	let h = 0;
	if (d !== 0) {
		if (max === rn) h = (gn - bn) / d % 6;
		else if (max === gn) h = (bn - rn) / d + 2;
		else h = (rn - gn) / d + 4;
		h *= 60;
		if (h < 0) h += 360;
	}
	return {
		h,
		s: max === 0 ? 0 : d / max,
		v: max
	};
}
function hueDist(a, b) {
	const d = Math.abs(a - b) % 360;
	return d > 180 ? 360 - d : d;
}
function isSkin(hsv) {
	return (hsv.h < 48 || hsv.h > 350) && hsv.s >= .2 && hsv.s <= .68 && hsv.v >= .42;
}
function isPale(hsv) {
	return hsv.s < .16 && hsv.v > .72;
}
function isBackground(hsv) {
	return hsv.v < .2;
}
function matchesTarget(hsv, spec) {
	return hueDist(hsv.h, spec.h) <= spec.hueTol && hsv.s >= spec.sMin && hsv.s <= spec.sMax && hsv.v >= spec.vMin && hsv.v <= spec.vMax;
}
function cubeSpec(key) {
	const hsv = rgbToHsv(...CUBE_RGB[key]);
	return {
		id: key,
		label: CUBE_LABEL[key],
		h: hsv.h,
		hueTol: 14,
		sMin: .48,
		sMax: 1,
		vMin: .38,
		vMax: 1
	};
}
function specFromSample(id, label, hsv) {
	return {
		id,
		label,
		h: hsv.h,
		hueTol: 16,
		sMin: Math.max(.3, hsv.s * .62),
		sMax: 1,
		vMin: Math.max(.18, hsv.v * .5),
		vMax: 1
	};
}
var PHOS = "#3ddc97";
var AMBER = "#e2a04a";
var FG = "#e7eef2";
var MUTED = "#8ea0ae";
function roundRect$1(ctx, x, y, w, h, r) {
	const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
}
function ghost(ctx, x, y, s, color) {
	ctx.save();
	ctx.translate(x, y);
	ctx.strokeStyle = color;
	ctx.lineWidth = Math.max(1.25, s * .06);
	const w = s;
	const h = s * .78;
	const z = s * .42;
	ctx.strokeRect(-w / 2, -h / 2, w, h);
	ctx.strokeRect(-w / 2 + z * .45, -h / 2 - z, w, h);
	ctx.beginPath();
	ctx.moveTo(-w / 2, -h / 2);
	ctx.lineTo(-w / 2 + z * .45, -h / 2 - z);
	ctx.moveTo(w / 2, -h / 2);
	ctx.lineTo(w / 2 + z * .45, -h / 2 - z);
	ctx.moveTo(-w / 2, h / 2);
	ctx.lineTo(-w / 2 + z * .45, h / 2 - z);
	ctx.moveTo(w / 2, h / 2);
	ctx.lineTo(w / 2 + z * .45, h / 2 - z);
	ctx.stroke();
	ctx.globalAlpha = .35;
	ctx.lineWidth = 1;
	for (let yy = -h / 2 + 3; yy < h / 2; yy += 4) {
		ctx.beginPath();
		ctx.moveTo(-w / 2, yy);
		ctx.lineTo(w / 2, yy);
		ctx.stroke();
	}
	ctx.restore();
}
function labelPlate(ctx, x, y, lines, color) {
	ctx.save();
	ctx.font = "600 13px Manrope, sans-serif";
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	const width = Math.max(...lines.map((line) => ctx.measureText(line).width), 8);
	const plateH = lines.length * 16 + 10;
	ctx.fillStyle = "rgba(12,17,20,0.88)";
	roundRect$1(ctx, x, y, width + 14, plateH, 8);
	ctx.fill();
	ctx.fillStyle = color;
	lines.forEach((line, i) => ctx.fillText(line, x + 7, y + 18 + i * 16));
	ctx.restore();
}
function paintOverlay(ctx, w, h, tracks, mask, cols, rows, flags) {
	if (flags.mask) {
		const cw = w / cols;
		const ch = h / rows;
		ctx.fillStyle = "rgba(61,220,151,0.22)";
		for (let i = 0; i < mask.length; i++) {
			if (!mask[i]) continue;
			const x = i % cols * cw;
			const y = (i / cols | 0) * ch;
			ctx.fillRect(x, y, cw + .5, ch + .5);
		}
	}
	for (const track of tracks) {
		if (track.state === "seek") continue;
		const x = track.x * w;
		const y = track.y * h;
		if (flags.trail && track.trail.length > 1) {
			ctx.beginPath();
			track.trail.forEach((p, i) => {
				const px = p.x * w;
				const py = p.y * h;
				if (i === 0) ctx.moveTo(px, py);
				else ctx.lineTo(px, py);
			});
			ctx.strokeStyle = track.state === "xray" ? PHOS : AMBER;
			ctx.globalAlpha = .85;
			ctx.lineWidth = 2;
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
		if (flags.boxes) {
			const bw = Math.max(36, track.w * w * 1.15);
			const bh = Math.max(36, track.h * h * 1.15);
			ctx.setLineDash(track.state === "xray" ? [6, 5] : []);
			ctx.strokeStyle = track.state === "lost" ? MUTED : track.state === "xray" ? PHOS : FG;
			ctx.lineWidth = 1.5;
			ctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh);
			ctx.setLineDash([]);
		}
		if (track.state === "xray") {
			ghost(ctx, x, y, Math.max(34, track.w * w * .9), PHOS);
			if (flags.split && track.split) ghost(ctx, track.split.x * w, track.split.y * h, 28, AMBER);
		} else if (track.state === "lost") {
			ctx.strokeStyle = MUTED;
			ctx.beginPath();
			ctx.arc(x, y, 8, 0, Math.PI * 2);
			ctx.stroke();
		}
		const lines = [];
		if (flags.relations) lines.push(track.relation);
		else if (track.state === "xray") lines.push("скрыт");
		if (flags.occluderType && track.state === "xray" && track.occluderLabel && !flags.relations) lines.push(track.occluderLabel);
		if (flags.occluderType && track.state === "xray" && flags.relations) lines[0] = `${track.relation} · ${Math.round(track.primaryP * 100)}%`;
		if (flags.chain && track.chain.length > 1) lines.push(track.chain.join(" → "));
		if (flags.split && track.split) lines.push(`или ${track.split.label} ${Math.round(track.split.p * 100)}%`);
		if (lines.length) {
			const plateW = 168;
			let plateX = x + 12;
			let plateY = y - 22;
			if (plateX + plateW > w - 8) plateX = Math.max(8, x - plateW);
			if (plateY < 8) plateY = y + 18;
			labelPlate(ctx, plateX, plateY, lines.slice(0, 3), track.state === "xray" ? PHOS : FG);
		}
	}
	if (flags.overhead) {
		const mw = Math.min(156, Math.max(108, w * .24));
		const mh = mw * .62;
		const x = w - mw - 10;
		const y = h - mh - 10;
		ctx.fillStyle = "rgba(12,17,20,0.88)";
		roundRect$1(ctx, x, y, mw, mh, 10);
		ctx.fill();
		ctx.strokeStyle = "rgba(61,220,151,0.4)";
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.fillStyle = MUTED;
		ctx.font = "11px IBM Plex Mono, monospace";
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillText("вид сверху", x + 8, y + 16);
		for (const track of tracks) {
			if (track.state === "seek") continue;
			const px = x + 12 + track.x * (mw - 24);
			const py = y + 24 + track.y * (mh - 36);
			if (track.state === "xray") {
				ctx.strokeStyle = PHOS;
				ctx.strokeRect(px - 4, py - 4, 8, 8);
			} else {
				ctx.fillStyle = track.id === "yellow" ? "#f0c430" : track.id === "red" ? "#e23034" : PHOS;
				ctx.beginPath();
				ctx.arc(px, py, 4, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}
}
var CUP_NAMES = {
	bone: "Костяной",
	purple: "Фиолетовый",
	teal: "Бирюза"
};
function createSim() {
	return {
		t: 0,
		auto: true,
		user: false,
		handDown: false,
		hand: {
			x: .16,
			y: .8
		},
		cubes: [{
			id: "red",
			x: .38,
			y: .5,
			size: .064,
			carrier: null
		}, {
			id: "yellow",
			x: .7,
			y: .32,
			size: .058,
			carrier: null
		}],
		cups: [
			{
				id: "bone",
				name: CUP_NAMES.bone,
				x: .16,
				y: .5,
				rx: .11,
				ry: .15,
				lift: 0,
				target: 0
			},
			{
				id: "purple",
				name: CUP_NAMES.purple,
				x: .58,
				y: .66,
				rx: .1,
				ry: .14,
				lift: 0,
				target: 0
			},
			{
				id: "teal",
				name: CUP_NAMES.teal,
				x: .8,
				y: .46,
				rx: .1,
				ry: .14,
				lift: 0,
				target: 0
			}
		],
		drag: null,
		shuffle: null
	};
}
function resetSim(sim) {
	const next = createSim();
	Object.assign(sim, next);
	sim.cubes = next.cubes;
	sim.cups = next.cups;
	sim.hand = next.hand;
}
function ease(u) {
	return u * u * (3 - 2 * u);
}
function cupById(sim, id) {
	return sim.cups.find((c) => c.id === id);
}
function cubeHidden(sim, cube) {
	if (!cube.carrier) return false;
	if (cube.carrier.kind === "hand") return sim.handDown;
	return cupById(sim, cube.carrier.id).lift < .58;
}
function updateCarriers(sim) {
	for (const cube of sim.cubes) {
		const current = cube.carrier;
		if (current?.kind === "cup") {
			const cup = cupById(sim, current.id);
			const dx = (cube.x - cup.x) / cup.rx;
			const dy = (cube.y - cup.y) / cup.ry;
			if (cup.lift < .5 && dx * dx + dy * dy <= 1.15) {
				cube.x = cup.x;
				cube.y = cup.y;
				continue;
			}
			cube.carrier = null;
		} else if (current?.kind === "hand") {
			const dx = (cube.x - sim.hand.x) / .09;
			const dy = (cube.y - sim.hand.y) / .12;
			if (sim.handDown && dx * dx + dy * dy <= 1.3) {
				cube.x = sim.hand.x;
				cube.y = sim.hand.y;
				continue;
			}
			cube.carrier = null;
		}
		if (sim.handDown) {
			const dx = (cube.x - sim.hand.x) / .08;
			const dy = (cube.y - sim.hand.y) / .11;
			if (dx * dx + dy * dy <= 1) {
				cube.carrier = { kind: "hand" };
				cube.x = sim.hand.x;
				cube.y = sim.hand.y;
				continue;
			}
		}
		let best = null;
		let bestD = 1e9;
		for (const cup of sim.cups) {
			if (cup.lift > .42) continue;
			const dx = (cube.x - cup.x) / cup.rx;
			const dy = (cube.y - cup.y) / cup.ry;
			const d = dx * dx + dy * dy;
			if (d < .42 && d < bestD) {
				best = cup;
				bestD = d;
			}
		}
		if (best) {
			cube.carrier = {
				kind: "cup",
				id: best.id
			};
			cube.x = best.x;
			cube.y = best.y;
		}
	}
}
function tickSim(sim, dt) {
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
		if (sim.t < .22) {
			cup.x = .16 + (.27 - .16) * ease(sim.t / .22);
			cup.y = red.y;
		} else if (sim.t < .48) {
			const u = ease((sim.t - .22) / .26);
			cup.x = .27 + (red.x - .27) * u;
			cup.y = red.y;
		} else {
			const k = sim.t - .48;
			cup.x = .38 + Math.sin(k * .8) * .16;
			cup.y = .5 + Math.sin(k * .52) * .06;
		}
	}
	for (const cup of sim.cups) cup.lift += (cup.target - cup.lift) * Math.min(1, dt * 7);
	updateCarriers(sim);
}
function grab(sim, x, y) {
	sim.user = true;
	sim.auto = false;
	sim.shuffle = null;
	const handDx = (x - sim.hand.x) / .07;
	const handDy = (y - sim.hand.y) / .09;
	if (handDx * handDx + handDy * handDy <= 1) {
		sim.drag = {
			kind: "hand",
			dx: sim.hand.x - x,
			dy: sim.hand.y - y
		};
		return;
	}
	for (let i = sim.cups.length - 1; i >= 0; i--) {
		const cup = sim.cups[i];
		const dx = (x - cup.x) / cup.rx;
		const dy = (y - (cup.y - cup.lift * .16)) / cup.ry;
		if (dx * dx + dy * dy <= 1) {
			sim.drag = {
				kind: "cup",
				id: cup.id,
				dx: cup.x - x,
				dy: cup.y - y
			};
			return;
		}
	}
	for (const cube of sim.cubes) {
		if (cubeHidden(sim, cube)) continue;
		const s = cube.size * .7;
		if (Math.abs(x - cube.x) < s && Math.abs(y - cube.y) < s * 1.4) {
			sim.drag = {
				kind: "cube",
				id: cube.id,
				dx: cube.x - x,
				dy: cube.y - y
			};
			return;
		}
	}
	sim.drag = null;
}
function moveDrag(sim, x, y) {
	const drag = sim.drag;
	if (!drag) return;
	const nx = Math.min(.94, Math.max(.06, x + drag.dx));
	const ny = Math.min(.92, Math.max(.08, y + drag.dy));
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
function endDrag(sim) {
	sim.drag = null;
}
function setAllLifts(sim, up) {
	sim.user = true;
	sim.auto = false;
	for (const cup of sim.cups) cup.target = up ? 1 : 0;
}
function toggleHand(sim) {
	sim.user = true;
	sim.auto = false;
	sim.handDown = !sim.handDown;
}
function startShuffle(sim) {
	sim.user = true;
	sim.auto = false;
	sim.drag = null;
	for (const cup of sim.cups) cup.target = 0;
	const pos = sim.cups.map((c) => ({
		x: c.x,
		y: c.y
	}));
	const phases = [];
	let cursor = pos.map((p) => ({ ...p }));
	for (const [a, b] of [
		[0, 1],
		[1, 2],
		[0, 2],
		[0, 1]
	]) {
		const next = cursor.map((p) => ({ ...p }));
		const swap = next[a];
		next[a] = next[b];
		next[b] = swap;
		phases.push({
			from: cursor,
			to: next,
			dur: .62
		});
		cursor = next;
	}
	sim.shuffle = {
		phases,
		index: 0,
		u: 0
	};
}
function carrierLabel(sim, id) {
	const cube = sim.cubes.find((c) => c.id === id);
	if (!cube?.carrier) return "на столе";
	if (cube.carrier.kind === "hand") return "в руке";
	return `в стакане «${cupById(sim, cube.carrier.id).name}»`;
}
function roundRect(ctx, x, y, w, h, r) {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
}
function drawCube(ctx, cx, cy, s, rgb) {
	ctx.fillStyle = `rgb(${Math.max(0, rgb[0] - 36)},${Math.max(0, rgb[1] - 30)},${Math.max(0, rgb[2] - 30)})`;
	roundRect(ctx, cx - s / 2, cy - s * .28, s, s * .86, s * .12);
	ctx.fill();
	ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
	roundRect(ctx, cx - s / 2, cy - s * .55, s, s * .7, s * .12);
	ctx.fill();
}
function drawCup(ctx, x, y, rx, ry, rgb) {
	ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
	ctx.beginPath();
	ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
	ctx.fill();
	const rim = rgb.map((v) => Math.max(0, v - 28));
	ctx.strokeStyle = `rgb(${rim[0]},${rim[1]},${rim[2]})`;
	ctx.lineWidth = Math.max(2, rx * .07);
	ctx.stroke();
	ctx.beginPath();
	ctx.ellipse(x, y - ry * .04, rx * .68, ry * .58, 0, 0, Math.PI * 2);
	ctx.stroke();
}
function drawHand(ctx, x, y, s, fill) {
	ctx.save();
	ctx.translate(x, y);
	const palm = () => {
		ctx.beginPath();
		ctx.ellipse(0, s * .12, s * .72, s * .5, 0, 0, Math.PI * 2);
		for (let i = 0; i < 4; i++) {
			const fx = -s * .42 + i * s * .28;
			ctx.ellipse(fx, -s * .48, s * .13, s * .36, 0, 0, Math.PI * 2);
		}
	};
	palm();
	if (fill) {
		ctx.fillStyle = `rgb(${SKIN_RGB[0]},${SKIN_RGB[1]},${SKIN_RGB[2]})`;
		ctx.fill();
	} else {
		ctx.strokeStyle = "rgba(226, 160, 74, 0.9)";
		ctx.lineWidth = Math.max(1.5, s * .06);
		ctx.stroke();
	}
	ctx.restore();
}
function renderScene(ctx, w, h, sim, layer) {
	ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = "#0c1114";
	ctx.fillRect(0, 0, w, h);
	const pad = Math.min(w, h) * .045;
	roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, Math.min(22, w * .03));
	ctx.fillStyle = "#13201b";
	ctx.fill();
	for (const cup of sim.cups) {
		ctx.fillStyle = "rgba(0,0,0,0.28)";
		ctx.beginPath();
		ctx.ellipse(cup.x * w, cup.y * h + cup.ry * h * .15, cup.rx * w * .85, cup.ry * h * .35, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	for (const cube of sim.cubes) {
		if (cubeHidden(sim, cube)) continue;
		const s = cube.size * w;
		ctx.fillStyle = "rgba(0,0,0,0.28)";
		ctx.beginPath();
		ctx.ellipse(cube.x * w, cube.y * h + s * .45, s * .46, s * .16, 0, 0, Math.PI * 2);
		ctx.fill();
		drawCube(ctx, cube.x * w, cube.y * h, s, CUBE_RGB[cube.id]);
	}
	for (const cup of sim.cups) {
		const y = (cup.y - cup.lift * .16) * h;
		drawCup(ctx, cup.x * w, y, cup.rx * w, cup.ry * h, CUP_RGB[cup.id]);
		if (layer === "view") {
			ctx.fillStyle = "#1a140f";
			ctx.font = `600 ${Math.max(11, w * .018)}px Manrope, sans-serif`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(cup.name, cup.x * w, y);
		}
	}
	const hs = Math.min(w, h) * .16;
	if (sim.handDown) drawHand(ctx, sim.hand.x * w, sim.hand.y * h, hs, true);
	else if (layer === "view") drawHand(ctx, sim.hand.x * w, sim.hand.y * h, hs, false);
}
var COLS = 48;
var ROWS = 27;
var BINS = 12;
var MAX_T = 4;
function makeScratch() {
	const cells = 1296;
	return {
		n: new Int16Array(cells),
		skin: new Int16Array(cells),
		pale: new Int16Array(cells),
		tgt: new Int16Array(cells * MAX_T),
		bins: new Int16Array(cells * BINS),
		mark: new Uint8Array(cells),
		seen: new Uint8Array(cells)
	};
}
function createTracker() {
	return {
		lives: /* @__PURE__ */ new Map(),
		scratch: makeScratch(),
		mask: /* @__PURE__ */ new Uint8Array(1296),
		cols: COLS,
		rows: ROWS
	};
}
function resetTracker(tr) {
	tr.lives.clear();
	tr.mask.fill(0);
}
function sigKey(sig) {
	return sig.k === "hue" ? `hue:${sig.bin}` : sig.k;
}
function blankLive(spec) {
	return {
		id: spec.id,
		label: spec.label,
		x: .5,
		y: .5,
		vx: 0,
		vy: 0,
		w: .06,
		h: .08,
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
		occ: null
	};
}
function scan(frame, targets, s) {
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
		const cy = Math.min(26, y * ROWS / h) | 0;
		for (let x = 0; x < w; x++) {
			const p = (row + x) * 4;
			const hsv = rgbToHsv(data[p], data[p + 1], data[p + 2]);
			if (isBackground(hsv)) continue;
			const cx = Math.min(47, x * COLS / w) | 0;
			const ci = cy * COLS + cx;
			s.n[ci]++;
			let hit = false;
			for (let t = 0; t < tCount; t++) if (matchesTarget(hsv, targets[t])) {
				s.tgt[t * COLS * ROWS + ci]++;
				hit = true;
				break;
			}
			if (hit) continue;
			if (isSkin(hsv)) s.skin[ci]++;
			else if (isPale(hsv)) s.pale[ci]++;
			else if (hsv.s > .28 && hsv.v > .25) {
				const bin = Math.min(11, hsv.h / (360 / BINS) | 0);
				s.bins[ci * BINS + bin]++;
			}
		}
	}
}
function blobsFromMark(s, minCells) {
	const seen = s.seen;
	seen.fill(0);
	const out = [];
	const qx = /* @__PURE__ */ new Int16Array(1296);
	const qy = /* @__PURE__ */ new Int16Array(1296);
	for (let start = 0; start < 1296; start++) {
		if (!s.mark[start] || seen[start]) continue;
		let qs = 0;
		let qe = 0;
		qx[qe] = start % COLS;
		qy[qe] = start / COLS | 0;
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
			sumX += x + .5;
			sumY += y + .5;
			if (x < minX) minX = x;
			if (y < minY) minY = y;
			if (x > maxX) maxX = x;
			if (y > maxY) maxY = y;
			const nbs = [
				[x - 1, y],
				[x + 1, y],
				[x, y - 1],
				[x, y + 1]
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
		if (cells >= minCells) out.push({
			x: sumX / cells / COLS,
			y: sumY / cells / ROWS,
			w: (maxX - minX + 1) / COLS,
			h: (maxY - minY + 1) / ROWS,
			cells,
			minX,
			minY,
			maxX,
			maxY
		});
	}
	return out;
}
function targetBlobs(s, t) {
	const mark = s.mark;
	const base = t * COLS * ROWS;
	for (let i = 0; i < 1296; i++) {
		const hits = s.tgt[base + i];
		mark[i] = hits >= 3 && s.n[i] > 0 && hits > s.n[i] * .22 ? 1 : 0;
	}
	return blobsFromMark(s, 2);
}
function markSig(s, sig) {
	const mark = s.mark;
	for (let i = 0; i < 1296; i++) {
		const n = s.n[i];
		if (n < 6) {
			mark[i] = 0;
			continue;
		}
		if (sig.k === "skin") mark[i] = s.skin[i] > n * .32 ? 1 : 0;
		else if (sig.k === "pale") mark[i] = s.pale[i] > n * .32 ? 1 : 0;
		else {
			const base = i * BINS;
			const b = sig.bin;
			const sum = s.bins[base + b] + s.bins[base + (b + 1) % BINS] + s.bins[base + (b + 11) % BINS];
			mark[i] = sum > n * .32 ? 1 : 0;
		}
	}
}
function sigBlobs(s, sig) {
	markSig(s, sig);
	return blobsFromMark(s, 3);
}
function pickBlob(blobs, x, y, maxDist) {
	if (!blobs.length) return null;
	if (maxDist == null) {
		let best = blobs[0];
		for (const b of blobs) if (b.cells > best.cells) best = b;
		return best;
	}
	let best = null;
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
function dominantSig(s, x, y) {
	let skin = 0;
	let pale = 0;
	const bins = new Array(BINS).fill(0);
	let counted = 0;
	const cx = x * COLS;
	const cy = y * ROWS;
	const rx = .14 * COLS;
	const ry = .18 * ROWS;
	for (let j = 0; j < ROWS; j++) {
		if (Math.abs(j - cy) > ry) continue;
		for (let i = 0; i < COLS; i++) {
			if (Math.abs(i - cx) > rx) continue;
			const ci = j * COLS + i;
			const n = s.n[ci];
			if (n < 6) continue;
			let tgtHits = 0;
			for (let t = 0; t < MAX_T; t++) tgtHits += s.tgt[t * COLS * ROWS + ci];
			if (tgtHits > n * .28) continue;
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
	if (Math.max(skin, pale, bins[bestBin]) < counted * .16) return null;
	if (skin >= pale && skin >= bins[bestBin]) return { k: "skin" };
	if (pale >= bins[bestBin]) return { k: "pale" };
	return {
		k: "hue",
		bin: bestBin
	};
}
function describe(sig, blob) {
	if (sig.k === "skin") return {
		kind: "hand",
		label: "рука"
	};
	const bw = blob.maxX - blob.minX + 1;
	const bh = blob.maxY - blob.minY + 1;
	const compact = blob.cells / Math.max(1, bw * bh);
	const aspect = blob.w / Math.max(.001, blob.h);
	if (compact > .28 && aspect < 2.8 && aspect > .28) return {
		kind: "cup",
		label: "стакан"
	};
	return {
		kind: "cover",
		label: "крышка"
	};
}
function contains(blob, x, y, pad) {
	const nx = x * COLS;
	const ny = y * ROWS;
	return nx >= blob.minX - pad && nx <= blob.maxX + 1 + pad && ny >= blob.minY - pad && ny <= blob.maxY + 1 + pad;
}
function glide(live, mx, my, dt, gain) {
	const nx = live.x + (mx - live.x) * gain;
	const ny = live.y + (my - live.y) * gain;
	const safe = Math.max(dt, 1 / 120);
	live.vx = (nx - live.x) / safe;
	live.vy = (ny - live.y) / safe;
	live.x = Math.min(.98, Math.max(.02, nx));
	live.y = Math.min(.98, Math.max(.02, ny));
}
function pushTrail(live, dt) {
	live.trailAcc += dt;
	if (live.trailAcc < .045) return;
	live.trailAcc = 0;
	const last = live.trail[live.trail.length - 1];
	if (last && Math.hypot(last.x - live.x, last.y - live.y) < .003) return;
	live.trail.push({
		x: live.x,
		y: live.y
	});
	if (live.trail.length > 64) live.trail.shift();
}
function relation(live) {
	if (live.state === "visible") return `${live.label} на столе`;
	if (live.state === "partial") return `${live.label} частично закрыт`;
	if (live.state === "xray" && live.occKind === "hand") return `${live.label} под рукой`;
	if (live.state === "xray" && live.occKind === "cup") return `${live.label} под стаканом`;
	if (live.state === "xray") return `${live.label} под крышкой`;
	if (live.state === "lost") return `${live.label} потерян`;
	return `ищу ${live.label.toLowerCase()}`;
}
function adoptOcc(live, sig, blob, events) {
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
	live.offsetX = Math.max(-.09, Math.min(.09, live.x - blob.x));
	live.offsetY = Math.max(-.09, Math.min(.09, live.y - blob.y));
}
function findAlt(s, sig, x, y) {
	const other = dominantSig(s, x, y);
	if (!other || sigKey(other) === sigKey(sig)) return null;
	const blob = pickBlob(sigBlobs(s, other), x, y, .16);
	if (!blob || !contains(blob, x, y, 2)) return null;
	const info = describe(other, blob);
	return {
		x: blob.x,
		y: blob.y,
		p: .26,
		label: info.label
	};
}
function followLocked(s, live) {
	if (!live.sig) return null;
	const blob = pickBlob(sigBlobs(s, live.sig), live.x - live.offsetX, live.y - live.offsetY, .22);
	if (!blob) return null;
	return blob;
}
function stepLive(live, s, tIndex, flags, dt, events) {
	const prev = live.state;
	const prevLabel = live.occLabel;
	const blobs = targetBlobs(s, tIndex);
	const maxDist = !live.seen ? null : flags.reid || live.state === "visible" || live.state === "partial" ? .55 : .3;
	const blob = pickBlob(blobs, live.x, live.y, maxDist);
	if (blob) {
		const ratio = live.areaEma > 4 ? blob.cells / live.areaEma : 1;
		const asPartial = flags.partial && live.seen && ratio < .58 && ratio >= .2;
		if (!asPartial && (ratio >= .2 || !live.seen || live.areaEma <= 4)) {
			const fromLost = prev === "lost" || prev === "seek" && live.seen;
			const jumped = Math.hypot(blob.x - live.x, blob.y - live.y) > .22;
			glide(live, blob.x, blob.y, dt, .68);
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
			if (ratio > .45 || live.areaEma <= 4) live.areaEma = live.areaEma * .82 + blob.cells * .18;
			live.confidence = Math.max(.62, Math.min(.98, .72 + .2 * Math.min(1, ratio)));
			const was = live.seen;
			live.seen = true;
			if (!was) events.push(`${live.label} найден`);
			else if (fromLost && flags.reid && jumped) events.push(`${live.label}: реидентификация`);
			else if (fromLost) events.push(`${live.label} снова виден`);
			pushTrail(live, dt);
			return;
		}
		if (asPartial) {
			glide(live, blob.x, blob.y, dt, .5);
			live.w = blob.w;
			live.h = blob.h;
			live.state = "partial";
			live.miss = 0;
			live.confidence = .48 + .3 * ratio;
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
		if (live.miss > .45) {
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
			const found = pickBlob(sigBlobs(s, sig), live.x, live.y, .2);
			if (found && contains(found, live.x, live.y, 3)) {
				adoptOcc(live, sig, found, events);
				occ = found;
			}
		}
	}
	if (occ && live.sig) {
		if (live.occKind !== "hand") {
			live.offsetX *= .88;
			live.offsetY *= .88;
		}
		const info = describe(live.sig, occ);
		if (live.occLabel === "" || live.sigKey === sigKey(live.sig)) {
			if (live.occLabel === "") live.chain = [info.label];
			live.occKind = info.kind;
			live.occLabel = info.label;
		}
		const mx = flags.inherit ? occ.x + live.offsetX : live.x;
		const my = flags.inherit ? occ.y + live.offsetY : live.y;
		if (flags.inherit) glide(live, mx, my, dt, .62);
		live.state = "xray";
		live.miss = 0;
		live.occ = {
			x: occ.x,
			y: occ.y,
			w: occ.w,
			h: occ.h
		};
		live.confidence = Math.max(.5, Math.min(.9, .58 + occ.cells / 90));
		if (flags.split) {
			live.split = findAlt(s, live.sig, live.x, live.y);
			live.primaryP = live.split ? .74 : 1;
		} else {
			live.split = null;
			live.primaryP = 1;
		}
		if (prev !== "xray") events.push(`${live.label} скрыт · ${live.occLabel}`);
		else if (prevLabel && live.occLabel !== prevLabel) {}
		pushTrail(live, dt);
		return;
	}
	live.miss += dt;
	if (flags.inherit && live.miss < .4) {
		live.x = Math.min(.98, Math.max(.02, live.x + live.vx * dt));
		live.y = Math.min(.98, Math.max(.02, live.y + live.vy * dt));
		live.vx *= .9;
		live.vy *= .9;
		live.state = "xray";
		live.confidence = Math.max(.25, live.confidence - dt * .6);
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
function paintMask(s, targets, mask) {
	mask.fill(0);
	for (let t = 0; t < targets; t++) {
		const base = t * COLS * ROWS;
		for (let i = 0; i < 1296; i++) {
			const hits = s.tgt[base + i];
			if (hits >= 3 && s.n[i] > 0 && hits > s.n[i] * .22) mask[i] = t + 1;
		}
	}
}
function snapshot(live) {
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
		occ: live.occ ? { ...live.occ } : null
	};
}
function stepTracker(tr, frame, targets, flags, dt) {
	const list = targets.slice(0, MAX_T);
	const keep = new Set(list.map((t) => t.id));
	for (const id of tr.lives.keys()) if (!keep.has(id)) tr.lives.delete(id);
	scan(frame, list, tr.scratch);
	const events = [];
	const safeDt = Math.max(.001, Math.min(.05, dt));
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
	return {
		tracks: list.map((spec) => snapshot(tr.lives.get(spec.id))),
		events
	};
}
function sampleHsv(frame, nx, ny) {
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
var DEFAULT_FLAGS = {
	reid: true,
	partial: true,
	inherit: true,
	split: true,
	xray: true,
	boxes: true,
	mask: true,
	trail: true,
	overhead: true,
	relations: true,
	occluderType: true,
	chain: true,
	journal: true
};
var ASTRA_TOGGLES = [
	{
		key: "boxes",
		label: "Боксы"
	},
	{
		key: "mask",
		label: "Маска"
	},
	{
		key: "reid",
		label: "Реидентификация"
	},
	{
		key: "partial",
		label: "Перекрытие"
	},
	{
		key: "trail",
		label: "След"
	},
	{
		key: "overhead",
		label: "Вид сверху"
	},
	{
		key: "relations",
		label: "Связь"
	}
];
var OWN_TOGGLES = [
	{
		key: "xray",
		label: "Рентген"
	},
	{
		key: "occluderType",
		label: "Тип укрытия"
	},
	{
		key: "inherit",
		label: "Наследование"
	},
	{
		key: "chain",
		label: "Цепочка"
	},
	{
		key: "split",
		label: "Развилка"
	},
	{
		key: "journal",
		label: "Журнал"
	}
];
var TABLE_TARGETS = [cubeSpec("red"), cubeSpec("yellow")];
function stamp() {
	const d = /* @__PURE__ */ new Date();
	const p = (n) => String(n).padStart(2, "0");
	return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function visionOf(flags) {
	return {
		reid: flags.reid,
		partial: flags.partial,
		inherit: flags.inherit,
		split: flags.split,
		xray: flags.xray
	};
}
function badge(tracks) {
	const red = tracks.find((t) => t.id === "red") ?? tracks[0];
	if (!red || red.state === "seek") return "Поиск";
	if (red.state === "xray") return `Рентген · ${red.occluderLabel || "укрытие"}`;
	if (red.state === "partial") return "Частично закрыт";
	if (red.state === "lost") return "Потерян";
	return "На столе";
}
function stateLabel(state) {
	if (state === "xray") return "рентген";
	if (state === "partial") return "перекрытие";
	if (state === "visible") return "виден";
	if (state === "lost") return "потерян";
	return "поиск";
}
function SkvozApp() {
	const viewRef = (0, import_react.useRef)(null);
	const analyzeRef = (0, import_react.useRef)(null);
	const stageRef = (0, import_react.useRef)(null);
	const videoRef = (0, import_react.useRef)(null);
	const simRef = (0, import_react.useRef)(createSim());
	const trackerRef = (0, import_react.useRef)(createTracker());
	const frameRef = (0, import_react.useRef)(null);
	const modeRef = (0, import_react.useRef)("table");
	const flagsRef = (0, import_react.useRef)(DEFAULT_FLAGS);
	const targetsRef = (0, import_react.useRef)(TABLE_TARGETS);
	const logRef = (0, import_react.useRef)([]);
	const [mode, setMode] = (0, import_react.useState)("table");
	const [flags, setFlags] = (0, import_react.useState)(DEFAULT_FLAGS);
	const [locks, setLocks] = (0, import_react.useState)([]);
	const [camError, setCamError] = (0, import_react.useState)("");
	const [sampleHint, setSampleHint] = (0, import_react.useState)("");
	const [hud, setHud] = (0, import_react.useState)({
		tracks: [],
		log: [],
		err: null,
		carrier: "на столе",
		shuffling: false,
		handDown: false
	});
	flagsRef.current = flags;
	modeRef.current = mode;
	targetsRef.current = mode === "table" ? TABLE_TARGETS : locks;
	(0, import_react.useEffect)(() => {
		const view = viewRef.current;
		const analyze = analyzeRef.current;
		const stage = stageRef.current;
		if (!view || !analyze || !stage) return;
		const vctx = view.getContext("2d");
		const actx = analyze.getContext("2d", { willReadFrequently: true });
		if (!vctx || !actx) return;
		analyze.width = 240;
		analyze.height = 135;
		let raf = 0;
		let last = performance.now();
		let lastHud = 0;
		let frames = 0;
		let fpsStamp = performance.now();
		const loop = (now) => {
			const dt = Math.min(.05, (now - last) / 1e3);
			last = now;
			frames += 1;
			const rect = stage.getBoundingClientRect();
			const w = Math.max(10, rect.width);
			const h = Math.max(10, rect.height);
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const bw = Math.round(w * dpr);
			const bh = Math.round(h * dpr);
			if (view.width !== bw || view.height !== bh) {
				view.width = bw;
				view.height = bh;
			}
			vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			actx.setTransform(1, 0, 0, 1, 0, 0);
			actx.imageSmoothingEnabled = false;
			const currentMode = modeRef.current;
			if (currentMode === "table") {
				tickSim(simRef.current, dt);
				vctx.imageSmoothingEnabled = true;
				renderScene(vctx, w, h, simRef.current, "view");
				renderScene(actx, 240, 135, simRef.current, "analyze");
			} else {
				const video = videoRef.current;
				vctx.fillStyle = "#0c1114";
				vctx.fillRect(0, 0, w, h);
				actx.fillStyle = "#0c1114";
				actx.fillRect(0, 0, 240, 135);
				if (video && video.readyState >= 2) {
					drawCover(vctx, video, w, h);
					drawCover(actx, video, 240, 135);
				}
			}
			const frame = actx.getImageData(0, 0, 240, 135);
			frameRef.current = frame;
			const flagsNow = flagsRef.current;
			const stepped = stepTracker(trackerRef.current, frame, targetsRef.current, visionOf(flagsNow), dt);
			paintOverlay(vctx, w, h, stepped.tracks, trackerRef.current.mask, 48, 27, flagsNow);
			if (stepped.events.length && flagsNow.journal) {
				const t = stamp();
				for (const text of stepped.events) logRef.current = [{
					t,
					text
				}, ...logRef.current].slice(0, 12);
			}
			if (now - lastHud > 120) {
				lastHud = now;
				const red = simRef.current.cubes[0];
				const redTrack = stepped.tracks.find((track) => track.id === "red");
				const err = currentMode === "table" && redTrack && redTrack.state !== "seek" ? Math.hypot(red.x - redTrack.x, (red.y - redTrack.y) * .75) : null;
				const elapsed = now - fpsStamp;
				const fps = elapsed > 0 ? Math.round(frames * 1e3 / elapsed) : 0;
				frames = 0;
				fpsStamp = now;
				window.__skvoz = {
					err,
					fps,
					tracks: stepped.tracks.map((track) => ({
						id: track.id,
						state: track.state,
						x: track.x,
						y: track.y,
						cover: track.occluderLabel
					}))
				};
				setHud({
					tracks: stepped.tracks,
					log: logRef.current,
					err,
					carrier: carrierLabel(simRef.current, "red"),
					shuffling: simRef.current.shuffle != null,
					handDown: simRef.current.handDown
				});
			}
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	}, []);
	(0, import_react.useEffect)(() => {
		return () => stopStream(videoRef.current);
	}, []);
	function localPoint(event) {
		const rect = stageRef.current?.getBoundingClientRect();
		if (!rect || rect.width === 0 || rect.height === 0) return {
			x: .5,
			y: .5
		};
		return {
			x: (event.clientX - rect.left) / rect.width,
			y: (event.clientY - rect.top) / rect.height
		};
	}
	function onPointerDown(event) {
		if (modeRef.current !== "table") return;
		const point = localPoint(event);
		grab(simRef.current, point.x, point.y);
		event.currentTarget.setPointerCapture(event.pointerId);
	}
	function onPointerMove(event) {
		if (modeRef.current !== "table") return;
		const point = localPoint(event);
		moveDrag(simRef.current, point.x, point.y);
	}
	function onPointerUp() {
		endDrag(simRef.current);
	}
	function onSample(event) {
		if (mode !== "camera") return;
		const frame = frameRef.current;
		if (!frame) return;
		const point = localPoint(event);
		const hsv = sampleHsv(frame, point.x, point.y);
		if (!hsv || hsv.s < .22 || hsv.v < .2) {
			setSampleHint("Мало цвета. Нажмите в центр кубика, не на стол.");
			return;
		}
		setSampleHint("");
		const spec = specFromSample(`tap-${Math.round(hsv.h)}-${locks.length}`, "Захват", hsv);
		setLocks((prev) => {
			return [...prev.filter((item) => hueDist(item.h, spec.h) > 12), spec].slice(-3).map((item, index) => ({
				...item,
				label: `Объект ${index + 1}`
			}));
		});
	}
	async function enableCamera() {
		setCamError("");
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					facingMode: { ideal: "environment" },
					width: { ideal: 1280 },
					height: { ideal: 720 }
				}
			});
			const video = videoRef.current;
			if (!video) return;
			video.srcObject = stream;
			await video.play();
			resetTracker(trackerRef.current);
			setLocks([]);
			setMode("camera");
		} catch {
			setCamError("Камера не открылась. Стол уже умеет прятать кубик — можно остаться на нём.");
		}
	}
	function backToTable() {
		stopStream(videoRef.current);
		resetSim(simRef.current);
		resetTracker(trackerRef.current);
		logRef.current = [];
		setMode("table");
		setCamError("");
	}
	function addPreset(key) {
		const spec = cubeSpec(key);
		setLocks((prev) => {
			return [...prev.filter((item) => hueDist(item.h, spec.h) > 10), spec].slice(-3).map((item, index) => ({
				...item,
				id: item.id || spec.id,
				label: item.label.includes("кубик") ? item.label : `Объект ${index + 1}`
			}));
		});
	}
	function toggle(key) {
		setFlags((prev) => ({
			...prev,
			[key]: !prev[key]
		}));
	}
	const red = hud.tracks.find((track) => track.id === "red");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-screen bg-bg text-fg",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
			className: "border-b border-line",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-end sm:justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "grid size-11 shrink-0 place-items-center rounded-xl border border-phosphor text-phosphor",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scan, {
							className: "size-5",
							"aria-hidden": "true"
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs tracking-wide text-phosphor",
							children: "рентген-трекер"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-2xl font-semibold tracking-tight",
							children: "Сквозь"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "max-w-xl text-sm leading-relaxed text-muted",
							children: "Кубик не пропадает, когда его накрывают. Стакан или рука увозят его с собой — метка едет вместе с укрытием, а не замирает на последнем пикселе."
						})
					] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						"aria-pressed": mode === "table",
						onClick: backToTable,
						className: "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium " + (mode === "table" ? "border-phosphor bg-phosphor text-ink" : "border-line bg-surface text-fg"),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Crosshair, {
							className: "size-4",
							"aria-hidden": "true"
						}), "Стол"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						"aria-pressed": mode === "camera",
						onClick: () => void enableCamera(),
						className: "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium " + (mode === "camera" ? "border-phosphor bg-phosphor text-ink" : "border-line bg-surface text-fg"),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Camera, {
							className: "size-4",
							"aria-hidden": "true"
						}), "Камера"]
					})]
				})]
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
			className: "mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_20rem]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "min-w-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						ref: stageRef,
						className: "relative aspect-video w-full overflow-hidden rounded-2xl border border-line bg-surface",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
								ref: viewRef,
								className: "h-full w-full touch-none",
								"aria-label": "Стол со стаканами и рентген-меткой кубика",
								onPointerDown: mode === "camera" ? onSample : onPointerDown,
								onPointerMove,
								onPointerUp,
								onPointerCancel: onPointerUp
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
								ref: analyzeRef,
								className: "hidden",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
								ref: videoRef,
								className: "hidden",
								playsInline: true,
								muted: true
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "live-dot size-2 rounded-full bg-phosphor" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono text-xs text-phosphor",
									children: badge(hud.tracks)
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm leading-relaxed text-muted",
						children: mode === "table" ? "Тащите стаканы и контур руки. «Ладонь вниз» прячет кубик под рукой. Пока рука поднята, она только рисуется и трекер её не видит." : "Нажмите на кубик, чтобы захватить цвет. Потом накройте его стаканом или ладонью и подвигайте — метка должна уехать вместе с ними."
					}),
					camError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm text-amber",
						children: camError
					}) : null,
					sampleHint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm text-amber",
						children: sampleHint
					}) : null
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: "flex min-w-0 flex-col gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-line bg-surface p-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-mono text-xs tracking-wide text-muted",
								children: "Объекты"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-2 flex flex-col gap-2",
								children: hud.tracks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-sm text-muted",
									children: "Захват ещё не начался."
								}) : hud.tracks.map((track) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
									className: "rounded-xl bg-surface-2 px-3 py-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "flex items-center gap-2 text-sm font-medium",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "size-2.5 rounded-full " + (track.id === "yellow" ? "bg-cube-yellow" : track.id === "red" ? "bg-cube-red" : "bg-phosphor") }), track.label]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "rounded-full px-2 py-0.5 font-mono text-xs " + (track.state === "xray" ? "bg-phosphor text-ink" : track.state === "lost" ? "bg-surface text-amber" : "bg-surface text-fg"),
												children: stateLabel(track.state)
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "mt-1 text-sm text-muted",
											children: [flags.relations ? track.relation : "связь скрыта", flags.occluderType && track.occluderLabel ? ` · ${track.occluderLabel}` : ""]
										}),
										flags.chain && track.chain.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "mt-1 font-mono text-xs text-amber",
											children: track.chain.join(" → ")
										}) : null,
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "mt-2 h-1.5 overflow-hidden rounded-full bg-bg",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "h-full bg-phosphor",
												style: { width: `${Math.round(track.confidence * 100)}%` }
											})
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "mt-1 font-mono text-xs text-muted",
											children: [
												"уверенность ",
												Math.round(track.confidence * 100),
												" · ход ",
												Math.round(track.speed * 100)
											]
										})
									]
								}, track.id))
							}),
							mode === "table" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "mt-3 text-sm leading-relaxed text-muted",
								children: [
									"В симуляции красный ",
									hud.carrier,
									". Трекер это не читает — только кадр.",
									hud.err != null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-phosphor",
										children: [
											" Отклонение ",
											Math.round(hud.err * 100),
											"%."
										]
									}) : null,
									red?.state === "xray" ? " Рентген включён." : null
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 flex flex-wrap gap-2",
								children: [[
									"red",
									"yellow",
									"green",
									"blue"
								].map((key) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => addPreset(key),
									className: "min-h-11 rounded-full border border-line bg-bg px-3 text-sm text-fg",
									children: cubeSpec(key).label
								}, key)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setLocks([]),
									className: "min-h-11 rounded-full border border-line px-3 text-sm text-muted",
									children: "Сбросить захваты"
								})]
							})
						]
					}),
					mode === "table" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "flex flex-wrap gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: hud.shuffling,
								onClick: () => startShuffle(simRef.current),
								className: "inline-flex min-h-11 items-center gap-2 rounded-full bg-phosphor px-4 text-sm font-medium text-ink disabled:opacity-50",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shuffle, {
									className: "size-4",
									"aria-hidden": "true"
								}), "Тасовать"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setAllLifts(simRef.current, true),
								className: "inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUp, {
									className: "size-4",
									"aria-hidden": "true"
								}), "Поднять"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setAllLifts(simRef.current, false),
								className: "inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium",
								children: "Накрыть"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								"aria-pressed": hud.handDown,
								onClick: () => toggleHand(simRef.current),
								className: "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium " + (hud.handDown ? "border-amber bg-amber text-ink" : "border-line bg-surface text-fg"),
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Hand, {
									className: "size-4",
									"aria-hidden": "true"
								}), hud.handDown ? "Ладонь вниз" : "Ладонь вверх"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => {
									resetSim(simRef.current);
									resetTracker(trackerRef.current);
									logRef.current = [];
								},
								className: "inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, {
									className: "size-4",
									"aria-hidden": "true"
								}), "Сброс"]
							})
						]
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-line bg-surface p-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-mono text-xs tracking-wide text-muted",
								children: "Зрение, как у трекера"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-sm text-muted",
								children: "Боксы, маска, след, связь и повторный захват. Без чата."
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-2 flex flex-wrap gap-2",
								children: ASTRA_TOGGLES.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Chip, {
									on: flags[item.key],
									label: item.label,
									onClick: () => toggle(item.key)
								}, item.key))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "mt-4 font-mono text-xs tracking-wide text-muted",
								children: "Своё"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-sm text-muted",
								children: "Рентген сквозь стакан и руку, тип укрытия, ход вместе с ним, цепочка передачи и развилка."
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-2 flex flex-wrap gap-2",
								children: OWN_TOGGLES.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Chip, {
									on: flags[item.key],
									label: item.label,
									onClick: () => toggle(item.key)
								}, item.key))
							})
						]
					}),
					flags.journal ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-line bg-surface p-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
							className: "flex items-center gap-2 font-mono text-xs tracking-wide text-muted",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GitFork, {
								className: "size-3.5",
								"aria-hidden": "true"
							}), "Журнал"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
							className: "mt-2 flex max-h-36 flex-col gap-1 overflow-auto",
							children: hud.log.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
								className: "text-sm text-muted",
								children: "Пока тихо. Сейчас кубик найдут и, если накрыть, спрячут."
							}) : hud.log.map((line, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "font-mono text-xs text-fg",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-muted",
										children: line.t
									}),
									" ",
									line.text
								]
							}, `${line.t}-${index}`))
						})]
					}) : null
				]
			})]
		})]
	});
}
function Chip({ on, label, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-pressed": on,
		onClick,
		className: "min-h-11 rounded-full border px-3 text-sm font-medium " + (on ? "border-phosphor bg-phosphor text-ink" : "border-line bg-surface-2 text-muted"),
		children: label
	});
}
function drawCover(ctx, video, w, h) {
	const vw = video.videoWidth;
	const vh = video.videoHeight;
	if (!vw || !vh) return;
	const scale = Math.max(w / vw, h / vh);
	const dw = vw * scale;
	const dh = vh * scale;
	ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
}
function stopStream(video) {
	const stream = video?.srcObject;
	if (stream instanceof MediaStream) for (const track of stream.getTracks()) track.stop();
	if (video) video.srcObject = null;
}
var SplitComponent = SkvozApp;
export { SplitComponent as component };
