// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT).
import React from 'react';
import { ActivityIndicator, Animated, Image, Modal, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useLinkedFilm } from '../catalog/catalogApi';
import { plural, titleYears } from '../catalog/catalogLogic';
import type { CollectionEntry, Movie } from '../data/types';
import { posterGradient } from './palette';
import { formatRuntime, spacing, useTheme } from './theme';

/** One line under a title: "2010 · Sci-Fi · 2 h 28 min" for a film, "2008–2013 · 5 seasons · Crime · Drama" for a series. */
function cardMeta(movie: Movie): string {
  const genres = movie.genres.join(' · ');
  const parts =
    movie.kind === 'series'
      ? [titleYears(movie), movie.seasons ? plural(movie.seasons, 'season') : 'TV series', genres]
      : [movie.year ? String(movie.year) : '', genres, formatRuntime(movie.runtimeMinutes)];
  return parts.filter(Boolean).join('  ·  ');
}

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
  const meta = cardMeta(movie);
  const series = movie.kind === 'series';
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}, ${series ? `TV series, ${titleYears(movie)}` : movie.year}`}
      accessibilityHint={series ? 'Opens series details' : 'Opens movie details'}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Poster movie={movie} />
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

/** Colorful stand-in poster: each movie gets its own stable gradient. */
/**
 * The film's poster. Until it loads (or if there is none, or you're offline) a colorful tile with
 * the title's first letter stands in; the image fades in over it.
 */
export function Poster({ movie, size = 'small' }: { movie: Movie; size?: 'small' | 'large' }) {
  const [from, to] = posterGradient(movie.id);
  const large = size === 'large';
  const linked = useLinkedFilm(movie); // built-in / your own films borrow the catalog's poster
  const src = movie.posterUrl ? movie : (linked ?? movie);
  const uri = (large ? src.posterUrlLarge ?? src.posterUrl : src.posterUrl) ?? null;
  const [failed, setFailed] = React.useState(false);
  const fade = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    setFailed(false);
    fade.setValue(0);
  }, [uri, fade]);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        large ? styles.posterLarge : styles.poster,
        { backgroundColor: from, backgroundImage: `linear-gradient(160deg, ${from} 0%, ${to} 100%)` },
      ]}>
      <Text style={[large ? styles.posterLetterLarge : styles.posterLetter, { color: '#FFFFFF' }]}>{movie.title.charAt(0)}</Text>
      {large ? <Text style={styles.posterYear}>{titleYears(movie)}</Text> : null}
      {uri && !failed ? (
        <Animated.Image
          source={{ uri }}
          resizeMode="cover"
          fadeDuration={0}
          onLoad={() => Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start()}
          onError={() => setFailed(true)}
          style={[StyleSheet.absoluteFill, { opacity: fade }]}
        />
      ) : null}
    </View>
  );
}

// ---------- Avatar ----------

interface AvatarProps {
  size: number;
  initials: string;
  /** Authenticated image source, or null to show initials. */
  source: { uri: string; headers: Record<string, string> } | null;
  busy?: boolean;
  ring?: boolean;
}

export function Avatar({ size, initials, source, busy, ring }: AvatarProps) {
  const t = useTheme();
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [source?.uri]);
  const radius = size / 2;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: t.accent,
        backgroundImage: t.gradient.hero,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: ring ? 3 : 0,
        borderColor: t.surface,
      }}>
      {source && !failed ? (
        <Image source={source} onError={() => setFailed(true)} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : (
        <Text style={{ color: t.accentText, fontSize: size * 0.38, fontWeight: '800' }}>{initials}</Text>
      )}
      {busy ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#00000066' }]}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

// ---------- Sort button ----------

/** "⇅ Newest first ▾" pill that opens a sort menu. */
export function SortButton({ label, onPress, count }: { label: string; onPress: () => void; count?: string }) {
  const t = useTheme();
  return (
    <View style={styles.sortRow}>
      {count ? <Text style={{ color: t.muted, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{count}</Text> : <View />}
      <Pressable
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Sort: ${label}. Change sort order`}
        style={({ pressed }) => [styles.sortPill, { backgroundColor: t.accentSoft, opacity: pressed ? 0.7 : 1 }]}>
        <Text style={{ color: t.accent, fontSize: 14, fontWeight: '700' }}>⇅ {label} ▾</Text>
      </Pressable>
    </View>
  );
}

// ---------- Option sheet ----------

export interface SheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  /** Marks the current choice (shown with a check mark). */
  selected?: boolean;
}

const SHEET_CLOSE_MS = 400; // a little longer than the Modal's slide-out animation

/** Bottom sheet with a list of actions (Android alerts only fit three buttons). */
export function OptionSheet({ visible, title, options, onClose }: { visible: boolean; title: string; options: SheetOption[]; onClose: () => void }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu">
        <Pressable style={[styles.sheet, { backgroundColor: t.surface }]} accessibilityRole="menu" onPress={() => {}}>
          <View style={[styles.sheetHandle, { backgroundColor: t.border }]} />
          <Text style={[styles.sheetTitle, { color: t.muted }]} accessibilityRole="header">{title}</Text>
          {options.map(o => (
            <Pressable
              key={o.label}
              onPress={() => {
                onClose();
                // Run the action once the sheet has slid away: opening a system screen (photo picker,
                // camera) while the Modal is still closing makes Android dismiss that screen again.
                setTimeout(o.onPress, SHEET_CLOSE_MS);
              }}
              accessibilityRole="menuitem"
              accessibilityLabel={o.label}
              accessibilityState={o.selected !== undefined ? { selected: o.selected } : undefined}
              style={({ pressed }) => [styles.sheetItem, { borderTopColor: t.border, backgroundColor: pressed || o.selected ? t.accentSoft : 'transparent' }]}>
              <Text style={{ color: o.destructive ? t.danger : o.selected ? t.accent : t.text, fontSize: 17, fontWeight: o.selected ? '800' : '600' }}>
                {o.selected ? '✓  ' : ''}
                {o.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            style={({ pressed }) => [styles.sheetItem, { borderTopColor: t.border, opacity: pressed ? 0.6 : 1 }]}>
            <Text style={{ color: t.muted, fontSize: 17 }}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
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
      hitSlop={4} // 36 pt tall + 4 above and below = a 44 pt touch target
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
        {
          backgroundColor: filled ? color : 'transparent',
          // Primary buttons glow with the theme gradient.
          backgroundImage: filled && variant === 'primary' ? t.gradient.hero : undefined,
          borderColor: filled ? 'transparent' : color,
          boxShadow: filled && !disabled ? t.shadow : undefined,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
        },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: filled ? t.accentText : color }]}>{label}</Text>
    </Pressable>
  );
}

/** Small switcher: To-Watch / Watched, Films / TV series. */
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
            hitSlop={4}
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
  poster: { width: 48, height: 68, borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  posterLetter: { fontSize: 24, fontWeight: '800' },
  posterLarge: { width: 120, height: 180, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 4, overflow: 'hidden' },
  posterLetterLarge: { fontSize: 56, fontWeight: '800' },
  posterYear: { color: '#FFFFFFCC', fontSize: 14, fontWeight: '600' },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, marginBottom: spacing.sm, gap: spacing.sm },
  sortPill: { borderRadius: 999, paddingHorizontal: spacing.md, minHeight: 36, justifyContent: 'center' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: spacing.xl, paddingTop: spacing.sm },
  sheetHandle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: spacing.sm },
  sheetTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center', paddingVertical: spacing.sm, textTransform: 'uppercase' },
  sheetItem: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth },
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
