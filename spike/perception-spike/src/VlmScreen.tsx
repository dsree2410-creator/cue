import { useRef, useState } from "react";
import { Button, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { CameraView } from "expo-camera";
import { useLLMChatSession } from "react-native-executorch";
import { decodeJpegToRgba } from "./decodeImage";
import type { Session } from "./ExecuTorchScreen";

export type VlmConfig = Parameters<typeof useLLMChatSession>[0];

/**
 * On-device vision-language model (LFM2.5-VL via ExecuTorch). Unlike the COCO
 * detectors it is not limited to 80 classes, so it can name a door, a washing
 * machine or a fan — and the photo never leaves the phone. It is much slower
 * (seconds, not ~100 ms), so this is one-shot ("what's in front of me?"), not a loop.
 */
const PROMPT =
  "What is the main object in the centre of this photo? Reply with only its name, in at most three words.";
const QUICK_OBJECTS = ["person", "chair", "bottle", "laptop", "bed", "table", "door", "fan", "washing machine", "sink", "refrigerator", "cup"];

export function VlmScreen({
  config,
  modelKey,
  modelLabel,
  session,
}: {
  config: VlmConfig;
  modelKey: string;
  modelLabel: string;
  session: Session;
}) {
  const cameraRef = useRef<CameraView>(null);
  const { height: windowHeight } = useWindowDimensions();
  const vlm = useLLMChatSession(config, { resetOnTurn: true, generationConfig: { maxNewTokens: 12, temperature: 0 } });
  const [camKey, setCamKey] = useState(0);
  const [cameraStatus, setCameraStatus] = useState("starting…");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");
  const [timing, setTiming] = useState("");
  const [previewUri, setPreviewUri] = useState<string | undefined>(undefined);
  const [error, setError] = useState("");
  const [shown, setShown] = useState("");
  const [note, setNote] = useState("");
  const lastRef = useRef<{ answer: string; captureMs: number; decodeMs: number; vlmMs: number; w: number; h: number; mw: number; mh: number; exif?: number; dw: number; dh: number; rot: number } | null>(null);

  const ask = async () => {
    if (!cameraRef.current || !vlm.sendMessage) return;
    setBusy(true);
    setError("");
    setAnswer("…thinking");
    try {
      const t0 = Date.now();
      const photo = await cameraRef.current.takePictureAsync({ shutterSound: false, skipProcessing: true, quality: 0.5, exif: true });
      const captureMs = Date.now() - t0;
      const t1 = Date.now();
      const image = await decodeJpegToRgba(photo.uri, "auto");
      const decodeMs = Date.now() - t1;
      setPreviewUri(image.previewUri);
      const t2 = Date.now();
      let streamed = "";
      const result = await vlm.sendMessage(
        [{ kind: "image", image: { data: image.data, width: image.width, height: image.height, format: image.format, layout: image.layout } }, PROMPT],
        (tok) => {
          streamed += tok;
          setAnswer(streamed);
        },
      );
      const vlmMs = Date.now() - t2;
      const last = [...result.messages].reverse().find((m) => m.role === "assistant");
      const text = (typeof last?.content === "string" ? last.content : streamed).trim().replace(/[."]+$/g, "");
      setAnswer(text || "(no answer)");
      setTiming(`shutter ${captureMs}ms | decode ${decodeMs}ms | model ${vlmMs}ms | total ${captureMs + decodeMs + vlmMs}ms`);
      const exif = (photo.exif as { Orientation?: number } | undefined)?.Orientation;
      lastRef.current = { answer: text, captureMs, decodeMs, vlmMs, w: photo.width, h: photo.height, mw: image.width, mh: image.height, exif, dw: image.srcW, dh: image.srcH, rot: image.rotation };
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setAnswer("");
    } finally {
      setBusy(false);
    }
  };

  const record = () => {
    const what = shown.trim();
    const last = lastRef.current;
    if (!what) return setNote("Type (or tap) what you are pointing at first.");
    if (!last) return setNote("Tap \"What's in front of me?\" first.");
    session.onRecord({
      at: new Date().toISOString(),
      shown: what,
      modelKey,
      modelLabel,
      rotateFix: true,
      rotationMode: "auto",
      requestedSize: "default",
      frames: [
        {
          top: [{ label: last.answer, confidence: 1 }],
          center: { label: last.answer, confidence: 1, direction: "ahead" },
          captureMs: last.captureMs,
          decodeMs: last.decodeMs,
          detectMs: last.vlmMs,
          photoW: last.w,
          photoH: last.h,
          modelW: last.mw,
          modelH: last.mh,
          exifOrientation: last.exif,
          decodedW: last.dw,
          decodedH: last.dh,
          rotation: last.rot,
        },
      ],
    });
    lastRef.current = null;
    setNote(`Recorded #${session.trials.length + 1}: "${what}" → "${last.answer}". Ask again for the next object.`);
  };

  const status = vlm.error
    ? `Model error: ${String(vlm.error)}`
    : vlm.isReady
      ? "Model ready."
      : `Downloading/loading model… ${Math.round((vlm.downloadProgress ?? 0) * 100)}%`;

  return (
    <View style={styles.container}>
      <CameraView
        key={camKey}
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        pictureSize="640x480"
        onCameraReady={() => setCameraStatus("ready")}
        onMountError={(e) => setCameraStatus(`ERROR: ${e.message}`)}
      />
      <View style={[styles.panel, { height: Math.round(windowHeight * 0.55) }]}>
        <Text style={styles.heading} numberOfLines={2}>
          {modelLabel} — {status} | camera: {cameraStatus}
        </Text>
        <Button title={busy ? "Thinking…" : "What's in front of me?"} onPress={ask} disabled={busy || !vlm.isReady} />
        <View style={styles.answerRow}>
          {previewUri ? <Image source={{ uri: previewUri }} style={styles.preview} resizeMode="contain" /> : null}
          <View style={styles.flex1}>
            <Text style={styles.answer}>{answer || "Point at something, then tap the button."}</Text>
            <Text style={styles.timing}>{timing}</Text>
          </View>
        </View>
        {error ? <Text style={styles.error}>Error: {error}</Text> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} keyboardShouldPersistTaps="handled">
          {QUICK_OBJECTS.map((o) => (
            <Pressable key={o} onPress={() => setShown(o)} style={[styles.chip, shown === o && styles.chipOn]}>
              <Text style={styles.chipText}>{o}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex1]}
            value={shown}
            onChangeText={setShown}
            placeholder="What are you pointing at?"
            placeholderTextColor="#8aa0b8"
            autoCapitalize="none"
          />
          <Button title="Record" onPress={record} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          {note ? <Text style={styles.note}>{note}</Text> : null}
          <Button
            title="Restart camera"
            onPress={() => {
              setCameraStatus("starting…");
              setCamKey((k) => k + 1);
            }}
          />
          <Text style={styles.hint}>
            Share the report from the detector screen (tap RF-DETR Nano at the top) — VLM trials are included there.
          </Text>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1, minHeight: 90 },
  panel: { backgroundColor: "#0F1F3D", padding: 12, gap: 8 },
  flex1: { flex: 1 },
  heading: { color: "#fff", fontWeight: "700" },
  answerRow: { flexDirection: "row", gap: 10 },
  preview: { width: 100, height: 100, backgroundColor: "#000" },
  answer: { color: "#36e27a", fontSize: 22, fontWeight: "700" },
  timing: { color: "#cfe0f3", fontFamily: "monospace", fontSize: 12, marginTop: 6 },
  error: { color: "#ff8080", fontWeight: "700" },
  note: { color: "#ffd479", marginBottom: 6, fontSize: 13 },
  hint: { color: "#d6e3e8", fontSize: 12, marginTop: 8 },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  chips: { flexGrow: 0 },
  chip: { backgroundColor: "#1d3560", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, marginRight: 6 },
  chipOn: { backgroundColor: "#2f6fd6" },
  chipText: { color: "#fff", fontSize: 13 },
  input: { backgroundColor: "#16294d", color: "#fff", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
});
