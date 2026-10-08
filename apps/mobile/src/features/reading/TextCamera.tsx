import { useImperativeHandle, useRef, type Ref } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { CameraView } from "expo-camera";

// The camera for text recognition (PS9): a preview plus one silent photo on
// request. Unlike Guiding's camera it keeps the camera's full resolution,
// because small print needs every pixel.

export interface TextCameraHandle {
  /** A photo's file URI, or null if the camera isn't ready. */
  takePhoto(): Promise<string | null>;
}

export interface TextCameraProps {
  ref?: Ref<TextCameraHandle>;
  onReady?: () => void;
  onError?: (message: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function TextCamera({ ref, onReady, onError, style }: TextCameraProps) {
  const camera = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({
    async takePhoto() {
      const photo = await camera.current?.takePictureAsync({ shutterSound: false, quality: 0.9 });
      return photo?.uri ?? null;
    },
  }));
  return (
    <View style={[styles.frame, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        animateShutter={false}
        onCameraReady={onReady}
        onMountError={(e) => onError?.(e.message)}
      />
      {/* PS11: the central area Cue reads from — main text goes inside it. */}
      <View pointerEvents="none" testID="text-camera-guide" style={styles.guide} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderRadius: 16, backgroundColor: "#000" },
  guide: { position: "absolute", top: "10%", bottom: "10%", left: "10%", right: "10%", borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", borderRadius: 12 },
});
