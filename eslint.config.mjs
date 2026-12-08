// @ts-check
import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },

  js.configs.recommended,
  tseslint.configs.recommended,

  {
    files: ['**/*.{ts,js,mjs}'],
    plugins: { '@stylistic': stylistic },
    rules: {
      // Sem ponto e vírgula
      '@stylistic/semi': ['error', 'never'],
      // Também nos tipos: { a: string \n b: number } sem ; nem ,
      '@stylistic/member-delimiter-style': ['error', {
        multiline: { delimiter: 'none' },
        singleline: { delimiter: 'comma', requireLast: false },
      }],
      // Aspas simples. Aspas duplas só quando o texto tem aspas simples dentro
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],

      // Regras do guia
      '@typescript-eslint/no-explicit-any': 'error',
      'max-params': ['error', 3],
      'no-console': 'warn',
    },
  },
)