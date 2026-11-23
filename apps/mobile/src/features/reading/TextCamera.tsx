import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { CameraView } from "expo-camera";
import { GUIDE_INSET, type Size } from "@/services/perception/guide.ts";
import { UsbCameraPreview, usbCamera } from "@/services/device/usbCamera.ts";
import { GlassesCameraController, type GlassesState } from "@/features/guiding/glassesCamera.ts";

// The camera for text recognition (PS9): a preview plus one silent photo on
// request, at the camera's full resolution, because small print needs every
// pixel. The white guide box (PS11) marks what is read: the photo is cut
// down to exactly that area before recognition (PS13).
//
// The glasses camera (USB, services/device/usbCamera.ts) is used whenever it
// is plugged in and opens, as in Guiding; otherwise, and the moment it is
// unplugged or stops sending pictures, the phone's own camera. Before this,
// Read text always used the phone camera, even with the glasses plugged in.

export interface TextCameraHandle {
  /** A photo, with the preview's on-screen size so the guide box can be found in it; null if not ready. */
  takePhoto(): Promise<{ uri: string; view: Size | undefined } | null>;
}

export interface TextCameraProps {
  ref?: Ref<TextCameraHandle>;
  onReady?: () => void;
  onError?: (message: string) => void;
  style?: StyleProp<ViewStyle>;
}

const INSET = `${Math.round(GUIDE_INSET * 100)}%` as const;
/** JPEG quality of a glasses photo for reading (same as a reading during Guiding). */
const GLASSES_READ_QUALITY = 95;

export function TextCamera({ ref, onReady, onError, style }: TextCameraProps) {
  const camera = useRef<CameraView>(null);
  const view = useRef<Size | undefined>(undefined);
  const controller = useRef<GlassesCameraController | null>(null);
  const [glasses, setGlasses] = useState<GlassesState>({ kind: "absent" });
  const glassesOpen = glasses.kind === "open" && usbCamera !== null;

  useEffect(() => {
    if (!usbCamera) return;
    const c = new GlassesCameraController(usbCamera, (state) => setGlasses(state));
    controller.current = c;
    c.start();
    return () => {
      c.stop();
      controller.current = null;
    };
  }, []);

  // The glasses need no preview to start: ready as soon as they're open.
  // (The phone's preview reports ready itself when it's shown again.)
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  });
  useEffect(() => {
    if (glassesOpen) readyRef.current?.();
  }, [glassesOpen]);

  useImperativeHandle(ref, () => ({
    async takePhoto() {
      if (glassesOpen && usbCamera) {
        try {
          const photo = await usbCamera.takePhoto(GLASSES_READ_QUALITY);
          // With the live preview, the guide box is placed exactly as on the
          // phone camera's preview; without it, it's found in the whole picture.
          return { uri: photo.uri, view: UsbCameraPreview ? view.current : undefined };
        } catch (err) {
          // Back to the phone camera; the next reading uses it.
          controller.current?.reportBroken(err instanceof Error ? err.message : String(err));
          throw err;
        }
      }
      const photo = await camera.current?.takePictureAsync({ shutterSound: false, quality: 0.95 });
      return photo?.uri ? { uri: photo.uri, view: view.current } : null;
    },
  }));

  if (glassesOpen) {
    // Live picture from the glasses (when this build has it), the same guide
    // box as the phone camera, and a label saying which camera is in use.
    return (
      <View
        style={[styles.frame, styles.glasses, style]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        testID="text-camera-glasses"
        onLayout={(e) => {
          view.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
        }}
      >
        {UsbCameraPreview ? <UsbCameraPreview style={StyleSheet.absoluteFill} /> : null}
        <Text style={[styles.glassesText, UsbCameraPreview ? styles.glassesLabel : null]}>Glasses camera</Text>
        <View pointerEvents="none" style={styles.guide} />
      </View>
    );
  }

  return (
    <View
      style={[styles.frame, style]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      onLayout={(e) => {
        view.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
      }}
    >
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        animateShutter={false}
        onCameraReady={onReady}
        onMountError={(e) => onError?.(e.message)}
      />
      {/* Only the text inside this box is read (PS11, PS13). */}
      <View pointerEvents="none" testID="text-camera-guide" style={styles.guide} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderRadius: 16, backgroundColor: "#000" },
  guide: { position: "absolute", top: INSET, bottom: INSET, left: INSET, right: INSET, borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", borderRadius: 12 },
  glasses: { alignItems: "center", justifyContent: "center" },
  glassesText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  // Over the live picture: small, in a corner, on a dark chip so it reads on any scene.
  glassesLabel: { position: "absolute", top: 8, left: 8, fontSize: 13, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: "rgba(0,0,0,0.6)", overflow: "hidden" },
});
