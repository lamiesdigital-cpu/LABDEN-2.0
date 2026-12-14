// ESLint con las reglas de TypeScript que usan tipos (ADR-0001 §E).
import tseslint from 'typescript-eslint';

/**
 * Capa de datos (estilo, regla 3; plan de P4, sección 5): solo el envoltorio y el grupo de `apps/api/src/datos/` hablan
 * con `pg`; los repositorios reciben el ejecutor. Solo el envoltorio fija la sesión con `set_config`. Las rutas con
 * permiso no devuelven respuestas en flujo, que correrían después del COMMIT (revisor-seguridad, ronda 1 del plan).
 * `db/`, `scripts/` y `pruebas/` quedan fuera: son herramientas de administración y de prueba.
 */
// Cualquier forma de fijar la sesión o de cambiar de cuenta en un texto SQL, sin importar mayúsculas: set_config,
// SET [LOCAL|SESSION] app.sesion, SET ROLE y SET SESSION AUTHORIZATION (revisor-seguridad, ronda 1 de P4, menor 3).
const SQL_DE_SESION = String.raw`/set_config|app\.sesion|\bset\s+(local\s+|session\s+)?(role|session\s+authorization)\b/i`;
const restriccionesDeSesion = (quien) => [
  {
    selector: `Literal[value=${SQL_DE_SESION}]`,
    message: `Solo ${quien} fija la sesión o cambia de cuenta (ADR-0002 C1).`,
  },
  {
    selector: `TemplateElement[value.raw=${SQL_DE_SESION}]`,
    message: `Solo ${quien} fija la sesión o cambia de cuenta (ADR-0002 C1).`,
  },
];
// `no-restricted-imports` no mira `import()` ni `require()`.
const sinPgDinamico = [
  {
    selector: 'ImportExpression[source.value=/^pg($|\\/|-)/]',
    message: 'Solo la carpeta datos/ de cada servicio habla con la base.',
  },
  {
    selector: "CallExpression[callee.name='require'][arguments.0.value=/^pg($|\\/|-)/]",
    message: 'Solo la carpeta datos/ de cada servicio habla con la base.',
  },
];

// La API no nombra la conexión ni la clave de `labden_auth`, y el servicio de inicio de sesión no nombra las de
// `labden_app` (ADR-0002 condición 2; plan de P5, T2 y prueba 8).
const nombrar = (nombres, mensaje) =>
  nombres.flatMap((n) => [
    { selector: `Literal[value=/${n}/]`, message: mensaje },
    { selector: `TemplateElement[value.raw=/${n}/]`, message: mensaje },
    { selector: `MemberExpression[property.name=/${n}/]`, message: mensaje },
  ]);
const nombresDeAuth = nombrar(
  ['LABDEN_BD_AUTH_URL', 'LABDEN_CLAVE_AUTH'],
  'La API no tiene la clave de labden_auth (ADR-0002).',
);
const nombresDeApp = nombrar(
  ['LABDEN_BD_APP_URL', 'LABDEN_CLAVE_APP'],
  'El servicio de inicio de sesión no usa labden_app.',
);
const importarPg = (quien) => ({
  'no-restricted-imports': [
    'error',
    {
      paths: [
        { name: 'pg', message: `Solo ${quien} habla con la base: usa el ejecutor de la petición.` },
        { name: 'hono/streaming', message: 'Sin respuestas en flujo: correrían fuera de la transacción.' },
      ],
      patterns: [{ group: ['pg/*', 'pg-*'], message: `Solo ${quien} habla con la base.` }],
    },
  ],
});

export const reglasDeCapaDeDatos = [
  {
    files: ['apps/**/*.ts', 'apps/**/*.tsx', 'packages/**/*.ts'],
    ignores: ['apps/api/src/datos/**', 'apps/auth/src/datos/**'],
    rules: {
      ...importarPg('la carpeta datos/ de cada servicio'),
      'no-restricted-syntax': [
        'error',
        ...restriccionesDeSesion('el envoltorio de la carpeta datos/'),
        ...sinPgDinamico,
      ],
    },
  },
  {
    files: ['apps/api/**/*.ts'],
    ignores: ['apps/api/src/datos/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restriccionesDeSesion('el envoltorio de la carpeta datos/'),
        ...sinPgDinamico,
        ...nombresDeAuth,
      ],
    },
  },
  {
    files: ['apps/api/src/datos/**/*.ts'],
    ignores: ['apps/api/src/datos/con-sesion.ts', 'apps/api/src/datos/**/*.prueba.ts'],
    rules: { 'no-restricted-syntax': ['error', ...restriccionesDeSesion('con-sesion.ts'), ...nombresDeAuth] },
  },
  {
    files: ['apps/api/src/datos/con-sesion.ts'],
    rules: { 'no-restricted-syntax': ['error', ...nombresDeAuth] },
  },
  {
    files: ['apps/auth/**/*.ts'],
    ignores: ['apps/auth/src/datos/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restriccionesDeSesion('el envoltorio de la carpeta datos/'),
        ...sinPgDinamico,
        ...nombresDeApp,
      ],
    },
  },
  {
    files: ['apps/auth/src/datos/**/*.ts'],
    ignores: ['apps/auth/src/datos/transaccion.ts', 'apps/auth/src/datos/**/*.prueba.ts'],
    rules: { 'no-restricted-syntax': ['error', ...restriccionesDeSesion('transaccion.ts'), ...nombresDeApp] },
  },
  {
    files: ['apps/auth/src/datos/transaccion.ts'],
    rules: { 'no-restricted-syntax': ['error', ...nombresDeApp] },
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
