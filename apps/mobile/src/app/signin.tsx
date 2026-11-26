import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { Checkbox } from "@/components/ds/Checkbox.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import { authCopy } from "@/copy/index.ts";
import { TermsAgreement } from "@/features/terms/TermsAgreement.tsx";
import { termsAgreed } from "@/state/termsAgreement.ts";
import { resetAccountState } from "@/state/resetAccountState.ts";
import { isValidEmail } from "@/lib/validation.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function SigninScreen() {
  const chrome = useAppChrome("signin");
  const speech = useSpeechController();

  // From Create account, when the email there already has an account.
  const params = useLocalSearchParams<{ email?: string; existing?: string }>();
  const cameFromExistingSignup = params.existing === "1";
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  async function submitSignin() {
    if (!isValidEmail(email)) return fail(authCopy.errors.emailOnAccount);
    if (password.length < 8) return fail(authCopy.errors.passwordTooShort);
    if (!termsAgreed()) return fail(authCopy.errors.termsRequiredSignin);

    setError("");
    setSubmitting(true);
    try {
      const session = await services.auth.signIn({ email: email.trim(), password, keepSignedIn });
      if (keepSignedIn) {
        await services.sessionStorage.save(session);
      }
      setPassword("");
      resetAccountState(); // nothing from a previous account; the next sign-in asks for the terms again
      speech.speak(authCopy.signedIn);
      router.replace("/home");
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.emailOnAccount);
    } finally {
      setSubmitting(false);
    }
  }

  function togglePassword() {
    setShowPassword((v) => !v);
    speech.speak(showPassword ? authCopy.passwordShown : authCopy.passwordHidden);
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Sign in to Cue</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Your saved places and alert settings come with your account. Cue reads every field aloud.
      </Text>

      {cameFromExistingSignup ? <StatusAlert tone="info" title={authCopy.alertTitles.alreadyRegistered} detail={authCopy.alreadyRegistered} chevron={false} /> : null}

      <Input
        label="Email"
        icon="mail"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Input
        label="Password"
        icon="lock"
        placeholder="At least 8 characters"
        secureTextEntry={!showPassword}
        value={password}
        onChangeText={setPassword}
        autoComplete="password"
        textContentType="password"
      />
      <Button tone="ghost" size="md" icon={showPassword ? "eye-off" : "eye"} onPress={togglePassword}>
        {showPassword ? "Hide password" : "Show password"}
      </Button>

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.signupOrSigninOrForgot} detail={error} chevron={false} /> : null}

      <Checkbox label="Keep me signed in" checked={keepSignedIn} onChange={setKeepSignedIn} />
      <TermsAgreement />

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={submitSignin} disabled={submitting}>
          Sign in
        </Button>
        <Button
          tone="ghost"
          size="md"
          fullWidth
          onPress={() => {
            speech.speak(authCopy.goForgot);
            router.push("/forgot");
          }}
        >
          Forgot password?
        </Button>
      </View>
    </AppShell>
  );
}
