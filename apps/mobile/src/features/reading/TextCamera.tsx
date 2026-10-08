import { useImperativeHandle, useRef, type Ref } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { CameraView } from "expo-camera";
import { GUIDE_INSET, type Size } from "@/services/perception/guide.ts";

// The camera for text recognition (PS9): a preview plus one silent photo on
// request, at the camera's full resolution, because small print needs every
// pixel. The white guide box (PS11) marks what is read: the photo is cut
// down to exactly that area before recognition (PS13).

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

export function TextCamera({ ref, onReady, onError, style }: TextCameraProps) {
  const camera = useRef<CameraView>(null);
  const view = useRef<Size | undefined>(undefined);
  useImperativeHandle(ref, () => ({
    async takePhoto() {
      const photo = await camera.current?.takePictureAsync({ shutterSound: false, quality: 0.95 });
      return photo?.uri ? { uri: photo.uri, view: view.current } : null;
    },
  }));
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
});
