import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { resetAccountState } from "@/state/resetAccountState.ts";
import type { ProfileRecord } from "@/services/contracts/backend.ts";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

function initialsFor(fullName: string): string {
  return fullName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function ProfileScreen() {
  const chrome = useAppChrome("profile");
  const speech = useSpeechController();
  const [profile, setProfile] = useState<ProfileRecord | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      services.profile.getProfile().then((p) => {
        if (cancelled) return;
        setProfile(p);
        speech.speak(mainCopy.profileSpoken(p.fullName, p.email));
      }).catch(() => undefined);
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  async function resetPasswordByEmail() {
    if (!profile) return;
    await services.auth.sendRecoveryCode(profile.email);
    router.push({ pathname: "/sent", params: { email: profile.email } });
  }

  async function signOut() {
    // Sign out on this phone even if the server can't be reached: the saved
    // login is forgotten either way.
    await services.auth.signOut().catch(() => undefined);
    await services.sessionStorage.clear().catch(() => undefined);
    resetAccountState();
    router.replace("/welcome");
  }

  return (
    <AppShell {...chrome}>
      <View style={{ backgroundColor: colors.brand.navy, borderRadius: 16, padding: 22, flexDirection: "row", alignItems: "center", gap: 18 }}>
        <View style={{ width: 72, height: 72, borderRadius: 999, backgroundColor: colors.brand.teal, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, fontWeight: typography.fontWeight.bold, color: "#fff" }}>
            {profile ? initialsFor(profile.fullName) : ""}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 24, lineHeight: 24 * 1.2, color: "#fff" }}>{profile?.fullName}</Text>
          <Text style={{ fontFamily: typography.fontFamily.body, fontSize: 17, color: "#E7ECF4" }}>{profile?.email}</Text>
        </View>
      </View>

      <Text
        style={{
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.bold,
          fontSize: typography.fontSize.xs,
          letterSpacing: 1.5,
          textTransform: "uppercase",
          color: colors.tealRamp[800],
        }}
      >
        Password
      </Text>
      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        <ListRow
          icon="lock"
          tone="teal"
          title="Change password"
          detail="You will need your current password"
          onPress={() => router.push({ pathname: "/reset", params: { from: "profile" } })}
        />
        <ListRow icon="mail" tone="amber" title="Reset password by email" detail={`Cue sends a 6-digit code to ${profile?.email ?? ""}`} onPress={resetPasswordByEmail} />
      </View>

      <Text
        style={{
          fontFamily: typography.fontFamily.body,
          fontWeight: typography.fontWeight.bold,
          fontSize: typography.fontSize.xs,
          letterSpacing: 1.5,
          textTransform: "uppercase",
          color: colors.tealRamp[800],
        }}
      >
        Account
      </Text>
      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        <ListRow icon="settings" title="Settings" detail="Alert detail, audio and emergency contact" onPress={() => router.push("/settings")} />
        <ListRow icon="log-out" title="Sign out" detail="Saved places stay on your account" onPress={signOut} />
      </View>
    </AppShell>
  );
}
