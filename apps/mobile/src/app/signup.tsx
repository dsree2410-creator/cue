import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { Checkbox } from "@/components/ds/Checkbox.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { PasswordRequirementsCard } from "@/components/auth/PasswordRequirementsCard.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { AuthError } from "@/services/contracts/auth.ts";
import { authCopy, termsCopy, verifyEmailCopy } from "@/copy/index.ts";
import { signupPasswordRules } from "@/copy/passwordRules.ts";
import { isValidEmail } from "@/lib/validation.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function SignupScreen() {
  const chrome = useAppChrome("signup");
  const speech = useSpeechController();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  // The instant email check: a corrected address to offer, if the domain looked like a typo.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function fail(message: string) {
    setError(message);
    speech.speak(message, { interrupt: true });
  }

  /** Does the domain after the @ exist and accept mail? Blocks only a clear "no". */
  async function emailLooksReal(address: string): Promise<boolean> {
    const result = await services.emailCheck.check(address);
    if (result.status !== "bad") return true;
    const domain = address.slice(address.lastIndexOf("@") + 1);
    const problem = result.reason === "no_domain" ? verifyEmailCopy.noDomain(domain) : verifyEmailCopy.noMail(domain);
    setSuggestion(result.suggestion);
    fail(result.suggestion ? `${problem} ${verifyEmailCopy.didYouMean(result.suggestion)}` : problem);
    return false;
  }

  async function submitSignup() {
    if (name.trim().length < 2) return fail(authCopy.errors.nameRequired);
    if (!isValidEmail(email)) return fail(authCopy.errors.emailInvalid);
    const unmetRule = signupPasswordRules.find((rule) => !rule.test(password));
    if (unmetRule) return fail(`${unmetRule.text}.`);
    if (!agree) return fail(authCopy.errors.termsRequired);

    setError("");
    setSuggestion(null);
    setSubmitting(true);
    try {
      if (!(await emailLooksReal(email.trim()))) return;
      const result = await services.auth.signUp({ fullName: name.trim(), email: email.trim(), password, termsAccepted: agree });
      setPassword("");
      if (result.kind === "alreadyRegistered") {
        speech.speak(authCopy.alreadyRegistered, { interrupt: true });
        router.replace({ pathname: "/signin", params: { email: result.email, existing: "1" } });
        return;
      }
      if (result.kind === "confirmEmail") {
        // The emailed code proves the address is real and the user's.
        router.replace({ pathname: "/verifyEmail", params: { email: result.email } });
        return;
      }
      await services.sessionStorage.save(result.session);
      speech.speak(authCopy.accountCreated);
      router.replace("/permissions");
    } catch (e) {
      fail(e instanceof AuthError ? e.message : authCopy.errors.emailInvalid);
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
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Create your account</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Three fields, then setup continues. Cue reads each field aloud as you reach it.
      </Text>

      <Input
        label="Your name"
        icon="user"
        placeholder="What should Cue call you?"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
      />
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
        // Untagged password fields on a signup form are a well-known
        // trigger for Android's autofill/password-manager service to
        // misidentify this as an existing-login form and erratically
        // cycle focus between fields while trying to "help". Explicitly
        // marking this as a NEW password (not an existing one) fixes
        // that.
        autoComplete="password-new"
        textContentType="newPassword"
      />
      <Button tone="ghost" size="md" icon={showPassword ? "eye-off" : "eye"} onPress={togglePassword}>
        {showPassword ? "Hide password" : "Show password"}
      </Button>

      <PasswordRequirementsCard rules={signupPasswordRules} password={password} />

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
      <Checkbox label="I accept the terms and privacy notice" checked={agree} onChange={setAgree} />

      {error ? <StatusAlert tone="danger" title={authCopy.alertTitles.signupOrSigninOrForgot} detail={error} chevron={false} /> : null}
      {suggestion ? (
        <Button
          tone="outline"
          size="md"
          fullWidth
          icon="mail"
          onPress={() => {
            setEmail(suggestion);
            setSuggestion(null);
            setError("");
            speech.speak(verifyEmailCopy.useSuggestion(suggestion), { interrupt: true });
          }}
        >
          {verifyEmailCopy.useSuggestion(suggestion)}
        </Button>
      ) : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={submitSignup} disabled={submitting}>
          Create account and continue
        </Button>
        <Button
          tone="ghost"
          size="md"
          fullWidth
          onPress={() => {
            speech.speak(authCopy.goSignin);
            router.push("/signin");
          }}
        >
          I already have an account
        </Button>
      </View>
    </AppShell>
  );
}
