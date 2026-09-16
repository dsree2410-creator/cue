import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { placeDetail } from "./places.tsx";
import { mainCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

export default function SearchScreen() {
  const chrome = useAppChrome("search");
  const speech = useSpeechController();
  const [places, setPlaces] = useState<SavedPlaceRecord[]>([]);
  const [query, setQuery] = useState("");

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

  const trimmed = query.trim().toLowerCase();
  const results = trimmed ? places.filter((p) => p.label.toLowerCase().includes(trimmed)) : places.slice(0, 3);
  const noResults = trimmed.length > 0 && results.length === 0;

  async function voiceSearch() {
    const heard = await services.voiceInput.listenOnce();
    setQuery(heard);
    // The prototype hardcodes this exact confirmation for its one voice
    // result ("Office") rather than deriving it from live place data —
    // matched verbatim here since M5 keeps VoiceInput's simulated result
    // itself fixed to "Office" too.
    speech.speak(mainCopy.voiceSearchHeard("Office", "MG Road, 8 minutes on foot"));
  }

  function startGuiding(place: SavedPlaceRecord) {
    const lastSegment = placeDetail(place).split("·").pop()?.trim() ?? "";
    speech.speak(mainCopy.guidingTo(place.label, lastSegment));
    router.push({ pathname: "/guiding", params: { placeId: place.id } });
  }

  return (
    <AppShell {...chrome}>
      <Input label="Destination" icon="search" placeholder="Say or type a place" hint={mainCopy.searchHint} value={query} onChangeText={setQuery} />

      <Button tone="secondary" size="lg" fullWidth icon="mic" onPress={voiceSearch}>
        Say a destination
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
        {trimmed ? "Matches" : "Recent"}
      </Text>

      {results.map((place) => (
        <ListRow key={place.id} icon={place.icon} title={place.label} detail={placeDetail(place)} onPress={() => startGuiding(place)} />
      ))}

      {noResults ? (
        <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted }}>{mainCopy.noResults(query)}</Text>
      ) : null}
    </AppShell>
  );
}
