import React from 'react';
import { View, TouchableOpacity, StyleSheet, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from '../Text';
import { DuelWithCounts } from './types';
import { getTimeRemaining, getTimeUntilDeadline, CARD_HEIGHT, CARD_WIDTH } from './homeStyles';

// Retro arcade color palette - Orange theme for Duels
const COLORS = {
  primary: '#F97316',
  primaryDark: '#EA580C',
  border: '#C2410C',
  success: '#22C55E',
  warning: '#EAB308',
  danger: '#EF4444',
  display: '#000000',
  displayBorder: '#333333',
  background: '#111111',
  cardBg: '#1a1a1a',
};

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
  const isLosing = item.myCheckIns < item.opponentCheckIns;
  
  const statusText = isTied ? 'TIED' : isWinning ? 'WINNING' : 'LOSING';
  const statusColor = isWinning ? COLORS.success : isTied ? COLORS.warning : COLORS.danger;
  
  const nudgeAvailable = canNudge(item.id);
  const isLastCard = index === totalCards - 1;

  // Safe time formatting
  const formatCheckInTime = (dateStr: string | undefined) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const myCheckInTime = formatCheckInTime(item.myRecentCheckIn?.created_at);

  return (
    <TouchableOpacity 
      style={[styles.cardContainer, { marginRight: isLastCard ? 20 : 20 }]}
      activeOpacity={0.9}
      onPress={() => router.push(`/duel/${item.id}`)}
    >
      <View style={styles.card}>
        {/* Header */}
        <LinearGradient
          colors={[COLORS.primary, COLORS.primaryDark]}
          style={styles.header}
        >
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <Text style={styles.cardBadge}>⚔️ DUEL</Text>
              <Text style={styles.habitName} numberOfLines={1}>
                {item.habit_name}
              </Text>
            </View>
            <View style={[styles.statusBadge, { 
              backgroundColor: `${statusColor}30`, 
              borderColor: `${statusColor}80` 
            }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>
                {statusText}
              </Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaText, timeRemaining.urgent && { color: '#FEE2E2' }]}>
              ⏱️ {timeRemaining.text.toUpperCase()}
            </Text>
            {item.wager && (
              <Text style={styles.metaText}>🏆 {item.wager.toUpperCase()}</Text>
            )}
          </View>
        </LinearGradient>

        {/* Display Area */}
        <View style={styles.display}>
          {/* Hero Photo - Your photo */}
          <View style={styles.heroPhotoContainer}>
            {item.hasCheckedInToday && item.myRecentCheckIn?.photo_url ? (
              <TouchableOpacity 
                style={[styles.heroPhoto, styles.heroPhotoChecked]}
                onPress={(e) => {
                  e.stopPropagation();
                  onViewPhoto(item.myRecentCheckIn!.photo_url);
                }}
              >
                <Image 
                  source={{ uri: item.myRecentCheckIn.photo_url }}
                  style={styles.heroPhotoImage}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
                {/* P1 Label */}
                <View style={styles.heroLabel}>
                  <Text style={styles.heroLabelText}>P1: YOU</Text>
                </View>
                {/* Check mark */}
                <View style={styles.heroCheck}>
                  <Text style={styles.heroCheckText}>✓</Text>
                </View>
                {/* Timestamp */}
                {myCheckInTime && (
                  <View style={styles.heroTime}>
                    <Text style={styles.heroTimeText}>
                      ✓ {myCheckInTime}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={styles.heroPhotoEmpty}
                onPress={(e) => onCheckIn(item.id, e)}
              >
                {/* P1 Label */}
                <View style={styles.heroLabel}>
                  <Text style={styles.heroLabelText}>P1: YOU</Text>
                </View>
                {/* Empty state content */}
                <View style={styles.heroWaiting}>
                  <Text style={styles.heroWaitingText}>📷 TAP TO CHECK IN</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>

          {/* Opponent Bar */}
          <View style={styles.opponentBar}>
            {/* Opponent Photo */}
            <TouchableOpacity 
              style={[
                styles.opponentPhoto,
                item.opponentHasCheckedInToday && styles.opponentPhotoChecked
              ]}
              onPress={(e) => {
                e.stopPropagation();
                if (item.opponentHasCheckedInToday && item.opponentRecentCheckIn?.photo_url) {
                  onViewPhoto(item.opponentRecentCheckIn.photo_url);
                } else if (nudgeAvailable) {
                  onNudge(item, e);
                }
              }}
            >
              {item.opponentHasCheckedInToday && item.opponentRecentCheckIn?.photo_url ? (
                <>
                  <Image 
                    source={{ uri: item.opponentRecentCheckIn.photo_url }}
                    style={styles.opponentPhotoImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                  <View style={styles.opponentPhotoCheck}>
                    <Text style={styles.opponentPhotoCheckText}>✓</Text>
                  </View>
                </>
              ) : (
                <Text style={styles.opponentPhotoPlaceholder}>❓</Text>
              )}
            </TouchableOpacity>

            {/* Opponent Info */}
            <View style={styles.opponentInfo}>
              <Text style={styles.opponentName}>
                VS {opponent?.username?.toUpperCase() || 'OPPONENT'}
              </Text>
              <Text style={[
                styles.statusMessage,
                item.opponentHasCheckedInToday ? { color: COLORS.success } : { color: '#666' }
              ]}>
                {item.opponentHasCheckedInToday ? '✓ Checked in' : 'Waiting...'}
              </Text>
            </View>

            {/* Score Display */}
            <View style={styles.scoreDisplay}>
              <View style={styles.scoreBig}>
                <Text style={[styles.scoreNum, { color: isWinning ? COLORS.success : isTied ? COLORS.warning : '#fff' }]}>
                  {item.myCheckIns}
                </Text>
                <Text style={styles.scoreDivider}>-</Text>
                <Text style={[styles.scoreNum, { color: isLosing ? COLORS.success : isTied ? COLORS.warning : '#fff' }]}>
                  {item.opponentCheckIns}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          {item.hasCheckedInToday ? (
            <View style={styles.checkedInBox}>
              <Text style={styles.checkedInText}>✓ CHECKED IN TODAY</Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.checkInButton}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={18} color="white" />
              <Text style={styles.checkInButtonText}>CHECK IN</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    width: CARD_WIDTH,
  },
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: COLORS.primary,
    overflow: 'hidden',
    height: CARD_HEIGHT,
  },
  
  // Header
  header: {
    padding: 12,
    paddingTop: 12,
    borderBottomWidth: 4,
    borderBottomColor: COLORS.border,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
  },
  cardBadge: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 2,
    marginBottom: 4,
  },
  habitName: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: {
    fontFamily: 'Courier',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  metaText: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
  },

  // Display
  display: {
    flex: 1,
    backgroundColor: COLORS.display,
    margin: 10,
    borderWidth: 3,
    borderColor: COLORS.displayBorder,
    borderRadius: 8,
    overflow: 'hidden',
  },
  
  // Hero Photo
  heroPhotoContainer: {
    flex: 1,
  },
  heroPhoto: {
    flex: 1,
    backgroundColor: '#222',
    position: 'relative',
  },
  heroPhotoChecked: {
    borderBottomWidth: 3,
    borderBottomColor: COLORS.success,
  },
  heroPhotoEmpty: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroPhotoImage: {
    width: '100%',
    height: '100%',
  },
  heroLabel: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  heroLabelText: {
    fontFamily: 'Courier',
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  heroCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    backgroundColor: COLORS.success,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCheckText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  heroTime: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  heroTimeText: {
    fontFamily: 'Courier',
    fontSize: 10,
    color: COLORS.success,
  },
  heroWaiting: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 12,
    alignItems: 'center',
  },
  heroWaitingText: {
    fontFamily: 'Courier',
    fontSize: 11,
    color: COLORS.primary,
    letterSpacing: 1,
  },

  // Opponent Bar - Compact Inline
  opponentBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderTopWidth: 2,
    borderTopColor: COLORS.displayBorder,
    padding: 12,
    gap: 12,
  },
  opponentPhoto: {
    width: 60,
    height: 60,
    backgroundColor: '#222',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.displayBorder,
    position: 'relative',
    overflow: 'hidden',
  },
  opponentPhotoChecked: {
    borderColor: COLORS.success,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  opponentPhotoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 7,
  },
  opponentPhotoPlaceholder: {
    fontSize: 24,
    opacity: 0.3,
  },
  opponentPhotoCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    backgroundColor: COLORS.success,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opponentPhotoCheckText: {
    color: 'white',
    fontSize: 9,
    fontWeight: '700',
  },

  // Opponent Info
  opponentInfo: {
    flex: 1,
  },
  opponentName: {
    fontFamily: 'Courier',
    fontSize: 11,
    fontWeight: '700',
    color: '#888',
    letterSpacing: 1,
    marginBottom: 4,
  },
  statusMessage: {
    fontFamily: 'Courier',
    fontSize: 10,
    letterSpacing: 0.5,
  },

  // Score Display
  scoreDisplay: {
    alignItems: 'flex-end',
  },
  scoreBig: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreNum: {
    fontFamily: 'Courier',
    fontSize: 24,
    fontWeight: '700',
  },
  scoreDivider: {
    fontFamily: 'Courier',
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    marginHorizontal: 6,
  },

  // Footer
  footer: {
    padding: 10,
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 2,
    borderTopColor: COLORS.displayBorder,
  },
  checkedInBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 8,
  },
  checkedInText: {
    fontFamily: 'Courier',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.success,
    letterSpacing: 1,
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 8,
  },
  checkInButtonText: {
    fontFamily: 'Courier',
    fontSize: 13,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 2,
  },
});