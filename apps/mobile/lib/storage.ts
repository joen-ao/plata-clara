import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { chunkedStorage } from './chunked-storage';

const native = chunkedStorage({
  get: (k) => SecureStore.getItemAsync(k),
  set: (k, v) => SecureStore.setItemAsync(k, v),
  remove: (k) => SecureStore.deleteItemAsync(k),
});
const web: typeof native = {
  getItem: async (k) => localStorage.getItem(k),
  setItem: async (k, v) => localStorage.setItem(k, v),
  removeItem: async (k) => localStorage.removeItem(k),
};

export const deviceStorage = Platform.OS === 'web' ? web : native;
