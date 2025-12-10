import { StyleSheet, Dimensions } from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
export const CARD_WIDTH = SCREEN_WIDTH - 40;
const TAB_BAR_HEIGHT = 90;
const PAGINATION_HEIGHT = 40;
const HEADER_HEIGHT = 140;
export const CARD_HEIGHT = SCREEN_HEIGHT - HEADER_HEIGHT - TAB_BAR_HEIGHT - PAGINATION_HEIGHT - 10;

export const homeCardStyles = StyleSheet.create({
  // Card container
  cardContainer: {
    width: CARD_WIDTH,
  },
  
  // Large card base (for duels)
  duelCardLarge: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(249, 115, 22, 0.3)',
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    height: CARD_HEIGHT,
    flexDirection: 'column',
  },
  
  // Large card base (for solo challenges)
  soloCardLarge: {
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(168, 85, 247, 0.4)',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    height: CARD_HEIGHT,
    flexDirection: 'column',
  },
  
  // Card header
  cardHeaderGradient: {
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(249, 115, 22, 0.4)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Battle area (Duel cards)
  battleArea: {
    position: 'relative',
  },
  playerRowV5: {
    flexDirection: 'row',
    padding: 24,
    gap: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.03)',
  },
  playerRowV5Opponent: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  photoContainerV5: {
    position: 'relative',
    flexShrink: 0,
  },
  photoBoxV5: {
    width: 152,
    height: 152,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 1)',
  },
  photoBoxV5Empty: {
    width: 152,
    height: 152,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  photoImageV5: {
    width: '100%',
    height: '100%',
  },
  scoreBadge: {
    position: 'absolute',
    bottom: -8,
    right: -8,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#1E1E1E',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  scoreBadgeOpponent: {
    backgroundColor: '#666',
    top: -8,
    bottom: 'auto',
    left: -8,
    right: 'auto',
  },
  playerInfoV5: {
    flex: 1,
  },
  vsDivider: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: [{ translateX: -22 }, { translateY: -22 }],
    width: 44,
    height: 44,
    backgroundColor: '#F97316',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#1E1E1E',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },

  // Progress bars
  segmentedBar: {
    flexDirection: 'row',
    gap: 3,
    height: 14,
  },
  segment: {
    flex: 1,
    borderRadius: 4,
  },
  percentageBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  percentageBarBg: {
    flex: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 5,
    overflow: 'hidden',
  },
  percentageBarFill: {
    height: '100%',
    borderRadius: 5,
  },

  // Solo challenge card
  soloStreakSection: {
    padding: 24,
    flexDirection: 'row',
    gap: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.03)',
  },
  streakDisplayArea: {
    flex: 1,
  },
  milestoneSection: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(139, 92, 246, 0.15)',
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  milestoneBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  milestonePoint: {
    alignItems: 'center',
  },
  milestoneDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Photo boxes
  photoBox: {
    width: 140,
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    flexShrink: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(249, 115, 22, 0.25)',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: 140,
    height: 140,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    flexShrink: 0,
  },
  // Taller photo styles for solo challenges
  soloPhotoBox: {
    width: 160,
    height: 230,
    borderRadius: 16,
    overflow: 'hidden',
    flexShrink: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 1)',
  },
  soloPhotoPlaceholder: {
    width: 160,
    height: 230,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    flexShrink: 0,
  },
  photoOverlayBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    padding: 4,
  },

  // Buttons
  checkedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 16,
    marginTop: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 16,
    marginTop: 0,
    borderRadius: 12,
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  duelCheckedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginVertical: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  checkInFooterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    marginHorizontal: 20,
    marginVertical: 0,
    paddingVertical: 14,
    borderRadius: 12,
  },
  deadlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 6,
  },

  // Invite card
  inviteCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  inviteActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#262626',
    borderRadius: 10,
  },
  acceptButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F97316',
    borderRadius: 10,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 24,
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
});

// Helper functions
export const getStreakColor = (streak: number): string => {
  if (streak >= 30) return '#FFD700';
  if (streak >= 14) return '#22C55E';
  if (streak >= 7) return '#3B82F6';
  if (streak >= 3) return '#A855F7';
  return '#F97316';
};

// Purple-based streak colors for solo challenges
export const getSoloStreakColor = (streak: number): string => {
  if (streak >= 30) return '#22C55E'; // Green for 30+
  if (streak >= 14) return '#8B5CF6'; // Purple for 14+
  if (streak >= 7) return '#A855F7';  // Light purple for 7+
  return '#8B5CF6';                   // Purple default
};

export const getStreakEmoji = (streak: number): string => {
  if (streak >= 100) return '🏆';
  if (streak >= 60) return '💎';
  if (streak >= 30) return '🔥';
  if (streak >= 14) return '⭐';
  if (streak >= 7) return '✨';
  if (streak >= 3) return '💪';
  return '';
};

export const getTimeUntilDeadline = (): string => {
  const now = new Date();
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);
  
  const diff = endOfDay.getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

export const getTimeRemaining = (endDate: string) => {
  const now = new Date().getTime();
  // end_date is the last day - duel ends at end of that day (midnight)
  const endDateObj = new Date(endDate);
  endDateObj.setHours(23, 59, 59, 999);
  const end = endDateObj.getTime();
  const diff = end - now;
  
  if (diff <= 0) return { text: 'Ended', urgent: true };
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours < 1) {
    return { text: `${minutes}m left`, urgent: true };
  } else if (hours < 24) {
    return { text: `${hours}h ${minutes}m left`, urgent: true };
  } else {
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    return { text: `${days}d left`, urgent: false };
  }
};