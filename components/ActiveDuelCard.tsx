import React from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from './Text';
import { Duel } from '../lib/supabase';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const CARD_WIDTH = SCREEN_WIDTH - 40;
const TAB_BAR_HEIGHT = 90;
const PAGINATION_HEIGHT = 40;
const HEADER_HEIGHT = 140;
export const CARD_HEIGHT = SCREEN_HEIGHT - HEADER_HEIGHT - TAB_BAR_HEIGHT - PAGINATION_HEIGHT - 10;

export type DuelWithCounts = Duel & { 
  myCheckIns: number; 
  opponentCheckIns: number;
  myCheckInDays?: number[];
  opponentCheckInDays?: number[];
  hasCheckedInToday?: boolean;
  opponentHasCheckedInToday?: boolean;
  myRecentCheckIn?: { photo_url: string } | null;
  opponentRecentCheckIn?: { photo_url: string } | null;
  isNew?: boolean;
};

type Props = {
  item: DuelWithCounts;
  index: number;
  totalCount: number;
  userId: string;
  onCheckIn: (duelId: string, e: GestureResponderEvent) => void;
  onViewPhoto: (photoUrl: string) => void;
  onNudge: (item: DuelWithCounts, e: GestureResponderEvent) => void;
  canNudge: (duelId: string) => boolean;
  getTimeUntilDeadline: () => string;
};

function getTimeRemaining(endDate: string) {
  const now = new Date().getTime();
  // end_date is the last day - duel ends at end of that day (midnight)
  const endDateObj = new Date(endDate);
  endDateObj.setHours(23, 59, 59, 999);
  const end = endDateObj.getTime();
  const diff = end - now;
  
  if (diff <= 0) return { text: 'Ended', urgent: true };
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours < 1) {
    return { text: `${minutes}m left`, urgent: true };
  } else if (hours < 24) {
    return { text: `${hours}h ${minutes}m left`, urgent: true };
  } else {
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return { text: `${days}d left`, urgent: false };
  }
}

function ActiveDuelCard({
  item,
  index,
  totalCount,
  userId,
  onCheckIn,
  onViewPhoto,
  onNudge,
  canNudge,
  getTimeUntilDeadline,
}: Props) {
  const router = useRouter();
  
  const isCreator = item.creator_id === userId;
  const opponent = isCreator ? item.opponent : item.creator;
  const timeRemaining = getTimeRemaining(item.end_date);
  
  const isWinning = item.myCheckIns > item.opponentCheckIns;
  const isTied = item.myCheckIns === item.opponentCheckIns;
  
  const myColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';
  
  const diff = item.myCheckIns - item.opponentCheckIns;
  const statusText = isTied ? 'TIED' : isWinning ? `AHEAD +${diff}` : `BEHIND ${diff}`;
  const statusColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';
  
  const nudgeAvailable = canNudge(item.id);
  const isLastCard = index === totalCount - 1;

  return (
    <TouchableOpacity 
      style={[styles.cardContainer, { marginRight: isLastCard ? 20 : 20 }]}
      activeOpacity={0.9}
      onPress={() => router.push(`/duel/${item.id}`)}
    >
      <View style={styles.duelCardLarge}>
        <LinearGradient
          colors={['rgba(249, 115, 22, 0.1)', 'rgba(0, 0, 0, 0.2)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cardHeaderGradient}
        >
          <View style={styles.headerRow}>
            <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32, flex: 1 }}>
              {item.habit_name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20`, borderColor: statusColor }]}>
              <Text weight="bold" style={{ color: statusColor, fontSize: 12 }}>
                {statusText}
              </Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color={timeRemaining.urgent ? '#EF4444' : '#999'} />
              <Text 
                variant="caption" 
                weight="medium" 
                style={{ color: timeRemaining.urgent ? '#EF4444' : '#999', marginLeft: 6 }}
              >
                {timeRemaining.text}
              </Text>
            </View>
            {item.wager && (
              <View style={styles.metaItem}>
                <Ionicons name="trophy" size={16} color="#FFD700" />
                <Text variant="caption" weight="medium" style={{ color: '#FFD700', marginLeft: 6 }}>
                  {item.wager}
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* Player Section - You */}
        <View style={styles.playerSection}>
          <View style={styles.progressArea}>
            <Text variant="caption" weight="semibold" style={{ color: '#999', marginBottom: 8, letterSpacing: 1 }}>
              YOU
            </Text>
            <Text variant="display" weight="bold" style={{ fontSize: 48, lineHeight: 48, color: myColor, marginBottom: 12 }}>
              {item.myCheckIns}
            </Text>
            <View style={styles.segmentedBar}>
              {Array.from({ length: item.duration_days }).map((_, idx) => {
                const isCheckedIn = idx < item.myCheckIns;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.segment,
                      { backgroundColor: isCheckedIn ? myColor : 'rgba(255,255,255,0.08)' }
                    ]}
                  />
                );
              })}
            </View>
          </View>
          
          {item.hasCheckedInToday && item.myRecentCheckIn?.photo_url ? (
            <TouchableOpacity 
              style={styles.photoBox}
              onPress={(e) => {
                e.stopPropagation();
                onViewPhoto(item.myRecentCheckIn!.photo_url);
              }}
            >
              <Image 
                source={{ uri: item.myRecentCheckIn.photo_url }}
                style={styles.photoImage}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
            </TouchableOpacity>
          ) : item.hasCheckedInToday ? (
            <View style={styles.checkedInBadge}>
              <Ionicons name="checkmark-circle" size={24} color="#22C55E" />
              <Text variant="caption" weight="medium" style={{ color: '#22C55E', marginTop: 4 }}>
                Done today
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.photoPlaceholder}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={36} color="#F97316" />
              <Text variant="caption" weight="medium" style={{ color: '#F97316', marginTop: 6, textAlign: 'center' }}>
                Check In
              </Text>
              <Text variant="caption" weight="semibold" style={{ color: '#F97316', fontSize: 13, marginTop: 4 }}>
                {getTimeUntilDeadline()} left
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Player Section - Opponent */}
        <View style={[styles.playerSection, styles.opponentSection]}>
          <View style={styles.progressArea}>
            <Text variant="caption" weight="semibold" style={{ color: '#999', marginBottom: 8, letterSpacing: 1 }}>
              {opponent?.username?.toUpperCase().substring(0, 12)}
            </Text>
            <Text variant="display" weight="bold" style={{ fontSize: 48, lineHeight: 48, color: '#999', marginBottom: 12 }}>
              {item.opponentCheckIns}
            </Text>
            <View style={styles.segmentedBar}>
              {Array.from({ length: item.duration_days }).map((_, idx) => {
                const isCheckedIn = idx < item.opponentCheckIns;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.segment,
                      { backgroundColor: isCheckedIn ? '#555' : 'rgba(255,255,255,0.08)' }
                    ]}
                  />
                );
              })}
            </View>
          </View>
          
          {item.opponentHasCheckedInToday && item.opponentRecentCheckIn?.photo_url ? (
            <TouchableOpacity 
              style={styles.photoBox}
              onPress={(e) => {
                e.stopPropagation();
                onViewPhoto(item.opponentRecentCheckIn!.photo_url);
              }}
            >
              <Image 
                source={{ uri: item.opponentRecentCheckIn.photo_url }}
                style={styles.photoImage}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[styles.photoPlaceholder, styles.nudgePlaceholder]}
              onPress={(e) => onNudge(item, e)}
            >
              <Ionicons 
                name={nudgeAvailable ? "notifications-outline" : "time-outline"} 
                size={32} 
                color={nudgeAvailable ? "#F97316" : "#666"} 
              />
              <Text 
                variant="caption" 
                weight="medium" 
                style={{ color: nudgeAvailable ? '#F97316' : '#666', marginTop: 6, textAlign: 'center' }}
              >
                {nudgeAvailable ? 'Nudge 👋' : 'Waiting'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Check-in Status / Button */}
        {item.hasCheckedInToday ? (
          <View style={styles.checkedInBox}>
            <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
            <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 10 }}>
              Checked in today
            </Text>
          </View>
        ) : (
          <View>
            <TouchableOpacity 
              style={styles.checkInButton}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={20} color="white" />
              <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
                Check In Now
              </Text>
            </TouchableOpacity>
            <View style={styles.deadlineIndicator}>
              <Ionicons name="time-outline" size={14} color="#999" />
              <Text variant="caption" style={{ color: '#999', marginLeft: 4 }}>
                Check in by 11:59 PM ({getTimeUntilDeadline()} left)
              </Text>
            </View>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// Memoize to prevent unnecessary re-renders in FlatList
export default React.memo(ActiveDuelCard);

const styles = StyleSheet.create({
  cardContainer: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    marginLeft: 0,
  },
  duelCardLarge: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardHeaderGradient: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 20,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 20,
  },
  opponentSection: {
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  progressArea: {
    flex: 1,
  },
  segmentedBar: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 8,
    borderRadius: 4,
  },
  photoBox: {
    width: 100,
    height: 100,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#2A2A2A',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 16,
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderWidth: 2,
    borderColor: '#F97316',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkedInBadge: {
    width: 100,
    height: 100,
    borderRadius: 16,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderWidth: 2,
    borderColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgePlaceholder: {
    borderColor: '#444',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  checkedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(34, 197, 94, 0.3)',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 4,
    paddingVertical: 16,
    backgroundColor: '#F97316',
    borderRadius: 16,
  },
  deadlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 12,
    paddingTop: 8,
  },
});