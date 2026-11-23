import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Card } from "@/components/ds/Card.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { Badge } from "@/components/ds/Badge.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useExitOnDoubleBack } from "@/navigation/useExitOnDoubleBack.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { askPermission } from "@/features/permissions/askPermission.ts";
import { readSetupComplete } from "@/navigation/setupGate.ts";
import { mainCopy, readCopy } from "@/copy/index.ts";
import type { PermissionStatus } from "@/services/contracts/device.ts";
import type { AlertDetail } from "@cue/shared";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const VERBOSITY_LABEL: Record<AlertDetail, string> = { brief: "Brief", normal: "Normal", detailed: "Detailed" };

export default function HomeScreen() {
  const onRequestExitApp = useExitOnDoubleBack();
  const chrome = useAppChrome("home", { onRequestExitApp });
  const speech = useSpeechController();

  // Real status from the phone: is Cue allowed to use the camera and location?
  const [camera, setCamera] = useState<PermissionStatus | null>(null);
  const [location, setLocation] = useState<PermissionStatus | null>(null);
  const [verbosity, setVerbosity] = useState<AlertDetail>("normal");
  const [setupComplete, setSetupComplete] = useState(true);
  const [contactName, setContactName] = useState("your contact");

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      async function load() {
        // Settings and contacts come from the server. If it can't answer (no
        // signal, or the login stopped working), Home still opens with the
        // defaults instead of failing with an unhandled error; the launch
        // check sends a login that is really dead back to Sign in.
        const [settings, complete, contacts, cameraStatus, locationStatus] = await Promise.all([
          services.settings.getSettings().catch(() => null),
          readSetupComplete(),
          services.emergencyContact.listContacts().catch(() => null),
          services.permissions.getCameraStatus(),
          services.permissions.getLocationStatus(),
        ]);
        if (cancelled) return;
        if (settings) setVerbosity(settings.alertDetail);
        setSetupComplete(complete);
        if (contacts) setContactName(contacts[0]?.name ?? "your contact");
        setCamera(cameraStatus);
        setLocation(locationStatus);
      }
      void load();
      // Back from Android Settings (or anywhere else): show what Android says
      // now, e.g. a camera "Only this time" grant that has since expired.
      const unsubscribe = services.appLifecycle.addStateListener((state) => {
        if (state === "active") void load();
      });
      return () => {
        cancelled = true;
        unsubscribe();
      };
    }, []),
  );

  const cameraOn = camera === "granted";
  const locationOn = location === "granted";
  const launchLine = `"${mainCopy.statusLine(cameraOn, locationOn)}"`;

  /** Ask for a permission that is off; if Android won't ask again, open Cue's settings page. */
  async function allow(kind: "camera" | "location") {
    if (!setupComplete) {
      router.push("/permissions");
      return;
    }
    const current = kind === "camera" ? camera : location;
    if (current === "granted") {
      speech.speak(kind === "camera" ? mainCopy.cameraAllowed : mainCopy.locationAllowed, { interrupt: true });
      return;
    }
    // Android's popup; if Android won't show it any more, Cue's settings page opens.
    const next = await askPermission(kind, (line) => speech.speak(line, { interrupt: true }));
    if (kind === "camera") setCamera(next);
    else setLocation(next);
  }

  function goSearch() {
    speech.speak(mainCopy.whereTo);
    router.push("/search");
  }

  function goSos() {
    speech.speak(mainCopy.emergencyHoldTarget(contactName));
    router.push("/sos");
  }

  // PS9: English and Hindi text recognition with ML Kit.
  function goReadText() {
    speech.speak(readCopy.opening);
    router.push("/readText");
  }

  function goDetect() {
    router.push("/detect");
  }

  function goSettings() {
    speech.speak(mainCopy.settingsAlertDetailIs(VERBOSITY_LABEL[verbosity]));
    router.push("/settings");
  }

  return (
    <AppShell {...chrome}>
      <Card tone="brand" padding="lg">
        <Text
          style={{
            fontFamily: typography.fontFamily.body,
            fontWeight: typography.fontWeight.bold,
            fontSize: typography.fontSize.xs,
            letterSpacing: 1.5,
            textTransform: "uppercase",
            color: colors.brand.amber,
          }}
        >
          Spoken on launch
        </Text>
        <Text style={{ marginTop: 10, fontFamily: typography.fontFamily.heading, fontSize: 21, lineHeight: 21 * 1.35, color: "#fff" }}>{launchLine}</Text>
      </Card>

      <Button tone="secondary" size="lg" fullWidth icon="navigation" onPress={goSearch}>
        Start guiding
      </Button>

      <Button tone="danger" size="md" fullWidth icon="phone" onPress={goSos}>
        Emergency call
      </Button>

      <Button tone="accent" size="md" fullWidth icon="scan-text" onPress={goReadText}>
        {readCopy.homeButton}
      </Button>

      {/* Obstacle detection without a destination, e.g. at home (2026-11-23). */}
      <Button tone="bright" size="md" fullWidth icon="scan-line" onPress={goDetect}>
        {mainCopy.detectButton}
      </Button>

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
        Status
      </Text>
      <View style={{ borderWidth: 1, borderColor: colors.border.subtle, borderRadius: 16, backgroundColor: colors.surface.card, overflow: "hidden" }}>
        {setupComplete ? (
          <>
            <ListRow
              icon="camera"
              tone={cameraOn ? "teal" : "amber"}
              title="Camera"
              detail={cameraOn ? "Allowed: obstacles and reading" : "Not allowed: tap to allow"}
              chevron={false}
              trailing={<Badge tone={cameraOn ? "safe" : "danger"}>{cameraOn ? "On" : "Off"}</Badge>}
              onPress={() => void allow("camera")}
            />
            <ListRow
              icon="map-pin"
              tone={locationOn ? "teal" : "amber"}
              title="Location"
              detail={locationOn ? "Allowed: directions and saving places" : "Not allowed: tap to allow"}
              chevron={false}
              trailing={<Badge tone={locationOn ? "safe" : "danger"}>{locationOn ? "On" : "Off"}</Badge>}
              onPress={() => void allow("location")}
            />
          </>
        ) : (
          <ListRow
            icon="camera"
            tone="amber"
            title="Setup"
            detail="Finish setup to allow the camera and location"
            trailing={<Badge tone="warning">Needed</Badge>}
            onPress={() => router.push("/permissions")}
          />
        )}
        <ListRow icon="volume-2" title="Alert detail" detail={VERBOSITY_LABEL[verbosity]} onPress={goSettings} />
      </View>
    </AppShell>
  );
}
