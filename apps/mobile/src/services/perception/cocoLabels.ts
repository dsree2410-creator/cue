// P6/P8 (docs/perception-research.md §5): the class table, rebuilt against
// the real label list RF-DETR Nano ships with in react-native-executorch
// 0.10.4 (`COCO_CLASSES` — 80 COCO classes plus "background"/"N/A" padding).
// A raw model label is never spoken: every label goes through this table,
// which gives it a spoken name and says whether it is a walking hazard.
//
// `hazard: true` → always a walking hazard: spoken as a live "Obstacle
// Ahead" alert wherever it is in view.
// `hazard: false` → an everyday object: spoken only when it is in the
// walking path and close (PATH_RULE in obstacles.ts), e.g. a bag on the
// floor straight ahead. Anywhere else it is silent and only named when the
// user asks what is in front of them (the swipe gesture). Kitchenware, food
// and small electronics are in view constantly indoors; alerting on them
// wherever they are would bury the alerts that matter.

//
// Sizes: a typical real-world height and width (seen from the front), in
// metres, used to estimate distance from how big the box is (see
// geometry.ts). They are typical, not exact: a "chair" can be 0.45 m or
// 1.2 m tall, and the estimate is only as good as this guess. Tune them
// against measured distances on the phone.

export interface CocoClassInfo {
  /** Sentence-initial spoken name, e.g. "Table" for "dining table". */
  spoken: string;
  hazard: boolean;
  /** Typical height, metres. */
  heightM: number;
  /** Typical width seen from the front, metres. */
  widthM: number;
}

const h = (spoken: string, heightM: number, widthM: number): CocoClassInfo => ({ spoken, hazard: true, heightM, widthM });
const n = (spoken: string, heightM: number, widthM: number): CocoClassInfo => ({ spoken, hazard: false, heightM, widthM });

export const COCO_CLASS_TABLE: Record<string, CocoClassInfo> = {
  // People and animals that share a pavement.
  person: h("Person", 1.7, 0.5),
  dog: h("Dog", 0.55, 0.7),
  cat: h("Cat", 0.3, 0.4),
  cow: h("Cow", 1.4, 2.0),
  horse: h("Horse", 1.6, 2.0),
  sheep: h("Sheep", 0.9, 1.1),
  elephant: h("Elephant", 3.0, 4.0),
  bird: n("Bird", 0.2, 0.2),
  bear: n("Bear", 1.0, 1.5),
  zebra: n("Zebra", 1.4, 2.0),
  giraffe: n("Giraffe", 4.5, 3.0),

  // Vehicles.
  bicycle: h("Bicycle", 1.0, 1.7),
  car: h("Car", 1.5, 4.3),
  motorcycle: h("Motorbike", 1.1, 2.0),
  bus: h("Bus", 3.0, 11.0),
  truck: h("Truck", 3.0, 7.0),
  train: h("Train", 3.8, 20.0),
  airplane: n("Aeroplane", 4.0, 30.0),
  boat: n("Boat", 1.5, 5.0),

  // Street furniture.
  "fire hydrant": h("Fire hydrant", 0.75, 0.4),
  "stop sign": h("Stop sign", 0.75, 0.75),
  "parking meter": h("Parking meter", 1.4, 0.3),
  bench: h("Bench", 0.85, 1.5),
  "traffic light": n("Traffic light", 1.0, 0.35),

  // Furniture and large things on the floor.
  chair: h("Chair", 0.9, 0.5),
  couch: h("Sofa", 0.85, 2.0),
  bed: h("Bed", 0.6, 1.4),
  "dining table": h("Table", 0.75, 1.4),
  toilet: h("Toilet", 0.75, 0.4),
  "potted plant": h("Plant", 0.6, 0.4),
  suitcase: h("Suitcase", 0.65, 0.45),
  refrigerator: h("Fridge", 1.75, 0.7),

  // Named on request only.
  backpack: n("Backpack", 0.45, 0.3),
  umbrella: n("Umbrella", 0.9, 1.0),
  handbag: n("Handbag", 0.3, 0.35),
  tie: n("Tie", 0.45, 0.08),
  frisbee: n("Frisbee", 0.25, 0.25),
  skis: n("Skis", 1.7, 0.2),
  snowboard: n("Snowboard", 1.5, 0.3),
  "sports ball": n("Ball", 0.22, 0.22),
  kite: n("Kite", 0.8, 0.8),
  "baseball bat": n("Bat", 0.85, 0.07),
  "baseball glove": n("Glove", 0.28, 0.22),
  skateboard: n("Skateboard", 0.12, 0.8),
  surfboard: n("Surfboard", 2.0, 0.5),
  "tennis racket": n("Racket", 0.68, 0.27),
  bottle: n("Bottle", 0.25, 0.08),
  "wine glass": n("Glass", 0.2, 0.08),
  cup: n("Cup", 0.1, 0.09),
  fork: n("Fork", 0.19, 0.03),
  knife: n("Knife", 0.22, 0.03),
  spoon: n("Spoon", 0.17, 0.04),
  bowl: n("Bowl", 0.08, 0.17),
  banana: n("Banana", 0.18, 0.05),
  apple: n("Apple", 0.08, 0.08),
  sandwich: n("Sandwich", 0.06, 0.12),
  orange: n("Orange", 0.08, 0.08),
  broccoli: n("Broccoli", 0.15, 0.12),
  carrot: n("Carrot", 0.18, 0.03),
  "hot dog": n("Hot dog", 0.05, 0.16),
  pizza: n("Pizza", 0.03, 0.3),
  donut: n("Doughnut", 0.04, 0.09),
  cake: n("Cake", 0.1, 0.22),
  tv: n("TV", 0.65, 1.1),
  laptop: n("Laptop", 0.22, 0.33),
  mouse: n("Computer mouse", 0.04, 0.06),
  remote: n("Remote control", 0.03, 0.18),
  keyboard: n("Keyboard", 0.03, 0.45),
  "cell phone": n("Phone", 0.15, 0.07),
  microwave: n("Microwave", 0.3, 0.5),
  oven: n("Oven", 0.9, 0.6),
  toaster: n("Toaster", 0.2, 0.28),
  sink: n("Sink", 0.25, 0.55),
  book: n("Book", 0.23, 0.15),
  clock: n("Clock", 0.3, 0.3),
  vase: n("Vase", 0.3, 0.15),
  scissors: n("Scissors", 0.18, 0.08),
  "teddy bear": n("Teddy bear", 0.35, 0.3),
  "hair drier": n("Hair dryer", 0.25, 0.22),
  toothbrush: n("Toothbrush", 0.19, 0.02),
};

/** null for padding labels ("background", "N/A") and anything not in the table. */
export function classInfo(rawLabel: string): CocoClassInfo | null {
  return COCO_CLASS_TABLE[rawLabel.trim().toLowerCase()] ?? null;
}
