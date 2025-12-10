import { View, Text, TouchableOpacity, Modal, Alert, StyleSheet } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import * as Sharing from 'expo-sharing';

type Props = {
  visible: boolean;
  winner: 'me' | 'opponent' | null;
  opponentUsername: string;
  habitName: string;
  onClose: () => void;
};

export default function VictoryModal({
  visible,
  winner,
  opponentUsername,
  habitName,
  onClose,
}: Props) {
  const handleShare = async () => {
    const message = winner === 'me'
      ? `🔥 I beat @${opponentUsername} in ProveIt – loser buys coffee! We competed on: ${habitName}`
      : `@${opponentUsername} beat me in ProveIt – I owe them coffee! 😭`;

    try {
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync('', {
          mimeType: 'text/plain',
          dialogTitle: message,
        });
      } else {
        Alert.alert('Share', message);
      }
    } catch (error) {
      debugError('Share error:', error);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.emoji}>
            {winner === 'me' ? '🏆' : '😭'}
          </Text>
          
          <Text style={styles.title}>
            {winner === 'me' ? 'YOU WON!' : 'YOU LOST!'}
          </Text>

          <Text style={styles.subtitle}>
            {winner === 'me'
              ? `@${opponentUsername} owes you!`
              : `You owe @${opponentUsername}!`}
          </Text>

          <TouchableOpacity
            onPress={handleShare}
            style={styles.shareButton}
          >
            <Text style={styles.shareButtonText}>Share Result</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    backgroundColor: '#2C2C2E',
    padding: 30,
    borderRadius: 25,
    width: '100%',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 60,
    marginBottom: 20,
  },
  title: {
    color: 'white',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  subtitle: {
    color: '#999',
    fontSize: 18,
    marginBottom: 30,
    textAlign: 'center',
  },
  shareButton: {
    backgroundColor: '#FF6B35',
    width: '100%',
    padding: 18,
    borderRadius: 12,
    marginBottom: 15,
  },
  shareButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  closeButton: {
    padding: 15,
  },
  closeButtonText: {
    color: '#999',
    fontSize: 16,
  },
});