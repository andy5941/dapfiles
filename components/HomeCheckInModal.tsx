import { View, TouchableOpacity, StyleSheet, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { haptics } from '../lib/haptics';
import Text from './Text';

type Props = {
  visible: boolean;
  selectedPhoto: string | null;
  caption: string;
  isUploading: boolean;
  uploadProgress: number;
  onClose: () => void;
  onPhotoSelected: (uri: string) => void;
  onCaptionChange: (text: string) => void;
  onSubmit: () => void;
  onRetake: () => void;
};

export default function HomeCheckInModal({
  visible,
  selectedPhoto,
  caption,
  isUploading,
  uploadProgress,
  onClose,
  onPhotoSelected,
  onCaptionChange,
  onSubmit,
  onRetake,
}: Props) {
  
  const handleTakePhoto = async () => {
    haptics.light();
    
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera access is required to take check-in photos');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        onPhotoSelected(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to open camera');
    }
  };

  const handleChooseFromLibrary = async () => {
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
        onPhotoSelected(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to open photo library');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={28} color="white" />
          </TouchableOpacity>
          <Text variant="heading" weight="bold">Check In</Text>
          <View style={{ width: 28 }} />
        </View>
        
        <View style={styles.modalContent}>
          {!selectedPhoto ? (
            <>
              <View style={styles.modalInstructions}>
                <Ionicons name="camera" size={64} color="#F97316" />
                <Text variant="title" weight="bold" style={{ marginTop: 24, textAlign: 'center' }}>
                  Take Your Check-In Photo
                </Text>
                <Text variant="body" color="secondary" style={{ marginTop: 12, textAlign: 'center', paddingHorizontal: 40 }}>
                  Show proof you completed today's habit!
                </Text>
              </View>
              
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cameraButton]}
                  onPress={handleTakePhoto}
                >
                  <Ionicons name="camera" size={24} color="white" />
                  <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 12 }}>
                    Take Photo
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalButton, styles.libraryButton]}
                  onPress={handleChooseFromLibrary}
                >
                  <Ionicons name="images" size={24} color="#F97316" />
                  <Text variant="body" weight="bold" style={{ color: '#F97316', marginLeft: 12 }}>
                    Choose from Library
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <View style={styles.photoPreviewContainer}>
                <Image 
                  source={{ uri: selectedPhoto }} 
                  style={styles.photoPreview}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
                <TouchableOpacity
                  onPress={onRetake}
                  style={styles.retakePhotoButton}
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
                  style={styles.captionInput}
                  placeholder="What did you accomplish today?"
                  placeholderTextColor="#666"
                  value={caption}
                  onChangeText={onCaptionChange}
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

              {isUploading && (
                <View style={styles.uploadProgressContainer}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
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
                style={[
                  styles.modalButton, 
                  styles.cameraButton,
                  isUploading && styles.modalButtonDisabled
                ]}
                onPress={onSubmit}
                disabled={isUploading}
              >
                {isUploading ? (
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  modalContent: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  modalInstructions: {
    alignItems: 'center',
    marginBottom: 40,
  },
  modalButtons: {
    gap: 16,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 16,
  },
  modalButtonDisabled: {
    opacity: 0.7,
  },
  cameraButton: {
    backgroundColor: '#F97316',
  },
  libraryButton: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderWidth: 1,
    borderColor: '#F97316',
  },
  photoPreviewContainer: {
    aspectRatio: 4/3,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  retakePhotoButton: {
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
    borderColor: 'rgba(255,255,255,0.06)',
  },
  uploadProgressContainer: {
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
    backgroundColor: '#F97316',
    borderRadius: 2,
  },
});
