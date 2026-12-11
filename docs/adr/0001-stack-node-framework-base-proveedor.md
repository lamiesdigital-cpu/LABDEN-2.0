# ADR-0001: Stack — versión de Node, framework, base de datos y proveedor

- **Estado:** aceptado (David, 2026-12-10), con lo pendiente al final
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** `AGENTS.md` §0 («Stack: framework, base de datos y proveedor: pendiente»); SPEC GEN-001, GEN-100 a GEN-104,
  GEN-132, GEN-170 a GEN-175 (a través de ADR-T1 y ADR-T5).
- **Ya decidido (no se discute aquí):** TypeScript estricto, npm, Vitest, staging obligatorio (`AGENTS.md` §0); un solo
  sistema multi-cliente (GEN-001); estilo heredado de Web-LABDEN (`docs/reglas/estilo.md`: API por módulo de dominio,
  TanStack Query en el frontend, nombres en español).

## Contexto
Falta elegir cuatro cosas que condicionan todo lo demás: la versión de Node, el framework de la API y de las pantallas,
la base de datos y el proveedor donde corre. Las fuentes:
- **Web-LABDEN (WL)** es un monorepo npm con Turbo, **Node 24**, una API separada (`apps/api`), frontend **Next.js**
  (`apps/app`), esquema con Drizzle y Postgres en Supabase, desplegado en Railway (informe de minado
  `docs/specs/minado/capacidades-web-labden-2026-12-10.md`). `docs/reglas/estilo.md` hereda esa forma.
- **LID** usa Fastify y Railway (informe `docs/specs/minado/capacidades-lid-2026-12-10.md`).
- `kit.config.json` y el CI dicen hoy `"node": "22"`, y el gancho Stop no corrió en la sesión porque la máquina tiene
  Node 24 (decisión de David: se resuelve en el PR que traiga `package.json`).

### Versión de Node (nodejs.org, consultado 2026-12-10)
| Rama | Estado hoy | Fin de vida |
|---|---|---|
| 22 | Mantenimiento | **2027-04-30** |
| 24 | Mantenimiento (desde 2026-10-20) | 2028-04-30 |
| 26 | LTS activo (desde 2026-10-28) | 2029-04-30 |

Producción debe usar solo LTS activo o de mantenimiento (nodejs.org). **Node 22 muere en menos de 5 meses**, antes de
que el ERP llegue a producción: queda descartado.

## Opciones consideradas

### A. Versión de Node
1. **Node 24.** Fundamento: es la que usa WL hoy, con todo el ecosistema probado (según el registro npm consultado el
   2026-12-10, por confirmar: Next.js 16 pide ≥ 20.9; Hono 5 y Vite 8 piden ≥ 22.12). Mantenimiento hasta abril de 2028. Riesgo: obliga a subir a 26 en 2027, con su prueba.
   Costo: ninguno.
2. **Node 26.** Fundamento: es el LTS activo, con vida hasta abril de 2029. Riesgo: entró a LTS hace seis semanas; no
   se verificó que el proveedor de alojamiento y todas las dependencias lo declaren soportado. Costo: ninguno.

**Recomendación: Node 24 ahora**, porque es lo probado con WL y el riesgo de compatibilidad de 26 aún no está medido.
*Propuesta (decide David):* pasar a 26 durante 2027, antes del fin de vida de 24 (2028-04-30). **Criterio para
adelantarlo:** si al crear `package.json` el proveedor elegido y todas las dependencias declaran soporte de Node 26, se
empieza directamente en 26. Se cambia `kit.config.json` y el CI de `"22"` a `"24"` en el PR que traiga
`package.json`, con su `engines` y un `.nvmrc`.

### B. Framework
1. **API separada con Hono + pantallas con Next.js (monorepo como WL).** Fundamento: es la forma que hereda
   `docs/reglas/estilo.md` (rutas → servicio → repositorio → lógica, manejador central de errores, TanStack Query);
   la API se prueba sola (definición de terminado, `AGENTS.md` §6) y es el único lugar que habla con la base, lo que
   simplifica fijar el laboratorio por transacción (ADR-T1). Versiones vistas en el registro npm el 2026-12-10, **por
   confirmar** al crear `package.json`: Hono 5.0.1 (Node ≥ 22.12), Next.js 16.5.1 (Node ≥ 20.9).
   Riesgo: dos aplicaciones que desplegar. Costo: dos servicios en el proveedor.
2. **Todo en Next.js (pantallas y API en el mismo proyecto).** Fundamento: un solo despliegue. Riesgo: la lógica de
   datos queda repartida entre componentes de servidor, acciones y rutas; más difícil de aislar, probar y revisar
   contra GEN-100 a GEN-104; se aparta del estilo heredado. Costo: un servicio.
3. **API con Fastify + pantallas con React y Vite (sin Next.js).** Fundamento: Fastify es maduro y es lo que usa LID;
   un frontend estático es más simple de servir. Riesgo: la tabla de soporte de Fastify 5 publicada lista Node 20 y 22,
   no 24 ni 26 (por confirmar); se pierde lo heredado de WL en el frontend. Costo: un servicio y archivos estáticos.

**Recomendación: opción 1 (Hono + Next.js, monorepo npm).** Las versiones exactas se fijan al crear `package.json`,
leyendo su documentación (`AGENTS.md` §2.11). El ORM o generador de consultas (WL usa Drizzle) se decide en el PR del
primer esquema, con su propio análisis.

### C. Base de datos
1. **PostgreSQL 18** (soporte hasta 2030-11-14). Fundamento: tiene la seguridad por filas que exige GEN-100
   (`FORCE ROW LEVEL SECURITY`, roles sin `BYPASSRLS`), es lo que usan WL y LID, y la versión 18 ya está madura en los
   proveedores gestionados. Riesgo: ninguno relevante.
2. **PostgreSQL 19** (según postgresql.org consultado el 2026-12-10 figura como publicada el 2026-11-19; por confirmar).
   Riesgo: es muy reciente; los proveedores tardan en ofrecerla.
3. Otra base (MySQL, documentos). Riesgo: no tiene el mismo modelo de seguridad por filas; rompe ADR-T1.

**Recomendación: PostgreSQL 18**, la versión mayor más nueva que el proveedor elegido ofrezca con recuperación a un
punto en el tiempo.

### D. Proveedor (dónde corren la API, las pantallas y la base)
La base y su respaldo se deciden en ADR-T5; aquí va el resto, que conviene que viva con la base.
1. **Google Cloud: Cloud Run (API y pantallas) + Cloud SQL (ADR-T5), región México (`northamerica-south1`).**
   Fundamento: un solo proveedor, región en México (latencia y, si el asesor legal lo pide, ubicación de datos),
   cifrado de respaldos por defecto en Cloud SQL; LID ya planea Google Cloud (skill `auditoria-produccion`).
   Riesgo: más configuración que una plataforma administrada; precios **no confirmados** en esa región.
   Costo aproximado, **por confirmar con la calculadora oficial**: decenas de USD al mes en staging y del orden de
   100–300 USD al mes en producción con alta disponibilidad de la base.
2. **AWS: App Runner o ECS + RDS (ADR-T5), región México (`mx-central-1`).** Fundamento: región en México, RDS maduro.
   Riesgo: el más complejo de operar de las tres; precios no confirmados. Costo: parecido a la opción 1, por confirmar.
3. **Plataformas administradas como hoy (Railway o Vercel para las aplicaciones + Supabase o Neon para la base).**
   Fundamento: lo que WL ya conoce; arranque más rápido; Supabase Pro desde 25 USD al mes y PITR desde 100 USD al mes
   (consultado 2026-12-10, por confirmar).
   Riesgo: **sin región en México** (las más cercanas están en EE. UU.); en Supabase los roles de sistema tienen
   `BYPASSRLS` y hay que crear y probar un rol propio sin él (ADR-T1). Costo: del orden de 50–200 USD al mes (por
   confirmar).

**Recomendación: opción 1 (Google Cloud, región México)**, condicionada a que ADR-T5 confirme que Cloud SQL en esa
región cumple GEN-170 a GEN-175. Si no se confirma, **se detiene y se consulta a David** (GEN-174); la opción 2 es la
alternativa que se le propondría. La ley mexicana de datos personales vigente (DOF
2025-03-20) **no** exige, en lo que se revisó, que los datos estén en México; la preferencia es de latencia y de
prudencia mientras el asesor legal está pendiente (GEN-131).

### E. Herramientas de calidad (David, 2026-12-10)
TypeScript estricto (`strict: true` en `tsconfig`), **ESLint** con las reglas de TypeScript (`typescript-eslint`),
**Prettier** para el formato y **Vitest** para las pruebas. Versiones exactas al crear `package.json`, leyendo su
documentación (`AGENTS.md` §2.11). Comandos que irán en `kit.config.json` (cada uno es un script de `package.json`
en la raíz del monorepo):

| Llave de `kit.config.json` | Comando | Qué corre |
|---|---|---|
| `lint` | `npm run lint` | `eslint .` y `prettier --check .` |
| `tipos` | `npm run tipos` | `tsc --noEmit` en cada aplicación y paquete |
| `build` | `npm run build` | la compilación de la API y de las pantallas |
| `pruebas` | `npm run pruebas` | `vitest run` (sin base ni navegador) |
| `verificar` | `npm run verificar` | los cuatro anteriores, en ese orden |

`node` pasa de `"22"` a `"24"` en el mismo PR.

**Versión de TypeScript (David, 2026-12-10; PR de P1).** Se fija **TypeScript 6.0.3**, no la 7.0.2 (la última
publicada), porque `typescript-eslint` 8.75.0 todavía no soporta la 7:
- su documentación (typescript-eslint.io/users/dependency-versions, consultada el 2026-12-10) declara
  `>=4.8.4 <6.1.0`, y el anuncio de TypeScript 7.0 dice que la 7.0 «no trae API» y que herramientas como
  typescript-eslint siguen con la 6.0;
- prueba local del 2026-12-10: con `typescript@7.0.2`, npm rechaza la instalación (`ERESOLVE`, peer
  `typescript@">=4.8.4 <6.1.0"`) y, forzada, ESLint se detiene con «typescript-eslint does not support TS 7.0»;
  con la 6.0.3, `tsc` y ESLint corren bien;
- Next.js 16.5.1 compila con la 6.0.3 (`next build` en el PR de P1). Su documentación solo soporta la 7 en parte (el
  CLI `tsc`, no la API).

**La subida a TypeScript 7 va en un PR aparte**, cuando typescript-eslint la soporte (issue 10940 de su repositorio).

### F. Base en la región de México (documentación oficial de Google Cloud, consultada 2026-12-10)
- Cloud SQL para PostgreSQL y Cloud Run **existen** en `northamerica-south1` (Querétaro). Cloud SQL ofrece ahí
  PostgreSQL 18 como versión por defecto.
- **Ediciones en Querétaro:** la edición **Enterprise** está disponible (máquinas de núcleo compartido, dedicado y
  N4). **Enterprise Plus** también, pero **solo con máquinas C4A**.
- **Qué implica para GEN-170** (perder como máximo 15 minutos y volver en 4 horas): las dos ediciones tienen
  recuperación a un punto en el tiempo, así que **Enterprise basta**. Diferencias: Enterprise guarda el registro de
  cambios hasta 7 días (Plus, hasta 35), su disponibilidad comprometida es 99.95 % sin contar mantenimiento (Plus,
  99.99 % contándolo) y el mantenimiento la detiene menos de 60 segundos (Plus, menos de 1). **Ojo:** Google crea las
  instancias nuevas de PostgreSQL 16 o posterior como Enterprise Plus si no se dice otra cosa; hay que pedir
  Enterprise de forma explícita. **Por confirmar:** que Enterprise admita PostgreSQL 18 (la página de ediciones solo
  lo dice de Plus).
- Una recuperación crea siempre una instancia nueva; no sobrescribe la existente.

### G. Costo mensual estimado (orden de magnitud, en USD, sin impuestos)
**Los precios de Querétaro no se pudieron leer** (las tablas de precios de Google se cargan con un programa que la
herramienta de consulta no ejecuta). Las cifras salen de las tarifas publicadas para Phoenix (`us-west8`) y México
suele costar algo más. **Antes de crear cualquier recurso se confirman con la calculadora oficial** y con el OK de
David (`AGENTS.md` §7).

| Concepto | Staging | Producción con pocos laboratorios |
|---|---|---|
| Base (Cloud SQL Enterprise) | instancia pequeña de núcleo compartido sin alta disponibilidad, 20 GB: **~30** | 2 vCPU y 8 GB con alta disponibilidad, 50 GB: **~220** |
| Aplicaciones (Cloud Run, API y pantallas) | se apagan sin uso: **0–10** (por confirmar) | **20–60** (por confirmar) |
| Respaldos en otro proyecto (ADR-0006) | no aplica o mínimo | **~5** (unos 50 GB a ~0.10 por GB al mes) |
| **Total aproximado** | **~30–40** | **~250–300** |

## Decisión
David (2026-12-10) acepta: **Node 24** (pasar a 26 en 2027 con el criterio de arriba), **Hono + Next.js en monorepo
npm**, **PostgreSQL 18**, **Google Cloud región México** con Cloud SQL **edición Enterprise**, y las herramientas de
calidad de la sección E.

## Consecuencias
- Hay que actualizar `kit.config.json`, el CI y `AGENTS.md` §0 en el PR que traiga `package.json`.
- **Un servicio más en Cloud Run (David, 2026-12-10, ADR-0002 condición 2):** el inicio de sesión corre como servicio
  aparte, con su propia identidad de servicio y su propia clave de base. Son tres servicios: API, pantallas e inicio
  de sesión. Con poco uso se apaga solo; su costo entra en la fila «Aplicaciones» de la tabla (por confirmar).
- Un proveedor pagado requiere la autorización explícita de David (`AGENTS.md` §7) antes de crear cualquier recurso.
- Para cambiar de opinión: este ADR se sustituye por otro; mientras no haya datos reales el costo de cambio es bajo.

## Pendiente (no bloquea la decisión; se cierra antes de crear recursos)
- Precios reales de Querétaro con la calculadora oficial.
- Que Cloud SQL Enterprise admita PostgreSQL 18, y que Cloud Run soporte Node 24.
- **Validar Querétaro con `gcloud` en modo consulta:** no se pudo, porque `gcloud` no está instalado en la máquina
  (no se instaló nada). Lo confirmado arriba sale de la documentación oficial.

## Fuentes (consultadas 2026-12-10)
- https://nodejs.org/en/about/previous-releases y https://raw.githubusercontent.com/nodejs/Release/main/schedule.json
- https://nextjs.org/docs/app/getting-started/installation (Node mínimo 20.9); registro npm de `next`, `hono`, `vite`
- https://fastify.dev/docs/latest/Reference/LTS/
- https://www.postgresql.org/support/versioning/
- https://supabase.com/pricing, https://neon.com/pricing
- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RegionsAndAvailabilityZones.html (`mx-central-1`)
- https://www.diputados.gob.mx/LeyesBiblio/ref/lfpdppp.htm (LFPDPPP vigente)
- https://docs.cloud.google.com/sql/docs/postgres/locations; https://docs.cloud.google.com/sql/docs/postgres/region-availability-overview
- https://docs.cloud.google.com/sql/docs/editions-intro; https://docs.cloud.google.com/sql/docs/postgres/db-versions
- https://cloud.google.com/sql/docs/postgres/pricing; https://docs.cloud.google.com/run/docs/locations
