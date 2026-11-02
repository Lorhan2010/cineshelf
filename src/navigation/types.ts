import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Tabs: undefined;
  MovieDetail: { movieId: string };
  AddMovie: { title?: string } | undefined;
};

export type TabParamList = {
  Library: undefined;
  Search: undefined;
  Genres: undefined;
};

export type RootNav = NativeStackNavigationProp<RootStackParamList>;
