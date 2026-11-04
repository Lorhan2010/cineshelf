// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native (MIT); react (MIT); react-native (MIT).
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { WatchStatus } from '../data/types';
import type { RootNav } from '../navigation/types';
import { LIST_SORTS, listByStatus, sortListed, type ListSort } from '../store/collectionLogic';
import { useAllMovies, useCollection, useCollectionState } from '../store/useCollection';
import { EmptyState, MovieCard, OptionSheet, Segmented, SortButton } from '../ui/components';
import { useAppearance, useTheme } from '../ui/theme';

const TABS = [
  { value: 'towatch', label: 'To-Watch' },
  { value: 'watched', label: 'Watched' },
] as const;

export function LibraryScreen() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  const [tab, setTab] = useState<WatchStatus>('towatch');
  const movies = useAllMovies();
  const collection = useCollectionState();
  const { setStatus, remove } = useCollection.getState();
  const [sortOpen, setSortOpen] = useState(false);
  const savedSort = useAppearance(s => s.listSort);
  const setListSort = useAppearance(s => s.setListSort);

  // Ratings only exist for watched films, so that sort is offered on the Watched tab only.
  const sorts = LIST_SORTS.filter(o => o.id !== 'rating' || tab === 'watched');
  const sort: ListSort = sorts.find(o => o.id === savedSort)?.id ?? 'list';
  const sortLabel = LIST_SORTS.find(o => o.id === sort)!.label;

  const rows = useMemo(() => sortListed(listByStatus(movies, collection, tab), sort), [movies, collection, tab, sort]);

  const confirmRemove = (movieId: string, title: string) =>
    Alert.alert('Remove from list?', title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(movieId) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Segmented options={TABS} value={tab} onChange={setTab} />
      {rows.length > 1 ? (
        <SortButton label={sortLabel} count={`${rows.length} films`} onPress={() => setSortOpen(true)} />
      ) : null}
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
      <OptionSheet
        visible={sortOpen}
        title="Sort your list"
        options={sorts.map(o => ({ label: o.label, selected: o.id === sort, onPress: () => setListSort(o.id) }))}
        onClose={() => setSortOpen(false)}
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
