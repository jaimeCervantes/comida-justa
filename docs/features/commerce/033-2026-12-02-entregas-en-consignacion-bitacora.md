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

## 2026-12-09 — Slice 2: el proveedor acepta o no

### Objetivo

Que la tienda a la que se le pidió surtido vea la solicitud y la conteste. Página nueva
`/cuenta/puntos-de-venta` (`/account/retailers`): arriba, las solicitudes por contestar con
«Aceptar» y «No aceptar»; abajo, las tiendas que ya surte. La tienda que pidió ve la respuesta en
`/cuenta/proveedores` («te surte» o «no aceptó»).

### Decisiones y por qué

- **Una sola regla para contestar, escrita para los dos lados** (`decideSupplyAnswer`): contesta el
  lado que no empezó la solicitud, y solo mientras está pendiente. El slice 3 la usa al revés (el
  proveedor ofrece y contesta la tienda) sin tocarla; ya la prueba una fila del `Scenario Outline`.
- **La lista de solicitudes sale de la misma regla**, como la de candidatas del slice 1: la pantalla
  no ofrece contestar algo que el servidor vaya a rechazar.
- **A una tienda ajena no se le dice que la solicitud existe.** Contestar una solicitud entre otras
  dos tiendas da «esa solicitud ya no existe», igual que un id que no existe.
- **La respuesta es un trozo del vocabulario de estados** (`SUPPLY_ANSWERS = ["accepted",
  "rejected"]` con `satisfies`), no una lista nueva. `pending` no es respuesta: así no se deshace lo
  contestado con un envío forzado.
- **El `UPDATE` es condicional:** `status = 'pending'` y el mismo `initiated_by` que se leyó. Si
  pierde, el caso de uso vuelve a leer la fila y dice qué pasó (ya se contestó, ya no existe, o
  ahora la mandó tu tienda), en vez de contarlo todo como «ya se contestó».
- **Un solo `useActionState` para toda la lista** y los avisos fuera de ella: al contestar, el
  renglón se va, y el «listo» tiene que seguir a la vista. Mientras viaja una respuesta, ningún botón
  responde.
- **Un formulario por botón, con `<input type="hidden" name="answer">`**, el patrón de `habitos`, en
  vez de depender del `name` del botón que envía.
- **Los botones llevan la tienda en su nombre accesible** («Aceptar surtir a Hazlo Sano»): con
  varias solicitudes, «Aceptar» solo no dice cuál.
- **Las no aceptadas no salen en los puntos de venta:** no queda nada que hacer con ellas desde ahí;
  la tienda puede volver a pedir.
- **Se trabajó en un clon aparte** (`../comida-justa-consignacion`), por la regla de una carpeta por
  sesión. La rama llegó del clon original sin pasar por GitHub (`git fetch ../comida-justa`).

### Archivos

- **Dominio:** `src/domain/supply/supplyAnswer.ts` (+ prueba), `vocabulary.ts` (`SUPPLY_ANSWERS`),
  `ports.ts` (`RetailerEntry`, `SupplyAnswerWrite`, tres métodos).
- **Casos de uso:** `answerSupplyUseCase.ts`, `viewRetailersUseCase.ts` (+ pruebas); el doble en
  memoria ganó los tres métodos y `deleteBeforeNextWrite`.
- **Infra:** `PostgresSupplyRelationshipRepository` (`findRelationshipById`, `answerRequest`,
  `listRetailersOf`).
- **App:** `src/app/[locale]/cuenta/puntos-de-venta/` (`page.tsx`, `actions.ts` + prueba,
  `ui/RequestInbox.tsx` + prueba, `ui/RetailerList.tsx` + prueba, `ui/answerMessageKeys.ts`);
  `AccountNav` («Mis puntos de venta», + prueba); `routing.ts`, `inviteRoutes.ts`, `es.json`/`en.json`.
- **E2E:** `consignacion.feature` (cuatro escenarios `@slice-2` y un `Scenario Outline`
  `@component`), `consignacion.spec.ts`, `RetailersPage.ts`, `supplyRepository.spec.ts` (nuevo);
  `SupplyWorld` ahora maneja las sesiones (varias cuentas por escenario) y da el id de una relación;
  `SuppliersPage.rowOf`; `warmRoutes.ts`.

### Comandos

```bash
git clone --branch dev https://github.com/jaimeCervantes/comida-justa.git comida-justa-consignacion
git fetch ../comida-justa feat/entregas-de-proveedores:feat/entregas-de-proveedores
pnpm install --frozen-lockfile
pnpm exec vitest run src/domain/supply src/use_cases/supply "src/app/[locale]/cuenta"
rm -rf .next && pnpm exec playwright test src/e2e/consignacion; rm -rf .next
pnpm run test:run && pnpm run typecheck && pnpm run lint
```

### Validación

- `pnpm run test:run`: **365 archivos, 3 815 pruebas**, todas verdes (39 nuevas en 6 archivos).
- `pnpm run typecheck` y `pnpm run lint`: limpios.
- `pnpm exec playwright test src/e2e/consignacion`: **11/11** (3,4 min; calentamiento de 39 rutas en
  106 s): los 4 escenarios del slice 1, los 4 del slice 2 y las 3 pruebas del repositorio contra
  Postgres. Al terminar: 0 tiendas `e2e-`, 0 cuentas `pw.%@example.com`, 0 relaciones.
- Antes de las revisiones ya había pasado 7/7.

### Revisiones (slice large)

**Fallos silenciosos:** nada crítico ni importante. Un menor, arreglado: si el `UPDATE` perdía, todo
se contaba como «ya se contestó», aunque la fila se hubiera borrado con su tienda o la hubiera
reabierto el otro lado. Ahora se vuelve a leer y se dice qué pasó (dos pruebas nuevas). Una nota
heredada, fuera del diff, va a la deuda: `findStoreOwnedBy` supone una tienda por cuenta.

**Cobertura de comportamiento:** nada crítico. Arreglado:

- El e2e comprobaba la lista solo después de recargar, así que quitar la revalidación no rompía
  nada. Ahora comprueba que el renglón se muda de lista **antes** de recargar.
- Las condiciones del `UPDATE` no tenían prueba contra Postgres → `supplyRepository.spec.ts`: la
  segunda respuesta no pisa la primera, no se contesta si cambió el lado, y un id sin forma de uuid
  no llega a la base. Con esto también queda probada en memoria la guarda de `initiated_by`.
- La acción no tenía prueba → `actions.test.ts`: sin sesión no contesta, contesta a nombre de la
  sesión aunque el formulario traiga otra cuenta, y revalida también al rechazar.
- De los deseables: la pantalla sin tienda (escenario e2e nuevo), la lista vacía de tiendas que surte
  y los botones deshabilitados mientras viaja la respuesta.

Se dejó: que se escriba `decided_at` no lo comprueba ninguna prueba; lo exige el `CHECK` de la base
(un `accepted` sin fecha no se guarda) y ningún escenario lo lee todavía.

### Desvíos del roadmap

- **~484 líneas de producción sin comentarios**, más que las ~150 de un slice. Es una página entera
  con su acción, dos listas, tres consultas y la regla; el slice 3 reutiliza casi todo (el plan lo
  estima en ~100).
- **Un escenario más que el plan:** «Sin tienda no hay qué surtir», gemelo del del slice 1.

### Deuda que se deja

- **`findStoreOwnedBy` supone una tienda por cuenta** (`.limit(1)` sin `ORDER BY`; `sellers.user_id`
  no es único). Con dos tiendas, la página y la acción podrían resolver tiendas distintas. Es un
  supuesto de todo el repo (`PostgresSellerRepository.findByUserId` hace lo mismo): o se escribe y se
  refuerza con un `UNIQUE` en el backend, o hace falta su propia rebanada. **Supuesto por confirmar
  con el usuario.**
- **Las carreras de pedir surtido (slice 1) siguen probadas solo en memoria**; las de contestar ya
  tienen prueba contra Postgres. `supplyRepository.spec.ts` es el lugar para añadirlas.
- Lo del slice 1 sigue igual: `listStores` sin paginar, `UUID_SHAPE` copiado, la carrera con una
  tienda borrada al pedir, y `main` de `hazlo-sano-bot` sin la revisión `0066`.

### Señal de valor

Que el dueño de KAFIM conteste la solicitud de `Hazlo Sano` el mismo día en que la recibe, sin
preguntar dónde. Todavía no se tiene: KAFIM no tiene tienda.

### Recap

Una tienda pide surtido en `/cuenta/proveedores`, la otra lo acepta o no en
`/cuenta/puntos-de-venta`, y la primera ve la respuesta. Contesta siempre el lado que no empezó la
solicitud; la regla ya sirve al revés para el slice 3. La base asegura que una solicitud no se
contesta dos veces ni la contesta quien la mandó, y eso tiene prueba contra Postgres.

### Próximos pasos (opciones)

1. **Slice 3:** «Ofrecer surtido» desde los puntos de venta; la tienda acepta en sus proveedores.
   Reutiliza la solicitud y la respuesta.
2. **Slice 4:** el inventario dice qué tienda surte cada producto (`posts.supplier_id`): lo primero
   que KAFIM y `Hazlo Sano` usarían con sus 7 productos.
3. **Pendiente del usuario:** commitear e integrar `0066` en `hazlo-sano-bot`; que KAFIM abra su
   tienda; confirmar el supuesto de una tienda por cuenta.

## 2026-12-09 — Decisiones del usuario después del slice 2

### Objetivo

Cerrar los pendientes del usuario que dejó la entrada anterior. No cambia código de la web.

### Decisiones y por qué

- **Una tienda por cuenta se queda como está, por ahora.** El usuario eligió lo más sencillo y analizar
  más adelante si conviene que una cuenta tenga más de una tienda. No se agrega `UNIQUE` en
  `sellers.user_id` ni se toca `findStoreOwnedBy`. La deuda de la entrada anterior sigue con su
  nombre, pero ahora es una decisión tomada, no un supuesto sin confirmar.
- **La migración `0066` ya está en `main` de `hazlo-sano-bot`:** commit `2d5d1d1`, *feat(db): add
  supply relationships between stores and post supplier*, empujado por fast-forward
  (`ed008d5..2d5d1d1`). Antes se validó sin tocar la base: `ruff check`, `ruff format --check`,
  `alembic heads` → `0066_2026_12_08 (head)` y `alembic upgrade 0065_2026_10_21:0066_2026_12_08
  --sql`. Después, `alembic current` contra la base compartida → `0066_2026_12_08 (head)`: `main` y
  la base coinciden. Esto resuelve la deuda «`main` de `hazlo-sano-bot` no conoce la revisión».
- **La tienda de KAFIM la abre el usuario.**

### Recap

Los slices 1 y 2 están hechos en `feat/entregas-de-proveedores`, sin push. El esquema que usan ya
está integrado en el backend. Falta que KAFIM tenga tienda para usarlo con datos reales.

### Próximos pasos (opciones)

1. **Slice 3, «Ofrecer surtido»:** el proveedor ofrece y la tienda acepta. Reutiliza la regla de
   contestar y la página de puntos de venta.
2. **Slice 4:** el inventario dice qué tienda surte cada producto.
3. **Pendiente del usuario:** abrir la tienda de KAFIM. Integrar a `dev` cuando lo pida.
