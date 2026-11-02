import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { WatchStatus } from '../data/types';
import type { RootNav } from '../navigation/types';
import { listByStatus } from '../store/collectionLogic';
import { useAllMovies, useCollection } from '../store/useCollection';
import { EmptyState, MovieCard, Segmented } from '../ui/components';
import { useTheme } from '../ui/theme';

const TABS = [
  { value: 'towatch', label: 'To-Watch' },
  { value: 'watched', label: 'Watched' },
] as const;

export function LibraryScreen() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  const [tab, setTab] = useState<WatchStatus>('towatch');
  const movies = useAllMovies();
  const entries = useCollection(s => s.entries);
  const customMovies = useCollection(s => s.customMovies);
  const { setStatus, remove } = useCollection.getState();

  const rows = useMemo(
    () => listByStatus(movies, { entries, customMovies }, tab),
    [movies, entries, customMovies, tab],
  );

  const confirmRemove = (movieId: string, title: string) =>
    Alert.alert('Remove from list?', title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(movieId) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Segmented options={TABS} value={tab} onChange={setTab} />
      <FlatList
        data={rows}
        keyExtractor={r => r.movie.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item }) => (
          <MovieCard
            movie={item.movie}
            entry={item.entry}
            onPress={() => nav.navigate('MovieDetail', { movieId: item.movie.id })}
            onLongPress={() => confirmRemove(item.movie.id, item.movie.title)}
            action={
              tab === 'towatch'
                ? { label: 'Watched ✓', onPress: () => setStatus(item.movie.id, 'watched') }
                : { label: 'Rewatch', onPress: () => setStatus(item.movie.id, 'towatch') }
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            title={tab === 'towatch' ? 'Nothing queued yet' : 'No watched movies yet'}
            body="Find films in Search, or tap + to add one that isn't in the database."
          />
        }
        ListFooterComponent={
          rows.length > 0 ? (
            <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8 }}>Long-press a movie to remove it.</Text>
          ) : undefined
        }
      />
    </View>
  );
}

export function AddButton() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  return (
    <Pressable
      onPress={() => nav.navigate('AddMovie')}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Add a movie"
      style={{ paddingHorizontal: 16 }}>
      <Text style={{ color: t.accent, fontSize: 28, lineHeight: 30 }}>+</Text>
    </Pressable>
  );
}
