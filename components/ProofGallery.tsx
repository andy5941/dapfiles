import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Animated } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { CheckIn } from '../lib/supabase';
import { useTheme } from '../lib/ThemeContext';

type Props = {
  checkIns: CheckIn[];
  myId: string;
  opponentId: string;
  opponentName: string;
};

type PhotoItemProps = {
  checkIn: CheckIn;
  index: number;
};

const PhotoItem = ({ checkIn, index }: PhotoItemProps) => {
  const [imageLoading, setImageLoading] = useState(true);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  const handleImageLoad = () => {
    setImageLoading(false);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  // Handle temporary "uploading" state
  const isLocalUri = checkIn.photo_url === 'uploading' || checkIn.photo_url?.startsWith('file://');

  return (
    <View style={styles.photoCard}>
      {imageLoading && !isLocalUri && (
        <View style={styles.photoPlaceholder}>
          <Ionicons name="image-outline" size={40} color="#666" />
        </View>
      )}
      
      <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
        <Image 
          source={{ uri: checkIn.photo_url }} 
          style={styles.photo}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          onLoad={handleImageLoad}
        />
      </Animated.View>

      <View style={styles.photoDate}>
        {isLocalUri && (
          <View style={styles.uploadingBadge}>
            <Ionicons name="cloud-upload-outline" size={12} color="white" />
          </View>
        )}
        <Ionicons name="calendar-outline" size={12} color="white" />
        <Text style={styles.photoDateText}>
          {new Date(checkIn.check_in_date).toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric' 
          })}
        </Text>
      </View>
    </View>
  );
};

export default function ProofGallery({ checkIns, myId, opponentId, opponentName }: Props) {
  const { theme } = useTheme();

  const myCheckIns = checkIns.filter(ci => ci.user_id === myId && ci.photo_url);
  const opponentCheckIns = checkIns.filter(ci => ci.user_id === opponentId && ci.photo_url);

  if (myCheckIns.length === 0 && opponentCheckIns.length === 0) {
    return null;
  }

  const renderItem = ({ item, index }: { item: CheckIn; index: number }) => (
    <PhotoItem checkIn={item} index={index} />
  );

  const keyExtractor = (item: CheckIn) => item.id;

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Proof Gallery 📸</Text>

      {/* My Photos */}
      {myCheckIns.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.subsectionTitle}>Your Proof ({myCheckIns.length})</Text>
          <FlatList
            data={myCheckIns}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            horizontal
            showsHorizontalScrollIndicator={false}
            initialNumToRender={3}
            maxToRenderPerBatch={2}
            windowSize={3}
            removeClippedSubviews={true}
            getItemLayout={(data, index) => ({
              length: 132, // width + marginRight
              offset: 132 * index,
              index,
            })}
          />
        </View>
      )}

      {/* Opponent Photos */}
      {opponentCheckIns.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.subsectionTitle}>@{opponentName}'s Proof ({opponentCheckIns.length})</Text>
          <FlatList
            data={opponentCheckIns}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            horizontal
            showsHorizontalScrollIndicator={false}
            initialNumToRender={3}
            maxToRenderPerBatch={2}
            windowSize={3}
            removeClippedSubviews={true}
            getItemLayout={(data, index) => ({
              length: 132,
              offset: 132 * index,
              index,
            })}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginBottom: 12,
  },
  photoCard: {
    marginRight: 12,
    position: 'relative',
    width: 120,
    height: 160,
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    backgroundColor: '#2C2C2E',
  },
  photoPlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  photoDate: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  photoDateText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '600',
  },
  uploadingBadge: {
    marginRight: 4,
  },
});