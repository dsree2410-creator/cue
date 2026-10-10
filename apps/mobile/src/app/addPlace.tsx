import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { IconButton } from "@/components/ds/IconButton.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { MAX_SAVED_PLACES } from "@/services/contracts/backend.ts";
import type { SavedPlaceIcon } from "@cue/shared";
import { addPlaceCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const ICON_CHOICES: SavedPlaceIcon[] = ["map-pin", "house", "briefcase", "train-front", "stethoscope", "coffee"];

/** M11 design-gap screen — no counterpart in the design bundle. Voice
 * naming reuses the same simulated VoiceInput as search (M5: always
 * resolves "Office"), so a typed-name fallback is the practical path to a
 * custom place name; location comes from the real device GPS. */
export default function AddPlaceScreen() {
  const chrome = useAppChrome("addPlace");
  const speech = useSpeechController();

  const [name, setName] = useState("");
  const [icon, setIcon] = useState<SavedPlaceIcon>("map-pin");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function listenForName() {
    speech.speak(addPlaceCopy.listening);
    const heard = await services.voiceInput.listenOnce();
    setName(heard);
    speech.speak(addPlaceCopy.heard(heard));
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(addPlaceCopy.nameRequired);
      speech.speak(addPlaceCopy.nameRequired);
      return;
    }

    const existing = await services.places.listPlaces();
    if (existing.length >= MAX_SAVED_PLACES) {
      setError(addPlaceCopy.placeLimitReached);
      speech.speak(addPlaceCopy.placeLimitReached);
      return;
    }

    setError("");
    setSaving(true);
    speech.speak(addPlaceCopy.recordingLocation);
    try {
      // A saved place should be where you really are: wait up to 15 s for a GPS fix within 15 m.
      const position = await services.locationProvider.getCurrentPosition({ maxWaitMs: 15000, goodEnoughMeters: 15 });
      await services.places.addPlace({
        label: trimmed,
        icon,
        addressText: `${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)}`,
        latitude: position.latitude,
        longitude: position.longitude,
      });
      speech.speak(addPlaceCopy.locationRecorded(trimmed));
      router.replace("/places");
    } catch {
      setError(addPlaceCopy.locationFailed);
      speech.speak(addPlaceCopy.locationFailed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Add a place</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {addPlaceCopy.intro}
      </Text>

      <Button tone="secondary" size="lg" fullWidth icon="mic" onPress={listenForName}>
        Say the name
      </Button>

      <Input label={addPlaceCopy.typedFallbackLabel} icon="user" placeholder="e.g. Grandma's house" value={name} onChangeText={setName} />

      <Text style={{ fontFamily: typography.fontFamily.body, fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.sm, color: colors.text.heading }}>
        {addPlaceCopy.iconLabel}
      </Text>
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        {ICON_CHOICES.map((choice) => (
          <IconButton
            key={choice}
            icon={choice}
            accessibilityLabel={choice.replace("-", " ")}
            tone={choice === icon ? "solid" : "soft"}
            onPress={() => setIcon(choice)}
          />
        ))}
      </View>

      {error ? <StatusAlert tone="danger" title="Place Not Saved" detail={error} chevron={false} /> : null}

      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button tone="primary" size="lg" fullWidth onPress={save} disabled={saving}>
          {addPlaceCopy.save}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={() => router.replace("/places")}>
          {addPlaceCopy.cancel}
        </Button>
      </View>
    </AppShell>
  );
}
