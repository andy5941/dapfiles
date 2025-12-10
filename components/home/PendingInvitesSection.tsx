/**
 * PendingInvitesSection Component
 * 
 * Displays pending duel invitations with accept/decline actions.
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../Text';
import { Duel } from '../../lib/supabase';

type DuelInvite = Duel & {
  creator?: { id: string; username: string; avatar_url: string | null };
  opponent?: { id: string; username: string; avatar_url: string | null };
};

interface PendingInvitesSectionProps {
  invites: DuelInvite[];
  onAccept: (duelId: string) => void;
  onDecline: (duelId: string) => void;
}

export function PendingInvitesSection({ 
  invites, 
  onAccept, 
  onDecline 
}: PendingInvitesSectionProps) {
  if (invites.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text variant="heading" weight="semibold" style={styles.sectionTitle}>
        Duel Invites ({invites.length})
      </Text>
      
      {invites.map((invite) => (
        <View key={invite.id} style={styles.inviteCard}>
          <View style={styles.inviteHeader}>
            <Ionicons name="shield" size={20} color="#F97316" />
            <View style={styles.inviteInfo}>
              <Text variant="body" weight="semibold">{invite.habit_name}</Text>
              <Text variant="caption" color="secondary">
                from @{invite.creator?.username} • {invite.duration_days} days
              </Text>
            </View>
          </View>
          
          {invite.wager && (
            <Text variant="caption" style={styles.wagerText}>
              🏆 {invite.wager}
            </Text>
          )}
          
          <View style={styles.inviteActions}>
            <TouchableOpacity 
              onPress={() => onDecline(invite.id)} 
              style={styles.declineButton}
            >
              <Text variant="body" color="secondary">Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => onAccept(invite.id)} 
              style={styles.acceptButton}
            >
              <Text variant="body" weight="bold" style={styles.acceptText}>
                Accept ⚔️
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  inviteCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.3)',
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inviteInfo: {
    flex: 1,
    marginLeft: 10,
  },
  wagerText: {
    color: '#F97316',
    marginTop: 8,
  },
  inviteActions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  acceptButton: {
    flex: 2,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#F97316',
  },
  acceptText: {
    color: 'white',
  },
});

export default PendingInvitesSection;
