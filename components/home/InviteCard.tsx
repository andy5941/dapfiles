import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../Text';
import { Duel } from '../../lib/supabase';
import { homeCardStyles as styles } from './homeStyles';

interface InviteCardProps {
  invite: Duel;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}

export default function InviteCard({ invite, onAccept, onDecline }: InviteCardProps) {
  return (
    <View style={styles.inviteCard}>
      <View style={styles.inviteHeader}>
        <Ionicons name="flash" size={20} color="#F97316" style={{ marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text variant="body" weight="semibold">{invite.habit_name}</Text>
          <Text variant="caption" color="secondary">
            from @{invite.creator?.username} • {invite.duration_days} days
          </Text>
        </View>
      </View>
      {invite.wager && (
        <Text variant="caption" style={{ color: '#FFD700', marginTop: 8 }}>
          🏆 {invite.wager}
        </Text>
      )}
      <View style={styles.inviteActions}>
        <TouchableOpacity onPress={() => onDecline(invite.id)} style={styles.declineButton}>
          <Text variant="body" weight="semibold" color="secondary">Decline</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onAccept(invite.id)} style={styles.acceptButton}>
          <Text variant="body" weight="semibold" style={{ color: 'white' }}>Accept</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
