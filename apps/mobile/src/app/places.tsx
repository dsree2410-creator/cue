import { useCallback, useState } from "react";
import { Alert, Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { addPlaceCopy, mainCopy, placesCopy } from "@/copy/index.ts";
import { speakableAddress } from "@/services/navigation/routeSpeech.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/**
 * What a saved place shows under its name: its real address (or its note).
 * Final submission: no walk time — a real one needs a route request per
 * place; Guiding says the route service's own time and distance instead.
 * A place saved by GPS position with no street address says so rather than
 * showing bare coordinates.
 */
export function placeDetail(place: SavedPlaceRecord): string {
  if (place.note) return place.note;
  return speakableAddress(place.addressText) ?? addPlaceCopy.noAddress;
}

export default function PlacesScreen() {
  const chrome = useAppChrome("places");
  const speech = useSpeechController();
  const [places, setPlaces] = useState<SavedPlaceRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      // A failed load leaves the list as it was (a lost login opens sign-in, see _layout.tsx).
      services.places
        .listPlaces()
        .then((list) => {
          if (!cancelled) setPlaces(list);
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, []),
  );

  // Long press (TalkBack: double-tap and hold, or "Delete place" in the
  // actions menu) asks first, in a system dialog TalkBack reads out.
  function confirmDelete(place: SavedPlaceRecord) {
    speech.speak(placesCopy.confirmSpoken(place.label), { interrupt: true });
    Alert.alert(placesCopy.confirmTitle(place.label), placesCopy.confirmBody, [
      { text: placesCopy.cancel, style: "cancel", onPress: () => speech.speak(placesCopy.kept(place.label), { interrupt: true }) },
      { text: placesCopy.delete, style: "destructive", onPress: () => void remove(place) },
    ]);
  }

  async function remove(place: SavedPlaceRecord) {
    try {
      await services.places.deletePlace(place.id);
      setPlaces(await services.places.listPlaces());
      speech.speak(placesCopy.deleted(place.label), { interrupt: true });
    } catch {
      speech.speak(placesCopy.deleteFailed(place.label), { interrupt: true });
    }
  }

  function startGuiding(place: SavedPlaceRecord) {
    speech.speak(mainCopy.guidingTo(place.label), { interrupt: true });
    router.push({ pathname: "/guiding", params: { placeId: place.id } });
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {mainCopy.placesIntro}
      </Text>

      {places.map((place) => (
        <ListRow
          key={place.id}
          icon={place.icon}
          tone={place.icon === "house" || place.icon === "briefcase" ? "teal" : "default"}
          title={place.label}
          detail={placeDetail(place)}
          onPress={() => startGuiding(place)}
          onLongPress={() => confirmDelete(place)}
          longPressLabel={placesCopy.deleteAction}
          accessibilityHint={placesCopy.rowHint}
        />
      ))}

      <Button
        tone="primary"
        size="lg"
        fullWidth
        icon="plus"
        style={{ marginTop: "auto" }}
        onPress={() => {
          speech.speak(mainCopy.addPlace, { interrupt: true });
          router.push("/addPlace");
        }}
      >
        Add a place
      </Button>
    </AppShell>
  );
}
