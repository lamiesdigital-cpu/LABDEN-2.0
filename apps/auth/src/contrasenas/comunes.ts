// Lista local de contraseñas comunes (GEN-034; ADR-0005: se usa siempre y también cuando Have I Been Pwned no
// responde). Solo hacen falta las de 15 o más puntos de código: las más cortas ya las rechaza el largo mínimo.
// Propuesta del agente, pendiente: esta lista es una semilla escrita a mano con patrones obvios (teclado, números,
// «contraseña» y «password» con relleno). La lista real (por ejemplo, las más comunes de una filtración pública,
// filtradas a 15 o más) sale de una fuente que debe aprobar David; mientras tanto la defensa principal es Have I Been
// Pwned. Se compara en minúsculas y NFC.
export const CONTRASENAS_COMUNES: ReadonlySet<string> = new Set([
  '123456789012345',
  '1234567890123456',
  '12345678901234567890',
  '098765432109876',
  '111111111111111',
  '000000000000000',
  'qwertyuiopasdfg',
  'qwertyuiopasdfgh',
  'qwertyuiopasdfghjkl',
  'qwertyuiopasdfghjklñ',
  'qwertyuiop123456',
  'asdfghjklqwertyuiop',
  'abcdefghijklmnopq',
  'abcdefghijklmno',
  'password1234567',
  'password12345678',
  'password1234567890',
  'passwordpassword',
  'contraseña12345',
  'contraseña123456',
  'contraseña1234567890',
  'contrasena123456',
  'micontraseña123',
  'micontraseña1234',
  'iloveyou1234567',
  'teamo12345678901',
]);
