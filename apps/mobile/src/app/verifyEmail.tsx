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
import { resetAccountState } from "@/state/resetAccountState.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import { authCopy, verifyEmailCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const RESEND_LABEL_RESET_MS = 2400;

/**
 * Final submission: proves the sign-up email address really exists and is
 * the user's. The account is only signed in once the 6-digit code emailed
 * to it is entered. Same layout as the password-reset code screen (sent).
 */
export default function VerifyEmailScreen() {
  const chrome = useAppChrome("verifyEmail");
  const speech = useSpeechController();
  const { email = "" } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [justResent, setJustResent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const resendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    speech.speak(verifyEmailCopy.spoken(email), { interrupt: true });
    return () => {
      if (resendTimer.current) clearTimeout(resendTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fail(message: string) {
    setError(message);
    speech.speak(message, { interrupt: true });
  }

  async function verify() {
    if (code.length !== 6) return fail(authCopy.errors.codeIncomplete);
    setError("");
    setSubmitting(true);
    try {
      const session = await services.auth.verifySignupCode(email, code);
      await services.sessionStorage.save(session);
      speech.speak(verifyEmailCopy.confirmed, { interrupt: true });
      resetAccountState();
      router.replace("/permissions");
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.codeIncomplete);
    } finally {
      setSubmitting(false);
    }
  }

  async function resend() {
    setCode("");
    setError("");
    try {
      await services.auth.resendSignupCode(email);
      setJustResent(true);
      speech.speak(authCopy.codeResent, { interrupt: true });
      if (resendTimer.current) clearTimeout(resendTimer.current);
      resendTimer.current = setTimeout(() => setJustResent(false), RESEND_LABEL_RESET_MS);
    } catch (e) {
      fail(e instanceof AuthError ? e.message : verifyEmailCopy.resendFailed);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>{verifyEmailCopy.title}</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {verifyEmailCopy.body(email)}
      </Text>

      <StatusAlert
        tone="info"
        title={justResent ? authCopy.codeStatus.resentTitle : authCopy.codeStatus.sentTitle}
        detail={justResent ? authCopy.codeStatus.resentDetail : verifyEmailCopy.sentDetail}
        chevron={false}
      />

      <Input
        label="6-digit code"
        icon="key-round"
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={(text) => {
          setCode(text.replace(/\D/g, "").slice(0, 6));
          setError("");
        }}
      />

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.codeNotAccepted} detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={verify} disabled={submitting}>
          {verifyEmailCopy.confirm}
        </Button>
        <Button tone="ghost" size="md" fullWidth icon="rotate-ccw" onPress={resend} disabled={justResent}>
          {justResent ? authCopy.resendLabel.justResent : authCopy.resendLabel.idle}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={() => router.replace("/signup")}>
          {verifyEmailCopy.wrongEmail}
        </Button>
      </View>
    </AppShell>
  );
}
