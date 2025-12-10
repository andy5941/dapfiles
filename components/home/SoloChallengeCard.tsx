import React from 'react';
import { View, TouchableOpacity, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from '../Text';
import { Challenge } from './types';
import { homeCardStyles as styles, getSoloStreakColor, getStreakEmoji, getTimeUntilDeadline, CARD_WIDTH } from './homeStyles';

interface SoloChallengeCardProps {
  item: Challenge;
  index: number;
  totalCards: number;
  onViewPhoto: (url: string) => void;
  onCheckIn: (id: string, e: GestureResponderEvent) => void;
}

export default function SoloChallengeCard({ 
  item, 
  index, 
  totalCards,
  onViewPhoto,
  onCheckIn 
}: SoloChallengeCardProps) {
  const router = useRouter();
  const streakColor = getSoloStreakColor(item.current_streak);
  const streakEmoji = getStreakEmoji(item.current_streak);
  const isLastCard = index === totalCards - 1;
  
  // Check if challenge has started (use local time, not UTC)
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const startsInFuture = today < item.start_date;

  return (
    <TouchableOpacity 
      style={[styles.cardContainer, { marginRight: isLastCard ? 20 : 20 }]}
      activeOpacity={0.9}
      onPress={() => router.push(`/challenge/${item.id}`)}
    >
      <View style={[styles.duelCardLarge, { borderColor: '#8B5CF6' }]}>
        <LinearGradient
          colors={['rgba(139, 92, 246, 0.15)', '#a855f70d']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.cardHeaderGradient, { borderBottomColor: 'rgba(168, 85, 247, 0.4)' }]}
        >
          <View style={styles.headerRow}>
            <Text variant="heading" weight="bold" style={{ fontSize: 26, lineHeight: 32, flex: 1 }}>
              {item.habit_name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: 'rgba(139, 92, 246, 0.2)', borderColor: '#8B5CF6' }]}>
              <Text weight="bold" style={{ color: '#A855F7', fontSize: 12 }}>
                SOLO
              </Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="flame" size={16} color={streakColor} />
              <Text variant="caption" weight="medium" style={{ color: streakColor, marginLeft: 6 }}>
                {item.current_streak} day streak {streakEmoji}
              </Text>
            </View>
            {item.stakes && (
              <View style={styles.metaItem}>
                <Ionicons name="flag" size={16} color="#A855F7" />
                <Text variant="caption" weight="medium" style={{ color: '#A855F7', marginLeft: 6 }}>
                  {item.stakes}
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* Main streak display */}
        <View style={[styles.soloStreakSection, { flex: 1 }]}>
          <View style={styles.streakDisplayArea}>
            <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 10, letterSpacing: 1, fontSize: 12.5 }}>
              CURRENT STREAK
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text variant="display" weight="bold" style={{ fontSize: 84, lineHeight: 84, color: streakColor }}>
                {item.current_streak}
              </Text>
              <Text variant="title" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 10, fontSize: 22 }}>
                {item.current_streak === 1 ? 'day' : 'days'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16 }}>
              <Ionicons name="trophy" size={18} color="#FFD700" />
              <Text variant="body" weight="medium" style={{ color: 'rgba(255, 255, 255, 1)', marginLeft: 8, fontSize: 15 }}>
                Best: {item.best_streak} {item.best_streak === 1 ? 'day' : 'days'}
              </Text>
            </View>
          </View>
          
          {item.checked_in_today && item.today_photo ? (
            <TouchableOpacity 
              style={styles.soloPhotoBox}
              onPress={(e) => {
                e.stopPropagation();
                onViewPhoto(item.today_photo!);
              }}
            >
              <Image 
                source={{ uri: item.today_photo }}
                style={styles.photoImage}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
              <View style={styles.photoOverlayBadge}>
                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              </View>
            </TouchableOpacity>
          ) : startsInFuture ? (
            <View style={styles.soloPhotoPlaceholder}>
              <Ionicons name="calendar-outline" size={40} color="#A855F7" />
              <Text variant="body" weight="bold" style={{ color: '#A855F7', marginTop: 8, textAlign: 'center' }}>
                Starts Soon
              </Text>
              <Text variant="caption" weight="semibold" style={{ color: '#A855F7', fontSize: 14, marginTop: 6 }}>
                {(() => {
                  const [y, m, d] = item.start_date.split('-').map(Number);
                  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                })()}
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.soloPhotoPlaceholder}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={40} color="#A855F7" />
              <Text variant="body" weight="bold" style={{ color: '#A855F7', marginTop: 8, textAlign: 'center' }}>
                Check In
              </Text>
              <Text variant="caption" weight="semibold" style={{ color: '#A855F7', fontSize: 14, marginTop: 6 }}>
                {getTimeUntilDeadline()} left
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Milestone progress */}
        <View style={[styles.milestoneSection, { borderTopWidth: 0 }]}>
          <Text variant="caption" weight="semibold" style={{ color: 'rgba(255, 255, 255, 1)', marginBottom: 12 }}>
            NEXT MILESTONE
          </Text>
          <View style={styles.milestoneBar}>
            {[7, 14, 30, 60, 100].map((milestone, idx) => {
              const achieved = item.current_streak >= milestone;
              const isNext = !achieved && (idx === 0 || item.current_streak >= [7, 14, 30, 60, 100][idx - 1]);
              return (
                <View key={milestone} style={styles.milestonePoint}>
                  <View style={[
                    styles.milestoneDot,
                    { 
                      backgroundColor: achieved ? streakColor : isNext ? 'rgba(168, 85, 247, 0.3)' : 'rgba(255,255,255,0.1)',
                      borderColor: isNext ? '#A855F7' : 'transparent',
                      borderWidth: isNext ? 2 : 0,
                    }
                  ]}>
                    {achieved && <Ionicons name="checkmark" size={12} color="white" />}
                  </View>
                  <Text variant="caption" style={{ color: achieved ? streakColor : 'rgba(255, 255, 255, 1)', marginTop: 4 }}>
                    {milestone}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Footer */}
        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(139, 92, 246, 0.15)', backgroundColor: 'rgba(0,0,0,0.1)', paddingTop: 16 }}>
          {startsInFuture ? (
            <View style={[styles.checkedInBox, { backgroundColor: 'rgba(139, 92, 246, 0.15)', borderColor: 'rgba(139, 92, 246, 0.3)' }]}>
              <Ionicons name="calendar-outline" size={22} color="#8B5CF6" />
              <Text variant="body" weight="semibold" style={{ color: '#8B5CF6', marginLeft: 10 }}>
                Starts {(() => {
                  const [y, m, d] = item.start_date.split('-').map(Number);
                  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
                })()}
              </Text>
            </View>
          ) : item.checked_in_today ? (
            <View style={[styles.checkedInBox, { backgroundColor: 'rgba(34, 197, 94, 0.15)', borderColor: 'rgba(34, 197, 94, 0.3)' }]}>
              <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
              <Text variant="body" weight="semibold" style={{ color: '#22C55E', marginLeft: 10 }}>
                Checked in today
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              style={[styles.checkInButton, { backgroundColor: '#8B5CF6' }]}
              onPress={(e) => onCheckIn(item.id, e)}
            >
              <Ionicons name="camera" size={20} color="white" />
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