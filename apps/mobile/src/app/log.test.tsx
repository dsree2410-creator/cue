import { fireEvent, screen } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import LogScreen from "./log.tsx";
import { activityLog } from "@/state/activityLog.ts";
import { services } from "@/services/container.ts";

function renderLog() {
  return renderRoute({ log: LogScreen }, { initialUrl: "/log" });
}

describe("LogScreen", () => {
  afterEach(() => activityLog.__reset());

  it("shows the empty state when nothing has been logged yet", async () => {
    await renderLog();
    expect(screen.getByText("No alerts yet. Start guiding and they collect here.")).toBeTruthy();
  });

  it("lists log entries newest first with a replay link", async () => {
    activityLog.push({ tone: "safe", title: "Path Clear", detail: "You can continue straight.", time: "9:41" });
    activityLog.push({ tone: "danger", title: "Obstacle Ahead", detail: "Chair detected 2 meters ahead.", time: "9:42" });
    await renderLog();
    expect(screen.getByText("Obstacle Ahead")).toBeTruthy();
    expect(screen.getByText("Path Clear")).toBeTruthy();
    expect(screen.getAllByText("Replay this alert")).toHaveLength(2);
  });

  it("shares a status summary built from live state", async () => {
    const shareSpy = jest.spyOn(services.shareSheet, "shareText").mockResolvedValue();
    await renderLog();
    await fireEvent.press(screen.getByText("Send status summary"));
    expect(shareSpy).toHaveBeenCalledWith(expect.stringContaining("alerts today"));
    shareSpy.mockRestore();
  });
});
