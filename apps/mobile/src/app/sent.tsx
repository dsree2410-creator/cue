import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import { authCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const RESEND_LABEL_RESET_MS = 2400;

export default function SentScreen() {
  const chrome = useAppChrome("sent");
  const speech = useSpeechController();
  const { email = "" } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [justResent, setJustResent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const resendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (resendTimer.current) clearTimeout(resendTimer.current);
  }, []);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  async function verifyCode() {
    if (code.length !== 6) return fail(authCopy.errors.codeIncomplete);

    setError("");
    setSubmitting(true);
    try {
      await services.auth.verifyRecoveryCode(email, code);
      speech.speak(authCopy.codeAccepted);
      router.push({ pathname: "/reset", params: { from: "forgot" } });
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.codeIncomplete);
    } finally {
      setSubmitting(false);
    }
  }

  async function resendCode() {
    setCode("");
    setError("");
    try {
      await services.auth.sendRecoveryCode(email);
    } catch {
      // Never confirm/deny account existence, and never block a resend on
      // a simulated network blip — the user can just try verifying again.
    }
    setJustResent(true);
    speech.speak(authCopy.codeResent);
    if (resendTimer.current) clearTimeout(resendTimer.current);
    resendTimer.current = setTimeout(() => setJustResent(false), RESEND_LABEL_RESET_MS);
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Check your email</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        We sent a 6-digit code to {email || "your email"}. Enter it below, or say the digits.
      </Text>

      <StatusAlert
        tone="info"
        title={justResent ? authCopy.codeStatus.resentTitle : authCopy.codeStatus.sentTitle}
        detail={justResent ? authCopy.codeStatus.resentDetail : authCopy.codeStatus.sentDetail}
        chevron={false}
      />

      <Input
        label="6-digit code"
        icon="key-round"
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        hint="The code expires in 30 minutes."
        value={code}
        onChangeText={(text) => {
          setCode(text.replace(/\D/g, "").slice(0, 6));
          setError("");
        }}
      />

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.codeNotAccepted} detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={verifyCode} disabled={submitting}>
          Verify the code
        </Button>
        <Button tone="ghost" size="md" fullWidth icon="rotate-ccw" onPress={resendCode} disabled={justResent}>
          {justResent ? authCopy.resendLabel.justResent : authCopy.resendLabel.idle}
        </Button>
      </View>
    </AppShell>
  );
}
