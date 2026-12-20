import type { TrackSnapshot } from "./tracker.ts";

export type DrawFlags = {
  boxes: boolean;
  mask: boolean;
  trail: boolean;
  overhead: boolean;
  relations: boolean;
  occluderType: boolean;
  chain: boolean;
  split: boolean;
};

const PHOS = "#3ddc97";
const AMBER = "#e2a04a";
const FG = "#e7eef2";
const MUTED = "#8ea0ae";

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function ghost(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  // Render a smooth volumetric silhouette instead of the former wireframe cube.
  // Its proportions are inferred from the track box; it is a visual prediction,
  // not a photorealistic reconstruction of fully occluded surfaces.
  ctx.save();
  ctx.translate(x, y);
  const w = s;
  const h = s * 0.78;
  ctx.fillStyle = "rgba(61,220,151,0.10)";
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.25, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.48);
  ctx.quadraticCurveTo(-w * 0.52, -h * 0.50, -w * 0.48, -h * 0.20);
  ctx.lineTo(-w * 0.43, h * 0.28);
  ctx.quadraticCurveTo(-w * 0.40, h * 0.50, -w * 0.12, h * 0.48);
  ctx.quadraticCurveTo(w * 0.36, h * 0.52, w * 0.44, h * 0.22);
  ctx.lineTo(w * 0.48, -h * 0.22);
  ctx.quadraticCurveTo(w * 0.46, -h * 0.48, w * 0.18, -h * 0.46);
  ctx.quadraticCurveTo(-w * 0.10, -h * 0.58, -w * 0.34, -h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, -h * 0.24);
  ctx.quadraticCurveTo(0, -h * 0.34, w * 0.30, -h * 0.20);
  ctx.moveTo(-w * 0.32, 0);
  ctx.quadraticCurveTo(0, h * 0.10, w * 0.32, 0);
  ctx.moveTo(-w * 0.24, h * 0.22);
  ctx.quadraticCurveTo(0, h * 0.30, w * 0.24, h * 0.20);
  ctx.stroke();
  ctx.restore();
}

function labelPlate(ctx: CanvasRenderingContext2D, x: number, y: number, lines: string[], color: string) {
  ctx.save();
  ctx.font = "600 13px Manrope, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width), 8);
  const plateH = lines.length * 16 + 10;
  ctx.fillStyle = "rgba(12,17,20,0.88)";
  roundRect(ctx, x, y, width + 14, plateH, 8);
  ctx.fill();
  ctx.fillStyle = color;
  lines.forEach((line, i) => ctx.fillText(line, x + 7, y + 18 + i * 16));
  ctx.restore();
}

export function paintOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tracks: TrackSnapshot[],
  mask: Uint8Array,
  cols: number,
  rows: number,
  flags: DrawFlags,
) {
  if (flags.mask) {
    // Smooth the low-resolution segmentation mask before compositing it on the camera.
    // This avoids the obvious block/voxel appearance while retaining actual mask geometry.
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = cols;
    maskCanvas.height = rows;
    const mctx = maskCanvas.getContext("2d");
    if (mctx) {
      const pixels = mctx.createImageData(cols, rows);
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const p = i * 4;
        pixels.data[p] = 61;
        pixels.data[p + 1] = 220;
        pixels.data[p + 2] = 151;
        pixels.data[p + 3] = 76;
      }
      mctx.putImageData(pixels, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(maskCanvas, 0, 0, w, h);
      ctx.restore();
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
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (flags.boxes) {
      // Draw the real boundary of the selected target segmentation, not a tracker rectangle.
      const targetValue = tracks.indexOf(track) + 1;
      const cellW = w / cols;
      const cellH = h / rows;
      ctx.beginPath();
      for (let my = 0; my < rows; my++) {
        for (let mx = 0; mx < cols; mx++) {
          if (mask[my * cols + mx] !== targetValue) continue;
          const left = mx * cellW, top = my * cellH;
          if (my === 0 || mask[(my - 1) * cols + mx] !== targetValue) {
            ctx.moveTo(left, top); ctx.lineTo(left + cellW, top);
          }
          if (mx === cols - 1 || mask[my * cols + mx + 1] !== targetValue) {
            ctx.moveTo(left + cellW, top); ctx.lineTo(left + cellW, top + cellH);
          }
          if (my === rows - 1 || mask[(my + 1) * cols + mx] !== targetValue) {
            ctx.moveTo(left + cellW, top + cellH); ctx.lineTo(left, top + cellH);
          }
          if (mx === 0 || mask[my * cols + mx - 1] !== targetValue) {
            ctx.moveTo(left, top + cellH); ctx.lineTo(left, top);
          }
        }
      }
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
    }

    if (track.state === "xray") {
      ghost(ctx, x, y, Math.max(34, track.w * w * 0.9), PHOS);
      if (flags.split && track.split) {
        ghost(ctx, track.split.x * w, track.split.y * h, 28, AMBER);
      }
    } else if (track.state === "lost") {
      ctx.strokeStyle = MUTED;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    const lines: string[] = [];
    if (flags.relations) lines.push(track.relation);
    else if (track.state === "xray") lines.push("скрыт");
    if (flags.occluderType && track.state === "xray" && track.occluderLabel && !flags.relations) {
      lines.push(track.occluderLabel);
    }
    if (flags.occluderType && track.state === "xray" && flags.relations) {
      lines[0] = `${track.relation} · ${Math.round(track.primaryP * 100)}%`;
    }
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
    const mw = Math.min(156, Math.max(108, w * 0.24));
    const mh = mw * 0.62;
    const x = w - mw - 10;
    const y = h - mh - 10;
    ctx.fillStyle = "rgba(12,17,20,0.88)";
    roundRect(ctx, x, y, mw, mh, 10);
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
