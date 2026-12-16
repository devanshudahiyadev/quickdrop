// Keeps cached queries fresh: any change to a table (optionally filtered) invalidates the given
// query keys, so the data is refetched rather than merged by hand.
import { useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';

interface UseRealtimeOptions {
  table: string;
  // e.g. "order_id=eq.123"; omitted means every row RLS lets this user read
  filter?: string;
  invalidate: QueryKey[];
  enabled?: boolean;
}

let channelCounter = 0;

export function useRealtime({ table, filter, invalidate, enabled = true }: UseRealtimeOptions) {
  const queryClient = useQueryClient();
  // The keys are read through a ref so a new array each render does not resubscribe
  const keys = useRef(invalidate);
  keys.current = invalidate;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const refetch = () => {
      keys.current.forEach(queryKey => {
        queryClient.invalidateQueries({ queryKey });
      });
    };

    channelCounter += 1;
    let subscribedBefore = false;
    const channel = supabase
      .channel(`realtime-${table}-${channelCounter}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
        refetch,
      )
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          // Events missed while disconnected: refetch once the channel is back
          if (subscribedBefore) {
            refetch();
          }
          subscribedBefore = true;
        }
      });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refetch();
      }
    });

    return () => {
      appState.remove();
      supabase.removeChannel(channel);
    };
  }, [queryClient, table, filter, enabled]);
}
