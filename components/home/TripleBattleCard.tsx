import React from 'react';
import { View, TouchableOpacity, GestureResponderEvent } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Text from '../Text';
import { TripleBattle, BattleParticipant } from './types';
import { homeCardStyles as styles, getTimeRemaining, CARD_WIDTH, CARD_HEIGHT } from './homeStyles';

interface TripleBattleCardProps {
  item: TripleBattle;
  index: number;
  totalCards: number;
  userId: string;
  onViewPhoto: (url: string) => void;
  onCheckIn: (id: string, e: GestureResponderEvent) => void;
}

export default function TripleBattleCard({ 
  item, 
  index, 
  totalCards,
  userId,
  onViewPhoto,
  onCheckIn,
}: TripleBattleCardProps) {
  const router = useRouter();
  const isLastCard = index === totalCards - 1;
  const timeRemaining = getTimeRemaining(item.end_date);
  
  // Sort participants by check-ins (descending)
  const sorted = [...item.participants].sort((a, b) => b.checkIns - a.checkIns);
  
  // Find current user's data
  const you = item.participants.find(p => p.isYou);
  const hasCheckedInToday = you?.hasCheckedInToday || false;
  
  // Total days for progress bar (check-ins out of duration)
  const totalDays = item.duration_days || 7;

  const getRankColor = (rank: number) => {
    if (rank === 0) return '#FFD700'; // Gold
    if (rank === 1) return '#A0A0A0'; // Silver
    return '#CD7F32'; // Bronze
  };

  const getMedal = (rank: number) => {
    if (rank === 0) return '🥇';
    if (rank === 1) return '🥈';
    return '🥉';
  };

  const renderParticipantRow = (participant: BattleParticipant, rank: number) => {
    const color = getRankColor(rank);
    const medal = getMedal(rank);
    const isYou = participant.isYou;
    const hasPhoto = participant.hasCheckedInToday && participant.todayPhotoUrl;
    
    return (
      <View 
        key={participant.user_id}
        style={{
          backgroundColor: isYou ? 'rgba(249, 115, 22, 0.1)' : 'rgba(255,255,255,0.03)',
          borderRadius: 14,
          padding: 10,
          borderWidth: isYou ? 2 : 1,
          borderColor: isYou ? 'rgba(249, 115, 22, 0.5)' : 'rgba(255,255,255,0.08)',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {/* Rank Medal */}
        <View style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: `${color}22`,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Text style={{ fontSize: 12 }}>{medal}</Text>
        </View>
        
        {/* Photo */}
        <TouchableOpacity
          style={{
            width: 96,
            height: 96,
            borderRadius: 14,
            overflow: 'hidden',
            backgroundColor: '#2A2A2A',
            borderWidth: 2,
            borderColor: hasPhoto ? '#22C55E' : 'rgba(255,255,255,0.2)',
            borderStyle: hasPhoto ? 'solid' : 'dashed',
          }}
          onPress={() => {
            if (hasPhoto) {
              onViewPhoto(participant.todayPhotoUrl!);
            }
          }}
          disabled={!hasPhoto}
        >
          {hasPhoto ? (
            <View style={{ flex: 1 }}>
              <Image 
                source={{ uri: participant.todayPhotoUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
              <View style={{ 
                position: 'absolute', 
                top: 4, 
                right: 4,
                backgroundColor: '#22C55E',
                borderRadius: 10,
                width: 18,
                height: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Ionicons name="checkmark" size={12} color="white" />
              </View>
            </View>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="time-outline" size={32} color="#666" />
            </View>
          )}
        </TouchableOpacity>
        
        {/* Info */}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text 
              weight={isYou ? 'bold' : 'medium'} 
              style={{ color: '#fff', fontSize: 14 }}
              numberOfLines={1}
            >
              {participant.username}
            </Text>
            {isYou && (
              <View style={{
                backgroundColor: '#F97316',
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 4,
              }}>
                <Text weight="bold" style={{ color: 'white', fontSize: 9 }}>YOU</Text>
              </View>
            )}
          </View>
          
          {/* Progress Bar */}
          <View style={{
            height: 6,
            backgroundColor: 'rgba(255,255,255,0.1)',
            borderRadius: 3,
            marginTop: 8,
            overflow: 'hidden',
          }}>
            <View style={{
              height: '100%',
              width: `${Math.min((participant.checkIns / totalDays) * 100, 100)}%`,
              backgroundColor: color,
              borderRadius: 3,
            }} />
          </View>
        </View>
        
        {/* Score */}
        <View style={{ alignItems: 'flex-end' }}>
          <Text weight="bold" style={{ color: color, fontSize: 22 }}>
            {participant.checkIns}/{totalDays}
          </Text>
          <Text variant="caption" style={{ color: '#666', fontSize: 10 }}>
            days
          </Text>
        </View>
      </View>
    );
  };

  return (
    <TouchableOpacity 
      style={[styles.cardContainer, { marginRight: isLastCard ? 20 : 20 }]}
      activeOpacity={0.9}
      onPress={() => router.push(`/battle/${item.id}`)}
    >
      <View style={[styles.duelCardLarge, { borderColor: '#F97316' }]}>
        {/* Header */}
        <LinearGradient
          colors={['rgba(249, 115, 22, 0.2)', 'rgba(234, 88, 12, 0.08)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            padding: 14,
            paddingTop: 16,
            borderBottomWidth: 2,
            borderBottomColor: 'rgba(249, 115, 22, 0.4)',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8, gap: 10 }}>
            <Text variant="heading" weight="bold" style={{ fontSize: 24, lineHeight: 30, flex: 1 }} numberOfLines={1}>
              {item.habit_name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{
                backgroundColor: 'rgba(249, 115, 22, 0.2)',
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: 'rgba(249, 115, 22, 0.5)',
              }}>
                <Text weight="bold" style={{ color: '#F97316', fontSize: 10 }}>TRIPLE THREAT</Text>
              </View>
              {hasCheckedInToday && (
                <View style={{ 
                  backgroundColor: 'rgba(34, 197, 94, 0.2)', 
                  paddingHorizontal: 8, 
                  paddingVertical: 4, 
                  borderRadius: 6,
                }}>
                  <Ionicons name="checkmark" size={14} color="#22C55E" />
                </View>
              )}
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
                <Text variant="caption" weight="medium" style={{ color: '#FFD700', marginLeft: 6 }} numberOfLines={1}>
                  {item.wager}
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* Leaderboard */}
        <View style={{ flex: 1, padding: 10, gap: 8, justifyContent: 'center' }}>
          {sorted.map((participant, rank) => renderParticipantRow(participant, rank))}
        </View>

        {/* Footer */}
        <View style={{ 
          borderTopWidth: 1, 
          borderTopColor: 'rgba(249, 115, 22, 0.15)', 
          backgroundColor: 'rgba(0,0,0,0.1)', 
          padding: 10,
        }}>
          {hasCheckedInToday ? (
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