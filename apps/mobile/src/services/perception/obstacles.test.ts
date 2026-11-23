import { COCO_CLASS_TABLE, classInfo } from "./cocoLabels.ts";
import {
  ObstacleAnnouncer,
  describeScene,
  directionOf,
  isCriticalHazard,
  isHazard,
  pickObstacle,
  toObstacleAlert,
  toSeenObjects,
  type Detection,
} from "./obstacles.ts";

// The 80 real COCO labels RF-DETR Nano emits (react-native-executorch
// 0.10.4 COCO_CLASSES minus its "background"/"N/A" padding).
const COCO_80 = [
  "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light",
  "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow",
  "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
  "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard",
  "tennis racket", "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
  "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
  "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse", "remote", "keyboard",
  "cell phone", "microwave", "oven", "toaster", "sink", "refrigerator", "book", "clock", "vase",
  "scissors", "teddy bear", "hair drier", "toothbrush",
];

const W = 480;
const H = 640;
const det = (label: string, confidence: number, box: Detection["box"]): Detection => ({ label, confidence, box });
const LEFT = { xmin: 10, ymin: 200, xmax: 110, ymax: 400 };
const MIDDLE = { xmin: 180, ymin: 250, xmax: 300, ymax: 400 };
const RIGHT = { xmin: 380, ymin: 200, xmax: 470, ymax: 400 };

describe("COCO class table (P6/P8)", () => {
  it("covers every one of the 80 labels the model can emit, and nothing else", () => {
    expect(Object.keys(COCO_CLASS_TABLE).sort()).toEqual([...COCO_80].sort());
  });

  it("never speaks padding labels or raw model names", () => {
    expect(classInfo("background")).toBeNull();
    expect(classInfo("N/A")).toBeNull();
    expect(classInfo("dining table")?.spoken).toBe("Table");
    expect(classInfo("cell phone")?.spoken).toBe("Phone");
    expect(classInfo("couch")?.spoken).toBe("Sofa");
  });

  it("marks which kinds are always walking hazards", () => {
    expect(classInfo("person")?.hazard).toBe(true);
    expect(classInfo("chair")?.hazard).toBe(true);
    expect(classInfo("cow")?.hazard).toBe(true);
    expect(classInfo("bottle")?.hazard).toBe(false);
    expect(classInfo("laptop")?.hazard).toBe(false);
  });
});

describe("directionOf", () => {
  it("splits the frame into thirds", () => {
    expect(directionOf(LEFT, W)).toBe("left");
    expect(directionOf(MIDDLE, W)).toBe("ahead");
    expect(directionOf(RIGHT, W)).toBe("right");
  });
});

describe("toSeenObjects", () => {
  it("drops low-confidence and unknown labels, sorts by confidence", () => {
    const seen = toSeenObjects(
      [det("chair", 0.6, LEFT), det("N/A", 0.9, MIDDLE), det("bottle", 0.2, MIDDLE), det("person", 0.8, RIGHT)],
      W,
      H,
      0.35,
    );
    expect(seen.map((s) => s.spoken)).toEqual(["Person", "Chair"]);
    expect(seen[1]!.direction).toBe("left");
  });

  it("marks the box covering the frame centre", () => {
    const [s] = toSeenObjects([det("refrigerator", 0.9, { xmin: 0, ymin: 0, xmax: W, ymax: H })], W, H);
    expect(s!.coversCentre).toBe(true);
    expect(s!.areaFraction).toBeCloseTo(1);
  });
});

describe("pickObstacle", () => {
  it("picks the biggest hazard at alert confidence, ignoring everyday objects out of the path", () => {
    const seen = toSeenObjects(
      [
        det("chair", 0.7, LEFT),
        det("person", 0.9, { xmin: 150, ymin: 50, xmax: 330, ymax: 600 }),
        det("laptop", 0.99, { xmin: 380, ymin: 20, xmax: 470, ymax: 120 }),
      ],
      W,
      H,
    );
    expect(pickObstacle(seen)?.spoken).toBe("Person");
  });

  it("speaks an everyday object low in the walking path (e.g. on the floor just ahead)", () => {
    const floorBottle = det("bottle", 0.8, { xmin: 200, ymin: 520, xmax: 260, ymax: 600 });
    const [s] = toSeenObjects([floorBottle], W, H);
    expect(s!.inPath).toBe(true);
    expect(isHazard(s!)).toBe(true);
    expect(pickObstacle([s!])?.spoken).toBe("Bottle");
  });

  it("speaks an everyday object that fills the frame in the path, whatever its height", () => {
    const [s] = toSeenObjects([det("laptop", 0.9, { xmin: 60, ymin: 100, xmax: 420, ymax: 420 })], W, H);
    expect(pickObstacle([s!])?.spoken).toBe("Laptop");
  });

  it("keeps an everyday object silent when it is far off or beside the path", () => {
    const far = det("bottle", 0.9, MIDDLE); // in the corridor, but small and high in the frame
    const beside = det("bottle", 0.9, { xmin: 10, ymin: 520, xmax: 100, ymax: 600 }); // low, but off to the left
    const seen = toSeenObjects([far, beside], W, H);
    expect(seen.every((s) => !s.inPath)).toBe(true);
    expect(pickObstacle(seen)).toBeNull();
  });

  it("still alerts on a hazard kind outside the path", () => {
    const [s] = toSeenObjects([det("chair", 0.7, LEFT)], W, H);
    expect(s!.inPath).toBe(false);
    expect(pickObstacle([s!])?.spoken).toBe("Chair");
  });

  it("returns nothing below alert confidence — never a 'path clear'", () => {
    expect(pickObstacle(toSeenObjects([det("chair", 0.4, LEFT)], W, H))).toBeNull();
    expect(pickObstacle([])).toBeNull();
  });

  it("carries the estimated distance and sidestep into the alert", () => {
    const o = pickObstacle(toSeenObjects([det("chair", 0.8, LEFT)], W, H))!;
    expect(toObstacleAlert(o)).toEqual({
      kind: "obstacle",
      label: "Chair",
      direction: "left",
      guidance: { kind: "beside", distanceFeet: 7 },
    });
  });

  it("builds a distance-free alert when the box is cut off too much to measure", () => {
    const o = pickObstacle(toSeenObjects([det("couch", 0.8, { xmin: 0, ymin: 0, xmax: W, ymax: H })], W, H))!;
    expect(o.distanceFeet).toBeNull();
    expect(toObstacleAlert(o)).toEqual({ kind: "obstacle", label: "Sofa", direction: "ahead" });
  });
});

describe("describeScene", () => {
  it("puts the centre object first even when a smaller thing is more confident", () => {
    const seen = toSeenObjects(
      [det("bowl", 0.95, LEFT), det("refrigerator", 0.7, { xmin: 0, ymin: 0, xmax: W, ymax: H }), det("cup", 0.6, RIGHT)],
      W,
      H,
    );
    expect(describeScene(seen).map((s) => s.spoken)).toEqual(["Fridge", "Bowl", "Cup"]);
  });

  it("names each kind of thing once and caps the list", () => {
    const seen = toSeenObjects(
      [det("chair", 0.9, LEFT), det("chair", 0.8, RIGHT), det("bottle", 0.7, MIDDLE), det("cup", 0.6, LEFT), det("book", 0.5, LEFT)],
      W,
      H,
    );
    expect(describeScene(seen).map((s) => s.spoken)).toEqual(["Bottle", "Chair", "Cup"]);
  });
});

describe("ObstacleAnnouncer", () => {
  const chairLeft = toSeenObjects([det("chair", 0.8, LEFT)], W, H)[0]!;
  const chairAhead = toSeenObjects([det("chair", 0.8, MIDDLE)], W, H)[0]!;
  const person = toSeenObjects([det("person", 0.8, MIDDLE)], W, H)[0]!;

  it("needs the object in 2 of the last 3 frames", () => {
    const a = new ObstacleAnnouncer();
    expect(a.push(chairLeft, 0)).toBeNull();
    expect(a.push(chairLeft, 1000)?.spoken).toBe("Chair");
  });

  it("ignores a one-frame flicker", () => {
    const a = new ObstacleAnnouncer();
    expect(a.push(chairLeft, 0)).toBeNull();
    expect(a.push(null, 1000)).toBeNull();
    expect(a.push(null, 2000)).toBeNull();
    expect(a.push(chairLeft, 3000)).toBeNull();
  });

  it("does not repeat the same object and direction within 10 s", () => {
    const a = new ObstacleAnnouncer();
    a.push(chairLeft, 0);
    expect(a.push(chairLeft, 1000)).not.toBeNull();
    expect(a.push(chairLeft, 5000)).toBeNull();
    expect(a.push(chairLeft, 10_500)).toBeNull();
    expect(a.push(chairLeft, 11_001)).not.toBeNull();
  });

  it("re-announces a moved object after the short gap, and a new object right away", () => {
    const a = new ObstacleAnnouncer();
    a.push(chairLeft, 0);
    a.push(chairLeft, 1000);
    expect(a.push(chairAhead, 2000)).toBeNull();
    expect(a.push(chairAhead, 5001)?.direction).toBe("ahead");
    a.push(person, 6000);
    expect(a.push(person, 7000)?.spoken).toBe("Person");
  });

  it("two objects in view each get announced (not only the biggest one)", () => {
    const a = new ObstacleAnnouncer();
    // The person is bigger in both frames; the chair must still reach its own 2 of 3.
    expect(a.push([person, chairLeft], 0)).toBeNull();
    expect(a.push([person, chairLeft], 1000)?.spoken).toBe("Person");
    expect(a.push([person, chairLeft], 2000)?.spoken).toBe("Chair");
  });

  it("something very likely in the walking path is spoken from its first frame", () => {
    const close = toSeenObjects([det("person", 0.9, { xmin: 150, ymin: 200, xmax: 330, ymax: 620 })], W, H)[0]!;
    expect(close.inPath).toBe(true);
    expect(new ObstacleAnnouncer().push([close], 0)?.spoken).toBe("Person");
    // Less sure, or off to the side: still needs a second frame.
    expect(new ObstacleAnnouncer().push([{ ...close, confidence: 0.6 }], 0)).toBeNull();
    expect(new ObstacleAnnouncer().push([chairLeft], 0)).toBeNull();
  });

  it("reset forgets history", () => {
    const a = new ObstacleAnnouncer();
    a.push(chairLeft, 0);
    a.reset();
    expect(a.push(chairLeft, 1000)).toBeNull();
  });
});

describe("isCriticalHazard (final submission)", () => {
  it("only an obstacle in the way and close is critical", () => {
    expect(isCriticalHazard({ kind: "obstacle", label: "Car", direction: "ahead", guidance: { kind: "blocked", distanceFeet: 6 } })).toBe(true);
    expect(isCriticalHazard({ kind: "obstacle", label: "Chair", direction: "ahead", guidance: { kind: "sidestep", side: "left", feet: 2, distanceFeet: 9 } })).toBe(true);
    expect(isCriticalHazard({ kind: "obstacle", label: "Chair", direction: "ahead", guidance: { kind: "sidestep", side: "left", feet: 2, distanceFeet: 25 } })).toBe(false);
    expect(isCriticalHazard({ kind: "obstacle", label: "Bench", direction: "left", guidance: { kind: "beside", distanceFeet: 3 } })).toBe(false);
    expect(isCriticalHazard({ kind: "obstacle", label: "Person", direction: "ahead" })).toBe(true);
    expect(isCriticalHazard({ kind: "obstacle", label: "Person", direction: "right" })).toBe(false);
  });
});
