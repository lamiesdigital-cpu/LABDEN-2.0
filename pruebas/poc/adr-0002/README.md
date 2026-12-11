# Prueba de concepto del ADR-0002

Demuestra, contra PostgreSQL 18 real, que la variante reforzada del ADR-0002 cierra B1, B2 y B3 de la auditoría
Fable y que el modo acompañamiento es de solo lectura por la base. No es una migración ni un esquema definitivo.

- `control-ingenuo.sql`: la variante ingenua **sí** se deja atacar (debe verse el ataque funcionar).
- `esquema.sql`: esquema mínimo de la variante reforzada (cuentas de base, funciones, políticas, permisos).
- `pruebas.sql`: las comprobaciones; cada una imprime «OK: …» o detiene todo con «FALLA: …».
- `correr.sh`: crea un contenedor local y desechable de `postgres:18.6`, sin puerto publicado, corre todo y lo borra.

Uso: `pruebas/poc/adr-0002/correr.sh` (requiere Docker). Nada de nube, datos reales ni bases de trabajo.
