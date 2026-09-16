import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as aesjs from "aes-js";
import * as Crypto from "expo-crypto";
import type { Session } from "@/services/contracts/auth.ts";
import type { SessionStorage } from "@/services/contracts/device.ts";

const ENCRYPTION_KEY_STORE_KEY = "cue.session.encryptionKey.v1";
const SESSION_STORAGE_KEY = "cue.session.v1";

/**
 * Section 10: "a Supabase session can exceed expo-secure-store's value
 * size limit on Android" (its backing, EncryptedSharedPreferences, caps
 * individual values around 2KB). This follows the pattern Supabase's own
 * Expo guidance documents: a random AES-256-CTR key lives in SecureStore
 * (small, and SecureStore itself is backed by the Android Keystore), and
 * the actual session — which can be arbitrarily large — is AES-encrypted
 * with that key and stored in AsyncStorage, which has no comparable size
 * ceiling. `aes-js` is pure JavaScript (no native module), so it runs
 * under Hermes without any additional native linking.
 *
 * M15 ("Keep me signed in"): callers only ever invoke `save()` when the
 * user opted in to persistence; "off" is implemented by simply never
 * writing here (the Session instead lives only in the AuthService's own
 * in-memory state for that process's lifetime).
 */
export class SecureSessionStorage implements SessionStorage {
  private async getOrCreateKey(): Promise<Uint8Array> {
    const existing = await SecureStore.getItemAsync(ENCRYPTION_KEY_STORE_KEY);
    if (existing) {
      return aesjs.utils.hex.toBytes(existing);
    }
    const keyBytes = await Crypto.getRandomBytesAsync(32); // AES-256
    const hex = aesjs.utils.hex.fromBytes(keyBytes);
    await SecureStore.setItemAsync(ENCRYPTION_KEY_STORE_KEY, hex, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return keyBytes;
  }

  async save(session: Session): Promise<void> {
    const key = await this.getOrCreateKey();
    const counter = await Crypto.getRandomBytesAsync(16);
    const plaintext = aesjs.utils.utf8.toBytes(JSON.stringify(session));
    const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(counter));
    const encrypted = cipher.encrypt(plaintext);
    const payload = {
      iv: aesjs.utils.hex.fromBytes(counter),
      data: aesjs.utils.hex.fromBytes(encrypted),
    };
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  }

  async load(): Promise<Session | null> {
    const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;

    try {
      const { iv, data } = JSON.parse(raw) as { iv: string; data: string };
      const key = await this.getOrCreateKey();
      const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(aesjs.utils.hex.toBytes(iv)));
      const decrypted = cipher.decrypt(aesjs.utils.hex.toBytes(data));
      const json = aesjs.utils.utf8.fromBytes(decrypted);
      return JSON.parse(json) as Session;
    } catch {
      // Corrupt or undecryptable — treat as no session rather than crash.
      await this.clear();
      return null;
    }
  }

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    await SecureStore.deleteItemAsync(ENCRYPTION_KEY_STORE_KEY);
  }
}
