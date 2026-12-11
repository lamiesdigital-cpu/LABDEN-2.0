# ADR-0008: Autenticación y sesiones propias, sin Better Auth

- **Estado:** propuesto, ronda 2 (espera la aprobación de David antes de construir)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Sustituye:** en ADR-0003, la opción 1 («Better Auth en nuestra base») y su «Ajuste por ADR-0002» en lo que dice de
  Better Auth, incluida la frase de ADR-0003 (líneas 51 a 53) que toma a Next.js como salto de confianza para leer el
  origen. El resto de ADR-0003 sigue: servicio aparte con `labden_auth`, sin complemento de organizaciones, freno de
  GEN-033 y sus pruebas.
- **Ajusta (al aceptarse):** ADR-0002, ADR-0004 y ADR-0005, con notas con fecha al pie (sección 11).
- **Cumple, con desviaciones documentadas:**
  - GEN-030 a GEN-045, GEN-006, GEN-102 y GEN-203;
  - de la SPEC de ACC: ACC-001 a ACC-013, ACC-030 a ACC-036, ACC-041 y ACC-072;
  - **OWASP ASVS 5.0 nivel 2, capítulos V6 (autenticación) y V7 (sesiones)**, como criterio de aceptación. Las
    desviaciones están en la sección 9 y cada una espera la decisión de David.
- **Se apoya en:**
  - `docs/planes/cimientos-investigacion-better-auth.md` (P2, PR #17). Si este ADR se fusiona antes, el resumen de
    abajo basta: el PR #17 debe fusionarse primero o en el mismo pase.
  - La decisión de David del 2026-12-10.

## Contexto
P2 comprobó en el código de Better Auth 1.7.30 tres cosas:
- guarda el token de sesión en claro y lo busca por ese valor (`internal-adapter.mjs`), sin opción de guardar solo el
  hash;
- sus códigos de respaldo van cifrados, es decir, son reversibles;
- en Next.js 16.5.1, el reenvío (`rewrites`) no conserva la IP real: el destino ve 127.0.0.1, no agrega
  `X-Forwarded-For` y deja pasar uno inventado por el navegador.

Lo primero y lo segundo chocan con ADR-0002 y ADR-0005.

David eligió el 2026-12-10 la salida 1: **sesiones y credenciales propias, sin Better Auth**, con estas condiciones:
- **Nada de criptografía hecha a mano:**
  - Argon2id con `crypto.argon2` de Node 24;
  - tokens con `crypto.randomBytes`, comparados con `timingSafeEqual`;
  - llaves de acceso con una biblioteca de WebAuthn ampliamente usada;
  - TOTP con una biblioteca probada.
  De las bibliotecas se le marcan antes mantenedores y licencias (D1).
- **Criterio de aceptación:** OWASP ASVS nivel 2 (autenticación y sesión) más la SPEC de ACC.
- **Producción:** el tráfico de inicio de sesión no pasa por Next.js.

## Decisión (propuesta)
El servicio de inicio de sesión (`apps/auth`, único que usa la cuenta de base `labden_auth`, ADR-0002) implementa
cuentas, contraseñas, sesiones, segundo factor, enlaces y freno. Usa **primitivas estándar de Node** y **dos
bibliotecas** (TOTP y WebAuthn). No escribe ningún algoritmo criptográfico propio: solo compone los de la biblioteca
estándar, con el formato y los parámetros que fija este ADR.

**Todos los números técnicos de este ADR son propuestas** (memoria de Argon2, topes de la cola, cupos, tope de intentos
del factor, largo máximo, tiempos de reto). Se miden o se confirman al implementar y se anotan en el PR que los fije.
Los plazos que vienen de la SPEC (15 minutos, 72 horas, 30 minutos, 12 horas, 5 intentos, 15 minutos de espera,
60 por origen) no son propuestas: son de la SPEC.

### 1. Qué primitiva usa cada pieza
| Pieza | Primitiva | Parámetros y reglas |
|---|---|---|
| Hash de contraseña | `crypto.argon2('argon2id', …)` | **Versión de Node:** existe desde 24.7.0. `engines` sube a `>=24.7 <25`, y el servicio comprueba `typeof crypto.argon2 === 'function'` al arrancar; si falta, no arranca. **Parámetros:** parte de ADR-0005 (`m = 46 MiB, t = 1, p = 1`) y se mide en el servidor real antes de fijarlos. Sal de 16 bytes con `randomBytes`; etiqueta de 32 bytes. **Formato guardado:** la cadena PHC estándar (`$argon2id$v=19$m=…,t=…,p=…$sal$hash`, base64 sin relleno), para poder subir parámetros y rehacer el hash al entrar (ADR-0005). **Comparación:** `timingSafeEqual`. **Envoltorio:** un solo módulo (`contrasenas.logica.ts`) usa `crypto.argon2`, para poder cambiar la implementación; su prueba usa los vectores de Argon2id del RFC 9106. |
| Texto de la contraseña | Bytes UTF-8 | **Contraseñas nuevas** (alta, cambio, recuperación): se normalizan a Unicode NFC y se cuentan en puntos de código: mínimo 15 (GEN-034) y máximo 256 (propuesta; ASVS pide permitir al menos 64). **Al verificar:** se prueba primero con el texto en NFC. **Las capas de WL** (ola 1b) se verifican sobre los bytes tal como llegan, sin normalizar, porque WL no normalizaba. Detalle en la sección 9 (6.2.8). |
| Tope de cálculo | Cola con un máximo de cálculos simultáneos | **Tamaño:** el tope sale de la memoria del servicio: con 46 MiB por cálculo, 50 simultáneos son unos 2,3 GiB (ADR-0005). `UV_THREADPOOL_SIZE` se fija igual al tope de la cola, porque libuv trae 4 hilos y el cálculo corre ahí. **Orden:** el freno se consulta **antes** de pedir lugar en la cola; un intento frenado no calcula. **Espera:** si una petición espera más que el límite, responde «intenta más tarde» (503 con `Retry-After`) y **no cuenta como intento fallido** en ningún contador, para que la carga ajena no frene a nadie. **Cupo por origen:** cada origen tiene como máximo N lugares a la vez en la cola (propuesta: 5), para que uno solo no la llene. |
| Cuenta inexistente | Hash de relleno | Se calcula un Argon2id contra un hash fijo de relleno, para que el tiempo y la respuesta sean iguales (GEN-032; ASVS 6.3.1). |
| Contraseñas de WL envueltas (ola 1b) | `argon2id(bcrypt)` o `argon2id(sha256)` (ADR-0005 A1) | Verificarlas exige calcular bcrypt, que Node no trae: **hace falta una biblioteca** (candidata `bcryptjs` 3.0.3, sección 10). Solo cuando llegue MIG (ola 1b); en la 1a no hay cuentas de WL. Al entrar bien, se rehace el hash con el formato nuevo (ADR-0005). |
| Token de sesión | `randomBytes(32)` (256 bits), en base64url | Se guarda solo `sha256` de la **cadena base64url** (no de los bytes), igual que la calcula `sesion_actual()` en la base: `sha256(convert_to(token, 'UTF8'))`. Se busca por igualdad del hash en un índice único. Comparar hashes en la base no filtra tiempo útil del token. |
| Cookie de sesión | `__Host-labden-sesion` | `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain`. **Sin `Max-Age`** (cookie de sesión del navegador); los vencimientos reales los impone la base (ADR-0002). |
| Enlaces de un solo uso | `randomBytes(32)` | Sección 4. |
| Códigos de respaldo | `randomBytes(15)` (120 bits) por código, en base32 | 10 códigos por generación. Con 112 bits o más basta un hash estándar (ASVS 6.5.2): se guarda `sha256`. Se muestran una sola vez. Un uso los consume (ACC-031), en una sola sentencia atómica. Generar nuevos borra los anteriores (ACC-036). |
| Secreto TOTP | `randomBytes(20)` (160 bits), cifrado en reposo | Lo genera el servicio, no la biblioteca. **Cifrado:** `aes-256-gcm` de `crypto` (`createCipheriv`), nonce de 12 bytes con `randomBytes`. **Dato asociado:** versión de la llave, propósito (`totp`) e id de la cuenta, para que un secreto copiado a otra cuenta o a otro uso no descifre. **Llaves:** un llavero de versiones que entra por variable de entorno validada al arrancar (D8, GEN-150). Se cifra siempre con la vigente y se descifra con la versión que trae cada fila. **Rotación:** se agrega la versión nueva; un trabajo vuelve a cifrar las filas; cuando ninguna fila usa la versión vieja, se retira del llavero. **Qué protege:** solo contra una copia de la base. La llave vive en el mismo servicio, así que no protege si se compromete `apps/auth`. Si AES-GCM cabe en «nada de criptografía hecha a mano» lo decide David (D-0008-9). |
| TOTP | Biblioteca **otpauth** 9.6.0 (pendiente de OK, sección 10) | SHA-1, 6 dígitos, paso de 30 s (lo que aceptan las aplicaciones comunes), ventana de ±1 paso. **Contra reutilización:** se guarda el último paso usado y se acepta solo uno mayor, con un `UPDATE … SET ultimo_paso = $nuevo WHERE cuenta = $c AND ultimo_paso < $nuevo` que debe tocar una fila (atómico; dos peticiones con el mismo código no pasan las dos). Freno propio del factor (sección 3). La prueba de la biblioteca usa los vectores del RFC 6238. |
| Llaves de acceso | Biblioteca **@simplewebauthn/server** 14.2.0 (pendiente de OK, sección 10) | Como **segundo factor** (ADR-0004). `rpID` y orígenes esperados salen de la configuración del servidor, nunca de cabeceras. **Reto:** de un solo uso, guardado en el servidor, atado a la sesión que lo pidió y a su propósito (alta o verificación), con vencimiento de 5 minutos; se consume de forma atómica antes de verificar. Verificación de usuario «preferida». Sin atestación. Se guarda el id de la credencial, la llave pública, el contador y los transportes. **Contador:** las llaves sincronizadas mandan siempre 0, y eso se acepta. Si una llave mandó alguna vez un contador mayor que 0 y luego llega uno igual o menor, se rechaza y queda en la bitácora. |
| Comparaciones de secretos | `timingSafeEqual` | Cookies antifalsificación (ya en P1) y hashes de contraseña. Las búsquedas por hash en la base no lo necesitan. |
| Correo como identificador | Una sola función, `normalizarCorreo` | Recorta espacios, aplica NFC y pasa a minúsculas el correo completo. Se usa al guardar, al buscar, en el freno y en las invitaciones. La base guarda el correo ya normalizado, con un índice único sobre él y un `CHECK` que rechaza un correo con mayúsculas. Así se corrige la POC de ADR-0002, que tenía `correo UNIQUE` distinguiendo mayúsculas pero comparaba con `lower()`. |

### 2. Sesiones y segundo factor
Las sesiones siguen ADR-0002 y ADR-0005: tabla `sesiones` con el hash del token, persona, laboratorio, modo,
`autenticada_en`, último uso, vencimientos y retiro. El disparador de la base impone sus límites.

#### 2.1 Estado del factor, fijo en cada fila
**Columna nueva `estado_factor`**, con tres valores. La escribe solo `labden_auth` al crear la fila, y el disparador
impide cambiarla después. Si el estado cambia, se crea una fila nueva con otro token.

| Valor | Cuándo se crea | Qué permite |
|---|---|---|
| `pendiente` | La persona **tiene un factor dado de alta** y solo pasó la contraseña. Vale en todos los casos: con o sin permisos de GEN-038, también en el portal (ACC-036, D-ACC-11: «quien ya tiene un factor dado de alta lo pasa siempre al entrar»). | **Ningún dato de laboratorio.** La fila nace con `laboratorio_id` nulo, y el disparador rechaza ponerle laboratorio. `sesion_actual()` no la devuelve, así que la aplicación no la ve. Sirve solo para las funciones del servicio de inicio de sesión de la lista cerrada de 2.3. |
| `sin_factor` | La persona **no tiene ningún factor** dado de alta. | Lo normal, **salvo** los permisos de GEN-038 (ACC-030): la base y la aplicación los rechazan. Sirve también para empezar la primera alta (ACC-036). |
| `pasado` | La sesión pasó un factor o un código de respaldo. | Todo lo que den sus permisos. |

#### 2.2 Dónde se impone el estado
**En la base** (`sesion_actual()` y `laboratorio_actual()`):
- una fila `pendiente` no devuelve nada;
- `sesion_actual()` devuelve `estado_factor` y la función que comprueba un permiso de GEN-038 exige `pasado`;
- **el modo acompañamiento y toda función del operador** exigen `pasado` (GEN-038: el operador siempre tiene factor);
- **reinicio por otra persona (ACC-032, D-ACC-15):** la cuenta lleva la marca `factor_reiniciado_en`. Una fila
  `pasado` creada antes de esa marca **cuenta como `sin_factor`** en la siguiente consulta, en todos los laboratorios.
  Nada se reescribe: la comparación está en la función de la base. La marca la pone el reinicio, en la misma
  transacción que lo registra.

**En la aplicación:** la misma regla, como segunda capa. Ninguna ruta confía en la aplicación sola para esto.

#### 2.3 Lista cerrada de lo que hace una sesión `pendiente`
Solo estas funciones del servicio de inicio de sesión, cada una con su ruta y su prueba:
1. **Pasar el factor:** TOTP, llave de acceso o código de respaldo.
2. **Pedir el reinicio** del propio factor en un laboratorio (ACC-032).
   - Para elegir el laboratorio, el servicio devuelve **solo los id y nombres de los laboratorios** donde la persona
     tiene una relación activa. Es una función de la base de lista cerrada que lee únicamente esas dos columnas de la
     persona dueña de la sesión, sin datos de los laboratorios.
   - La solicitud queda en la bitácora de ese laboratorio. La escribe `labden_auth` con una función de la base que fija
     el laboratorio desde la relación de la persona, nunca desde el cuerpo de la petición.
3. **Cancelar** esa solicitud.
4. **Cerrar la sesión.**

Después de un reinicio (ACC-032), la persona ya no tiene factor: entra como `sin_factor`. Desde esa sesión pide otra vez
el enlace de ACC-033 (con su freno) y da de alta el factor nuevo. Mientras tanto, la regla de `sin_factor` le niega los
permisos de GEN-038, como pide ACC-033.

Todo lo demás responde 401 con el mismo cuerpo que una sesión inexistente.

#### 2.4 Entrada en dos pasos y renovación
1. La contraseña correcta crea la fila (`pendiente` o `sin_factor`).
2. Pasar el factor **crea una fila nueva** con `pasado` y otro token, y borra la `pendiente` (ASVS 7.2.4).

La sesión `pendiente` vence a los **10 minutos** sin pasar el factor (propuesta). Si se pasa el tope de intentos de esa
sesión (sección 3), se borra.

**Renovación del identificador:** siempre como fila nueva (ADR-0002). Ocurre:
- al entrar;
- al pasar el factor;
- al cambiar de laboratorio (GEN-102);
- cuando cambian permisos o estado (ACC-013);
- después de la primera alta de un factor (2.5).

La ventana de gracia de 30 s y la detección de reutilización (GEN-042) no cambian.

#### 2.5 Primera alta y sesiones abiertas
- Al terminar la primera alta, la sesión que la hizo se renueva como `pasado`.
- **Las demás sesiones de la persona se cierran** (propuesta D-0008-8): eran `sin_factor` y ahora la persona tiene
  factor. Si siguieran abiertas, contradirían «quien tiene factor lo pasa siempre al entrar».

#### 2.6 Quién lee `sesiones`
- La lee `labden_auth`. La tabla no tiene seguridad por filas porque la aplicación no tiene ningún permiso sobre ella
  (ADR-0002, tablas globales). `labden_auth` **no** tiene `BYPASSRLS` ni superusuario.
- La aplicación nunca lee `sesiones`: usa `laboratorio_actual()` y `sesion_actual()` con el token.

#### 2.7 Cerrar sesión
Cerrar sesión **borra la fila** (ADR-0005). No basta con marcarla retirada: la ventana de gracia de 30 s es solo para
la renovación.

### 3. Freno de intentos (GEN-033)
- Contadores en Postgres, separados por acción (ADR-0003, sin cambios):
  - **por identificador normalizado** (`normalizarCorreo`), exista o no la cuenta;
  - **por origen**, con IPv6 por prefijo /64.
- **Contador aparte para el segundo factor** (corrige el hueco de la ronda 1):
  - **Por cuenta, acción `segundo_factor`:** con los mismos números de GEN-033 (a): después de 5 fallos seguidos, cada
    intento espera más, hasta 15 minutos, sin bloqueo total.
    - Cuenta los fallos de TOTP, llave de acceso y código de respaldo.
    - **Solo se reinicia con un factor correcto** o al atender un reinicio (ACC-032). **Una contraseña correcta no lo
      toca**, así que entrar otra vez con la contraseña no da más intentos de adivinar el TOTP.
  - **Por sesión `pendiente`:** como máximo 10 intentos (propuesta). Después la sesión se borra y hay que volver a poner
    la contraseña, que pasa por su propio contador.
  - Con 5 intentos y 15 minutos de espera máxima, adivinar un TOTP de 6 dígitos con ventana de ±1 toma, en promedio,
    años. El cálculo va en la prueba.
- **Contadores de los enlaces:** pedir enlaces (recuperación, ACC-033, primera alta) y usar invitaciones tienen sus
  propios contadores por cuenta y por origen (GEN-033, D-ACC-22).

#### 3.1 Dirección de origen
- **El origen sale de un número fijo de saltos de confianza**, contado desde la derecha de `X-Forwarded-For`. Se
  configura en el servidor (`LABDEN_SALTOS_CONFIABLES`, validada al arrancar).
  - Con 0 se usa la dirección del socket y la cabecera se ignora.
  - Con N > 0, la entrada que se usa es la N-ésima desde la derecha.
- **Si la cabecera trae menos de N entradas**, o una entrada que no es una dirección válida, la petición se rechaza con
  400. Nunca se cae al socket ni a la primera entrada.
- **Normalización:** una IPv6 que encierra una IPv4 (`::ffff:a.b.c.d`) se trata como esa IPv4 antes de contar.
- Lo que está a la izquierda de los saltos de confianza nunca se usa.
- **Next.js no es un salto de confianza** (P2, punto 5).
- **Producción:** la variable es obligatoria y mayor que 0. Si falta, el servicio no arranca (GEN-150).
- **Local:** 0.

### 4. Enlaces de un solo uso
**Generación:**
- `randomBytes(32)`; se guarda `sha256`.
- Cada enlace lleva su **tipo** (recuperación, reinicio ACC-033, primera alta ACC-036, invitación) y su **cuenta**. La
  invitación lleva laboratorio y correo, porque la cuenta puede no existir aún (ACC-050).
- Un enlace de un tipo no sirve para otro (ASVS 6.6.2).
- Un enlace nuevo invalida los anteriores del mismo tipo para la misma cuenta (ACC-041).
- Vencen según la SPEC: 15 minutos (GEN-036, ACC-033 y ACC-036) y 72 horas (GEN-031).

**Atados a la sesión que los pidió** (corrige el hueco de la ronda 1). Los enlaces de **primera alta** y de
**ACC-033** guardan el hash del token de la sesión que los pidió, y solo los canjea **esa misma sesión**:
- si el enlace se abre en otro navegador, la página pide entrar primero y luego reintentar;
- **quien solo tiene la contraseña y lee el correo de otra persona** no puede dar de alta su factor con un enlace que
  pidió el dueño en su propia sesión;
- **quien tiene la contraseña y pide su propio enlace** necesita además el correo, que es justo lo que ACC-033 y ACC-036
  exigen;
- si la sesión que lo pidió se renovó (fila nueva), el enlace sigue a la renovación, porque guarda la sesión de origen
  y la cadena de renovación.

**Canje:**
- El correo trae un enlace a una **página** (GET), que no consume nada y solo muestra un botón.
- El botón manda un **POST** con la cookie antifalsificación de P1, y ese POST consume el enlace.
- El consumo es una sentencia atómica: `UPDATE … SET usado_en = now() WHERE hash = $h AND usado_en IS NULL AND
  vence > now() … RETURNING`. Si no toca una fila, el enlace no sirve.
- Así, un lector de correo que abre enlaces por su cuenta no lo gasta.

**Recuperación (GEN-036) e invitación (GEN-031):** no van atados a una sesión, porque quien los usa no tiene sesión.
Siguen la misma forma de página más POST.

### 5. Topología: el inicio de sesión no pasa por Next.js
**Producción:**
- El navegador ve un solo origen (ADR-0007). Un **balanceador** reparte por camino:
  - `/auth/*` va directo al servicio de inicio de sesión;
  - `/api/*` va al servicio de la aplicación;
  - lo demás va a Next.js.
- Así la cookie `__Host-` vale para todos y el `rpID` de WebAuthn es ese dominio.
- Las **cabeceras de seguridad y la protección antifalsificación de ADR-0007** se aplican también en `/auth/*`,
  incluido el formulario de entrada (contra el inicio de sesión forzado).

**Ingreso de Cloud Run:**
- `apps/auth` y Next.js limitan el suyo a «interno y balanceador», para que nadie salte el balanceador usando la
  dirección `*.run.app`.
- Las llamadas de la aplicación a `apps/auth` (sección 6) necesitan llegar por la red interna. Eso exige configurar la
  salida de la aplicación por la VPC (con «Direct VPC egress» o un conector) y autenticar la llamada con una cuenta de
  servicio. Ese detalle va en el plan de despliegue.

**Pendiente:**
- El número exacto de saltos de confianza se mide en staging con un servidor de eco. Con el balanceador de Google suelen
  ser 2: cliente y balanceador.
- El balanceador es un servicio pagado (del orden de 20 USD al mes, D4), así que entra en el plan de despliegue con el
  OK de David.

**Local:**
- Next.js reenvía `/auth/*` y `/api/*` (D4) solo por comodidad.
- `apps/auth` corre con 0 saltos de confianza.
- Las pruebas del freno por origen van directo a `apps/auth`.

### 6. Llamadas entre servicios
La aplicación llama a `apps/auth` para cambiar de laboratorio (GEN-102) y para renovar la sesión cuando cambian permisos
(ACC-013). Reglas:
- **Van autenticadas entre servicios:** cuenta de servicio en producción; secreto compartido por variable de entorno en
  local.
- **La prueba es el token de la sesión**, que la aplicación reenvía tal cual. `apps/auth` saca la persona del token,
  **nunca** de un campo del cuerpo.
- **El laboratorio destino lo valida la base:** el disparador de `sesiones` exige una relación activa de la persona con
  ese laboratorio y rechaza los demás (ADR-0002).
- No pasan por el freno por origen, porque no son intentos de entrada. Sí exigen una sesión válida y no `pendiente`.
- Ninguna llamada del servidor de Next.js inicia sesión en nombre del navegador.
- El plan P5 decía que la ruta de GEN-042 era «la única» entre servicios. Se corrige: son tres (GEN-042, GEN-102 y
  ACC-013), todas con estas reglas.

### 7. Reconfirmación (GEN-039) y cambios sensibles
- Siguen ADR-0004 y ACC-036: la reconfirmación pide el factor si la persona lo tiene y vale para una sola acción.
- **No renueva el identificador:** la acción que se reconfirma corre en la misma sesión. Es desviación de ASVS 7.2.4
  (sección 9).
- **Cambiar el correo de la cuenta no existe en la SPEC**, así que no se construye. Si se agrega, exigirá reconfirmación
  (ASVS 7.5.1).

### 8. Lista de palabras del contexto (ASVS 6.1.2 y 6.2.11)
- Además de la lista local de comunes y de Have I Been Pwned (ADR-0005), se rechazan las contraseñas que contengan:
  - «labden», «laboratorio» o «dental»;
  - el correo de la persona, o su parte antes de la arroba;
  - el nombre del laboratorio en el que se registra.
- La lista vive en el código, junto a la regla, y se prueba.
- **Propuesta:** la SPEC (GEN-034) habla de contraseñas comunes o filtradas, no de palabras del contexto. Decide David
  (D-0008-4).

### 9. Criterio de aceptación: OWASP ASVS 5.0 nivel 2, V6 y V7
**Fuente:** capítulos `0x15-V6-Authentication.md` y `0x16-V7-Session-Management.md` de OWASP ASVS, carpeta `5.0/en` de
la rama `master`, leídos el 2026-12-10. La carpeta no trae etiqueta de versión, así que al implementar se fija la
versión publicada.

**Requisitos de V6 de nivel 1 y 2** en esa fuente:
- 6.1.1–6.1.3, 6.2.1–6.2.12, 6.3.1–6.3.4, 6.4.1–6.4.4, 6.5.1–6.5.5, 6.6.1–6.6.3 y 6.8.1–6.8.4;
- 6.7 es solo de nivel 3;
- no hay 6.5.6 a 6.5.8 de nivel 1 o 2.

Cada fila se vuelve una prueba en P5 o P6, que cita su ID. «No aplica» dice por qué. **Desviación** quiere decir que no
se cumple tal cual y que espera la decisión de David (D-0008-10). Si David rechaza una desviación, la fila se cumple tal
como la pide ASVS, y el plan P5 o P6 se ajusta antes de construir.

| ASVS | Estado | Cómo se cumple |
|---|---|---|
| 6.1.1, 6.3.1 | Cumple | Freno de GEN-033 (sección 3), con contador aparte para el factor, sin bloqueo total. Hash de relleno para cuentas inexistentes. |
| 6.1.2, 6.2.11 | Cumple si se aprueba D-0008-4 | Lista de palabras del contexto (sección 8). |
| 6.1.3, 6.3.4 | Cumple | Vías de entrada documentadas: contraseña y factor (este ADR), recuperación (GEN-036) e invitación (GEN-031). No hay otras. |
| 6.2.1 a 6.2.7, 6.2.9, 6.2.10 | Cumple | GEN-034: 15 caracteres mínimo, máximo 256 (64 o más permitidos), sin reglas de composición. GEN-040 y ACC-011: cambio con la actual. Campos `type=password`, pegar y gestores permitidos, ver mientras se escribe (P10). Sin rotación periódica. |
| 6.2.8 | **Desviación** | ASVS pide verificar la contraseña tal como se escribió, sin cambios. Aquí las nuevas se normalizan a NFC, para que la misma contraseña escrita en dos teclados distintos sea la misma. Las de WL se verifican sin normalizar (sección 1). |
| 6.2.12 | **Desviación parcial** | Se consulta Have I Been Pwned por rango (ADR-0005). Si el servicio no responde, se acepta la contraseña solo con la lista local y queda anotado para revisarla en el siguiente cambio. Bloquear el alta por una caída externa dejaría fuera a la gente. |
| 6.3.2 | Cumple | No hay cuentas por defecto. Los operadores los crea el **script de instalación** (plan D8), sin contraseña, y la fijan por un enlace de recuperación. |
| 6.3.3 | **Desviación** | ASVS pide segundo factor para entrar a la aplicación. Aquí es obligatorio solo para GEN-038 y opcional para los demás, incluido el portal (ADR-0004, ACC-072). Control compensatorio: quien tiene factor lo pasa siempre (sección 2), y la reconfirmación de GEN-039. Decide David (D-0008-5). |
| 6.4.1 | Cumple | Enlaces de alta e invitación de un solo uso que vencen. No hay contraseñas iniciales. |
| 6.4.2 | Cumple | Sin pistas ni preguntas secretas. |
| 6.4.3 | Cumple | La recuperación de contraseña no quita el segundo factor: tras recuperar, la persona entra con contraseña y factor. |
| 6.4.4 | Cumple | Perder el factor: reinicio por un titular a solicitud de la persona, con reconfirmación y enlace al correo (ACC-032, ACC-033), o rescate (GEN-051). El operador, pendiente (ACC-035). |
| 6.5.1 | Cumple | TOTP con último paso guardado de forma atómica; códigos de respaldo, retos y enlaces consumidos de forma atómica. |
| 6.5.2, 6.5.3, 6.5.4 | Cumple | Códigos de respaldo de 120 bits con `sha256`; todos los secretos con `randomBytes`. |
| 6.5.5 | **Desviación** | TOTP de 30 s, cumple. Los enlaces por correo no son un factor de autenticación: son recuperación o confirmación del correo, con 15 minutos (GEN-036). ASVS pide 10 minutos para los códigos fuera de banda. Decide David (D-0008-6). |
| 6.6.1 | No aplica | Sin SMS (ADR-0004). |
| 6.6.2, 6.6.3 | Cumple | Enlaces atados a su tipo, a su cuenta y, los de alta, a la sesión que los pidió; de 256 bits; con freno de GEN-033. |
| 6.8.x | No aplica | No hay proveedores de identidad externos. |
| 7.1.1, 7.3.1, 7.3.2 | Cumple | 30 minutos sin uso, 12 horas máximo, más estricto por laboratorio (GEN-037). Coincide con NIST SP 800-63B rev. 4 para AAL2. |
| 7.1.2 | Decide David | La SPEC no fija un máximo de sesiones simultáneas. Propuesta: sin máximo, con la lista visible de 7.5.2 (D-0008-1). |
| 7.1.3, 7.6.1 | No aplica | No hay inicio de sesión federado. |
| 7.2.1 a 7.2.3 | Cumple | La base verifica la sesión (`sesion_actual()`); token opaco de 256 bits. |
| 7.2.4 | **Desviación parcial** | Se renueva al entrar, al pasar el factor, al cambiar de laboratorio y al cambiar permisos. No se renueva al reconfirmar (sección 7). La ventana de gracia de 30 s deja vivo el token viejo ese tiempo (ADR-0005). |
| 7.4.1, 7.4.2 | Cumple | Cerrar sesión borra la fila. Suspender o dar de baja cierra las sesiones de ese laboratorio (ACC-054), y la base corta el acceso al instante. Desactivar la cuenta cierra todas. |
| 7.4.3 | Decide David | Al cambiar o quitar un factor se **ofrece** cerrar las demás sesiones (D-0008-2). La primera alta las cierra siempre (D-0008-8). |
| 7.4.4 | Cumple | Botón de salir visible en toda pantalla con sesión (P10). |
| 7.4.5 | Decide David | Un titular del permiso protegido cierra las sesiones de una persona **en su laboratorio**; el operador, en ADM (ola 1b) (D-0008-2). |
| 7.5.1 | **Desviación parcial** | Cambiar factores y códigos exige pasar el factor existente (ACC-036), no la contraseña ni una reconfirmación aparte. ASVS pide reconfirmar. Cambiar la contraseña sí pide la actual (ACC-011). |
| 7.5.2 | Decide David | La persona ve sus sesiones activas (dispositivo aproximado por agente de usuario, hora; sin ubicación, como D-AUD-9) y cierra una o todas tras reconfirmar (GEN-041) (D-0008-1). |
| 7.6.2 | Cumple | Ninguna sesión se crea sin una acción de la persona. |

### 10. Bibliotecas (D1: se marcan antes de instalar)
| Paquete | Versión | Licencia | Mantenedores en npm | Para qué | Notas |
|---|---|---|---|---|---|
| `otpauth` | 9.6.0 | MIT | **1** (hectormolinero) | TOTP | Una dependencia: `@noble/hashes` 2.4.0 (MIT, 1 mantenedor). Sin scripts de instalación. Unos 4,6 millones de descargas por semana. Alternativa: `otplib` 13.6.0 (MIT, 1 mantenedor, 6 subpaquetes). |
| `@simplewebauthn/server` | 14.2.0 | MIT | **1** (iamkale) | Llaves de acceso | Dependencias: `@peculiar/*` (MIT, 3 mantenedores), `reflect-metadata` (Apache-2.0), `@hexagon/base64` (MIT), `@levischuck/tiny-cbor` (MIT). Es la biblioteca de WebAuthn de servidor más usada en Node (unos 14 millones de descargas por semana); `@better-auth/passkey` la usa por dentro. |
| `bcryptjs` | 3.0.3 | BSD-3-Clause | **1** (dcode) | Verificar contraseñas de WL envueltas | Solo en la ola 1b (MIG). JavaScript puro, sin scripts. |

**Las bibliotecas más usadas para cada función tienen un solo mantenedor en npm.** Mitigación:
- versión exacta y lockfile;
- `npm ci --ignore-scripts`;
- pruebas con los vectores del RFC 6238 (TOTP) y con las respuestas de ejemplo de WebAuthn de la biblioteca;
- cada subida de versión pasa por `revisor-seguridad`;
- un módulo propio envuelve cada biblioteca, para poder cambiarla sin tocar el resto.

**Instalarlas espera el OK de David.**

### 11. Esquema que P3 debe crear (resumen; el detalle va en el plan de P3)
Todas son tablas **globales** de ADR-0002: sin `laboratorio_id` de inquilino, sin permisos para la aplicación, y solo
`labden_auth` las toca.
- **`cuentas`:**
  - `correo` normalizado, único;
  - `factor_reiniciado_en`;
  - si tiene factor (se deriva de las tablas de factores).
- **`credenciales`:** la cadena PHC y su origen (`nueva` o `wl_envuelta`).
- **`sesiones`:** lo de ADR-0002 más:
  - `estado_factor` (fijo; reglas de 2.1 en el disparador);
  - `creada_en`;
  - `renovada_de` (para la cadena de renovación de 2.4 y de la sección 4);
  - agente de usuario resumido (para 7.5.2, sin dirección IP).
- **`factores_totp`:**
  - secreto cifrado;
  - versión de la llave;
  - `ultimo_paso`.
- **`llaves_acceso`:**
  - id de la credencial (único);
  - llave pública;
  - contador;
  - transportes.
- **`retos_webauthn`:**
  - hash del reto;
  - sesión;
  - propósito;
  - vencimiento;
  - `usado_en`.
- **`codigos_respaldo`:**
  - cuenta;
  - hash;
  - `usado_en`.
- **`enlaces`:**
  - hash;
  - tipo;
  - cuenta, o laboratorio y correo si es invitación;
  - sesión de origen (solo alta y ACC-033);
  - vencimiento;
  - `usado_en`.
- **`solicitudes_reinicio_factor`** (ACC-032): esta sí lleva `laboratorio_id` y seguridad por filas, porque vive en la
  bitácora del laboratorio.
- **`intentos`:** los contadores del freno, por acción, identificador u origen.
- **`registro_sesiones`:** como ADR-0002, más `estado_factor`.

El mapeo exacto contra la lista de tablas de ADR-0002 va en el plan de P3.

### 12. Qué cambia en otros ADR al aceptarse
- **ADR-0003:** su estado dice «opción 1 sustituida por ADR-0008», incluida la frase que tomaba a Next.js como salto de
  confianza. Lo demás sigue.
- **ADR-0002:**
  - «Better Auth» pasa a «servicio de inicio de sesión»;
  - `sesiones` suma `estado_factor`, `renovada_de` y el agente de usuario;
  - `cuentas` suma `factor_reiniciado_en`;
  - `sesion_actual()` aplica las reglas de 2.2;
  - el correo se guarda normalizado (sección 1);
  - en «Pendiente», la línea «Confirmar con Better Auth» se sustituye por «token de 256 bits guardado como hash
    (ADR-0008)».
- **ADR-0005:**
  - el token tiene 256 bits (ADR-0005 no fijaba un número; el piso de 128 bits venía de ADR-0002 y ADR-0003);
  - cerrar sesión borra la fila.
- **ADR-0004:** su fuente sobre Better Auth deja de aplicar. La reconfirmación ya decía «no nativa»: se escribe y se
  prueba aparte.
- **Plan de cimientos:**
  - P3 crea el esquema de la sección 11;
  - P5 y P6 se rehacen sobre este ADR, con la tabla ASVS de la sección 9 como lista de pruebas;
  - P5 corrige «la única ruta entre servicios» (sección 6);
  - en la sección 8 del plan sale `better-auth` y entran las bibliotecas de la sección 10 de este ADR;
  - `engines` sube a `>=24.7 <25` (riesgo alto, PR aparte con OK de David).
- **Forma de esos ajustes:** van en el mismo PR que acepte este ADR, como notas con fecha al pie de cada ADR. Nunca se
  reescribe lo decidido.

### 13. Decisiones abiertas para David
| ID | Pregunta | Propuesta |
|---|---|---|
| D-0008-1 | ¿Máximo de sesiones simultáneas por cuenta? ¿La persona ve la lista de sus sesiones? | Sin máximo; sí a la lista, con cierre de una o todas (GEN-041) tras reconfirmar |
| D-0008-2 | Al cambiar o quitar un factor, ¿se ofrece cerrar las demás sesiones? ¿Un titular puede cerrar las sesiones de una persona en su laboratorio? | Sí a los dos |
| D-0008-3 | *(Retirada en la ronda 2: cambiar el correo no está en la SPEC y no se construye; sección 7.)* | — |
| D-0008-4 | ¿Se rechazan las contraseñas con palabras del contexto (sección 8)? | Sí |
| D-0008-5 | ASVS 6.3.3 pide segundo factor para todos; ADR-0004 lo hace obligatorio solo con GEN-038. ¿Se mantiene? | Se mantiene, como desviación documentada |
| D-0008-6 | ¿Los enlaces por correo vencen a los 10 minutos de ASVS o a los 15 de GEN-036? | 15 (GEN-036), como desviación documentada |
| D-0008-7 | OK a `otpauth` 9.6.0 y `@simplewebauthn/server` 14.2.0 (ahora) y a `bcryptjs` 3.0.3 (ola 1b) | Sí |
| D-0008-8 | Al terminar la primera alta de un factor, ¿se cierran las demás sesiones de la persona? | Sí (sección 2.5) |
| D-0008-9 | ¿Cifrar el secreto TOTP con `aes-256-gcm` de `crypto` cabe en «nada de criptografía hecha a mano»? Es una primitiva estándar de Node, compuesta con nonce aleatorio y dato asociado. | Sí; la alternativa (KMS de Google) agrega un servicio pagado y una llamada de red en cada verificación |
| D-0008-10 | ¿Se aceptan las desviaciones de ASVS de la sección 9 (6.2.8, 6.2.12, 6.3.3, 6.5.5, 7.2.4, 7.5.1)? | Sí, cada una con su control compensatorio |
| D-0008-11 | ¿Se adelanta la revisión experta (ADR-0002) para que cubra P5 y P6, antes de abrir la ola 1a a usuarios, en vez de esperar a la ola 1b? | Sí |

## Opciones consideradas
1. **Autenticación propia con primitivas de Node y dos bibliotecas (esta propuesta).**
   - **A favor:** cumple ADR-0002 y ADR-0005 tal como están y no depende de un marco de autenticación de un solo
     mantenedor. Buena parte de lo que aportaba Better Auth ya se escribía encima: sesión por laboratorio, freno,
     invitaciones, plazos y contraseñas de WL.
   - **En contra:** más código propio en la parte más sensible.
   - **Mitigación:**
     - la tabla ASVS como lista de pruebas;
     - `revisor-seguridad` en cada PR;
     - `auditor-fable`;
     - la revisión experta (D-0008-11).
2. **Better Auth solo para credenciales** (P2, salida 2). Es frágil: sus rutas crean su propia sesión. Descartada por
   David.
3. **Aceptar el token en claro** (P2, salida 3). Contradice ADR-0002 y ADR-0005. Descartada.
4. **Proveedor externo o Keycloak** (ADR-0003, opciones 2 y 3). Sus riesgos ya están descritos. Descartada.

## Consecuencias
**Pruebas obligatorias** (además de las de ADR-0003, 0004 y 0005):
- **ASVS y vectores:**
  - una por cada fila aplicable de la tabla ASVS;
  - vectores de Argon2id (RFC 9106) y de TOTP (RFC 6238).
- **Estado del factor:**
  - una sesión `pendiente` no lee ningún dato de laboratorio, ni siquiera de alguien sin permisos de GEN-038;
  - una sesión `pendiente` no puede tomar laboratorio, ni por la ruta de cambio ni escribiendo la fila;
  - `estado_factor` no se puede cambiar en una fila existente;
  - una sesión `sin_factor` no usa permisos de GEN-038, el modo acompañamiento ni funciones del operador;
  - un reinicio (ACC-032) hace que una sesión `pasado` abierta en otro laboratorio pierda sus permisos de GEN-038 en la
    siguiente consulta.
- **Freno:**
  - una contraseña correcta no reinicia el contador del factor; volver a entrar con la contraseña no da más intentos de
    TOTP;
  - pasar el tope de intentos de una sesión `pendiente` la borra;
  - un `X-Forwarded-For` inventado no cambia el contador, con 0 saltos y con 2;
  - una cabecera con menos entradas que los saltos se rechaza;
  - `::ffff:a.b.c.d` cuenta igual que `a.b.c.d`;
  - una espera en la cola de Argon2 no cuenta como intento fallido;
  - el tope de cálculos de Argon2 no deja caer el servicio bajo carga, medido en un entorno aislado.
- **Un solo uso:**
  - un TOTP reutilizado se rechaza, también con dos peticiones al mismo tiempo;
  - un código de respaldo sirve una sola vez, también con dos peticiones al mismo tiempo;
  - un reto de WebAuthn sirve una sola vez;
  - un enlace de un tipo no sirve para otro.
- **Enlaces atados a la sesión:**
  - el enlace de primera alta o de ACC-033 canjeado desde otra sesión se rechaza;
  - un GET al enlace no lo consume.
- **Correo:** dos correos que solo difieren en mayúsculas son la misma cuenta.

**Revisión experta:** ADR-0002 la pedía antes de la ola 1b. Se propone adelantarla (D-0008-11).

**Para cambiar de opinión:** cada biblioteca va envuelta en un módulo propio. Pasar después a un proveedor externo
exige migrar cuentas, igual que antes.

## Bitácora
- **2026-12-10, ronda 1:**
  - `auditor-de-plan`: APROBADO CON CONDICIONES (1 a 9);
  - `auditor-fable`: RECHAZADO (B1 a B4).
- **2026-12-10, ronda 2.** Corregido:
  - **B1 y condición 2:** estado del factor fijo por fila; una sesión `pendiente` sin datos de laboratorio; el operador
    y el acompañamiento exigen `pasado`; la solicitud de ACC-032 por una función de lista cerrada; la primera alta
    cierra las demás sesiones.
  - **B2 y condición 1:** la marca `factor_reiniciado_en` en la cuenta, en lugar de «no vuelve a nula».
  - **B3 y condición 3:** un contador aparte para el factor, más un tope por sesión `pendiente`.
  - **B4:** los enlaces van atados a la sesión que los pidió, y se canjean con POST y antifalsificación.
  - **Condiciones 4 a 9 y lo no bloqueante de las dos auditorías:**
    - `X-Forwarded-For` corto y direcciones IPv4 encerradas en IPv6;
    - NFC y las capas de WL;
    - `engines` y la comprobación al arrancar;
    - la cola de Argon2 y el cupo por origen;
    - las precisiones y desviaciones de ASVS;
    - el llavero y la rotación de la llave TOTP;
    - el consumo atómico;
    - la función `normalizarCorreo`;
    - las reglas entre servicios;
    - el esquema de la sección 11;
    - ADR-0007 en `/auth/*`;
    - el contador 0 de las llaves sincronizadas;
    - los números marcados como propuestas;
    - la cita de bits de ADR-0005.

## Fuentes (consultadas 2026-12-10)
- `docs/planes/cimientos-investigacion-better-auth.md` (P2, PR #17)
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x15-V6-Authentication.md
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x16-V7-Session-Management.md
- https://nodejs.org/api/crypto.html (argon2, «Added in: v24.7.0»; randomBytes; timingSafeEqual; createCipheriv)
- RFC 9106 (Argon2), RFC 6238 (TOTP), W3C Web Authentication Level 3
- https://docs.cloud.google.com/run/docs/container-contract
- Registro npm de `otpauth`, `otplib`, `@simplewebauthn/server`, `bcryptjs` (versiones, licencias y mantenedores, 2026-12-10)
