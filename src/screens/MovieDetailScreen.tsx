import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { findMovie } from '../store/collectionLogic';
import { useAllMovies, useCollection } from '../store/useCollection';
import { Button, EmptyState, Stars } from '../ui/components';
import { formatRuntime, spacing, useTheme } from '../ui/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'MovieDetail'>;

export function MovieDetailScreen({ route, navigation }: Props) {
  const t = useTheme();
  const { movieId } = route.params;
  const movie = findMovie(useAllMovies(), movieId);
  const entry = useCollection(s => s.entries[movieId]);
  const { setStatus, remove, rate, setNotes, deleteCustomMovie } = useCollection.getState();
  const [draftNotes, setDraftNotes] = useState(entry?.notes ?? '');

  useEffect(() => {
    if (movie) navigation.setOptions({ title: movie.title });
  }, [movie, navigation]);

  if (!movie) return <EmptyState title="Movie not found" body="It may have been deleted." />;

  const status = entry?.status;
  const facts = [String(movie.year), formatRuntime(movie.runtimeMinutes), movie.director].filter(Boolean).join('  ·  ');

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
      <Text style={[styles.title, { color: t.text }]}>{movie.title}</Text>
      <Text style={{ color: t.muted, fontSize: 15 }}>{facts}</Text>
      <Text style={{ color: t.accent, fontSize: 14 }}>{movie.genres.join(' · ')}</Text>
      {movie.overview ? <Text style={[styles.overview, { color: t.text }]}>{movie.overview}</Text> : null}

      <Text style={[styles.section, { color: t.muted }]}>
        {status === 'watched' ? 'IN WATCHED' : status === 'towatch' ? 'IN TO-WATCH' : 'NOT IN YOUR LISTS'}
      </Text>
      <View style={styles.row}>
        <Button
          label={status === 'towatch' ? 'Queued ✓' : 'To-Watch'}
          variant={status === 'towatch' ? 'primary' : 'secondary'}
          onPress={() => setStatus(movie.id, 'towatch')}
          style={{ flex: 1 }}
        />
        <Button
          label={status === 'watched' ? 'Watched ✓' : 'Watched'}
          variant={status === 'watched' ? 'primary' : 'secondary'}
          onPress={() => setStatus(movie.id, 'watched')}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '700' },
  overview: { fontSize: 16, lineHeight: 23, marginTop: spacing.sm },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  notes: { borderWidth: 1, borderRadius: 10, padding: spacing.md, minHeight: 90, fontSize: 15, textAlignVertical: 'top' },
});
