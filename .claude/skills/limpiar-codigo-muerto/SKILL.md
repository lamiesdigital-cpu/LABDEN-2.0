---
name: limpiar-codigo-muerto
description: Encuentra y quita, de a uno y con pruebas en verde antes y después, el código y las dependencias que nadie usa (funciones, archivos, exportaciones, paquetes). Usar para limpiar un repo antes de destilarlo a otro sistema (Web-LABDEN antes de LABDEN 2.0) o cuando un módulo acumuló restos. Adaptada de ECC (refactor-clean).
---

# Limpiar código muerto

Borra código: es cambio de riesgo medio. Va en su propia rama y su PR, con el OK de David, y nunca mezclado con otro
cambio.

## 1. Encontrar
- Herramientas como `knip` (exportaciones, archivos y dependencias sin uso) o `depcheck` (dependencias sin uso). Correrlas
  con `npx` descarga código: con el OK de David y versión fija.
- Sin herramienta: buscar con Grep exportaciones que nadie importa.
- **Cuidado con lo que no se ve en una búsqueda:** importaciones dinámicas (`import()`), nombres usados en
  configuraciones o rutas, tareas programadas, scripts de `package.json`, plantillas de correo y paquetes publicados que
  otros usan.

## 2. Clasificar
| Nivel | Ejemplos | Qué se hace |
|---|---|---|
| **Seguro** | Utilidades internas sin uso, ayudantes de pruebas viejos | Se quita |
| **Cuidado** | Componentes, rutas de la API, middleware | Se revisan las importaciones dinámicas y referencias por texto antes |
| **Peligro** | Configuración, puntos de entrada, tipos compartidos, migraciones | No se toca sin investigar y sin el OK de David; las migraciones nunca se borran |

## 3. Quitar de a uno
1. Pruebas completas en verde (línea base).
2. Quitar **un** elemento.
3. Pruebas otra vez.
4. Si fallan: deshacer solo esa edición propia (con la herramienta de edición, no con `git checkout` ni `reset`, para no
   tocar trabajo de otras sesiones) y saltar ese elemento.
5. Si pasan: siguiente elemento.

## 4. Después
Juntar duplicados casi idénticos es otro cambio, en otro PR: primero se limpia, luego se refactoriza.

## Informe
Lo quitado (funciones, archivos, dependencias, líneas), lo saltado y por qué, y el resultado de las pruebas al final.
