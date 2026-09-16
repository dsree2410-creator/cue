import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { Badge } from "@/components/ds/Badge.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { PermissionStatus } from "@/services/contracts/device.ts";
import { setupCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

type PermissionKey = "camera" | "mic" | "location";

const PERMISSION_ICONS = { camera: "camera", mic: "mic", location: "map-pin" } as const;

function isGranted(status: PermissionStatus): boolean {
  return status === "granted";
}

/**
 * Camera/microphone/location are real device permissions (Section 1) —
 * unlike the prototype's `perms.grant()`, which freely toggles a permission
 * back off, Android has no API for an app to revoke its own grant. Tapping
 * an already-granted row opens the OS app-settings screen (the only real
 * place to change it further) instead of pretending to turn it off.
 */
export default function PermissionsScreen() {
  const chrome = useAppChrome("permissions");
  const speech = useSpeechController();

  const [statuses, setStatuses] = useState<Record<PermissionKey, PermissionStatus>>({
    camera: "undetermined",
    mic: "undetermined",
    location: "undetermined",
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [camera, mic, location] = await Promise.all([
        services.permissions.getCameraStatus(),
        services.permissions.getMicrophoneStatus(),
        services.permissions.getLocationStatus(),
      ]);
      if (!cancelled) setStatuses({ camera, mic, location });
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const allGranted = isGranted(statuses.camera) && isGranted(statuses.mic) && isGranted(statuses.location);

  async function togglePermission(key: PermissionKey) {
    const title = setupCopy.permissionTitles[key];
    if (isGranted(statuses[key])) {
      await services.permissions.openAppSettings();
      return;
    }
    const next =
      key === "camera" ? await services.permissions.requestCamera() : key === "mic" ? await services.permissions.requestMicrophone() : await services.permissions.requestLocation();
    setStatuses((s) => ({ ...s, [key]: next }));
    speech.speak(isGranted(next) ? setupCopy.permissionGranted(title) : setupCopy.permissionTurnedOff(title));
  }

  async function permsNext() {
    if (!allGranted) {
      const next = await services.permissions.requestLocation();
      setStatuses((s) => ({ ...s, location: next }));
      speech.speak(setupCopy.locationGranted);
      return;
    }
    speech.speak(setupCopy.stepTwoLookingForGlasses);
    router.push("/pairing");
  }

  function skipForNow() {
    speech.speak(setupCopy.stepTwoLookingForGlasses);
    router.push("/pairing");
  }

  const permDefs: { key: PermissionKey; title: string; detail: string }[] = [
    { key: "camera", title: setupCopy.permissionTitles.camera, detail: setupCopy.permissionDetails.camera },
    { key: "mic", title: setupCopy.permissionTitles.mic, detail: setupCopy.permissionDetails.mic },
    { key: "location", title: setupCopy.permissionTitles.location, detail: setupCopy.permissionDetails.location },
  ];

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Three permissions</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        Cue needs these to detect obstacles and speak them. Nothing leaves your phone.
      </Text>

      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        {permDefs.map((p) => {
          const granted = isGranted(statuses[p.key]);
          return (
            <ListRow
              key={p.key}
              icon={PERMISSION_ICONS[p.key]}
              tone={granted ? "teal" : "amber"}
              title={p.title}
              detail={p.detail}
              chevron={false}
              trailing={<Badge tone={granted ? "safe" : "warning"}>{granted ? "Granted" : "Needed"}</Badge>}
              onPress={() => togglePermission(p.key)}
            />
          );
        })}
      </View>

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={permsNext}>
          {allGranted ? "Continue to pairing" : "Allow location"}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={skipForNow}>
          Skip for now
        </Button>
      </View>
    </AppShell>
  );
}
