# Modelo de amenazas

<!-- Lo lee revisor-seguridad en cada revisión. Se llena al crear el proyecto y se actualiza cuando cambia una frontera. -->

## Fronteras de confianza
<!-- Navegador ↔ API, API ↔ base de datos, API ↔ proveedores (almacenamiento, correo, pagos), cliente ↔ cliente. -->

## Defensas que se dan por hechas
| Amenaza (STRIDE) | Dónde | Defensa vigente | Prueba que la vigila |
|---|---|---|---|
| Suplantación | Inicio de sesión | <!-- cookie HttpOnly/Secure/SameSite, bloqueo por intentos --> | |
| Manipulación | Escrituras | <!-- validación en servidor, CSRF --> | |
| Repudio | Acciones críticas | <!-- bitácora de auditoría --> | |
| Divulgación | Datos de otro cliente | <!-- RLS + filtro por cliente del token --> | |
| Denegación de servicio | API | <!-- límites por IP, tamaño de cuerpo, statement_timeout --> | |
| Elevación de privilegios | Roles | <!-- permisos en servidor, rol de BD sin BYPASSRLS --> | |

## Hallazgos conocidos y aceptados
| Fecha | Hallazgo | Por qué se acepta | Quién lo aceptó |
|---|---|---|---|
| 2026-12-11 | **La cuenta dueña de la base puede alterar la bitácora.** `labden_dueno` es dueña de las tablas, así que puede desactivar sus disparadores o devolverse permisos. Además, como miembro de `labden_funciones` con `SET TRUE` (T3, migración 0003), puede entrar con `SET ROLE labden_funciones`. Por esos caminos se salta la regla de que la bitácora y `registro_sesiones` solo aceptan registros nuevos ([AUD-003](specs/SPEC-AUDITORIA.md); disparadores `bitacora_solo_agregar`, `bitacora_sin_truncar`, `registro_sesiones_solo_agregar` y `registro_sesiones_sin_truncar`). Lo encontró `revisor-seguridad`, ronda 1 de P3a (PR #23), como hallazgo menor. | Ninguna regla de la base puede frenar a la cuenta dueña del esquema, porque esa cuenta es la que aplica las migraciones. La defensa está en guardar bien la clave y en detectar los cambios. Defensas:<br>(1) En staging y producción, la clave vive solo en Secret Manager de Google Cloud y llega como variable, nunca escrita en archivos (D8, GEN-150). Vigente como regla; se aplica al crear esos ambientes.<br>(2) La aplicación nunca usa esa clave. Por diseño, la API entra como `labden_app` y el servicio de inicio de sesión como `labden_auth` (ADR-0002, ADR-0008). La clave solo sirve para aplicar migraciones (`db/migrar.ts`, `LABDEN_BD_DUENO_URL`), y en un ambiente real cada corrida necesita el OK de David (`AGENTS.md` §1).<br>(3) Cada uso queda en los registros de auditoría de Cloud SQL. Pendiente: hay que encenderlos al crear la instancia, y el plan de despliegue debe comprobarlo.<br>(4) La cadena de huellas de la bitácora detecta cualquier alteración hecha por fuera de la aplicación ([D-AUD-10](specs/SPEC-AUDITORIA.md), AUD-062). Pendiente: se construye en la ola 1b, antes de migrar a clientes reales. | David, 2026-12-11 |

## Revisión estática (Semgrep)

Se corre antes de cada PR de `dev` a `main` (`AGENTS.md` §7). No va en la verificación de cada PR porque descarga reglas
y tarda. Si Semgrep no está instalado, se reporta como no ejecutada y no se instala sin el OK de David.

- **Comando del proyecto** (se fija una vez; siempre con `--metrics=off`):
  `semgrep scan --metrics=off --config <paquetes de reglas> <carpetas de código>`
  <!-- Ejemplo de LABDEN instalación dedicada (LID): --config p/javascript --config p/nodejsscan --config p/sql-injection apps/api/src apps/web/src deploy -->
- **Cada corrida se anota aquí:** fecha, versión de Semgrep, commit de `dev`, total de hallazgos y cuáles son nuevos.
- **Cobertura incompleta:** si Semgrep agotó el tiempo en algún archivo, se listan los archivos; no se da por revisado
  lo que no se analizó.
- Un hallazgo que no esté en la tabla se le presenta a David antes de abrir el PR. Si lo acepta como falso positivo,
  entra a la tabla con su fecha y la razón.

| Regla | Cuántos | Revisión (por qué no es un defecto; quién y cuándo lo aceptó) |
|---|---|---|
| | | |
