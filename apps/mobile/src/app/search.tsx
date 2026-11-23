import { useCallback, useRef, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import type { SavedPlaceRecord } from "@/services/contracts/backend.ts";
import { RouteError, type PlaceResult } from "@/services/contracts/navigation.ts";
import { distanceMeters, type LatLng } from "@/services/navigation/geo.ts";
import { setSearchDestination } from "@/features/navigation/searchDestination.ts";
import { canDictate, dictate, onStopCommand, voiceProblem } from "@/features/voice/dictation.ts";
import { placeDetail } from "./places.tsx";
import { mainCopy, parseChoice, searchCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

/** Waiting longer than this for a GPS fix to sort results by distance isn't worth it (the best fix so far is used). */
const NEAR_TIMEOUT_MS = 6000;
/** How long to wait for a place name, or a number, after Cue's prompt. */
const LISTEN_MS = 8000;

interface Found extends PlaceResult {
  meters: number | null;
}

const heading = {
  fontFamily: typography.fontFamily.body,
  fontWeight: typography.fontWeight.bold,
  fontSize: typography.fontSize.xs,
  letterSpacing: 1.5,
  textTransform: "uppercase" as const,
  color: colors.tealRamp[800],
};
const note = { fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted };

/** "Dilsukhnagar Main Road, Hyderabad" → "Dilsukhnagar Main Road". */
const area = (address: string) => address.split(",")[0]?.trim() || null;

/** Where the user is, if location is allowed and a fix comes quickly; null otherwise. */
async function whereAmI(): Promise<LatLng | null> {
  try {
    if ((await services.permissions.getLocationStatus()) !== "granted") return null;
    return await services.locationProvider.getCurrentPosition({ maxWaitMs: NEAR_TIMEOUT_MS, goodEnoughMeters: 30 });
  } catch {
    return null;
  }
}

export default function SearchScreen() {
  const chrome = useAppChrome("search");
  const speech = useSpeechController();
  const [places, setPlaces] = useState<SavedPlaceRecord[]>([]);
  const [query, setQuery] = useState("");
  // Step C: places found by name or address (Google Places).
  const [found, setFound] = useState<Found[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  /** Bumped by every new search or pick, so an old voice answer can't act on new results. */
  const generation = useRef(0);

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
        generation.current += 1;
      };
    }, []),
  );

  const trimmed = query.trim().toLowerCase();
  const results = trimmed ? places.filter((p) => p.label.toLowerCase().includes(trimmed)) : places.slice(0, 3);
  const noSavedMatch = trimmed.length > 0 && results.length === 0;

  function say(text: string, onDone?: () => void) {
    setStatus(text);
    // Something the user just asked for: it replaces routine speech still playing.
    speech.speak(text, { interrupt: true, ...(onDone ? { onDone } : {}) });
  }

  async function findPlaces(text: string) {
    const q = text.trim();
    if (q.length < 2 || busy) return;
    const mine = ++generation.current;
    setBusy(true);
    setFound(null);
    say(searchCopy.searching(q));
    try {
      const near = await whereAmI();
      const list = await services.placeSearch.search(q, near);
      if (mine !== generation.current) return;
      const withDistance = list.map((p) => ({ ...p, meters: near ? distanceMeters(near, p) : null }));
      setFound(withDistance);
      if (!withDistance.length) {
        say(searchCopy.noneFound(q));
        return;
      }
      readResults(withDistance, mine);
    } catch (err) {
      if (mine !== generation.current) return;
      say(err instanceof RouteError && err.code === "not_configured" ? searchCopy.notConfigured : searchCopy.unavailable);
    } finally {
      if (mine === generation.current) setBusy(false);
    }
  }

  /**
   * The list, one short sentence per result, so "stop" (voice) skips the
   * rest at once — even with TalkBack on. Then Cue listens for the number:
   * after the last sentence, or straight after "stop", never while it is
   * still talking (its own "2." isn't the answer).
   */
  function readResults(list: Found[], mine: number) {
    const sameName = (p: Found) => list.filter((q) => q.name === p.name).length > 1;
    const lines = list.map((p, i) => searchCopy.result(i + 1, p.name, sameName(p) ? area(p.address) : null, p.meters));
    setStatus([searchCopy.foundHeader(list.length), ...lines, searchCopy.choose(list.length)].join(" "));
    let listening = false;
    const listen = () => {
      offStop();
      if (listening || mine !== generation.current || !canDictate()) return;
      listening = true;
      void listenForChoice(list, mine);
    };
    const offStop = onStopCommand(listen);
    speech.speak(searchCopy.foundHeader(list.length));
    lines.forEach((line) => speech.speak(line));
    speech.speak(searchCopy.choose(list.length), { onDone: listen });
  }

  async function listenForChoice(list: Found[], mine: number) {
    const said = await dictate(LISTEN_MS);
    if (mine !== generation.current || said === null) return;
    const index = parseChoice(said, list.length);
    if (index === null) {
      say(searchCopy.pickAgain);
      return;
    }
    goTo(list[index]!);
  }

  async function voiceSearch() {
    if (!canDictate()) {
      say(searchCopy.noVoice);
      return;
    }
    const mine = ++generation.current;
    say(searchCopy.sayPlace, async () => {
      const heard = await dictate(LISTEN_MS);
      if (mine !== generation.current) return;
      if (!heard) {
        const problem = voiceProblem();
        say(problem === "noMicrophone" ? searchCopy.noMicrophone : problem === "unavailable" ? searchCopy.noVoice : searchCopy.notHeard);
        return;
      }
      setQuery(heard);
      void findPlaces(heard);
    });
  }

  function startGuiding(place: SavedPlaceRecord) {
    generation.current += 1;
    speech.speak(mainCopy.guidingTo(place.label), { interrupt: true });
    router.push({ pathname: "/guiding", params: { placeId: place.id } });
  }

  function goTo(place: Found) {
    generation.current += 1;
    const id = setSearchDestination(place);
    speech.speak(mainCopy.guidingTo(place.name), { interrupt: true });
    router.push({ pathname: "/guiding", params: { placeId: id } });
  }

  async function save(place: Found) {
    try {
      await services.places.addPlace({ label: place.name.slice(0, 80), icon: "map-pin", addressText: place.address || place.name, latitude: place.latitude, longitude: place.longitude });
      setSavedIds((ids) => [...ids, place.id]);
      setPlaces(await services.places.listPlaces());
      say(searchCopy.saved(place.name));
    } catch {
      say(searchCopy.saveFailed);
    }
  }

  return (
    <AppShell {...chrome}>
      <Input
        label="Destination"
        icon="search"
        placeholder="Say or type a place"
        hint={mainCopy.searchHint}
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        onSubmitEditing={() => void findPlaces(query)}
      />

      <Button tone="secondary" size="lg" fullWidth icon="mic" onPress={voiceSearch}>
        Say a destination
      </Button>
      <Button tone="outline" size="lg" fullWidth icon="search" onPress={() => void findPlaces(query)} disabled={trimmed.length < 2 || busy}>
        {searchCopy.findButton}
      </Button>

      {status ? (
        <Text testID="search-status" accessibilityLiveRegion="polite" style={note}>
          {status}
        </Text>
      ) : null}

      {found && found.length ? (
        <>
          <Text style={heading}>{searchCopy.resultsHeading}</Text>
          {found.map((p, i) => (
            <View key={p.id}>
              <ListRow icon="map-pin" title={`${i + 1}. ${p.name}`} detail={searchCopy.detail(p.address, p.meters)} onPress={() => goTo(p)} />
              {savedIds.includes(p.id) ? null : (
                <Button tone="ghost" size="sm" icon="plus" onPress={() => void save(p)} accessibilityLabel={searchCopy.saveLabel(p.name, p.address)}>
                  {searchCopy.saveButton}
                </Button>
              )}
            </View>
          ))}
        </>
      ) : null}

      <Text style={heading}>{trimmed ? "Matches" : "Recent"}</Text>

      {results.map((place) => (
        <ListRow key={place.id} icon={place.icon} title={place.label} detail={placeDetail(place)} onPress={() => startGuiding(place)} />
      ))}

      {noSavedMatch ? <Text style={note}>{found ? searchCopy.savedHeading + ": none match." : mainCopy.noResults(query)}</Text> : null}
    </AppShell>
  );
}
