import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { PasswordRequirementsCard } from "@/components/auth/PasswordRequirementsCard.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import type { ResetOrigin } from "@/navigation/backBehavior.ts";
import { authCopy } from "@/copy/index.ts";
import { resetPasswordRules } from "@/copy/passwordRules.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** Reached either from the forgot-password flow or from profile/settings'
 * change-password action; the caller passes `?from=` so both back
 * (resolveChromeBack) and this screen's own copy/behavior know which. */
export default function ResetScreen() {
  const { from } = useLocalSearchParams<{ from?: ResetOrigin }>();
  const resetOrigin: ResetOrigin = from ?? "forgot";
  const chrome = useAppChrome("reset", { resetOrigin });
  const speech = useSpeechController();

  const needsCurrent = resetOrigin !== "forgot";
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function fail(message: string) {
    setError(message);
    speech.speak(message);
  }

  function togglePassword() {
    setShowPassword((v) => !v);
    speech.speak(showPassword ? authCopy.passwordShown : authCopy.passwordHidden);
  }

  async function savePassword() {
    if (needsCurrent && currentPassword.length < 8) return fail(authCopy.errors.currentPasswordRequired);
    const unmetRule = resetPasswordRules.find((rule) => !rule.test(password, confirmPassword));
    if (unmetRule) return fail(`${unmetRule.text}.`);

    setError("");
    setSubmitting(true);
    try {
      await services.auth.updatePassword({ newPassword: password, currentPassword: needsCurrent ? currentPassword : undefined });
      await services.auth.signOutOtherSessions();
      setCurrentPassword("");
      setPassword("");
      setConfirmPassword("");
      if (needsCurrent) {
        speech.speak(authCopy.passwordChangedInPlace);
        router.replace(`/${resetOrigin}`);
      } else {
        speech.speak(authCopy.passwordChangedFromReset);
        router.replace("/done");
      }
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.currentPasswordRequired);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>
        {needsCurrent ? "Change your password" : "Choose a new password"}
      </Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Cue confirms each requirement out loud as you type.
      </Text>

      {needsCurrent ? (
        <Input
          label="Current password"
          icon="lock"
          placeholder="Your password today"
          secureTextEntry={!showPassword}
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
      ) : null}
      <Input
        label="New password"
        icon="lock"
        placeholder="At least 8 characters"
        secureTextEntry={!showPassword}
        value={password}
        onChangeText={setPassword}
      />
      <Input
        label="Confirm new password"
        icon="lock"
        placeholder="Type it again"
        secureTextEntry={!showPassword}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />
      <Button tone="ghost" size="md" icon={showPassword ? "eye-off" : "eye"} onPress={togglePassword}>
        {showPassword ? "Hide password" : "Show password"}
      </Button>

      <PasswordRequirementsCard rules={resetPasswordRules} password={password} confirm={confirmPassword} />

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.passwordNotSaved} detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto" }}>
        <Button tone="primary" size="lg" fullWidth onPress={savePassword} disabled={submitting}>
          Save password
        </Button>
      </View>
    </AppShell>
  );
}
