// Guarda de la dirección de la base y criterio de «corrida local» (plan de P3, 5.2 y ADR-0008 sección 3.1). Viven aquí
// desde P4 porque los comparten la instalación (`db/entorno.ts`) y la API (plan de P4, T8).

export const SERVIDORES_LOCALES = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * URL de la base: fuera de la propia máquina exige `sslmode=verify-full`, porque por ella viajan las claves de las
 * cuentas (AGENTS.md §4, TLS verificado; revisor-seguridad, menor 1). Rechaza `host` y `hostaddr` en la consulta y un
 * `sslmode` repetido: `pg` los lee distinto que esta guarda. Una URL malformada se rechaza sin lanzar: el error de
 * `new URL` lleva la URL completa, con la clave (revisor-seguridad, ronda 2). El mensaje nunca repite la URL.
 */
export function urlSegura(texto: string): boolean {
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return false;
  }
  const p = u.searchParams;
  if (p.has('host') || p.has('hostaddr') || p.getAll('sslmode').length > 1) return false;
  return SERVIDORES_LOCALES.has(u.hostname) || p.get('sslmode') === 'verify-full';
}

/** Variables que pone una plataforma gestionada (Cloud Run, App Engine, Functions): si hay alguna, no es local. */
export const VARIABLES_DE_PLATAFORMA = [
  'K_SERVICE',
  'K_REVISION',
  'K_CONFIGURATION',
  'CLOUD_RUN_JOB',
  'CLOUD_RUN_EXECUTION',
  'GAE_ENV',
  'GAE_SERVICE',
  'FUNCTION_TARGET',
] as const;

/**
 * Por qué una corrida no es local, o `null` si lo es. El mismo criterio de ADR-0008 sección 3.1: `LABDEN_ENTORNO=local`
 * explícito (si falta, vale producción), sin `NODE_ENV=production`, sin variables de una plataforma gestionada y con la
 * base en esta máquina. El motivo nunca repite la URL.
 */
export function motivoNoLocal(entorno: Record<string, string | undefined>, urlBase: string): string | null {
  if (entorno['LABDEN_ENTORNO'] !== 'local') return 'falta LABDEN_ENTORNO=local';
  if (entorno['NODE_ENV'] === 'production') return 'NODE_ENV=production';
  const plataforma = VARIABLES_DE_PLATAFORMA.find((v) => entorno[v] !== undefined);
  if (plataforma) return `hay una variable de plataforma gestionada (${plataforma})`;
  // `host` y `hostaddr` en la consulta pisan el servidor de la URL para `pg`: mismo criterio que `urlSegura`
  // (revisor-spec, menor 2).
  if (!URL.canParse(urlBase)) return 'la dirección de la base no es válida';
  const u = new URL(urlBase);
  if (u.searchParams.has('host') || u.searchParams.has('hostaddr') || u.searchParams.getAll('sslmode').length > 1) {
    return 'la dirección de la base trae host, hostaddr o sslmode repetido en la consulta';
  }
  return SERVIDORES_LOCALES.has(u.hostname) ? null : 'la base no está en esta máquina';
}
