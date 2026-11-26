import { services } from "@/services/container.ts";
import { mainCopy } from "@/copy/index.ts";
import { askPermission } from "./askPermission.ts";

describe("askPermission", () => {
  let request: jest.SpyInstance;
  let settings: jest.SpyInstance;
  beforeEach(() => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("undetermined");
    request = jest.spyOn(services.permissions, "requestCamera");
    settings = jest.spyOn(services.permissions, "openAppSettings").mockResolvedValue();
  });
  afterEach(() => jest.restoreAllMocks());

  it("asks Android and returns its answer", async () => {
    request.mockResolvedValue("granted");
    const say = jest.fn();
    await expect(askPermission("camera", say)).resolves.toBe("granted");
    expect(say).not.toHaveBeenCalled();
    expect(settings).not.toHaveBeenCalled();
  });

  it("doesn't ask again when already granted", async () => {
    jest.spyOn(services.permissions, "getCameraStatus").mockResolvedValue("granted");
    await expect(askPermission("camera", jest.fn())).resolves.toBe("granted");
    expect(request).not.toHaveBeenCalled();
  });

  it("when Android won't show its popup any more, says so and opens Cue's settings", async () => {
    request.mockResolvedValue("permanently_denied");
    const say = jest.fn();
    await expect(askPermission("camera", say)).resolves.toBe("permanently_denied");
    expect(say).toHaveBeenCalledWith(mainCopy.openSettingsToAllow);
    expect(settings).toHaveBeenCalled();
  });

  it("a plain denial is reported as denied, with no settings page", async () => {
    request.mockResolvedValue("denied");
    await expect(askPermission("camera", jest.fn())).resolves.toBe("denied");
    expect(settings).not.toHaveBeenCalled();
  });
});
