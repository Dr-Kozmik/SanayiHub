import React, { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { z } from 'zod';
import { useSession } from './session';
import { B, S } from './ui';
export function Load<T>({
  path,
  schema,
  children,
}: {
  path: string;
  schema: z.ZodType<T>;
  children: (data: T) => React.ReactNode;
}) {
  const { api } = useSession();
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({
    path,
  });
  const [revision, retry] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      void revision;
      const c = new AbortController();
      set({ path });
      api(path, schema, undefined, c.signal).then(
        (data) => {
          if (!c.signal.aborted) set({ path, data });
        },
        (e) => {
          if (!c.signal.aborted) set({ path, error: e.message });
        },
      );
      return () => c.abort();
    }, [api, path, schema, revision]),
  );
  if (path !== state.path) return <ActivityIndicator />;
  if (state.error)
    return (
      <>
        <Text style={S.sub}>{state.error}</Text>
        <B label="Tekrar dene" on={() => retry(revision + 1)} />
      </>
    );
  if (state.data === undefined) return <ActivityIndicator />;
  if (Array.isArray(state.data) && !state.data.length)
    return <Text style={S.sub}>Henüz kayıt yok.</Text>;
  return <>{children(state.data)}</>;
}
