---
name: datos-sensibles
description: Patrones técnicos para proteger datos personales y de salud (pacientes, menores, datos financieros) - clasificar columnas, quién puede ver qué, bitácora de accesos que no se puede alterar, y las vías por donde se filtran (errores, registros, URLs, almacenamiento del navegador). Usar al diseñar tablas o rutas con datos de pacientes o de personas, y antes de cada lanzamiento. Adaptada de ECC (healthcare-phi-compliance).
---

# Datos sensibles

**Esto es técnica, no cumplimiento legal.** La skill original está escrita para HIPAA (EE. UU.) y la ley de la India. En
México aplica la LFPDPPP y, para expedientes clínicos, normas propias del sector salud. Qué obligaciones legales aplican
(aviso de privacidad, derechos ARCO, plazos de conservación) lo confirma un abogado; aquí solo se toman los patrones
técnicos.

## 1. Clasificar
- **Dato de salud:** cualquier dato que identifique a un paciente y se relacione con su salud (nombre, fecha de
  nacimiento, teléfono, correo, CURP o identificaciones, junto con su tratamiento, prescripción o caso clínico).
- **Dato personal:** datos de doctores, trabajadores, tutores o clientes que los identifiquen; datos financieros
  (pagos a técnicos, saldos de clientes).
- Se marca en la base con un comentario en cada columna (lo leen los agentes y los revisores):
  ```sql
  COMMENT ON COLUMN pacientes.nombre IS 'SENSIBLE: salud, nombre del paciente';
  COMMENT ON COLUMN pagos_destajo.monto IS 'SENSIBLE: financiero';
  ```
- `docs/mapas/datos.md` lista qué columnas son sensibles.

## 2. Quién puede ver qué
- RLS en toda tabla con datos sensibles (además de las reglas de aislamiento entre clientes de `AGENTS.md` §4) y, dentro
  de un cliente, por rol cuando la SPEC lo pida (por ejemplo, recepción ve el nombre del paciente pero no el saldo del
  doctor).
- Prueba de que otro cliente y otro rol no ven esas filas (plantillas de `pruebas/plantillas/`).

## 3. Bitácora de accesos
- Toda creación, cambio, borrado, impresión o exportación de un dato de salud deja una entrada: fecha, usuario, a qué
  registro (por id opaco), qué acción y, en cambios, el antes y el después.
- La bitácora solo admite inserciones: el rol de la app no puede `UPDATE` ni `DELETE` sobre ella (política o permisos).

## 4. Vías de fuga (revisar siempre)
- **Errores:** el mensaje al usuario nunca lleva datos del paciente; el detalle va al registro del servidor con ids
  opacos.
- **Registros y monitoreo:** nunca objetos completos de paciente; solo ids opacos (UUID), no números de expediente ni
  nombres. Las pilas de error se limpian antes de mandarse a un servicio de monitoreo.
- **URLs:** nada identificable en la ruta ni en parámetros (quedan en historiales y registros): solo ids opacos.
- **Navegador:** nada sensible en `localStorage` ni `sessionStorage`; en memoria y se pide cuando hace falta.
- **Llaves de servicio:** nunca en el código del navegador.
- **Exportaciones e impresiones:** con permiso explícito y entrada en la bitácora.

## 5. Antes de cada lanzamiento
- [ ] Sin datos sensibles en errores, registros, URLs ni almacenamiento del navegador.
- [ ] RLS activa en todas las tablas sensibles, con prueba de aislamiento.
- [ ] Bitácora de accesos funcionando y sin permiso de modificación.
- [ ] Sesiones con tiempo de expiración.
- [ ] Todas las rutas con datos sensibles exigen sesión y permiso.
