# Bitácora — Entregas en consignación entre tiendas

Roadmap: `033-2026-12-02-entregas-en-consignacion.md`. Escenarios:
`src/e2e/consignacion/consignacion.feature`. Esta bitácora solo crece hacia abajo.

## 2026-12-08 — Slice 1: le pido a otra tienda que me surta

### Objetivo

Que la dueña de una tienda le pida a otra que la surta desde `/cuenta/proveedores`, y vea a quién se
lo pidió y en qué quedó. Es la primera mitad de la relación que da permiso para todo lo demás; la
otra tienda todavía no ve la solicitud (slice 2).

### Decisiones y por qué

- **La migración `0066` se aplicó desde aquí, a pedido del usuario.** Se reescribió con la tabla y
  la columna juntas (`0066_2026_12_08`, en `hazlo-sano-bot-proveedor`, rama
  `feat/proveedor-de-productos`, sin commit) y se aplicó con `alembic upgrade` contra la base
  compartida, que estaba en `0065`. Para bajarla: `uv run alembic downgrade 0065_2026_10_21` desde ese
  worktree.
- **Una sola regla, dos usos.** `decideSupplyRequest` decide la solicitud y también filtra la lista
  de «Pedir surtido»: la pantalla no puede ofrecer una tienda que el servidor vaya a rechazar. No
  depende del lado que la manda, así que el slice 3 la usa al revés sin tocarla.
- **Los rechazos son un motivo, no una excepción.** Seis motivos cerrados (`no-store`,
  `store-not-found`, `own-store`, `no-owner`, `already-pending`, `already-supplying`), cada uno con
  su frase en los catálogos por un mapa que `typecheck` verifica. Un fallo de la base sube al
  `error.tsx`.
- **La carrera la gana la base.** Crear es `ON CONFLICT DO NOTHING` sobre el `UNIQUE` del par, y
  reabrir es un `UPDATE … WHERE status = 'rejected'`. Si otra solicitud se adelantó entre la lectura
  y la escritura, la respuesta es «ya hay una solicitud entre las dos», sin 500 y sin duplicar.
- **Los puertos viven en `src/domain/supply/ports.ts`**, como pide `AGENTS.md` (precedente:
  `cart`, `order`, `routing`), y no en `use_cases/<x>/ports/` como los módulos más viejos.
- **La tienda que pide sale de la sesión**; del formulario solo llega a quién se le pide.
- **`/cuenta` estrena `error.tsx`.** La revisión de fallos silenciosos encontró que el repo no tenía
  ninguno, aunque varias acciones dicen que un fallo de infraestructura «sube al `error.tsx`»: se
  veía la pantalla genérica de Next, en inglés y sin salida. Ahora cualquier página de la cuenta
  (inventario, agenda, proveedores) dice que algo falló y deja reintentar. Los rechazos esperados no
  llegan ahí: vuelven al formulario con su frase.
- **La acción revalida también al rechazar.** Un rechazo solo pasa cuando la lista ya era vieja; sin
  revalidar, el aviso decía «esa tienda ya no existe» y el selector la seguía ofreciendo.
- **El e2e no toca a `Hazlo Sano` ni a nadie real.** Siembra sus tiendas `E2E …` colgadas de cuentas
  `pw.consignacion.…@example.com` (nuevo `src/e2e/testUtils/seedTestAccount.ts`); las relaciones
  caen en cascada con las tiendas y el barrido global ya conoce los dos patrones.

### Archivos

- **Dominio:** `src/domain/supply/` — `vocabulary.ts` (estados y lados), `supplyRequest.ts` (la
  regla), `ports.ts`.
- **Casos de uso:** `src/use_cases/supply/` — `RequestSupplyUseCase`, `ViewSuppliersUseCase`, y en
  `__fixtures__/` la tabla en memoria con las reglas de la base y las tiendas de los escenarios.
- **Infra:** espejo `db/schema/supplyRelationships.ts`; `dataAccess/supply/` (repositorio y fábrica).
- **App:** `cuenta/proveedores/` (página, acción `requestSupply`, `RequestSupplyForm` con su prueba,
  `SupplierList`, `supplyMessageKeys`); `cuenta/error.tsx` con su prueba y tres claves en `account`; entrada «Mis proveedores» en `AccountNav`; ruta localizada
  en `routing.ts` (`/account/suppliers`); sin invitación de pilares en `inviteRoutes.ts`; catálogo
  `supply` y `nav.suppliers` en `es`/`en`.
- **e2e:** `src/e2e/consignacion/` (`consignacion.spec.ts`, `SuppliersPage.ts`, `supplyWorld.ts`);
  `testUtils/seedTestAccount.ts`; `/cuenta/proveedores` en `warmRoutes.ts`.
- **Backend:** `hazlo-sano-bot-proveedor/alembic/versions/0066_2026-12-08_add_supply_relationships.py`.

### Comandos

```sh
uv run --env-file ../hazlo-sano-bot/.env alembic current                  # 0065_2026_10_21
uv run --env-file ../hazlo-sano-bot/.env alembic upgrade 0066_2026_12_08
pnpm run typecheck && pnpm run lint && pnpm run test:run
rm -rf .next && pnpm exec playwright test src/e2e/consignacion --reporter=line
```

### Validación

- `pnpm run test:run`, después de las revisiones: **359 archivos, 3 776 pruebas**, todas verdes
  (antes de las revisiones eran 357 y 3 771; las nuevas son las de `supply`, `AccountNav` y
  `cuenta/error.tsx`).
- `pnpm run typecheck` y `pnpm run lint`: limpios.
- `pnpm exec playwright test src/e2e/consignacion`, después de las revisiones: **4/4** (8,4 min, casi
  todo el calentamiento de 38 rutas en frío). Al terminar: 0 tiendas `e2e-`, 0 cuentas
  `pw.%@example.com` y 0 filas en `supply_relationships`.
- Antes de las revisiones ya había pasado 3/3. Una segunda corrida la detuvo Claude Code porque el
  equipo se quedó sin memoria mientras calentaba rutas; no sembró nada y su `next dev` huérfano se
  cerró. La corrida de arriba es la repetición, con 4 GB libres.
- Migración: `ruff` limpio, SQL de subida y bajada revisado en modo offline, aplicada (`alembic
  current` → `0066_2026_12_08 (head)`).

### Revisiones (slice large)

Las dos corrieron en subagentes con contexto limpio sobre el diff. Ninguna encontró nada crítico.

- **`review-silent-failures`:** (importante) no había ningún `error.tsx` → se agregó el de
  `/cuenta`; (menor) un rechazo dejaba la lista vieja → se revalida en los dos caminos; (menor) si
  la tienda se borra entre la lectura y el `INSERT`, la FK truena en vez de volver como «ya no
  existe» → se aceptó y se documentó en `createRequest`, y ahora cae en `error.tsx`.
- **`review-behavior-coverage`:** (importante) el doble en memoria borraba la decisión al reabrir,
  así que nada probaba que Postgres lo hiciera → el escenario de volver a pedir compara la fila
  entera contra la del primero; (importante) nada probaba que el formulario enseñara el motivo →
  `RequestSupplyForm.test.tsx`; (importante) el criterio 5 no tenía escenario de página → nuevo
  `@slice-1` «Sin tienda no hay a quién surtirle», en el `.feature` y en el spec; (menor) la lista no
  probaba una solicitud pendiente que empezó el proveedor → una prueba más en
  `viewSuppliersUseCase`. Se dejaron: el criterio 7 («nada público cambia»), que hoy no puede romperse
  porque solo `/cuenta/proveedores` lee la tabla y lo cubrirá el escenario de la ficha del slice 4; y
  las carreras contra Postgres real, probadas solo con el doble.

### Desvíos del roadmap

- **El diff de producción no fueron ~160 líneas sino ~615 sin contar comentarios** (813 con ellos,
  más 65 en archivos que ya existían, 52 de ellas de catálogos). Las piezas son pocas pero cada capa
  es nueva: dominio, dos casos de uso, repositorio, espejo, página, acción y dos componentes. Los
  slices 2 y 3 reutilizan casi todo y deberían quedar en su estimación; si el 4 no cabe, se parte.

### Deuda que se deja

- **`listStores` trae todas las tiendas, sin paginar ni buscar** (`PostgresSupplyRelationshipRepository`).
  Hoy son dos; el selector necesita búsqueda cuando pasen de unas decenas. Ya estaba nombrada en el
  roadmap.
- **El `UUID_SHAPE` va copiado una sexta vez** (ya estaba en tres repositorios de difusión, el
  carrito y una acción). Merece un solo módulo; no se hizo aquí para no tocar archivos ajenos al
  slice.
- **Una tienda borrada a media solicitud da la página de error y no «esa tienda ya no existe»**
  (`PostgresSupplyRelationshipRepository.createRequest`): traducir el `23503` pedía ampliar el
  puerto para una ventana de milisegundos.
- **`main` de `hazlo-sano-bot` no conoce la revisión `0066_2026_12_08`** hasta que se integre la rama
  `feat/proveedor-de-productos`: mientras tanto, un `alembic current` desde `main` falla.

### Señal de valor

Que la dueña de `Hazlo Sano` le pida surtido a la tienda de KAFIM cuando él la abra, sin que nadie le
explique cómo. Todavía no se tiene: KAFIM no tiene tienda y la solicitud no le llega hasta el slice 2.

### Recap

La base ya tiene `supply_relationships` y `posts.supplier_id`. Una tienda puede pedir surtido a otra
desde `/cuenta/proveedores` y ver el estado de cada solicitud; la regla que decide a quién se le
puede pedir es una sola y la usan la lista y el servidor. La otra tienda aún no ve nada. Las páginas
de `/cuenta` tienen por fin a dónde caer cuando la base falla.

### Próximos pasos (opciones)

1. **Slice 2:** `/cuenta/puntos-de-venta`, donde el proveedor acepta o no. Es lo que hace que el
   slice 1 sirva de algo.
2. **Pendiente del usuario:** commitear e integrar la migración en `hazlo-sano-bot`
   (`feat/proveedor-de-productos`) para que `main` conozca la revisión aplicada.
3. **Pendiente del usuario:** decidir si la nota de estudio de `ConfirmOrderButton.tsx` se queda
   fuera de esta rama.
