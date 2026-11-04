// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native-stack (MIT); react (MIT); react-native (MIT).
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GENRES, type Genre, type WatchStatus } from '../data/types';
import type { RootStackParamList } from '../navigation/types';
import { useCollection } from '../store/useCollection';
import { Button, Chip, Segmented } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'AddMovie'>;

const LIST_OPTIONS = [
  { value: 'towatch', label: 'To-Watch' },
  { value: 'watched', label: 'Watched' },
  { value: 'none', label: 'Just save' },
] as const;

/** Add a movie that isn't in the built-in database. It is stored on the device with your lists. */
export function AddMovieScreen({ route, navigation }: Props) {
  const t = useTheme();
  const addMovie = useCollection(s => s.addMovie);

  const [title, setTitle] = useState(route.params?.title ?? '');
  const [year, setYear] = useState('');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [director, setDirector] = useState('');
  const [runtime, setRuntime] = useState('');
  const [overview, setOverview] = useState('');
  const [list, setList] = useState<WatchStatus | 'none'>('towatch');
  const [errors, setErrors] = useState<string[]>([]);

  const toggleGenre = (g: Genre) => setGenres(cur => (cur.includes(g) ? cur.filter(x => x !== g) : [...cur, g]));

  const submit = () => {
    const result = addMovie(
      {
        title,
        year: Number(year),
        genres,
        director,
        runtimeMinutes: runtime.trim() === '' ? undefined : Number(runtime),
        overview,
      },
      list === 'none' ? undefined : list,
    );
    setErrors(result);
    if (result.length === 0) navigation.goBack();
  };

  const inputStyle = [styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }];
  const label = (text: string) => <Text style={[styles.label, { color: t.muted }]}>{text}</Text>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {label('TITLE *')}
        <TextInput value={title} onChangeText={setTitle} style={inputStyle} placeholder="e.g. Paddington 2" placeholderTextColor={t.muted} accessibilityLabel="Title" autoFocus={!title} />

        {label('YEAR *')}
        <TextInput value={year} onChangeText={setYear} style={inputStyle} keyboardType="number-pad" maxLength={4} placeholder="2017" placeholderTextColor={t.muted} accessibilityLabel="Year" />

        {label('GENRES * (pick one or more)')}
        <View style={styles.chipWrap}>
          {GENRES.map(g => (
            <Chip key={g} label={g} selected={genres.includes(g)} onPress={() => toggleGenre(g)} />
          ))}
        </View>

        {label('DIRECTOR')}
        <TextInput value={director} onChangeText={setDirector} style={inputStyle} placeholderTextColor={t.muted} accessibilityLabel="Director" />

        {label('RUNTIME (MINUTES)')}
        <TextInput value={runtime} onChangeText={setRuntime} style={inputStyle} keyboardType="number-pad" maxLength={4} placeholderTextColor={t.muted} accessibilityLabel="Runtime in minutes" />

        {label('OVERVIEW')}
        <TextInput value={overview} onChangeText={setOverview} style={[inputStyle, { minHeight: 80, textAlignVertical: 'top' }]} multiline placeholderTextColor={t.muted} accessibilityLabel="Overview" />

        {label('ADD TO')}
        <Segmented options={LIST_OPTIONS} value={list} onChange={setList} />

        {errors.length > 0 ? (
          <View accessibilityRole="alert" style={{ gap: 4 }}>
            {errors.map(e => (
              <Text key={e} style={{ color: t.danger }}>• {e}</Text>
            ))}
          </View>
        ) : null}

        <Button label="Save movie" onPress={submit} style={{ marginTop: spacing.md }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 48 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: spacing.md },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
