// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native (MIT); react (MIT); react-native (MIT).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { isApiError } from '../auth/authApi';
import { fetchFilms } from '../catalog/catalogApi';
import {
  DEFAULT_CATALOG_SORT,
  TMDB_ATTRIBUTION,
  WIKIDATA_ATTRIBUTION,
  formatCount,
  isCatalogKind,
  sortsFor,
  type CatalogKind,
  type CatalogSort,
} from '../catalog/catalogLogic';
import { GENRES, type Genre, type Movie } from '../data/types';
import type { RootNav } from '../navigation/types';
import { findLocalMatch, searchMovies } from '../store/collectionLogic';
import { useAllMovies, useCollection } from '../store/useCollection';
import { Button, Chip, EmptyState, MovieCard, OptionSheet, Segmented, SortButton } from '../ui/components';
import { spacing, useAppearance, useTheme } from '../ui/theme';

type LoadState = 'loading' | 'ready' | 'more' | 'offline';

const KINDS = [
  { value: 'film', label: 'Films' },
  { value: 'series', label: 'TV series' },
] as const;

/** Words that change with the kind being browsed. */
const WORDS = {
  film: { one: 'film', many: 'films', search: 'Search title or director', label: 'Search films', none: 'No films in this genre yet.' },
  series: { one: 'series', many: 'series', search: 'Search title or creator', label: 'Search TV series', none: 'No series in this genre yet.' },
} as const;

/** Waits until typing pauses, so each keystroke doesn't send a request. */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function SearchScreen() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  const localMovies = useAllMovies();
  const entries = useCollection(s => s.entries);
  const { setStatus, addFilm } = useCollection.getState();

  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<Genre | undefined>();
  const savedKind = useAppearance(s => s.catalogKind);
  const kind: CatalogKind = isCatalogKind(savedKind) ? savedKind : 'film';
  const words = WORDS[kind];
  // Films and series remember their own sort ("Most seasons" means nothing for a film).
  const savedSort = useAppearance(s => (kind === 'series' ? s.seriesSort : s.catalogSort));
  const { setCatalogKind, setCatalogSort, setSeriesSort } = useAppearance.getState();
  const sorts = sortsFor(kind);
  const sort: CatalogSort = sorts.find(s => s.id === savedSort)?.id ?? DEFAULT_CATALOG_SORT;
  const [sortOpen, setSortOpen] = useState(false);

  const [films, setFilms] = useState<Movie[]>([]);
  const [total, setTotal] = useState(0);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const requestId = useRef(0); // ignore replies to searches that are no longer current

  const q = useDebounced(query, 300);

  const load = useCallback(
    async (offset: number) => {
      const id = ++requestId.current;
      setState(offset === 0 ? 'loading' : 'more');
      try {
        const page = await fetchFilms({ kind, q, genre, sort, offset });
        if (id !== requestId.current) return;
        setFilms(prev => (offset === 0 ? page.films : [...prev, ...page.films.filter(f => !prev.some(p => p.id === f.id))]));
        setTotal(page.total);
        setNextOffset(page.nextOffset);
        setState('ready');
      } catch (e) {
        if (id !== requestId.current) return;
        // 401 already signs out (catalogApi); anything else = server unreachable: search the phone instead.
        if (!(isApiError(e) && e.status === 401)) setState('offline');
      }
    },
    [kind, q, genre, sort],
  );

  useEffect(() => {
    void load(0);
  }, [load]);

  const switchKind = (next: CatalogKind) => {
    if (next === kind) return;
    // Clear the list at once, so films never show under "TV series" while the first page loads.
    setFilms([]);
    setTotal(0);
    setNextOffset(null);
    setCatalogKind(next);
  };

  const refresh = async () => {
    setRefreshing(true);
    await load(0);
    setRefreshing(false);
  };

  // Offline: the built-in films, your own, and saved copies of catalog titles in your lists.
  const offlineResults = useMemo(
    () => (state === 'offline' ? searchMovies(localMovies.filter(m => (m.kind ?? 'film') === kind), query, genre) : []),
    [state, localMovies, kind, query, genre],
  );
  const data = state === 'offline' ? offlineResults : films;

  const sortLabel = sorts.find(s => s.id === sort)!.label;
  const countLabel =
    state === 'offline'
      ? `${offlineResults.length} on this phone`
      : state === 'loading' && films.length === 0
        ? 'Searching…'
        : `${formatCount(total)} ${total === 1 ? words.one : words.many}`;

  const renderItem = ({ item }: { item: Movie }) => {
    const local = findLocalMatch(localMovies, item);
    const id = local?.id ?? item.id;
    const entry = entries[id];
    const status = entry?.status;
    const open = () => nav.navigate('MovieDetail', { movieId: id });
    return (
      <MovieCard
        movie={local?.posterUrl || !item.posterUrl ? (local ?? item) : { ...(local ?? item), posterUrl: item.posterUrl }}
        entry={entry}
        onPress={open}
        action={
          status === 'watched'
            ? undefined
            : status === 'towatch'
              ? { label: 'Queued', onPress: open }
              : { label: '+ To-Watch', onPress: () => (item.source === 'catalog' ? addFilm(item, 'towatch') : setStatus(item.id, 'towatch')) }
        }
      />
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Segmented options={KINDS} value={kind} onChange={switchKind} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={words.search}
        placeholderTextColor={t.muted}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        accessibilityLabel={words.label}
        style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0 }}>
        <Chip label="All" selected={!genre} onPress={() => setGenre(undefined)} />
        {GENRES.map(g => (
          <Chip key={g} label={g} selected={genre === g} onPress={() => setGenre(genre === g ? undefined : g)} />
        ))}
      </ScrollView>
      <SortButton label={sortLabel} count={countLabel} onPress={() => setSortOpen(true)} />
      {state === 'offline' ? (
        <View style={[styles.banner, { backgroundColor: t.accentSoft }]} accessibilityRole="alert">
          <Text style={{ color: t.text, flex: 1, fontSize: 13 }}>Can’t reach the catalog server — showing {words.many} saved on this phone.</Text>
          <Button label="Retry" variant="secondary" onPress={() => void load(0)} style={styles.retry} />
        </View>
      ) : null}

      <FlatList
        data={data}
        keyExtractor={m => m.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        initialNumToRender={10}
        windowSize={9}
        removeClippedSubviews
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (state === 'ready' && nextOffset !== null) void load(nextOffset);
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={t.accent} colors={[t.accent]} />}
        ListEmptyComponent={
          state === 'loading' ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: spacing.xl }} accessibilityLabel={`Loading ${words.many}`} />
          ) : (
            <EmptyState
              title="No matches"
              body={query.trim() ? (kind === 'film' ? 'Try another spelling, or add it yourself below.' : 'Try another spelling.') : words.none}
            />
          )
        }
        ListFooterComponent={
          <View style={{ gap: spacing.md, paddingTop: spacing.sm }}>
            {state === 'more' ? <ActivityIndicator color={t.accent} accessibilityLabel={`Loading more ${words.many}`} /> : null}
            {/* Adding your own title is for films only (the form has no seasons or episodes). */}
            {kind === 'film' && query.trim() !== '' && (nextOffset === null || state === 'offline') ? (
              <Button
                label={`Add “${query.trim()}” yourself`}
                variant="secondary"
                onPress={() => nav.navigate('AddMovie', { title: query.trim() })}
                style={{ marginHorizontal: spacing.lg }}
              />
            ) : null}
            {state !== 'offline' && nextOffset === null && data.length > 0 ? (
              <Text style={[styles.credits, { color: t.muted }]}>
                {WIKIDATA_ATTRIBUTION} {TMDB_ATTRIBUTION}
              </Text>
            ) : null}
          </View>
        }
      />

      <OptionSheet
        visible={sortOpen}
        title={`Sort ${words.many}`}
        options={sorts.map(o => ({
          label: o.label,
          selected: o.id === sort,
          onPress: () => (kind === 'series' ? setSeriesSort(o.id) : setCatalogSort(o.id)),
        }))}
        onClose={() => setSortOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm, // the Films | TV series switch above already leaves a gap
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 16,
  },
  chips: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginBottom: spacing.sm, padding: spacing.md, borderRadius: 12 },
  retry: { paddingVertical: 6, paddingHorizontal: spacing.md },
  credits: { fontSize: 11, textAlign: 'center', paddingHorizontal: spacing.xl },
});
