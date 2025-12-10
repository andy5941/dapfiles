import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, Duel } from '../lib/supabase';
import { DuelWithCounts } from '../components/ActiveDuelCard';
import { debugLog } from './debug';
import { haptics } from './haptics';
import { STORAGE_KEYS, TIMING } from './constants';
import { notifyNudge } from './notificationService';

const DISMISSED_DUELS_KEY = STORAGE_KEYS.DISMISSED_DUELS;
const NUDGE_COOLDOWN_KEY = STORAGE_KEYS.NUDGE_COOLDOWNS;
const NUDGE_COOLDOWN_MS = TIMING.NUDGE_COOLDOWN_MS;

export function useDuelsData() {
  const [userId, setUserId] = useState('');
  const [activeDuels, setActiveDuels] = useState<DuelWithCounts[]>([]);
  const [completedDuels, setCompletedDuels] = useState<DuelWithCounts[]>([]);
  const [pendingInvites, setPendingInvites] = useState<Duel[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [nudgeCooldowns, setNudgeCooldowns] = useState<Record<string, number>>({});

  // Load dismissed IDs from storage
  const loadDismissedIds = async () => {
    try {
      const stored = await AsyncStorage.getItem(DISMISSED_DUELS_KEY);
      if (stored) {
        setDismissedIds(JSON.parse(stored));
      }
    } catch (error) {
      debugLog('Error loading dismissed IDs:', error);
    }
  };

  // Load nudge cooldowns from storage
  const loadNudgeCooldowns = async () => {
    try {
      const stored = await AsyncStorage.getItem(NUDGE_COOLDOWN_KEY);
      if (stored) {
        const cooldowns = JSON.parse(stored);
        const now = Date.now();
        const validCooldowns: Record<string, number> = {};
        
        Object.entries(cooldowns).forEach(([duelId, timestamp]) => {
          if (typeof timestamp === 'number' && now - timestamp < NUDGE_COOLDOWN_MS) {
            validCooldowns[duelId] = timestamp;
          }
        });
        
        setNudgeCooldowns(validCooldowns);
        await AsyncStorage.setItem(NUDGE_COOLDOWN_KEY, JSON.stringify(validCooldowns));
      }
    } catch (error) {
      debugLog('Error loading nudge cooldowns:', error);
    }
  };

  // Main fetch function
  const fetchDuels = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);

      // Fetch active duels
      const { data: activeData, error: activeError } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('status', 'active')
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .order('start_date', { ascending: false });

      if (activeError) throw activeError;

      // Fetch duel stats for each active duel
      const duelsWithStats = await Promise.all(
        (activeData || []).map(async (duel) => {
          const { data: stats } = await supabase.rpc('get_duel_stats', { p_duel_id: duel.id });
          
          const isCreator = duel.creator_id === user.id;
          const stat = stats?.[0];
          
          return {
            ...duel,
            myCheckIns: isCreator ? (stat?.creator_check_ins || 0) : (stat?.opponent_check_ins || 0),
            opponentCheckIns: isCreator ? (stat?.opponent_check_ins || 0) : (stat?.creator_check_ins || 0),
            hasCheckedInToday: isCreator ? stat?.creator_checked_today : stat?.opponent_checked_today,
            myRecentCheckIn: isCreator ? stat?.creator_recent_checkin : stat?.opponent_recent_checkin,
            opponentRecentCheckIn: isCreator ? stat?.opponent_recent_checkin : stat?.creator_recent_checkin,
          };
        })
      );

      setActiveDuels(duelsWithStats);

      // Fetch pending invites
      const { data: pendingData, error: pendingError } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url)
        `)
        .eq('opponent_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (pendingError) throw pendingError;
      setPendingInvites(pendingData || []);

      // Fetch completed duels (not dismissed)
      const { data: completedData, error: completedError } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('status', 'completed')
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .order('end_date', { ascending: false })
        .limit(10);

      if (completedError) throw completedError;

      const filteredCompleted = (completedData || [])
        .filter(d => !dismissedIds.includes(d.id))
        .map(duel => {
          const isCreator = duel.creator_id === user.id;
          return {
            ...duel,
            myCheckIns: 0,
            opponentCheckIns: 0,
            isNew: true,
          };
        });

      setCompletedDuels(filteredCompleted);

    } catch (error) {
      debugLog('Error fetching duels:', error);
    } finally {
      setLoading(false);
    }
  }, [dismissedIds]);

  // Accept duel invite
  const acceptInvite = async (duelId: string) => {
    try {
      haptics.success();
      
      // First, fetch the duel to get scheduled_start_date and duration_days
      const invite = pendingInvites.find(i => i.id === duelId);
      
      // Determine the start date (use local time)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      let startDate: Date;
      if (invite?.scheduled_start_date) {
        // Parse the scheduled date as local time (add time component to avoid UTC interpretation)
        const [year, month, day] = invite.scheduled_start_date.split('-').map(Number);
        const scheduledDate = new Date(year, month - 1, day);
        scheduledDate.setHours(0, 0, 0, 0);
        // Use scheduled date if it's today or in the future, otherwise use today
        startDate = scheduledDate >= today ? scheduledDate : today;
      } else {
        startDate = today;
      }
      
      // Calculate end date using the duel's duration_days
      const durationDays = invite?.duration_days || 7;
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + durationDays);
      
      // Format dates as local YYYY-MM-DD (not UTC)
      const formatLocalDate = (d: Date) => 
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      
      const { error } = await supabase
        .from('duels')
        .update({ 
          status: 'active',
          start_date: formatLocalDate(startDate),
          end_date: formatLocalDate(endDate),
        })
        .eq('id', duelId);

      if (error) throw error;

      await fetchDuels();
    } catch (error) {
      debugLog('Error accepting invite:', error);
      haptics.error();
    }
  };

  // Decline duel invite
  const declineInvite = async (duelId: string) => {
    try {
      haptics.medium();
      
      const { error } = await supabase
        .from('duels')
        .update({ status: 'declined' })
        .eq('id', duelId);

      if (error) throw error;
      await fetchDuels();
    } catch (error) {
      debugLog('Error declining invite:', error);
    }
  };

  // Dismiss completed duel
  const dismissDuel = async (duelId: string) => {
    try {
      const newDismissed = [...dismissedIds, duelId];
      setDismissedIds(newDismissed);
      await AsyncStorage.setItem(DISMISSED_DUELS_KEY, JSON.stringify(newDismissed));
      setCompletedDuels(prev => prev.filter(d => d.id !== duelId));
    } catch (error) {
      debugLog('Error dismissing duel:', error);
    }
  };

  // Clear all completed duels
  const clearAllCompleted = async () => {
    try {
      const allIds = [...dismissedIds, ...completedDuels.map(d => d.id)];
      setDismissedIds(allIds);
      await AsyncStorage.setItem(DISMISSED_DUELS_KEY, JSON.stringify(allIds));
      setCompletedDuels([]);
    } catch (error) {
      debugLog('Error clearing completed duels:', error);
    }
  };

  // Check if can nudge
  const canNudge = (duelId: string): boolean => {
    const lastNudge = nudgeCooldowns[duelId];
    if (!lastNudge) return true;
    return Date.now() - lastNudge >= NUDGE_COOLDOWN_MS;
  };

  // Send nudge
  const sendNudge = async (duel: DuelWithCounts): Promise<boolean> => {
    if (!canNudge(duel.id)) return false;

    try {
      const isCreator = duel.creator_id === userId;
      const opponentId = isCreator ? duel.opponent_id : duel.creator_id;

      // Use consolidated notification service
      await notifyNudge(opponentId, userId, duel.id);

      // Update cooldowns
      const newCooldowns = { ...nudgeCooldowns, [duel.id]: Date.now() };
      setNudgeCooldowns(newCooldowns);
      await AsyncStorage.setItem(NUDGE_COOLDOWN_KEY, JSON.stringify(newCooldowns));

      haptics.success();
      return true;
    } catch (error) {
      debugLog('Error sending nudge:', error);
      haptics.error();
      return false;
    }
  };

  // Initialize
  useEffect(() => {
    loadDismissedIds();
    loadNudgeCooldowns();
  }, []);

  return {
    userId,
    activeDuels,
    completedDuels,
    pendingInvites,
    loading,
    fetchDuels,
    acceptInvite,
    declineInvite,
    dismissDuel,
    clearAllCompleted,
    canNudge,
    sendNudge,
  };
}