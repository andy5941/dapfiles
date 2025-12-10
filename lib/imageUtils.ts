import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { debugLog } from './debug';

/**
 * Image compression configuration
 * Used consistently across the app for photo check-ins
 */
export const IMAGE_CONFIG = {
  maxWidth: 1080,
  maxHeight: 1080,
  quality: 0.8, // 80% quality - good balance of size and clarity
  format: 'jpeg' as const,
  maxFileSizeMB: 2, // Target max file size
  compressionThresholdMB: 1, // Only compress if larger than this
};

export interface CompressedImage {
  uri: string;
  width: number;
  height: number;
  base64?: string;
}

/**
 * Get file size in megabytes
 */
export async function getFileSizeMB(uri: string): Promise<number> {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (fileInfo.exists && 'size' in fileInfo) {
      return fileInfo.size / (1024 * 1024);
    }
    return 0;
  } catch {
    return 0;
  }
}

/**
 * Compress an image for upload
 * Automatically handles large files by resizing and adjusting quality
 */
export async function compressImage(
  uri: string,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    includeBase64?: boolean;
  }
): Promise<CompressedImage> {
  const maxWidth = options?.maxWidth ?? IMAGE_CONFIG.maxWidth;
  const maxHeight = options?.maxHeight ?? IMAGE_CONFIG.maxHeight;
  let quality = options?.quality ?? IMAGE_CONFIG.quality;

  // Check initial file size
  const initialSizeMB = await getFileSizeMB(uri);
  debugLog(`Initial image size: ${initialSizeMB.toFixed(2)}MB`);

  // Skip compression for small files
  if (initialSizeMB < IMAGE_CONFIG.compressionThresholdMB) {
    debugLog('Image small enough, skipping compression');
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [],
      { 
        compress: quality, 
        format: ImageManipulator.SaveFormat.JPEG,
        base64: options?.includeBase64,
      }
    );
    return {
      uri: result.uri,
      width: result.width,
      height: result.height,
      base64: result.base64,
    };
  }

  debugLog('Large file detected, compressing...');

  // First pass: resize
  let result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: maxWidth, height: maxHeight } }],
    { 
      compress: quality, 
      format: ImageManipulator.SaveFormat.JPEG,
      base64: options?.includeBase64,
    }
  );

  // Check size after first compression
  let compressedSizeMB = await getFileSizeMB(result.uri);
  debugLog(`After resize: ${compressedSizeMB.toFixed(2)}MB`);

  // If still too large, reduce quality progressively
  let attempts = 0;
  const maxAttempts = 3;
  
  while (compressedSizeMB > IMAGE_CONFIG.maxFileSizeMB && attempts < maxAttempts) {
    quality = Math.max(0.3, quality - 0.15); // Reduce quality, but not below 30%
    attempts++;
    
    debugLog(`Recompressing at quality ${(quality * 100).toFixed(0)}%...`);
    
    result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: maxWidth, height: maxHeight } }],
      { 
        compress: quality, 
        format: ImageManipulator.SaveFormat.JPEG,
        base64: options?.includeBase64,
      }
    );
    
    compressedSizeMB = await getFileSizeMB(result.uri);
    debugLog(`After attempt ${attempts}: ${compressedSizeMB.toFixed(2)}MB`);
  }

  debugLog(`Final compressed size: ${compressedSizeMB.toFixed(2)}MB`);

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
    base64: result.base64,
  };
}

/**
 * Compress image and return as base64
 * Useful for inline display or specific upload requirements
 */
export async function compressImageToBase64(uri: string): Promise<string> {
  const result = await compressImage(uri, { includeBase64: true });
  return result.base64 ?? '';
}

/**
 * Generate a unique filename for an image
 */
export function generateImageFilename(prefix: string = 'photo'): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}_${random}.jpg`;
}

/**
 * Get image dimensions from URI
 */
export async function getImageDimensions(uri: string): Promise<{ width: number; height: number }> {
  const result = await ImageManipulator.manipulateAsync(uri, []);
  return { width: result.width, height: result.height };
}