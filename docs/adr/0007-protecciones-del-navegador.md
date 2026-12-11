# ADR-0007 (ADR-T6): Aplicación web — política de contenido y protecciones del navegador

- **Estado:** aceptado (David, 2026-12-10)
- **Fecha:** 2026-12-10
- **Decide:** David
- **Cumple:** GEN-133 (no guardar en caché datos privados, no incrustarse en otros sitios, política de contenido),
  GEN-043 (las operaciones que cambian datos comprueban que vienen de la propia aplicación), GEN-044 (solo regresar a
  direcciones propias), GEN-130 (sin datos personales en direcciones web).
- **Depende de:** ADR-0001 (Next.js para las pantallas).

## Contexto
La política de contenido (CSP) le dice al navegador qué scripts puede ejecutar; es la defensa principal contra la
inyección de scripts. Guías consultadas el 2026-12-10:
- **MDN y OWASP:** política estricta con un valor de un solo uso (nonce) por respuesta, `object-src 'none'` y
  `base-uri 'none'`; OWASP añade `'strict-dynamic'`. `frame-ancestors 'none'` evita que otro sitio incruste la
  aplicación (va como cabecera, no en `<meta>`). `Cache-Control: no-store` evita guardar datos privados.
- **Next.js:** soporta el nonce generándolo en `proxy.ts`; obliga a que las páginas se generen en cada petición (sin
  generación estática ni caché de CDN), con más carga de servidor. Alternativa experimental con hashes (`sri`).

## Opciones consideradas
1. **CSP estricta con nonce y `'strict-dynamic'` en todas las páginas privadas.** Fundamento: la recomendación de MDN
   y OWASP; un ERP privado no necesita caché de CDN para sus páginas. Riesgo: cada página se genera en el servidor
   (más carga); los scripts de terceros deben revisarse uno por uno. Costo: algo más de cómputo.
2. **CSP con hashes (función experimental `sri` de Next.js).** Fundamento: permite páginas estáticas. Riesgo: es
   experimental y «puede cambiar o desaparecer» según la propia documentación. Costo: menor cómputo.
3. **CSP por lista de orígenes (`'self'`, sin nonce ni hash).** Fundamento: lo más simple. Riesgo: MDN y OWASP la
   consideran débil frente a inyecciones. Costo: ninguno.

## Recomendación
**Opción 1**, con este conjunto de cabeceras en toda respuesta de la aplicación y de la API:
- **Topología primero:** el navegador ve **un solo origen**. La API se publica detrás del mismo dominio que las
  pantallas (por ejemplo, `/api` por un intermediario inverso). Así la cookie `__Host-` de ADR-T4 la ven las dos
  partes y no hace falta CORS. Si se eligiera otra topología (API en otro dominio), habría que añadir `connect-src`
  explícito, CORS con credenciales y comprobación de `Origin`, y revisar la cookie; eso exige actualizar este ADR.
- `Content-Security-Policy: default-src 'self'; script-src 'nonce-…' 'strict-dynamic'; style-src 'self' 'nonce-…';
  img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none';
  frame-ancestors 'none'; form-action 'self'` (los orígenes extra — archivos, pagos — se añaden uno por uno con su
  justificación). La lista exacta se ajusta en la fase de «solo reportar».
- `Cache-Control: no-store` en toda respuesta con datos privados.
- `Strict-Transport-Security` con un año, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` (para no
  filtrar direcciones con identificadores).
- **GEN-043:** cookies `SameSite=Lax` (ADR-T4) **y** comprobación del encabezado `Origin` en toda operación que cambia
  datos, más un token antifalsificación.
- **GEN-044:** después de iniciar sesión solo se aceptan rutas relativas de la propia aplicación.
- Primero en modo «solo reportar» en staging para encontrar lo que se rompa; después, obligatoria.

## Decisión
David (2026-12-10) acepta la **opción 1** con las cabeceras y la topología de un solo origen descritas arriba.

**Nota de implementación (P1, 2026-12-10; no cambia la decisión):** las respuestas JSON de la API llevan una CSP
más cerrada que la de las páginas, `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
porque no sirven HTML ni scripts que el navegador deba ejecutar. Las páginas de `apps/web` llevan la CSP con nonce
de arriba. Las demás cabeceras (`no-store`, HSTS, `nosniff`, `no-referrer`) son iguales en las dos.

## Consecuencias
- Prueba automática que revise las cabeceras en cada tipo de respuesta.
- Agregar un servicio de terceros que cargue scripts (analítica, pagos, chat) obliga a revisar la política.

## Fuentes (consultadas 2026-12-10)
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- https://nextjs.org/docs/app/guides/content-security-policy
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
