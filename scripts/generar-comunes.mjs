#!/usr/bin/env node
// Genera apps/auth/src/contrasenas/comunes.ts, la lista local de contraseñas comunes de GEN-034 (ADR-0005).
// Decisión de David (2026-12-14 y 2026-12-15): SecLists filtrada a 15 caracteres o más, más las variantes en español;
// versión fija con su huella; licencia y fuente en el encabezado; sin descargar nada en tiempo de ejecución; sin las
// entradas que llevan «@» (podrían ser correos reales filtrados). Al repositorio entra solo la lista ya filtrada: los
// archivos originales se descargan a una carpeta temporal y se borran al terminar. También quita las entradas que
// gitleaks confunde con llaves (David, 2026-12-15, opción B: no se toca .gitleaks.toml); para eso necesita el binario
// gitleaks de la misma versión que fija el CI y corre con sus reglas de fábrica, sin excepciones.
//
// Uso, desde la raíz y con red: node scripts/generar-comunes.mjs
// Descarga de la versión fijada (commit), comprueba cada huella y se detiene si alguna no coincide. Para cambiar de
// versión se cambian a mano FUENTE.version, FUENTE.commit y las huellas, y se revisa la licencia otra vez.
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import {
  LARGO_MAXIMO_COMUN,
  LARGO_MINIMO_COMUN,
  contarConArroba,
  filtrarComunes,
} from '../apps/auth/src/contrasenas/filtro-comunes.logica.ts';

export const FUENTE = {
  repositorio: 'https://github.com/danielmiessler/SecLists',
  version: '2026.2',
  commit: '145f1f45ba7bc5fd6b3966d3a79bf95654deb20e',
  licencia: 'MIT',
  archivoLicencia: {
    ruta: 'LICENSE',
    sha256: '3dbdc93d5f8829de0941744841730a09c106d0732e5ae0e98ca1d77be7ded66c',
  },
  archivos: [
    {
      ruta: 'Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt',
      sha256: '424a3e03a17df0a2bc2b3ca749d81b04e79d59cb7aeec8876a5a3f308d0caf51',
    },
    {
      ruta: 'Passwords/Common-Credentials/Pwdb_top-1000000.txt',
      sha256: 'e9a88f67aafe65496682dc374559ee714e978bee50314767494c3e37a18c9fc8',
    },
  ],
};

// Variantes en español y patrones de teclado (semilla propia, escrita a mano en P5a; propuesta del agente).
export const VARIANTES_ES = [
  '123456789012345',
  '1234567890123456',
  '12345678901234567890',
  '098765432109876',
  '111111111111111',
  '000000000000000',
  'qwertyuiopasdfg',
  'qwertyuiopasdfgh',
  'qwertyuiopasdfghjkl',
  'qwertyuiopasdfghjklñ',
  'qwertyuiop123456',
  'asdfghjklqwertyuiop',
  'abcdefghijklmnopq',
  'abcdefghijklmno',
  'password1234567',
  'password12345678',
  'password1234567890',
  'passwordpassword',
  'contraseña12345',
  'contraseña123456',
  'contraseña1234567890',
  'contrasena123456',
  'contrasena12345',
  'contrasenacontrasena',
  'contraseñacontraseña',
  'micontraseña123',
  'micontraseña1234',
  'micontrasena1234',
  'iloveyou1234567',
  'teamo12345678901',
  'teamomucho123456',
  'tequieromucho123',
];

export const VERSION_GITLEAKS = '8.30.1';

function sha256(contenido) {
  return createHash('sha256').update(contenido).digest('hex');
}

async function descargar(ruta, huella, carpeta) {
  const url = `https://raw.githubusercontent.com/danielmiessler/SecLists/${FUENTE.commit}/${ruta}`;
  const respuesta = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!respuesta.ok) throw new Error(`[COMUNES] no se pudo descargar ${ruta}: ${respuesta.status}`);
  const contenido = Buffer.from(await respuesta.arrayBuffer());
  const obtenida = sha256(contenido);
  if (obtenida !== huella) throw new Error(`[COMUNES] la huella de ${ruta} no coincide: ${obtenida}`);
  await writeFile(join(carpeta, ruta.replaceAll('/', '_')), contenido);
  return contenido.toString('utf8');
}

// Corre gitleaks sobre el archivo con sus reglas de fábrica y devuelve los números de línea marcados.
function lineasMarcadas(archivo, carpeta) {
  const version = execFileSync('gitleaks', ['version'], { encoding: 'utf8' }).trim();
  if (version !== VERSION_GITLEAKS)
    throw new Error(`[COMUNES] se necesita gitleaks ${VERSION_GITLEAKS}; hay ${version}`);
  const config = join(carpeta, 'sin-excepciones.toml');
  const informe = join(carpeta, 'informe.json');
  return writeFile(config, '[extend]\nuseDefault = true\n')
    .then(() => {
      execFileSync(
        'gitleaks',
        [
          'dir',
          '--no-banner',
          '--redact',
          '--exit-code',
          '0',
          '--config',
          config,
          '--report-format',
          'json',
          '--report-path',
          informe,
          archivo,
        ],
        { stdio: 'ignore' },
      );
      return readFile(informe, 'utf8');
    })
    .then((texto) => new Set(JSON.parse(texto).map((h) => h.StartLine)));
}

function encabezado(total, descartadas, descartadasGitleaks) {
  const lineas = [
    '// ARCHIVO GENERADO por scripts/generar-comunes.mjs: no se edita a mano.',
    '// Lista local de contraseñas comunes (GEN-034; ADR-0005), decidida por David el 2026-12-14 y el 2026-12-15.',
    '// No se descarga nada en tiempo de ejecución: la lista viaja con el código.',
    `// Fuente: SecLists, ${FUENTE.repositorio}, versión ${FUENTE.version}, commit ${FUENTE.commit}.`,
    `// Licencia: ${FUENTE.licencia} (Copyright (c) 2018 Daniel Miessler); ${FUENTE.archivoLicencia.ruta} sha256 ${FUENTE.archivoLicencia.sha256}.`,
    ...FUENTE.archivos.map((a) => `// Archivo: ${a.ruta} sha256 ${a.sha256}.`),
    `// Filtro: NFC y minúsculas, de ${LARGO_MINIMO_COMUN} a ${LARGO_MAXIMO_COMUN} puntos de código, sin «@» ni caracteres de control,`,
    `// sin repetidas; más las variantes en español del guion; sin las que gitleaks confunde con llaves.`,
    `// Entradas: ${total}; descartadas por «@»: ${descartadas}; descartadas por gitleaks: ${descartadasGitleaks}.`,
  ];
  return lineas.join('\n');
}

// Lee el literal de cadena de una línea de la lista (prettier usa comillas simples, o dobles si la entrada trae «'»).
function literalDeLinea(linea) {
  const doble = /^\s*("(?:[^"\\]|\\.)*"),?\s*$/.exec(linea);
  if (doble) return JSON.parse(doble[1]);
  const simple = /^\s*'((?:[^'\\]|\\.)*)',?\s*$/.exec(linea);
  if (!simple) return null;
  return JSON.parse(`"${simple[1].replaceAll("\\'", "'").replaceAll('"', '\\"')}"`);
}

async function escribir(destino, lista, conArroba, descartadasGitleaks) {
  const fuente = {
    repositorio: FUENTE.repositorio,
    version: FUENTE.version,
    commit: FUENTE.commit,
    licencia: FUENTE.licencia,
    archivoLicencia: FUENTE.archivoLicencia,
    archivos: FUENTE.archivos,
  };
  const texto = [
    encabezado(lista.length, conArroba, descartadasGitleaks),
    `export const FUENTE_COMUNES = ${JSON.stringify(fuente)} as const;`,
    '',
    `const LISTA: readonly string[] = ${JSON.stringify(lista)};`,
    '',
    '/** Se compara en minúsculas y NFC (regla-contrasena.logica.ts). */',
    'export const CONTRASENAS_COMUNES: ReadonlySet<string> = new Set(LISTA);',
    '',
  ].join('\n');
  await writeFile(destino, texto);
  execFileSync('npx', ['prettier', '--write', destino], { stdio: 'ignore' });
}

async function generar() {
  const carpeta = await mkdtemp(join(tmpdir(), 'labden-comunes-'));
  try {
    await descargar(FUENTE.archivoLicencia.ruta, FUENTE.archivoLicencia.sha256, carpeta);
    const crudas = [];
    for (const archivo of FUENTE.archivos) {
      for (const linea of (await descargar(archivo.ruta, archivo.sha256, carpeta)).split(/\r?\n/)) crudas.push(linea);
    }
    const conArroba = contarConArroba(crudas);
    let lista = filtrarComunes([...crudas, ...VARIANTES_ES]);
    const destino = 'apps/auth/src/contrasenas/comunes.ts';
    const quitadas = new Set();
    // Se escribe, se pasa gitleaks y se quitan las entradas marcadas hasta que no marque ninguna. Cada entrada ocupa
    // una línea propia después de prettier; si una marca cae fuera de la lista (encabezado), el guion se detiene.
    for (let vuelta = 0; ; vuelta += 1) {
      if (vuelta > 10) throw new Error('[COMUNES] gitleaks sigue marcando entradas después de 10 vueltas');
      await escribir(destino, lista, conArroba, quitadas.size);
      const marcadas = await lineasMarcadas(destino, carpeta);
      if (marcadas.size === 0) break;
      const lineas = (await readFile(destino, 'utf8')).split('\n');
      for (const numero of marcadas) {
        const entrada = literalDeLinea(lineas[numero - 1] ?? '');
        if (entrada === null) throw new Error(`[COMUNES] gitleaks marca la línea ${numero}, que no es una entrada`);
        quitadas.add(entrada);
      }
      lista = lista.filter((c) => !quitadas.has(c));
    }
    process.stdout.write(
      `[COMUNES] ${lista.length} entradas; descartadas por «@»: ${conArroba}; por gitleaks: ${quitadas.size}\n`,
    );
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await generar();
