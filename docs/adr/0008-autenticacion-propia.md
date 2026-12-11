# ADR-0008: Autenticación y sesiones propias, sin Better Auth

- **Estado:** propuesto (espera la aprobación de David antes de construir)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Sustituye:** en ADR-0003, la opción 1 («Better Auth en nuestra base») y su «Ajuste por ADR-0002» en lo que dice de
  Better Auth. El resto de ADR-0003 sigue: servicio aparte con `labden_auth`, sin complemento de organizaciones,
  freno de GEN-033 y sus pruebas.
- **Ajusta (al aceptarse):** ADR-0002 (columna nueva en `sesiones`; las menciones a Better Auth pasan a «servicio de
  inicio de sesión») y ADR-0005 (el token es de 256 bits; sin otros cambios). Ver la sección 9.
- **Cumple:** GEN-030 a GEN-045, GEN-006, GEN-102, GEN-203; SPEC de ACC (ACC-001 a ACC-013, ACC-030 a ACC-036,
  ACC-041); **OWASP ASVS 5.0 nivel 2, capítulos V6 (autenticación) y V7 (sesiones)**, como criterio de aceptación
  (sección 7).
- **Se apoya en:** `docs/planes/cimientos-investigacion-better-auth.md` (P2) y la decisión de David del 2026-12-10.

## Contexto
P2 comprobó en el código de Better Auth 1.7.30 que guarda el token de sesión en claro y lo busca por ese valor, sin
opción de guardar solo el hash. También comprobó que sus códigos de respaldo son reversibles. Eso choca con ADR-0002 y
ADR-0005.

David eligió el 2026-12-10 la salida 1: **sesiones y credenciales propias, sin Better Auth**, con estas condiciones:
- **Nada de criptografía hecha a mano:**
  - Argon2id con `crypto.argon2` de Node 24;
  - tokens con `crypto.randomBytes`, comparados con `timingSafeEqual`;
  - llaves de acceso con una biblioteca de WebAuthn ampliamente usada;
  - TOTP con una biblioteca probada.
  De las bibliotecas se le marcan antes mantenedores y licencias (D1).
- **Criterio de aceptación:** OWASP ASVS nivel 2 (autenticación y sesión) más la SPEC de ACC.
- **Producción:** el tráfico de inicio de sesión no pasa por Next.js, porque su reenvío no conserva la IP real (P2,
  punto 5).

## Decisión (propuesta)
El servicio de inicio de sesión (`apps/auth`, único que usa la cuenta de base `labden_auth`, ADR-0002) implementa
cuentas, contraseñas, sesiones, segundo factor, enlaces y freno con **primitivas estándar de Node** y **dos
bibliotecas** (TOTP y WebAuthn). No escribe ningún algoritmo criptográfico propio: solo compone los de la biblioteca
estándar, con el formato y los parámetros que fija este ADR.

### 1. Qué primitiva usa cada pieza
| Pieza | Primitiva | Parámetros y reglas |
|---|---|---|
| Hash de contraseña | `crypto.argon2('argon2id', …)` (Node ≥ 24.7; el proyecto fija 24, D5) | **Parámetros:** parte de ADR-0005 (`m = 46 MiB, t = 1, p = 1`) y se mide en el servidor real antes de fijarlos; sal de 16 bytes con `randomBytes`; etiqueta de 32 bytes. **Formato guardado:** la cadena PHC estándar (`$argon2id$v=19$m=…,t=…,p=…$sal$hash`, en base64 sin relleno), para poder subir parámetros y rehacer el hash al entrar (ADR-0005). **Comparación:** `timingSafeEqual`. **Envoltorio:** el código usa `crypto.argon2` en un solo módulo (`contrasenas.logica.ts`), para poder cambiar la implementación si Node la cambia; su prueba usa los vectores de prueba de Argon2id del RFC 9106. |
| Tope de cálculo | Cola con un máximo de cálculos simultáneos | Con 46 MiB por cálculo, el tope sale de la memoria del servicio (ADR-0005: 50 simultáneos ≈ 2,3 GiB). Pasado el tope, la petición espera; si espera más de un límite, responde igual que un intento fallido con freno. El valor se fija al medir. |
| Cuenta inexistente | Hash de relleno | Se calcula un Argon2id contra un hash fijo de relleno para que el tiempo y la respuesta sean iguales (GEN-032; ASVS 6.3.1). |
| Contraseñas de WL envueltas (ola 1b) | `argon2id(bcrypt)` o `argon2id(sha256)` (ADR-0005 A1) | Verificarlas exige calcular bcrypt, que Node no trae. **Hace falta una biblioteca** (candidata `bcryptjs` 3.0.3, sección 8). Solo cuando llegue MIG (ola 1b); en la 1a no hay cuentas de WL. |
| Token de sesión | `randomBytes(32)` (256 bits), en base64url | Se guarda solo `sha256` (`createHash`) en `sesiones` (ADR-0002); se busca por igualdad del hash en un índice único. Comparar hashes en la base no filtra tiempo útil del token. |
| Cookie de sesión | `__Host-labden-sesion` | `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain`. **Sin `Max-Age`** (cookie de sesión del navegador); los vencimientos reales los impone la base (ADR-0002). |
| Enlaces de un solo uso (recuperación, ACC-033, primera alta, invitación) | `randomBytes(32)` | Se guarda `sha256`; se consumen en una sola sentencia atómica (marca de uso con `UPDATE … WHERE usado_en IS NULL … RETURNING`). Vencen según la SPEC (15 minutos, GEN-036; 72 horas, GEN-031). Un enlace nuevo invalida los anteriores del mismo tipo para la misma cuenta (ACC-041). Van atados a su propósito y a su cuenta: el de un tipo no sirve para otro (ASVS 6.6.2). |
| Códigos de respaldo | `randomBytes(15)` (120 bits) por código, en base32 | 10 códigos por generación. Con ≥ 112 bits basta un hash estándar (ASVS 6.5.2): se guarda `sha256`. Se muestran una sola vez. Un uso los consume (ACC-031). Generar nuevos borra los anteriores (ACC-036). |
| Secreto TOTP | `randomBytes(20)` (160 bits) | Lo genera el servicio, no la biblioteca. **Cifrado en reposo** con `aes-256-gcm` de `crypto` (nonce de 12 bytes con `randomBytes`, dato asociado = id de la cuenta). La llave entra por variable de entorno validada al arrancar (D8, GEN-150), con identificador de versión para rotarla. |
| TOTP | Biblioteca **otpauth** 9.6.0 (pendiente de OK, sección 8) | SHA-1, 6 dígitos, paso de 30 s (lo que aceptan las aplicaciones comunes), ventana ±1 paso. **Contra reutilización:** se guarda el último paso usado y no se acepta uno igual o anterior (ASVS 6.5.1). El freno por cuenta cubre los intentos. La prueba de la biblioteca usa los vectores de RFC 6238. |
| Llaves de acceso | Biblioteca **@simplewebauthn/server** 14.2.0 (pendiente de OK, sección 8) | Como **segundo factor** (ADR-0004). `rpID` y orígenes esperados salen de la configuración del servidor, nunca de cabeceras. Reto de un solo uso, guardado en el servidor y con vencimiento de 5 minutos. Verificación de usuario «preferida». Sin atestación. Se guarda el id de la credencial, la llave pública, el contador y los transportes. |
| Comparaciones de secretos | `timingSafeEqual` | Cookies antifalsificación (ya en P1), hashes de contraseña. Las búsquedas por hash en la base no lo necesitan. |

### 2. Sesiones y segundo factor
- Las sesiones siguen ADR-0002 y ADR-0005: tabla `sesiones` con el hash del token, persona, laboratorio, modo,
  `autenticada_en`, último uso, vencimientos y retiro; el disparador de la base impone sus límites.
- **Columna nueva: `factor_pasado_en`** (hora en que la sesión pasó el segundo factor, o nula). Una sesión solo con
  contraseña existe y sirve únicamente para lo que dice ACC-036: pedir el reinicio o el enlace de la primera alta. La
  aplicación exige `factor_pasado_en` para todo permiso de GEN-038 (ACC-030). La base impide que vuelva a nula y que
  esté antes de `autenticada_en`; solo `labden_auth` la escribe.
- **Entrada en dos pasos:**
  1. La contraseña correcta crea la sesión con `factor_pasado_en` nula.
  2. Pasar el factor **renueva el identificador** (sesión nueva, otro token; ASVS 7.2.4) con `factor_pasado_en` puesta.
  No hay un token intermedio aparte: es la misma sesión, con su propio vencimiento y su freno.
- **Renovación del identificador:** al entrar, al pasar el factor, al cambiar de laboratorio (GEN-102) y cuando
  cambian permisos o estado (ACC-013), siempre como fila nueva (ADR-0002). La ventana de gracia y la detección de
  reutilización (GEN-042) no cambian.
- **Lectura de la sesión sin saber el laboratorio:** la hace `labden_auth` sobre `sesiones`, que no tiene seguridad
  por filas porque la aplicación no tiene ningún permiso sobre ella (ADR-0002, tablas globales). `labden_auth` **no**
  tiene `BYPASSRLS` ni superusuario. La aplicación nunca lee `sesiones`: usa `laboratorio_actual()` con el token.

### 3. Freno de intentos (GEN-033) y dirección de origen
- Contadores en Postgres, por identificador normalizado (exista o no la cuenta) y por origen, separados por acción
  (ADR-0003, sin cambios). IPv6 por prefijo /64.
- **El origen sale de un número fijo de saltos de confianza**, contado desde la derecha de `X-Forwarded-For`, que se
  configura en el servidor (`LABDEN_SALTOS_CONFIABLES`, validada al arrancar). Con 0 se usa la dirección del socket y la
  cabecera se ignora.
- **Producción:** obligatoria y mayor que 0. Si falta, el servicio no arranca (GEN-150).
- **Local:** 0.
- Lo de la izquierda de los saltos de confianza nunca se usa.
- **Next.js no es un salto de confianza** (P2, punto 5).

### 4. Topología: el inicio de sesión no pasa por Next.js
- **Producción:** el navegador ve un solo origen (ADR-0007). Un **balanceador** reparte por camino:
  - `/auth/*` va directo al servicio de inicio de sesión;
  - `/api/*` va al servicio de la aplicación;
  - lo demás va a Next.js.
  Así la cookie `__Host-` vale para todos y el `rpID` de WebAuthn es ese dominio.
- **Ingreso de Cloud Run:** cada servicio limita el suyo a «interno y balanceador», para que nadie salte el
  balanceador usando la dirección `*.run.app`.
- **Pendiente:** el número exacto de saltos de confianza (con el balanceador de Google suelen ser 2: cliente y
  balanceador) se mide en staging con un servidor de eco. El balanceador es un servicio pagado (del orden de 20 USD al
  mes, D4), así que entra en el plan de despliegue con el OK de David.
- **Local:** Next.js reenvía `/auth/*` y `/api/*` (D4) solo por comodidad, y `apps/auth` corre con 0 saltos de
  confianza. Las pruebas del freno por origen van directo a `apps/auth`.
- **Llamadas entre servicios:** la aplicación llama al servicio de inicio de sesión para cambiar de laboratorio y
  renovar sesiones (ADR-0002). Esas llamadas van autenticadas entre servicios y **no** pasan por el freno por origen,
  porque no son intentos de entrada. Ninguna llamada del servidor de Next.js inicia sesión en nombre del navegador.

### 5. Reconfirmación (GEN-039) y cambios sensibles
- Siguen ADR-0004 y ACC-036: la reconfirmación pide el factor si la persona lo tiene y vale para una sola acción.
- **Propuesta para ASVS 7.5.1:** cambiar el correo de la cuenta también exige reconfirmación. La SPEC no lo dice; decide
  David (sección 10, D-0008-3).

### 6. Lista de palabras del contexto (ASVS 6.1.2 y 6.2.11)
- Además de la lista local de comunes y de Have I Been Pwned (ADR-0005), se rechazan las contraseñas que contengan:
  - «labden», «laboratorio» o «dental»;
  - el correo de la persona, o su parte antes de la arroba;
  - el nombre del laboratorio en el que se registra.
- La lista vive en el código, junto a la regla, y se prueba.
- **Propuesta:** la SPEC (GEN-034) habla de contraseñas comunes o filtradas, no de palabras del contexto. Decide David
  (D-0008-4).

### 7. Criterio de aceptación: OWASP ASVS 5.0 nivel 2, V6 y V7
Fuente: capítulos `0x15-V6-Authentication.md` y `0x16-V7-Session-Management.md` de OWASP ASVS, carpeta `5.0/en` de la
rama `master`, leídos el 2026-12-10. La carpeta no trae etiqueta de versión, así que al implementar se fija la versión
publicada.

Cada fila de esta tabla se vuelve una prueba en P5 o P6, que cita su ID. Los marcados «no aplica» dicen por qué.

| ASVS | Cómo se cumple |
|---|---|
| 6.1.1, 6.3.1 | Freno de GEN-033 documentado en ADR-0003 y aquí (sección 3), sin bloqueo total de cuentas. |
| 6.1.2, 6.2.11 | Lista de palabras del contexto (sección 6; propuesta D-0008-4). |
| 6.1.3, 6.3.4 | Vías de entrada documentadas: contraseña y factor (este ADR), recuperación (GEN-036), invitación (GEN-031). No hay otras. |
| 6.2.1 a 6.2.10, 6.2.12 | GEN-034 (15 caracteres mínimo, ≥ 64 permitidos, sin reglas de composición, comunes y filtradas), GEN-040 y ACC-011 (cambio con la actual). Sin truncar ni transformar la contraseña: se normaliza solo a Unicode NFC antes del hash, igual al guardar y al verificar. Campos `type=password`, pegar y gestores permitidos (P10). Sin rotación periódica. |
| 6.3.2 | No hay cuentas por defecto: los operadores se crean por migración sin contraseña y la fijan por un enlace. |
| 6.3.3 | Segundo factor obligatorio para GEN-038 y opcional para los demás (ADR-0004, decidido por David). **Desviación documentada:** ASVS pide MFA para entrar a la aplicación; aquí solo para quien tiene permisos sensibles. Control compensatorio: GEN-038 y la reconfirmación de GEN-039. Decide David (D-0008-5). |
| 6.4.1 | Los enlaces de alta e invitación son de un solo uso y vencen. No hay contraseñas iniciales. |
| 6.4.2 | Sin pistas ni preguntas secretas. |
| 6.4.3 | La recuperación de contraseña no quita el segundo factor: tras recuperar, la persona entra con contraseña y factor. |
| 6.4.4 | Perder el factor: reinicio por un titular con reconfirmación y enlace al correo (ACC-032, ACC-033), o rescate (GEN-051). |
| 6.5.1 | TOTP con último paso guardado; códigos de respaldo y enlaces de un solo uso. |
| 6.5.2, 6.5.3, 6.5.4 | Códigos de respaldo de 120 bits con `sha256`; todos los secretos con `randomBytes`. |
| 6.5.5 | TOTP de 30 s. Los enlaces por correo no son un factor de autenticación: son recuperación, con 15 minutos (GEN-036). **Diferencia:** ASVS pide 10 minutos para códigos fuera de banda. Se aplica a estos enlaces solo si David lo decide (D-0008-6). |
| 6.6.1 | No aplica: sin SMS (ADR-0004). |
| 6.6.2, 6.6.3 | Enlaces atados a su propósito y cuenta, de 256 bits, con freno de GEN-033. |
| 6.8.x | No aplica: no hay proveedores de identidad externos. |
| 7.1.1, 7.3.1, 7.3.2 | 30 minutos sin uso, 12 horas máximo, más estricto por laboratorio (GEN-037). Coincide con NIST SP 800-63B rev. 4 para AAL2. |
| 7.1.2 | **Sesiones simultáneas:** la SPEC no fija un máximo. **Propuesta:** sin máximo por cuenta, con la lista visible de 7.5.2. Decide David (D-0008-1). |
| 7.1.3, 7.6.1 | No aplica: no hay inicio de sesión federado. |
| 7.2.1 a 7.2.4 | La base verifica la sesión (`laboratorio_actual()`); token opaco de 256 bits; renovación al entrar y al pasar el factor. |
| 7.4.1, 7.4.2 | Cerrar sesión borra la fila; suspender o dar de baja cierra las sesiones de ese laboratorio (ACC-054), y la base corta el acceso al instante. Desactivar la cuenta cierra todas. |
| 7.4.3 | Al cambiar o quitar un factor se **ofrece** cerrar las demás sesiones. **Propuesta** (la SPEC no lo dice; D-0008-2). |
| 7.4.4 | Botón de salir visible en toda pantalla con sesión (P10). |
| 7.4.5 | Un titular del permiso protegido cierra las sesiones de una persona **en su laboratorio**; el operador, en ADM (ola 1b). **Propuesta** (D-0008-2). |
| 7.5.1 | Factor y datos de recuperación: ACC-036. Correo: propuesta D-0008-3. |
| 7.5.2 | La persona ve sus sesiones activas (dispositivo aproximado por agente de usuario, hora; sin ubicación, como D-AUD-9) y cierra una o todas tras reconfirmar (GEN-041). **Propuesta** para la lista (D-0008-1). |
| 7.6.2 | Ninguna sesión se crea sin una acción de la persona. |

### 8. Bibliotecas (D1: se marcan antes de instalar)
| Paquete | Versión | Licencia | Mantenedores en npm | Para qué | Notas |
|---|---|---|---|---|---|
| `otpauth` | 9.6.0 | MIT | **1** (hectormolinero) | TOTP | Una dependencia: `@noble/hashes` 2.4.0 (MIT, 1 mantenedor). Sin scripts de instalación. Unos 4,6 millones de descargas por semana. Alternativa: `otplib` 13.6.0 (MIT, 1 mantenedor, 6 subpaquetes). |
| `@simplewebauthn/server` | 14.2.0 | MIT | **1** (iamkale) | Llaves de acceso | Dependencias: `@peculiar/*` (MIT, 3 mantenedores), `reflect-metadata` (Apache-2.0), `@hexagon/base64` (MIT), `@levischuck/tiny-cbor` (MIT). Es la biblioteca de WebAuthn de servidor más usada en Node (unos 14 millones de descargas por semana); `@better-auth/passkey` la usa por dentro. |
| `bcryptjs` | 3.0.3 | BSD-3-Clause | **1** (dcode) | Verificar contraseñas de WL envueltas | Solo en la ola 1b (MIG). JavaScript puro, sin scripts. |

**Las bibliotecas más usadas para cada función tienen un solo mantenedor en npm.** Mitigación:
- versión exacta y lockfile;
- `npm ci --ignore-scripts`;
- pruebas con los vectores de RFC 6238 (TOTP) y con las respuestas de ejemplo de WebAuthn de la biblioteca;
- cada subida de versión pasa por `revisor-seguridad`;
- un módulo propio envuelve cada biblioteca, para poder cambiarla sin tocar el resto.

**Instalarlas espera el OK de David.**

### 9. Qué cambia en otros ADR al aceptarse
- **ADR-0003:** su estado dice «opción 1 sustituida por ADR-0008»; lo demás sigue.
- **ADR-0002:**
  - «Better Auth» pasa a «servicio de inicio de sesión»;
  - `sesiones` suma `factor_pasado_en`, con su regla en el disparador;
  - en «Pendiente», la línea «Confirmar con Better Auth» se sustituye por «token de 256 bits guardado como hash
    (ADR-0008)».
- **ADR-0005:** el token tiene 256 bits. Sin otros cambios.
- **ADR-0004:** su fuente sobre Better Auth deja de aplicar. La reconfirmación ya decía «no nativa»: se escribe y se prueba
  aparte.
- **Plan de cimientos:**
  - P5 y P6 se rehacen sobre este ADR, con la tabla ASVS de la sección 7 como lista de pruebas;
  - P3 crea `factor_pasado_en`;
  - las dependencias de la sección 8 del plan cambian (sale `better-auth`, entran las de la sección 8 de este ADR).
- **Forma de esos ajustes:** van en el mismo PR que acepte este ADR, como notas con fecha al pie de cada ADR. Nunca se
  reescribe lo decidido.

### 10. Decisiones abiertas para David
| ID | Pregunta | Propuesta |
|---|---|---|
| D-0008-1 | ¿Máximo de sesiones simultáneas por cuenta? ¿La persona ve la lista de sus sesiones? | Sin máximo; sí a la lista, con cierre de una o todas (GEN-041) tras reconfirmar |
| D-0008-2 | Al cambiar o quitar un factor, ¿se ofrece cerrar las demás sesiones? ¿Un titular puede cerrar las sesiones de una persona en su laboratorio? | Sí a los dos |
| D-0008-3 | ¿Cambiar el correo de la cuenta exige reconfirmación? | Sí |
| D-0008-4 | ¿Se rechazan las contraseñas con palabras del contexto (sección 6)? | Sí |
| D-0008-5 | ASVS 6.3.3 pide segundo factor para todos; ADR-0004 lo hace obligatorio solo con GEN-038. ¿Se mantiene? | Se mantiene, como desviación documentada |
| D-0008-6 | ¿Los enlaces por correo vencen a los 10 minutos de ASVS o a los 15 de GEN-036? | 15 (GEN-036), como desviación documentada: no son un factor de autenticación |
| D-0008-7 | OK a `otpauth` 9.6.0 y `@simplewebauthn/server` 14.2.0 (ahora) y a `bcryptjs` 3.0.3 (ola 1b) | Sí |

## Opciones consideradas
1. **Autenticación propia con primitivas de Node y dos bibliotecas (esta propuesta).**
   - **A favor:** cumple ADR-0002 y ADR-0005 tal como están y no depende de un marco de autenticación de un solo
     mantenedor. Buena parte de lo que aportaba Better Auth ya se escribía encima: sesión por laboratorio, freno,
     invitaciones, plazos y contraseñas de WL.
   - **En contra:** más código propio en la parte más sensible.
   - **Mitigación:** tabla ASVS como lista de pruebas, `revisor-seguridad` en cada PR, `auditor-fable` y la revisión
     experta antes de la ola 1b (ADR-0002).
2. **Better Auth solo para credenciales** (P2, salida 2). Es frágil: sus rutas crean su propia sesión. Descartada por
   David.
3. **Aceptar el token en claro** (P2, salida 3). Contradice ADR-0002 y ADR-0005. Descartada.
4. **Proveedor externo o Keycloak** (ADR-0003, opciones 2 y 3). Sus riesgos ya están descritos. Descartada.

## Consecuencias
- **Pruebas obligatorias** (además de las de ADR-0003, 0004 y 0005):
  - una por cada fila aplicable de la tabla ASVS;
  - vectores de Argon2id (RFC 9106) y de TOTP (RFC 6238);
  - un TOTP reutilizado se rechaza;
  - un código de respaldo sirve una sola vez;
  - un enlace de un tipo no sirve para otro;
  - un `X-Forwarded-For` inventado no cambia el contador (con 0 saltos y con 2 saltos);
  - la sesión sin factor no usa permisos de GEN-038;
  - el tope de cálculos de Argon2 no deja caer el servicio bajo carga, medido en un entorno aislado.
- **Revisión experta** antes de la ola 1b (ADR-0002): ahora cubre también este código.
- **Para cambiar de opinión:** cada biblioteca va envuelta en un módulo propio. Pasar después a un proveedor externo
  exige migrar cuentas, igual que antes.

## Fuentes (consultadas 2026-12-10)
- `docs/planes/cimientos-investigacion-better-auth.md` (P2)
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x15-V6-Authentication.md
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x16-V7-Session-Management.md
- https://nodejs.org/api/crypto.html (argon2, «Added in: v24.7.0»; randomBytes; timingSafeEqual; createCipheriv)
- RFC 9106 (Argon2), RFC 6238 (TOTP), W3C Web Authentication Level 3
- https://docs.cloud.google.com/run/docs/container-contract
- Registro npm de `otpauth`, `otplib`, `@simplewebauthn/server`, `bcryptjs` (versiones, licencias y mantenedores, 2026-12-10)
