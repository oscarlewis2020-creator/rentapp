import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const isWeb = Platform.OS === "web";
const hasWindow = typeof window !== "undefined";

export const universalStorage = {
  setItem: async (key: string, value: string): Promise<void> => {
    if (isWeb) {
      if (hasWindow && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }

    await SecureStore.setItemAsync(key, value);
  },
  getItem: async (key: string): Promise<string | null> => {
    if (isWeb) {
      if (hasWindow && window.localStorage) {
        window.localStorage.getItem(key);
      }
      return null;
    }

    return await SecureStore.getItemAsync(key);
  },
  removeItem: async (key: string): Promise<void> => {
    if (isWeb) {
      if (hasWindow && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};
