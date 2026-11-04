module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // Exposes SUPABASE_URL / SUPABASE_ANON_KEY from the git-ignored .env as `import ... from '@env'`.
    ['module:react-native-dotenv', { moduleName: '@env', path: '.env', safe: false, allowUndefined: true }],
  ],
};
