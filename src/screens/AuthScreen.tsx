// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT); react-native-safe-area-context (MIT).
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AuthMode } from '../auth/authLogic';
import { useAuth } from '../auth/useAuth';
import { Button, Segmented } from '../ui/components';
import { spacing, useTheme } from '../ui/theme';

const MODES = [
  { value: 'signIn', label: 'Sign in' },
  { value: 'signUp', label: 'Create account' },
] as const;

export function AuthScreen() {
  const t = useTheme();
  const submit = useAuth(s => s.submit);
  const [mode, setMode] = useState<AuthMode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const switchMode = (m: AuthMode) => {
    setMode(m);
    setErrors([]);
    setConfirm('');
  };

  const onSubmit = async () => {
    if (busy) return;
    setBusy(true);
    const problems = await submit(mode, email, password, mode === 'signUp' ? confirm : undefined);
    // On success this screen unmounts, taking the typed password with it.
    setBusy(false);
    setErrors(problems);
  };

  const inputStyle = [styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.logoMark, { backgroundColor: t.accent, backgroundImage: t.gradient.hero, boxShadow: t.shadow }]} accessibilityElementsHidden>
            <Text style={{ color: t.accentText, fontSize: 34, fontWeight: '900', marginLeft: 4 }}>▶</Text>
          </View>
          <Text style={[styles.logo, { color: t.accent }]} accessibilityRole="header">
            CineShelf
          </Text>
          <Text style={[styles.subtitle, { color: t.muted }]}>Sign in to see your movie lists.</Text>

          <Segmented options={MODES} value={mode} onChange={switchMode} />

          <Text style={[styles.label, { color: t.muted }]}>EMAIL</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            style={inputStyle}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            placeholder="you@example.com"
            placeholderTextColor={t.muted}
            accessibilityLabel="Email"
          />

          <Text style={[styles.label, { color: t.muted }]}>PASSWORD</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={inputStyle}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
            placeholder={mode === 'signUp' ? 'At least 8 characters, letters and numbers' : ''}
            placeholderTextColor={t.muted}
            accessibilityLabel="Password"
            onSubmitEditing={mode === 'signIn' ? onSubmit : undefined}
          />

          {mode === 'signUp' ? (
            <>
              <Text style={[styles.label, { color: t.muted }]}>CONFIRM PASSWORD</Text>
              <TextInput
                value={confirm}
                onChangeText={setConfirm}
                style={inputStyle}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                placeholderTextColor={t.muted}
                accessibilityLabel="Confirm password"
                onSubmitEditing={onSubmit}
              />
            </>
          ) : null}

          {errors.length > 0 ? (
            <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ gap: 4 }}>
              {errors.map(e => (
                <Text key={e} style={{ color: t.danger }}>• {e}</Text>
              ))}
            </View>
          ) : null}

          {busy ? (
            <ActivityIndicator color={t.accent} style={{ minHeight: 44, marginTop: spacing.md }} accessibilityLabel="Signing in" />
          ) : (
            <Button label={mode === 'signIn' ? 'Sign in' : 'Create account'} onPress={onSubmit} style={{ marginTop: spacing.md }} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Shown when .env is missing: explains what to set up instead of a login form that can never work. */
export function SetupNeededScreen({ problem }: { problem: string }) {
  const t = useTheme();
  return (
    <SafeAreaView style={[styles.center, { backgroundColor: t.background }]}>
      <Text style={[styles.logo, { color: t.accent }]}>CineShelf</Text>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }}>Server not configured</Text>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>
        {problem} Copy .env.example to .env, set API_URL to your CineShelf server, then restart Metro with a cleared cache.
      </Text>
    </SafeAreaView>
  );
}

export function LoadingScreen() {
  const t = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: t.background }]}>
      <ActivityIndicator color={t.accent} size="large" accessibilityLabel="Loading" />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, paddingTop: 64 },
  logo: { fontSize: 34, fontWeight: '800', textAlign: 'center' },
  logoMark: { alignSelf: 'center', width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm, transform: [{ rotate: '-6deg' }] },
  subtitle: { fontSize: 15, textAlign: 'center', marginBottom: spacing.md },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: spacing.md },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 16, minHeight: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
});
