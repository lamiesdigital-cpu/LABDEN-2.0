// Una sola función para el correo como identificador (ADR-0008, sección 1): recorta espacios, pasa a NFC y a
// minúsculas el correo completo. Se usa al guardar, al buscar, en el freno y en las invitaciones. La base guarda el
// correo ya normalizado y un `CHECK` rechaza el que no lo esté (db/migraciones/0001); el corpus de
// pruebas/con-base/cuentas.prueba.ts comprueba que ambos coinciden (Q19).
export function normalizarCorreo(correo: string): string {
  // La segunda normalización cubre las letras cuya forma en minúsculas ya no está en NFC.
  return correo.trim().normalize('NFC').toLowerCase().normalize('NFC');
}
