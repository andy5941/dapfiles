import React, { useState, useEffect, useCallback } from 'react';
import { View, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { debugLog, debugError } from '../lib/debug';
import Text from '../components/Text';
import DuelHistoryCard from '../components/DuelHistoryCard';
import BouncingDots from '../components/BouncingDots';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { haptics } from '../lib/haptics';

const COLORS = {
  orange: '#F97316',
  green: '#22C55E',
  red: '#EF4444',
  gray: '#6B7280',
};

type FilterType = 'all' | 'wins' | 'losses' | 'draws';

interface DuelHistoryItem {
  id: string;
  habit_name: string;
  creator_id: string;
  opponent_id: string;
  winner_id: string | null;
  duration_days: number;
  end_date: string;
  wager?: string | null;
  creator?: { id: string; username: string; avatar_url?: string };
  opponent?: { id: string; username: string; avatar_url?: string };
  myCheckIns: number;
  opponentCheckIns: number;
}

function DuelHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [userId, setUserId] = useState('');
  const [duels, setDuels] = useState<DuelHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [stats, setStats] = useState({ wins: 0, losses: 0, draws: 0 });

  const fetchDuelHistory = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Fetch all completed duels where user was involved
      const { data, error } = await supabase
        .from('duels')
        .select(`
          id,
          habit_name,
          creator_id,
          opponent_id,
          winner_id,
          duration_days,
          end_date,
          wager,
          creator:profiles!duels_creator_id_fkey(id, username, avatar_url),
          opponent:profiles!duels_opponent_id_fkey(id, username, avatar_url)
        `)
        .eq('status', 'completed')
        .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
        .order('end_date', { ascending: false });

      if (error) throw error;

      // Calculate check-in counts for each duel
      const duelsWithCounts = await Promise.all(
        (data || []).map(async (duel) => {
          const isCreator = duel.creator_id === user.id;
          
          const { count: myCount } = await supabase
            .from('check_ins')
            .select('*', { count: 'exact', head: true })
            .eq('duel_id', duel.id)
            .eq('user_id', user.id);

          const opponentId = isCreator ? duel.opponent_id : duel.creator_id;
          const { count: opponentCount } = await supabase
            .from('check_ins')
            .select('*', { count: 'exact', head: true })
            .eq('duel_id', duel.id)
            .eq('user_id', opponentId);

          return {
            ...duel,
            myCheckIns: myCount || 0,
            opponentCheckIns: opponentCount || 0,
          };
        })
      );

      setDuels(duelsWithCounts);

      // Calculate stats
      let wins = 0, losses = 0, draws = 0;
      duelsWithCounts.forEach(d => {
        if (d.winner_id === user.id) wins++;
        else if (d.winner_id === null) draws++;
        else losses++;
      });
      setStats({ wins, losses, draws });

    } catch (error) {
      debugError('Error fetching duel history:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDuelHistory();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDuelHistory();
    setRefreshing(false);
  };

  const filteredDuels = duels.filter(duel => {
    if (filter === 'all') return true;
    if (filter === 'wins') return duel.winner_id === userId;
    if (filter === 'losses') return duel.winner_id !== null && duel.winner_id !== userId;
    if (filter === 'draws') return duel.winner_id === null;
    return true;
  });

  const FilterButton = ({ type, label, count, color }: { type: FilterType; label: string; count: number; color: string }) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        filter === type && { backgroundColor: `${color}20`, borderColor: color }
      ]}
      onPress={() => { haptics.light(); setFilter(type); }}
      activeOpacity={0.7}
    >
      <Text 
        variant="caption" 
        weight={filter === type ? 'bold' : 'medium'}
        style={{ color: filter === type ? color : '#999' }}
      >
        {label}
      </Text>
      <View style={[styles.countBadge, { backgroundColor: filter === type ? color : '#333' }]}>
        <Text variant="caption" weight="bold" style={{ color: 'white', fontSize: 11 }}>
          {count}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity 
          onPress={() => { haptics.light(); router.back(); }} 
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color="white" />
        </TouchableOpacity>
        <Text variant="title" weight="bold">Duel History</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Stats Summary */}
      <View style={styles.statsSummary}>
        <View style={[styles.statItem, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
          <Ionicons name="trophy" size={20} color={COLORS.green} />
          <Text variant="heading" weight="bold" style={{ color: COLORS.green }}>{stats.wins}</Text>
          <Text variant="caption" color="secondary">Wins</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
          <Ionicons name="close-circle" size={20} color={COLORS.red} />
          <Text variant="heading" weight="bold" style={{ color: COLORS.red }}>{stats.losses}</Text>
          <Text variant="caption" color="secondary">Losses</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: 'rgba(107, 114, 128, 0.15)' }]}>
          <Ionicons name="remove" size={20} color={COLORS.gray} />
          <Text variant="heading" weight="bold" style={{ color: COLORS.gray }}>{stats.draws}</Text>
          <Text variant="caption" color="secondary">Draws</Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <FilterButton type="all" label="All" count={duels.length} color={COLORS.orange} />
        <FilterButton type="wins" label="Wins" count={stats.wins} color={COLORS.green} />
        <FilterButton type="losses" label="Losses" count={stats.losses} color={COLORS.red} />
        <FilterButton type="draws" label="Draws" count={stats.draws} color={COLORS.gray} />
      </View>

      {loading ? (
        <BouncingDots />
      ) : filteredDuels.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Ionicons name="trophy-outline" size={48} color="#666" />
          </View>
          <Text variant="body" color="secondary" center style={{ marginTop: 16 }}>
            {filter === 'all' 
              ? "No completed duels yet.\nStart a duel to build your history!"
              : `No ${filter} to show`
            }
          </Text>
          {filter === 'all' && (
            <TouchableOpacity 
              style={styles.startButton}
              onPress={() => { haptics.medium(); router.push('/create-duel'); }}
            >
              <Ionicons name="add" size={20} color="white" />
              <Text variant="body" weight="semibold" style={{ color: 'white', marginLeft: 6 }}>
                Start a Duel
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredDuels}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <DuelHistoryCard item={item} userId={userId} />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.orange}
              colors={[COLORS.orange]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsSummary: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 4,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  filterButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 6,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.orange,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 24,
  },
});

export default function DuelHistoryScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <DuelHistoryScreen />
    </ScreenErrorBoundary>
  );
}