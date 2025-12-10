import { StyleSheet, Dimensions } from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

export const CARD_WIDTH = SCREEN_WIDTH - 40;
const TAB_BAR_HEIGHT = 90;
const PAGINATION_HEIGHT = 40;
const HEADER_HEIGHT = 140;
export const CARD_HEIGHT = SCREEN_HEIGHT - HEADER_HEIGHT - TAB_BAR_HEIGHT - PAGINATION_HEIGHT - 10;

// Shared colors
export const COLORS = {
  orange: '#F97316',
  orangeLight: '#FB923C',
  purple: '#8B5CF6',
  purpleLight: '#A855F7',
  green: '#22C55E',
  red: '#EF4444',
  yellow: '#FFD700',
  background: '#0F0F0F',
  cardBackground: '#1E1E1E',
};

export const cardStyles = StyleSheet.create({
  // Container
  cardContainer: {
    width: CARD_WIDTH,
  },
  
  // Card base
  duelCardLarge: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(249, 115, 22, 0.3)',
    shadowColor: COLORS.orange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    height: CARD_HEIGHT,
    flexDirection: 'column',
  },
  
  // Header gradient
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
  
  // Battle area (duel cards)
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
    width: 145,
    height: 145,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(249, 115, 22, 0.4)',
  },
  
  photoBoxV5Empty: {
    width: 145,
    height: 145,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(249, 115, 22, 0.4)',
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
    borderColor: COLORS.cardBackground,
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
  
  // VS Divider
  vsDivider: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: [{ translateX: -22 }, { translateY: -22 }],
    width: 44,
    height: 44,
    backgroundColor: COLORS.orange,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.cardBackground,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  
  // Footer buttons
  duelCheckedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  
  checkInFooterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.orange,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
  },
  
  // Solo challenge styles
  soloStreakSection: {
    flex: 1,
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
    paddingHorizontal: 24,
    paddingVertical: 16,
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
    borderWidth: 2,
  },
  
  // Completed duel card
  completedCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  
  completedHeader: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
  },
  
  completedInfo: {
    flex: 1,
    marginLeft: 12,
  },
  
  winLossBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  
  completedFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(0,0,0,0.2)',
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
  
  // Solo challenge check-in box
  checkedInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 20,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.orange,
    paddingVertical: 14,
    marginHorizontal: 20,
    marginBottom: 8,
    marginTop: 16,
    borderRadius: 12,
    shadowColor: COLORS.orange,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  
  deadlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 6,
  },
});
