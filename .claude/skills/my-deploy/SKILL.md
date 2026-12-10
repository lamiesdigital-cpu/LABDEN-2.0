---
name: my-deploy
description: PLANTILLA del kit - cada proyecto la llena con su destino real. Preparar o hacer un despliegue solicitado (pase de dev a main, migraciones, publicación) respetando el orden obligatorio y la autorización de David. Usar al pedir "despliega", "publica", "pasa a producción", "release" o "hotfix".
---

# Despliegue de <!-- nombre del proyecto -->

<!-- PLANTILLA: el kit trae la estructura; cada proyecto llena las secciones marcadas. Mientras una sección esté vacía,
     el agente no despliega: se detiene y pregunta. -->

Esta skill **manda sobre los despliegues**: ninguna otra skill o herramienta del proveedor la sustituye. Desplegar,
migrar producción, reiniciar servicios o cambiar su configuración requiere el **OK explícito de David, cada vez**. Un OK
para un despliegue no autoriza el siguiente.

## Entornos
<!-- Llenar con el destino real. -->
| | Prueba (antes de producción) | Producción |
|---|---|---|
| Rama | `dev` | `main` |
| API / servidor | | |
| Web | | |
| Base de datos | | |
| Otros servicios (archivos, correo, pagos, tareas) | | |
| Cómo se valida | | |

## Orden obligatorio
1. **Informe a David** antes de producción: qué cambia, cómo se probó (enlace al CI completo sobre `dev` y a la
   verificación local), qué migraciones trae y qué riesgos quedan. Sin su OK no se abre ni se fusiona el pase.
2. **Respaldo** de la base de producción si hay migraciones o cambios de datos. Confirmar que el respaldo existe.
3. **PR de `dev` a `main`** con merge commit. Fusionarlo = aprobar producción. Máximo un pase al día salvo OK.
4. **Migración** (si hay), desde el commit fusionado de `main`, con conexión TLS verificada. Toda migración es compatible
   con la versión anterior de la app.
5. **Despliegue** de cada servicio por su mecanismo (abajo).
6. **Comprobación** (en minutos), con la skill `vigilancia-publicacion`: los servicios corren el commit nuevo, la salud
   responde, sin errores nuevos en consola ni en el monitoreo. Si algo falla, se aplica «Cómo se deshace» con el OK de
   David.
7. **Sincronizar `main` → `dev`** si el flujo del proyecto lo necesita.

## Mecanismo de despliegue
<!-- Comandos exactos de este proyecto. Qué se despliega solo al fusionar y qué es a mano. -->

## Cómo se deshace
<!-- Volver a la versión anterior de cada servicio; las migraciones no se revierten editándolas: se corrige con una
     nueva. Qué pasa con los datos ya escritos. -->

## Vía rápida (hotfix)
<!-- Por defecto: el arreglo entra a dev por PR y se pasa a main en seguida. Solo si dev tiene algo que no puede salir:
     rama corrige/<tema> desde origin/main, PR a main con OK de David, y luego sincronizar a dev. -->

## Entrega
Destino, commit desplegado, resultado observado de cada paso. Si algo no se ejecutó o no se pudo comprobar, se dice; nunca
se declara exitoso sin evidencia.
