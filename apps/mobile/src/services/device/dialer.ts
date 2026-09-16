import { Linking } from "react-native";
import type { Dialer } from "@/services/contracts/device.ts";

export class DeviceDialer implements Dialer {
  async callNumber(phoneE164: string): Promise<void> {
    await Linking.openURL(`tel:${phoneE164}`);
  }
}
