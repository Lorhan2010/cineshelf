// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native-stack (MIT); react (MIT); react-native (MIT).
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fetchFilm, useFilmCache, useLinkedFilm } from '../catalog/catalogApi';
import { TMDB_ATTRIBUTION, seriesSize, titleYears } from '../catalog/catalogLogic';
import type { Movie } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { findLocalMatch, findMovie, watchMinutes } from '../store/collectionLogic';
import { useAllMovies, useCollection } from '../store/useCollection';
import { Button, EmptyState, Poster, Stars } from '../ui/components';
import { formatRuntime, spacing, useTheme } from '../ui/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'MovieDetail'>;

export function MovieDetailScreen({ route, navigation }: Props) {
  const t = useTheme();
  const { movieId } = route.params;
  const localMovies = useAllMovies();
  const cached = useFilmCache(s => s.films[movieId]);
  const [fetched, setFetched] = useState<Movie | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const isCatalogId = movieId.startsWith('wd-');

  // Catalog films: fetch the full details once (large poster, overview), and refresh a saved copy.
  useEffect(() => {
    if (!isCatalogId) return;
    let alive = true;
    fetchFilm(movieId)
      .then(film => {
        if (!alive || !film) return;
        setFetched(film);
        useCollection.getState().refreshFilm(film);
      })
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, [movieId, isCatalogId]);

  const found = fetched ?? cached ?? findMovie(localMovies, movieId);
  // If the phone already has this film (built-in or your own), use that one so lists, ratings and notes match.
  const local = found ? findLocalMatch(localMovies, found) : undefined;
  const movie = local ?? found;
  const linked = useLinkedFilm(movie ?? { title: '', year: 0, source: 'catalog' });
  const entry = useCollection(s => (movie ? s.entries[movie.id] : undefined));
  const { setStatus, addFilm, remove, rate, setNotes, deleteCustomMovie } = useCollection.getState();
  const [draftNotes, setDraftNotes] = useState(entry?.notes ?? '');

  useEffect(() => {
    if (movie) navigation.setOptions({ title: movie.title });
  }, [movie, navigation]);

  if (!movie) {
    if (isCatalogId && !loadFailed) return <ActivityIndicator color={t.accent} style={{ marginTop: 48 }} accessibilityLabel="Loading details" />;
    return (
      <EmptyState
        title={isCatalogId ? 'Couldn’t load this title' : 'Movie not found'}
        body={isCatalogId ? 'The catalog server can’t be reached right now.' : 'It may have been deleted.'}
      />
    );
  }

  // Poster and overview: the film's own, else from the catalog (server details or title match).
  const extra = (found && found.id !== movie.id ? found : null) ?? linked;
  const display: Movie = {
    ...movie,
    posterUrl: movie.posterUrl ?? extra?.posterUrl ?? null,
    posterUrlLarge: movie.posterUrlLarge ?? extra?.posterUrlLarge ?? null,
    overview: movie.overview || extra?.overview || '',
    director: movie.director && movie.director !== 'Unknown' ? movie.director : extra?.director || movie.director,
  };
  const fromCatalog = movie.source === 'catalog' || extra !== null;

  const status = entry?.status;
  const place = (s: 'towatch' | 'watched') => (movie.source === 'catalog' && !entry ? addFilm(movie, s) : setStatus(movie.id, s));
  const series = display.kind === 'series';
  // Films: "2010 · 2 h 28 min · Christopher Nolan". Series: "2008–2013 · AMC", then size and creators below.
  const facts = (series ? [titleYears(display), display.network] : [String(display.year), formatRuntime(display.runtimeMinutes), display.director])
    .filter(Boolean)
    .join('  ·  ');
  const total = watchMinutes(display);
  const seriesFacts = series
    ? [
        seriesSize(display),
        display.runtimeMinutes > 0 ? `${display.runtimeMinutes} min episodes${total >= 90 ? ` (about ${Math.round(total / 60)} h in all)` : ''}` : '',
        display.director ? `Created by ${display.director}` : '',
        display.seriesStatus === 'ongoing' ? 'Still running' : display.seriesStatus === 'ended' || display.endYear ? 'Ended' : '',
      ].filter(Boolean)
    : [];

  const confirmDelete = () =>
    Alert.alert('Delete this movie?', 'It will be removed from the database and your lists.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCustomMovie(movie.id);
          navigation.goBack();
        },
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Poster movie={display} size="large" />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[styles.title, { color: t.text }]}>{display.title}</Text>
          {series ? <Text style={[styles.kindTag, { color: t.accent }]}>TV SERIES</Text> : null}
          <Text style={{ color: t.muted, fontSize: 15 }}>{facts}</Text>
          {seriesFacts.map(line => (
            <Text key={line} style={[styles.seriesFact, { color: t.muted }]}>
              {line}
            </Text>
          ))}
          <View style={styles.genreRow}>
            {display.genres.map(g => (
              <Text key={g} style={[styles.genrePill, { color: t.accent, backgroundColor: t.accentSoft }]}>
                {g}
              </Text>
            ))}
          </View>
        </View>
      </View>
      {display.overview ? <Text style={[styles.overview, { color: t.text }]}>{display.overview}</Text> : null}

      <Text style={[styles.section, { color: t.muted }]}>
        {status === 'watched' ? 'IN WATCHED' : status === 'towatch' ? 'IN TO-WATCH' : 'NOT IN YOUR LISTS'}
      </Text>
      <View style={styles.row}>
        <Button
          label={status === 'towatch' ? 'Queued ✓' : 'To-Watch'}
          variant={status === 'towatch' ? 'primary' : 'secondary'}
          onPress={() => place('towatch')}
          style={{ flex: 1 }}
        />
        <Button
          label={status === 'watched' ? 'Watched ✓' : 'Watched'}
          variant={status === 'watched' ? 'primary' : 'secondary'}
          onPress={() => place('watched')}
          style={{ flex: 1 }}
        />
      </View>

      {status === 'watched' ? (
        <>
          <Text style={[styles.section, { color: t.muted }]}>YOUR RATING</Text>
          <Stars value={entry?.rating} onChange={r => rate(movie.id, r)} />
        </>
      ) : null}

      {entry ? (
        <>
          <Text style={[styles.section, { color: t.muted }]}>NOTES</Text>
          <TextInput
            value={draftNotes}
            onChangeText={setDraftNotes}
            onBlur={() => setNotes(movie.id, draftNotes)}
            placeholder="Where you saw it, who recommended it…"
            placeholderTextColor={t.muted}
            multiline
            accessibilityLabel="Notes"
            style={[styles.notes, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
          />
          <Button label="Remove from my lists" variant="secondary" onPress={() => remove(movie.id)} />
        </>
      ) : null}

      {movie.source === 'custom' ? <Button label="Delete this movie" variant="danger" onPress={confirmDelete} /> : null}
      {fromCatalog ? <Text style={[styles.credits, { color: t.muted }]}>{TMDB_ATTRIBUTION}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: '800' },
  kindTag: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  seriesFact: { fontSize: 14 },
  credits: { fontSize: 11, marginTop: spacing.lg, textAlign: 'center' },
  hero: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', marginBottom: spacing.sm },
  genreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  genrePill: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  overview: { fontSize: 16, lineHeight: 23, marginTop: spacing.sm },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  notes: { borderWidth: 1, borderRadius: 10, padding: spacing.md, minHeight: 90, fontSize: 15, textAlignVertical: 'top' },
});
