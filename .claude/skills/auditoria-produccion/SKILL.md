---
name: auditoria-produccion
description: Auditoría de «¿está listo para producción?» con evidencia local del repositorio, sin mandar código ni datos a terceros - seguridad y permisos, integridad de datos, pagos y webhooks, operación, experiencia del usuario y forma de deshacer. Usar antes de un lanzamiento (Inovatech a Google Cloud, LABDEN 2.0) o antes de un pase grande de dev a main. Adaptada de ECC (production-audit).
---

# Auditoría de preparación para producción

Es triaje de ingeniería, no una certificación legal, fiscal, médica ni regulatoria. Solo lee: no corrige, no despliega,
no corre código remoto sin fijar versión, no sube el repositorio a servicios externos ni usa escáneres externos sin el
OK de David para esa herramienta y ese flujo de datos.

## Orden
1. **Qué se va a lanzar:** rama, commit, servicios y ambiente destino (de `AGENTS.md` §0 y `my-deploy`).
2. **Estado y cambios recientes:** `git status --short --branch`, `git log --oneline -20`, `git diff --stat origin/main...HEAD`.
3. **Las fronteras que sí existen en el repo:** rutas públicas y de administración, inicio de sesión, base de datos,
   pagos, tareas programadas, integraciones de IA y despliegue.
4. **CI, pruebas, migraciones, variables de entorno documentadas y cómo se deshace.**
5. **Recomendación corta**: lanzar o bloquear, con los arreglos concretos.

## Lentes de riesgo
- **Seguridad y permisos:** rutas públicas, de API y de administración separadas; autorización en el servidor; secretos
  fuera del navegador, los registros y el repositorio; límites de frecuencia, CSRF, CORS y validación de archivos donde
  hacen falta; si hay IA, defensa contra instrucciones inyectadas en contenido externo.
- **Integridad de datos:** migraciones que corren hacia adelante desde cero; plan de respaldo y recuperación; rellenos e
  importaciones por etapas; políticas RLS y permisos acordes al modelo de clientes; escrituras, tareas y webhooks que se
  pueden repetir sin duplicar.
- **Pagos y webhooks:** firma verificada antes de leer el contenido; cada webhook de cobro idempotente; entregas
  duplicadas o fuera de orden manejadas; llaves de prueba y de producción separadas.
- **Operación:** arranca desde un clon limpio con los comandos documentados; variables de entorno nombradas, validadas y
  que fallan rápido; ruta de salud que comprueba dependencias; quién atiende un incidente y cómo se deshace; registros
  útiles sin secretos ni datos personales.
- **Experiencia del usuario:** recorridos críticos probados en escritorio y celular; estados de carga, vacío, error y
  «sin permiso» que dicen qué pasó; camino de recuperación cuando falla algo crítico.

## Calificación
Solo para ordenar prioridades, no es una medida exacta:

| Banda | Puntos | Significa |
|---|---|---|
| Bloqueado | 0–49 | No se lanza hasta arreglar los riesgos principales |
| Riesgoso | 50–69 | Solo con pocos usuarios o en piloto interno |
| Lanzable con salvedades | 70–84 | Se lanza si David acepta los riesgos listados |
| Fuerte | 85–100 | Sin bloqueos evidentes con la evidencia disponible |

## Informe para David
Banda y puntos; los 3 a 5 riesgos que más importan, cada uno con evidencia (`ruta:línea` o comando) y el arreglo
concreto; lo que no se pudo verificar y qué prueba lo confirmaría. Sin evidencia, un riesgo es «sospecha», no hallazgo.
