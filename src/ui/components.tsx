import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { CollectionEntry, Movie } from '../data/types';
import { formatRuntime, spacing, useTheme } from './theme';

// ---------- Movie row ----------

interface MovieCardProps {
  movie: Movie;
  entry?: CollectionEntry;
  onPress: () => void;
  onLongPress?: () => void;
  /** Optional quick action on the right, e.g. "Mark watched". */
  action?: { label: string; onPress: () => void };
}

export function MovieCard({ movie, entry, onPress, onLongPress, action }: MovieCardProps) {
  const t = useTheme();
  const meta = [String(movie.year), movie.genres.join(' · '), formatRuntime(movie.runtimeMinutes)]
    .filter(Boolean)
    .join('  ·  ');
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}, ${movie.year}`}
      accessibilityHint="Opens movie details"
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <View style={[styles.poster, { backgroundColor: t.accent }]}>
        <Text style={[styles.posterLetter, { color: t.accentText }]}>{movie.title.charAt(0)}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.title, { color: t.text }]} numberOfLines={2}>
          {movie.title}
        </Text>
        <Text style={[styles.meta, { color: t.muted }]} numberOfLines={1}>
          {meta}
        </Text>
        {entry?.rating ? <Stars value={entry.rating} size={14} /> : null}
        {movie.source === 'custom' ? <Text style={[styles.badge, { color: t.muted }]}>Added by you</Text> : null}
      </View>
      {action ? (
        <Pressable
          onPress={action.onPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${action.label}: ${movie.title}`}
          style={[styles.action, { borderColor: t.accent }]}>
          <Text style={[styles.actionText, { color: t.accent }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

// ---------- Star rating ----------

interface StarsProps {
  value: number | undefined;
  onChange?: (value: number | undefined) => void;
  size?: number;
}

export function Stars({ value, onChange, size = 28 }: StarsProps) {
  const t = useTheme();
  return (
    <View style={styles.stars} accessibilityRole={onChange ? 'adjustable' : 'text'} accessibilityLabel={`${value ?? 0} of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => {
        const filled = value !== undefined && n <= value;
        const star = <Text style={{ fontSize: size, color: filled ? t.accent : t.border }}>{filled ? '★' : '☆'}</Text>;
        return onChange ? (
          // Tapping the current rating again clears it.
          <Pressable key={n} hitSlop={6} onPress={() => onChange(value === n ? undefined : n)} accessibilityLabel={`${n} stars`}>
            {star}
          </Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

// ---------- Chips and buttons ----------

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: selected ? t.accent : t.border, backgroundColor: selected ? t.accent : t.surface },
      ]}>
      <Text style={{ color: selected ? t.accentText : t.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
  disabled?: boolean;
}

export function Button({ label, onPress, variant = 'primary', style, disabled }: ButtonProps) {
  const t = useTheme();
  const color = variant === 'danger' ? t.danger : t.accent;
  const filled = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: filled ? color : 'transparent', borderColor: color, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: filled ? t.accentText : color }]}>{label}</Text>
    </Pressable>
  );
}

/** Two-option switcher used for Watched / To-Watch. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={[styles.segmented, { borderColor: t.border, backgroundColor: t.surface }]} accessibilityRole="tablist">
      {options.map(o => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: t.accent }]}>
            <Text style={{ color: active ? t.accentText : t.text, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={[styles.emptyTitle, { color: t.text }]}>{title}</Text>
      <Text style={[styles.emptyBody, { color: t.muted }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  poster: { width: 48, height: 68, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  posterLetter: { fontSize: 24, fontWeight: '700' },
  cardBody: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600' },
  meta: { fontSize: 13 },
  badge: { fontSize: 12, fontStyle: 'italic' },
  action: { borderWidth: 1, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: 6, minHeight: 44, justifyContent: 'center' },
  actionText: { fontSize: 13, fontWeight: '600' },
  stars: { flexDirection: 'row', gap: 2 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
  button: { borderWidth: 1.5, borderRadius: 10, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, alignItems: 'center', minHeight: 44 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 3, marginHorizontal: spacing.lg, marginVertical: spacing.md },
  segment: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: 8, minHeight: 36, justifyContent: 'center' },
  empty: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyTitle: { fontSize: 18, fontWeight: '600' },
  emptyBody: { fontSize: 15, textAlign: 'center' },
});
