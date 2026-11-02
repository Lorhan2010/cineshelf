import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { GENRES, type Genre } from '../data/types';
import type { RootNav } from '../navigation/types';
import { searchMovies } from '../store/collectionLogic';
import { useAllMovies, useCollection } from '../store/useCollection';
import { Button, Chip, EmptyState, MovieCard } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

export function SearchScreen() {
  const t = useTheme();
  const nav = useNavigation<RootNav>();
  const movies = useAllMovies();
  const entries = useCollection(s => s.entries);
  const setStatus = useCollection(s => s.setStatus);

  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<Genre | undefined>();
  // React 19: typing stays responsive while the filtered list catches up.
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => searchMovies(movies, deferredQuery, genre), [movies, deferredQuery, genre]);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search title or director"
        placeholderTextColor={t.muted}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        accessibilityLabel="Search movies"
        style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0 }}>
        <Chip label="All" selected={!genre} onPress={() => setGenre(undefined)} />
        {GENRES.map(g => (
          <Chip key={g} label={g} selected={genre === g} onPress={() => setGenre(genre === g ? undefined : g)} />
        ))}
      </ScrollView>
      <FlatList
        data={results}
        keyExtractor={m => m.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        renderItem={({ item }) => {
          const status = entries[item.id]?.status;
          return (
            <MovieCard
              movie={item}
              entry={entries[item.id]}
              onPress={() => nav.navigate('MovieDetail', { movieId: item.id })}
              action={
                status === 'watched'
                  ? undefined
                  : status === 'towatch'
                    ? { label: 'Queued', onPress: () => nav.navigate('MovieDetail', { movieId: item.id }) }
                    : { label: '+ To-Watch', onPress: () => setStatus(item.id, 'towatch') }
              }
            />
          );
        }}
        ListEmptyComponent={<EmptyState title="No matches" body="It may not be in the built-in database yet." />}
        ListFooterComponent={
          query.trim() !== '' ? (
            <Button
              label={`Add “${query.trim()}” yourself`}
              variant="secondary"
              onPress={() => nav.navigate('AddMovie', { title: query.trim() })}
              style={{ marginHorizontal: spacing.lg, marginTop: spacing.sm }}
            />
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 16,
  },
  chips: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
});
