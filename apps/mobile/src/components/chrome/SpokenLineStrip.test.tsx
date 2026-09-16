import { act, render } from "@testing-library/react-native";
import { Text } from "react-native";
import { SpeechProvider, useSpeechController } from "@/speech/SpeechProvider.tsx";
import { authCopy } from "@/copy/index.ts";
import { SpokenLineStrip } from "./SpokenLineStrip.tsx";

function Speaker({ text }: { text: string }) {
  const controller = useSpeechController();
  return <Text onPress={() => controller.speak(text)}>speak</Text>;
}

// The strip is deliberately hidden from the accessibility tree (see the
// component), which RNTL's queries exclude by default — every query here
// opts back in with `includeHiddenElements` to inspect its content anyway.
const HIDDEN = { includeHiddenElements: true };

describe("SpokenLineStrip", () => {
  it("shows the app's cold-start line before anything has been spoken", async () => {
    const { getByText } = await render(
      <SpeechProvider>
        <SpokenLineStrip />
      </SpeechProvider>,
    );
    expect(getByText(authCopy.ready, HIDDEN)).toBeTruthy();
  });

  it("updates to the most recently spoken line", async () => {
    const { getByText } = await render(
      <SpeechProvider>
        <Speaker text="Cue Glasses found. Battery 82 percent." />
        <SpokenLineStrip />
      </SpeechProvider>,
    );
    await act(async () => {
      getByText("speak").props.onPress();
    });
    expect(getByText("Cue Glasses found. Battery 82 percent.", HIDDEN)).toBeTruthy();
  });

  it("is hidden from the accessibility tree so it never double-announces over TTS", async () => {
    const { getByText } = await render(
      <SpeechProvider>
        <SpokenLineStrip />
      </SpeechProvider>,
    );
    const wrapper = getByText(authCopy.ready, HIDDEN).parent;
    expect(wrapper?.props.accessibilityElementsHidden).toBe(true);
    expect(wrapper?.props.importantForAccessibility).toBe("no-hide-descendants");
  });
});
