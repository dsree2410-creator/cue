import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import { authCopy } from "@/copy/index.ts";
import { isValidEmail } from "@/lib/validation.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function ForgotScreen() {
  const chrome = useAppChrome("forgot");
  const speech = useSpeechController();

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  async function sendCode() {
    if (!isValidEmail(email)) return fail(authCopy.errors.emailOnAccount);

    setError("");
    setSubmitting(true);
    try {
      const trimmed = email.trim();
      await services.auth.sendRecoveryCode(trimmed);
      speech.speak(authCopy.sent(trimmed));
      router.push({ pathname: "/sent", params: { email: trimmed } });
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.emailOnAccount);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Reset your password</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Enter the email on your account. Cue sends a 6-digit code that works for 30 minutes.
      </Text>

      <Input label="Email" icon="mail" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.signupOrSigninOrForgot} detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={sendCode} disabled={submitting}>
          Send the code
        </Button>
        <Button
          tone="ghost"
          size="md"
          fullWidth
          icon="arrow-left"
          onPress={() => {
            speech.speak(authCopy.goSignin);
            router.push("/signin");
          }}
        >
          Back to sign in
        </Button>
      </View>
    </AppShell>
  );
}
