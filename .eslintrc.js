// ESLint: React Native's recommended rules, plus a few project decisions (explained below).
module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['node_modules/', 'android/', 'ios/', 'coverage/', 'server/data/'],
  rules: {
    // `void promise()` marks a promise we deliberately don't await (fire-and-forget event handlers).
    'no-void': 'off',
    // `const { [key]: _removed, ...rest } = obj` is how we drop a key immutably.
    '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
  },
  overrides: [
    {
      // Node scripts written as ES modules.
      files: ['*.mjs'],
      parserOptions: { sourceType: 'module', ecmaVersion: 2022 },
      env: { node: true },
    },
  ],
};
