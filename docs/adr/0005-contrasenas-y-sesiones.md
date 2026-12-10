# ADR-0005 (ADR-T4): Cómo se guardan contraseñas y sesiones

- **Estado:** propuesto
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
     las capas desaparecen al primer inicio, y porque las cuentas sin inicio en mucho tiempo se pueden avisar.
   - Costo: memoria de servidor por inicio de sesión (19–46 MiB por intento).
2. **Argon2id para nuevas; las de WL se piden restablecer.** Riesgo: contradice GEN-203 («ningún usuario tuvo que
   cambiarla») y la decisión de David. Se descarta.
3. **bcrypt para todo (como WL).** Riesgo: OWASP lo deja para sistemas heredados; el límite de 72 bytes choca con
   aceptar frases de 64 o más caracteres (GEN-034). Se descarta.

**Recomendación: opción A1**, con parámetros de partida `m = 46 MiB, t = 1, p = 1` (una de las configuraciones
equivalentes de OWASP), medidos en el servidor real antes de fijarlos.

**Contraseñas filtradas (GEN-034):** consulta k-anónima a Have I Been Pwned con relleno, más una lista local de
contraseñas comunes. Si el servicio no responde, se usa solo la lista local y se registra el hecho (no se bloquea el
alta). *Propuesta: David confirma este comportamiento ante falla.*

### B. Sesiones
1. **Sesiones en el servidor (en Postgres) con un identificador opaco en cookie `__Host-`, `Secure`, `HttpOnly`,
   `SameSite=Lax`.** El servidor guarda por sesión: persona, laboratorio (GEN-102), creación, último uso. Expira a los
   30 minutos sin uso y a las 12 horas como máximo (o menos si el laboratorio lo endurece). El identificador se renueva
   al entrar, al cambiar de laboratorio y al cambiar privilegios; si llega un identificador ya renovado (señal de
   robo), se cierran todas las sesiones de la persona (GEN-042). Cerrar en todos lados, quitar permisos o cambiar la
   contraseña borra las filas (GEN-014, GEN-041). Si la base no responde, se niega (GEN-045).
   Fundamento: revocar es inmediato y simple; cumple todo GEN-037 a GEN-045. Costo: una lectura por petición.
2. **JWT de corta vida + renovación rotativa (como WL).** Riesgo: revocar al instante exige una lista de revocados en
   el servidor de todos modos; más piezas para lo mismo.
3. **Sesión delegada a un proveedor externo (si ADR-T2 eligiera uno).** Riesgo: GEN-037 por laboratorio y GEN-102
   quedan fuera de nuestro control.

**Recomendación: opción B1.**

## Decisión
Pendiente de David.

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
