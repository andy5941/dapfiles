import React from 'react';
import { debugLog, debugError } from '../lib/debug';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FeedEvent } from '../lib/supabase';
import Text from './Text';
import Avatar from './Avatar';
import Card from './Card';
import { useTheme } from '../lib/ThemeContext';
import { formatDistanceToNow } from 'date-fns';

type FeedItemProps = {
  event: FeedEvent;
  onPressPhoto?: (photoUrl: string) => void;
  onPressReact?: (eventId: string) => void;
  onPressComment?: (eventId: string) => void;
};

function FeedItem({ event, onPressPhoto, onPressReact, onPressComment }: FeedItemProps) {
  const { theme } = useTheme();
  
  const isWinEvent = event.event_type === 'duel_completed' && event.duel?.winner_id === event.actor_id;
  const isDuelEvent = event.event_type === 'check_in' || event.event_type === 'duel_completed' || event.event_type === 'duel_started';
  const isChallengeEvent = event.event_type === 'challenge_started' || 
                           event.event_type === 'challenge_check_in' || 
                           event.event_type === 'streak_milestone';
  const isMilestone = event.event_type === 'streak_milestone';

  const getStreakEmoji = (streak: number) => {
    if (streak >= 100) return '👑';
    if (streak >= 60) return '💎';
    if (streak >= 30) return '🔥';
    if (streak >= 14) return '⚡';
    if (streak >= 7) return '✨';
    return '🌱';
  };

  const getEventText = () => {
    switch (event.event_type) {
      case 'duel_started':
        return (
          <View>
            <Text variant="body">
              <Text weight="semibold">@{event.actor?.username}</Text>
              <Text color="secondary"> challenged </Text>
              <Text weight="semibold">@{event.duel?.opponent?.username || event.duel?.creator?.username}</Text>
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#F97316', marginTop: 2 }}>
              {event.duel?.habit_name}
            </Text>
          </View>
        );
      case 'check_in':
        // Get opponent name for duel check-ins
        const duelOpponentName = event.actor_id === event.duel?.creator_id 
          ? event.duel?.opponent?.username 
          : event.duel?.creator?.username;
        return (
          <View>
            <Text variant="body">
              <Text weight="semibold">@{event.actor?.username}</Text>
              <Text color="secondary"> checked in</Text>
              {duelOpponentName && (
                <Text color="secondary"> vs @{duelOpponentName}</Text>
              )}
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#F97316', marginTop: 2 }}>
              {event.duel?.habit_name}
            </Text>
          </View>
        );
      case 'duel_completed':
        const isWinner = event.duel?.winner_id === event.actor_id;
        const opponentName = event.actor_id === event.duel?.creator_id 
          ? event.duel?.opponent?.username 
          : event.duel?.creator?.username;
        return (
          <View>
            <Text variant="body">
              <Text weight="bold" style={{ color: isWinner ? '#22C55E' : '#EF4444' }}>
                @{event.actor?.username}
              </Text>
              <Text style={{ color: isWinner ? '#22C55E' : '#EF4444' }}> {isWinner ? 'won' : 'lost'}</Text>
              {opponentName && <Text color="secondary"> vs @{opponentName}</Text>}
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#F97316', marginTop: 2 }}>
              {event.duel?.habit_name}
            </Text>
          </View>
        );
      
      // NEW: Challenge events
      case 'challenge_started':
        return (
          <View>
            <Text variant="body">
              <Text weight="semibold">@{event.actor?.username}</Text>
              <Text color="secondary"> started a solo challenge:</Text>
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#F97316', marginTop: 2 }}>
              {event.challenge?.habit_name}
            </Text>
          </View>
        );
      
      case 'challenge_check_in':
        // Ensure streak is at least 1 (can't have a check-in without at least day 1)
        const rawStreak = event.metadata?.streak || event.challenge?.current_streak || 0;
        const streak = Math.max(rawStreak, 1);
        const habitName = event.metadata?.habit_name || event.challenge?.habit_name || 'Solo Challenge';
        const emoji = getStreakEmoji(streak);
        return (
          <View>
            <Text variant="body">
              <Text weight="semibold">@{event.actor?.username}</Text>
              <Text color="secondary"> logged day </Text>
              <Text weight="bold" style={{ color: '#8B5CF6' }}>{streak}</Text>
              <Text color="secondary"> {emoji}</Text>
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#8B5CF6', marginTop: 2 }}>
              {habitName}
            </Text>
          </View>
        );
      
      case 'streak_milestone':
        const milestoneStreak = event.metadata?.streak || 0;
        const milestoneEmoji = getStreakEmoji(milestoneStreak);
        const milestoneHabitName = event.metadata?.habit_name || event.challenge?.habit_name;
        return (
          <View>
            <Text variant="body">
              <Text weight="bold" style={{ color: '#22C55E' }}>
                @{event.actor?.username}
              </Text>
              <Text style={{ color: '#22C55E' }}> hit a </Text>
              <Text weight="bold" style={{ color: '#22C55E' }}>{milestoneStreak}-day</Text>
              <Text style={{ color: '#22C55E' }}> streak! {milestoneEmoji}</Text>
            </Text>
            <Text variant="body" weight="bold" style={{ color: '#F97316', marginTop: 2 }}>
              {milestoneHabitName}
            </Text>
          </View>
        );
      
      default:
        return null;
    }
  };

  // Get the photo URL - works for both duel check-ins and challenge check-ins
  const photoUrl = event.check_in?.photo_url || 
                   event.challenge_check_in?.photo_url || 
                   event.metadata?.photo_url;
  const rawCaption = event.check_in?.caption || 
                  event.challenge_check_in?.caption ||
                  event.metadata?.caption;
  // Filter out file:// paths that may have been accidentally stored as captions
  const caption = rawCaption && !rawCaption.startsWith('file://') && !rawCaption.includes('/Library/') 
    ? rawCaption 
    : null;
  const showPhoto = (event.event_type === 'check_in' || event.event_type === 'challenge_check_in') && 
                    photoUrl && 
                    !photoUrl.startsWith('file://');

  const timeAgo = formatDistanceToNow(new Date(event.created_at), { addSuffix: true }).replace('about ', '');

  // Determine card styling based on event type
  const getCardStyle = () => {
    if (isWinEvent) return [styles.card, styles.winCard, styles.duelCardStyle];
    if (isMilestone) return [styles.card, styles.milestoneCard, styles.duelCardStyle];
    if (isChallengeEvent) return [styles.card, styles.challengeCard, styles.duelCardStyle];
    return [styles.card, styles.duelCardStyle];
  };

  // Determine gradient colors based on event type
  const getGradientColors = (): [string, string] => {
    if (isMilestone) return ['rgba(34, 197, 94, 0.15)', 'rgba(0, 0, 0, 0.2)'];
    if (isChallengeEvent) return ['rgba(139, 92, 246, 0.1)', 'rgba(0, 0, 0, 0.2)'];
    return ['rgba(249, 115, 22, 0.1)', 'rgba(0, 0, 0, 0.2)'];
  };

  // Determine border color for header
  const getHeaderBorderColor = () => {
    if (isMilestone) return 'rgba(34, 197, 94, 0.4)';
    if (isChallengeEvent) return 'rgba(139, 92, 246, 0.3)';
    return 'rgba(249, 115, 22, 0.4)';
  };

  return (
    <Card style={getCardStyle()}>
      <LinearGradient
        colors={getGradientColors()}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.headerGradient, { borderBottomColor: getHeaderBorderColor() }]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Avatar
              uri={event.actor?.avatar_url}
              username={event.actor?.username}
              size={44}
              backgroundColor={theme.primary}
            />
            <View style={styles.headerText}>
              {getEventText()}
              <View style={styles.timeRow}>
                {isDuelEvent && (
                  <View style={styles.duelTag}>
                    <Ionicons name="flash" size={10} color="#F97316" />
                    <Text variant="caption" style={{ color: '#F97316', marginLeft: 3, fontSize: 10 }}>
                      DUEL
                    </Text>
                  </View>
                )}
                {isChallengeEvent && (
                  <View style={styles.soloTag}>
                    <Ionicons name="person" size={10} color="#8B5CF6" />
                    <Text variant="caption" style={{ color: '#8B5CF6', marginLeft: 3, fontSize: 10 }}>
                      SOLO
                    </Text>
                  </View>
                )}
                <Text variant="caption" style={{ color: '#666', marginLeft: (isChallengeEvent || isDuelEvent) ? 8 : 0 }}>
                  {timeAgo}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>

      {showPhoto && (
        <>
          <TouchableOpacity
            onPress={() => onPressPhoto?.(photoUrl!)}
            style={styles.photoContainer}
            activeOpacity={0.9}
          >
            <Image
              source={{ uri: photoUrl }}
              style={styles.photo}
              contentFit="cover"
              transition={200}
              cachePolicy="memory-disk"
              recyclingKey={event.id}
            />
          </TouchableOpacity>
          
          {caption && (
            <View style={styles.captionContainer}>
              <Text variant="body" style={{ lineHeight: 22 }}>
                {caption}
              </Text>
            </View>
          )}
        </>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => onPressReact?.(event.id)}
          style={[styles.actionButton, event.user_reacted && styles.actionButtonActive]}
          activeOpacity={0.7}
        >
          <Ionicons
            name={event.user_reacted ? 'flame' : 'flame-outline'}
            size={24}
            color={event.user_reacted ? '#F97316' : '#8B8B8B'}
          />
          {event.reaction_count! > 0 && (
            <Text variant="body" weight="semibold" style={{ color: event.user_reacted ? '#F97316' : '#8B8B8B' }}>
              {event.reaction_count}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            debugLog('Comment button pressed, eventId:', event.id);
            onPressComment?.(event.id);
          }}
          style={styles.actionButton}
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubble-outline" size={22} color="#8B8B8B" />
          {event.comment_count! > 0 && (
            <Text variant="body" weight="semibold" style={{ color: '#8B8B8B' }}>
              {event.comment_count}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </Card>
  );
}

// Memoize for better FlatList performance
export default React.memo(FeedItem);

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  duelCardStyle: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    padding: 0,
  },
  winCard: {
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    backgroundColor: 'rgba(34, 197, 94, 0.05)',
  },
  milestoneCard: {
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    backgroundColor: 'rgba(34, 197, 94, 0.05)',
  },
  challengeCard: {
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  headerGradient: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(249, 115, 22, 0.4)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    flex: 1,
    gap: 12,
  },
  headerText: {
    flex: 1,
    justifyContent: 'center',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  soloTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  duelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  photoContainer: {
    marginVertical: 12,
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1A1A1A',
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  captionContainer: {
    marginTop: -4,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 24,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  actionButtonActive: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
  },
});