import { debugLog, debugError } from './debug';
import { Audio } from 'expo-av';

// Sound instances (cached for quick playback)
let sounds: { [key: string]: Audio.Sound | null } = {
  checkIn: null,
  win: null,
  reaction: null,
  tap: null,
  success: null,
  streak: null,
};

// Initialize audio mode
export const initAudio = async () => {
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  } catch (error) {
    debugLog('Audio init error:', error);
  }
};

// Preload sounds for instant playback
export const preloadSounds = async () => {
  try {
    // We'll use built-in system sounds via Haptics for now
    // Can add custom sounds later with actual audio files
    debugLog('Sounds ready');
  } catch (error) {
    debugLog('Sound preload error:', error);
  }
};

// Play sound by name
export const playSound = async (soundName: keyof typeof sounds) => {
  // For now, we'll rely on haptics
  // Custom sounds can be added with:
  // const { sound } = await Audio.Sound.createAsync(require('../assets/sounds/checkin.mp3'));
  // await sound.playAsync();
  debugLog(`Playing sound: ${soundName}`);
};

// Cleanup sounds
export const unloadSounds = async () => {
  for (const key in sounds) {
    if (sounds[key]) {
      await sounds[key]?.unloadAsync();
      sounds[key] = null;
    }
  }
};

export default {
  initAudio,
  preloadSounds,
  playSound,
  unloadSounds,
};