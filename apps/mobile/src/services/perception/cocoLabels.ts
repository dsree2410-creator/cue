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

export interface CocoClassInfo {
  /** Sentence-initial spoken name, e.g. "Table" for "dining table". */
  spoken: string;
  hazard: boolean;
}

const h = (spoken: string): CocoClassInfo => ({ spoken, hazard: true });
const n = (spoken: string): CocoClassInfo => ({ spoken, hazard: false });

export const COCO_CLASS_TABLE: Record<string, CocoClassInfo> = {
  // People and animals that share a pavement.
  person: h("Person"),
  dog: h("Dog"),
  cat: h("Cat"),
  cow: h("Cow"),
  horse: h("Horse"),
  sheep: h("Sheep"),
  elephant: h("Elephant"),
  bird: n("Bird"),
  bear: n("Bear"),
  zebra: n("Zebra"),
  giraffe: n("Giraffe"),

  // Vehicles.
  bicycle: h("Bicycle"),
  car: h("Car"),
  motorcycle: h("Motorbike"),
  bus: h("Bus"),
  truck: h("Truck"),
  train: h("Train"),
  airplane: n("Aeroplane"),
  boat: n("Boat"),

  // Street furniture.
  "fire hydrant": h("Fire hydrant"),
  "stop sign": h("Stop sign"),
  "parking meter": h("Parking meter"),
  bench: h("Bench"),
  "traffic light": n("Traffic light"),

  // Furniture and large things on the floor.
  chair: h("Chair"),
  couch: h("Sofa"),
  bed: h("Bed"),
  "dining table": h("Table"),
  toilet: h("Toilet"),
  "potted plant": h("Plant"),
  suitcase: h("Suitcase"),
  refrigerator: h("Fridge"),

  // Named on request only.
  backpack: n("Backpack"),
  umbrella: n("Umbrella"),
  handbag: n("Handbag"),
  tie: n("Tie"),
  frisbee: n("Frisbee"),
  skis: n("Skis"),
  snowboard: n("Snowboard"),
  "sports ball": n("Ball"),
  kite: n("Kite"),
  "baseball bat": n("Bat"),
  "baseball glove": n("Glove"),
  skateboard: n("Skateboard"),
  surfboard: n("Surfboard"),
  "tennis racket": n("Racket"),
  bottle: n("Bottle"),
  "wine glass": n("Glass"),
  cup: n("Cup"),
  fork: n("Fork"),
  knife: n("Knife"),
  spoon: n("Spoon"),
  bowl: n("Bowl"),
  banana: n("Banana"),
  apple: n("Apple"),
  sandwich: n("Sandwich"),
  orange: n("Orange"),
  broccoli: n("Broccoli"),
  carrot: n("Carrot"),
  "hot dog": n("Hot dog"),
  pizza: n("Pizza"),
  donut: n("Doughnut"),
  cake: n("Cake"),
  tv: n("TV"),
  laptop: n("Laptop"),
  mouse: n("Computer mouse"),
  remote: n("Remote control"),
  keyboard: n("Keyboard"),
  "cell phone": n("Phone"),
  microwave: n("Microwave"),
  oven: n("Oven"),
  toaster: n("Toaster"),
  sink: n("Sink"),
  book: n("Book"),
  clock: n("Clock"),
  vase: n("Vase"),
  scissors: n("Scissors"),
  "teddy bear": n("Teddy bear"),
  "hair drier": n("Hair dryer"),
  toothbrush: n("Toothbrush"),
};

/** null for padding labels ("background", "N/A") and anything not in the table. */
export function classInfo(rawLabel: string): CocoClassInfo | null {
  return COCO_CLASS_TABLE[rawLabel.trim().toLowerCase()] ?? null;
}
