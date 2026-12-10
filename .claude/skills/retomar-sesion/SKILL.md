---
name: retomar-sesion
description: Al empezar una sesión, carga el último corte guardado de la rama (.sesiones/<rama>.md), lo contrasta con el estado real de Git y las pruebas, y resume dónde se quedó antes de seguir. Usar al decir «retoma», «¿en qué íbamos?» o al abrir una sesión sobre una rama con trabajo a medias. Adaptada de ECC (resume-session).
---

# Retomar la sesión

1. Lee `AGENTS.md` §9 y `docs/CONTINUIDAD-IA.md`.
2. Lee el corte de la rama actual en `.sesiones/<rama>.md`. Si no existe o está vacío, dilo y sigue solo con Git.
3. **Contrasta con la realidad** (`AGENTS.md` §9: la nota no es estado):
   - ¿El commit del corte sigue siendo el `HEAD`? Si no, lista los commits nuevos (`git log <commit del corte>..HEAD`).
   - ¿`git status` coincide con «Estado de archivos» del corte? Lo que no coincide puede ser trabajo de otra sesión:
     no se toca.
   - Lo que el corte dice que «funcionó» se considera sin verificar hasta volver a correr su comprobación.
4. Resume a David en pocas líneas: qué se está construyendo, qué está comprobado hoy, qué cambió desde el corte, los
   bloqueos y el siguiente paso propuesto.
5. **Espera su OK** antes de continuar. Una autorización del corte anterior no vale para esta sesión.
