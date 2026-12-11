---
name: commit-seguro
description: Preparar o crear un commit solicitado con solo los archivos o fragmentos de la tarea, preservando el trabajo de otras sesiones y sin publicar automáticamente. Usar al pedir "haz commit", "commitea" o "prepara el commit".
---

# Commit solo de la tarea

Lee `AGENTS.md`. Invocar esta skill no autoriza por sí sola commit, push, PR, merge ni cambio de versión: identifica qué
acción pidió David.

1. Inspecciona rama, `git status --short`, diff de trabajo y diff del índice. Delimita la tarea por archivos y, si son
   compartidos, por fragmentos. Revisa el contenido de los archivos nuevos. No infieras que un archivo es de la tarea
   solo porque está modificado: puede ser de otra sesión.
2. Presenta la lista concreta de cambios de la tarea y su diff antes de preparar el commit. Si hay cambios ajenos ya en
   stage, o no puedes separar los fragmentos con seguridad, detén solo el commit y explica el impedimento. No vacíes ni
   reconstruyas el índice ajeno; no uses reset, checkout, restore, stash ni limpieza para resolverlo.
3. Solo cuando se pidió el commit, añade rutas explícitas con `git add -- <ruta...>` si todo su diff es de la tarea.
   Para archivos compartidos, solo los fragmentos revisados (`git add -p -- <ruta>`). Nunca `git add -A`, `git add .`,
   `git add --all` ni comodines. Relee el diff en stage completo; si apareció trabajo ajeno, no lo retires ni lo
   incluyas: informa y detén el commit.
4. Verifica que el índice no exponga datos reales, credenciales ni archivos privados (el gancho pre-commit corre
   gitleaks). No incrementes versiones ni cambies manifiestos o lockfiles por el hecho de hacer un commit.
5. Crea el commit solo si se pidió, en la rama de la tarea (nunca directo en `main` ni `dev`). Encabezado en español
   `tipo(ámbito): descripción`, con un tipo de `docs/reglas/tipos-commit.json` (`AGENTS.md` §8; el gancho `commit-msg`
   lo valida), de 72 caracteres como máximo y, si hace falta, un cuerpo con el porqué. No uses amend, force ni
   `--no-verify`. Si un gancho falla, informa el fallo o corrígelo solo dentro del alcance autorizado.
6. Push y PR son acciones aparte: solo si se pidieron explícitamente o si el nivel de riesgo del cambio lo permite
   (`AGENTS.md` §1), con su destino claro. Esta skill no fusiona ni borra ramas.

Entrega: archivos o fragmentos seleccionados, verificación y acciones realmente hechas. Si hubo commit, rama y hash; si
solo se preparó, dilo. Nunca declares push o PR hechos sin evidencia.
