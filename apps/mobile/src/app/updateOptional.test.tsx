import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import UpdateOptionalScreen from "./updateOptional.tsx";
import HomeScreen from "./home.tsx";
import { services } from "@/services/container.ts";
import { MockUpdateService } from "@/test/fakes/updateService.ts";
import { updateCopy } from "@/copy/index.ts";

const update = services.update as unknown as MockUpdateService;

function renderUpdateOptional() {
  return renderRoute({ updateOptional: UpdateOptionalScreen, home: HomeScreen }, { initialUrl: "/updateOptional" });
}

describe("UpdateOptionalScreen", () => {
  beforeEach(() => {
    update.scenario = "optional";
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the available version and the update/later actions", async () => {
    await renderUpdateOptional();
    await waitFor(() => expect(screen.getByText(updateCopy.optional.body("1.1.0"))).toBeTruthy());
    expect(screen.getByText(updateCopy.optional.updateNow)).toBeTruthy();
    expect(screen.getByText(updateCopy.optional.later)).toBeTruthy();
  });

  it("dismisses to home from Later", async () => {
    const utils = await renderUpdateOptional();
    await waitFor(() => expect(screen.getByText(updateCopy.optional.later)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.optional.later));
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("shows Not Enough Space and blocks the download when free space is too low", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValueOnce(0);
    await renderUpdateOptional();
    await waitFor(() => expect(screen.getByText(updateCopy.optional.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.optional.updateNow));
    await waitFor(() => expect(screen.getByText(updateCopy.download.lowSpaceTitle)).toBeTruthy());
    expect(screen.getByText(updateCopy.download.retry)).toBeTruthy();
  });

  it("downloads, shows progress, and installs on success", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValue(1_000_000_000);
    const downloadSpy = jest.spyOn(services.apkDownloader, "download").mockImplementation(async (_url, opts) => {
      opts.onProgress?.({ bytesWritten: opts.expectedSizeBytes / 2, totalBytes: opts.expectedSizeBytes });
      opts.onProgress?.({ bytesWritten: opts.expectedSizeBytes, totalBytes: opts.expectedSizeBytes });
      return { localUri: "file:///cache/cue-update.apk" };
    });
    const canInstallSpy = jest.spyOn(services.packageInstaller, "canInstallUnknownApps").mockResolvedValue(true);
    const installSpy = jest.spyOn(services.packageInstaller, "install").mockResolvedValue();

    await renderUpdateOptional();
    await waitFor(() => expect(screen.getByText(updateCopy.optional.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.optional.updateNow));

    await waitFor(() => expect(installSpy).toHaveBeenCalledWith("file:///cache/cue-update.apk"));
    expect(downloadSpy).toHaveBeenCalledWith("https://cue-navigation.netlify.app/android/cue-1.1.0-10100.apk", expect.objectContaining({ expectedSizeBytes: 40265318 }));
    expect(canInstallSpy).toHaveBeenCalled();
  });

  it("shows a download-failed alert on a network error, and Try again retries", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValue(1_000_000_000);
    const downloadSpy = jest.spyOn(services.apkDownloader, "download").mockRejectedValueOnce(new Error("network"));
    await renderUpdateOptional();
    await waitFor(() => expect(screen.getByText(updateCopy.optional.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.optional.updateNow));
    await waitFor(() => expect(screen.getByText(updateCopy.download.failedTitle)).toBeTruthy());

    downloadSpy.mockResolvedValueOnce({ localUri: "file:///cache/cue-update.apk" });
    jest.spyOn(services.packageInstaller, "canInstallUnknownApps").mockResolvedValue(true);
    jest.spyOn(services.packageInstaller, "install").mockResolvedValue();
    await fireEvent.press(screen.getByText(updateCopy.download.retry));
    await waitFor(() => expect(downloadSpy).toHaveBeenCalledTimes(2));
  });
});
