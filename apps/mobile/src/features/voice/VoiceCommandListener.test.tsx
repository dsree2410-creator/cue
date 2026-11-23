import { useEffect } from "react";
import { act, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import { services } from "@/services/container.ts";
import { useTextReading, type TextReadingApi } from "@/features/reading/TextReadingProvider.tsx";
import { VoiceCommandListener } from "./VoiceCommandListener.tsx";
import { SpeechController } from "@/speech/SpeechController.ts";
import { readCopy } from "@/copy/index.ts";

// A stand-in for the phone's speech recognizer.
type Listener = (e: unknown) => void;
const mockListeners: Record<string, Listener[]> = {};
const mockSpeech = {
  start: jest.fn(),
  abort: jest.fn(),
  isRecognitionAvailable: jest.fn(() => true),
  supportsOnDeviceRecognition: jest.fn(() => true),
  getSpeechRecognitionServices: jest.fn(() => ["com.google.android.googlequicksearchbox"]),
  androidTriggerOfflineModelDownload: jest.fn(async () => ({ status: "download_success" })),
  addListener: jest.fn((event: string, cb: Listener) => {
    (mockListeners[event] ??= []).push(cb);
    return { remove: () => (mockListeners[event] = mockListeners[event]!.filter((l) => l !== cb)) };
  }),
};
// A getter: the module is loaded (hoisted import) before mockSpeech exists.
jest.mock("expo-speech-recognition", () => ({
  get ExpoSpeechRecognitionModule() {
    return mockSpeech;
  },
}));

function emit(event: string, payload: unknown) {
  (mockListeners[event] ?? []).forEach((l) => l(payload));
}
const say = (transcript: string, isFinal = true) => emit("result", { isFinal, results: [{ transcript }] });

let api: TextReadingApi | null = null;
function Screen() {
  const reader = useTextReading();
  useEffect(() => {
    api = reader;
  });
  return <VoiceCommandListener />;
}

let appState: ((s: "active" | "background" | "inactive") => void) | undefined;

beforeEach(() => {
  Object.keys(mockListeners).forEach((k) => delete mockListeners[k]);
  jest.clearAllMocks();
  mockSpeech.isRecognitionAvailable.mockReturnValue(true);
  mockSpeech.supportsOnDeviceRecognition.mockReturnValue(true);
  mockSpeech.getSpeechRecognitionServices.mockReturnValue(["com.google.android.googlequicksearchbox"]);
  api = null;
  jest.spyOn(services.permissions, "getMicrophoneStatus").mockResolvedValue("granted");
  jest.spyOn(services.appLifecycle, "addStateListener").mockImplementation((cb) => {
    appState = cb;
    return () => {};
  });
});
afterEach(() => jest.restoreAllMocks());

async function render() {
  await renderRoute({ home: Screen }, { initialUrl: "/home" });
  await waitFor(() => expect(api).not.toBeNull());
}

describe("VoiceCommandListener (PS10)", () => {
  it("listens on the phone (on-device) when it can, continuously, for the commands", async () => {
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalled());
    expect(mockSpeech.start).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: "en-IN",
        continuous: true,
        requiresOnDeviceRecognition: true,
        contextualStrings: ["read text", "stop", "stop reading", "repeat", "stop guiding", "stop navigation"],
      }),
    );
  });

  it("runs 'Read text', 'Stop' and 'Repeat'", async () => {
    const speak = jest.spyOn(SpeechController.prototype, "speak");
    const stopAll = jest.spyOn(SpeechController.prototype, "stopAll");
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalled());

    // In tests ML Kit isn't built in, so "Read text" answers that it's unavailable.
    await act(async () => say("Read text"));
    expect(speak).toHaveBeenLastCalledWith(readCopy.unavailable);

    stopAll.mockClear();
    await act(async () => say("stop", false));
    expect(stopAll).toHaveBeenCalled();

    await act(async () => say("repeat"));
    expect(speak).toHaveBeenLastCalledWith(readCopy.nothingToRepeat);

    // "Read text" / "Repeat" must be the whole phrase…
    speak.mockClear();
    await act(async () => say("can you read text messages"));
    await act(async () => say("don't repeat that mistake"));
    expect(speak).not.toHaveBeenCalled();
  });

  it("hears 'stop' even inside Cue's own reading picked up by the microphone (PS11)", async () => {
    const stopAll = jest.spyOn(SpeechController.prototype, "stopAll");
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalled());
    stopAll.mockClear();
    await act(async () => say("platform 3 trains to central stop", false));
    expect(stopAll).toHaveBeenCalled();
  });

  it("does nothing without the microphone permission from setup, and never asks for it", async () => {
    jest.spyOn(services.permissions, "getMicrophoneStatus").mockResolvedValue("denied");
    const request = jest.spyOn(services.permissions, "requestMicrophone");
    await render();
    await act(async () => {});
    expect(mockSpeech.start).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it("without on-device recognition, uses Google's online recognition (2026-11-23, user's choice)", async () => {
    mockSpeech.supportsOnDeviceRecognition.mockReturnValue(false);
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalled());
    expect(mockSpeech.start).toHaveBeenCalledWith(
      expect.objectContaining({ requiresOnDeviceRecognition: false, androidRecognitionServicePackage: "com.google.android.googlequicksearchbox" }),
    );
  });

  it("on-device English model missing: switches to online instead of going deaf", async () => {
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalledTimes(1));
    await act(async () => emit("error", { error: "language-not-supported" }));
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalledTimes(2));
    await act(async () => emit("error", { error: "language-not-supported" }));
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalledTimes(3));
    expect(mockSpeech.start).toHaveBeenLastCalledWith(expect.objectContaining({ requiresOnDeviceRecognition: false }));
  });

  it("stays off only when the phone has no speech recognizer at all", async () => {
    mockSpeech.isRecognitionAvailable.mockReturnValue(false);
    mockSpeech.getSpeechRecognitionServices.mockReturnValue([]);
    jest.spyOn(console, "warn").mockImplementation(() => {});
    await render();
    await act(async () => {});
    expect(mockSpeech.start).not.toHaveBeenCalled();
  });

  it("pauses in the background and resumes when Cue is back", async () => {
    await render();
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalledTimes(1));
    await act(async () => appState?.("background"));
    expect(mockSpeech.abort).toHaveBeenCalled();
    await act(async () => appState?.("active"));
    await waitFor(() => expect(mockSpeech.start).toHaveBeenCalledTimes(2));
  });
});
