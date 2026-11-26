/**
 * Pure report logic for the spike — no React, no native modules — so it can be
 * tested off-device. A "trial" is: the tester typed what they were pointing at,
 * pressed Record, and the app snapshotted the last few frames' detections and
 * timings. The report is plain text meant to be pasted back for analysis.
 */

export interface Box {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
}

export interface DetectionItem {
  label: string;
  confidence: number;
  box?: Box; // in model-input pixels
}

export type Direction = "left" | "ahead" | "right";

export interface CenterPick extends DetectionItem {
  direction: Direction;
}

/**
 * "What am I pointing at" = the object in the middle of the frame, which is also
 * what Cue should announce (it is in the walking path). Rule: among boxes that
 * contain the image centre, take the smallest (a bottle on a table beats the
 * table); if none contains the centre, take the box whose centre is nearest,
 * provided it is within 20% of the frame. Direction comes from the box centre's
 * horizontal third.
 */
export function pickCenter(dets: DetectionItem[], width: number, height: number): CenterPick | null {
  const cx = width / 2;
  const cy = height / 2;
  const withBox = dets.filter((d): d is DetectionItem & { box: Box } => !!d.box);
  const area = (b: Box) => Math.max(0, b.xmax - b.xmin) * Math.max(0, b.ymax - b.ymin);
  const containing = withBox.filter((d) => d.box.xmin <= cx && cx <= d.box.xmax && d.box.ymin <= cy && cy <= d.box.ymax);
  let chosen: (DetectionItem & { box: Box }) | undefined;
  if (containing.length) {
    chosen = [...containing].sort((a, b) => area(a.box) - area(b.box) || b.confidence - a.confidence)[0];
  } else {
    const limit = 0.2 * Math.min(width, height) + 0.2 * Math.max(width, height);
    const dist = (b: Box) => Math.hypot((b.xmin + b.xmax) / 2 - cx, (b.ymin + b.ymax) / 2 - cy);
    const near = withBox.filter((d) => dist(d.box) <= limit).sort((a, b) => dist(a.box) - dist(b.box));
    chosen = near[0];
  }
  if (!chosen) return null;
  const mid = (chosen.box.xmin + chosen.box.xmax) / 2;
  const direction: Direction = mid < width / 3 ? "left" : mid > (2 * width) / 3 ? "right" : "ahead";
  return { ...chosen, direction };
}

export interface FrameSample {
  top: DetectionItem[]; // already sorted, highest confidence first (top 3)
  captureMs: number; // the shutter: takePictureAsync duration
  decodeMs: number;
  detectMs: number;
  photoW: number;
  photoH: number;
  modelW: number;
  modelH: number;
  exifOrientation?: number;
  decodedW?: number; // what the JPEG actually decoded to (can differ from what the camera reports)
  decodedH?: number;
  rotation?: number; // degrees clockwise applied before the model
  center?: CenterPick | null; // object in the middle of the frame
}

export interface Trial {
  at: string; // ISO timestamp
  shown: string; // what the tester says they pointed at
  modelKey: string;
  modelLabel: string;
  rotateFix: boolean;
  rotationMode?: string; // "auto" | "0" | "90" | "180" | "270"
  requestedSize: string; // "640x480" | "full"
  frames: FrameSample[]; // the last (up to 5) frames before Record was pressed
}

export interface SessionInfo {
  device: string;
  android: string;
  shutter: "silent" | "audible click" | "not recorded";
  batteryStartPct: number | null;
  batteryNowPct: number | null;
  threshold: number;
  availableSizes: string[];
}

// Rough synonyms so "human" / "fridge" / "sofa" typed by a person still match COCO's names.
const SYNONYMS: Record<string, string[]> = {
  person: ["human", "man", "woman", "boy", "girl", "people", "child", "face"],
  tv: ["television", "monitor", "screen"],
  "dining table": ["table", "desk"],
  "cell phone": ["phone", "mobile", "smartphone"],
  couch: ["sofa"],
  refrigerator: ["fridge"],
  laptop: ["notebook", "computer"],
  "potted plant": ["plant"],
  "wine glass": ["glass"],
  book: ["books"],
  bottle: ["water bottle"],
  cup: ["mug"],
  "teddy bear": ["teddy"],
  "hair drier": ["hair dryer"],
};

const norm = (s: string) => s.trim().toLowerCase().replace(/[_-]+/g, " ");

/** All the names a typed word could go by: itself, its synonyms, and any label it is a synonym of. */
function expand(word: string): string[] {
  const out = new Set([word]);
  for (const [key, syns] of Object.entries(SYNONYMS)) {
    if (key === word || syns.includes(word)) {
      out.add(key);
      syns.forEach((x) => out.add(x));
    }
  }
  return [...out];
}

/**
 * True when what the tester typed plausibly names the detected label. Works for
 * both a detector's class name ("dining table") and a VLM's free-text answer
 * ("a white washing machine"): substring match either way, over synonyms.
 */
export function matchesLabel(shown: string, label: string): boolean {
  const a = norm(shown);
  const b = norm(label);
  if (!a || !b) return false;
  const as = expand(a);
  const bs = expand(b);
  return as.some((x) => bs.some((y) => x === y || y.includes(x) || x.includes(y)));
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((p, c) => p + c, 0) / xs.length : 0);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const pct = (c: number) => `${Math.round(c * 100)}%`;
const ms = (n: number) => `${Math.round(n)}ms`;

export interface TrialResult {
  frames: number;
  top1Frames: number;
  top3Frames: number;
  centerFrames: number;
  avgCapture: number;
  avgDecode: number;
  avgDetect: number;
  lastTop: DetectionItem[];
}

export function evaluateTrial(t: Trial): TrialResult {
  const frames = t.frames;
  return {
    frames: frames.length,
    top1Frames: frames.filter((f) => f.top[0] && matchesLabel(t.shown, f.top[0].label)).length,
    top3Frames: frames.filter((f) => f.top.some((d) => matchesLabel(t.shown, d.label))).length,
    centerFrames: frames.filter((f) => f.center && matchesLabel(t.shown, f.center.label)).length,
    avgCapture: mean(frames.map((f) => f.captureMs)),
    avgDecode: mean(frames.map((f) => f.decodeMs)),
    avgDetect: mean(frames.map((f) => f.detectMs)),
    lastTop: frames[frames.length - 1]?.top ?? [],
  };
}

const rotLabel = (t: Trial) => (t.rotationMode ? `rotation ${t.rotationMode}` : `rotate ${t.rotateFix ? "ON" : "OFF"}`);

const fmtTop = (top: DetectionItem[]) =>
  top.length ? top.map((d) => `${d.label} ${pct(d.confidence)}`).join(", ") : "nothing detected";

export function buildReport(trials: Trial[], info: SessionInfo, now = new Date()): string {
  const lines: string[] = [];
  lines.push("CUE PERCEPTION SPIKE REPORT");
  lines.push(`generated: ${now.toISOString()}`);
  lines.push(`device: ${info.device} | Android ${info.android}`);
  lines.push(`shutter sound: ${info.shutter} (shutterSound:false, skipProcessing:true)`);
  lines.push(`battery: ${info.batteryStartPct ?? "?"}% at first Start -> ${info.batteryNowPct ?? "?"}% now`);
  lines.push(`confidence threshold used for every model: ${info.threshold}`);
  lines.push(`camera sizes offered by phone: ${info.availableSizes.join(", ") || "unknown"}`);
  lines.push(`trials: ${trials.length}`);
  lines.push("");

  // Per-setup summary (model + rotate + size), so models and settings can be compared directly.
  const groups = new Map<string, Trial[]>();
  for (const t of trials) {
    const key = `${t.modelLabel} | ${rotLabel(t)} | requested ${t.requestedSize}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  lines.push("SUMMARY BY SETUP (frame-level; auto-match is a rough text match, see notes)");
  for (const [key, ts] of groups) {
    const r = ts.map(evaluateTrial);
    const frames = r.reduce((p, c) => p + c.frames, 0);
    const top1 = r.reduce((p, c) => p + c.top1Frames, 0);
    const top3 = r.reduce((p, c) => p + c.top3Frames, 0);
    const ctr = r.reduce((p, c) => p + c.centerFrames, 0);
    const cap = mean(r.map((x) => x.avgCapture));
    const dec = mean(r.map((x) => x.avgDecode));
    const det = mean(r.map((x) => x.avgDetect));
    lines.push(
      `- ${key}: ${plural(ts.length, "object")}, ${plural(frames, "frame")} | top-1 right ${top1}/${frames}` +
        ` (${frames ? Math.round((top1 / frames) * 100) : 0}%) | right label in top-3 ${top3}/${frames}` +
        ` (${frames ? Math.round((top3 / frames) * 100) : 0}%) | CENTRE object right ${ctr}/${frames}` +
        ` (${frames ? Math.round((ctr / frames) * 100) : 0}%) | shutter ${ms(cap)}, decode ${ms(dec)}, detect ${ms(det)},` +
        ` total ${ms(cap + dec + det)}`,
    );
  }
  lines.push("");

  lines.push("TRIALS");
  trials.forEach((t, i) => {
    const r = evaluateTrial(t);
    const f = t.frames[t.frames.length - 1];
    lines.push(
      `#${i + 1} shown: "${t.shown}" | ${t.modelLabel} | ${rotLabel(t)} | requested ${t.requestedSize}`,
    );
    lines.push(`    last frame top-3: ${fmtTop(r.lastTop)}`);
    lines.push(
      `    last frame centre object: ${f?.center ? `${f.center.label} ${pct(f.center.confidence)} (${f.center.direction})` : "none"}`,
    );
    lines.push(
      `    over ${plural(r.frames, "frame")}: top-1 matched ${r.top1Frames}/${r.frames}, in top-3 ${r.top3Frames}/${r.frames}, centre object matched ${r.centerFrames}/${r.frames}`,
    );
    lines.push(
      `    shutter ${ms(r.avgCapture)}, decode ${ms(r.avgDecode)}, detect ${ms(r.avgDetect)}` +
        (f
          ? ` | camera said ${f.photoW}x${f.photoH} (EXIF ${f.exifOrientation ?? "?"}), decoded ${f.decodedW ?? "?"}x${f.decodedH ?? "?"},` +
            ` rotated ${f.rotation ?? "?"}°, model saw ${f.modelW}x${f.modelH}`
          : ""),
    );
  });
  lines.push("");
  lines.push("NOTES");
  lines.push("- 'shown' is typed by the tester; auto-match = case-insensitive text match plus a few synonyms (human=person, fridge=refrigerator, ...).");
  lines.push("- Objects outside the model's 80 COCO classes (door, washing machine, fan, wall, pole, stairs) can never auto-match.");
  lines.push("- 'centre object' = the detected box covering the middle of the frame (smallest one if several), i.e. what Cue would announce; top-1 often names another object in view (the table under the bottle).");
  lines.push("- 'shutter' = time takePictureAsync took. 'decode' = JPEG to pixels. 'detect' = model inference.");
  return lines.join("\n");
}
