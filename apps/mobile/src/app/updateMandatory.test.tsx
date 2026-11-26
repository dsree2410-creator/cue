import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import UpdateMandatoryScreen from "./updateMandatory.tsx";
import SosScreen from "./sos.tsx";
import { services } from "@/services/container.ts";
import { MockUpdateService } from "@/test/fakes/updateService.ts";
import { updateCopy } from "@/copy/index.ts";

const update = services.update as unknown as MockUpdateService;

function renderUpdateMandatory() {
  return renderRoute({ updateMandatory: UpdateMandatoryScreen, sos: SosScreen }, { initialUrl: "/updateMandatory" });
}

describe("UpdateMandatoryScreen", () => {
  beforeEach(() => {
    update.scenario = "mandatory";
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the mandatory copy with only Update now and Emergency call — no Later", async () => {
    await renderUpdateMandatory();
    await waitFor(() => expect(screen.getAllByText(updateCopy.mandatory.title).length).toBeGreaterThan(0));
    expect(screen.getByText(updateCopy.mandatory.body)).toBeTruthy();
    expect(screen.getByText(updateCopy.mandatory.updateNow)).toBeTruthy();
    expect(screen.getByText(updateCopy.mandatory.emergencyCall)).toBeTruthy();
    expect(screen.queryByText(updateCopy.optional.later)).toBeNull();
  });

  it("routes to the SOS screen from Emergency call", async () => {
    const utils = await renderUpdateMandatory();
    await waitFor(() => expect(screen.getByText(updateCopy.mandatory.emergencyCall)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.mandatory.emergencyCall));
    await waitFor(() => expect(utils.getPathname()).toBe("/sos"));
  });

  it("shows Not Enough Space and blocks the download when free space is too low", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValueOnce(0);
    await renderUpdateMandatory();
    await waitFor(() => expect(screen.getByText(updateCopy.mandatory.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.mandatory.updateNow));
    await waitFor(() => expect(screen.getByText(updateCopy.download.lowSpaceTitle)).toBeTruthy());
    expect(screen.getByText(updateCopy.download.retry)).toBeTruthy();
    expect(screen.getByText(updateCopy.mandatory.emergencyCall)).toBeTruthy();
  });

  it("downloads, shows progress, and installs on success", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValue(1_000_000_000);
    const downloadSpy = jest.spyOn(services.apkDownloader, "download").mockImplementation(async (_url, opts) => {
      opts.onProgress?.({ bytesWritten: opts.expectedSizeBytes, totalBytes: opts.expectedSizeBytes });
      return { localUri: "file:///cache/cue-update.apk" };
    });
    jest.spyOn(services.packageInstaller, "canInstallUnknownApps").mockResolvedValue(true);
    const installSpy = jest.spyOn(services.packageInstaller, "install").mockResolvedValue();

    await renderUpdateMandatory();
    await waitFor(() => expect(screen.getByText(updateCopy.mandatory.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.mandatory.updateNow));

    await waitFor(() => expect(installSpy).toHaveBeenCalledWith("file:///cache/cue-update.apk"));
    expect(downloadSpy).toHaveBeenCalled();
  });

  it("shows a download-failed alert on a network error, and Try again retries", async () => {
    jest.spyOn(services.apkDownloader, "getFreeDiskSpaceBytes").mockResolvedValue(1_000_000_000);
    const downloadSpy = jest.spyOn(services.apkDownloader, "download").mockRejectedValueOnce(new Error("network"));
    await renderUpdateMandatory();
    await waitFor(() => expect(screen.getByText(updateCopy.mandatory.updateNow)).toBeTruthy());
    await fireEvent.press(screen.getByText(updateCopy.mandatory.updateNow));
    await waitFor(() => expect(screen.getByText(updateCopy.download.failedTitle)).toBeTruthy());
    expect(screen.getByText(updateCopy.mandatory.emergencyCall)).toBeTruthy();

    downloadSpy.mockResolvedValueOnce({ localUri: "file:///cache/cue-update.apk" });
    jest.spyOn(services.packageInstaller, "canInstallUnknownApps").mockResolvedValue(true);
    jest.spyOn(services.packageInstaller, "install").mockResolvedValue();
    await fireEvent.press(screen.getByText(updateCopy.download.retry));
    await waitFor(() => expect(downloadSpy).toHaveBeenCalledTimes(2));
  });
});
