/**
 * Photo Upload Utility
 * 
 * Shared image picking, compression, and upload logic.
 * Eliminates duplicate code across check-in flows.
 */

import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabase';
import { debugLog, debugError } from './debug';

export interface PhotoUploadResult {
  success: boolean;
  photoUrl?: string;
  error?: string;
}

export interface PhotoPickerOptions {
  /** Aspect ratio for cropping [width, height]. Default: [4, 3] */
  aspect?: [number, number];
  /** Quality 0-1. Default: 0.8 */
  quality?: number;
  /** Allow editing in picker. Default: true */
  allowsEditing?: boolean;
}

export interface CompressionOptions {
  /** Max width in pixels. Default: 1200 */
  maxWidth?: number;
  /** Compression quality 0-1. Default: 0.7 */
  compress?: number;
}

const DEFAULT_PICKER_OPTIONS: PhotoPickerOptions = {
  aspect: [4, 3],
  quality: 0.8,
  allowsEditing: true,
};

const DEFAULT_COMPRESSION: CompressionOptions = {
  maxWidth: 1200,
  compress: 0.7,
};

/**
 * Request camera permissions
 */
export async function requestCameraPermission(): Promise<boolean> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  return status === 'granted';
}

/**
 * Request media library permissions
 */
export async function requestMediaLibraryPermission(): Promise<boolean> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return status === 'granted';
}

/**
 * Launch camera to take a photo
 */
export async function takePhoto(
  options: PhotoPickerOptions = {}
): Promise<ImagePicker.ImagePickerResult> {
  const mergedOptions = { ...DEFAULT_PICKER_OPTIONS, ...options };
  
  return ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: mergedOptions.allowsEditing,
    aspect: mergedOptions.aspect,
    quality: mergedOptions.quality,
  });
}

/**
 * Launch library to pick a photo
 */
export async function pickPhoto(
  options: PhotoPickerOptions = {}
): Promise<ImagePicker.ImagePickerResult> {
  const mergedOptions = { ...DEFAULT_PICKER_OPTIONS, ...options };
  
  return ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: mergedOptions.allowsEditing,
    aspect: mergedOptions.aspect,
    quality: mergedOptions.quality,
  });
}

/**
 * Compress an image for upload
 */
export async function compressImage(
  uri: string,
  options: CompressionOptions = {}
): Promise<string> {
  const mergedOptions = { ...DEFAULT_COMPRESSION, ...options };
  
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: mergedOptions.maxWidth } }],
    { 
      compress: mergedOptions.compress, 
      format: ImageManipulator.SaveFormat.JPEG 
    }
  );
  
  return manipulated.uri;
}

/**
 * Upload a photo to Supabase storage
 */
export async function uploadPhoto(
  uri: string,
  bucket: string,
  path: string
): Promise<PhotoUploadResult> {
  try {
    debugLog('Uploading photo to:', bucket, path);
    
    // Fetch the image as blob
    const response = await fetch(uri);
    const blob = await response.blob();
    
    // Convert blob to array buffer for Supabase
    const arrayBuffer = await new Response(blob).arrayBuffer();
    
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (error) {
      debugError('Upload error:', error);
      return { success: false, error: error.message };
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    debugLog('Upload successful:', urlData.publicUrl);
    return { success: true, photoUrl: urlData.publicUrl };
  } catch (error) {
    debugError('Upload exception:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Upload failed' 
    };
  }
}

/**
 * Complete flow: Pick/take photo, compress, and upload
 */
export async function captureAndUploadPhoto(
  source: 'camera' | 'library',
  bucket: string,
  pathGenerator: () => string,
  options?: {
    picker?: PhotoPickerOptions;
    compression?: CompressionOptions;
  }
): Promise<PhotoUploadResult> {
  try {
    // Check permissions
    if (source === 'camera') {
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        return { success: false, error: 'Camera permission denied' };
      }
    } else {
      const hasPermission = await requestMediaLibraryPermission();
      if (!hasPermission) {
        return { success: false, error: 'Photo library permission denied' };
      }
    }

    // Pick or take photo
    const result = source === 'camera' 
      ? await takePhoto(options?.picker)
      : await pickPhoto(options?.picker);

    if (result.canceled || !result.assets?.[0]?.uri) {
      return { success: false, error: 'Cancelled' };
    }

    const originalUri = result.assets[0].uri;

    // Compress
    const compressedUri = await compressImage(originalUri, options?.compression);

    // Upload
    const uploadPath = pathGenerator();
    return await uploadPhoto(compressedUri, bucket, uploadPath);
  } catch (error) {
    debugError('Capture and upload error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to process photo' 
    };
  }
}

/**
 * Generate a unique path for check-in photos
 */
export function generateCheckInPath(userId: string, duelId?: string, challengeId?: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  
  if (duelId) {
    return `check-ins/${userId}/${duelId}/${timestamp}-${random}.jpg`;
  }
  if (challengeId) {
    return `challenge-check-ins/${userId}/${challengeId}/${timestamp}-${random}.jpg`;
  }
  return `check-ins/${userId}/${timestamp}-${random}.jpg`;
}

/**
 * Generate a unique path for avatar photos
 */
export function generateAvatarPath(userId: string): string {
  const timestamp = Date.now();
  return `avatars/${userId}/${timestamp}.jpg`;
}

export default {
  takePhoto,
  pickPhoto,
  compressImage,
  uploadPhoto,
  captureAndUploadPhoto,
  generateCheckInPath,
  generateAvatarPath,
  requestCameraPermission,
  requestMediaLibraryPermission,
};
