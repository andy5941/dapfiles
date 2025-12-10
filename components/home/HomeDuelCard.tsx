import React from 'react';
import { View, TouchableOpacity, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from '../Text';
import { DuelWithCounts } from './types';
import { homeCardStyles as styles, getTimeRemaining, getTimeUntilDeadline } from './homeStyles';

interface HomeDuelCardProps {
  item: DuelWithCounts;
  index: number;
  totalCards: number;
  userId: string;
  onViewPhoto: (url: string) => void;
  onCheckIn: (id: string, e: GestureResponderEvent) => void;
  onNudge: (item: DuelWithCounts, e: GestureResponderEvent) => void;
  canNudge: (id: string) => boolean;
}

export default function HomeDuelCard({ 
  item, 
  index, 
  totalCards,
  userId,
  onViewPhoto,
  onCheckIn,
  onNudge,
  canNudge,
}: HomeDuelCardProps) {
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
  const isLastCard = index === totalCards - 1;
  
  const myStatusMessage = item.hasCheckedInToday 
    ? (isWinning ? 'Crushing it! 🔥' : isTied ? 'Keeping pace 💪' : 'Fighting back 👊')
    : 'Needs check-in';
  const opponentStatusMessage = item.opponentHasCheckedInToday 
    ? 'Checked in today' 
    : 'Waiting on check-in';

  return (
    <TouchableOpacity 
      style={[styles.cardContainer, { marginRight: isLastCard ? 20 : 20 }]}
      activeOpacity={0.9}
      onPress={() => router.push(`/duel/${item.id}`)}
    >
      <View style={[styles.duelCardLarge, { borderColor: '#F97316' }]}>
        {/* Header */}
        <LinearGradient
          colors={['rgba(249, 115, 22, 0.2)', 'rgba(234, 88, 12, 0.08)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.cardHeaderGradient, { borderBottomColor: 'rgba(249, 115, 22, 0.4)' }]}
        >
          <View style={styles.headerRow}>
            <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32, flex: 1 }}>
              {item.habit_name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: `${statusColor}25`, borderColor: statusColor }]}>
              <Text weight="bold" style={{ color: statusColor, fontSize: 12 }}>
                {statusText}
              </Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color={timeRemaining.urgent ? '#EF4444' : '#F97316'} />
              <Text 
                variant="caption" 
                weight="medium" 
                style={{ color: timeRemaining.urgent ? '#EF4444' : '#FB923C', marginLeft: 6 }}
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

        {/* Battle Area with VS Badge */}
        <View style={[styles.battleArea, { flex: 1 }]}>
          {/* Your Section */}
          <View style={[styles.playerRowV5, { backgroundColor: 'rgba(249, 115, 22, 0.03)', flex: 1 }]}>
            {/* Photo with Score Badge */}
            <View style={styles.photoContainerV5}>
              {item.hasCheckedInToday && item.myRecentCheckIn?.photo_url ? (
                <TouchableOpacity 
                  style={styles.photoBoxV5}
                  onPress={(e) => {
                    e.stopPropagation();
                    onViewPhoto(item.myRecentCheckIn!.photo_url);
                  }}
                >
                  <Image 
                    source={{ uri: item.myRecentCheckIn.photo_url }}
                    style={styles.photoImageV5}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.photoBoxV5Empty}
                  onPress={(e) => onCheckIn(item.id, e)}
                >
                  <Ionicons name="camera" size={28} color="#F97316" />
                  <Text variant="caption" weight="bold" style={{ color: '#F97316', marginTop: 4 }}>
                    Check In
                  </Text>
                  <Text variant="caption" weight="semibold" style={{ color: '#F97316', fontSize: 13, marginTop: 4 }}>
                    {getTimeUntilDeadline()} left
                  </Text>
                </TouchableOpacity>
              )}
              <View style={[styles.scoreBadge, { backgroundColor: myColor }]}>
                <Text weight="bold" style={{ color: 'white', fontSize: 18 }}>
                  {item.myCheckIns}
                </Text>
              </View>
            </View>

            {/* Player Info */}
            <View style={styles.playerInfoV5}>
              <Text variant="caption" weight="semibold" style={{ color: '#F97316', marginBottom: 8, letterSpacing: 1 }}>
                YOU
              </Text>
              <Text variant="body" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 10 }}>
                {myStatusMessage}
              </Text>
              {/* Smart progress bar - segments for short duels, percentage for long */}
              {item.duration_days <= 14 ? (
                <View style={styles.segmentedBar}>
                  {Array.from({ length: item.duration_days }).map((_, idx) => {
                    const isCheckedIn = idx < item.myCheckIns;
                    return (
                      <View
                        key={idx}
                        style={[
                          styles.segment,
                          { backgroundColor: isCheckedIn ? myColor : 'rgba(249, 115, 22, 0.15)' }
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View style={styles.percentageBarContainer}>
                  <View style={styles.percentageBarBg}>
                    <View 
                      style={[
                        styles.percentageBarFill, 
                        { 
                          width: `${Math.min((item.myCheckIns / item.duration_days) * 100, 100)}%`,
                          backgroundColor: myColor 
                        }
                      ]} 
                    />
                  </View>
                  <Text variant="caption" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 8 }}>
                    {item.myCheckIns}/{item.duration_days}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* VS Badge */}
          <View style={styles.vsDivider}>
            <Text weight="bold" style={{ color: 'white', fontSize: 14 }}>VS</Text>
          </View>

          {/* Opponent Section */}
          <View style={[styles.playerRowV5, styles.playerRowV5Opponent, { flex: 1 }]}>
            {/* Photo with Score Badge */}
            <View style={styles.photoContainerV5}>
              {item.opponentHasCheckedInToday && item.opponentRecentCheckIn?.photo_url ? (
                <TouchableOpacity 
                  style={styles.photoBoxV5}
                  onPress={(e) => {
                    e.stopPropagation();
                    onViewPhoto(item.opponentRecentCheckIn!.photo_url);
                  }}
                >
                  <Image 
                    source={{ uri: item.opponentRecentCheckIn.photo_url }}
                    style={styles.photoImageV5}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.photoBoxV5Empty}
                  onPress={(e) => onNudge(item, e)}
                >
                  <Ionicons 
                    name={nudgeAvailable ? "notifications-outline" : "time-outline"} 
                    size={28} 
                    color={nudgeAvailable ? "#F97316" : "#555"} 
                  />
                  <Text variant="caption" weight="medium" style={{ color: nudgeAvailable ? '#F97316' : 'rgba(255, 255, 255, 1)', marginTop: 4 }}>
                    {nudgeAvailable ? 'Nudge' : 'Waiting'}
                  </Text>
                </TouchableOpacity>
              )}
              <View style={[styles.scoreBadge, styles.scoreBadgeOpponent]}>
                <Text weight="bold" style={{ color: 'white', fontSize: 18 }}>
                  {item.opponentCheckIns}
                </Text>
              </View>
            </View>

            {/* Opponent Info */}
            <View style={[styles.playerInfoV5, { alignItems: 'flex-end' }]}>
              <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 8, letterSpacing: 1 }}>
                {opponent?.username?.toUpperCase().substring(0, 12)}
              </Text>
              <Text variant="body" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 10 }}>
                {opponentStatusMessage}
              </Text>
              {/* Smart progress bar - segments for short duels, percentage for long */}
              {item.duration_days <= 14 ? (
                <View style={styles.segmentedBar}>
                  {Array.from({ length: item.duration_days }).map((_, idx) => {
                    const isCheckedIn = idx < item.opponentCheckIns;
                    return (
                      <View
                        key={idx}
                        style={[
                          styles.segment,
                          { backgroundColor: isCheckedIn ? 'rgba(255, 255, 255, 1)' : 'rgba(255,255,255,0.08)' }
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View style={[styles.percentageBarContainer, { justifyContent: 'flex-end' }]}>
                  <Text variant="caption" style={{ color: 'rgba(255, 255, 255, 1)', marginRight: 8 }}>
                    {item.opponentCheckIns}/{item.duration_days}
                  </Text>
                  <View style={styles.percentageBarBg}>
                    <View 
                      style={[
                        styles.percentageBarFill, 
                        { 
                          width: `${Math.min((item.opponentCheckIns / item.duration_days) * 100, 100)}%`,
                          backgroundColor: 'rgba(255, 255, 255, 1)' 
                        }
                      ]} 
                    />
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(249, 115, 22, 0.15)', backgroundColor: 'rgba(0,0,0,0.1)', paddingVertical: 16 }}>
          {item.hasCheckedInToday ? (
            <View style={styles.duelCheckedInBox}>
              <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 8 }}>
                Checked in today
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.checkInFooterButton}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={18} color="white" />
              <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
                Check In Now
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}