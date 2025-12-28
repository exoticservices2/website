module.exports = {
  ignores: ['node_modules/**', 'coverage/**', '*.bak', 'server.log'],
  languageOptions: {
    ecmaVersion: 2021,
    sourceType: 'script'
  },
  rules: {
    'no-unused-vars': ['warn'],
    'no-console': 'off'
  }
};
