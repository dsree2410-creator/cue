import { Share } from "react-native";
import type { ShareSheet } from "@/services/contracts/device.ts";

export class DeviceShareSheet implements ShareSheet {
  async shareText(message: string): Promise<void> {
    await Share.share({ message });
  }
}
