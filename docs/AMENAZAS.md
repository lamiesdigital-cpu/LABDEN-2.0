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
