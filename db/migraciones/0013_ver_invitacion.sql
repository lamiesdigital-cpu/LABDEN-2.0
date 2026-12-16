-- 0013: ver la invitación antes de aceptar (D-P5-14 de David, 2026-12-15; plan de P5, sección 23; P-PAN-11, M-2.01).
-- Aditiva y compatible con la versión anterior: una función nueva que solo ejecuta labden_auth. Sin tablas, sin
-- columnas, sin permisos nuevos sobre tablas y sin datos. labden_app no gana nada.
--
-- `ver_invitacion(hash)` devuelve el nombre del laboratorio si la invitación con ese hash sirve, y NULL en cualquier
-- otro caso; nada más (ni correo, ni tipo, ni roles, ni quién invitó, ni vencimiento). «Sirve» son las condiciones de
-- `aceptar_invitacion` (0006) que no dependen de la persona, comprobadas igual que allí (paridad, prueba 63):
-- - una fila con ese hash, `pendiente` y con `vence` posterior a `clock_timestamp()`;
-- - todos los roles propuestos siguen existiendo en ese laboratorio (`NOT EXISTS`, como en 0006);
-- - si la hizo un titular, quien invitó conserva `administrar_accesos` (personal) o `gestionar_clientes_portal`
--   (portal) y todos los permisos de los roles que propuso, con la misma `permisos_de_relacion`.
-- No mira la cuenta, la credencial ni las relaciones de quien acepta, ni busca el correo invitado en `cuentas`. Para
-- quien invitó lee lo mismo que `aceptar_invitacion`: `permisos_de_relacion` y `protegido_vigente`, que lee **su**
-- cuenta (`protegido_suspendido_en`); David lo aceptó el 2026-12-15. No escribe ni bloquea filas (sin `FOR UPDATE`):
-- ver no reserva. El índice de `token_hash` no es único entre laboratorios (A9): `LIMIT 1`; dos invitaciones pendientes
-- con el mismo hash no ocurren (256 bits del servidor).
-- `labden_funciones` ya lee `invitaciones`, `laboratorios`, `roles`, `roles_permisos` y lo que usa
-- `permisos_de_relacion` (0003, 0005 y 0006): no hace falta ningún permiso sobre tablas.

GRANT CREATE ON SCHEMA labden TO labden_funciones;
SET LOCAL ROLE labden_funciones;

CREATE FUNCTION labden.ver_invitacion(p_token_hash bytea) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT l.nombre
    FROM labden.invitaciones i
    JOIN labden.laboratorios l ON l.id = i.laboratorio_id
   WHERE i.token_hash = p_token_hash
     AND i.estado = 'pendiente'
     AND i.vence > clock_timestamp()
     AND NOT EXISTS (SELECT 1 FROM unnest(i.roles_propuestos) AS r(id)
                      WHERE NOT EXISTS (SELECT 1 FROM labden.roles x
                                         WHERE x.laboratorio_id = i.laboratorio_id AND x.id = r.id))
     AND (i.origen <> 'titular' OR (
           (CASE i.tipo_relacion WHEN 'personal' THEN 'administrar_accesos' ELSE 'gestionar_clientes_portal' END)
             IN (SELECT p.codigo FROM labden.permisos_de_relacion(i.laboratorio_id, i.invitada_por_relacion_id) p)
           AND NOT EXISTS (SELECT 1 FROM labden.roles_permisos rp
                            WHERE rp.laboratorio_id = i.laboratorio_id AND rp.rol_id = ANY (i.roles_propuestos)
                              AND rp.permiso_codigo NOT IN
                                  (SELECT p.codigo
                                     FROM labden.permisos_de_relacion(i.laboratorio_id, i.invitada_por_relacion_id) p))))
   LIMIT 1
$$;

-- Amplía la lista cerrada de funciones de labden_auth (ADR-0008 §12; nota del 2026-12-15).
GRANT EXECUTE ON FUNCTION labden.ver_invitacion(bytea) TO labden_auth;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA labden FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA labden FROM labden_funciones;
