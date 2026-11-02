import React from 'react';
import { StatusBar, Text, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { RootStackParamList, TabParamList } from './navigation/types';
import { AddMovieScreen } from './screens/AddMovieScreen';
import { GenresScreen } from './screens/GenresScreen';
import { AddButton, LibraryScreen } from './screens/LibraryScreen';
import { MovieDetailScreen } from './screens/MovieDetailScreen';
import { SearchScreen } from './screens/SearchScreen';
import { useTheme } from './ui/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const tabIcon = (glyph: string) => ({ color }: { color: string }) => (
  <Text style={{ color, fontSize: 20 }} accessibilityElementsHidden>
    {glyph}
  </Text>
);

function Tabs() {
  const t = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        headerRight: () => <AddButton />,
      }}>
      <Tab.Screen name="Library" component={LibraryScreen} options={{ title: 'My movies', tabBarIcon: tabIcon('▤') }} />
      <Tab.Screen name="Search" component={SearchScreen} options={{ tabBarIcon: tabIcon('⌕') }} />
      <Tab.Screen name="Genres" component={GenresScreen} options={{ title: 'Genres & stats', tabBarIcon: tabIcon('◔') }} />
    </Tab.Navigator>
  );
}

// Deep links: cineshelf://movie/seed-006 opens Inception's detail screen.
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['cineshelf://'],
  config: {
    screens: {
      Tabs: { screens: { Library: 'library', Search: 'search', Genres: 'genres' } },
      MovieDetail: 'movie/:movieId',
      AddMovie: 'add',
    },
  },
};

export default function App() {
  const scheme = useColorScheme();
  const t = useTheme();
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <NavigationContainer
        linking={linking}
        theme={{ ...navTheme, colors: { ...navTheme.colors, primary: t.accent, background: t.background, card: t.surface, text: t.text, border: t.border } }}>
        <Stack.Navigator>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <Stack.Screen name="MovieDetail" component={MovieDetailScreen} options={{ title: '' }} />
          <Stack.Screen name="AddMovie" component={AddMovieScreen} options={{ title: 'Add a movie', presentation: 'modal' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
