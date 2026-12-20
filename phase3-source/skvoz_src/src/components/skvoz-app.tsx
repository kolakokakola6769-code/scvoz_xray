import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUp,
  Camera,
  Crosshair,
  GitFork,
  Hand,
  RotateCcw,
  Scan,
  Shuffle,
} from "lucide-react";
import {
  cubeSpec,
  hueDist,
  specFromSample,
  type CubeKey,
  type TargetSpec,
} from "@/lib/vision/color";
import { paintOverlay, type DrawFlags } from "@/lib/vision/overlay";
import { hasUsableAppearanceMask } from "@/lib/vision/appearance";
import { detectObjects, loadNeuralDetector, type NeuralDetection } from "@/lib/vision/neural-detector";
import {
  carrierLabel,
  createSim,
  endDrag,
  grab,
  moveDrag,
  renderScene,
  resetSim,
  setAllLifts,
  startShuffle,
  tickSim,
  toggleHand,
  type Sim,
} from "@/lib/vision/sim";
import {
  createTracker,
  resetTracker,
  sampleHsv,
  stepTracker,
  type Frame,
  type TrackSnapshot,
  type Tracker,
  type VisionFlags,
} from "@/lib/vision/tracker";

type Mode = "table" | "camera";

type UiFlags = VisionFlags & DrawFlags & { journal: boolean };

const DEFAULT_FLAGS: UiFlags = {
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
  journal: true,
};

const ASTRA_TOGGLES: { key: keyof UiFlags; label: string }[] = [
  { key: "boxes", label: "Боксы" },
  { key: "mask", label: "Маска" },
  { key: "reid", label: "Реидентификация" },
  { key: "partial", label: "Перекрытие" },
  { key: "trail", label: "След" },
  { key: "overhead", label: "Вид сверху" },
  { key: "relations", label: "Связь" },
];

const OWN_TOGGLES: { key: keyof UiFlags; label: string }[] = [
  { key: "xray", label: "Рентген" },
  { key: "occluderType", label: "Тип укрытия" },
  { key: "inherit", label: "Наследование" },
  { key: "chain", label: "Цепочка" },
  { key: "split", label: "Развилка" },
  { key: "journal", label: "Журнал" },
];

const TABLE_TARGETS = [cubeSpec("red"), cubeSpec("yellow")];

declare global {
  interface Window {
    __skvoz?: {
      err: number | null;
      fps: number;
      tracks: { id: string; state: string; x: number; y: number; cover: string }[];
    };
  }
}

type LogLine = { t: string; text: string };

type Hud = {
  tracks: TrackSnapshot[];
  log: LogLine[];
  err: number | null;
  carrier: string;
  shuffling: boolean;
  handDown: boolean;
};

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function visionOf(flags: UiFlags): VisionFlags {
  return {
    reid: flags.reid,
    partial: flags.partial,
    inherit: flags.inherit,
    split: flags.split,
    xray: flags.xray,
  };
}

function badge(tracks: TrackSnapshot[]) {
  const red = tracks.find((t) => t.id === "red") ?? tracks[0];
  if (!red || red.state === "seek") return "Поиск";
  if (red.state === "xray") return `Рентген · ${red.occluderLabel || "укрытие"}`;
  if (red.state === "partial") return "Частично закрыт";
  if (red.state === "lost") return "Потерян";
  return "На столе";
}

function stateLabel(state: TrackSnapshot["state"]) {
  if (state === "xray") return "рентген";
  if (state === "partial") return "перекрытие";
  if (state === "visible") return "виден";
  if (state === "lost") return "потерян";
  return "поиск";
}

export function SkvozApp() {
  const rawViewRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const analyzeRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const simRef = useRef<Sim>(createSim());
  const trackerRef = useRef<Tracker>(createTracker());
  // Per-target appearance cache: stores an alpha-masked crop captured while the target is visible.
  const appearanceRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const neuralModelRef = useRef<Awaited<ReturnType<typeof loadNeuralDetector>> | null>(null);
  const neuralDetectionsRef = useRef<NeuralDetection[]>([]);
  const neuralBusyRef = useRef(false);
  const frameRef = useRef<Frame | null>(null);
  const modeRef = useRef<Mode>("table");
  const flagsRef = useRef<UiFlags>(DEFAULT_FLAGS);
  const targetsRef = useRef<TargetSpec[]>(TABLE_TARGETS);
  const logRef = useRef<LogLine[]>([]);

  const [mode, setMode] = useState<Mode>("camera");
  const [flags, setFlags] = useState<UiFlags>(DEFAULT_FLAGS);
  const [locks, setLocks] = useState<TargetSpec[]>([]);
  const [camError, setCamError] = useState("");
  const [sampleHint, setSampleHint] = useState("");
  const [neuralStatus, setNeuralStatus] = useState("Нейросеть загружается…");
  const [hud, setHud] = useState<Hud>({
    tracks: [],
    log: [],
    err: null,
    carrier: "на столе",
    shuffling: false,
    handDown: false,
  });

  flagsRef.current = flags;
  modeRef.current = mode;
  targetsRef.current = mode === "table" ? TABLE_TARGETS : locks;

  useEffect(() => {
    const rawView = rawViewRef.current;
    const raw = rawView?.getContext("2d");
    const view = viewRef.current;
    const analyze = analyzeRef.current;
    const stage = stageRef.current;
    if (!rawView || !raw || !view || !analyze || !stage) return;
    const vctx = view.getContext("2d");
    const actx = analyze.getContext("2d", { willReadFrequently: true });
    if (!vctx || !actx) return;
    analyze.width = 240;
    analyze.height = 135;
    // Reuse mask canvases across animation frames to avoid per-frame allocations.
    const lowMaskCanvas = document.createElement("canvas");
    lowMaskCanvas.width = 48;
    lowMaskCanvas.height = 27;
    const lowMaskCtx = lowMaskCanvas.getContext("2d");
    const cropMaskCanvas = document.createElement("canvas");

    let raf = 0;
    let last = performance.now();
    let lastPaintAt = 0;
    let lastHud = 0;
    let frames = 0;
    let fpsStamp = performance.now();
    let lastNeuralAt = 0;

    const loop = (now: number) => {
      // Cap the full camera + vision pipeline to a stable 30 FPS. RAF can run
      // at 60/120 Hz, but repeatedly scanning/matching every refresh overloaded phones.
      if (now - lastPaintAt < 33) {
        raf = requestAnimationFrame(loop);
        return;
      }
      lastPaintAt = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frames += 1;
      const rect = stage.getBoundingClientRect();
      const w = Math.max(10, rect.width / 2);
      const h = Math.max(10, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (view.width !== bw || view.height !== bh) {
        view.width = bw;
        view.height = bh;
      }
      if (rawView.width !== bw || rawView.height !== bh) {
        rawView.width = bw;
        rawView.height = bh;
      }
      raw.setTransform(dpr, 0, 0, dpr, 0, 0);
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
        raw.fillStyle = "#0c1114";
        raw.fillRect(0, 0, w, h);
        actx.fillStyle = "#0c1114";
        actx.fillRect(0, 0, 240, 135);
        if (video && video.readyState >= 2) {
          drawCover(raw, video, w, h);
          drawCover(vctx, video, w, h);
          drawCover(actx, video, 240, 135);
        }
      }

      if (currentMode === "camera" && neuralModelRef.current && !neuralBusyRef.current && now - lastNeuralAt >= 420) {
        lastNeuralAt = now;
        neuralBusyRef.current = true;
        void detectObjects(neuralModelRef.current, analyze).then((detections) => {
          neuralDetectionsRef.current = detections;
        }).catch(() => {
          neuralDetectionsRef.current = [];
        }).finally(() => { neuralBusyRef.current = false; });
      }

      const frame = actx.getImageData(0, 0, 240, 135);
      frameRef.current = frame;
      const flagsNow = flagsRef.current;
      const stepped = stepTracker(
        trackerRef.current,
        frame,
        targetsRef.current,
        visionOf(flagsNow),
        dt,
      );

      // Keep the best recent fully visible appearance for each selected target.
      // Partial views must never replace a complete cached cutout with a fragment.
      const targetSpecs = targetsRef.current;
      const viewPixelsW = view.width;
      const viewPixelsH = view.height;
      const maskCells = trackerRef.current.mask;
      for (const track of stepped.tracks) {
        const targetIndex = targetSpecs.findIndex((spec) => spec.id === track.id);
        if (!hasUsableAppearanceMask(track.state, maskCells, targetIndex)) continue;

        const left = Math.max(0, Math.floor((track.x - track.w * 0.62) * viewPixelsW));
        const top = Math.max(0, Math.floor((track.y - track.h * 0.62) * viewPixelsH));
        const right = Math.min(viewPixelsW, Math.ceil((track.x + track.w * 0.62) * viewPixelsW));
        const bottom = Math.min(viewPixelsH, Math.ceil((track.y + track.h * 0.62) * viewPixelsH));
        const cropW = right - left;
        const cropH = bottom - top;
        if (cropW < 6 || cropH < 6) continue;

        let cache = appearanceRef.current.get(track.id);
        if (!cache) {
          cache = document.createElement("canvas");
          appearanceRef.current.set(track.id, cache);
        }
        cache.width = cropW;
        cache.height = cropH;
        const cacheCtx = cache.getContext("2d");
        if (!cacheCtx) continue;
        cacheCtx.clearRect(0, 0, cropW, cropH);
        cacheCtx.drawImage(view, left, top, cropW, cropH, 0, 0, cropW, cropH);

        // Convert the target's 48×27 mask into a crop-sized alpha mask.
        if (!lowMaskCtx) continue;
        cropMaskCanvas.width = cropW;
        cropMaskCanvas.height = cropH;
        const cropMaskCtx = cropMaskCanvas.getContext("2d");
        if (!cropMaskCtx) continue;

        const maskImage = lowMaskCtx.createImageData(48, 27);
        for (let i = 0; i < maskCells.length; i++) {
          if (maskCells[i] !== targetIndex + 1) continue;
          const pixel = i * 4;
          maskImage.data[pixel] = 255;
          maskImage.data[pixel + 1] = 255;
          maskImage.data[pixel + 2] = 255;
          maskImage.data[pixel + 3] = 255;
        }
        lowMaskCtx.putImageData(maskImage, 0, 0);
        cropMaskCtx.imageSmoothingEnabled = true;
        cropMaskCtx.imageSmoothingQuality = "high";
        cropMaskCtx.drawImage(
          lowMaskCanvas,
          (left / viewPixelsW) * 48,
          (top / viewPixelsH) * 27,
          (cropW / viewPixelsW) * 48,
          (cropH / viewPixelsH) * 27,
          0,
          0,
          cropW,
          cropH,
        );
        cacheCtx.globalCompositeOperation = "destination-in";
        cacheCtx.drawImage(cropMaskCanvas, 0, 0);
        cacheCtx.globalCompositeOperation = "source-over";
      }

      paintOverlay(vctx, w, h, stepped.tracks, trackerRef.current.mask, 48, 27, flagsNow);
      // Re-render cached object cutouts at the tracked/predicted position while X-Ray is active.
      for (const track of stepped.tracks) {
        if (track.state !== "xray" && track.state !== "lost") continue;
        const cached = appearanceRef.current.get(track.id);
        if (!cached || cached.width < 2 || cached.height < 2) continue;
        const destW = Math.max(20, track.w * w * 1.24);
        const destH = Math.max(20, track.h * h * 1.24);
        vctx.save();
        vctx.globalAlpha = track.state === "xray" ? Math.max(0.35, track.confidence) : 0.28;
        vctx.imageSmoothingEnabled = true;
        vctx.imageSmoothingQuality = "high";
        vctx.drawImage(cached, track.x * w - destW / 2, track.y * h - destH / 2, destW, destH);
        vctx.restore();
      }

      if (stepped.events.length && flagsNow.journal) {
        const t = stamp();
        for (const text of stepped.events) logRef.current = [{ t, text }, ...logRef.current].slice(0, 12);
      }

      if (now - lastHud > 120) {
        lastHud = now;
        const red = simRef.current.cubes[0];
        const redTrack = stepped.tracks.find((track) => track.id === "red");
        const err =
          currentMode === "table" && redTrack && redTrack.state !== "seek"
            ? Math.hypot(red.x - redTrack.x, (red.y - redTrack.y) * 0.75)
            : null;
        const elapsed = now - fpsStamp;
        const fps = elapsed > 0 ? Math.round((frames * 1000) / elapsed) : 0;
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
            cover: track.occluderLabel,
          })),
        };
        setHud({
          tracks: stepped.tracks,
          log: logRef.current,
          err,
          carrier: carrierLabel(simRef.current, "red"),
          shuffling: simRef.current.shuffle != null,
          handDown: simRef.current.handDown,
        });
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    let active = true;
    void loadNeuralDetector().then((model) => {
      if (!active) return;
      neuralModelRef.current = model;
      setNeuralStatus("Нейросеть COCO-SSD готова");
    }).catch(() => {
      if (active) setNeuralStatus("Нейросеть недоступна: проверьте интернет; цветовой захват остаётся доступен");
    });
    return () => { active = false; stopStream(videoRef.current); };
  }, []);

  function localPoint(event: { clientX: number; clientY: number }) {
    const rect = (event as PointerEvent<HTMLCanvasElement>).currentTarget.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (modeRef.current !== "table") return;
    const point = localPoint(event);
    grab(simRef.current, point.x, point.y);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (modeRef.current !== "table") return;
    const point = localPoint(event);
    moveDrag(simRef.current, point.x, point.y);
  }

  function onPointerUp() {
    endDrag(simRef.current);
  }

  function onSample(event: PointerEvent<HTMLCanvasElement>) {
    if (mode !== "camera") return;
    const frame = frameRef.current;
    if (!frame) return;
    const point = localPoint(event);
    const hsv = sampleHsv(frame, point.x, point.y);
    const px = point.x * 240;
    const py = point.y * 135;
    const neuralHit = neuralDetectionsRef.current
      .filter((detection) => detection.score >= 0.42 && px >= detection.bbox[0] && py >= detection.bbox[1] && px <= detection.bbox[0] + detection.bbox[2] && py <= detection.bbox[1] + detection.bbox[3])
      .sort((a, b) => b.score - a.score)[0];
    if (!hsv) {
      setSampleHint("Не удалось считать точку. Нажмите ещё раз на объект.");
      return;
    }
    setSampleHint("");
    appearanceRef.current.clear();
    const neuralLabel = neuralHit ? `${neuralHit.class} · ${Math.round(neuralHit.score * 100)}%` : "Выбранный объект";
    const spec = specFromSample(`tap-${Math.round(hsv.h)}-${locks.length}`, neuralLabel, hsv);
    setLocks((prev) => {
      const next = [...prev.filter((item) => hueDist(item.h, spec.h) > 12), spec].slice(-3);
      return next.map((item, index) => ({ ...item, label: `Объект ${index + 1}` }));
    });
  }

  async function enableCamera() {
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      resetTracker(trackerRef.current);
      appearanceRef.current.clear();
      setLocks([]);
      setMode("camera");
    } catch {
      setCamError("Камера не открылась. Проверь разрешение на использование камеры в настройках телефона.");
    }
  }

  function backToTable() {
    stopStream(videoRef.current);
    resetSim(simRef.current);
    resetTracker(trackerRef.current);
    appearanceRef.current.clear();
    logRef.current = [];
    setMode("table");
    setCamError("");
  }

  function addPreset(key: CubeKey) {
    appearanceRef.current.clear();
    const spec = cubeSpec(key);
    setLocks((prev) => {
      const next = [...prev.filter((item) => hueDist(item.h, spec.h) > 10), spec].slice(-3);
      return next.map((item, index) => ({ ...item, id: item.id || spec.id, label: item.label.includes("кубик") ? item.label : `Объект ${index + 1}` }));
    });
  }

  function toggle(key: keyof UiFlags) {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const red = hud.tracks.find((track) => track.id === "red");

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-phosphor text-phosphor">
              <Scan className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-xs tracking-wide text-phosphor">рентген-трекер</p>
              <h1 className="text-2xl font-semibold tracking-tight">Сквозь</h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted">
                Кубик не пропадает, когда его накрывают. Стакан или рука увозят его с собой — метка едет
                вместе с укрытием, а не замирает на последнем пикселе.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={mode === "camera"}
              onClick={() => void enableCamera()}
              className={
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium " +
                (mode === "camera"
                  ? "border-phosphor bg-phosphor text-ink"
                  : "border-line bg-surface text-fg")
              }
            >
              <Camera className="size-4" aria-hidden="true" />
              Камера
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0">
          <div
            ref={stageRef}
            className="relative grid aspect-video w-full grid-cols-2 overflow-hidden rounded-2xl border border-line bg-surface"
          >
            <canvas
              ref={rawViewRef}
              className="h-full w-full touch-none border-r border-line"
              aria-label="Обычная камера — нажмите на объект для выбора"
              onPointerDown={onSample}
            />
            <canvas
              ref={viewRef}
              className="h-full w-full touch-none"
              aria-label="Обработанная камера — выбранные объекты с рентген-обводкой"
              onPointerDown={onSample}
            />
            <canvas ref={analyzeRef} className="hidden" aria-hidden="true" />
            <video ref={videoRef} className="hidden" playsInline muted />
            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5">
              <span className="live-dot size-2 rounded-full bg-phosphor" />
              <span className="font-mono text-xs text-phosphor">{badge(hud.tracks)}</span>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {mode === "table"
              ? "Тащите стаканы и контур руки. «Ладонь вниз» прячет кубик под рукой. Пока рука поднята, она только рисуется и трекер её не видит."
              : "Нажмите на кубик, чтобы захватить цвет. Потом накройте его стаканом или ладонью и подвигайте — метка должна уехать вместе с ними."}
          </p>
          {camError ? <p className="mt-2 text-sm text-amber">{camError}</p> : null}
          {sampleHint ? <p className="mt-2 text-sm text-amber">{sampleHint}</p> : null}
          {mode === "camera" ? <p className="mt-2 text-xs text-muted">{neuralStatus}. Детекции: {neuralDetectionsRef.current.length}</p> : null}
        </section>

        <aside className="flex min-w-0 flex-col gap-3">
          <section className="rounded-2xl border border-line bg-surface p-3">
            <h2 className="font-mono text-xs tracking-wide text-muted">Объекты</h2>
            <div className="mt-2 flex flex-col gap-2">
              {hud.tracks.length === 0 ? (
                <p className="text-sm text-muted">Захват ещё не начался.</p>
              ) : (
                hud.tracks.map((track) => (
                  <article key={track.id} className="rounded-xl bg-surface-2 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <span
                          className={
                            "size-2.5 rounded-full " +
                            (track.id === "yellow"
                              ? "bg-cube-yellow"
                              : track.id === "red"
                                ? "bg-cube-red"
                                : "bg-phosphor")
                          }
                        />
                        {track.label}
                      </p>
                      <span
                        className={
                          "rounded-full px-2 py-0.5 font-mono text-xs " +
                          (track.state === "xray"
                            ? "bg-phosphor text-ink"
                            : track.state === "lost"
                              ? "bg-surface text-amber"
                              : "bg-surface text-fg")
                        }
                      >
                        {stateLabel(track.state)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {flags.relations
                        ? track.relation
                        : flags.occluderType && track.occluderLabel
                          ? track.occluderLabel
                          : "связь скрыта"}
                    </p>
                    {flags.chain && track.chain.length > 0 ? (
                      <p className="mt-1 font-mono text-xs text-amber">{track.chain.join(" → ")}</p>
                    ) : null}
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg">
                      <div
                        className="h-full bg-phosphor"
                        style={{ width: `${Math.round(track.confidence * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 font-mono text-xs text-muted">
                      уверенность {Math.round(track.confidence * 100)} · ход {Math.round(track.speed * 100)}
                    </p>
                  </article>
                ))
              )}
            </div>
            {mode === "table" ? (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                В симуляции красный {hud.carrier}. Трекер это не читает — только кадр.
                {hud.err != null ? (
                  <span className="text-phosphor"> Отклонение {Math.round(hud.err * 100)}%.</span>
                ) : null}
                {red?.state === "xray" ? " Рентген включён." : null}
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {(["red", "yellow", "green", "blue"] as CubeKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => addPreset(key)}
                    className="min-h-11 rounded-full border border-line bg-bg px-3 text-sm text-fg"
                  >
                    {cubeSpec(key).label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { appearanceRef.current.clear(); setLocks([]); }}
                  className="min-h-11 rounded-full border border-line px-3 text-sm text-muted"
                >
                  Сбросить захваты
                </button>
              </div>
            )}
          </section>

          {mode === "table" ? (
            <section className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={hud.shuffling}
                onClick={() => startShuffle(simRef.current)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-phosphor px-4 text-sm font-medium text-ink disabled:opacity-50"
              >
                <Shuffle className="size-4" aria-hidden="true" />
                Тасовать
              </button>
              <button
                type="button"
                onClick={() => setAllLifts(simRef.current, true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium"
              >
                <ArrowUp className="size-4" aria-hidden="true" />
                Поднять
              </button>
              <button
                type="button"
                onClick={() => setAllLifts(simRef.current, false)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium"
              >
                Накрыть
              </button>
              <button
                type="button"
                aria-pressed={hud.handDown}
                onClick={() => toggleHand(simRef.current)}
                className={
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium " +
                  (hud.handDown ? "border-amber bg-amber text-ink" : "border-line bg-surface text-fg")
                }
              >
                <Hand className="size-4" aria-hidden="true" />
                {hud.handDown ? "Ладонь вниз" : "Ладонь вверх"}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSim(simRef.current);
                  resetTracker(trackerRef.current);
                  logRef.current = [];
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Сброс
              </button>
            </section>
          ) : null}

          <section className="rounded-2xl border border-line bg-surface p-3">
            <h2 className="font-mono text-xs tracking-wide text-muted">Зрение, как у трекера</h2>
            <p className="mt-1 text-sm text-muted">Боксы, маска, след, связь и повторный захват. Без чата.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ASTRA_TOGGLES.map((item) => (
                <Chip key={item.key} on={flags[item.key]} label={item.label} onClick={() => toggle(item.key)} />
              ))}
            </div>
            <h2 className="mt-4 font-mono text-xs tracking-wide text-muted">Своё</h2>
            <p className="mt-1 text-sm text-muted">
              Рентген сквозь стакан и руку, тип укрытия, ход вместе с ним, цепочка передачи и развилка.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {OWN_TOGGLES.map((item) => (
                <Chip key={item.key} on={flags[item.key]} label={item.label} onClick={() => toggle(item.key)} />
              ))}
            </div>
          </section>

          {flags.journal ? (
            <section className="rounded-2xl border border-line bg-surface p-3">
              <h2 className="flex items-center gap-2 font-mono text-xs tracking-wide text-muted">
                <GitFork className="size-3.5" aria-hidden="true" />
                Журнал
              </h2>
              <ol className="mt-2 flex max-h-36 flex-col gap-1 overflow-auto">
                {hud.log.length === 0 ? (
                  <li className="text-sm text-muted">Пока тихо. Сейчас кубик найдут и, если накрыть, спрячут.</li>
                ) : (
                  hud.log.map((line, index) => (
                    <li key={`${line.t}-${index}`} className="font-mono text-xs text-fg">
                      <span className="text-muted">{line.t}</span> {line.text}
                    </li>
                  ))
                )}
              </ol>
            </section>
          ) : null}
        </aside>
      </main>
    </div>
  );
}

function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={
        "min-h-11 rounded-full border px-3 text-sm font-medium " +
        (on ? "border-phosphor bg-phosphor text-ink" : "border-line bg-surface-2 text-muted")
      }
    >
      {label}
    </button>
  );
}

function drawCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, w: number, h: number) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function stopStream(video: HTMLVideoElement | null) {
  const stream = video?.srcObject;
  if (stream instanceof MediaStream) {
    for (const track of stream.getTracks()) track.stop();
  }
  if (video) video.srcObject = null;
}
