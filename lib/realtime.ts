import { supabase } from './supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

// Track active abort controllers for cleanup
const activeControllers = new Map<string, AbortController>();

/**
 * Create a managed subscription that can properly abort pending database calls
 */
function createManagedSubscription(
  channelName: string,
  setup: (controller: AbortController) => RealtimeChannel
): RealtimeChannel {
  // Abort any existing controller for this channel
  const existingController = activeControllers.get(channelName);
  if (existingController) {
    existingController.abort();
  }
  
  const controller = new AbortController();
  activeControllers.set(channelName, controller);
  
  return setup(controller);
}

/**
 * Subscribe to check-ins for duels the user is participating in
 * Calls callback when opponent checks in
 */
export function subscribeToOpponentCheckIns(
  userId: string,
  onOpponentCheckIn: (duelId: string) => void
): RealtimeChannel {
  return createManagedSubscription('opponent-check-ins', (controller) => {
    const channel = supabase
      .channel('opponent-check-ins')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'check_ins',
          filter: `user_id=neq.${userId}`,
        },
        async (payload) => {
          if (controller.signal.aborted) return;
          
          const checkIn = payload.new;
          
          if (checkIn.duel_id) {
            const { data: duel } = await supabase
              .from('duels')
              .select('creator_id, opponent_id')
              .eq('id', checkIn.duel_id)
              .single();

            if (controller.signal.aborted) return;
            
            if (duel && (duel.creator_id === userId || duel.opponent_id === userId)) {
              onOpponentCheckIn(checkIn.duel_id);
            }
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Subscribe to duel status changes (completed, forfeited, etc.)
 */
export function subscribeToDuelUpdates(
  userId: string,
  onDuelUpdate: (duelId: string, status: string) => void
): RealtimeChannel {
  return createManagedSubscription('duel-updates', () => {
    const channel = supabase
      .channel('duel-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'duels',
        },
        (payload) => {
          const duel = payload.new as { id: string; status: string; creator_id: string; opponent_id: string };
          
          if (duel.creator_id === userId || duel.opponent_id === userId) {
            onDuelUpdate(duel.id, duel.status);
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Subscribe to new duel invites
 */
export function subscribeToDuelInvites(
  userId: string,
  onNewInvite: (duelId: string) => void
): RealtimeChannel {
  return createManagedSubscription('duel-invites', () => {
    const channel = supabase
      .channel('duel-invites')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'duels',
          filter: `opponent_id=eq.${userId}`,
        },
        (payload) => {
          const duel = payload.new as { id: string; status: string };
          if (duel.status === 'pending') {
            onNewInvite(duel.id);
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Subscribe to friend requests
 */
export function subscribeToFriendRequests(
  userId: string,
  onNewRequest: () => void
): RealtimeChannel {
  return createManagedSubscription('friend-requests', () => {
    const channel = supabase
      .channel('friend-requests')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'friendships',
          filter: `friend_id=eq.${userId}`,
        },
        (payload) => {
          const friendship = payload.new as { status: string };
          if (friendship.status === 'pending') {
            onNewRequest();
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Subscribe to reactions on user's feed events
 */
export function subscribeToReactions(
  userId: string,
  onNewReaction: (eventId: string) => void
): RealtimeChannel {
  return createManagedSubscription('reactions', (controller) => {
    const channel = supabase
      .channel('reactions')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'reactions',
        },
        async (payload) => {
          if (controller.signal.aborted) return;
          
          const reaction = payload.new as { feed_event_id: string; user_id: string };
          
          const { data: event } = await supabase
            .from('feed_events')
            .select('actor_id')
            .eq('id', reaction.feed_event_id)
            .single();

          if (controller.signal.aborted) return;

          if (event && event.actor_id === userId && reaction.user_id !== userId) {
            onNewReaction(reaction.feed_event_id);
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Subscribe to comments on user's feed events
 */
export function subscribeToComments(
  userId: string,
  onNewComment: (eventId: string) => void
): RealtimeChannel {
  return createManagedSubscription('comments', (controller) => {
    const channel = supabase
      .channel('comments')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'comments',
        },
        async (payload) => {
          if (controller.signal.aborted) return;
          
          const comment = payload.new as { feed_event_id: string; user_id: string };
          
          const { data: event } = await supabase
            .from('feed_events')
            .select('actor_id')
            .eq('id', comment.feed_event_id)
            .single();

          if (controller.signal.aborted) return;

          if (event && event.actor_id === userId && comment.user_id !== userId) {
            onNewComment(comment.feed_event_id);
          }
        }
      )
      .subscribe();

    return channel;
  });
}

/**
 * Cleanup function to unsubscribe from all channels
 */
export function unsubscribeAll(channels: RealtimeChannel[]) {
  channels.forEach(channel => {
    // Abort any pending operations for this channel
    const channelName = channel.topic;
    const controller = activeControllers.get(channelName);
    if (controller) {
      controller.abort();
      activeControllers.delete(channelName);
    }
    
    supabase.removeChannel(channel);
  });
}