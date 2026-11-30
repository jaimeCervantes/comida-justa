# Documentacion — Comida Justa

- [Pendientes](./planning/001-2026-07-30-pendientes.md) — que queda abierto, defectos conocidos y estado de las ramas. **Empieza aqui al retomar.**
- [Arquitectura](./architecture/001-2026-06-19-architecture.md) — decisiones de arquitectura, capas, y estrategia de bases de datos duales.
- [Base de datos](./data/001-2026-06-19-database.md) — schema PostgreSQL, migraciones, seed, y coexistencia con Firestore.
- [Piezas de ECC](./architecture/002-2026-11-30-piezas-de-ecc.md) — qué se tomó del catálogo ECC, por qué no se instala entero y cómo se decide si cada pieza se queda.
- [Corridas de e2e](./testing/001-2026-11-30-corridas-e2e.md) — cómo correr Playwright sin diagnosticar fallos que no son del código.

## Organizacion

- `features/catalog/` — catalogo, taxonomia y tipos de publicacion.
- `features/commerce/` — vendedores, productores, tiendas y pedidos.
- `features/community/` — secciones comunitarias, eventos y servicios.
- `features/content/` — SEO, i18n, nosotros y cuenta/compartir.
- `features/platform/` — design system, e2e, media, filtros y formularios.
- `features/search/` — busqueda textual, semantica y entre idiomas.
- `features/wellbeing/` — pilares, rituales, retos y experiencias locales.
- `features/planning/` — notas de continuidad, deuda y siguientes pasos.
