-- 0016: purga de enlaces vencidos (plan de P5, sección 24.2; revisor-seguridad M4; decisión 5 de David del 2026-12-15;
-- retención de 24 h de David, 2026-12-16). Aditiva y compatible con la versión anterior.
--
-- - `labden_auth` gana solo `DELETE` sobre `enlaces`, para el lote de la purga (`purgarVencidos`): los enlaces de
--   cualquier tipo cuyo `vence` pasó hace más de 24 h, usados o no. Ningún otro privilegio.
-- - Un índice sobre `vence`: la primera purga carga todo el historial.
-- - Ninguna tabla referencia a `enlaces` (borrar no arrastra nada) y su disparador es `BEFORE UPDATE` (no corre al
--   borrar). Lo vigente y lo vencido hace menos de 24 h no se toca: `recuperacionReciente` mira los últimos 5 minutos
--   y `instalar_primer_operador` (0010) marca usados los abiertos.

GRANT DELETE ON labden.enlaces TO labden_auth;
CREATE INDEX enlaces_vence ON labden.enlaces (vence);
