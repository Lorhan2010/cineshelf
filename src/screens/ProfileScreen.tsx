// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native (MIT); react (MIT); react-native (MIT); react-native-image-picker (MIT); react-native-safe-area-context (MIT).
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { launchCamera, launchImageLibrary, type ImagePickerResponse } from 'react-native-image-picker';
import { avatarUrl } from '../auth/authApi';
import { currentToken, useAuth } from '../auth/useAuth';
import { GENRES, type Genre } from '../data/types';
import { PROFILE_LIMITS, charCount, formatMemberSince, greetingName, initials, type Profile, type ProfileInput } from '../profile/profileLogic';
import type { RootNav } from '../navigation/types';
import { useProfile } from '../profile/useProfile';
import { computeStats } from '../store/collectionLogic';
import { useAllMovies, useCollectionState } from '../store/useCollection';
import { ACCENTS, ACCENT_IDS, type AccentId } from '../ui/palette';
import { Avatar, Button, Chip, OptionSheet, type SheetOption } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

const PICKER = { mediaType: 'photo', maxWidth: 512, maxHeight: 512, quality: 0.8, includeBase64: true } as const;

function fieldsOf(p: Profile): ProfileInput {
  return { displayName: p.displayName, bio: p.bio, location: p.location, favoriteGenres: p.favoriteGenres, accent: p.accent };
}

/** Authenticated source for the signed-in user's photo (the photo endpoint needs the session token). */
export function useAvatarSource(profile: Profile | null) {
  return useMemo(() => {
    const token = currentToken();
    const uri = profile?.avatarVersion ? avatarUrl(profile.avatarVersion) : null;
    return uri && token ? { uri, headers: { Authorization: `Bearer ${token}` } } : null;
  }, [profile?.avatarVersion]);
}

export function ProfileScreen() {
  const t = useTheme();
  const { status, profile, error, load, save, uploadAvatar, removeAvatar } = useProfile();
  const signOut = useAuth(s => s.signOut);

  if (!profile) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        {status === 'error' ? (
          <>
            <Text style={{ color: t.text, fontSize: 16, textAlign: 'center' }} accessibilityRole="alert">
              {error}
            </Text>
            <Button label="Try again" onPress={() => void load()} />
            <Button label="Sign out" variant="danger" onPress={() => void signOut()} />
          </>
        ) : (
          <ActivityIndicator color={t.accent} size="large" accessibilityLabel="Loading profile" />
        )}
      </View>
    );
  }
  return <ProfileForm profile={profile} save={save} uploadAvatar={uploadAvatar} removeAvatar={removeAvatar} />;
}

interface FormProps {
  profile: Profile;
  save: (input: ProfileInput) => Promise<string[]>;
  uploadAvatar: (b64: string) => Promise<string | null>;
  removeAvatar: () => Promise<string | null>;
}

function ProfileForm({ profile, save, uploadAvatar, removeAvatar }: FormProps) {
  const t = useTheme();
  const signOut = useAuth(s => s.signOut);
  const avatarSource = useAvatarSource(profile);
  const insets = useSafeAreaInsets(); // this tab has no header, so the hero must clear the status bar
  const nav = useNavigation<RootNav>();

  const [draft, setDraft] = useState<ProfileInput>(() => fieldsOf(profile));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Keep the accent in sync when it changes elsewhere (e.g. after a reload).
  useEffect(() => setDraft(d => ({ ...d, accent: profile.accent })), [profile.accent]);

  const dirty =
    draft.displayName !== profile.displayName ||
    draft.bio !== profile.bio ||
    draft.location !== profile.location ||
    draft.favoriteGenres.join('|') !== profile.favoriteGenres.join('|');

  // Stats from this account's lists.
  const movies = useAllMovies();
  const collection = useCollectionState();
  const stats = useMemo(() => computeStats(movies, collection), [movies, collection]);

  const update = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => {
    setSaved(false);
    setDraft(d => ({ ...d, [key]: value }));
  };

  const toggleGenre = (g: Genre) => {
    const cur = draft.favoriteGenres;
    if (cur.includes(g)) update('favoriteGenres', cur.filter(x => x !== g));
    else if (cur.length < PROFILE_LIMITS.favoriteGenres) update('favoriteGenres', [...cur, g]);
  };

  const onSave = async () => {
    setSaving(true);
    const problems = await save({ ...draft, accent: profile.accent });
    setSaving(false);
    setErrors(problems);
    setSaved(problems.length === 0);
  };

  // A color theme applies (and saves) immediately, like a setting; text edits wait for "Save".
  const pickAccent = async (accent: AccentId) => {
    if (accent === profile.accent) return;
    const problems = await save({ ...fieldsOf(profile), accent });
    if (problems.length) setErrors(problems);
  };

  const handlePicked = async (res: ImagePickerResponse) => {
    if (res.didCancel) return;
    if (res.errorCode) {
      setPhotoError(
        res.errorCode === 'camera_unavailable'
          ? 'No camera is available on this device.'
          : res.errorCode === 'permission'
            ? 'Allow CineShelf to use your photos or camera in Settings.'
            : 'Couldn’t open the photo picker.',
      );
      return;
    }
    const b64 = res.assets?.[0]?.base64;
    if (!b64) return;
    setUploading(true);
    setPhotoError(await uploadAvatar(b64));
    setUploading(false);
  };

  const photoOptions: SheetOption[] = [
    { label: 'Choose from library', onPress: () => void launchImageLibrary({ ...PICKER, selectionLimit: 1 }).then(handlePicked) },
    { label: 'Take a photo', onPress: () => void launchCamera({ ...PICKER, cameraType: 'front', saveToPhotos: false }).then(handlePicked) },
    ...(profile.avatarVersion
      ? [
          {
            label: 'Remove photo',
            destructive: true,
            onPress: async () => {
              setUploading(true);
              setPhotoError(await removeAvatar());
              setUploading(false);
            },
          },
        ]
      : []),
  ];

  const inputStyle = [styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }];
  const hours = Math.round(stats.minutesWatched / 6) / 10;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {/* Hero */}
        <View style={[styles.hero, { paddingTop: insets.top + spacing.lg, backgroundColor: t.accent, backgroundImage: t.gradient.hero }]}>
          <Pressable
            onPress={() => setSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={profile.avatarVersion ? 'Change profile photo' : 'Add profile photo'}
            style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <Avatar size={104} ring initials={initials(profile.displayName, profile.email)} source={avatarSource} busy={uploading} />
            <View style={[styles.cameraBadge, { backgroundColor: t.surface, boxShadow: t.shadow }]}>
              <Text style={{ color: t.accent, fontSize: 16, fontWeight: '800' }}>✎</Text>
            </View>
          </Pressable>
          <Text style={[styles.heroName, { color: t.accentText }]} accessibilityRole="header" numberOfLines={1}>
            {greetingName(profile.displayName, profile.email)}
          </Text>
          <Text style={[styles.heroSub, { color: t.accentText }]} numberOfLines={1}>
            {[profile.location, `Member since ${formatMemberSince(profile.memberSince)}`].filter(Boolean).join('  ·  ')}
          </Text>
          {photoError ? (
            <Text style={[styles.heroError, { color: t.accentText }]} accessibilityRole="alert">
              {photoError}
            </Text>
          ) : null}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <Stat value={String(stats.watchedCount)} label="Watched" />
          <Stat value={String(stats.toWatchCount)} label="To-Watch" />
          <Stat value={String(hours)} label="Hours" />
          <Stat value={stats.averageRating === null ? '–' : String(stats.averageRating)} label="Avg ★" />
        </View>

        <View style={styles.body}>
          {/* Color theme */}
          <Text style={[styles.label, { color: t.muted }]}>COLOR THEME</Text>
          <View style={styles.swatches} accessibilityRole="radiogroup">
            {ACCENT_IDS.map(id => {
              const sw = ACCENTS[t.mode][id];
              const selected = id === profile.accent;
              return (
                <Pressable
                  key={id}
                  onPress={() => void pickAccent(id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${sw.label} color theme`}
                  style={styles.swatchHit}>
                  <View
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: sw.accent,
                        backgroundImage: `linear-gradient(135deg, ${sw.accent} 0%, ${sw.accent2} 100%)`,
                        borderColor: selected ? t.text : 'transparent',
                      },
                    ]}>
                    {selected ? <Text style={{ color: sw.accentText, fontSize: 18, fontWeight: '900' }}>✓</Text> : null}
                  </View>
                  <Text style={{ color: selected ? t.text : t.muted, fontSize: 12, fontWeight: selected ? '700' : '500' }}>{sw.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Details */}
          <Text style={[styles.label, { color: t.muted }]}>DISPLAY NAME</Text>
          <TextInput
            value={draft.displayName}
            onChangeText={v => update('displayName', v)}
            style={inputStyle}
            placeholder={profile.email.split('@')[0]}
            placeholderTextColor={t.muted}
            maxLength={PROFILE_LIMITS.displayName * 2}
            autoComplete="name"
            textContentType="name"
            accessibilityLabel="Display name"
          />

          <Text style={[styles.label, { color: t.muted }]}>LOCATION</Text>
          <TextInput
            value={draft.location}
            onChangeText={v => update('location', v)}
            style={inputStyle}
            placeholder="City, country"
            placeholderTextColor={t.muted}
            maxLength={PROFILE_LIMITS.location * 2}
            accessibilityLabel="Location"
          />

          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: t.muted }]}>BIO</Text>
            <Text style={{ color: charCount(draft.bio) > PROFILE_LIMITS.bio ? t.danger : t.muted, fontSize: 12 }}>
              {charCount(draft.bio)}/{PROFILE_LIMITS.bio}
            </Text>
          </View>
          <TextInput
            value={draft.bio}
            onChangeText={v => update('bio', v)}
            style={[inputStyle, { minHeight: 88, textAlignVertical: 'top' }]}
            multiline
            placeholder="What do you love to watch?"
            placeholderTextColor={t.muted}
            accessibilityLabel="Bio"
          />

          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: t.muted }]}>FAVORITE GENRES</Text>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {draft.favoriteGenres.length}/{PROFILE_LIMITS.favoriteGenres}
            </Text>
          </View>
          <View style={styles.chipWrap}>
            {GENRES.map(g => (
              <Chip key={g} label={g} selected={draft.favoriteGenres.includes(g)} onPress={() => toggleGenre(g)} />
            ))}
          </View>

          {errors.length > 0 ? (
            <View accessibilityRole="alert" style={{ gap: 4, marginTop: spacing.sm }}>
              {errors.map(e => (
                <Text key={e} style={{ color: t.danger }}>
                  • {e}
                </Text>
              ))}
            </View>
          ) : null}

          <Button
            label={saving ? 'Saving…' : saved && !dirty ? 'Saved ✓' : 'Save changes'}
            onPress={() => void onSave()}
            disabled={!dirty || saving}
            style={{ marginTop: spacing.lg }}
          />

          {/* Account */}
          <Text style={[styles.label, { color: t.muted, marginTop: spacing.xl }]}>ACCOUNT</Text>
          <View style={[styles.accountCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Row label="Email" value={profile.email} />
            <Row label="Member since" value={formatMemberSince(profile.memberSince)} />
          </View>
          <Button
            label="Account & security ›"
            variant="secondary"
            style={{ marginTop: spacing.md }}
            onPress={() => nav.navigate('AccountSecurity')}
          />
          <Button
            label="Sign out"
            variant="danger"
            style={{ marginTop: spacing.md }}
            onPress={() =>
              Alert.alert('Sign out?', 'Your lists stay saved on this phone for when you sign in again.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
              ])
            }
          />
        </View>
      </ScrollView>

      <OptionSheet visible={sheetOpen} title="Profile photo" options={photoOptions} onClose={() => setSheetOpen(false)} />
    </KeyboardAvoidingView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border, boxShadow: t.shadow }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ color: t.accent, fontSize: 22, fontWeight: '800' }}>{value}</Text>
      <Text style={{ color: t.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ color: t.muted, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  hero: { alignItems: 'center', paddingTop: spacing.xl, paddingBottom: 56, paddingHorizontal: spacing.lg, gap: 6, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  cameraBadge: { position: 'absolute', right: -2, bottom: -2, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  heroName: { fontSize: 24, fontWeight: '800', marginTop: spacing.sm },
  heroSub: { fontSize: 14, opacity: 0.9 },
  heroError: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginTop: -36 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  body: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingTop: spacing.md },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: spacing.md },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 16, minHeight: 48 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  swatchHit: { alignItems: 'center', gap: 6, minWidth: 56, minHeight: 64 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  accountCard: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, gap: spacing.md },
});
