import { TimeRemaining } from './types';

/**
 * Calculate time remaining until a duel ends
 */
export function getTimeRemaining(endDate: string): TimeRemaining {
  const now = new Date().getTime();
  // end_date is the last day - duel ends at end of that day (midnight)
  const endDateObj = new Date(endDate);
  endDateObj.setHours(23, 59, 59, 999);
  const end = endDateObj.getTime();
  const diff = end - now;
  
  if (diff <= 0) return { text: 'Ended', urgent: true };
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours < 24) {
    if (hours > 0) {
      return { text: `${hours}h ${minutes}m left`, urgent: hours < 6 };
    }
    return { text: `${minutes}m left`, urgent: true };
  }
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  return { text: `${days}d left`, urgent: false };
}

/**
 * Get time until midnight deadline
 */
export function getTimeUntilDeadline(): string {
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
}

/**
 * Get color based on streak length
 */
export function getStreakColor(streak: number): string {
  if (streak >= 30) return '#22C55E'; // Green for 30+ days
  if (streak >= 14) return '#8B5CF6'; // Purple for 14+ days
  if (streak >= 7) return '#F97316';  // Orange for 7+ days
  if (streak >= 3) return '#FACC15';  // Yellow for 3+ days
  return '#666';                       // Gray for 0-2 days
}

/**
 * Get emoji based on streak length
 */
export function getStreakEmoji(streak: number): string {
  if (streak >= 30) return '🔥';
  if (streak >= 14) return '⚡';
  if (streak >= 7) return '🌱';
  if (streak >= 3) return '✨';
  return '';
}

/**
 * Get duel status info
 */
export function getDuelStatus(myCheckIns: number, opponentCheckIns: number) {
  const isWinning = myCheckIns > opponentCheckIns;
  const isTied = myCheckIns === opponentCheckIns;
  const diff = myCheckIns - opponentCheckIns;
  
  const myColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';
  const statusText = isTied ? 'TIED' : isWinning ? `AHEAD +${diff}` : `BEHIND ${diff}`;
  const statusColor = isWinning ? '#22C55E' : isTied ? '#F97316' : '#EF4444';
  
  return {
    isWinning,
    isTied,
    diff,
    myColor,
    statusText,
    statusColor,
  };
}

/**
 * Get status message based on check-in and winning status
 */
export function getMyStatusMessage(hasCheckedIn: boolean, isWinning: boolean, isTied: boolean): string {
  if (!hasCheckedIn) return 'Needs check-in';
  if (isWinning) return 'Crushing it! 🔥';
  if (isTied) return 'Keeping pace 💪';
  return 'Fighting back 👊';
}

/**
 * Get opponent status message
 */
export function getOpponentStatusMessage(hasCheckedIn: boolean): string {
  return hasCheckedIn ? 'Checked in today' : 'Waiting on check-in';
}

/**
 * Pluralize "day" based on count
 */
export function pluralizeDay(count: number): string {
  return count === 1 ? 'day' : 'days';
}