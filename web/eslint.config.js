// eslint.config.js – the lint rules (npm run lint). ESLint flags likely mistakes, such as unused
// or undefined variables, before the code runs. CI runs it on every push.
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
 
export default defineConfig([
  // Don't check the built website.
  globalIgnores(['dist']),
  {
    // Every JS and JSX file: the standard rules, React's hook rules, and the rules Vite's
    // live reload needs.
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      // Browser names like window and fetch are known, and JSX is allowed.
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // Test files: also know Jest's names (describe, test, expect), so they aren't flagged as undefined.
    files: ['**/*.test.js'],
    languageOptions: {globals: globals.jest},
  },
])