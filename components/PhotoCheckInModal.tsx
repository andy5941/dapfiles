import React, { useState, useRef, useEffect } from 'react';
import { debugLog, debugError } from '../lib/debug';
import { compressImage, generateImageFilename } from '../lib/imageUtils';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Animated,
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { haptics } from '../lib/haptics';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/ThemeContext';
import Text from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

// Theme colors
const COLORS = {
  orange: {
    primary: '#F97316',
    light: '#FB923C',
    bg: 'rgba(249, 115, 22, 0.15)',
  },
  purple: {
    primary: '#8B5CF6',
    light: '#A855F7',
    bg: 'rgba(139, 92, 246, 0.15)',
  },
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onSuccess: (photoUrl: string, localUri: string, caption?: string) => void;
  habitName: string;
  variant?: 'duel' | 'solo'; // orange for duels, purple for solo
  requireLivePhoto?: boolean; // If true, hide gallery option
};

export default function PhotoCheckInModal({ visible, onClose, onSuccess, habitName, variant = 'solo', requireLivePhoto = false }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  
  // Get colors based on variant
  const colors = variant === 'duel' ? COLORS.orange : COLORS.purple;
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoTimestamp, setPhotoTimestamp] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const slideAnim = useRef(new Animated.Value(height)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Keyboard listeners
  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          speed: 20,
          bounciness: 4,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: height,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const takePhoto = async () => {
    haptics.light();
    
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera access is required to take check-in photos');
        return;
      }

      // For live photos, disable editing to prevent access to photo library through editor
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: !requireLivePhoto, // Disable editing for live photo duels
        aspect: [4, 3],
        quality: 0.8,
        exif: true, // Get EXIF data to verify timestamp
      });

      if (!result.canceled && result.assets[0]) {
        // Record timestamp when photo was taken
        setPhotoTimestamp(Date.now());
        setPhoto(result.assets[0].uri);
      }
    } catch (error) {
      debugError('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const pickPhoto = async () => {
    haptics.light();
    
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Photo library access is required');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhoto(result.assets[0].uri);
      }
    } catch (error) {
      debugError('Error picking photo:', error);
      Alert.alert('Error', 'Failed to open photo library');
    }
  };

  const handleSubmit = async () => {
    if (!photo) return;

    // For live photo duels, verify the photo was taken recently (within 5 minutes)
    if (requireLivePhoto && photoTimestamp) {
      const timeSincePhoto = Date.now() - photoTimestamp;
      const maxAge = 5 * 60 * 1000; // 5 minutes in milliseconds
      
      if (timeSincePhoto > maxAge) {
        Alert.alert(
          'Photo Expired', 
          'This duel requires a fresh photo. Please take a new one.',
          [{ text: 'OK', onPress: () => {
            setPhoto(null);
            setPhotoTimestamp(null);
          }}]
        );
        return;
      }
    }

    try {
      setUploading(true);
      setUploadProgress(10);

      // Compress the image using the unified utility
      setUploadProgress(30);
      const compressed = await compressImage(photo);

      // Read compressed file as base64
      setUploadProgress(50);
      const base64 = await FileSystem.readAsStringAsync(compressed.uri, {
        encoding: 'base64',
      });
      
      // Convert to binary
      setUploadProgress(60);
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const filename = generateImageFilename(`${user.id}-check-in`);

      setUploadProgress(70);
      const { error } = await supabase.storage
        .from('check-in-photos')
        .upload(filename, bytes.buffer, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
        });

      if (error) throw error;

      setUploadProgress(90);
      const { data: urlData } = supabase.storage
        .from('check-in-photos')
        .getPublicUrl(filename);

      setUploadProgress(100);
      haptics.success();
      
      onSuccess(urlData.publicUrl, photo, caption.trim() || undefined);
      handleClose();
    } catch (error) {
      debugError('Error uploading photo:', error);
      haptics.error();
      Alert.alert('Upload Failed', error.message || 'Failed to upload photo');
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleClose = () => {
    Keyboard.dismiss();
    setPhoto(null);
    setPhotoTimestamp(null);
    setCaption('');
    setUploading(false);
    setUploadProgress(0);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="none"
      presentationStyle="overFullScreen"
      transparent={true}
      onRequestClose={handleClose}
    >
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <TouchableOpacity 
          style={StyleSheet.absoluteFill} 
          onPress={handleClose}
          activeOpacity={1}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.container,
          { 
            transform: [{ translateY: slideAnim }],
            paddingBottom: keyboardHeight > 0 ? 10 : insets.bottom + 20,
            bottom: keyboardHeight,
            // Shrink max height when keyboard is open
            maxHeight: keyboardHeight > 0 
              ? height - keyboardHeight - insets.top - 20
              : height * 0.95,
          },
        ]}
      >
        {/* Drag Indicator */}
        <View style={styles.dragIndicator} />

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="white" />
          </TouchableOpacity>
          <Text variant="title" weight="bold">Check In</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Content */}
        <ScrollView 
          style={styles.content}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!photo ? (
            <>
              <View style={styles.instructions}>
                <Ionicons name="camera" size={64} color={colors.primary} />
                <Text variant="title" weight="bold" style={{ marginTop: 24, textAlign: 'center' }}>
                  {habitName}
                </Text>
                <Text variant="body" color="secondary" style={{ marginTop: 12, textAlign: 'center', paddingHorizontal: 20 }}>
                  Show proof you completed today's habit!
                </Text>
              </View>
              
              <View style={styles.buttonGroup}>
                <TouchableOpacity
                  style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                  onPress={takePhoto}
                >
                  <Ionicons name="camera" size={24} color="white" />
                  <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 12 }}>
                    Take Photo
                  </Text>
                </TouchableOpacity>

                {!requireLivePhoto && (
                  <TouchableOpacity
                    style={[styles.secondaryButton, { backgroundColor: colors.bg, borderColor: colors.primary }]}
                    onPress={pickPhoto}
                  >
                    <Ionicons name="images" size={24} color={colors.primary} />
                    <Text variant="body" weight="bold" style={{ color: colors.primary, marginLeft: 12 }}>
                      Choose from Library
                    </Text>
                  </TouchableOpacity>
                )}
                
                {requireLivePhoto && (
                  <View style={styles.livePhotoNotice}>
                    <Ionicons name="information-circle" size={18} color="#F97316" />
                    <Text variant="caption" color="secondary" style={{ marginLeft: 8, flex: 1 }}>
                      This duel requires live photos only - no gallery uploads allowed
                    </Text>
                  </View>
                )}
              </View>
            </>
          ) : (
            <>
              <View style={styles.photoContainer}>
                <Image 
                  source={{ uri: photo }} 
                  style={styles.photo}
                  contentFit="cover"
                  transition={200}
                />
                <TouchableOpacity
                  onPress={() => {
                    setPhoto(null);
                    setPhotoTimestamp(null);
                  }}
                  style={styles.retakeButton}
                >
                  <Ionicons name="refresh" size={20} color="white" />
                  <Text variant="caption" style={{ color: 'white', marginLeft: 4 }}>Retake</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.captionSection}>
                <Text variant="body" weight="semibold" style={{ marginBottom: 8 }}>
                  Add a caption (optional)
                </Text>
                <TextInput
                  style={[styles.captionInput, { borderColor: `${colors.primary}30` }]}
                  placeholder="What did you accomplish today?"
                  placeholderTextColor="#666"
                  value={caption}
                  onChangeText={setCaption}
                  maxLength={200}
                  multiline
                  numberOfLines={3}
                  returnKeyType="done"
                  blurOnSubmit={true}
                />
                <Text variant="caption" color="secondary" style={{ alignSelf: 'flex-end', marginTop: 4 }}>
                  {caption.length}/200
                </Text>
              </View>

              {uploading && (
                <View style={styles.progressContainer}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${uploadProgress}%`, backgroundColor: colors.primary }]} />
                  </View>
                  <Text variant="caption" color="secondary" center style={{ marginTop: 8 }}>
                    {uploadProgress < 30 ? 'Preparing photo...' :
                     uploadProgress < 70 ? 'Compressing...' :
                     uploadProgress < 90 ? 'Uploading...' :
                     'Finishing up...'}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={uploading}
                style={[styles.primaryButton, { backgroundColor: colors.primary }, uploading && styles.buttonDisabled]}
              >
                {uploading ? (
                  <>
                    <ActivityIndicator size="small" color="white" />
                    <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 12 }}>
                      Uploading...
                    </Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={24} color="white" />
                    <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 12 }}>
                      Submit Check-In
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0F0F0F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  dragIndicator: {
    width: 36,
    height: 5,
    backgroundColor: '#3A3A3C',
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  instructions: {
    alignItems: 'center',
    marginBottom: 40,
  },
  buttonGroup: {
    gap: 16,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 16,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 16,
    borderWidth: 1,
  },
  livePhotoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  photoContainer: {
    width: '100%',
    aspectRatio: 4/3,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
    position: 'relative',
    alignSelf: 'center',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  retakeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  captionSection: {
    marginBottom: 20,
  },
  captionInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    color: 'white',
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
  },
  progressContainer: {
    marginBottom: 20,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});