// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native (MIT); react (MIT); react-native (MIT).
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { WatchStatus } from '../data/types';
import type { RootNav } from '../navigation/types';
import { LIST_SORTS, filterByKind, listByStatus, sortListed, type KindFilter, type ListSort } from '../store/collectionLogic';
import { useAllMovies, useCollection, useCollectionState } from '../store/useCollection';
import { Chip, EmptyState, MovieCard, OptionSheet, Segmented, SortButton } from '../ui/components';
import { spacing, useAppearance, useTheme } from '../ui/theme';

const TABS = [
  { value: 'towatch', label: 'To-Watch' },
  { value: 'watched', label: 'Watched' },
] as const;

const KIND_FILTERS: ReadonlyArray<{ value: KindFilter; label: string; one: string; many: string }> = [
  { value: 'all', label: 'All', one: 'title', many: 'titles' },
  { value: 'film', label: 'Films', one: 'film', many: 'films' },
  { value: 'series', label: 'TV series', one: 'series', many: 'series' },
];

function emptyTitle(tab: WatchStatus, kind: KindFilter): string {
  const what = kind === 'series' ? 'series' : kind === 'film' ? 'films' : 'movies or series';
  return tab === 'towatch' ? `No ${what} queued yet` : `No watched ${what} yet`;
}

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
  const savedKind = useAppearance(s => s.listKind);
  const setListKind = useAppearance(s => s.setListKind);
  const kind = KIND_FILTERS.find(k => k.value === savedKind) ?? KIND_FILTERS[0]!;

  // Ratings only exist for watched titles, so that sort is offered on the Watched tab only.
  const sorts = LIST_SORTS.filter(o => o.id !== 'rating' || tab === 'watched');
  const sort: ListSort = sorts.find(o => o.id === savedSort)?.id ?? 'list';
  const sortLabel = LIST_SORTS.find(o => o.id === sort)!.label;

  const rows = useMemo(
    () => sortListed(filterByKind(listByStatus(movies, collection, tab), kind.value), sort),
    [movies, collection, tab, kind.value, sort],
  );

  const confirmRemove = (movieId: string, title: string) =>
    Alert.alert('Remove from list?', title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(movieId) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Segmented options={TABS} value={tab} onChange={setTab} />
      <View style={styles.kinds}>
        {KIND_FILTERS.map(k => (
          <Chip key={k.value} label={k.label} selected={k.value === kind.value} onPress={() => setListKind(k.value)} />
        ))}
      </View>
      {rows.length > 1 ? (
        <SortButton label={sortLabel} count={`${rows.length} ${kind.many}`} onPress={() => setSortOpen(true)} />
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
            title={emptyTitle(tab, kind.value)}
            body={
              kind.value === 'series'
                ? 'Switch Search to TV series to find shows to follow.'
                : "Find films and series in Search, or tap + to add a film that isn't in the database."
            }
          />
        }
        ListFooterComponent={
          rows.length > 0 ? (
            <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8 }}>Long-press a title to remove it.</Text>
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

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginTop: -spacing.xs, marginBottom: spacing.md },
});
