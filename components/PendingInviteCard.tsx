import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from './Text';
import { Duel } from '../lib/supabase';

type Props = {
  invite: Duel;
  onAccept: (duelId: string) => void;
  onDecline: (duelId: string) => void;
};

function PendingInviteCard({ invite, onAccept, onDecline }: Props) {
  return (
    <View style={styles.inviteCard}>
      <View style={styles.inviteHeader}>
        <Ionicons name="shield" size={20} color="#F97316" />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text variant="body" weight="semibold">{invite.habit_name}</Text>
          <Text variant="caption" color="secondary">
            from @{invite.creator?.username} • {invite.duration_days} days
          </Text>
        </View>
      </View>
      {invite.wager && (
        <Text variant="caption" style={{ color: '#F97316', marginTop: 8 }}>
          🏆 {invite.wager}
        </Text>
      )}
      <View style={styles.inviteActions}>
        <TouchableOpacity onPress={() => onDecline(invite.id)} style={styles.declineButton}>
          <Text variant="body" color="secondary">Decline</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onAccept(invite.id)} style={styles.acceptButton}>
          <Text variant="body" weight="bold" style={{ color: 'white' }}>Accept ⚔️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default React.memo(PendingInviteCard);

const styles = StyleSheet.create({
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
  inviteActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  acceptButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F97316',
    alignItems: 'center',
  },
});
