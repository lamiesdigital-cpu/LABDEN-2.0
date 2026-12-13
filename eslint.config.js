// ESLint con las reglas de TypeScript que usan tipos (ADR-0001 §E).
import tseslint from 'typescript-eslint';

/**
 * Capa de datos (estilo, regla 3; plan de P4, sección 5): solo el envoltorio y el grupo de `apps/api/src/datos/` hablan
 * con `pg`; los repositorios reciben el ejecutor. Solo el envoltorio fija la sesión con `set_config`. Las rutas con
 * permiso no devuelven respuestas en flujo, que correrían después del COMMIT (revisor-seguridad, ronda 1 del plan).
 * `db/`, `scripts/` y `pruebas/` quedan fuera: son herramientas de administración y de prueba.
 */
export const reglasDeCapaDeDatos = [
  {
    files: ['apps/**/*.ts', 'apps/**/*.tsx', 'packages/**/*.ts'],
    ignores: ['apps/api/src/datos/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Solo apps/api/src/datos/ habla con la base: usa el ejecutor de la petición.' },
            { name: 'hono/streaming', message: 'Sin respuestas en flujo: correrían fuera de la transacción.' },
          ],
          patterns: [{ group: ['pg/*', 'pg-*'], message: 'Solo apps/api/src/datos/ habla con la base.' }],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/set_config/]',
          message: 'Solo el envoltorio de apps/api/src/datos/ fija la sesión (ADR-0002 C1).',
        },
        {
          selector: 'TemplateElement[value.raw=/set_config/]',
          message: 'Solo el envoltorio de apps/api/src/datos/ fija la sesión (ADR-0002 C1).',
        },
      ],
    },
  },
  {
    files: ['apps/api/src/datos/**/*.ts'],
    ignores: ['apps/api/src/datos/con-sesion.ts', 'apps/api/src/datos/**/*.prueba.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/set_config/]',
          message: 'Solo con-sesion.ts fija la sesión (ADR-0002 C1).',
        },
        {
          selector: 'TemplateElement[value.raw=/set_config/]',
          message: 'Solo con-sesion.ts fija la sesión (ADR-0002 C1).',
        },
      ],
    },
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      'apps/web/.next/**',
      'apps/web/next-env.d.ts',
      'opcionales/**',
      'pruebas/plantillas/**',
      'pruebas/poc/**',
      'scripts/kit/**',
      '.claude/**',
      'test-results/**',
    ],
  },
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      'no-console': ['error', { allow: ['error', 'warn', 'info'] }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  ...reglasDeCapaDeDatos,
  { files: ['**/*.mjs', 'eslint.config.js'], ...tseslint.configs.disableTypeChecked },
);
