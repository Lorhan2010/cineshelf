// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native (MIT); react (MIT); react-native (MIT).
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { Genre } from '../data/types';
import type { RootNav } from '../navigation/types';
import { computeStats, genreBreakdown, listByStatus } from '../store/collectionLogic';
import { useAllMovies, useCollection, useCollectionState } from '../store/useCollection';
import { Button, Chip, EmptyState, MovieCard } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

export function GenresScreen() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  const movies = useAllMovies();
  const state = useCollectionState();

  const stats = useMemo(() => computeStats(movies, state), [movies, state]);
  const genres = useMemo(() => genreBreakdown(movies, state), [movies, state]);
  const [selected, setSelected] = useState<Genre | undefined>();

  const inGenre = useMemo(() => {
    if (!selected) return [];
    return [...listByStatus(movies, state, 'towatch'), ...listByStatus(movies, state, 'watched')].filter(r =>
      r.movie.genres.includes(selected),
    );
  }, [movies, state, selected]);

  const maxCount = Math.max(1, ...genres.map(g => g.watched + g.toWatch));
  const hours = Math.round(stats.minutesWatched / 6) / 10;

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <View style={styles.statsRow}>
        <Stat label="Watched" value={String(stats.watchedCount)} />
        <Stat label="To-Watch" value={String(stats.toWatchCount)} />
        <Stat label="Hours" value={String(hours)} />
        <Stat label="Avg ★" value={stats.averageRating === null ? '–' : String(stats.averageRating)} />
      </View>

      {genres.length === 0 ? (
        <EmptyState title="No genres yet" body="Add movies to your lists to see your taste here." />
      ) : (
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
          {genres.map(g => {
            const total = g.watched + g.toWatch;
            return (
              <View key={g.genre} style={styles.barRow} accessibilityLabel={`${g.genre}: ${g.watched} watched, ${g.toWatch} to watch`}>
                <Text style={[styles.barLabel, { color: t.text }]} numberOfLines={1}>{g.genre}</Text>
                <View style={[styles.barTrack, { backgroundColor: t.border }]}>
                  <View style={{ flex: g.watched, backgroundColor: t.watched }} />
                  <View style={{ flex: g.toWatch, backgroundColor: t.accent }} />
                  <View style={{ flex: maxCount - total }} />
                </View>
                <Text style={[styles.barCount, { color: t.muted }]}>{total}</Text>
              </View>
            );
          })}
          <Text style={{ color: t.muted, fontSize: 12 }}>Green = watched · orange = to-watch</Text>
          <View style={styles.chipWrap}>
            {genres.map(g => (
              <Chip key={g.genre} label={g.genre} selected={selected === g.genre} onPress={() => setSelected(selected === g.genre ? undefined : g.genre)} />
            ))}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: t.background }}
      data={inGenre}
      keyExtractor={r => r.movie.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <MovieCard movie={item.movie} entry={item.entry} onPress={() => nav.navigate('MovieDetail', { movieId: item.movie.id })} />
      )}
      ListFooterComponent={
        <View style={{ padding: spacing.lg, gap: spacing.sm }}>
          <Button
            label="Reset to demo data"
            variant="secondary"
            onPress={() =>
              Alert.alert('Reset to demo data?', 'Your lists and added movies will be replaced.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset', style: 'destructive', onPress: () => useCollection.getState().resetToDemo() },
              ])
            }
          />
        </View>
      }
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: t.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  stat: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: 110, fontSize: 14 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row' },
  barCount: { width: 24, textAlign: 'right', fontSize: 13 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
});
