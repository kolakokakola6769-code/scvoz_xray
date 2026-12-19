/**
 * Browser-side COCO-SSD detector bootstrap.
 * TensorFlow.js and the model are loaded from pinned public CDN builds (Apache-2.0).
 * Detection runs locally in the browser; camera frames are not uploaded by this module.
 */
export type NeuralDetection = {
  bbox: [number, number, number, number];
  class: string;
  score: number;
};

type Model = { detect(input: HTMLCanvasElement, maxNumBoxes?: number, minScore?: number): Promise<NeuralDetection[]> };
type TfGlobals = { cocoSsd?: { load(config?: { base?: string }): Promise<Model> }; tf?: { ready?: () => Promise<void> } };

const TF_SCRIPT = "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js";
const COCO_SCRIPT = "https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js";
let loadPromise: Promise<Model> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-skvoz-src="${src}"]`);
    if (existing?.dataset.loaded === "true") { resolve(); return; }
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Не удалось загрузить ${src}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.skvozSrc = src;
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = () => { script.remove(); reject(new Error(`Не удалось загрузить ${src}`)); };
    document.head.appendChild(script);
  });
}

export function loadNeuralDetector(): Promise<Model> {
  if (!loadPromise) {
    loadPromise = (async () => {
      await loadScript(TF_SCRIPT);
      await loadScript(COCO_SCRIPT);
      const globals = window as unknown as TfGlobals;
      if (!globals.tf || !globals.cocoSsd) throw new Error("TensorFlow.js или COCO-SSD не доступны");
      await globals.tf.ready?.();
      return globals.cocoSsd.load({ base: "lite_mobilenet_v2" });
    })().catch((error) => { loadPromise = null; throw error; });
  }
  return loadPromise;
}

export async function detectObjects(model: Model, canvas: HTMLCanvasElement): Promise<NeuralDetection[]> {
  return model.detect(canvas, 12, 0.42);
}
