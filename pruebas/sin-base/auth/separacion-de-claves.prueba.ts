// Prueba 8 del plan de P5, parte sin base (ADR-0002 condición 2; plan general P5; T2): la API no tiene la clave de
// `labden_auth`. Su configuración rechaza las variables de esa cuenta, ninguna llega al objeto de configuración, y la
// regla de lint impide nombrarlas en apps/api/** (y, al revés, las de `labden_app` en apps/auth/**).
import { randomBytes } from 'node:crypto';
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import { ErrorDeConfiguracion } from '@labden/config';
import { cargarConfiguracionApi } from '../../../apps/api/src/aplicacion.ts';

const ruta = new URL('../../../eslint.config.js', import.meta.url).href;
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

const API = {
  LABDEN_ORIGEN: 'http://localhost:3000',
  LABDEN_SECRETO_ANTIFALSIFICACION: randomBytes(32).toString('base64url'),
  LABDEN_BD_APP_URL: 'postgres://labden_app:clave@127.0.0.1:5432/labden',
  LABDEN_ENTORNO: 'local',
};

describe('prueba 8: la API no tiene la clave de labden_auth', () => {
  it('ADR-0002 condición 2 la configuración de la API rechaza toda variable de labden_auth', () => {
    for (const variable of ['LABDEN_BD_AUTH_URL', 'LABDEN_CLAVE_AUTH', 'LABDEN_SECRETO_FRENO']) {
      const valor = 'postgres://labden_auth:secreto-que-no-sale@127.0.0.1/labden';
      let mensaje = '';
      try {
        cargarConfiguracionApi({ ...API, [variable]: valor });
      } catch (e) {
        expect(e).toBeInstanceOf(ErrorDeConfiguracion);
        mensaje = (e as Error).message;
      }
      expect(mensaje, variable).toContain(variable);
      expect(mensaje).not.toContain('secreto-que-no-sale');
    }
  });

  it('ADR-0002 condición 2 una variable desconocida no llega a ningún objeto de configuración', () => {
    const config = cargarConfiguracionApi({ ...API, LABDEN_AUTH_LO_QUE_SEA: 'x', OTRA_VARIABLE: 'y' });
    const texto = JSON.stringify(config);
    expect(Object.keys(config).filter((k) => /AUTH/i.test(k))).toEqual([]);
    expect(texto).not.toContain('LABDEN_AUTH_LO_QUE_SEA');
    expect(texto).not.toContain('OTRA_VARIABLE');
  });

  it('plan P5 T2 el lint rechaza nombrar la conexión o la clave de labden_auth en apps/api/**', async () => {
    for (const nombre of ['LABDEN_BD_AUTH_URL', 'LABDEN_CLAVE_AUTH']) {
      const codigo = `export const v = process.env['${nombre}'];\n`;
      expect(await reglas(codigo, 'apps/api/src/sesion/x.ts'), nombre).toContain('no-restricted-syntax');
    }
    expect(await reglas('export const v = `${"LABDEN_BD_AUTH"}_URL`;\n', 'apps/api/src/x.ts')).toEqual([]);
  });

  it('plan P5 T2 el lint rechaza nombrar la conexión o la clave de labden_app en apps/auth/**', async () => {
    for (const nombre of ['LABDEN_BD_APP_URL', 'LABDEN_CLAVE_APP']) {
      const codigo = `export const v = process.env['${nombre}'];\n`;
      expect(await reglas(codigo, 'apps/auth/src/sesion/x.ts'), nombre).toContain('no-restricted-syntax');
    }
  });

  it('plan P5 T2 en apps/auth solo datos/ importa pg y solo su envoltorio fija la sesión', async () => {
    const pg = "import pg from 'pg';\nexport const x = pg;\n";
    expect(await reglas(pg, 'apps/auth/src/datos/grupo.ts')).toEqual([]);
    expect(await reglas(pg, 'apps/auth/src/sesion/sesion.repositorio.ts')).toContain('no-restricted-imports');
    const fijar = 'export const q = "SELECT set_config(\'app.sesion\', $1, true)";\n';
    expect(await reglas(fijar, 'apps/auth/src/datos/transaccion.ts')).toEqual([]);
    expect(await reglas(fijar, 'apps/auth/src/datos/grupo.ts')).toContain('no-restricted-syntax');
    expect(await reglas(fijar, 'apps/auth/src/sesion/x.ts')).toContain('no-restricted-syntax');
  });
});
