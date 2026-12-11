#!/usr/bin/env bash
# Corre la prueba de concepto del ADR-0002 en un contenedor de PostgreSQL 18 local y desechable.
# No usa la nube, ni la base de trabajo, ni datos reales. El contenedor se borra al terminar, pase o falle.
# Uso: pruebas/poc/adr-0002/correr.sh
set -euo pipefail
cd "$(dirname "$0")"
IMAGEN="postgres:18.6"
NOMBRE="labden-poc-adr0002-$$"
trap 'docker rm -f "$NOMBRE" >/dev/null 2>&1 || true' EXIT

# Sin puerto publicado: solo se entra con docker exec. La contraseña es de un contenedor que vive segundos.
docker run -d --name "$NOMBRE" -e POSTGRES_PASSWORD=desechable "$IMAGEN" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$NOMBRE" pg_isready -U postgres -q 2>/dev/null && break
  sleep 1
done
docker exec "$NOMBRE" psql -U postgres -tAc "select version()"

correr() { # base, archivo
  docker exec "$NOMBRE" psql -U postgres -c "create database $1" >/dev/null
  docker exec -i "$NOMBRE" psql -U postgres -d "$1" -v ON_ERROR_STOP=1 -q -f - < "$2"
}

echo "== Control: el diseño ingenuo se puede atacar"
correr control control-ingenuo.sql
echo "== Diseño reforzado"
correr reforzado esquema.sql
docker exec -i "$NOMBRE" psql -U postgres -d reforzado -v ON_ERROR_STOP=1 -q -f - < pruebas.sql
