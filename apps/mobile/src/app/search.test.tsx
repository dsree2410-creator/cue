import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import SearchScreen from "./search.tsx";
import GuidingScreen from "./guiding.tsx";
import { services } from "@/services/container.ts";
import { RouteError } from "@/services/contracts/navigation.ts";
import { SpeechController } from "@/speech/SpeechController.ts";
import { notifyStopCommand, setDictation } from "@/features/voice/dictation.ts";
import { searchCopy } from "@/copy/index.ts";

// Simulated demo mode: the real camera needs a phone (see guidingCamera.test.tsx).
jest.mock("@/features/guiding/loadObstacleCamera.ts", () => ({ loadObstacleCamera: () => null }));

function renderSearch() {
  return renderRoute({ search: SearchScreen, guiding: GuidingScreen }, { initialUrl: "/search" });
}

describe("SearchScreen", () => {
  it("shows the first three places as Recent before typing", async () => {
    await renderSearch();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    expect(screen.getByText("Recent")).toBeTruthy();
    expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy();
    expect(screen.getByText("Indiranagar · 12 min walk")).toBeTruthy();
  });

  it("filters to Matches once a query is typed", async () => {
    await renderSearch();
    await waitFor(() => expect(screen.getByText("Jayanagar 4th Block · 14 min walk")).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText("Destination"), "off");
    expect(screen.getByText("Matches")).toBeTruthy();
    expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy();
    expect(screen.queryByText("Jayanagar 4th Block · 14 min walk")).toBeNull();
  });

  it("shows a no-results message for an unmatched query", async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText("Destination"), "nowhere");
    expect(screen.getByText('Nothing matches "nowhere". Try a saved place.')).toBeTruthy();
  });

  describe("finding places by name (step C)", () => {
    const APOLLO = [
      { id: "p1", name: "Apollo Pharmacy", address: "Dilsukhnagar Main Road", latitude: 12.928, longitude: 77.5931 },
      { id: "p2", name: "Apollo Pharmacy", address: "Kothapet", latitude: 12.94, longitude: 77.5931 },
    ];
    let speakSpy: jest.SpyInstance;
    beforeEach(() => {
      // Speech finishes at once, so "after Cue has read the list" happens straight away.
      speakSpy = jest.spyOn(SpeechController.prototype, "speak").mockImplementation((_text, opts) => opts?.onDone?.());
    });
    afterEach(() => {
      setDictation(null);
      jest.restoreAllMocks();
    });

    it("finds places for a typed name, reads them out, and guides to the one tapped", async () => {
      const searchSpy = jest.spyOn(services.placeSearch, "search").mockResolvedValue(APOLLO);
      const utils = await renderSearch();
      await fireEvent.changeText(screen.getByLabelText("Destination"), "Apollo Pharmacy");
      await fireEvent.press(screen.getByText(searchCopy.findButton));
      await waitFor(() => expect(screen.getByText("1. Apollo Pharmacy")).toBeTruthy());
      expect(searchSpy).toHaveBeenCalledWith("Apollo Pharmacy", null); // location is off in tests
      // One short sentence each (so "stop" skips the rest); the area only because both share a name.
      const spoken = speakSpy.mock.calls.map(([text]) => text);
      expect(spoken).toEqual(
        expect.arrayContaining([
          "2 places found. Say stop to skip the list.",
          "1. Apollo Pharmacy, Dilsukhnagar Main Road.",
          "2. Apollo Pharmacy, Kothapet.",
          "Say a number, or tap one, to go there.",
        ]),
      );
      await fireEvent.press(screen.getByText("2. Apollo Pharmacy"));
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(utils.getSearchParams()).toMatchObject({ placeId: "search:p2" });
    });

    it("hears a place name, then a number, and starts guiding", async () => {
      jest.spyOn(services.placeSearch, "search").mockResolvedValue(APOLLO);
      const answers = ["Apollo Pharmacy", "number two"];
      setDictation(async () => answers.shift() ?? null);
      const utils = await renderSearch();
      await fireEvent.press(screen.getByText("Say a destination"));
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(utils.getSearchParams()).toMatchObject({ placeId: "search:p2" });
      expect(speakSpy).toHaveBeenCalledWith(searchCopy.sayPlace, expect.anything());
    });

    it("'stop' skips the rest of the list and goes straight to listening for the number", async () => {
      jest.spyOn(services.placeSearch, "search").mockResolvedValue(APOLLO);
      // Speech never finishes on its own here: only "stop" moves things on.
      speakSpy.mockImplementation(() => {});
      const listen = jest.fn(async () => "one");
      setDictation(listen);
      const utils = await renderSearch();
      await fireEvent.changeText(screen.getByLabelText("Destination"), "Apollo");
      await fireEvent.press(screen.getByText(searchCopy.findButton));
      await waitFor(() => expect(screen.getByText("1. Apollo Pharmacy")).toBeTruthy());
      expect(listen).not.toHaveBeenCalled();
      await act(async () => notifyStopCommand());
      await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
      expect(utils.getSearchParams()).toMatchObject({ placeId: "search:p1" });
    });

    it("says plainly when voice input isn't available", async () => {
      await renderSearch();
      await fireEvent.press(screen.getByText("Say a destination"));
      expect(screen.getByText(searchCopy.noVoice)).toBeTruthy();
    });

    it("saves a found place to your places", async () => {
      jest.spyOn(services.placeSearch, "search").mockResolvedValue(APOLLO);
      const addSpy = jest.spyOn(services.places, "addPlace");
      await renderSearch();
      await fireEvent.changeText(screen.getByLabelText("Destination"), "Apollo");
      await fireEvent.press(screen.getByText(searchCopy.findButton));
      await waitFor(() => expect(screen.getByLabelText(searchCopy.saveLabel("Apollo Pharmacy", "Kothapet"))).toBeTruthy());
      await fireEvent.press(screen.getByLabelText(searchCopy.saveLabel("Apollo Pharmacy", "Dilsukhnagar Main Road")));
      await waitFor(() => expect(screen.getByText(searchCopy.saved("Apollo Pharmacy"))).toBeTruthy());
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ label: "Apollo Pharmacy", icon: "map-pin", latitude: 12.928 }));
    });

    it("says when search isn't set up or finds nothing", async () => {
      const searchSpy = jest.spyOn(services.placeSearch, "search").mockRejectedValue(new RouteError("not_configured", "no key"));
      await renderSearch();
      await fireEvent.changeText(screen.getByLabelText("Destination"), "Apollo");
      await fireEvent.press(screen.getByText(searchCopy.findButton));
      await waitFor(() => expect(screen.getByText(searchCopy.notConfigured)).toBeTruthy());
      searchSpy.mockResolvedValue([]);
      await fireEvent.press(screen.getByText(searchCopy.findButton));
      await waitFor(() => expect(screen.getByText(searchCopy.noneFound("Apollo"))).toBeTruthy());
    });
  });

  it("starts guiding to a matched place", async () => {
    const utils = await renderSearch();
    await waitFor(() => expect(screen.getByText("MG Road · 8 min walk")).toBeTruthy());
    await fireEvent.press(screen.getByText("MG Road · 8 min walk"));
    await waitFor(() => expect(utils.getPathname()).toBe("/guiding"));
    expect(utils.getSearchParams()).toMatchObject({ placeId: "office" });
  });
});
