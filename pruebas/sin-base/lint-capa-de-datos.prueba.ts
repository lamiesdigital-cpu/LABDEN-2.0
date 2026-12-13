// La regla de lint de la capa de datos (plan de P4, sección 5; prueba 17; estilo, regla 3): `pg` y `set_config` solo en
// el envoltorio de apps/api/src/datos/. Se prueba con la configuración real (`reglasDeCapaDeDatos`), sin tipos.
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

// eslint.config.js es JavaScript sin tipos: se importa con su forma declarada.
const ruta = new URL('../../eslint.config.js', import.meta.url).href;
const { reglasDeCapaDeDatos } = (await import(ruta)) as { reglasDeCapaDeDatos: Linter.Config[] };

const eslint = new ESLint({
  cwd: process.cwd(),
  overrideConfigFile: true,
  overrideConfig: [{ files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } }, ...reglasDeCapaDeDatos],
});

async function reglas(codigo: string, archivo: string): Promise<string[]> {
  const [r] = await eslint.lintText(codigo, { filePath: archivo });
  return (r?.messages ?? []).map((m) => m.ruleId ?? 'sin-regla');
}

describe('prueba 17: regla de lint de la capa de datos', () => {
  it('estilo regla 3 rechaza importar pg desde una ruta, un repositorio o un paquete', async () => {
    for (const archivo of [
      'apps/api/src/rutas/ordenes.rutas.ts',
      'apps/api/src/sesion/x.repositorio.ts',
      'packages/servidor/src/x.ts',
    ]) {
      expect(await reglas("import pg from 'pg';\nexport const x = pg;\n", archivo), archivo).toContain(
        'no-restricted-imports',
      );
    }
  });

  it('ADR-0002 C1 rechaza set_config fuera del envoltorio, también en datos/', async () => {
    const codigo = 'export const q = "SELECT set_config(\'app.sesion\', $1, true)";\n';
    expect(await reglas(codigo, 'apps/api/src/sesion/x.ts')).toContain('no-restricted-syntax');
    expect(await reglas(codigo, 'apps/api/src/datos/grupo.ts')).toContain('no-restricted-syntax');
    expect(await reglas('export const q = `SELECT set_config(${"x"})`;\n', 'apps/api/src/x.ts')).toContain(
      'no-restricted-syntax',
    );
  });

  it('ADR-0002 C1 rechaza otras formas de fijar la sesión o cambiar de cuenta, y pg dinámico', async () => {
    const casos = [
      'export const q = "SELECT SET_CONFIG(\'app.sesion\', $1, true)";\n',
      'export const q = "SET app.sesion = \'x\'";\n',
      'export const q = "SET LOCAL ROLE labden_dueno";\n',
      'export const q = "set session authorization postgres";\n',
      "export const m = await import('pg');\n",
      "export const m = require('pg-pool');\n",
    ];
    for (const codigo of casos) {
      expect(await reglas(codigo, 'apps/api/src/sesion/x.ts'), codigo).toContain('no-restricted-syntax');
    }
    expect(await reglas('export const q = "SELECT nombre FROM labden.laboratorios";\n', 'apps/api/src/x.ts')).toEqual(
      [],
    );
  });

  it('rechaza las respuestas en flujo', async () => {
    expect(
      await reglas("import { stream } from 'hono/streaming';\nexport { stream };\n", 'apps/api/src/x.ts'),
    ).toContain('no-restricted-imports');
  });

  it('el envoltorio sí puede importar pg y fijar la sesión', async () => {
    const codigo =
      "import pg from 'pg';\nexport const x = pg;\nexport const q = \"SELECT set_config('app.sesion', $1, true)\";\n";
    expect(await reglas(codigo, 'apps/api/src/datos/con-sesion.ts')).toEqual([]);
  });
});
