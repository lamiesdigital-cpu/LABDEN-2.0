# Registro de la tarea activa: cimientos de la ola 1a

Única fuente del estado de este trabajo (`AGENTS.md` §9). Plan: `docs/planes/cimientos-ola-1a-2026-12-10.md`.

- Se escribe **al final**, un corte por sesión o por paso terminado; nunca se reescriben cortes viejos.
- Se lee **solo el corte más reciente** (el archivo crece: usar `tail` o leer por rangos).
- Una sola tarea en curso a la vez. Otra sesión solo toma el relevo si el último corte dice **Relevo: disponible**.
- Antes de atribuir el estado al árbol actual, se confirma con Git: rama, commit, índice y diff.
- Retomar el estado no autoriza implementar: manda el rol y el alcance de la petición actual.

### P0 terminado y P1 en revisión · 2026-12-10
- **Rama y commit:** `agrega/esqueleto-repositorio`, sin push (P1 es de riesgo alto: OK de David antes del push).
- **Hecho:**
  - P0: las SPEC de LAB, ACC y AUD están aprobadas y fusionadas en dev (#12, #13 y #14). El PR #15 (D-ACC-19 a
    D-ACC-21) espera el OK de David para fusionarse.
  - P1: monorepo npm con `apps/api`, `apps/auth`, `apps/web`, `packages/config`, `packages/contratos`,
    `packages/correo` y `packages/servidor`; arnés aislado; kit.config.json con Node 24.
- **Verificación:** lint, tipos y build en verde; 35 pruebas sin base aprobadas; 1 prueba con base aprobada (arnés con
  PostgreSQL 18.6); 0 omitidas.
- **Migraciones:** ninguna; siguiente número libre: **0001**.
- **Decisiones abiertas:** el OK de David para el push de P1 y la fusión del PR #15.
- **Siguiente:** revisión de P1 (`/myreview`) y, con el OK, push, PR y CI.
- **Relevo:** en curso por la sesión principal.

### P1: ronda 1 de revisión corregida · 2026-12-10
- **Rama y commit:** `agrega/esqueleto-repositorio`, sin push.
- **Hecho:** correcciones de la ronda 1 de `revisor-spec` y `revisor-seguridad`:
  - la guarda de permisos revisa todos los manejadores de la ruta y rechaza un manejador declarado dos veces;
  - `LABDEN_ORIGEN` es un origen exacto;
  - el registro borra correos con acentos, tokens largos y campos sensibles por su nombre, escapa los saltos de
    línea y recorta los textos largos;
  - la antifalsificación protege todo método salvo GET, HEAD y OPTIONS;
  - el validador de secretos rechaza secuencias y filas del teclado, y las pruebas generan secretos al azar;
  - el arnés borra el contenedor ante Ctrl+C o SIGTERM y fija la imagen por su digest;
  - el CI muestra `npm audit` (informe, no bloquea);
  - el ADR-0007 lleva una nota sobre la CSP de la API.
- **Verificación:** `npm run verificar` en verde (56 pruebas sin base); `npm run pruebas:base` 1 aprobada y 0
  omitidas; Ctrl+C a media corrida deja 0 contenedores (salida 130).
- **Desviaciones anotadas para David (no bloquean P1):**
  - D7 pedía que el correo falso guardara los mensajes en la base de pruebas; en P1 los guarda en memoria porque
    aún no hay tablas. Se mueve a la base cuando exista (P2 o P5).
  - `dist/` de `apps/api` y `apps/auth` todavía no corre fuera del monorepo (importa paquetes `.ts` del espacio de
    trabajo); se resuelve en el plan de despliegue.
  - Quedan para pasos posteriores: P5 debe atar el token antifalsificación a la sesión con vencimiento; tamaño
    máximo del cuerpo, límites de frecuencia y `statement_timeout` van en sus pasos; las pruebas de RLS usarán un rol
    sin BYPASSRLS.
- **Siguiente:** ronda 2 de los revisores y, con el OK de David, push, PR y CI.
- **Relevo:** en curso por la sesión principal.

### P1 fusionado; P2 detenido · 2026-12-10
- **Rama y commit:** P1 fusionado en dev (#16, ce8d073); PR #15 fusionado (7203f54, con D-ACC-22). P2 en
  `documenta/investigacion-better-auth`, solo en local (sin push).
- **Hecho:** investigación de P2 en `docs/planes/cimientos-investigacion-better-auth.md`.
- **Detenido:** Better Auth 1.7.30 guarda el token de sesión en claro y no tiene opción de hash; es la condición de
  parada de P2 (ADR-0002, ADR-0003, ADR-0005). Los códigos de respaldo también son reversibles. Además, `better-auth`
  tiene un solo mantenedor en npm (D1) y no se instaló.
- **Otros resultados:** Argon2id viene de serie en Node 24 (`crypto.argon2`), así que no hace falta biblioteca. El
  reenvío de Next.js no conserva la IP real de origen. Cloud Run recibe tráfico externo por un solo puerto.
- **Decisión de David (2026-12-10):** salida 1, sesiones y credenciales propias sin Better Auth, con las condiciones
  de la sección 6 del documento.
- **Siguiente:** el ADR nuevo de autenticación propia, con `auditor-de-plan` y `auditor-fable`; David lo aprueba antes
  de construir.
- **Relevo:** en curso por la sesión principal.

### P3 terminado · 2026-12-12
- **Rama y commit:** P3 fusionado en dev en tres PR: P3a (#23, migraciones 0001 a 0003), P3b (#27, 0004 a 0008) y P3c
  (#32, 0009 y 0010; dev ab0f04b). Antes de P3 se fusionaron ADR-0008 (#20) y las SPEC de sus decisiones (#21, #22:
  D-P3-1, D-ACC-23 y D-ACC-24); durante P3, AMENAZAS (#25), el paquete de revisión experta (#26), LESSONS (#28), las
  SPEC de D-ACC-25 a D-ACC-29 (#29, #31) y los cortes de AVANCE (#24, #30). Este registro no tenía cortes desde P2: la
  fuente de cada paso fueron sus PR. Este corte va en la rama `documenta/avance-p3c`.
- **Migraciones:** 0001 a 0010 fusionadas; siguiente número libre: 0011.
- **Verificación de P3c:** `npm run pruebas:base` 373 aprobadas, 0 omitidas, dos corridas (afff6bf); `npm run
  verificar` 99 aprobadas; CI barato de #32 en verde. Revisores: `revisor-spec` y `revisor-seguridad` 2 rondas cada
  uno, `auditor-fable` sobre el código APROBADO CON CONDICIONES (cumplidas en el plan de P3).
- **Abierto:** PR #33 (lecturas de D-ACC-28 confirmadas), #34 (AMENAZAS: registro de la cuenta y enlace de la cuenta
  dueña) y el de este corte; ninguno cambia código.
- **Decisiones de David (2026-12-12):** ratifica los tres ajustes del agente en P3c (#32): la instalación anota la
  emisión del enlace en el registro de la cuenta; el registro de la cuenta no devuelve nada en acompañamiento; la
  instalación no convierte en operador una cuenta que ya existe. El día 90 de D-ACC-28 todavía cuenta como «hace
  poco»; la excepción se abre a partir del día 91 (anotado en #33).
- **Decisiones abiertas:** ninguna.
- **Siguiente:** P4, capa de datos de la API. Toca autenticación, permisos y una migración (A2), así que necesita su
  plan escrito y las dos auditorías (`auditor-de-plan` y `auditor-fable`) antes de programar.
- **Relevo:** en curso por la sesión principal.

### P4 terminado · 2026-12-13
- **Rama y commit:** plan de P4 en #36 (823c50e); código en #38 (dev eade54c), sobre `dev` con #37 (AMENAZAS:
  pgaudit de escrituras como requisito al crear la instancia) ya fusionado.
- **Migraciones:** 0001 a 0011 fusionadas; siguiente número libre: 0012.
- **Verificación de P4:** `npm run pruebas:base` 409 aprobadas, 0 omitidas (278be40, mismo árbol que eade54c);
  `npm run verificar` 141 aprobadas; CI barato de #38 en verde, leído completo; 18 de 18 mutaciones atrapadas.
  Revisores: `revisor-spec` y `revisor-seguridad` 2 rondas cada uno, `verificador` 1, `auditor-fable` sobre el código
  APROBADO CON CONDICIONES (cumplida).
- **Decisiones de David (2026-12-12):** acepta el desvío de prueba primero solo para P4 (`docs/CONTINUIDAD-IA.md`);
  el límite por dirección de la fila 5 de `docs/LISTA-ARRANQUE.md`, antes de la conexión y en más de una capa, antes
  de P7; la vía de conexión a Cloud SQL queda pendiente antes de staging (fila 6).
- **Decisiones de David (2026-12-13):** confirma las tres lecturas de la fila 5 (dos capas, API y borde; la dirección
  solo de la cabecera del proxy de confianza; el límite es condición de entrada del plan de P7). La excepción de
  `pgaudit` (contraseñas de `db/roles.ts`) queda parqueada junto con la fila 6, con la autenticación por IAM de Cloud
  SQL para las cuentas de servicio como dirección probable.
- **Decisiones abiertas:** la vía de conexión a Cloud SQL y, con ella, cómo quitar las contraseñas de `db/roles.ts`
  del SQL frente a `pgaudit`; antes de crear staging, las dos decididas y su cambio fusionado y probado (fila 6;
  `docs/AMENAZAS.md`, defensa 3).
- **Pendientes declarados:** medir con `EXPLAIN` y con una ráfaga el costo por petición (plan de P4, §12); TLS
  contra Cloud SQL real; Semgrep antes del pase de `dev` a `main`; en P5, un tiempo máximo por aviso de reutilización
  (`auditor-fable`, recomendación 3) y la cola de reintentos de D-P4-2.
- **Siguiente:** P5, servicio de inicio de sesión. Toca autenticación: plan escrito y las dos auditorías antes de
  programar, con prueba primero.
- **Relevo:** en curso por la sesión principal.

### P5a en revisión, ronda 3 · 2026-12-14
- **Rama:** `agrega/auth-p5a` (worktree `p5a`), sin subir; espera el OK de David por acción.
- **Huecos de pruebas frente al plan de P5 (sección 8)**, anotados en el plan, sección 14 (pasos confirmados por David el 2026-12-14):
  - prueba 4 (parte con base del evento de filtradas sin respuesta): se cierra en **P5b**;
  - prueba 13 (operador sin factor y GEN-038): se cierra en **P6**;
  - prueba 60 (caso en acompañamiento): se cierra en **P6**.
- **Pendiente de medir en P6:** el tope de 16 KiB del cuerpo, por las llaves de acceso.
- **Relevo:** en curso por la sesión principal.


### P5a fusionado · 2026-12-14
- **Hecho:** P5a fusionado en `dev` como 124a7ec (#57), con el OK de David por acción. Migración 0012; la siguiente
  libre es la 0013. CI barato de la corrida 49473490063 en verde, leído completo; pre-push con 496 pruebas con base,
  ninguna omitida.
- **Decisiones de David (2026-12-14) para P5b:** «Entrar» sin laboratorio queda como está (opción A); lista de
  contraseñas comunes de SecLists filtrada a 15 caracteres o más, más variantes en español, generada por un guion
  del repo con versión fija y huella, y licencia y tamaño confirmados con David antes de agregarla; el 401 por
  credencial cambiada durante el cálculo deja `entrada_fallida`; huecos 4 (P5b), 13 y 60 (P6) confirmados.
- **Siguiente:** P5b. Antes de construir, proponer a David con opciones de dónde saca la página de la invitación el
  nombre del laboratorio (y si la invitación ya no sirve) antes de aceptar (PR #54, punto 9). Los correos usan el
  guion 7 como redacción provisional, marcada como no aprobada. Prueba primero, los cuatro revisores y traerlo a
  David antes del push.
- **Pendientes de los carriles sin aplicar** (archivos de nivel alto o decisiones de David): plan de cimientos §6
  (minado del carril B, #46) y lista de pantallas de P10 (#54, punto 4); `docs/AMENAZAS.md` (#44 punto 2, #46);
  `docs/LISTA-ARRANQUE.md` (#44 punto 3; fila 1 por el interruptor del portal, #54 punto 3); `AGENTS.md` §7 (#44
  punto 4); `auditor-fable` (#44 punto 1); y las enmiendas de SPEC de #54 (puntos 3 y 5 a 8) y de #48 (ACC-044,
  SPEC de LAB y ORD); de #49 (NOT), las notas a la SPEC de LAB, el plan de despliegue y ADR-0002, y comprobar en
  P5b y P6 que los correos cumplen NOT-007, NOT-008, NOT-011 y NOT-017; de #47 (CLI), los cuatro permisos de la
  plantilla de roles (ACC-044) y los cambios a ACC-070 y demás SPEC; de #59 (ARC 1.2), lo que queda para David.
- **Relevo:** en curso por la sesión principal.

### P5b construido, en revisión · 2026-12-15
- **Rama:** `agrega/auth-p5b` (worktree `p5b`), sin subir; riesgo alto, espera el OK de David por acción.
- **Hecho:** enmienda D-P5-14 y sus condiciones (migración 0013 `ver_invitacion`; la siguiente libre es la 0014);
  lista de comunes de SecLists 2026.2 filtrada (sin «@» ni lo que gitleaks marca, con su prueba); recuperar, canjear,
  cambiar la contraseña, ver y aceptar invitaciones; plantillas de correo provisionales del guion 7, sin aprobar.
  Prueba primero; mutaciones de las secciones 8 y 23.3: todas mueren salvo una equivalente (`Referrer-Policy`, que
  también pone `packages/servidor/src/cabeceras.ts`). `npm run verificar` en verde; `npm run pruebas:base` dos veces,
  537 pruebas con base, ninguna omitida. Evidencia de BD de 0013 idéntica por los dos caminos.
- **Decisiones de David (2026-12-15):** D-P5-14 aprobada con las condiciones de las dos auditorías; lista de comunes,
  opción B sin tocar `.gitleaks.toml`; NOT-011 prevalece el plan con la deuda anotada, y el choque de NOT-013 va a los
  pendientes de los carriles; el aviso «tu contraseña cambió» (P-PAN-38) entra como requisito en el PR de pendientes y
  se construye en P6. Detalle en el plan de P5, secciones 13 y 23.
- **Pendientes de los carriles:** los de P5a, más el choque de NOT-013 con la recuperación, el aviso de P-PAN-38 para P6
  y la nota del guion 7 («la página no hace nada sola») frente a la excepción de ver la invitación. Se le presentan a
  David en lenguaje llano después de P5b y antes de P5c, para un solo PR de riesgo alto.
- **Pendiente declarado para P10:** el comportamiento en el navegador de las páginas del enlace y de la invitación.
- **Relevo:** en curso por la sesión principal.

### P5b fusionado · 2026-12-15
- **Hecho:** P5b fusionado en `dev` como a4d967b (#69), con el OK de David por acción. Migración 0013; la siguiente
  libre es la 0014. CI barato de la corrida 49718658762 en verde, leído completo (incluida la prueba de gitleaks con
  Docker en Linux); pre-push con 546 pruebas con base, ninguna omitida. Revisión en 2 rondas: `auditor-fable`
  RECHAZADO en la ronda 1 por B1 (una sesión que se renovaba a la vez sobrevivía al canje, al cambio de contraseña,
  a «salir de todos lados» y al cierre por reutilización; también en código de P5a) y APROBADO en la ronda 2 con el
  orden único de candados.
- **Decisiones de David (2026-12-15, después de la revisión):**
  - freno al canjear un enlace: opción (b), el freno se queda. GEN-033 (b) se aclara: solo cuentan los canjes con un
    enlace que no sirve; al pasar el tope la dirección se retrasa, no se bloquea; un enlace válido nunca se rechaza
    por el tope. Va como enmienda fechada de la SPEC en la lista de pendientes de los carriles;
  - aceptadas: sin proveedor de correo fuera de local no sale ningún correo; el contador de la sesión vuelve a cero
    si se rechaza la contraseña nueva;
  - aceptado por ahora: el correo de recuperación dentro de la transacción. El cambio a «guardar primero y mandar
    después» se hace **en P5c**, con el mismo mecanismo de la bandeja;
  - aceptado por ahora: el lugar en la cola antes de revisar la sesión al cambiar la contraseña. Se corrige en P5c si
    no cambia los tiempos de respuesta; si los cambia, se le dice a David;
  - el orden de bloqueo se suma al paquete de la revisión experta;
  - la purga de enlaces vencidos va en P5c, con su migración;
  - la sospecha de interbloqueo entre la purga y los borrados de sesiones se comprueba en P5c con una prueba de dos
    conexiones y, si existe, se corrige.
- **Siguiente:** la lista de pendientes de los carriles en lenguaje llano para David (incluye #53 y #66); la enmienda
  del plan para P5c con lo que se suma, auditada por `auditor-de-plan` y `auditor-fable`, antes de construir.
- **Relevo:** en curso por la sesión principal.

### P5c fusionado · 2026-12-18
- **Hecho:** P5c fusionado en `dev` como 0bdbaa6 (#75), con el OK de David por acción. Migraciones 0014 a 0016; la
  siguiente libre es la 0017. CI barato de la corrida 50430997156 en verde y leído completo: lint, tipos, build,
  308 pruebas y gitleaks sin fugas en 283 commits. El pre-push corrió 605 pruebas con base, ninguna omitida. El árbol
  fusionado es idéntico al del commit 27a714e, que se probó. Revisión en 3 rondas por revisor, sin importantes
  abiertos. `auditor-fable` dio APROBADO CON CONDICIONES, que se cumplieron con las decisiones de David.
- **Decisiones de David (2026-12-18):**
  - la excepción de cambiar se queda: las cifras «no cambian»;
  - la próxima medición compara el p50 y la mediana de al menos 5 pares alternos;
  - el último intento sin cierre prevalece sobre 24.1, y la prueba 68 queda como está;
  - 3 intentos (2 reintentos);
  - la ventana de 24 h, OK;
  - desvío de prueba primero solo para P5c (pruebas 45 a 48); en P6 no hay excepción;
  - no partir el PR;
  - tres recomendaciones van a P6 (en `docs/AMENAZAS.md` como «pendiente, P6»): el tope de avisos antes de la
    bandeja, el registro de la identidad rechazada y el tope por persona;
  - en el plan de staging (sección 7) hay dos obligatorios con plazos distintos:
    - `pgaudit` con la clase de escritura: antes de abrir staging (O1);
    - el token de Google verificado contra Google, con el correo de la cuenta de servicio: antes de recibir
      tráfico (O2).
- **Encontrado al cerrar:**
  - la prueba que citaba NOT-011 cambió con «guardar primero» y la cita se fue (NOT baja de 2 a 1 en `docs/AVANCE.md`);
  - D-NOT-11 («un correo con enlace que no se entregó no se reintenta solo») choca con los 3 intentos que decidió
    David el 2026-12-16;
  - la prueba de la retoma final mira el canje (200) pero no el evento `contrasena_recuperada`, que se comprueba en
    `recuperacion.prueba.ts`.

  Las tres cosas van a David.
- **Siguiente:** el plan de P6 (segundo factor, reconfirmación y comprobantes), con los pendientes de arriba, auditado
  por `auditor-de-plan` y `auditor-fable` antes de construir.
- **Relevo:** en curso por la sesión principal.
