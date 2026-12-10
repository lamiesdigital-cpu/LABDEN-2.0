---
name: diseno-api
description: Patrones para diseñar o revisar rutas de una API REST - nombres de recursos, métodos, códigos de estado, errores, paginación, filtros, autorización y límites. Usar al crear o cambiar una ruta de la API. Adaptada de ECC (api-design).
---

# Diseño de la API

Adaptada de la skill `api-design` de ECC. Se quitó el formato único de respuesta: **cada proyecto conserva el suyo**; si
el proyecto no tiene, se define en un ADR antes de la primera ruta. Lo que diga `AGENTS.md` §4 manda sobre esta guía.

## Recursos y nombres
- Recursos en plural, minúsculas y con guiones: `/api/ordenes`, `/api/ordenes/:id/archivos`.
- Sustantivos, no verbos. Una acción que no es CRUD va como subrecurso o verbo explícito y escaso:
  `POST /api/ordenes/:id/cancelar`.
- Nombres consistentes con las rutas que ya existen en el proyecto (misma forma de escribir los campos).

## Métodos y códigos de estado
| Método | Para qué | Éxito |
|---|---|---|
| GET | Leer. **Nunca escribe nada** | 200 |
| POST | Crear o ejecutar una acción | 201 con `Location` al crear; 200 o 202 en acciones |
| PATCH | Cambiar parte de un recurso | 200 |
| PUT | Reemplazar completo | 200 |
| DELETE | Borrar | 204 |

Errores: 400 o 422 por validación (con el campo afectado, nunca con el valor si es dato personal); 401 sin sesión; 403
sin permiso; **404 para un recurso de otro cliente, igual que uno inexistente**; 409 por conflicto de estado; 429 por
límite; 500 solo para lo realmente inesperado. Nunca 200 para todo ni 500 para un rechazo previsible: cada rechazo
previsible se traduce a su código.

## Errores
- Un código estable y un mensaje claro, sin pilas, SQL, rutas internas ni datos personales.
- Errores de validación con referencia al campo, no con su valor.

## Listas
- Toda lista se pagina. Desplazamiento (`?pagina=2&limite=50`) para tablas chicas; cursor para listas grandes o que
  cambian mucho.
- Los totales salen de un conteo del servidor, no del largo de la página.
- Filtros por parámetro (`?estado=activa`), orden (`?orden=-creado`) y búsqueda (`?q=`) validados con esquema.

## Autorización y límites
- Cada ruta exige sesión, salvo que se marque explícitamente como pública.
- El permiso se decide en el servidor y el cliente sale del token, nunca del body ni de la URL.
- Límites de frecuencia por IP o usuario en rutas sensibles (inicio de sesión, invitaciones, subidas).

## Antes de publicar una ruta
- [ ] Nombre y método correctos; GET no escribe.
- [ ] Entrada validada con esquema (Zod en TypeScript).
- [ ] Códigos de estado correctos para cada caso, incluidos 403 y 404 de otro cliente.
- [ ] Lista paginada.
- [ ] Autorización en el servidor y prueba de 403 y de 404 de otro cliente.
- [ ] La respuesta no filtra detalles internos ni datos de más.
- [ ] Documentada (la SPEC o la documentación de la API del proyecto).
