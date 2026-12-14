# ADR-0005 (ADR-T4): Cómo se guardan contraseñas y sesiones

- **Estado:** aceptado (David, 2026-12-10)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-034 (regla de contraseña), GEN-035 y GEN-203 (ninguna contraseña de WL queda solo con el método débil,
  sin pedirle nada al usuario), GEN-037 (30 minutos sin uso, 12 horas máximo), GEN-041 (cerrar en todos lados),
  GEN-042 (reutilización de credencial de sesión → se cierran todas), GEN-045 (falla cerrada), GEN-014 (cambios de
  permisos o contraseña cierran sesiones). Parte de la decisión de David (2026-12-10): **envolver** las contraseñas
  débiles de WL con el método fuerte desde la migración.

## Contexto
WL guarda la mayoría con bcrypt y algunas con SHA-256 sin sal, que solo se convierten cuando el usuario entra (riesgo
R3 del minado). WL usa sesión con JWT y renovación de 7 días.

Lo que dicen las guías (consultadas 2026-12-10):
- **OWASP (almacenamiento de contraseñas):** Argon2id con al menos 19 MiB de memoria, 2 pasadas y paralelismo 1;
  bcrypt solo en sistemas heredados y con límite de 72 bytes; para hashes viejos, convertir al entrar o envolver el
  hash viejo dentro del nuevo, guardando el algoritmo y sus parámetros con cada hash.
- **NIST SP 800-63B rev. 4:** mínimo 15 caracteres si la contraseña es el único factor, al menos 64 permitidos, sin
  reglas de composición, revisión contra listas de contraseñas filtradas, sin cambio periódico obligatorio.
- **OWASP (sesiones):** identificador con al menos 64 bits de azar, cookie `Secure`, `HttpOnly`, `SameSite` y prefijo
  `__Host-`; nuevo identificador al entrar y al cambiar privilegios.
- **Have I Been Pwned (contraseñas):** consulta gratuita y sin clave que solo envía los primeros 5 caracteres del
  SHA-1 de la contraseña; admite relleno de respuesta (`Add-Padding`).

## Opciones consideradas

### A. Contraseñas
1. **Argon2id para todas las nuevas; las de WL se envuelven en la migración y se convierten al primer inicio.**
   - bcrypt de WL → `argon2id(hash_bcrypt)`; SHA-256 de WL → `argon2id(hash_sha256)`. Cada registro guarda qué capas
     tiene. Al entrar con éxito, se rehace como `argon2id(contraseña)` sin capas.
   - Fundamento: cumple GEN-035 y GEN-203 desde el día de la migración, sin pedir nada al usuario.
   - Riesgo: OWASP advierte que envolver puede facilitar romper hashes débiles si se filtra la tabla; se mitiga porque
     las capas desaparecen al primer inicio. El daño real está fuera de LABDEN 2.0: los SHA-256 sin sal que ya existen
     en WL y en sus respaldos se pueden romper sin límite. Por eso la migración **no copia** el valor original (solo el
     envuelto) y el retiro o la rotación de los respaldos de WL que lo contienen va en la SPEC de MIG. Las contraseñas
     viejas de bcrypt conservan su truncado a 72 bytes hasta que se rehacen.
   - Para no revelar qué cuentas vienen de WL ni si existen (GEN-032): el hash de relleno y la verificación de cuentas
     nuevas igualan el tiempo de las cuentas con capas.
   - Costo: memoria de servidor por inicio de sesión (19–46 MiB por intento).
2. **Argon2id para nuevas; las de WL se piden restablecer.** Riesgo: contradice GEN-203 («ningún usuario tuvo que
   cambiarla») y la decisión de David. Se descarta.
3. **bcrypt para todo (como WL).** Riesgo: OWASP lo deja para sistemas heredados; el límite de 72 bytes choca con
   aceptar frases de 64 o más caracteres (GEN-034). Se descarta.

**Recomendación: opción A1**, con parámetros de partida `m = 46 MiB, t = 1, p = 1` (una de las configuraciones
equivalentes de OWASP), medidos en el servidor real antes de fijarlos.

**Contraseñas filtradas (GEN-034):** consulta k-anónima a Have I Been Pwned con relleno, más una lista local de
contraseñas comunes. **Si el servicio no responde (David, 2026-12-10):** se revisa contra la lista local de comunes,
se acepta la contraseña y se vuelve a revisar contra el servicio en el siguiente inicio de sesión. Qué pasa si en esa
revisión aparece filtrada (por ejemplo, pedir cambiarla al entrar): *propuesta, confirma David*. Consecuencia: mientras el servicio está caído, GEN-034
(«se rechazan las filtradas») se cumple solo en parte; fallar cerrado bloquearía en cambio las recuperaciones (GEN-036).

**Carga del servidor:** con 46 MiB por intento, 50 inicios simultáneos son unos 2,3 GiB; se pone un tope de cálculos de
hash simultáneos y los demás esperan su turno.

### B. Sesiones
1. **Sesiones en el servidor (en Postgres) con un identificador opaco en cookie `__Host-`, `Secure`, `HttpOnly`,
   `SameSite=Lax`.** El servidor guarda por sesión: persona, laboratorio (GEN-102), **momento de la autenticación
   original**, último uso. Expira a los 30 minutos sin uso y a las 12 horas **contadas desde la autenticación original**
   (renovar el identificador o cambiar de laboratorio no reinicia ese reloj); al entrar a un laboratorio que lo
   endureció, aplica su límite. El identificador se renueva al entrar, al cambiar de laboratorio y al cambiar
   privilegios. Si llega un identificador ya retirado fuera de una **breve ventana de gracia** (para no castigar dos
   pestañas legítimas justo después de la renovación; el valor se propone al implementar), se cierran todas las sesiones
   de la persona (GEN-042); los identificadores retirados se guardan hasta que vencería su sesión. Quitar el acceso,
   cambiar el estado de la persona o cambiar su contraseña borra sus sesiones; un cambio de permisos vale desde la
   siguiente petición porque se consultan en cada una (GEN-014). Cerrar en todos lados borra las filas (GEN-041). Si la
   base no responde, se niega (GEN-045).
   Fundamento: revocar es inmediato y simple; cumple GEN-037, GEN-041, GEN-042 y GEN-045 (GEN-043 y GEN-044 están en
   ADR-T6). Costo: una lectura por petición.
2. **JWT de corta vida + renovación rotativa (como WL).** Riesgo: revocar al instante exige una lista de revocados en
   el servidor de todos modos; más piezas para lo mismo.
3. **Sesión delegada a un proveedor externo (si ADR-T2 eligiera uno).** Riesgo: GEN-037 por laboratorio y GEN-102
   quedan fuera de nuestro control.

**Recomendación: opción B1.**

### Ajuste de B1 por ADR-0002 (David, 2026-12-10)
- La sesión en Postgres guarda el **hash** (`sha256`) del identificador, nunca el identificador; además de persona,
  laboratorio y momento de la autenticación original, lleva el **modo** (normal o acompañamiento) y sus vencimientos.
- Solo el módulo de inicio de sesión (`labden_auth`, ADR-0003) crea, renueva o borra sesiones; la aplicación no puede
  leerlas ni escribirlas: lo único que hace es marcar el último uso con una función (`tocar_sesion`), para que la base
  aplique la inactividad sin que el módulo de inicio de sesión esté en cada petición.
- **Renovar el identificador o cambiar de laboratorio abre una sesión nueva** (otra fila, otro hash) que conserva el
  momento de la autenticación original; la base no deja cambiar la persona, el modo ni el laboratorio de una sesión.
- El identificador retirado queda marcado como retirado (para detectar su reutilización, GEN-042) y **la base lo deja
  de aceptar** en cuanto pasa la ventana de gracia; una sesión retirada nunca da acceso más allá de esa ventana, y no
  se puede «des-retirar». Probado en `pruebas/poc/adr-0002/`.
- La base también impone, por el disparador de `sesiones`: la hora de la autenticación original no cambia ni puede
  estar en el futuro; el vencimiento nunca crece y no pasa de 12 horas desde esa hora ni del límite más estricto del
  laboratorio (GEN-110); y la sesión deja de servir tras el tiempo de inactividad. Probado en la misma prueba.
- La aplicación entrega el identificador a la base en cada transacción, como parámetro, para que la base derive el
  laboratorio (ADR-0002).

## Decisión
David (2026-12-10) acepta **Argon2id (A1)** y el comportamiento ante falla del servicio de contraseñas filtradas
(lista local de comunes, aceptar y volver a revisar en el siguiente inicio de sesión), y lo marca «aceptado».

## Consecuencias
- Pruebas obligatorias: inicio con hash envuelto de WL (bcrypt y SHA-256) y su conversión; rechazo de contraseñas
  filtradas; expiración por inactividad y absoluta; reutilización de identificador cierra todo; cambio de contraseña
  cierra todo.
- Para cambiar de opinión: los parámetros de Argon2id se suben sin migrar (se rehace al entrar).

## Fuentes (consultadas 2026-12-10)
- https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- https://pages.nist.gov/800-63-4/sp800-63b.html (§3.1.1.2)
- https://haveibeenpwned.com/API/v3#PwnedPasswords
- Informe `docs/specs/minado/transversal-web-labden-2026-12-10.md` (R3, MIN-AUT-005, MIN-AUT-015)

## Nota posterior (2026-12-11): ADR-0008
ADR-0008 (aceptado por David el 2026-12-11) precisa este ADR; lo decidido arriba no se reescribe.
- El token de sesión tiene **256 bits** (este ADR no fijaba un número; el piso de 128 bits venía de ADR-0002 y
  ADR-0003).
- Cerrar sesión borra la fila.
- Si Have I Been Pwned no responde, la contraseña se vuelve a revisar en el siguiente cambio, no en el siguiente inicio
  de sesión (ADR-0008, sección 9, 6.2.12; desviación aceptada por David en D-0008-10).

## Nota posterior (2026-12-12): plazo de la contraseña heredada

David fijó un plazo de 90 días desde la migración de cada laboratorio para entrar con la contraseña de WL (GEN-205,
ADR-0008 sección 10). Las cuentas que no entren en ese plazo restablecen su contraseña: es una salvedad a GEN-203 solo
para ellas. La opción 2 de este ADR («las de WL se piden restablecer») sigue descartada para el resto: quien entra a
tiempo no cambia nada.

## Nota posterior (2026-12-13): retención de los identificadores retirados

David aceptó el 2026-12-13, como punto de partida para medir (D-P5-9, `docs/planes/cimientos-p5-inicio-sesion.md`,
secciones 14 y 15b), que un identificador retirado se conserve **hasta 24 horas después de su `vence`**, y no solo
«hasta que vencería su sesión» como dice la opción elegida: es un margen sobre ese plazo. La purga del servicio de
inicio de sesión borra después esas filas. Lo decidido arriba no se reescribe.
