# ADR-0004 (ADR-T3): Segundo factor y reconfirmación

- **Estado:** aceptado (David, 2026-12-10)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-038 (quién debe tener segundo factor), GEN-039 (acciones críticas piden reconfirmar), GEN-040,
  GEN-110 (cada renovación del acompañamiento reconfirma). Condición de David (2026-12-10): **sin códigos por SMS**.
- **Se apoya en:** ADR-T2 (biblioteca de identidad).

## Contexto
Ninguna fuente tiene segundo factor funcionando. NIST SP 800-63B revisión 4 (final, 2025) dice:
- El SMS es un método **restringido** (§3.1.3.3), y el correo **no** vale como segundo canal (§3.1.3.2).
- Los códigos de una sola vez (TOTP) **no** resisten el robo por páginas falsas (§3.1.5).
- En el nivel AAL2 el sistema **debe ofrecer** al menos una opción resistente a ese robo (§2.2.2); WebAuthn/FIDO2
  (llaves de acceso, passkeys) es el ejemplo.

## Opciones consideradas
1. **Llaves de acceso (passkeys) como método preferido + TOTP como alternativa + códigos de respaldo.**
   Fundamento: cumple NIST AAL2 (ofrece la opción resistente), es lo más cómodo en teléfonos y computadoras actuales,
   y TOTP cubre a quien no pueda usar llaves. Riesgo: dos métodos que mantener y probar. Costo: sin licencia.
2. **Solo TOTP + códigos de respaldo.** Fundamento: lo más simple. Riesgo: no ofrece opción resistente al robo por
   páginas falsas; no cumple la recomendación de AAL2. Costo: sin licencia.
3. **Solo llaves de acceso.** Fundamento: lo más seguro. Riesgo: deja fuera a quien no tenga un dispositivo compatible
   y complica la recuperación. Costo: sin licencia.

## Recomendación
**Opción 1.** Detalles:
- **Qué es la llave de acceso aquí:** cuenta como **segundo factor**, después de la contraseña. Usarla para entrar sin
  contraseña queda fuera de esta propuesta (se puede estudiar después en otro ADR).
- **Obligatorio** para quien cumpla GEN-038; **opcional** en el portal. Quien recibe un permiso que lo exige debe darlo
  de alta antes de poder usar ese permiso.
- **Reconfirmación (GEN-039):** pide el segundo factor si la persona lo tiene; si no, la contraseña. La reconfirmación
  vale para **una sola acción** (propuesta; la ventana exacta la confirma David). Esto **no es nativo** de la biblioteca
  de ADR-T2: se escribe y se prueba aparte.
- **Pérdida del segundo factor:** códigos de respaldo de un solo uso. Si también se pierden: para quien tiene el
  permiso protegido aplica el rescate de GEN-051. **Para los demás** (David, 2026-12-10): lo recupera con un titular
  del permiso protegido **de su laboratorio**, que reinicia su segundo factor con reconfirmación (GEN-039); queda en
  la bitácora y se le avisa a la persona. **Para el operador de la plataforma:** sin camino definido, pendiente, decide
  David. Nunca un atajo por correo.
- Ningún método usa SMS ni correo como segundo factor.

## Decisión
David (2026-12-10) acepta la **opción 1** y el camino de recuperación descrito arriba. Esa regla de negocio (quién
reinicia el segundo factor) debe llegar también a la SPEC (GEN-038 o una fila nueva) en su propio PR.

## Consecuencias
- Pruebas obligatorias: no se usa un permiso que exige segundo factor sin tenerlo; reconfirmación por acción;
  códigos de respaldo de un solo uso.
- Para cambiar de opinión: añadir o quitar un método no cambia el modelo.

## Fuentes (consultadas 2026-12-10)
- https://csrc.nist.gov/pubs/sp/800/63/b/4/final; https://pages.nist.gov/800-63-4/sp800-63b.html (§2.2.2, §3.1.3,
  §3.1.5, §3.2.5)
- https://www.better-auth.com/docs/plugins/2fa; https://www.better-auth.com/docs/plugins/passkey

## Nota posterior (2026-12-11): ADR-0008
- ADR-0008 (aceptado por David el 2026-12-11) construye el segundo factor sin Better Auth: TOTP con `otpauth`, llaves
  de acceso con `@simplewebauthn/server` y códigos de respaldo propios (ADR-0008, secciones 1, 2 y 10). Las fuentes de
  Better Auth de abajo dejan de aplicar.
- La reconfirmación ya decía «no nativa»: se escribe y se prueba aparte (ADR-0008, sección 7).
- Lo decidido aquí sigue: quién está obligado sale de GEN-038 (D-0008-5) y el camino de recuperación es el de arriba,
  con el detalle del reinicio en ADR-0008, 2.8.
