import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import ReadTextScreen from "./readText.tsx";
import HomeScreen from "./home.tsx";
import { readCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";
import { activityLog } from "@/state/activityLog.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import type { TextCameraProps } from "@/features/reading/TextCamera.tsx";
import type { Reading } from "@/services/perception/textReading.ts";

// The real camera and ML Kit need a phone. These stand in for them.
let mockCameraProps: TextCameraProps | null = null;
const mockTakePhoto = jest.fn(async () => "file:///cache/photo.jpg");
jest.mock("@/features/reading/TextCamera.tsx", () => ({
  TextCamera: (props: TextCameraProps) => {
    mockCameraProps = props;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("react").useImperativeHandle(props.ref, () => ({ takePhoto: mockTakePhoto }));
    return null;
  },
}));

const mockRecognize = jest.fn<Promise<Reading>, [string]>();
const mockAvailable = jest.fn(() => true);
const mockTooDark = jest.fn(async () => false);
jest.mock("@/features/reading/recognizeText.ts", () => ({
  textRecognitionAvailable: () => mockAvailable(),
  recognizeText: (uri: string) => mockRecognize(uri),
  looksTooDark: () => mockTooDark(),
}));

jest.mock("expo-file-system", () => ({
  File: jest.fn().mockImplementation(() => ({ delete: jest.fn() })),
}));

function renderRead() {
  return renderRoute({ readText: ReadTextScreen, home: HomeScreen }, { initialUrl: "/readText" });
}

async function cameraIsReady() {
  await waitFor(() => expect(mockCameraProps).not.toBeNull());
  await act(async () => mockCameraProps!.onReady?.());
}

describe("ReadTextScreen (PS9: English and Hindi with ML Kit)", () => {
  let speakSpy: jest.SpyInstance;
  beforeEach(() => {
    mockCameraProps = null;
    mockTakePhoto.mockClear();
    mockRecognize.mockReset();
    mockAvailable.mockReturnValue(true);
    mockTooDark.mockResolvedValue(false);
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
    speakSpy = jest.spyOn(SpeechController.prototype, "speak");
  });
  afterEach(() => {
    activityLog.__reset();
    jest.restoreAllMocks();
  });

  it("explains how to aim, and says which languages it reads", async () => {
    await renderRead();
    await waitFor(() => expect(speakSpy).toHaveBeenCalledWith(readCopy.spokenIntro));
    expect(screen.getByText(readCopy.languages)).toBeTruthy();
  });

  it("reads English text aloud in the default voice, shows it, and logs it", async () => {
    mockRecognize.mockResolvedValue({ lines: ["Platform 3", "Trains to Central"], language: "english" });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("Trains to Central")).toBeTruthy());
    expect(mockTakePhoto).toHaveBeenCalledTimes(1);
    expect(speakSpy).toHaveBeenLastCalledWith(readCopy.spokenResult("Platform 3. Trains to Central."), { language: undefined });
    expect(activityLog.getAll()[0]).toMatchObject({ title: readCopy.logTitle, detail: "Platform 3 / Trains to Central" });
  });

  it("reads Hindi text in a Hindi voice", async () => {
    mockRecognize.mockResolvedValue({ lines: ["दिल्ली"], language: "hindi" });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("दिल्ली")).toBeTruthy());
    expect(speakSpy).toHaveBeenLastCalledWith(readCopy.spokenResult("दिल्ली."), { language: "hi-IN" });
  });

  it("says plainly when it finds no text, never a guess", async () => {
    mockRecognize.mockResolvedValue({ lines: [], language: "english" });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText(readCopy.nothingFound)).toBeTruthy());
    expect(speakSpy).toHaveBeenLastCalledWith(readCopy.nothingFound);
  });

  it("says it is too dark when the photo is dark and nothing was found", async () => {
    mockRecognize.mockResolvedValue({ lines: [], language: "english" });
    mockTooDark.mockResolvedValue(true);
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText(readCopy.tooDark)).toBeTruthy());
  });

  it("repeats the last reading, and can read again", async () => {
    mockRecognize.mockResolvedValue({ lines: ["EXIT"], language: "english" });
    await renderRead();
    await cameraIsReady();
    await fireEvent.press(screen.getByText(readCopy.readButton));
    await waitFor(() => expect(screen.getByText("EXIT")).toBeTruthy());
    await fireEvent.press(screen.getByText(readCopy.repeat));
    expect(speakSpy).toHaveBeenLastCalledWith(readCopy.spokenResult("EXIT."), { language: undefined });
    await fireEvent.press(screen.getByText(readCopy.readAgain));
    await waitFor(() => expect(mockTakePhoto).toHaveBeenCalledTimes(2));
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

describe("Home's Text recognition button", () => {
  it("opens text recognition", async () => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
    const utils = await renderRoute({ home: HomeScreen, readText: ReadTextScreen }, { initialUrl: "/home" });
    await waitFor(() => expect(screen.getByText(readCopy.homeButton)).toBeTruthy());
    await fireEvent.press(screen.getByText(readCopy.homeButton));
    await waitFor(() => expect(utils.getPathname()).toBe("/readText"));
    jest.restoreAllMocks();
  });
});
