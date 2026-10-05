// import js from "@eslint/js";
// import globals from "globals";
// import tseslint from "typescript-eslint";
// import { defineConfig } from "eslint/config";

// export default defineConfig([
//   { files: ["**/*.{js,mjs,cjs,ts,mts,cts}"], plugins: { js }, extends: ["js/recommended"], languageOptions: { globals: {...globals.browser, ...globals.node} } },
//   tseslint.configs.recommended,
// ])

// -----------------------------------------------------------------------------

// import js from '@eslint/js'
// import stylistic from '@stylistic/eslint-plugin'
// import tseslint from 'typescript-eslint'

// export default tseslint.config(
//   js.configs.recommended,
//   ...tseslint.configs.recommended,
//   {
//     plugins: {
//       '@stylistic': stylistic,
//     },

//     rules: {
//       '@stylistic/semi': ['error', 'never'],

//       'array-bracket-newline': [
//         'error',
//         'consistent',
//       ],
//       'array-bracket-spacing': [
//         'error',
//         'never',
//       ],
//       'array-element-newline': [
//         'error',
//         'consistent',
//       ],
//       'arrow-spacing': ['error', { before: true, after: true }],
//       'brace-style': 'error',
//       'comma-dangle': [
//         'error',
//         'always-multiline',
//       ],
//       'comma-spacing': 'error',
//       'eol-last': 'error',
//       'indent': [
//         'error',
//         2,
//         {
//           SwitchCase: 1,
//           FunctionDeclaration: {
//             parameters: 'first',
//           },
//         },
//       ],
//       'key-spacing': 'error',
//       'no-multiple-empty-lines': [
//         'error',
//         {
//           max: 1,
//           maxEOF: 0,
//           maxBOF: 0,
//         },
//       ],
//       'no-multi-spaces': 'error',
//       'object-curly-spacing': [
//         'error',
//         'always',
//       ],
//       'padded-blocks': [
//         'error',
//         'never',
//       ],
//       'padding-line-between-statements': [
//         'error',
//         {
//           blankLine: 'never',
//           prev: 'import',
//           next: 'import',
//         },
//       ],
//       'quotes': [
//         'error',
//         'single',
//       ],
//       'sort-imports': 'error',
//       'space-infix-ops': 'error',
//       'space-before-blocks': 'error',
//       'space-in-parens': 'error',
//     },
//   },
// )

import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import globals from 'globals'

export default defineConfig(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['examples.mjs'],
    languageOptions: {
      globals: globals.node,
    },
  },

  stylistic.configs.customize({
    indent: 2,
    semi: false,
    quotes: 'single',
    commaDangle: 'always-multiline',
    jsx: false,
    arrowParens: true,
    braceStyle: '1tbs',
  }),
)
