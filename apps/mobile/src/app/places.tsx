import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** The prototype's own PLACES.detail: address + eta, except a place with a
 * note (the clinic's "Dr Rao · Wednesdays") shows the note alone instead. */
export function placeDetail(place: SavedPlaceRecord): string {
  if (place.note) return place.note;
  const { etaLabel } = services.routeGuide.getRouteSummary(place);
  return `${place.addressText} · ${etaLabel}`;
}

export default function PlacesScreen() {
  const chrome = useAppChrome("places");
  const speech = useSpeechController();
  const [places, setPlaces] = useState<SavedPlaceRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      services.places.listPlaces().then((list) => {
        if (!cancelled) setPlaces(list);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  function startGuiding(place: SavedPlaceRecord) {
    const lastSegment = placeDetail(place).split("·").pop()?.trim() ?? "";
    speech.speak(mainCopy.guidingTo(place.label, lastSegment));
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
          tone={place.id === "home" || place.id === "office" ? "teal" : "default"}
          title={place.label}
          detail={placeDetail(place)}
          onPress={() => startGuiding(place)}
        />
      ))}

      <Button
        tone="primary"
        size="lg"
        fullWidth
        icon="plus"
        style={{ marginTop: "auto" }}
        onPress={() => {
          speech.speak(mainCopy.addPlace);
          router.push("/addPlace");
        }}
      >
        Add a place
      </Button>
    </AppShell>
  );
}
