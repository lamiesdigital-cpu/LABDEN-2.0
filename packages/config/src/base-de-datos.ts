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

// Guardas de la conexión de un servicio (plan de P4, T8; plan de P5, T2). Las comparten la API (`labden_app`) y el
// servicio de inicio de sesión (`labden_auth`); viven aquí, sin importar `pg`, y cada servicio arma su grupo.

const PARAMETROS_PROHIBIDOS = ['sslmode', 'host', 'hostaddr', 'options'] as const;

/** Por qué la URL no sirve para la cuenta del servicio, o `null` si sirve. Nunca repite la URL. */
export function motivoUrlDeServicio(url: string, cuenta: string): string | null {
  if (!URL.canParse(url)) return 'no es una dirección válida';
  const u = new URL(url);
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') return 'no es una dirección de PostgreSQL';
  const prohibido = PARAMETROS_PROHIBIDOS.find((p) => u.searchParams.has(p));
  if (prohibido) return `no puede traer ${prohibido} en la consulta: el TLS y los ajustes los decide el servicio`;
  if ([...u.searchParams.keys()].length > 0) return 'no admite parámetros en la consulta';
  try {
    decodeURIComponent(u.username);
    decodeURIComponent(u.password);
    decodeURIComponent(u.pathname);
  } catch {
    return 'tiene un escape % mal formado';
  }
  if (decodeURIComponent(u.username) !== cuenta) return `la cuenta debe ser ${cuenta}`;
  if (!u.password) return 'falta la clave de la cuenta';
  if (u.pathname.length <= 1) return 'falta el nombre de la base';
  return null;
}

export interface EstadoDeLaConexion extends Record<string, unknown> {
  cuenta: string;
  rolsuper: boolean;
  rolbypassrls: boolean;
  transaccion: string;
  inactividad: string;
  bloqueo: string;
  parametros: string;
  parametros_error: string;
  pgaudit: string | null;
  cifrada: boolean | null;
}

/** Consulta de solo lectura que llena `EstadoDeLaConexion` para la conexión actual. */
export const CONSULTA_ESTADO_DE_LA_CONEXION = `SELECT current_user::text AS cuenta, r.rolsuper, r.rolbypassrls,
              current_setting('transaction_timeout') AS transaccion,
              current_setting('idle_in_transaction_session_timeout') AS inactividad,
              current_setting('lock_timeout') AS bloqueo,
              current_setting('log_parameter_max_length') AS parametros,
              current_setting('log_parameter_max_length_on_error') AS parametros_error,
              current_setting('pgaudit.log_parameter', true) AS pgaudit,
              (SELECT s.ssl FROM pg_stat_ssl s WHERE s.pid = pg_backend_pid()) AS cifrada
         FROM pg_roles r WHERE r.rolname = current_user`;

/** Motivos por los que la conexión no es segura para el servicio (vacía si lo es). */
export function motivosDeConexionDeServicio(e: EstadoDeLaConexion, local: boolean, cuenta: string): string[] {
  const motivos: string[] = [];
  if (e.cuenta !== cuenta) motivos.push(`la conexión no es de ${cuenta}`);
  if (e.rolsuper) motivos.push('la cuenta es superusuario');
  if (e.rolbypassrls) motivos.push('la cuenta se salta la seguridad por filas (BYPASSRLS)');
  for (const [nombre, valor] of [
    ['transaction_timeout', e.transaccion],
    ['idle_in_transaction_session_timeout', e.inactividad],
    ['lock_timeout', e.bloqueo],
  ] as const) {
    if (valor === '0') motivos.push(`la cuenta no tiene ${nombre}`);
  }
  if (e.parametros !== '0') motivos.push('log_parameter_max_length no vale 0: el servidor registraría el token');
  if (e.parametros_error !== '0') {
    motivos.push('log_parameter_max_length_on_error no vale 0: el servidor registraría el token');
  }
  if (e.pgaudit !== null && e.pgaudit.toLowerCase() === 'on') {
    motivos.push('pgaudit.log_parameter está encendido: el registro de auditoría guardaría el token');
  }
  if (!local && e.cifrada !== true) motivos.push('la conexión no va cifrada (pg_stat_ssl)');
  return motivos;
}

/**
 * Variables de cada cuenta que el otro servicio nunca acepta en su entorno (ADR-0002 condición 2; plan de P5, T2 y
 * prueba 8). Viven aquí para que el código de un servicio no tenga que escribir los nombres del otro (regla de lint).
 */
export const VARIABLES_DE_LABDEN_AUTH = ['LABDEN_BD_AUTH_URL', 'LABDEN_CLAVE_AUTH', 'LABDEN_SECRETO_FRENO'] as const;
export const VARIABLES_DE_LABDEN_APP = ['LABDEN_BD_APP_URL', 'LABDEN_CLAVE_APP'] as const;
