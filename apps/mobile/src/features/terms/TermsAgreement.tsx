import { router } from "expo-router";
import { Button } from "@/components/ds/Button.tsx";
import { Checkbox } from "@/components/ds/Checkbox.tsx";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { setTermsAgreed, useTermsAgreed } from "@/state/termsAgreement.ts";
import { termsCopy } from "@/copy/index.ts";

/** "Read the terms and privacy notice" and the agree checkbox, on Create account and Sign in. */
export function TermsAgreement() {
  const speech = useSpeechController();
  const agreed = useTermsAgreed();
  return (
    <>
      <Button
        tone="ghost"
        size="md"
        fullWidth
        icon="info"
        onPress={() => {
          speech.stopAll();
          router.push("/terms");
        }}
      >
        {termsCopy.link}
      </Button>
      <Checkbox label={termsCopy.checkbox} checked={agreed} onChange={setTermsAgreed} />
    </>
  );
}
