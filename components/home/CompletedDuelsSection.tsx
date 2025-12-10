/**
 * CompletedDuelsSection Component
 * 
 * Displays list of completed duels with win/loss status.
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../Text';
import Avatar from '../Avatar';

interface CompletedDuel {
  id: string;
  habit_name: string;
  creator_id: string;
  opponent_id: string;
  winner_id: string | null;
  myCheckIns: number;
  opponentCheckIns: number;
  isNew?: boolean;
  creator?: { id: string; username: string; avatar_url: string | null };
  opponent?: { id: string; username: string; avatar_url: string | null };
}

interface CompletedDuelsSectionProps {
  duels: CompletedDuel[];
  userId: string;
  newCount: number;
  onClearAll: () => void;
  onDismiss: (duelId: string) => void;
  onPress: (duelId: string) => void;
}

export function CompletedDuelsSection({ 
  duels, 
  userId,
  newCount,
  onClearAll,
  onDismiss,
  onPress,
}: CompletedDuelsSectionProps) {
  if (duels.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleContainer}>
          <Text variant="heading" weight="semibold">Completed</Text>
          {newCount > 0 && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>{newCount} new</Text>
            </View>
          )}
        </View>
        <TouchableOpacity onPress={onClearAll}>
          <Text variant="caption" style={styles.clearText}>Clear All</Text>
        </TouchableOpacity>
      </View>
      
      {duels.map((duel) => {
        const isCreator = duel.creator_id === userId;
        const opponent = isCreator ? duel.opponent : duel.creator;
        const didWin = duel.winner_id === userId;
        const isTie = !duel.winner_id || duel.myCheckIns === duel.opponentCheckIns;
        
        return (
          <TouchableOpacity
            key={duel.id}
            style={[styles.completedCard, duel.isNew && styles.newCard]}
            onPress={() => onPress(duel.id)}
            activeOpacity={0.7}
          >
            <View style={styles.cardContent}>
              <View style={styles.resultBadge}>
                {isTie ? (
                  <Ionicons name="remove" size={20} color="#F97316" />
                ) : didWin ? (
                  <Ionicons name="trophy" size={20} color="#22C55E" />
                ) : (
                  <Ionicons name="close-circle" size={20} color="#EF4444" />
                )}
              </View>
              
              <View style={styles.duelInfo}>
                <Text variant="body" weight="semibold" numberOfLines={1}>
                  {duel.habit_name}
                </Text>
                <Text variant="caption" color="secondary">
                  vs @{opponent?.username} • {duel.myCheckIns}-{duel.opponentCheckIns}
                </Text>
              </View>
              
              <Avatar
                uri={opponent?.avatar_url}
                name={opponent?.username}
                size={36}
              />
              
              <TouchableOpacity
                onPress={() => onDismiss(duel.id)}
                style={styles.dismissButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color="#666" />
              </TouchableOpacity>
            </View>
            
            {isTie && (
              <Text variant="caption" style={styles.tieText}>
                It's a tie! Both players win 🤝
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 100,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newBadge: {
    backgroundColor: 'rgba(249, 115, 22, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  newBadgeText: {
    color: '#F97316',
    fontSize: 12,
    fontWeight: '600',
  },
  clearText: {
    color: '#666',
  },
  completedCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  newCard: {
    borderColor: 'rgba(249, 115, 22, 0.3)',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  duelInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 12,
  },
  dismissButton: {
    marginLeft: 8,
    padding: 4,
  },
  tieText: {
    color: '#F97316',
    marginTop: 8,
    marginLeft: 48,
  },
});

export default CompletedDuelsSection;
