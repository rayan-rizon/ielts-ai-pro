import js from '@eslint/js';
import { fixupPluginRules } from '@eslint/compat';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-plugin-prettier';
import prettierConfig from 'eslint-config-prettier';

export default [
  {
    ignores: [
      'dist',
      'scripts',
      'tailwind.config.js',
      'vite.config.js',
      'postcss.config.js',
      '.vercel',
      'print_specific.js',
    ],
  },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.jest, // Add Jest/Vitest globals
        vi: 'readonly', // Vitest mock
      },
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: '19.3' } },
    plugins: {
      // No release supports ESLint 10 yet; this restores the APIs it still calls.
      react: fixupPluginRules(react),
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      prettier: prettier,
    },
    // Combine rules: recommended JS + React + Prettier
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      // v7's recommended set adds React Compiler rules; this app does not use the compiler.
      'react-hooks/exhaustive-deps': 'warn',
      ...prettierConfig.rules, // Disable conflicting ESLint rules

      'prettier/prettier': 'warn', // formatting issues as warnings

      'react/jsx-no-target-blank': 'off',
      'react/prop-types': 'off',
      'react/no-unescaped-entities': 'off',
      // Allow styled-jsx and shadcn patterns
      'react/no-unknown-property': [
        'error',
        {
          ignore: [
            'jsx',
            'global',
            'cmdk-input-wrapper',
            'cmdk-group',
            'cmdk-item',
            'toast-close',
            'toast-title',
            'toast-description',
            'toast-action',
          ],
        },
      ],
      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_|^React$',
        },
      ],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }], // Allow info too for now
      'no-empty': 'warn', // Downgrade to warning
      'no-case-declarations': 'warn', // Downgrade to warning
      'no-useless-escape': 'warn', // Downgrade to warning
      'no-useless-assignment': 'warn', // New in ESLint 10
      'preserve-caught-error': 'warn', // New in ESLint 10
      'react-hooks/rules-of-hooks': 'warn', // Downgrade to warning (complex issues to fix)
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  // Test infrastructure reads Node APIs even when unit tests live under src/.
  {
    files: ['tests/**/*.{js,jsx}', 'src/__tests__/**/*.{js,jsx}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
];
