import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/dist-web/**', '**/.expo/**', '**/next-env.d.ts', 'apps/mobile/*.config.js', 'apps/mobile/plugins/**', 'apps/mobile/ios/**', 'apps/mobile/android/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Regla 4: ningún código de IA, de usuaria ni de reglas toca `compliance`.
    files: ['packages/**/*.ts', 'apps/mobile/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['**/compliance', '**/compliance/**'], message: 'compliance está segregado: solo la ruta de demo de la consola.' }] }],
      'no-restricted-syntax': ['error', { selector: "TemplateElement[value.raw=/compliance\\s*\\./i], Literal[value=/compliance\\s*\\./i]", message: 'Nadie en packages/ ni en la app consulta el esquema compliance.' }],
    },
  },
);
