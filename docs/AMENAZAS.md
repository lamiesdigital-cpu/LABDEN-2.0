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
| 2026-12-11 | **La cuenta dueña de la base puede saltarse cualquier regla que la base impone.** `labden_dueno` es dueña del esquema y de las tablas (`db/roles.ts`): puede desactivar disparadores, quitar `FORCE ROW LEVEL SECURITY` o devolverse los permisos que la migración 0003 le quita. Además es miembro de `labden_funciones` con `SET TRUE` (T3, `db/roles.ts`), y con `SET ROLE labden_funciones` lee sin filtro por laboratorio y puede borrar con `CASCADE` las funciones de los disparadores. Efectos: (a) cambiar o borrar entradas de las tres tablas de solo agregar (la bitácora, `registro_sesiones` y el registro de la cuenta, `bitacora_cuentas`, migración 0009), o falsificar entradas nuevas con cualquier autor y tipo, lo que salta [AUD-003](specs/SPEC-AUDITORIA.md); (b) falsificar una sesión `pasado` con un token que conoce y entrar por la API sin contraseña ni segundo factor (suplantación); (c) leer los datos de todos los laboratorios; (d) insertar en `cuentas` y en `enlaces`, directo como dueña de las tablas o con `SET ROLE labden_funciones` (que desde la migración 0010 tiene permisos por columna ahí para instalar el primer operador), y emitir un enlace de recuperación para **cualquier** cuenta, sin que su dueña lo pida, y quedarse con ella cuando el enlace se canjee (P5). Es otra vía de la suplantación de (b). La función de instalación anota la emisión en el registro de la cuenta, pero esta misma cuenta puede borrar esa entrada o no llamar a la función. Además, la guarda de «solo local» del paso del primer operador (`motivoNoLocal`) no distingue un túnel (Cloud SQL Auth Proxy o SSH) a una base real en `127.0.0.1`: con `LABDEN_ENTORNO=local`, el enlace de un operador de staging o producción quedaría en un archivo local; quien lo hace ya tiene la clave de `labden_dueno`, así que no amplía el riesgo (`auditor-fable`, revisión de código de P3c). Lo encontró `revisor-seguridad` como hallazgo menor en la revisión de P3a (#23) y precisó su alcance al revisar esta nota. El efecto (d) y la tercera tabla los señaló `revisor-seguridad` como hallazgo menor en la revisión de P3c (su informe está citado en el PR de P3c). Los efectos (b), (c) y (d) y el `DROP … CASCADE` salen de leer el código y no se han probado contra la base; canjear el enlace de (d) llega con P5. | Se acepta por diseño: la misma cuenta es dueña de las tablas y aplica las migraciones (ADR-0002, cuentas de base). La defensa está en guardar bien la clave y en detectar su uso. Defensas:<br>(1) En staging y producción, la clave vive solo en Secret Manager de Google Cloud y llega como variable, nunca escrita en archivos (D8, GEN-150). Está decidido y se aplica al crear esos ambientes. El acceso al secreto (`secretmanager.secretAccessor`) y la administración de la instancia de Cloud SQL (que puede cambiar la contraseña de `labden_dueno` sin leer el secreto) se limitan a pocas cuentas y se revisan; el plan de despliegue debe comprobarlo.<br>(2) La aplicación nunca usa esa clave. Por diseño, la API entra como `labden_app` y el servicio de inicio de sesión como `labden_auth` (ADR-0002, ADR-0008). La clave solo sirve para aplicar migraciones (`db/migrar.ts`, `LABDEN_BD_DUENO_URL`), y en un ambiente real cada corrida necesita el OK de David (`AGENTS.md` §1).<br>(3) Cada uso queda en los registros de auditoría de Cloud SQL. Pendiente: al crear la instancia hay que encender `pgaudit` con las clases de DDL, de roles y de escritura, y con `pgaudit.log_parameter` apagado, para que no queden datos personales en los registros. También falta una alerta, con alguien que la atienda, cuando `labden_dueno` haga `ALTER`, `DISABLE TRIGGER` o `SET ROLE` fuera de una corrida de migraciones autorizada.<br>(4) La cadena de huellas de la bitácora ([D-AUD-10](specs/SPEC-AUDITORIA.md), AUD-062) detecta un cambio hecho directo en la base. Pendiente: se construye en la ola 1b, antes de migrar a clientes reales. Para que también frene a esta cuenta, es **requisito obligatorio** de AUD-062 (David, 2026-12-12) guardar una huella fuera de su alcance (en otro sistema o con una clave que `labden_dueno` no tenga), porque si no, se puede recalcular la cadena o borrar las últimas entradas. Cómo cumplirlo (frecuencia del anclaje, almacén de solo agregar, firma fuera de la base, quién verifica y lo que no queda cubierto) está en las condiciones 5 a 9 de la sección 7c de la SPEC de auditoría; el plan de la ola 1b también debe decir si `registro_sesiones` entra en la cadena. **El registro de la cuenta queda cubierto por el mismo requisito** (David, 2026-12-12): su cadena de huellas también se ancla fuera del alcance de `labden_dueno`, porque esa cuenta también puede borrarlo; sin eso, que la emisión de un enlace «quede anotada» no protege de nada frente a ella. | David, 2026-12-11 (aceptó saltarse la regla de solo agregar de la bitácora) y 2026-12-12 (aceptó el alcance completo: suplantación y lectura de todos los laboratorios; no se puede quitar mientras esa cuenta sea la dueña de las tablas; el mismo día, sobre el efecto (d) y la tercera tabla, dijo que caben en la suplantación que ya había aceptado, pidió nombrarlos y cubrir el registro de la cuenta con el requisito de AUD-062) |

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
