// Dos proyectos separados por carpeta (plan de los cimientos, P1):
// - sin-base: el código de apps y packages y pruebas/sin-base; corre en cada PR.
// - con-base: pruebas/con-base; corre solo con el arnés aislado (scripts/arnes-aislado.mjs), que levanta una base
//   desechable y falla la corrida si alguna prueba se omite.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'sin-base',
          include: ['apps/**/src/**/*.prueba.ts', 'packages/**/src/**/*.prueba.ts', 'pruebas/sin-base/**/*.prueba.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'con-base',
          include: ['pruebas/con-base/**/*.prueba.ts'],
          environment: 'node',
          fileParallelism: false,
          // Crea las cuentas y las dos bases plantilla una sola vez por corrida (pruebas/con-base/apoyo/global.ts).
          globalSetup: ['pruebas/con-base/apoyo/global.ts'],
          // El arranque del contenedor y las plantillas toman unos segundos; cada prueba con base tiene más margen.
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
