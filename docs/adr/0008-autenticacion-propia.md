# ADR-0008: Autenticación y sesiones propias, sin Better Auth

- **Estado:** propuesto, ronda 3 (espera la aprobación de David antes de construir)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Sustituye:** en ADR-0003, la opción 1 («Better Auth en nuestra base») y su «Ajuste por ADR-0002» en lo que dice de
  Better Auth, incluida la frase de ADR-0003 (líneas 51 a 53) que toma a Next.js como salto de confianza para leer el
  origen. El resto de ADR-0003 sigue: servicio aparte con `labden_auth`, sin complemento de organizaciones, freno de
  GEN-033 y sus pruebas.
- **Ajusta (al aceptarse):** ADR-0002, ADR-0004 y ADR-0005, con notas con fecha al pie (sección 12).
- **Cumple, con desviaciones documentadas:**
  - GEN-030 a GEN-045, GEN-006, GEN-102 y GEN-203;
  - de la SPEC de ACC: ACC-001 a ACC-013, ACC-030 a ACC-036, ACC-041, ACC-050, ACC-052, ACC-054 y ACC-072;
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
| Texto de la contraseña | Bytes UTF-8 | **Contraseñas nuevas** (alta, cambio, recuperación): se normalizan a Unicode NFC y se cuentan en puntos de código: mínimo 15 (GEN-034) y máximo 256 (propuesta; ASVS pide permitir al menos 64). **Al verificar:** una cuenta nueva se verifica solo con el texto en NFC; una de WL, solo con los bytes crudos. Nunca hay un segundo intento con otra forma: un intento del usuario cuenta una vez en el freno y ocupa un solo lugar en la cola. **Las capas de WL** (ola 1b) se verifican sobre los bytes tal como llegan, sin normalizar, porque WL no normalizaba. Detalle en la sección 9 (6.2.8). |
| Tope de cálculo | Cola con un máximo de cálculos simultáneos | **Tamaño:** el tope sale de la memoria del servicio: con 46 MiB por cálculo, 50 simultáneos son unos 2,3 GiB (ADR-0005). `UV_THREADPOOL_SIZE` se fija igual al tope de la cola, porque libuv trae 4 hilos y el cálculo corre ahí. **Orden:** el freno se consulta **antes** de pedir lugar en la cola; un intento frenado no calcula. **Espera:** si una petición espera más que el límite, responde «intenta más tarde» (503 con `Retry-After`) y **no cuenta como intento fallido** en ningún contador, para que la carga ajena no frene a nadie. **Cupo por origen:** cada origen tiene como máximo N lugares a la vez en la cola (propuesta: 5), para que uno solo no la llene. |
| Cuenta inexistente | Hash de relleno | Se calcula un Argon2id contra un hash fijo de relleno, para que el tiempo y la respuesta sean iguales (GEN-032; ASVS 6.3.1). |
| Contraseñas de WL envueltas (ola 1b) | `argon2id(bcrypt)` o `argon2id(sha256)` (ADR-0005 A1) | Verificarlas exige calcular bcrypt, que Node no trae: **hace falta una biblioteca** (candidata `bcryptjs` 3.0.3, sección 10). Solo cuando llegue MIG (ola 1b); en la 1a no hay cuentas de WL. Al entrar bien, se rehace el hash con el formato nuevo (ADR-0005). |
| Token de sesión | `randomBytes(32)` (256 bits), en base64url | Se guarda solo `sha256` de la **cadena base64url** (no de los bytes), igual que la calcula `sesion_actual()` en la base: `sha256(convert_to(token, 'UTF8'))`. Se busca por igualdad del hash en un índice único. Comparar hashes en la base no filtra tiempo útil del token. |
| Cookie de sesión | `__Host-labden-sesion` | `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain`. **Sin `Max-Age`** (cookie de sesión del navegador); los vencimientos reales los impone la base (ADR-0002). |
| Enlaces de un solo uso | `randomBytes(32)` | Sección 4. |
| Códigos de respaldo | `randomBytes(15)` (120 bits) por código, en base32 | 10 códigos por generación. Con 112 bits o más basta un hash estándar (ASVS 6.5.2): se guarda `sha256`. Se muestran una sola vez. Un uso los consume (ACC-031), en una sola sentencia atómica. Generar nuevos borra los anteriores (ACC-036). |
| Secreto TOTP | `randomBytes(20)` (160 bits), cifrado en reposo | Lo genera el servicio, no la biblioteca. **Cifrado:** `aes-256-gcm` de `crypto` (`createCipheriv`), nonce de 12 bytes con `randomBytes`. **Dato asociado:** versión de la llave, propósito (`totp`) e id de la cuenta, para que un secreto copiado a otra cuenta o a otro uso no descifre. **Llaves:** un llavero de versiones que sale de Secret Manager y entra como variable de entorno validada al arrancar (D8, GEN-150); nunca escrito en texto en la configuración del servicio. Se cifra siempre con la vigente y se descifra con la versión que trae cada fila. **Rotación:** se agrega la versión nueva; un trabajo vuelve a cifrar las filas; cuando ninguna fila usa la versión vieja, se retira del llavero. **Qué protege:** solo contra una copia de la base. La llave vive en el mismo servicio, así que no protege si se compromete `apps/auth`. Si AES-GCM cabe en «nada de criptografía hecha a mano» lo decide David (D-0008-9). |
| TOTP | Biblioteca **otpauth** 9.6.0 (pendiente de OK, sección 10) | SHA-1, 6 dígitos, paso de 30 s (lo que aceptan las aplicaciones comunes), ventana de ±1 paso. **Alta:** el secreto nuevo queda inactivo hasta que la persona confirma un código, y ese código fija `ultimo_paso`; un alta sin confirmar vence a los 10 minutos (propuesta). **Contra reutilización:** se guarda el último paso usado y se acepta solo uno mayor, con un `UPDATE … SET ultimo_paso = $nuevo WHERE cuenta = $c AND ultimo_paso < $nuevo` que debe tocar una fila (atómico; dos peticiones con el mismo código no pasan las dos). Freno propio del factor (sección 3). La prueba de la biblioteca usa los vectores del RFC 6238. |
| Llaves de acceso | Biblioteca **@simplewebauthn/server** 14.2.0 (pendiente de OK, sección 10) | Como **segundo factor** (ADR-0004). `rpID` y orígenes esperados salen de la configuración del servidor, nunca de cabeceras. **Reto:** de un solo uso, guardado en el servidor, atado a la sesión que lo pidió y a su propósito (alta o verificación), con vencimiento de 5 minutos; se consume de forma atómica antes de verificar. Verificación de usuario «preferida». Sin atestación. Se guarda el id de la credencial, la llave pública, el contador y los transportes. **Contador:** las llaves sincronizadas mandan siempre 0, y eso se acepta. Si una llave mandó alguna vez un contador mayor que 0 y luego llega uno igual o menor, se rechaza y queda en la bitácora. |
| Comparaciones de secretos | `timingSafeEqual` | Cookies antifalsificación (ya en P1) y hashes de contraseña. Las búsquedas por hash en la base no lo necesitan. |
| Correo como identificador | Una sola función, `normalizarCorreo` | Recorta espacios, aplica NFC y pasa a minúsculas el correo completo. Se usa al guardar, al buscar, en el freno y en las invitaciones. La base guarda el correo ya normalizado, con un índice único sobre él y un `CHECK` que rechaza un correo con mayúsculas. Así se corrige la POC de ADR-0002, que tenía `correo UNIQUE` distinguiendo mayúsculas pero comparaba con `lower()`. |

### 2. Sesiones y segundo factor
Las sesiones siguen ADR-0002 y ADR-0005: tabla `sesiones` con el hash del token, persona, laboratorio, modo,
`autenticada_en`, último uso, vencimientos y retiro. El disparador de la base impone sus límites.

**«Tener factor»** quiere decir tener al menos un TOTP confirmado o una llave de acceso. Los códigos de respaldo solos no
cuentan: sirven para pasar el factor, no para tenerlo.

#### 2.1 Estado del factor, fijo en cada fila
Dos columnas nuevas en `sesiones`, que escribe solo `labden_auth` al crear la fila y que el disparador impide cambiar
después. Si el estado cambia, se crea una fila nueva con otro token.
- **`estado_factor`**, con tres valores (tabla de abajo).
- **`factor_pasado_en`**: la hora en que **la persona pasó el factor de verdad**. Es nula salvo en `pasado`. Una
  renovación (2.4) la **copia tal cual** de la fila anterior, sin ponerle la hora de la renovación.

| Valor | Cuándo se crea | Qué permite |
|---|---|---|
| `pendiente` | La persona **tiene factor** y solo pasó la contraseña. Vale en todos los casos: con o sin permisos de GEN-038, también en el portal (ACC-036, D-ACC-11: «quien ya tiene un factor dado de alta lo pasa siempre al entrar»). | **Ningún dato de laboratorio.** La fila nace con `laboratorio_id` nulo, y el disparador rechaza ponerle laboratorio. Sirve solo para la lista cerrada de 2.3. |
| `sin_factor` | La persona **no tiene factor**. | Lo normal, **salvo** los permisos de GEN-038 (ACC-030), el modo acompañamiento y las funciones del operador. Sirve también para la primera alta (ACC-036) y para el alta después de un reinicio (ACC-033). |
| `pasado` | La sesión pasó un factor o un código de respaldo. | Todo lo que den sus permisos. |

**El disparador valida el estado al insertar, no solo al cambiarlo.** No confía en lo que manda `labden_auth`:
- `pendiente` solo si la persona tiene factor;
- `sin_factor` solo si la persona no tiene factor;
- `pasado` solo de dos formas:
  - con `renovada_de` apuntando a una fila `pendiente` vigente de la misma persona (pasar el factor; `factor_pasado_en`
    igual a la hora de la sentencia);
  - con `renovada_de` apuntando a una fila `pasado` **efectiva** (2.2) de la misma persona, copiando su
    `factor_pasado_en`;
- una fila `pasado` cuyo `factor_pasado_en` sea anterior a `factor_reiniciado_en` de la cuenta se rechaza;
- el acompañamiento solo con `pasado` efectivo.

La única excepción es el alta de un factor desde una sesión `sin_factor` (2.5). La función de la base que confirma el
alta crea la fila `pasado` con `renovada_de` apuntando a esa sesión, en la misma transacción que da de alta el factor.

#### 2.2 Dónde se impone el estado
**Un solo resolutor de la sesión en la base.**
- `sesion_vigente()` es la única función que traduce el token en una sesión. La usan `sesion_actual()`,
  `laboratorio_actual()`, `mis_laboratorios()`, `tocar_sesion()` y toda otra función que reciba el token.
- **Nunca devuelve una fila `pendiente`.**
- Calcula el **estado efectivo**: una fila `pasado` cuyo `factor_pasado_en` sea anterior a `factor_reiniciado_en` de la
  cuenta cuenta como `sin_factor`.
- Las funciones de la lista cerrada de 2.3 usan otro resolutor aparte, `sesion_pendiente()`, que solo devuelve filas
  `pendiente`. Solo lo pueden ejecutar `labden_auth` y esas funciones.

**Reglas sobre el estado efectivo:**
- la función de la base que comprueba un permiso de GEN-038 exige `pasado`. Los permisos son datos de laboratorio que
  la base ya ve por sus políticas (ADR-0002), así que la comprobación puede vivir ahí. Dónde exactamente lo fija el plan
  de P3 y P5; si no pudiera vivir en la base, el PR lo declara y esta línea se corrige;
- **el modo acompañamiento y toda función del operador** exigen `pasado` (GEN-038: el operador siempre tiene factor).

**Reinicio por otra persona (ACC-032, D-ACC-15):**
- la cuenta lleva la marca `factor_reiniciado_en`, y las sesiones viejas quedan degradadas en la siguiente consulta, en
  todos los laboratorios. Nada se reescribe;
- **renovar no recupera el factor**, porque la fila nueva hereda el `factor_pasado_en` viejo y sigue siendo anterior a la
  marca. Si la fila anterior era `pasado` pero ya no lo era en efecto, la renovación crea una `sin_factor`. El disparador
  rechaza cualquier otra forma.

**En la aplicación:** la misma regla, como segunda capa. Ninguna ruta confía en la aplicación sola para esto.

#### 2.3 Lista cerrada de lo que hace una sesión `pendiente`
Solo estas funciones del servicio de inicio de sesión, cada una con su ruta y su prueba:
1. **Pasar el factor:** TOTP, llave de acceso o código de respaldo.
2. **Pedir el reinicio** del propio factor en un laboratorio (ACC-032).
   - **Para elegir el laboratorio**, una función de la base de lista cerrada devuelve **solo el id y el nombre de los
     laboratorios** donde la persona de la sesión tiene una relación activa. No devuelve ningún otro dato.
   - **La solicitud** la registra otra función de lista cerrada. Recibe el token y el id del laboratorio elegido, saca a
     la persona de `sesion_pendiente()` y exige que tenga una relación activa en ese laboratorio; si no, responde «no
     encontrado». La persona nunca sale de un campo de la petición.
   - **Como máximo una solicitud abierta** por persona y laboratorio (índice único parcial). Pedir de nuevo con una
     abierta responde igual y no crea otra.
   - Pedirla tiene su propio freno por cuenta y por origen (sección 3), para que nadie con la contraseña llene la
     bitácora de todos los laboratorios de la persona.
   - La solicitud queda en la bitácora de ese laboratorio.
3. **Cancelar** esa solicitud.
4. **Cerrar la sesión.**

Todo lo demás responde 401 con el mismo cuerpo que una sesión inexistente.

Las dos funciones de la base de esta lista son nuevas frente a ADR-0002, donde `labden_auth` «no ve datos de
laboratorio». Se declaran en la sección 12 como funciones de `labden_funciones` de riesgo alto.

#### 2.4 Entrada en dos pasos y renovación
1. La contraseña correcta crea la fila (`pendiente` o `sin_factor`).
2. Pasar el factor **crea una fila nueva** con `pasado` y otro token, y borra la `pendiente` (ASVS 7.2.4).

**Límites de las filas `pendiente`:**
- vencen a los **10 minutos** sin pasar el factor (propuesta);
- llevan su propio contador de intentos (`intentos_factor`), con un tope de 10 por fila (propuesta, sección 3). Al
  pasarlo, la fila se borra;
- como máximo **5 filas `pendiente` vivas por cuenta** (propuesta). Una nueva borra la más vieja;
- una tarea borra las vencidas.

**Renovación del identificador:** siempre como fila nueva, con `renovada_de` apuntando a la anterior y la misma
`cadena_id` (ADR-0002). La `cadena_id` es un id estable que nace al entrar y se copia en cada renovación. Ocurre:
- al entrar;
- al pasar el factor;
- al cambiar de laboratorio (GEN-102);
- cuando cambian permisos o estado (ACC-013);
- después de dar de alta o quitar un factor (2.5).

La ventana de gracia de 30 s y la detección de reutilización (GEN-042) no cambian.

#### 2.5 Altas, bajas de factores y sesiones abiertas
- **Al dar de alta un factor desde una sesión `sin_factor`:** pasa tanto en la primera alta (ACC-036) como en el alta
  después de un reinicio (ACC-033).
  - La sesión que lo hizo se renueva como `pasado`.
  - **Las demás sesiones de la persona se cierran** (propuesta D-0008-8): eran `sin_factor` y ahora la persona tiene
    factor. Si siguieran abiertas, contradirían «quien tiene factor lo pasa siempre al entrar».
  - **Esta regla sostiene el cierre de B1** (ronda 1): si David la rechaza, quedarían vivas hasta 12 horas sesiones
    `sin_factor` de quien ya tiene factor, incluida la de un tercero que solo tenía la contraseña.
- **Al quitar el último factor:**
  - se borran también sus códigos de respaldo;
  - la sesión se renueva como `sin_factor`;
  - las demás sesiones se cierran.
  - **Dar de alta otro factor después** sigue la regla de la primera alta, con un enlace al correo (propuesta
    D-0008-12). Si no, ACC-036 no tiene camino: pide pasar un factor que ya no existe.

#### 2.6 Quién lee `sesiones`
- La lee `labden_auth`. La tabla no tiene seguridad por filas porque la aplicación no tiene ningún permiso sobre ella
  (ADR-0002, tablas globales). `labden_auth` **no** tiene `BYPASSRLS` ni superusuario.
- La aplicación nunca lee `sesiones`: usa las funciones de 2.2 con el token.

#### 2.7 Cerrar sesión
Cerrar sesión **borra la fila** (ADR-0005). No basta con marcarla retirada: la ventana de gracia de 30 s es solo para
la renovación.

#### 2.8 Reinicio del factor de otra persona (ACC-032, ACC-033 y ACC-034)
**Cómo llega:**
- El titular lo pide a la API.
- La API obtiene de la base el **comprobante de un solo uso** del plan (P6), que exige reconfirmación, permiso, relación
  activa y **una solicitud abierta de la persona en ese laboratorio**.
- `labden_auth` recibe el comprobante por una ruta interna (sección 6).
- La persona destino sale del comprobante, nunca de la petición.

**Qué hace, en una sola transacción, una función de `labden_funciones` que consume el comprobante:**
1. borra los TOTP, las llaves de acceso y los códigos de respaldo de la persona;
2. pone `factor_reiniciado_en` en su cuenta;
3. marca la solicitud como atendida;
4. **ACC-034 (D-ACC-13):** si la persona es titular del permiso protegido en algún otro laboratorio, pone en su cuenta la
   marca global `protegido_suspendido_en`;
5. deja los avisos en la bitácora: en la del laboratorio que reinicia y, en la de cada laboratorio donde la persona es
   titular, la suspensión sin decir dónde se pidió.

Si algo falla, no se confirma nada.

**La marca de ACC-034:**
- La función que comprueba el permiso protegido lo rechaza mientras la marca exista y no haya un levantamiento en ese
  laboratorio.
- El levantamiento lo hace otro titular de ese laboratorio, con reconfirmación. Se guarda en una tabla de laboratorio
  con seguridad por filas.
- Lo construye el paso de ACC (P6 o P8, lo fija el plan).

**Después:**
- Se manda el aviso a la persona y el **primer enlace de ACC-033** (sección 4).
- La persona entra con su contraseña como `sin_factor` y no usa nada de GEN-038 hasta dar de alta el factor nuevo.
### 3. Freno de intentos (GEN-033)
- Contadores en Postgres, separados por acción (ADR-0003, sin cambios):
  - **por identificador normalizado** (`normalizarCorreo`), exista o no la cuenta;
  - **por origen**, con IPv6 por prefijo /64.
- **Reserva atómica del intento, antes de verificar.** Cada intento se cuenta **primero** y se verifica **después**:
  1. una sola sentencia sobre cada contador que aplica (cuenta, origen, sesión `pendiente`), del tipo `UPDATE intentos
     SET fallos = fallos + 1, proximo_permitido = … WHERE clave = $k AND proximo_permitido <= now() RETURNING …`, que
     inserta la fila si no existe;
  2. si alguna no devuelve fila, el intento está frenado: no se verifica y responde igual que un intento frenado;
  3. si devuelve fila, se verifica. **Un acierto** reinicia el contador de cuenta y devuelve el intento al de origen.
     **Un fallo** ya quedó contado.

  Así, N peticiones en paralelo con un código malo no pasan del tope: la base las cuenta en serie. Vale para
  contraseña, factor, enlaces e invitaciones, y tiene su prueba con peticiones simultáneas (Consecuencias).
- **Contador aparte para el segundo factor** (corrige el hueco de la ronda 1):
  - **Por cuenta, acción `segundo_factor`:** con los mismos números de GEN-033 (a): después de 5 fallos seguidos, cada
    intento espera más, hasta 15 minutos, sin bloqueo total.
    - Cuenta los fallos de TOTP, llave de acceso y código de respaldo al entrar.
    - **Solo se reinicia con un factor correcto** o al atender un reinicio (ACC-032). **Una contraseña correcta no lo
      toca**, así que entrar otra vez con la contraseña no da más intentos de adivinar el TOTP.
  - **Por sesión `pendiente`:** como máximo 10 intentos (`intentos_factor`, propuesta). Después la sesión se borra y hay
    que volver a poner la contraseña, que pasa por su propio contador.
  - Con la reserva atómica, 5 intentos y 15 minutos de espera máxima, adivinar un TOTP de 6 dígitos con ventana de ±1
    toma, en promedio, años. El cálculo va en la prueba.
  - **Riesgo asumido (D-0008-10):** quien tiene la contraseña puede mantener ese contador en su espera máxima y retrasar
    hasta 15 minutos la entrada del dueño. Es lo que GEN-033 (a) acepta: no hay bloqueo total, y la persona puede cambiar
    su contraseña por recuperación para cortar al tercero.
- **Reconfirmación (GEN-039):** sus fallos van a un contador **por sesión**, no al de la cuenta. Así, quien solo tiene la
  contraseña no puede retrasar las reconfirmaciones del dueño.
- **Contadores de los enlaces:** pedir enlaces (recuperación, ACC-033, primera alta), pedir el reinicio (2.3) y usar
  invitaciones tienen sus propios contadores por cuenta y por origen (GEN-033, D-ACC-22).
- **Tamaño de la tabla:** las filas de `intentos` sin fallos recientes se borran con una tarea. Las claves las elige
  quien ataca, así que la tarea corre seguido y la tabla tiene un índice por vencimiento.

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
- **Por defecto, producción:** la variable es obligatoria y mayor que 0. Si falta, el servicio no arranca (GEN-150).
- **0 solo con permiso explícito:** se permite únicamente si el servicio arranca con `LABDEN_ENTORNO=local`, y el
  servicio rechaza ese entorno si detecta Cloud Run.

### 4. Enlaces de un solo uso
**Generación:**
- `randomBytes(32)`; se guarda `sha256`.
- Cada enlace lleva su **tipo** (recuperación, reinicio ACC-033, primera alta ACC-036) y su **cuenta**.
- Un enlace de un tipo no sirve para otro (ASVS 6.6.2).
- Un enlace nuevo invalida los anteriores del mismo tipo para la misma cuenta (ACC-041).
- Vencen según la SPEC: 15 minutos (GEN-036, ACC-033 y ACC-036).
- **Las invitaciones no van en esta tabla.** Siguen en `invitaciones`, tabla de laboratorio con seguridad por filas
  (ADR-0002 C5, plan P3). Así el titular las lista y las revoca (ACC-052). Usan el mismo token de 256 bits guardado como
  `sha256`, el mismo canje y su vencimiento de 72 horas (GEN-031). `labden_auth` las consume por una función de lista
  cerrada.

**El token nunca viaja en la ruta ni en la consulta de la URL.**
- El correo trae `https://…/auth/enlace#<token>`. El fragmento (`#`) no se manda al servidor, así que no queda en los
  registros del balanceador ni en `Referer`.
- La página lee el fragmento y lo manda en el **cuerpo** del POST.
- La página lleva `Referrer-Policy: no-referrer` y `Cache-Control: no-store`. Al terminar, solo redirige a destinos
  internos fijos.

**Atados a la sesión que los pidió** (corrige el hueco de la ronda 1).
- **Los enlaces que la persona pide desde su sesión:** primera alta, alta después de quitar el último factor (D-0008-12)
  y los que vuelve a pedir de ACC-033. Guardan la `cadena_id` de esa sesión (2.4), que sobrevive a las renovaciones. Solo
  los canjea una sesión de **esa misma cadena**.
  - **Solo sirven en el navegador donde se pidieron.** Abiertos en otro navegador, o en una sesión nueva del mismo, se
    rechazan, aunque la persona entre. En ese caso hay que pedir otro desde la sesión que se usa, con el freno de
    1 cada 5 minutos y 15 minutos de vida.
- **El primer enlace de ACC-033,** que el sistema manda al reiniciar (2.8), no tiene sesión de origen: lo dispara el
  titular. Lo canjea **una sesión de esa cuenta** que cumpla:
  - estado `sin_factor`;
  - `autenticada_en` posterior a `factor_reiniciado_en`, es decir, abierta después del reinicio.

  Al canjearlo, queda atado a la `cadena_id` de la sesión que lo canjeó, como los demás.
- **Qué cubre el atado:**
  - **La contraseña sin el correo no basta:** quien solo tiene la contraseña no recibe el enlace.
  - **El correo sin la contraseña no basta:** quien solo lee el correo no tiene una sesión que pueda canjearlo.
  - **Un enlace que pidió el dueño no sirve en la sesión de un tercero.**
  - Quien tiene a la vez la contraseña y el correo sí puede dar de alta un factor. Es lo que ACC-033 y ACC-036 aceptan:
    el correo es el segundo elemento.

**Canje:**
- El POST lleva la cookie antifalsificación de P1.
- El consumo es una sola sentencia atómica que comprueba todo en el mismo `WHERE`:

  ```sql
  UPDATE enlaces SET usado_en = now(), cadena_id = coalesce(cadena_id, $cadena)
  WHERE hash = $h AND tipo = $tipo AND cuenta_id = $cuenta AND usado_en IS NULL AND vence > now()
    AND (cadena_id = $cadena OR (cadena_id IS NULL AND $condiciones_primer_enlace))
  RETURNING …
  ```

  Si no toca una fila, el enlace no sirve.
- Un lector de correo que abre enlaces por su cuenta no lo gasta: el GET solo muestra la página.

**Qué concede el canje:**
- **Una sola alta de factor,** en la cadena de esa sesión y durante 15 minutos.
- La concesión es una fila con `usada_en`. Dar de alta el factor la consume de forma atómica en la misma transacción. Un
  segundo alta necesita otro enlace.

**Recuperación (GEN-036) e invitación (GEN-031):** no van atadas a una sesión, porque quien las usa no tiene sesión.
Siguen la misma forma de fragmento, página y POST.

### 5. Topología: el inicio de sesión no pasa por Next.js
**Producción:**
- El navegador ve un solo origen (ADR-0007). Un **balanceador** reparte por camino:
  - `/auth/*` va directo al servicio de inicio de sesión;
  - `/api/*` va al servicio de la aplicación;
  - lo demás va a Next.js.
- **El balanceador nunca enruta `/interno/*`.** Las rutas entre servicios (sección 6) viven solo ahí.
- Así la cookie `__Host-` vale para todos y el `rpID` de WebAuthn es ese dominio.
- Las **cabeceras de seguridad y la protección antifalsificación de ADR-0007** se aplican también en `/auth/*`,
  incluido el formulario de entrada (contra el inicio de sesión forzado).

**Ingreso de Cloud Run:**
- `apps/auth` y Next.js limitan el suyo a «interno y balanceador», para que nadie salte el balanceador usando la
  dirección `*.run.app`.
- Las llamadas de la aplicación a `apps/auth` (sección 6) llegan por la red interna. Eso exige configurar la salida de
  la aplicación por la VPC (con «Direct VPC egress» o un conector). Ese detalle va en el plan de despliegue.
- `apps/auth` acepta llamadas sin autenticar en Cloud Run, porque el inicio de sesión es público. Por eso `/interno/*`
  no confía en Cloud Run: **verifica él mismo** el token de identidad de Google del servicio que llama, con su
  audiencia.

**Pendiente:**
- El número exacto de saltos de confianza se mide en staging con un servidor de eco. Con el balanceador de Google suelen
  ser 2: cliente y balanceador. Mientras no se mida, es una suposición.
- También se mide en staging que `/interno/*` no responde por el balanceador ni por `*.run.app` sin identidad.
- El balanceador es un servicio pagado (del orden de 20 USD al mes, D4), así que entra en el plan de despliegue con el
  OK de David.

**Local:**
- Next.js reenvía `/auth/*` y `/api/*` (D4) solo por comodidad; nunca `/interno/*`.
- `apps/auth` corre con 0 saltos de confianza (`LABDEN_ENTORNO=local`).
- Las pruebas del freno por origen van directo a `apps/auth`.

### 6. Llamadas entre servicios
Todas viven bajo `/interno/*` (sección 5). Exigen la identidad del servicio que llama: un token de identidad de Google
con audiencia en producción, y una clave compartida solo de desarrollo en local. Esa identidad es una defensa adicional,
nunca la autorización. Ninguna pasa por el freno por origen, porque no son intentos de entrada. Ninguna llamada del
servidor de Next.js inicia sesión en nombre del navegador.

**Dos tipos de llamada, según quién es la persona afectada:**

| Tipo | Rutas | Qué prueba la autorización | De dónde sale la persona |
|---|---|---|---|
| **Sobre la propia sesión** | Cambiar de laboratorio (GEN-102); renovar cuando cambian permisos (ACC-013); detectar reutilización y cerrar todo (GEN-042) | El **token de la sesión**, que la aplicación reenvía tal cual. Exige una sesión vigente y no `pendiente`. | Del token, **nunca** de un campo del cuerpo. |
| **Sobre otra persona** | Reiniciar su factor (ACC-032, 2.8); mandarle el enlace de recuperación (ACC-041); cerrar las sesiones de una baja en ese laboratorio (ACC-054) | El **comprobante de un solo uso** que emite la base (plan P6), atado a la operación, la persona destino, el laboratorio y quien actúa. `labden_auth` lo consume en la base y solo entonces actúa. | Del comprobante, **nunca** de la petición. |

- **El laboratorio destino de GEN-102 lo valida la base:** el disparador de `sesiones` exige una relación activa de la
  persona con ese laboratorio y rechaza los demás (ADR-0002).
- **Quién pone `factor_reiniciado_en`:** la función de `labden_funciones` que consume el comprobante del reinicio (2.8),
  llamada por `labden_auth`.
- **Corrige el plan:** P5 decía que la ruta de GEN-042 era «la única» entre servicios. Son seis, con estas reglas.

### 7. Reconfirmación (GEN-039) y cambios sensibles
- Siguen ADR-0004 y ACC-036: la reconfirmación pide el factor si la persona lo tiene.
- **Vale para una sola acción** (plan P6, sello de reconfirmación):
  - el sello lo escribe solo `labden_auth`, atado a la sesión, la acción y el recurso, con vencimiento corto;
  - la función que emite el comprobante lo consume de forma atómica, así que dos acciones en paralelo no comparten el
    mismo sello. Tiene su prueba.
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
**Tablas globales** de ADR-0002: sin `laboratorio_id` de inquilino y sin permisos para la aplicación. Solo `labden_auth`
y las funciones de lista cerrada de `labden_funciones` las tocan.
- **`cuentas`:**
  - `correo` normalizado, único;
  - `factor_reiniciado_en`;
  - `protegido_suspendido_en` (ACC-034, D-ACC-13);
  - si tiene factor no es columna: se deriva de las tablas de factores (2. «Tener factor»).
- **`credenciales`:** la cadena PHC y su origen (`nueva` o `wl_envuelta`).
- **`sesiones`:** lo de ADR-0002 más:
  - `estado_factor` y `factor_pasado_en` (fijas; reglas de 2.1 en el disparador);
  - `creada_en`;
  - `renovada_de` y `cadena_id` (2.4);
  - `intentos_factor` (solo en `pendiente`, sección 3);
  - agente de usuario resumido (para 7.5.2, sin dirección IP).
- **`factores_totp`:**
  - secreto cifrado;
  - versión de la llave;
  - `confirmado_en`;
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
  - tipo (recuperación, ACC-033, primera alta);
  - cuenta;
  - `cadena_id` (nula solo en recuperación y en el primer enlace de ACC-033 hasta canjearlo);
  - vencimiento;
  - `usado_en`.
- **`concesiones_alta`:** la concesión de una sola alta que da el canje (sección 4), con `cadena_id`, vencimiento y
  `usada_en`.
- **`intentos`:** los contadores del freno, por acción, identificador, origen o sesión, con su índice por vencimiento.
- **`registro_sesiones`:** como ADR-0002, más `estado_factor`.

**Tablas de laboratorio**, con `laboratorio_id` y seguridad por filas (ADR-0002):
- **`invitaciones`:** sin cambios frente a ADR-0002 C5 y el plan P3; solo se fija que su token es de 256 bits y se
  guarda como `sha256` (sección 4).
- **`solicitudes_reinicio_factor`** (ACC-032): con índice único parcial de una solicitud abierta por persona y
  laboratorio. Vive en la bitácora del laboratorio.
- **`levantamientos_suspension`** (ACC-034): el levantamiento de la marca `protegido_suspendido_en` en un laboratorio.

El mapeo exacto contra la lista de tablas de ADR-0002 va en el plan de P3.

### 12. Qué cambia en otros ADR al aceptarse
- **ADR-0003:** su estado dice «opción 1 sustituida por ADR-0008», incluida la frase que tomaba a Next.js como salto de
  confianza. Lo demás sigue.
- **ADR-0002:**
  - «Better Auth» pasa a «servicio de inicio de sesión».
  - `sesiones` suma `estado_factor`, `factor_pasado_en`, `renovada_de`, `cadena_id`, `intentos_factor` y el agente de
    usuario. Su disparador valida el estado al insertar (2.1).
  - `cuentas` suma `factor_reiniciado_en` y `protegido_suspendido_en`.
  - **Un solo resolutor**, `sesion_vigente()` (2.2), detrás de `sesion_actual()`, `laboratorio_actual()`,
    `mis_laboratorios()` y `tocar_sesion()`. Aparte, `sesion_pendiente()` solo para la lista cerrada.
  - **Funciones nuevas de `labden_funciones`, cada una de riesgo alto y en la evidencia de base.** ADR-0002 decía que
    `labden_auth` «no ve datos de laboratorio»; desde aquí, solo los ve por estas funciones:
    1. listar el id y el nombre de los laboratorios con relación activa de la persona de una sesión `pendiente` (2.3);
    2. registrar y cancelar la solicitud de reinicio en el laboratorio elegido (2.3);
    3. aplicar el reinicio al consumir su comprobante: borrar factores, poner las marcas y escribir las bitácoras (2.8);
    4. consumir una invitación (sección 4);
    5. comprobar los permisos de GEN-038 y el permiso protegido contra el estado efectivo y la marca de suspensión
       (2.2, 2.8).
  - El correo se guarda normalizado (sección 1).
  - En «Pendiente», la línea «Confirmar con Better Auth» se sustituye por «token de 256 bits guardado como hash
    (ADR-0008)».
- **ADR-0005:**
  - el token tiene 256 bits (ADR-0005 no fijaba un número; el piso de 128 bits venía de ADR-0002 y ADR-0003);
  - cerrar sesión borra la fila.
- **ADR-0004:** su fuente sobre Better Auth deja de aplicar. La reconfirmación ya decía «no nativa»: se escribe y se
  prueba aparte.
- **Plan de cimientos:**
  - P3 crea el esquema de la sección 11 y las funciones de arriba;
  - P5 y P6 se rehacen sobre este ADR, con la tabla ASVS de la sección 9 como lista de pruebas;
  - P5 corrige «la única ruta entre servicios» (sección 6);
  - P6 construye el reinicio (2.8) y fija en qué paso va el levantamiento de ACC-034;
  - en la sección 8 del plan sale `better-auth` y entran las bibliotecas de la sección 10 de este ADR;
  - `engines` sube a `>=24.7 <25` (riesgo alto, PR aparte con OK de David).
- **Forma de esos ajustes:** van en el mismo PR que acepte este ADR, como notas con fecha al pie de cada ADR. Nunca se
  reescribe lo decidido.

### 13. Decisiones abiertas para David
| ID | Pregunta | Propuesta |
|---|---|---|
| D-0008-1 | ¿Máximo de sesiones simultáneas por cuenta? ¿La persona ve la lista de sus sesiones? | Sin máximo; sí a la lista, con cierre de una o todas (GEN-041) tras reconfirmar |
| D-0008-2 | Al cambiar un factor (no al quitar el último, que ya cierra las demás, 2.5), ¿se ofrece cerrar las demás sesiones? ¿Un titular puede cerrar las sesiones de una persona en su laboratorio? | Sí a los dos |
| D-0008-3 | *(Retirada en la ronda 2: cambiar el correo no está en la SPEC y no se construye; sección 7.)* | — |
| D-0008-4 | ¿Se rechazan las contraseñas con palabras del contexto (sección 8)? | Sí |
| D-0008-5 | ASVS 6.3.3 pide segundo factor para todos; ADR-0004 lo hace obligatorio solo con GEN-038. ¿Se mantiene? | Se mantiene, como desviación documentada |
| D-0008-6 | ¿Los enlaces por correo vencen a los 10 minutos de ASVS o a los 15 de GEN-036? | 15 (GEN-036), como desviación documentada |
| D-0008-7 | OK a `otpauth` 9.6.0 y `@simplewebauthn/server` 14.2.0 (ahora) y a `bcryptjs` 3.0.3 (ola 1b) | Sí |
| D-0008-8 | Al dar de alta un factor desde una sesión sin factor (primera alta o después de un reinicio), ¿se cierran las demás sesiones de la persona? **Sostiene el cierre de B1:** si es «no», quedan vivas sesiones sin factor de quien ya tiene factor. | Sí (2.5) |
| D-0008-9 | ¿Cifrar el secreto TOTP con `aes-256-gcm` de `crypto` cabe en «nada de criptografía hecha a mano»? Es una primitiva estándar de Node, compuesta con nonce aleatorio y dato asociado. | Sí; la alternativa (KMS de Google) agrega un servicio pagado y una llamada de red en cada verificación |
| D-0008-10 | ¿Se aceptan las desviaciones de ASVS de la sección 9 (6.2.8, 6.2.12, 6.3.3, 6.5.5, 7.2.4, 7.5.1) y el riesgo asumido de la sección 3 (quien tiene la contraseña puede retrasar hasta 15 minutos el factor del dueño)? | Sí, cada una con su control compensatorio |
| D-0008-11 | ¿Se adelanta la revisión experta (ADR-0002) para que cubra P5 y P6, antes de abrir la ola 1a a usuarios, en vez de esperar a la ola 1b? | Sí |
| D-0008-12 | Quien quitó su último factor y quiere dar de alta otro: ¿sigue la regla de la primera alta, con enlace al correo? ACC-036 solo prevé «nunca tuvo ninguno». | Sí (2.5) |
| D-0008-13 | **Cambio a la SPEC, sugerido por Fable:** ¿se avisa a la persona por correo **cuando se crea** una solicitud de reinicio de su factor (ACC-032), no solo cuando se atiende? Quien tiene solo su contraseña puede crearla. | Sí; si David lo aprueba, ACC-032 se ajusta en un PR de la SPEC |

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
    siguiente consulta;
  - **tras un reinicio, renovar la sesión vieja o cambiar de laboratorio con ella no devuelve los permisos de GEN-038;**
  - el disparador rechaza insertar `pasado` sin una fila previa válida, `sin_factor` para quien tiene factor y
    `pendiente` para quien no lo tiene;
  - el reinicio borra TOTP, llaves y códigos de respaldo y pone las marcas en la misma transacción; si algo falla, no
    queda nada;
  - tras un reinicio en A de alguien que es titular en B, el factor nuevo no le devuelve el permiso protegido en B hasta
    que otro titular de B levante la marca (ACC-034);
  - una sesión `pendiente` pide el reinicio solo en un laboratorio donde tiene relación activa; en otro recibe «no
    encontrado»; no puede tener dos solicitudes abiertas en el mismo laboratorio;
  - quitar el último factor borra los códigos de respaldo y cierra las demás sesiones.
- **Freno:**
  - una contraseña correcta no reinicia el contador del factor; volver a entrar con la contraseña no da más intentos de
    TOTP;
  - pasar el tope de intentos de una sesión `pendiente` la borra;
  - **N peticiones simultáneas con un código o una contraseña malos no superan el tope**: por cuenta, por origen y por
    sesión, contra Postgres real;
  - los fallos de una reconfirmación no tocan el contador de la cuenta;
  - un `X-Forwarded-For` inventado no cambia el contador, con 0 saltos y con 2;
  - una cabecera con menos entradas que los saltos se rechaza;
  - `::ffff:a.b.c.d` cuenta igual que `a.b.c.d`;
  - una espera en la cola de Argon2 no cuenta como intento fallido;
  - el tope de cálculos de Argon2 no deja caer el servicio bajo carga, medido en un entorno aislado.
- **Un solo uso:**
  - un TOTP reutilizado se rechaza, también con dos peticiones al mismo tiempo;
  - un código de respaldo sirve una sola vez, también con dos peticiones al mismo tiempo;
  - un reto de WebAuthn sirve una sola vez;
  - un enlace de un tipo no sirve para otro;
  - un sello de reconfirmación no sirve para dos acciones en paralelo;
  - un TOTP sin confirmar no sirve para pasar el factor.
- **Enlaces atados a la sesión:**
  - un enlace pedido desde una sesión y canjeado desde otra sesión de la misma persona se rechaza;
  - el primer enlace de ACC-033 sirve desde una sesión nueva de la persona abierta después del reinicio, y no desde una
    abierta antes;
  - después de canjearlo, otra sesión de la misma persona no puede dar de alta un factor;
  - un canje concede una sola alta;
  - un GET a la página del enlace no lo consume, y el token no aparece en la URL que llega al servidor.
- **Rutas internas:** `/interno/*` no responde por el balanceador, y sin identidad del servicio responde 401.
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
- **2026-12-10, ronda 2:**
  - `auditor-de-plan`: APROBADO CON CONDICIONES (1 a 4);
  - `auditor-fable`: RECHAZADO (N1, N2);
  - `revisor-seguridad`: 2 importantes (I1, I2) y 5 menores.

  Informes en `test-results/revision/adr-0008-ronda2-informes.md`.
- **2026-12-10, ronda 3.** Corregido:
  - **N1, condición 1 e I2 (caso B):** `factor_pasado_en` fija y heredada al renovar, comparada con la marca; un solo
    resolutor que calcula el estado efectivo; el disparador rechaza `pasado` anterior a la marca (2.1 y 2.2).
  - **I2 (caso A):** el disparador valida el estado al insertar.
  - **N2 y condición 2:** el primer enlace de ACC-033 no está atado a una sesión de origen. Lo canjea una sesión
    `sin_factor` abierta después del reinicio, y queda atado a su cadena (sección 4).
  - **Condición 3 e informe de seguridad 5:**
    - el texto dice que el enlace solo sirve en el navegador de origen;
    - `cadena_id` estable dentro del `WHERE` atómico;
    - el texto engañoso se reescribió;
    - el canje concede una sola alta;
    - el token va en el fragmento, con `no-referrer` y `no-store`.
  - **Condición 4 y ACC-034:** el reinicio borra los factores y pone las marcas en una transacción, más la marca de
    suspensión del permiso protegido (2.8).
  - **I1:** reserva atómica del intento antes de verificar (sección 3).
  - **Lo no bloqueante de Fable:**
    - las rutas con comprobante y quién pone la marca (sección 6);
    - las funciones nuevas declaradas en la sección 12;
    - las invitaciones siguen en su tabla de laboratorio;
    - D-0008-8 sostiene B1 y vale también tras ACC-033;
    - la redacción del laboratorio elegido;
    - la definición de «tener factor» y qué pasa al quitar el último (D-0008-12).
  - **Lo menor de seguridad:**
    - el resolutor único;
    - el tope y la unicidad de las solicitudes;
    - `/interno/*` fuera del balanceador, con identidad verificada por `apps/auth`;
    - el modo local por permiso explícito;
    - el sello de reconfirmación atómico;
    - el TOTP activo solo al confirmarse;
    - el riesgo asumido del contador del factor;
    - la llave desde Secret Manager;
    - la purga de `intentos`.
  - **Recomendaciones:**
    - un intento cuenta una vez;
    - el tope de filas `pendiente`;
    - dónde vive la comprobación de GEN-038;
    - ACC-050, ACC-052 y ACC-054 en «Cumple»;
    - D-0008-13 (aviso al crear la solicitud, cambio a la SPEC).

## Fuentes (consultadas 2026-12-10)
- `docs/planes/cimientos-investigacion-better-auth.md` (P2, PR #17)
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x15-V6-Authentication.md
- https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x16-V7-Session-Management.md
- https://nodejs.org/api/crypto.html (argon2, «Added in: v24.7.0»; randomBytes; timingSafeEqual; createCipheriv)
- RFC 9106 (Argon2), RFC 6238 (TOTP), W3C Web Authentication Level 3
- https://docs.cloud.google.com/run/docs/container-contract
- Registro npm de `otpauth`, `otplib`, `@simplewebauthn/server`, `bcryptjs` (versiones, licencias y mantenedores, 2026-12-10)
