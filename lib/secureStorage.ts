import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Secure Storage Adapter for Supabase Auth
 * 
 * Uses expo-secure-store on native platforms for encrypted storage.
 * Falls back to a basic implementation on web (if needed).
 * 
 * Security benefits:
 * - Tokens encrypted at rest
 * - Protected by device keychain/keystore
 * - Not accessible to other apps
 */

const STORAGE_KEY_PREFIX = 'dap_auth_';

// SecureStore has a 2048 byte limit per item
// Supabase sessions can exceed this, so we chunk if needed
const CHUNK_SIZE = 1800;

function getChunkKey(key: string, index: number): string {
  return `${STORAGE_KEY_PREFIX}${key}_chunk_${index}`;
}

function getMetaKey(key: string): string {
  return `${STORAGE_KEY_PREFIX}${key}_meta`;
}

/**
 * Store a value securely
 * Handles large values by chunking
 */
async function setItemAsync(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    // Web fallback - use localStorage (less secure but functional)
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${key}`, value);
    return;
  }

  try {
    // Check if we need to chunk the value
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(`${STORAGE_KEY_PREFIX}${key}`, value);
      // Clear any previous chunks
      await SecureStore.deleteItemAsync(getMetaKey(key));
    } else {
      // Chunk the value
      const chunks = [];
      for (let i = 0; i < value.length; i += CHUNK_SIZE) {
        chunks.push(value.slice(i, i + CHUNK_SIZE));
      }

      // Store chunk count in meta
      await SecureStore.setItemAsync(getMetaKey(key), String(chunks.length));

      // Store each chunk
      await Promise.all(
        chunks.map((chunk, index) =>
          SecureStore.setItemAsync(getChunkKey(key, index), chunk)
        )
      );

      // Clear the non-chunked key if it exists
      await SecureStore.deleteItemAsync(`${STORAGE_KEY_PREFIX}${key}`);
    }
  } catch (error) {
    console.error('SecureStore setItemAsync error:', error);
    throw error;
  }
}

/**
 * Retrieve a value from secure storage
 * Handles chunked values automatically
 */
async function getItemAsync(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return localStorage.getItem(`${STORAGE_KEY_PREFIX}${key}`);
  }

  try {
    // Check for chunked data first
    const metaValue = await SecureStore.getItemAsync(getMetaKey(key));

    if (metaValue) {
      // Reconstruct from chunks
      const chunkCount = parseInt(metaValue, 10);
      const chunks = await Promise.all(
        Array.from({ length: chunkCount }, (_, index) =>
          SecureStore.getItemAsync(getChunkKey(key, index))
        )
      );

      // If any chunk is missing, return null
      if (chunks.some((chunk) => chunk === null)) {
        return null;
      }

      return chunks.join('');
    }

    // Try non-chunked value
    return await SecureStore.getItemAsync(`${STORAGE_KEY_PREFIX}${key}`);
  } catch (error) {
    console.error('SecureStore getItemAsync error:', error);
    return null;
  }
}

/**
 * Remove a value from secure storage
 * Handles chunked values automatically
 */
async function removeItemAsync(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${key}`);
    return;
  }

  try {
    // Check for chunked data
    const metaValue = await SecureStore.getItemAsync(getMetaKey(key));

    if (metaValue) {
      const chunkCount = parseInt(metaValue, 10);
      // Delete all chunks
      await Promise.all(
        Array.from({ length: chunkCount }, (_, index) =>
          SecureStore.deleteItemAsync(getChunkKey(key, index))
        )
      );
      // Delete meta
      await SecureStore.deleteItemAsync(getMetaKey(key));
    }

    // Also try to delete non-chunked key
    await SecureStore.deleteItemAsync(`${STORAGE_KEY_PREFIX}${key}`);
  } catch (error) {
    console.error('SecureStore removeItemAsync error:', error);
  }
}

/**
 * Supabase-compatible storage adapter
 * Drop-in replacement for AsyncStorage in supabase client config
 */
export const SecureStorageAdapter = {
  getItem: (key: string): Promise<string | null> => {
    return getItemAsync(key);
  },
  setItem: (key: string, value: string): Promise<void> => {
    return setItemAsync(key, value);
  },
  removeItem: (key: string): Promise<void> => {
    return removeItemAsync(key);
  },
};

export default SecureStorageAdapter;
