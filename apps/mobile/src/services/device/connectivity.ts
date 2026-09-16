import NetInfo from "@react-native-community/netinfo";
import type { Connectivity } from "@/services/contracts/device.ts";

export class DeviceConnectivity implements Connectivity {
  async isOnline(): Promise<boolean> {
    const state = await NetInfo.fetch();
    return !!state.isConnected && state.isInternetReachable !== false;
  }

  subscribe(callback: (online: boolean) => void): () => void {
    return NetInfo.addEventListener((state) => {
      callback(!!state.isConnected && state.isInternetReachable !== false);
    });
  }
}
