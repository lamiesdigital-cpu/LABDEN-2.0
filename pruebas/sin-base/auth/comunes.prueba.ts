// Lista local de contraseñas comunes (GEN-034; ADR-0005). Decisión de David (2026-12-14 y 2026-12-15): SecLists
// filtrada a 15 caracteres o más, más las variantes en español, generada por un guion del repo con versión fija y
// huella, licencia y fuente en el encabezado, sin descargar nada en tiempo de ejecución y sin las entradas con «@».
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTRASENAS_COMUNES, FUENTE_COMUNES } from '../../../apps/auth/src/contrasenas/comunes.ts';
import { cumpleFiltro, filtrarComunes } from '../../../apps/auth/src/contrasenas/filtro-comunes.logica.ts';

const ARCHIVO = new URL('../../../apps/auth/src/contrasenas/comunes.ts', import.meta.url);

// La misma versión de gitleaks que fija el CI (.github/workflows/ci.yml), con sus reglas de fábrica y ninguna
// excepción (David, 2026-12-15: no se toca .gitleaks.toml). Si el binario local no es esa versión, se usa la imagen.
const VERSION_GITLEAKS = '8.30.1';
const IMAGEN_GITLEAKS =
  'ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f';

function binarioLocalFijado(): boolean {
  const r = spawnSync('gitleaks', ['version'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() === VERSION_GITLEAKS;
}

/** Hallazgos de gitleaks sobre comunes.ts, solo con las reglas de fábrica. */
function hallazgosGitleaks(): unknown[] {
  const carpeta = mkdtempSync(join(tmpdir(), 'labden-gitleaks-'));
  try {
    writeFileSync(join(carpeta, 'sin-excepciones.toml'), '[extend]\nuseDefault = true\n');
    writeFileSync(join(carpeta, 'comunes.ts'), readFileSync(ARCHIVO));
    const argumentos = ['dir', '--no-banner', '--redact', '--exit-code', '0', '--report-format', 'json'];
    if (binarioLocalFijado()) {
      execFileSync(
        'gitleaks',
        [
          ...argumentos,
          '--config',
          join(carpeta, 'sin-excepciones.toml'),
          '--report-path',
          join(carpeta, 'informe.json'),
          join(carpeta, 'comunes.ts'),
        ],
        { stdio: 'ignore' },
      );
    } else {
      execFileSync(
        'docker',
        [
          'run',
          '--rm',
          // El contenedor corre con el usuario de la prueba: así lee y escribe la carpeta temporal (0700) también en el
          // CI de Linux, donde el usuario de la imagen no es su dueño (duda del revisor-spec, 2026-12-15).
          ...(process.getuid && process.getgid
            ? ['--user', `${String(process.getuid())}:${String(process.getgid())}`]
            : []),
          '-v',
          `${carpeta}:/trabajo`,
          IMAGEN_GITLEAKS,
          ...argumentos,
          '--config',
          '/trabajo/sin-excepciones.toml',
          '--report-path',
          '/trabajo/informe.json',
          '/trabajo/comunes.ts',
        ],
        { stdio: 'ignore' },
      );
    }
    return JSON.parse(readFileSync(join(carpeta, 'informe.json'), 'utf8')) as unknown[];
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

describe('GEN-034 lista de comunes generada', () => {
  it('declara fuente, versión fija, licencia y huellas, y el encabezado las repite', () => {
    expect(FUENTE_COMUNES.repositorio).toBe('https://github.com/danielmiessler/SecLists');
    expect(FUENTE_COMUNES.version).toBe('2026.2');
    expect(FUENTE_COMUNES.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(FUENTE_COMUNES.licencia).toBe('MIT');
    expect(FUENTE_COMUNES.archivos.length).toBeGreaterThanOrEqual(2);
    const texto = readFileSync(ARCHIVO, 'utf8');
    const encabezado = texto.slice(0, texto.indexOf('export '));
    for (const dato of [FUENTE_COMUNES.repositorio, FUENTE_COMUNES.version, FUENTE_COMUNES.commit, 'MIT']) {
      expect(encabezado).toContain(dato);
    }
    for (const archivo of [...FUENTE_COMUNES.archivos, FUENTE_COMUNES.archivoLicencia]) {
      expect(archivo.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(encabezado).toContain(archivo.sha256);
      expect(encabezado).toContain(archivo.ruta);
    }
    expect(encabezado).toMatch(/no se descarga nada en tiempo de ejecución/i);
  });

  it('trae la lista filtrada completa, no la semilla escrita a mano', () => {
    expect(CONTRASENAS_COMUNES.size).toBeGreaterThan(15_000);
    expect(CONTRASENAS_COMUNES.has('1qaz2wsx3edc4rfv')).toBe(true);
  });

  it('incluye las variantes en español', () => {
    expect(CONTRASENAS_COMUNES.has('contraseña123456')).toBe(true);
    expect(CONTRASENAS_COMUNES.has('micontraseña1234')).toBe(true);
  });

  it('cada entrada cumple el filtro: NFC, minúsculas, de 15 a 256 puntos de código, sin «@» ni controles', () => {
    const malas = [...CONTRASENAS_COMUNES].filter((c) => !cumpleFiltro(c));
    expect(malas).toEqual([]);
    expect([...CONTRASENAS_COMUNES].some((c) => c.includes('@'))).toBe(false);
  });

  it('pasa gitleaks con sus reglas de fábrica, sin excepciones', () => {
    expect(hallazgosGitleaks()).toEqual([]);
  }, 120_000);

  it('el encabezado dice cuántas quitó por parecerse a una llave', () => {
    const texto = readFileSync(ARCHIVO, 'utf8');
    expect(texto.slice(0, texto.indexOf('export '))).toMatch(/descartadas por gitleaks: \d+/);
  });
});

describe('filtro del guion que genera la lista', () => {
  it('quita las cortas, las de más de 256, las que llevan «@» y las que traen controles', () => {
    const corta = 'a'.repeat(14);
    const larga = 'b'.repeat(257);
    const salida = filtrarComunes([
      corta,
      larga,
      'alguien@ejemplo.com.mx',
      'conunatabulacion\tadentro',
      'valida-de-quince',
    ]);
    expect(salida).toEqual(['valida-de-quince']);
  });

  it('cuenta puntos de código, no unidades UTF-16', () => {
    // 15 emojis son 30 unidades UTF-16 y 15 puntos de código: entra; 14, no.
    expect(filtrarComunes(['😀'.repeat(15), '😀'.repeat(14)])).toEqual(['😀'.repeat(15)]);
  });

  it('normaliza a NFC y minúsculas, quita repetidas y ordena', () => {
    const descompuesta = 'Contraseña12345'; // «ñ» descompuesta y con mayúscula
    const salida = filtrarComunes([descompuesta, 'contraseña12345', 'ZZZZZZZZZZZZZZZ', 'aaaaaaaaaaaaaaa']);
    expect(salida).toEqual(['aaaaaaaaaaaaaaa', 'contraseña12345', 'zzzzzzzzzzzzzzz']);
  });
});
