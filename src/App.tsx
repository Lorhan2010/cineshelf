// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: @react-navigation/bottom-tabs (MIT); @react-navigation/native (MIT); @react-navigation/native-stack (MIT); react (MIT); react-native (MIT); react-native-safe-area-context (MIT).
import React, { useEffect } from 'react';
import { StatusBar, Text, View, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from './auth/useAuth';
import { linkLocalFilms } from './catalog/catalogApi';
import { initials } from './profile/profileLogic';
import { useProfile } from './profile/useProfile';
import type { RootStackParamList, TabParamList } from './navigation/types';
import { AccountSecurityScreen } from './screens/AccountSecurityScreen';
import { AddMovieScreen } from './screens/AddMovieScreen';
import { AuthScreen, LoadingScreen, SetupNeededScreen } from './screens/AuthScreen';
import { GenresScreen } from './screens/GenresScreen';
import { AddButton, LibraryScreen } from './screens/LibraryScreen';
import { MovieDetailScreen } from './screens/MovieDetailScreen';
import { ProfileScreen, useAvatarSource } from './screens/ProfileScreen';
import { SearchScreen } from './screens/SearchScreen';
import { useAllMovies, useCollection } from './store/useCollection';
import { CinemaRun } from './ui/CinemaRun';
import { Avatar } from './ui/components';
import { useTheme } from './ui/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const tabIcon = (glyph: string) => ({ color }: { color: string }) => (
  <Text style={{ color, fontSize: 20 }} accessibilityElementsHidden>
    {glyph}
  </Text>
);

// Created once at module level (not during render), so React keeps these subtrees between renders.
const SearchIcon = tabIcon('⌕');
const LibraryIcon = tabIcon('▤');
const StatsIcon = tabIcon('◔');
const renderHeaderRight = () => <AddButton />;
/** The run-to-the-cinema strip sits just above the tab bar on every tab. */
const renderTabBar = (props: BottomTabBarProps) => (
  <View>
    <CinemaRun />
    <BottomTabBar {...props} />
  </View>
);

/** Profile tab icon: your photo (or initials), ringed in the accent color when the tab is active. */
function ProfileTabIcon({ focused }: { focused: boolean }) {
  const t = useTheme();
  const profile = useProfile(s => s.profile);
  const email = useAuth(s => s.email) ?? '';
  const source = useAvatarSource(profile);
  return (
    <View style={{ padding: 2, borderRadius: 16, borderWidth: 2, borderColor: focused ? t.accent : 'transparent' }} accessibilityElementsHidden>
      <Avatar size={24} initials={initials(profile?.displayName ?? '', profile?.email ?? email)} source={source} />
    </View>
  );
}

/** Finds catalog posters for built-in films, your own films, and saved copies still missing one. */
function useLinkLocalFilms() {
  const movies = useAllMovies();
  useEffect(() => {
    const id = setTimeout(() => void linkLocalFilms(movies, film => useCollection.getState().refreshFilm(film)), 800);
    return () => clearTimeout(id);
  }, [movies]);
}

function Tabs() {
  const t = useTheme();
  useLinkLocalFilms();
  return (
    <Tab.Navigator
      // Tab order (left → right): Profile, Search, My movies, Stats. The app still opens on
      // My movies, and Android's back button returns there rather than to the left-most tab.
      initialRouteName="Library"
      backBehavior="initialRoute"
      tabBar={renderTabBar}
      screenOptions={{
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        headerRight: renderHeaderRight,
      }}>
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ headerShown: false, tabBarIcon: ProfileTabIcon }} />
      <Tab.Screen name="Search" component={SearchScreen} options={{ tabBarIcon: SearchIcon }} />
      <Tab.Screen name="Library" component={LibraryScreen} options={{ title: 'My movies', tabBarIcon: LibraryIcon }} />
      <Tab.Screen name="Genres" component={GenresScreen} options={{ title: 'Genres & stats', tabBarLabel: 'Stats', tabBarIcon: StatsIcon }} />
    </Tab.Navigator>
  );
}

// Deep links: cineshelf://movie/seed-006 opens Inception's detail screen.
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['cineshelf://'],
  config: {
    screens: {
      Tabs: { screens: { Library: 'library', Search: 'search', Genres: 'genres', Profile: 'profile' } },
      MovieDetail: 'movie/:movieId',
      AddMovie: 'add',
    },
  },
};

export default function App() {
  const scheme = useColorScheme();
  const t = useTheme();
  const status = useAuth(s => s.status);
  const setupProblem = useAuth(s => s.setupProblem);
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;

  let body: React.ReactNode;
  if (status === 'loading') body = <LoadingScreen />;
  else if (status === 'misconfigured') body = <SetupNeededScreen problem={setupProblem ?? ''} />;
  else {
    // One NavigationContainer for both states (React Navigation's auth-flow pattern). While signed
    // out the stack only defines SignIn, so no screen with your lists exists and deep links can't reach one.
    body = (
      <NavigationContainer
        linking={linking}
        theme={{ ...navTheme, colors: { ...navTheme.colors, primary: t.accent, background: t.background, card: t.surface, text: t.text, border: t.border } }}>
        <Stack.Navigator>
          {status === 'signedIn' ? (
            <>
              <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
              <Stack.Screen name="MovieDetail" component={MovieDetailScreen} options={{ title: '' }} />
              <Stack.Screen name="AddMovie" component={AddMovieScreen} options={{ title: 'Add a movie', presentation: 'modal' }} />
              <Stack.Screen name="AccountSecurity" component={AccountSecurityScreen} options={{ title: 'Account & security' }} />
            </>
          ) : (
            <Stack.Screen name="SignIn" component={AuthScreen} options={{ headerShown: false, animationTypeForReplace: 'pop' }} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      {body}
    </SafeAreaProvider>
  );
}
