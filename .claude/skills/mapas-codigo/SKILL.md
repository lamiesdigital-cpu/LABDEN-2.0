---
name: mapas-codigo
description: Genera o actualiza mapas compactos de la arquitectura en docs/mapas/ (rutas de la API y su cadena, pantallas, tablas y relaciones, dependencias externas) para que los agentes ubiquen el código sin releer todo el repositorio. Usar al empezar en un repo grande, después de agregar módulos o rutas, o cuando el gancho al terminar avise que los mapas quedaron viejos. Adaptada de ECC (update-codemaps y codebase-onboarding).
---

# Mapas del código

Los mapas ahorran cuota y tiempo: un agente lee 4 páginas en lugar de recorrer cientos de archivos. **No son estado**
(`AGENTS.md` §9): orientan, y lo que importa se confirma en el código.

## Qué mapas
En `docs/mapas/`, cada uno corto (menos de 1,000 tokens aprox.):
| Archivo | Contenido |
|---|---|
| `arquitectura.md` | Piezas del sistema, fronteras entre servicios y flujo de datos (diagrama en texto) |
| `api.md` | Cada ruta → controlador → servicio → acceso a datos, con permisos que exige |
| `pantallas.md` | Árbol de pantallas, componentes principales y de dónde sacan sus datos |
| `datos.md` | Tablas, relaciones, columna de cliente, qué guarda dinero o datos personales, últimas migraciones |
| `dependencias.md` | Servicios externos, integraciones y bibliotecas clave con su versión |

Formato compacto: rutas de archivo y firmas, no bloques de código. Ejemplo:
```
POST /api/ordenes → rutas/ordenes.ts:crear → servicios/ordenes.ts:crear → datos/ordenes.ts:insertar  [permiso: capturar_orden]
```

## Encabezado obligatorio (lo lee el gancho de frescura)
Cada mapa empieza con esta línea, con el commit sobre el que se generó:
```
<!-- mapa: generado AAAA-MM-DD | commit <hash completo> | archivos revisados N -->
```

## Pasos
1. Identifica el tipo de proyecto (monorepo, una app) y las carpetas de código de `kit.config.json` (`rutasDeCodigo`).
2. Genera o actualiza cada mapa. Si ya existían y cambia más de 30% de su contenido, muestra la diferencia a David antes
   de reemplazarlo.
3. Pon el encabezado con `git rev-parse HEAD`.
4. Entrega un resumen: archivos y rutas nuevas o borradas desde el mapa anterior, dependencias nuevas, cambios de
   arquitectura.

## Que no envejezcan (decisión de David, matriz V19)
El gancho `.claude/hooks/vigilar-mapas.mjs` corre al terminar cada turno: si existen mapas y, desde el commit de su
encabezado, se agregaron, borraron o renombraron archivos de código o migraciones, le avisa al agente **una vez, sin
bloquear**, qué cambió y que actualice los mapas con esta skill antes de cerrar. Los mapas se actualizan en la misma rama
del cambio que los hizo envejecer.
