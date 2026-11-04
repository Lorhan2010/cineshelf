// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/native-stack (MIT).
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootStackParamList = {
  SignIn: undefined;
  Tabs: undefined;
  MovieDetail: { movieId: string };
  AddMovie: { title?: string } | undefined;
  AccountSecurity: undefined;
};

export type TabParamList = {
  Library: undefined;
  Search: undefined;
  Genres: undefined;
  Profile: undefined;
};

export type RootNav = NativeStackNavigationProp<RootStackParamList>;
