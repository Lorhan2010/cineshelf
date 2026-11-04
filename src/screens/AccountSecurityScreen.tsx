// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT).
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PASSWORD_MIN_LENGTH } from '../auth/authLogic';
import { useAuth } from '../auth/useAuth';
import { Button } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

/** Password change, sign-out on every device, and account deletion. */
export function AccountSecurityScreen() {
  const t = useTheme();
  const { email, changePassword, signOutEverywhere, deleteAccount } = useAuth();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwErrors, setPwErrors] = useState<string[]>([]);
  const [pwDone, setPwDone] = useState(false);
  const [busy, setBusy] = useState<'password' | 'everywhere' | 'delete' | null>(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteErrors, setDeleteErrors] = useState<string[]>([]);
  const [everywhereError, setEverywhereError] = useState<string | null>(null);

  const input = [styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }];
  const secure = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false, placeholderTextColor: t.muted } as const;

  const onChangePassword = async () => {
    setBusy('password');
    setPwDone(false);
    const problems = await changePassword(current, next, confirm);
    setBusy(null);
    setPwErrors(problems);
    if (problems.length === 0) {
      setCurrent('');
      setNext('');
      setConfirm('');
      setPwDone(true);
    }
  };

  const onSignOutEverywhere = () =>
    Alert.alert('Sign out on all devices?', 'Every phone signed in to this account, including this one, will need the password again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out everywhere',
        style: 'destructive',
        onPress: async () => {
          setBusy('everywhere');
          setEverywhereError(await signOutEverywhere());
          setBusy(null);
        },
      },
    ]);

  const onDelete = () => {
    if (!deletePassword) {
      setDeleteErrors(['Enter your password to confirm.']);
      return;
    }
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account, profile and photo from the server, and your lists from this phone. It can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setBusy('delete');
            const problems = await deleteAccount(deletePassword);
            setBusy(null);
            setDeleteErrors(problems); // on success the app returns to the sign-in screen by itself
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.intro, { color: t.muted }]}>Signed in as {email}</Text>

        {/* Change password */}
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.heading, { color: t.text }]} accessibilityRole="header">
            Change password
          </Text>
          <Text style={[styles.body, { color: t.muted }]}>
            At least {PASSWORD_MIN_LENGTH} characters with a letter and a number. Your other devices will be signed out.
          </Text>
          <TextInput value={current} onChangeText={setCurrent} placeholder="Current password" style={input} autoComplete="current-password" textContentType="password" accessibilityLabel="Current password" {...secure} />
          <TextInput value={next} onChangeText={setNext} placeholder="New password" style={input} autoComplete="new-password" textContentType="newPassword" accessibilityLabel="New password" {...secure} />
          <TextInput value={confirm} onChangeText={setConfirm} placeholder="Confirm new password" style={input} autoComplete="new-password" textContentType="newPassword" accessibilityLabel="Confirm new password" {...secure} />
          {pwErrors.map(e => (
            <Text key={e} style={{ color: t.danger }} accessibilityRole="alert">
              • {e}
            </Text>
          ))}
          {pwDone ? (
            <Text style={{ color: t.watched, fontWeight: '600' }} accessibilityRole="alert">
              Password changed. Other devices were signed out.
            </Text>
          ) : null}
          <Button label={busy === 'password' ? 'Changing…' : 'Change password'} onPress={() => void onChangePassword()} disabled={busy !== null} />
        </View>

        {/* Sign out everywhere */}
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.heading, { color: t.text }]} accessibilityRole="header">
            Devices
          </Text>
          <Text style={[styles.body, { color: t.muted }]}>Lost a phone? End every session of this account at once.</Text>
          {everywhereError ? (
            <Text style={{ color: t.danger }} accessibilityRole="alert">
              • {everywhereError}
            </Text>
          ) : null}
          <Button label={busy === 'everywhere' ? 'Signing out…' : 'Sign out on all devices'} variant="secondary" onPress={onSignOutEverywhere} disabled={busy !== null} />
        </View>

        {/* Delete account */}
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.danger }]}>
          <Text style={[styles.heading, { color: t.danger }]} accessibilityRole="header">
            Delete account
          </Text>
          <Text style={[styles.body, { color: t.muted }]}>
            Erases your account, profile and photo from the server and your lists from this phone. This can’t be undone.
          </Text>
          <TextInput value={deletePassword} onChangeText={setDeletePassword} placeholder="Password" style={input} autoComplete="current-password" textContentType="password" accessibilityLabel="Password to confirm deletion" {...secure} />
          {deleteErrors.map(e => (
            <Text key={e} style={{ color: t.danger }} accessibilityRole="alert">
              • {e}
            </Text>
          ))}
          <Button label={busy === 'delete' ? 'Deleting…' : 'Delete my account'} variant="danger" onPress={onDelete} disabled={busy !== null} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 },
  intro: { fontSize: 14, textAlign: 'center' },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.sm },
  heading: { fontSize: 18, fontWeight: '800' },
  body: { fontSize: 14, lineHeight: 20, marginBottom: spacing.xs },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 16, minHeight: 48 },
});
