import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Animated,
  PanResponder,
  Dimensions,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { haptics } from '../lib/haptics';
import Text from './Text';
import Avatar from './Avatar';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const DISMISS_THRESHOLD = 100;

// Types for friends data
interface UserProfile {
  id: string;
  username: string;
  avatar_url?: string;
}

interface PendingRequest {
  id: string;
  user_id: string;
  friend_id?: string;
  friend?: UserProfile;
  created_at?: string;
}

type FriendsSheetProps = {
  visible: boolean;
  onClose: () => void;
  friends: UserProfile[];
  pendingRequests: PendingRequest[];
  searchResults: UserProfile[];
  searchQuery: string;
  searching: boolean;
  onSearch: (query: string) => void;
  onSendFriendRequest: (userId: string) => void;
  onAcceptRequest: (requestId: string, friendId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onRemoveFriend: (friendId: string) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  sentRequestIds?: Set<string>;
  initialView?: 'friends' | 'search' | 'requests';
};

export default function FriendsSheet({
  visible,
  onClose,
  friends,
  pendingRequests,
  searchResults,
  searchQuery,
  searching,
  onSearch,
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFriend,
  onRefresh,
  refreshing,
  sentRequestIds = new Set(),
  initialView,
}: FriendsSheetProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [activeView, setActiveView] = useState<'friends' | 'search'>('friends');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  // Debug logging
  useEffect(() => {
    if (visible) {
      console.log('FriendsSheet opened with:', {
        friendsCount: friends?.length,
        pendingCount: pendingRequests?.length,
        friends: friends,
        pendingRequests: pendingRequests,
        hasRemoveFriend: typeof onRemoveFriend === 'function',
      });
    }
  }, [visible, friends, pendingRequests, onRemoveFriend]);

  // Reset to appropriate view when modal opens
  useEffect(() => {
    if (visible) {
      if (initialView === 'requests' && pendingRequests.length > 0) {
        // Stay on friends view but scroll to requests (they're shown at top)
        setActiveView('friends');
      } else if (initialView === 'search') {
        setActiveView('search');
      } else {
        setActiveView('friends');
      }
    }
  }, [visible, initialView, pendingRequests.length]);

  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  // Pan responder for swipe to dismiss
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > DISMISS_THRESHOLD || gestureState.vy > 0.5) {
          haptics.medium();
          closeModal();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
          }).start();
        }
      },
    })
  ).current;

  React.useEffect(() => {
    if (visible) {
      openModal();
    }
  }, [visible]);

  const openModal = () => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 20,
        stiffness: 90,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeModal = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
      setActiveView('friends');
      onSearch('');
    });
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={closeModal}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <TouchableOpacity 
          style={StyleSheet.absoluteFill} 
          onPress={() => {
            haptics.light();
            closeModal();
          }}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Sheet */}
      <Animated.View
        style={[
          styles.sheet,
          {
            transform: [{ translateY }],
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {/* Swipeable Header Area */}
        <View {...panResponder.panHandlers}>
          {/* Drag Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text variant="title" weight="bold">
              Friends
            </Text>
            <TouchableOpacity 
              onPress={() => {
                haptics.light();
                closeModal();
              }}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={28} color="white" />
            </TouchableOpacity>
          </View>
        </View>

        {/* View Switcher */}
        <View style={styles.viewSwitcher}>
          <TouchableOpacity
            style={[styles.viewButton, activeView === 'friends' && styles.viewButtonActive]}
            onPress={() => setActiveView('friends')}
          >
            <Ionicons
              name="people"
              size={18}
              color={activeView === 'friends' ? '#8B5CF6' : '#666'}
            />
            <Text
              variant="caption"
              weight={activeView === 'friends' ? 'bold' : 'medium'}
              style={{ color: activeView === 'friends' ? '#8B5CF6' : '#666', marginLeft: 6 }}
            >
              My Friends
            </Text>
            {pendingRequests.length > 0 && activeView !== 'friends' && (
              <View style={styles.viewBadge}>
                <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>
                  {pendingRequests.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewButton, activeView === 'search' && styles.viewButtonActive]}
            onPress={() => setActiveView('search')}
          >
            <Ionicons
              name="search"
              size={18}
              color={activeView === 'search' ? '#8B5CF6' : '#666'}
            />
            <Text
              variant="caption"
              weight={activeView === 'search' ? 'bold' : 'medium'}
              style={{ color: activeView === 'search' ? '#8B5CF6' : '#666', marginLeft: 6 }}
            >
              Find Friends
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {activeView === 'search' ? (
            <>
              {/* Search Bar */}
              <View style={styles.searchBar}>
                <Ionicons name="search" size={20} color="#666" />
                <TextInput
                  value={searchQuery}
                  onChangeText={onSearch}
                  placeholder="Enter exact username..."
                  placeholderTextColor="#666"
                  style={styles.searchInput}
                  autoCapitalize="none"
                />
                {searching && <ActivityIndicator size="small" color={theme.primary} />}
              </View>

              {/* Search Results */}
              <FlatList
                data={searchResults}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                renderItem={({ item }) => {
                  const alreadySent = sentRequestIds.has(item.id);
                  const isFriend = friends.some(f => f.id === item.id);
                  
                  return (
                    <View style={styles.searchResultCard}>
                      <Avatar
                        uri={item.avatar_url}
                        username={item.username}
                        size={44}
                        backgroundColor={theme.primary}
                      />
                      <Text variant="body" weight="medium" style={{ flex: 1 }}>
                        @{item.username}
                      </Text>
                      {isFriend ? (
                        <View style={[styles.sentButton]}>
                          <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                          <Text variant="caption" weight="medium" style={{ color: '#22C55E', marginLeft: 4 }}>
                            Friends
                          </Text>
                        </View>
                      ) : alreadySent ? (
                        <View style={[styles.sentButton]}>
                          <Ionicons name="time-outline" size={18} color="#888" />
                          <Text variant="caption" weight="medium" style={{ color: '#888', marginLeft: 4 }}>
                            Sent
                          </Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() => onSendFriendRequest(item.id)}
                          style={[styles.addButton, { backgroundColor: theme.primary }]}
                        >
                          <Ionicons name="person-add" size={18} color="white" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                }}
                ListEmptyComponent={
                  searchQuery.length >= 3 ? (
                    <View style={styles.emptyState}>
                      <Ionicons name="search-outline" size={48} color="#666" />
                      <Text variant="body" color="secondary" style={{ marginTop: 12 }}>
                        No users found
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.emptyState}>
                      <Ionicons name="search" size={48} color="#666" />
                      <Text variant="body" color="secondary" style={{ marginTop: 12 }}>
                        Enter exact username to find friends
                      </Text>
                    </View>
                  )
                }
              />
            </>
          ) : (
            <>
              {/* Pending Requests */}
              {pendingRequests.length > 0 && (
                <View style={styles.pendingSection}>
                  <Text variant="body" weight="semibold" style={{ paddingHorizontal: 20, marginBottom: 12 }}>
                    Friend Requests ({pendingRequests.length})
                  </Text>
                  {pendingRequests.map((request) => (
                    <View key={request.id} style={styles.requestCard}>
                      <Avatar
                        uri={request.friend?.avatar_url}
                        username={request.friend?.username}
                        size={48}
                        backgroundColor={theme.primary}
                      />
                      <View style={styles.requestInfo}>
                        <Text variant="body" weight="semibold">
                          @{request.friend?.username}
                        </Text>
                        <Text variant="caption" color="secondary">
                          Wants to be friends
                        </Text>
                      </View>
                      <View style={styles.requestActions}>
                        <TouchableOpacity
                          onPress={() => onDeclineRequest(request.id)}
                          style={styles.declineButton}
                        >
                          <Ionicons name="close" size={20} color="#EF4444" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => onAcceptRequest(request.id, request.user_id)}
                          style={[styles.acceptButton, { backgroundColor: theme.primary }]}
                        >
                          <Ionicons name="checkmark" size={20} color="white" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Friends List */}
              <FlatList
                data={friends}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.friendCard}
                    onPress={() => {
                      if (confirmRemove === item.id) {
                        setConfirmRemove(null);
                      } else {
                        closeModal();
                        router.push(`/user/${item.username}`);
                      }
                    }}
                    onLongPress={() => {
                      haptics.medium();
                      setConfirmRemove(item.id);
                    }}
                  >
                    <View style={styles.friendAvatar}>
                      {item.avatar_url ? (
                        <Image source={{ uri: item.avatar_url }} style={styles.avatarImage} />
                      ) : (
                        <Ionicons name="person" size={24} color="#666" />
                      )}
                    </View>
                    <View style={styles.friendInfo}>
                      <Text variant="body" weight="semibold">
                        @{item.username}
                      </Text>
                      {confirmRemove === item.id ? (
                        <Text variant="caption" style={{ color: '#EF4444' }}>
                          Tap remove to confirm
                        </Text>
                      ) : (
                        <Text variant="caption" color="secondary">
                          {item.active_duels_count || 0} active • {item.wins_count || 0} wins
                        </Text>
                      )}
                    </View>
                    {confirmRemove === item.id ? (
                      <TouchableOpacity
                        style={[styles.removeButton]}
                        onPress={(e) => {
                          e.stopPropagation();
                          console.log('Remove button pressed for:', item.id, item.username);
                          onRemoveFriend(item.id);
                          setConfirmRemove(null);
                        }}
                      >
                        <Ionicons name="person-remove" size={16} color="white" />
                        <Text variant="caption" weight="semibold" style={{ color: 'white', marginLeft: 6 }}>
                          Remove
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.challengeButton, { backgroundColor: theme.primary }]}
                        onPress={(e) => {
                          e.stopPropagation();
                          closeModal();
                          router.push(`/create-duel?friendId=${item.id}`);
                        }}
                      >
                        <Ionicons name="flash" size={16} color="white" />
                        <Text variant="caption" weight="semibold" style={{ color: 'white', marginLeft: 6 }}>
                          Duel
                        </Text>
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <Ionicons name="people-outline" size={64} color="#666" />
                    <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
                      No Friends Yet
                    </Text>
                    <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
                      Tap "Find Friends" to search for people!
                    </Text>
                  </View>
                }
              />
            </>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.85,
    backgroundColor: '#0F0F0F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handleContainer: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSwitcher: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 16,
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#1A1A1A',
  },
  viewButtonActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },
  viewBadge: {
    marginLeft: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  searchResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pendingSection: {
    marginBottom: 16,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.05)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.2)',
  },
  requestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.3)',
  },
  requestInfo: {
    flex: 1,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  declineButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  friendAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  friendInfo: {
    flex: 1,
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  removeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
});