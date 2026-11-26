import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "@/components/chrome/AppShell.tsx";
import { Button } from "@/components/ds/Button.tsx";
import { Input } from "@/components/ds/Input.tsx";
import { IconButton } from "@/components/ds/IconButton.tsx";
import { ListRow } from "@/components/ds/ListRow.tsx";
import { StatusAlert } from "@/components/ds/StatusAlert.tsx";
import { useAppChrome } from "@/navigation/useAppChrome.ts";
import { useSpeechController } from "@/speech/SpeechProvider.tsx";
import { services } from "@/services/container.ts";
import { MAX_SAVED_PLACES } from "@/services/contracts/backend.ts";
import { RouteError, type PlaceResult } from "@/services/contracts/navigation.ts";
import { distanceMeters, type LatLng } from "@/services/navigation/geo.ts";
import { spokenDistance } from "@/services/navigation/routeSpeech.ts";
import { canDictate, dictate, voiceProblem } from "@/features/voice/dictation.ts";
import type { SavedPlaceIcon } from "@cue/shared";
import { addPlaceCopy, searchCopy } from "@/copy/index.ts";
import { typography } from "@/theme/typography.ts";
import { colors } from "@/theme/colors.ts";

const ICON_CHOICES: SavedPlaceIcon[] = ["map-pin", "house", "briefcase", "train-front", "stethoscope", "coffee"];
/** Saving where you stand should be exact: wait up to 15 s for a GPS fix within 15 m. */
const HERE_TIMEOUT_MS = 15000;
const HERE_ACCURACY_M = 15;
const LISTEN_MS = 8000;

/** Where the place is: real coordinates, and its address (null when no street address is known). */
interface Chosen {
  latitude: number;
  longitude: number;
  address: string | null;
}

const label = { fontFamily: typography.fontFamily.body, fontWeight: typography.fontWeight.semibold, fontSize: typography.fontSize.sm, color: colors.text.heading };
const heading = {
  fontFamily: typography.fontFamily.body,
  fontWeight: typography.fontWeight.bold,
  fontSize: typography.fontSize.xs,
  letterSpacing: 1.5,
  textTransform: "uppercase" as const,
  color: colors.tealRamp[800],
};

/**
 * M11 design-gap screen, rebuilt for the final submission: a saved place is
 * a real address chosen from Google Places results, or the phone's exact
 * current GPS position (with the street address from the phone's own
 * geocoder). Its real coordinates are what Guiding routes to.
 */
export default function AddPlaceScreen() {
  const chrome = useAppChrome("addPlace");
  const speech = useSpeechController();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<(PlaceResult & { meters: number | null })[] | null>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<SavedPlaceIcon>("map-pin");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function say(text: string) {
    setStatus(text);
    speech.speak(text, { interrupt: true });
  }

  function fail(text: string) {
    setError(text);
    speech.speak(text, { interrupt: true });
  }

  async function here(): Promise<LatLng | null> {
    try {
      if ((await services.permissions.getLocationStatus()) !== "granted") return null;
      return await services.locationProvider.getCurrentPosition({ maxWaitMs: 6000, goodEnoughMeters: 50 });
    } catch {
      return null;
    }
  }

  async function findAddress() {
    const q = query.trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setError("");
    setResults(null);
    say(addPlaceCopy.searching(q));
    try {
      const near = await here();
      const list = await services.placeSearch.search(q, near);
      setResults(list.map((p) => ({ ...p, meters: near ? distanceMeters(near, p) : null })));
      say(list.length ? addPlaceCopy.found(list.length) : addPlaceCopy.noneFound(q));
    } catch (err) {
      fail(err instanceof RouteError && err.code === "not_configured" ? addPlaceCopy.searchNotConfigured : addPlaceCopy.searchUnavailable);
    } finally {
      setBusy(false);
    }
  }

  function choose(place: PlaceResult) {
    setChosen({ latitude: place.latitude, longitude: place.longitude, address: place.address || place.name });
    setResults(null);
    setError("");
    if (!name.trim()) setName(place.name.slice(0, 80));
    say(addPlaceCopy.chosen(place.name, place.address));
  }

  async function saveCurrentLocation() {
    if (busy) return;
    setBusy(true);
    setError("");
    setResults(null);
    try {
      const allowed =
        (await services.permissions.getLocationStatus()) === "granted" || (await services.permissions.requestLocation()) === "granted";
      if (!allowed) {
        fail(addPlaceCopy.locationDenied);
        return;
      }
      say(addPlaceCopy.locating);
      const fix = await services.locationProvider.getCurrentPosition({ maxWaitMs: HERE_TIMEOUT_MS, goodEnoughMeters: HERE_ACCURACY_M });
      const address = await services.locationProvider.addressOf(fix);
      setChosen({ latitude: fix.latitude, longitude: fix.longitude, address });
      say(addPlaceCopy.located(address));
    } catch {
      fail(addPlaceCopy.locationFailed);
    } finally {
      setBusy(false);
    }
  }

  async function listenForName() {
    if (!canDictate()) {
      fail(addPlaceCopy.noVoice);
      return;
    }
    speech.speak(addPlaceCopy.listening, {
      interrupt: true,
      onDone: async () => {
        const heard = await dictate(LISTEN_MS);
        if (!heard) {
          if (voiceProblem() === "noMicrophone") fail(searchCopy.noMicrophone);
          return;
        }
        setName(heard.slice(0, 80));
        say(addPlaceCopy.heard(heard));
      },
    });
  }

  async function save() {
    const trimmed = name.trim();
    if (!chosen) {
      fail(addPlaceCopy.locationRequired);
      return;
    }
    if (!trimmed) {
      fail(addPlaceCopy.nameRequired);
      return;
    }
    setBusy(true);
    try {
      const existing = await services.places.listPlaces();
      if (existing.length >= MAX_SAVED_PLACES) {
        fail(addPlaceCopy.placeLimitReached);
        return;
      }
      await services.places.addPlace({
        label: trimmed.slice(0, 80),
        icon,
        // No street address known: the exact GPS position stands in (never said aloud as numbers).
        addressText: (chosen.address ?? `${chosen.latitude.toFixed(5)}, ${chosen.longitude.toFixed(5)}`).slice(0, 200),
        latitude: chosen.latitude,
        longitude: chosen.longitude,
      });
      speech.speak(addPlaceCopy.saved(trimmed), { interrupt: true });
      router.replace("/places");
    } catch {
      fail(addPlaceCopy.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell {...chrome}>
      <Text style={{ fontFamily: typography.fontFamily.heading, fontSize: 26, lineHeight: 26 * 1.2, color: colors.text.heading }}>Add a place</Text>
      <Text style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, lineHeight: typography.fontSize.body * 1.55, color: colors.text.body }}>
        {addPlaceCopy.intro}
      </Text>

      <Input
        label={addPlaceCopy.addressLabel}
        icon="search"
        placeholder="e.g. Apollo Pharmacy, Banjara Hills"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        onSubmitEditing={() => void findAddress()}
      />
      <Button tone="outline" size="lg" fullWidth icon="search" onPress={() => void findAddress()} disabled={query.trim().length < 2 || busy}>
        {addPlaceCopy.findAddress}
      </Button>
      <Button tone="secondary" size="lg" fullWidth icon="map-pin" onPress={() => void saveCurrentLocation()} disabled={busy}>
        {addPlaceCopy.useCurrent}
      </Button>

      {status ? (
        <Text testID="add-place-status" accessibilityLiveRegion="polite" style={{ fontFamily: typography.fontFamily.body, fontSize: typography.fontSize.body, color: colors.text.muted }}>
          {status}
        </Text>
      ) : null}

      {results && results.length ? (
        <>
          <Text style={heading}>{addPlaceCopy.resultsHeading}</Text>
          {results.map((p) => (
            <ListRow
              key={p.id}
              icon="map-pin"
              title={p.name}
              detail={[p.address, p.meters !== null ? spokenDistance(p.meters) : null].filter(Boolean).join(" · ")}
              onPress={() => choose(p)}
            />
          ))}
        </>
      ) : null}

      {chosen ? <StatusAlert tone="safe" title={addPlaceCopy.selectedTitle} detail={chosen.address ?? addPlaceCopy.noAddress} chevron={false} /> : null}

      <Input label={addPlaceCopy.nameLabel} icon="user" placeholder="e.g. Grandma's house" value={name} onChangeText={setName} />
      <Button tone="ghost" size="md" fullWidth icon="mic" onPress={listenForName}>
        {addPlaceCopy.sayName}
      </Button>

      <Text style={label}>{addPlaceCopy.iconLabel}</Text>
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
        <Button tone="primary" size="lg" fullWidth onPress={save} disabled={busy}>
          {addPlaceCopy.save}
        </Button>
        <Button tone="ghost" size="md" fullWidth onPress={() => router.replace("/places")}>
          {addPlaceCopy.cancel}
        </Button>
      </View>
    </AppShell>
  );
}
