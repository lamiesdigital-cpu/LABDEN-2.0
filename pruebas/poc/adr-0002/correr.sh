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

echo "== C1: con el token como parámetro, otra conexión de la aplicación no lo ve en pg_stat_activity"
CONSULTA_C1='select set_config('"'"'app.sesion'"'"', $1, true), pg_sleep(4) \bind tok-secreto-c1 \g'
docker exec -i "$NOMBRE" psql -U labden_app -d reforzado -q <<<"$CONSULTA_C1" >/dev/null &
sleep 2
VISTO=$(docker exec "$NOMBRE" psql -U labden_app -d reforzado -tAc \
  "select count(*) from pg_stat_activity where query like '%select set_config%' and query not like '%pg_stat_activity%'")
FUGA=$(docker exec "$NOMBRE" psql -U labden_app -d reforzado -tAc \
  "select count(*) from pg_stat_activity where query like '%tok-secreto-c1%' and query not like '%pg_stat_activity%'")
wait
if [ "$VISTO" = "1" ] && [ "$FUGA" = "0" ]; then
  echo "OK: la otra conexión ve la consulta en curso pero no el token"
else
  echo "FALLA: C1 (consulta vista: $VISTO, token visible: $FUGA)"; exit 1
fi

echo "== C4: respaldo con pg_dump"
if docker exec "$NOMBRE" pg_dump -U labden_respaldo -d reforzado -n labden --data-only >/dev/null 2>&1; then
  echo "FALLA: pg_dump sin --enable-row-security debió fallar"; exit 1
else
  echo "OK: sin --enable-row-security, pg_dump se niega (no respalda a medias en silencio)"
fi
FILAS=$(docker exec "$NOMBRE" pg_dump -U labden_respaldo -d reforzado -n labden --data-only --enable-row-security \
  | awk '/^COPY labden.ordenes /{c=1;next} c&&/^\\\.$/{c=0} c{n++} END{print n+0}')
ESPERADO=$(docker exec "$NOMBRE" psql -U postgres -d reforzado -tAc "select count(*) from labden.ordenes")
if [ "$FILAS" = "$ESPERADO" ]; then
  echo "OK: con --enable-row-security, labden_respaldo respalda las $FILAS órdenes de todos los laboratorios"
else
  echo "FALLA: C4 (respaldadas $FILAS de $ESPERADO)"; exit 1
fi
echo "== C1 (control): con el token escrito en el texto de la consulta, la otra conexión sí lo ve"
CONSULTA_MALA="select set_config('app.sesion', 'tok-escrito-c1', true), pg_sleep(4)"
docker exec -i "$NOMBRE" psql -U labden_app -d reforzado -q <<<"$CONSULTA_MALA" >/dev/null &
sleep 2
FUGA_MALA=$(docker exec "$NOMBRE" psql -U labden_app -d reforzado -tAc \
  "select count(*) from pg_stat_activity where query like '%tok-escrito-c1%' and query not like '%pg_stat_activity%'")
wait
if [ "$FUGA_MALA" = "1" ]; then echo "OK: el control muestra la fuga; la comprobación de C1 detecta lo que debe"
else echo "FALLA: el control de C1 no vio la fuga ($FUGA_MALA)"; exit 1; fi

echo "== C1 (registros): con todo registrado, el token enlazado no aparece en el registro de la base"
docker exec "$NOMBRE" psql -U postgres -q -c "alter system set log_statement = 'all'" \
  -c "alter system set log_parameter_max_length = 0" -c "alter system set log_parameter_max_length_on_error = 0" \
  -c "select pg_reload_conf()" >/dev/null
sleep 1
CONSULTA_LOG='select set_config('"'"'app.sesion'"'"', $1, true) \bind tok-registro-c1 \g'
docker exec -i "$NOMBRE" psql -U labden_app -d reforzado -q <<<"$CONSULTA_LOG" >/dev/null
docker exec -i "$NOMBRE" psql -U labden_app -d reforzado -q <<<"select 'control-registro-c1'" >/dev/null
sleep 1
REG=$(docker logs "$NOMBRE" 2>&1)
if grep -q "control-registro-c1" <<<"$REG" && ! grep -q "tok-registro-c1" <<<"$REG"; then
  echo "OK: el registro guarda las consultas pero no el valor del token"
else echo "FALLA: C1 registros"; exit 1; fi
echo "TODO EN VERDE"
