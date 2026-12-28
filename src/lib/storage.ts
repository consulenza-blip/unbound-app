import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Archivio delle impostazioni e dei token: sul telefono il portachiavi (SecureStore),
 * nel browser dell'app web per computer il localStorage (SecureStore lì non esiste).
 */
const web = {
  getItemAsync: async (key: string): Promise<string | null> => globalThis.localStorage?.getItem(key) ?? null,
  setItemAsync: async (key: string, value: string): Promise<void> => {
    globalThis.localStorage?.setItem(key, value);
  },
  deleteItemAsync: async (key: string): Promise<void> => {
    globalThis.localStorage?.removeItem(key);
  },
};

export const storage = Platform.OS === 'web' ? web : {
  getItemAsync: (key: string) => SecureStore.getItemAsync(key),
  setItemAsync: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  deleteItemAsync: (key: string) => SecureStore.deleteItemAsync(key),
};
