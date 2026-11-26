import { useEffect } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import ReadTextScreen from "./readText.tsx";
import HomeScreen from "./home.tsx";
import { readCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { activityLog } from "@/state/activityLog.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import { useTextReading, type TextReadingApi } from "@/features/reading/TextReadingProvider.tsx";
import type { TextCameraProps } from "@/features/reading/TextCamera.tsx";
import type { Reading } from "@/services/perception/textReading.ts";

// The real camera and ML Kit need a phone. These stand in for them.
let mockCameraProps: TextCameraProps | null = null;
const mockTakePhoto = jest.fn(async () => ({ uri: "file:///cache/photo.jpg", view: { width: 360, height: 260 } }));
jest.mock("@/features/reading/TextCamera.tsx", () => ({
  TextCamera: (props: TextCameraProps) => {
    mockCameraProps = props;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("react").useImperativeHandle(props.ref, () => ({ takePhoto: mockTakePhoto }));
    return null;
  },
}));

const mockRecognize = jest.fn<Promise<Reading>, [string, unknown, unknown]>();
const mockAvailable = jest.fn(() => true);
const mockTooDark = jest.fn(async () => false);
jest.mock("@/features/reading/recognizeText.ts", () => ({
  textRecognitionAvailable: () => mockAvailable(),
  recognizeText: (uri: string, cropped: unknown, closeUp: unknown) => mockRecognize(uri, cropped, closeUp),
  looksTooDark: () => mockTooDark(),
}));

// The phone's installed voices (PS11): a Hindi voice is present unless a test says otherwise.
const mockHindiVoice = jest.fn(async () => ({ language: "hi-IN", voice: "hi-in-x-hia-local" }) as { language: string; voice: string } | null);
jest.mock("@/speech/voices.ts", () => ({
  HINDI_RATE: 0.85,
  HINDI_VOICE_TEST: "नमस्ते। यह हिंदी आवाज़ की जाँच है।",
  hindiVoice: () => mockHindiVoice(),
}));

// The crop to the guide box (PS13) needs Skia; here it returns a known cut-out.
type Crop = { uri: string; size: { width: number; height: number } } | null;
const mockCrop = jest.fn<Promise<Crop>, [string, unknown]>();
jest.mock("@/features/reading/cropToGuide.ts", () => ({
  cropToGuide: (uri: string, view: unknown) => mockCrop(uri, view),
}));
const CROP = {
  uri: "file:///cache/crop.jpg",
  size: { width: 900, height: 600 },
  closeUp: { uri: "file:///cache/close.jpg", at: { left: 225, top: 150, scale: 2, width: 900, height: 600 } },
};

jest.mock("expo-file-system", () => ({
  File: jest.fn().mockImplementation(() => ({ delete: jest.fn() })),
}));

const english = (...lines: string[]): Reading => ({ lines: lines.map((text) => ({ text, language: "english" as const })) });

function renderRead() {
  return renderRoute({ readText: ReadTextScreen, home: HomeScreen }, { initialUrl: "/readText" });
}

async function cameraIsReady() {
  await waitFor(() => expect(mockCameraProps).not.toBeNull());
  await act(async () => mockCameraProps!.onReady?.());
}

let speakSpy: jest.SpyInstance;
let stopSpy: jest.SpyInstance;
beforeEach(() => {
  mockCameraProps = null;
  mockTakePhoto.mockClear();
  mockRecognize.mockReset();
  mockAvailable.mockReturnValue(true);
  mockTooDark.mockResolvedValue(false);
  mockHindiVoice.mockResolvedValue({ language: "hi-IN", voice: "hi-in-x-hia-local" });
  mockCrop.mockReset();
  mockCrop.mockResolvedValue(CROP);
  jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
  speakSpy = jest.spyOn(SpeechController.prototype, "speak");
  stopSpy = jest.spyOn(SpeechController.prototype, "stopAll");
});
afterEach(() => {
  activityLog.__reset();
  jest.restoreAllMocks();
});

const spoken = () => speakSpy.mock.calls.map(([text, opts]) => [text, opts?.voice]);

describe("ReadTextScreen (PS9/PS10)", () => {
  it("explains how to aim, mentions the voice commands, and says which languages it reads", async () => {
    await renderRead();
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(readCopy.spokenIntro));
    expect(screen.getByText(readCopy.languages)).toBeTruthy();
    expect(screen.getByText(readCopy.intro)).toBeTruthy();
  });

  it("reads English aloud in the English voice, shows it, and logs it", async () => {
    mockRecognize.mockResolvedValue(english("Platform 3", "Trains to Central"));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("Trains to Central")).toBeTruthy());
    expect(mockTakePhoto).toHaveBeenCalledTimes(1);
    expect(spoken().slice(-2)).toEqual([
      [readCopy.saysPrefix, undefined],
      ["Platform 3. Trains to Central.", undefined],
    ]);
    expect(activityLog.getAll()[0]).toMatchObject({ title: readCopy.logTitle, detail: "Platform 3 / Trains to Central" });
  });

  it("speaks each language in its own voice, never translated", async () => {
    mockRecognize.mockResolvedValue({
      lines: [
        { text: "Platform 3", language: "english" },
        { text: "प्लेटफ़ॉर्म ३", language: "hindi" },
      ],
    });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("प्लेटफ़ॉर्म ३")).toBeTruthy());
    await waitFor(() =>
      expect(spoken().slice(-2)).toEqual([
        ["Platform 3.", undefined],
        ["प्लेटफ़ॉर्म ३।", "hi-in-x-hia-local"],
      ]),
    );
    // A chosen, installed Hindi voice, a little slower than normal.
    expect(speakSpy).toHaveBeenLastCalledWith("प्लेटफ़ॉर्म ३।", { language: "hi-IN", voice: "hi-in-x-hia-local", rate: 0.85 });
  });

  it("never lets an English voice read Hindi: says a Hindi voice is needed instead (PS11)", async () => {
    mockHindiVoice.mockResolvedValue(null);
    mockRecognize.mockResolvedValue({ lines: [{ text: "दिल्ली", language: "hindi" }] });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("दिल्ली")).toBeTruthy());
    await waitFor(() => expect(speakSpy).toHaveBeenLastCalledWith(readCopy.noHindiVoice));
    expect(spoken().some(([t]) => t === "दिल्ली।")).toBe(false);
  });

  it("'Test Hindi voice' speaks a fixed Hindi sentence with the chosen voice (PS12)", async () => {
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.testHindiVoice));
    await waitFor(() =>
      expect(speakSpy).toHaveBeenLastCalledWith("नमस्ते। यह हिंदी आवाज़ की जाँच है।", { language: "hi-IN", voice: "hi-in-x-hia-local", rate: 0.85 }),
    );
    mockHindiVoice.mockResolvedValue(null);
    await fireEvent.press(screen.getByText(readCopy.testHindiVoice));
    await waitFor(() => expect(speakSpy).toHaveBeenLastCalledWith(readCopy.noHindiVoice));
  });

  it("has a Stop button under Read text that silences Cue at once", async () => {
    mockRecognize.mockResolvedValue(english("EXIT"));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("EXIT")).toBeTruthy());
    stopSpy.mockClear();
    await fireEvent.press(screen.getByText(readCopy.stop));
    expect(stopSpy).toHaveBeenCalledTimes(1);
  });

  it("Stop while still reading: the text is shown but not spoken", async () => {
    let finish: (r: Reading) => void = () => {};
    mockRecognize.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(mockRecognize).toHaveBeenCalled());
    await fireEvent.press(screen.getByText(readCopy.stop));
    await act(async () => finish(english("NO ENTRY")));
    await waitFor(() => expect(screen.getByText("NO ENTRY")).toBeTruthy());
    expect(spoken().some(([t]) => t === "NO ENTRY.")).toBe(false);
  });

  it("repeats the last reading, and reads again on request", async () => {
    mockRecognize.mockResolvedValue(english("EXIT"));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("EXIT")).toBeTruthy());
    speakSpy.mockClear();
    await fireEvent.press(screen.getByText(readCopy.repeat));
    expect(spoken()).toEqual([
      [readCopy.saysPrefix, undefined],
      ["EXIT.", undefined],
    ]);
    await fireEvent.press(screen.getByText(readCopy.readAgain));
    await waitFor(() => expect(mockTakePhoto).toHaveBeenCalledTimes(2));
  });

  it("reads only what is inside the guide box: the photo is cropped first (PS13)", async () => {
    mockRecognize.mockResolvedValue(english("EXIT"));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("EXIT")).toBeTruthy());
    expect(mockCrop).toHaveBeenCalledWith("file:///cache/photo.jpg", { width: 360, height: 260 });
    // PS14: the enlarged middle of the box goes along, for distant signs.
    expect(mockRecognize).toHaveBeenCalledWith(CROP.uri, CROP.size, CROP.closeUp);
    // English, found at the first look: one photo only.
    expect(mockTakePhoto).toHaveBeenCalledTimes(1);
  });

  it("reads the whole photo if it can't be cropped", async () => {
    mockCrop.mockResolvedValue(null);
    mockRecognize.mockResolvedValue(english("EXIT"));
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("EXIT")).toBeTruthy());
    expect(mockRecognize).toHaveBeenCalledWith("file:///cache/photo.jpg", null, null);
  });

  it("takes a second photo for Hindi and keeps the more confident reading (PS13)", async () => {
    mockRecognize
      .mockResolvedValueOnce({ lines: [{ text: "दिलली", language: "hindi", confidence: 0.55 }] })
      .mockResolvedValueOnce({ lines: [{ text: "दिल्ली", language: "hindi", confidence: 0.92 }] });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("दिल्ली")).toBeTruthy());
    expect(mockTakePhoto).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("दिलली")).toBeNull();
  });

  it("says plainly when it finds no text, or that it's too dark, never a guess", async () => {
    mockRecognize.mockResolvedValue({ lines: [] });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText(readCopy.nothingFound)).toBeTruthy());
    mockTooDark.mockResolvedValue(true);
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText(readCopy.tooDark)).toBeTruthy());
  });

  it("tells the user when recognition fails", async () => {
    mockRecognize.mockRejectedValue(new Error("boom"));
    jest.spyOn(console, "warn").mockImplementation(() => {});
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText(readCopy.failed)).toBeTruthy());
  });

  it("says it is unavailable (no fake text) where ML Kit isn't built in", async () => {
    mockAvailable.mockReturnValue(false);
    await renderRead();
    await waitFor(() => expect(screen.getByText(readCopy.unavailable)).toBeTruthy());
    expect(mockCameraProps).toBeNull();
  });

  it("asks for the camera when permission is refused", async () => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("denied");
    jest.spyOn(services.permissions, "requestCamera").mockResolvedValue("denied");
    await renderRead();
    await waitFor(() => expect(screen.getByText(readCopy.noCamera)).toBeTruthy());
    expect(mockCameraProps).toBeNull();
  });
});

// "Read text" / "Stop" / "Repeat" from anywhere: what the voice commands call.
let api: TextReadingApi | null = null;
function Probe() {
  const reader = useTextReading();
  useEffect(() => {
    api = reader;
  });
  return null;
}

describe("reading from any screen (what the voice commands use)", () => {
  beforeEach(() => {
    api = null;
  });

  it("'Read text' on a screen with no camera opens a camera card, reads, and closes it", async () => {
    mockRecognize.mockResolvedValue(english("PHARMACY"));
    await renderRoute({ home: Probe }, { initialUrl: "/home" });
    await waitFor(() => expect(api).not.toBeNull());
    let done: Promise<void> = Promise.resolve();
    await act(async () => {
      done = api!.readNow();
    });
    expect(screen.getByTestId("reading-camera-card")).toBeTruthy();
    await act(async () => mockCameraProps!.onReady?.());
    await act(async () => done);
    expect(mockTakePhoto).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("reading-camera-card")).toBeNull();
    expect(spoken().slice(-1)).toEqual([["PHARMACY.", undefined]]);
  });

  it("'Repeat' before anything was read says so", async () => {
    await renderRoute({ home: Probe }, { initialUrl: "/home" });
    await waitFor(() => expect(api).not.toBeNull());
    await act(async () => api!.repeat());
    expect(speakSpy).toHaveBeenLastCalledWith(readCopy.nothingToRepeat);
  });

  it("'Stop' stops all speech", async () => {
    await renderRoute({ home: Probe }, { initialUrl: "/home" });
    await waitFor(() => expect(api).not.toBeNull());
    await act(async () => api!.stop());
    expect(stopSpy).toHaveBeenCalled();
  });
});

describe("Home's Text recognition button", () => {
  it("opens text recognition", async () => {
    const utils = await renderRoute({ home: HomeScreen, readText: ReadTextScreen }, { initialUrl: "/home" });
    await waitFor(() => expect(screen.getByText(readCopy.homeButton)).toBeTruthy());
    await fireEvent.press(screen.getByText(readCopy.homeButton));
    await waitFor(() => expect(utils.getPathname()).toBe("/readText"));
  });
});
