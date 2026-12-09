# Entregas en consignación entre tiendas

> Roadmap de rebanadas. Los escenarios viven en `src/e2e/consignacion/consignacion.feature`; la
> bitácora de cada rebanada, en `033-2026-12-02-entregas-en-consignacion-bitacora.md`.

## Contexto

- **Problem:** KAFIM, un proveedor local, le deja cacao y chocolate a `Hazlo Sano` en consignación
  y le manda por WhatsApp lo que trajo. La dueña captura a mano productos y existencias, y KAFIM no
  tiene forma de saber cuánto se ha vendido ni cuánto se le debe sin preguntarle. Su precio y el de
  la tienda son distintos —la tienda le gana algo— y hoy ese precio no vive en ningún lado.
- **Savings:** la recaptura de cada entrega, los «¿cuánto llevas vendido?» por WhatsApp y los
  errores al cuadrar cuentas. Para el proveedor, saber qué reponer sin preguntar.
- **Why:** que quien produce tenga un punto de venta transparente: comercio justo para el productor
  local. Y una red regional donde cualquier tienda pueda surtir a otra.

**As** dueña de una tienda que vende lo que otras tiendas le surten
**I want** que el proveedor registre lo que me trae y vea cómo va su mercancía en mi tienda
**So that** ninguno de los dos tenga que capturar ni preguntar lo que el otro ya sabe

## Lo que decidió el usuario

**2026-12-01**

- **Proveedor y punto de venta son tiendas.** El rol no es de la tienda sino de la relación entre
  dos: la misma tienda surte a una y vende lo que le surte otra. `sellers` no cambia.
- **Consignación primero.** Al proveedor se le paga lo que sale y se le devuelve lo que no se vende.
  Con los proveedores a los que se les paga por adelantado (compra) no importa si se vende: solo
  verían sus entregas, nunca las existencias de la tienda. Eso va después.
- **La merma la absorbe el punto de venta.** Por eso no se registra aparte: para el proveedor,
  `salió = entregado − devuelto − queda`, y todo lo que salió se le paga.
- **El proveedor captura la entrega y la tienda la confirma.**
- **Las ventas por teléfono siguen siendo el ajuste manual de existencias.** Ese mismo ajuste es lo
  que mueve la cuenta del proveedor; no hay que registrar cada venta.
- **El proveedor actual todavía no tiene tienda.** Abrirla desde `/cuenta` ya existe.

**2026-12-03**

- **El proveedor tiene su tienda y sus productos**, y los agrega como cualquier tienda. Además puede
  crearlos desde las publicaciones de su punto de venta, para no recapturar lo que ya está publicado.
- **El punto de venta también puede usar los productos del proveedor** para sus publicaciones.
- **La relación se pide y se acepta** (opción «b»): la tienda le pide al proveedor que la surta, y él
  acepta o no. Él decide quién revende lo suyo. La opción descartada era que bastara con que la
  tienda lo nombrara proveedor de un producto, sin que él se enterara.
- **También puede empezar el proveedor.** Si ya lo hablaron en persona, él elige la tienda y le
  ofrece surtir y la tienda acepta (confirmado el 2026-12-08).
- **Los pedidos de mercancía de cada vez** («mándame 20 barritas») no entran por ahora: la entrega la
  inicia el proveedor. Quedan en «Después».

**2026-12-08**

- **Plan aprobado.** Con él, la recomendación que faltaba: cuando el proveedor ofrece surtir, la
  tienda acepta con un clic, para que nadie aparezca como proveedor de una tienda que no lo eligió.
  Cada tienda decide con quién trabaja.

## El modelo

### `supply_relationships`: la relación entre dos tiendas

| Columna                       | Significa                                                         |
| ----------------------------- | ----------------------------------------------------------------- |
| `supplier_id → sellers.id`    | La tienda que surte.                                              |
| `retailer_id → sellers.id`    | El punto de venta: la tienda que pide que la surtan.              |
| `status`                      | `pending`, `accepted` o `rejected`.                               |
| `initiated_by`                | `retailer` o `supplier`: qué lado la empezó. Contesta el otro.    |
| `requested_by`, `requested_at` | Quién la empezó y cuándo: la cuenta dueña de ese lado.           |
| `decided_by`, `decided_at`    | Quién contestó y cuándo: la cuenta dueña del otro lado. Nulos mientras espera. |

- **La empieza cualquiera de las dos y la contesta la otra.** La tienda pide surtido; el proveedor
  ofrece surtir.
- **Una por par de tiendas, y ninguna tienda consigo misma:** lo afirma la base (`UNIQUE`, `CHECK`).
  Si se borra una de las dos tiendas, la relación se va con ella (`ON DELETE CASCADE`).
- **Solo se le pide u ofrece a una tienda con dueño.** Una sin cuenta, como `Panadería de prueba`, no tendría
  quién contestar.
- **Si se borra la cuenta que la pidió o la contestó, la relación se queda** y solo pierde el dato de
  quién (`ON DELETE SET NULL`): una tienda puede cambiar de dueño sin perder a sus proveedores.
- **Supuesto: una solicitud rechazada se puede volver a mandar**, desde cualquiera de los dos lados.
  No se crea otra fila: la misma vuelve a `pending`, con quién la mandó ahora y cuándo, y sin
  decisión.
- **Pendiente es no decidida:** la base exige que una relación `pending` no tenga `decided_at` y que
  una `accepted` o `rejected` sí.
- **Aceptada, es el permiso para todo lo demás:** marcar qué productos surte, ver sus existencias,
  publicar desde la publicación del otro y registrar entregas.
- **El estado y el lado son texto** validado contra listas cerradas en un solo archivo del dominio,
  como `moderation_status`, y la base los verifica con un `CHECK`.
- Hoy todas las relaciones son de consignación. El día que haya compra, el tipo va en esta fila.

### `posts.supplier_id uuid NULL → sellers.id`

| Valor  | Significa                                                  |
| ------ | ---------------------------------------------------------- |
| `NULL` | Nadie se lo surte. Así quedan todas las publicaciones hoy. |
| uuid   | La tienda que le surte este producto a `posts.seller_id`.  |

La base afirma dos cosas por su cuenta: una publicación sin tienda no tiene proveedor, y ninguna
tienda es su propio proveedor. Si la tienda proveedora se borra, el producto se queda y pierde el
dato (`ON DELETE SET NULL`). Que la relación entre las dos tiendas esté aceptada lo verifica el
dominio: la base no puede, porque depende del estado.

### La migración `0066`, en `hazlo-sano-bot`

Crea `supply_relationships` y agrega `posts.supplier_id` en un solo paso, para que se aplique una
vez. La columna queda sin usar hasta el slice 4. Reescrita el 2026-12-08 con la tabla:
`alembic/versions/0066_2026-12-08_add_supply_relationships.py` (revisión `0066_2026_12_08`), en el
worktree `hazlo-sano-bot-proveedor`, rama `feat/proveedor-de-productos`, sin commit. Pasa
`ruff` y su SQL sale completo en modo offline, de subida y de bajada.

Además del `PRIMARY KEY`, la tabla trae el `UNIQUE (supplier_id, retailer_id)`, los `CHECK` de tienda
distinta, de estado y lado conocidos y de «pendiente sin fecha de decisión», y un índice por
`retailer_id` para «mis proveedores» (el `UNIQUE` ya sirve a «las tiendas que surto»).

### Por qué la relación no nace con la primera entrega

Primero se pensó que nacería al confirmar la primera entrega. Luego, que bastaba con que la tienda
nombrara al proveedor en cada producto. Quedó en dos piezas: la relación, que se pide y se acepta,
y dentro de ella, qué productos surte. Lo de cada producto sigue haciendo falta:

- **`Hazlo Sano` tiene 432 productos.** Hacer que el proveedor busque los suyos entre todos en cada
  entrega es caro; si la tienda dice una vez cuáles son suyos, su formulario de entrega trae solo
  esos (los 7 de KAFIM, no 432 renglones).
- **«Un producto, un proveedor» necesita un lugar donde vivir**, y ese lugar es el producto.
- **El proveedor puede ver cuánto queda desde el primer día**, antes de cualquier entrega.

### Por qué una entrega no es un pedido

`customer_orders` parece servir —renglones con precio, un estado que se confirma— pero todo va al
revés: el pedido lo inicia quien compra y la entrega quien vende; los renglones de un pedido son
productos del vendedor y los de una entrega son productos de la tienda que recibe; confirmar un
pedido **resta** existencias y confirmar una entrega **suma**. Doblar uno para que sea el otro
rompería las reglas de los dos.

### El producto del proveedor y el de la tienda quedan ligados

KAFIM tendrá su tienda con sus productos, otras tiendas pueden vender los mismos, y al surtir KAFIM
elige de **su** inventario y a qué cliente. Eso pide ligar producto con producto, no solo producto
con tienda:

```
KAFIM · «Barrita de cacao amargo 20g»        su precio público · su almacén: 40
  ├─ surte → Hazlo Sano · la misma barrita    $20 · quedan 16
  └─ surte → otra tienda · la misma barrita   su precio · sus piezas
```

- **`posts.supplier_id` (slice 4) es la declaración de la tienda:** «esto me lo surte KAFIM».
- **`posts.supplier_post_id` (slice 6, migración propia) dice cuál producto de KAFIM es.** Tiene que
  pertenecer a la tienda de `supplier_id`.
- **Crear una publicación a partir de otra es una sola pieza que sirve en los dos sentidos.** KAFIM
  publica en su tienda desde las publicaciones de Hazlo Sano (slice 6), y Hazlo Sano agrega a su
  catálogo desde el de KAFIM (slice 7). Se copian título, fotos, descripción, marca y categoría;
  cada tienda pone su precio y sus existencias.
- **Solo se copia dentro de una relación aceptada.** KAFIM publica desde una publicación de Hazlo
  Sano solo si Hazlo Sano se la declaró. Hazlo Sano agrega desde el catálogo de KAFIM solo si los
  dos ya tienen la relación aceptada. Nadie copia el catálogo de otro.
- **Entregar es mover piezas** del almacén del proveedor al de la tienda: al confirmar, se restan del
  producto de KAFIM (si lleva inventario) y se suman al de la tienda.

### Lo que NO se hace (todavía)

- **No se le enseña al público quién surte el producto** (supuesto: evita que el cliente se salte a
  la tienda). «Hecho por …» puede llegar después, si la tienda lo quiere.
- **No hay pedidos de mercancía:** la entrega la inicia el proveedor.
- **Una relación no se termina.** Qué pasa con los productos ligados cuando una de las dos tiendas
  la deja es su propia rebanada.
- **No hay búsqueda de tiendas en el selector.** Hay 2 tiendas en la base; una lista basta. Deuda
  con nombre para cuando pasen de unas decenas.
- **No hay asignación en bloque.** Seis panes son seis renglones; si resulta lento, es su propia
  rebanada.

## Estado al escribir (2026-12-03)

| | |
|---|---|
| Tiendas en la base | **2**: `Hazlo Sano` (con dueña) y `Panadería de prueba` (sin dueño) |
| Productos de `Hazlo Sano` de reventa | **405**, de los cuales 72 llevan inventario |
| Productos de KAFIM (el proveedor en consignación) | **7**, todos de `Hazlo Sano` con `brand = 'KAFIM'`, `origin = 'reventa_cercana'` y con inventario; publicados el 27 y el 29 de noviembre |
| Ejemplo de los escenarios | «Barrita de cacao amargo 20g, KAFIM», $20, 16 piezas |
| Tienda de KAFIM | **no existe** todavía |
| Base de datos | en `0065_2026_10_21`; `posts.supplier_id` no existe |
| Migración `0066` | reescrita con la tabla y **aplicada** a la base compartida el 2026-12-08 (`0066_2026_12_08`); el archivo sigue sin commit en `hazlo-sano-bot`, rama `feat/proveedor-de-productos` |

**Supuesto:** la tienda del proveedor se llamará «KAFIM» cuando la abra. Su precio a la tienda no
hace falta hasta el slice 8; se pone el real al detallarlo.

**La marca no es el proveedor.** Con KAFIM coinciden, pero un distribuidor surte marcas ajenas, así
que `supplier_id` no se deduce de `brand`. Lo que sí ayuda: buscar «KAFIM» en el panel deja
exactamente sus 7 renglones para asignarlos.

## Rebanadas

El camino de KAFIM: abre su tienda → Hazlo Sano le pide surtido (1) y él acepta (2), o él le
ofrece surtir y ella acepta (3) → Hazlo Sano marca sus 7 productos (4) → KAFIM ve cuánto queda de
cada uno (5) y los publica en su tienda (6) → registra sus entregas (8) y Hazlo Sano las confirma (9).

### Slice 1 — Le pido a otra tienda que me surta

**Alcance.** Página nueva `/cuenta/proveedores`, con entrada en `AccountNav` solo si la cuenta
tiene tienda. Arriba, «Pedir surtido»: una lista de tiendas y un botón. Abajo, tus proveedores con
su estado: «esperando respuesta», «te surte» o «no aceptó». Pedir crea la relación en `pending`,
empezada por el lado `retailer`.
El proveedor todavía no ve la solicitud: eso llega con el slice 2.

**Criterios de aceptación.**

1. La migración `0066` está aplicada y el espejo Drizzle refleja `supply_relationships`.
2. Pedir crea una relación pendiente, y la página la muestra «esperando respuesta» al volver a
   abrirla.
3. La lista no ofrece la propia tienda, ni una sin dueño, ni una con la que ya hay una relación
   pendiente (empezada por cualquiera de las dos) o aceptada. El servidor rechaza cada una si se fuerza, sin escribir nada.
4. Una solicitud rechazada se puede volver a mandar, y vuelve a pendiente (supuesto).
5. Pide quien es dueño de la tienda. Una cuenta sin tienda no ve la página, y el servidor la
   rechaza.
6. Una tienda que no existe se rechaza con un mensaje, sin escribir nada.
7. Nada público cambia: ninguna de las dos tiendas muestra la relación.

**Qué se toca.** Espejo `supplyRelationships.ts`; `src/domain/supply/` (los estados en un archivo,
la regla de la solicitud, errores, puertos); `RequestSupplyUseCase`; repositorio en
`src/infra/dataAccess/supply/`; página, acción y formulario en `cuenta/proveedores`; `AccountNav`;
catálogos `es`/`en`.

**Tamaño.** Large: espejo del esquema, permisos y una migración en otro repositorio. Lleva las dos
revisiones (`review-silent-failures`, `review-behavior-coverage`) antes del reporte. Diff de
producción estimado: **~160 líneas**.

**Hecho el 2026-12-08** (ver la bitácora). **Pendiente del usuario:** commitear e integrar `0066` en
`hazlo-sano-bot`; ya está aplicada, pero `main` aún no conoce la revisión.

### Slice 2 — El proveedor acepta o no

**Alcance.** Página nueva `/cuenta/puntos-de-venta`: las solicitudes que le llegaron, con «Aceptar»
y «No aceptar», y las tiendas a las que ya surte. Al contestar, la tienda que pidió ve el estado
nuevo en `/cuenta/proveedores`.

**Criterio clave.** Contesta el lado que no la empezó: aquí, el dueño de la tienda a la que se le
pidió, y solo una solicitud pendiente. La tienda que pidió no puede aceptarse sola. La regla de
contestar se escribe para los dos lados desde ahora, porque el slice 3 la usa al revés.

**Hecho el 2026-12-09** (ver la bitácora). En inglés la ruta es `/account/retailers`.

### Slice 3 — El proveedor ofrece surtir a una tienda con la que ya habló

**Alcance.** En `/cuenta/puntos-de-venta`, «Ofrecer surtido»: el proveedor elige una tienda y le
ofrece surtir (relación en `pending`, empezada por el lado `supplier`). La tienda la ve en
`/cuenta/proveedores` como «KAFIM quiere surtirte», con «Aceptar» y «No aceptar». Es la misma
solicitud del slice 1 y la misma respuesta del slice 2, empezadas desde el otro lado. No lleva
migración: `initiated_by` ya existe.

**Criterio clave.** Mientras la tienda no acepte, el proveedor no ve nada de ella ni puede
registrarle entregas. Si las dos ya se mandaron solicitud, la segunda no se duplica: se le pide
contestar la que ya existe.

**Tamaño estimado.** ~100 líneas: reutiliza los casos de uso de los slices 1 y 2.

### Slice 4 — El producto dice qué tienda te lo surte

**Alcance.** En `/cuenta/inventario`, cada renglón de producto gana un campo «Proveedor»: «Sin
proveedor» o una de las tiendas que **aceptaron** surtirte. Guardar escribe `posts.supplier_id`; el
renglón dice quién lo surte al volver a abrir el panel. Elegir «Sin proveedor» lo quita.

**Criterios de aceptación.**

1. El espejo Drizzle refleja `posts.supplier_id`.
2. Elegir un proveedor lo guarda sin tocar el precio ni las existencias.
3. «Sin proveedor» lo deja en nulo.
4. La lista solo ofrece proveedores con relación aceptada. El servidor rechaza, sin escribir nada,
   la propia tienda, una tienda que no existe y una cuya relación está pendiente o no fue aceptada.
5. Lo decide quien administra el producto (`canManagePost`, la misma regla que las existencias).
   El dueño de la tienda proveedora **no** puede asignarse productos ajenos; cualquier otra cuenta
   recibe el mismo error que hoy da editar lo ajeno.
6. Solo un `producto` lleva proveedor (`canTrackStock`): un servicio no se entrega en piezas.
7. La ficha pública no delata la relación: ni enlaza a la tienda proveedora ni dice «lo surte…».
   (Que la marca aparezca en el título es otra cosa, y ya está publicada.)

**Tamaño estimado.** ~150 líneas.

### Slice 5 — El proveedor ve cuánto queda en cada punto de venta

**Alcance.** En `/cuenta/puntos-de-venta`, cada tienda a la que surte muestra los productos que le
declaró, con sus existencias: «quedan 16», o «sin contar» si la tienda no lleva inventario.

**Criterio clave.** No ve ningún producto de esa tienda que no le surta.

### Slice 6 — El proveedor publica en su tienda desde las publicaciones de su punto de venta

**Alcance.** Junto a cada producto que la tienda le declaró, KAFIM tiene «Publicar en mi tienda»: se
crea su publicación con el contenido de la de Hazlo Sano, con su propio precio y sus existencias, y
las dos quedan ligadas (`supplier_post_id`). KAFIM abre su tienda y ya tiene su catálogo sin
capturar nada.

**Esquema.** Migración propia: `posts.supplier_post_id text NULL → posts.id ON DELETE SET NULL`.

**Abierto al detallar.** Las fotos: compartir los archivos o copiarlos, porque si una tienda borra su
publicación la otra no puede quedarse sin fotos. La traducción, la moderación y el índice de búsqueda
pasan por el camino de siempre al publicar.

**Criterio clave.** Solo sobre productos que la tienda le declaró; ningún otro.

### Slice 7 — La tienda agrega a su catálogo desde el del proveedor

**Alcance.** En `/cuenta/proveedores`, junto a un proveedor que aceptó, «Ver su catálogo»: sus
productos, cada uno con «Agregar a mi tienda». Se crea tu publicación con el contenido de la suya,
con tu precio y tus existencias, ya marcada como surtida por él y ligada a su producto. Es la pieza
del slice 6 usada al revés.

**Criterio clave.** Solo con relación aceptada. Un producto que ya vendes ligado al suyo dice «ya lo
vendes» y no se duplica.

### Slice 8 — El proveedor registra la entrega: elige cliente y productos de su inventario

**Alcance.** KAFIM elige a qué tienda surte (solo aquellas con las que tiene la relación aceptada) y, de sus productos ligados a
esa tienda, cuántas piezas y a qué precio. La entrega queda «por confirmar» para los dos. Ninguna
existencia cambia todavía.

**Esquema (se afina al empezar).** Migración propia en `hazlo-sano-bot`:
`supply_deliveries` (proveedor, punto de venta, estado, quién y cuándo la registró y la decidió) y
`supply_delivery_items` (producto, cantidad > 0, precio ≥ 0, un renglón por producto). El estado es
texto validado contra una lista cerrada en el dominio, como el de la relación.

**Criterio clave.** Ningún visitante ve el precio del proveedor.

### Slice 9 — La tienda confirma o rechaza la entrega

Confirmar mueve las piezas: las resta del producto de KAFIM, si lleva inventario, y las suma al de la
tienda (uno sin inventario empieza a contar con lo entregado); `is_available` se deriva por la regla
de siempre en los dos. Rechazar no mueve nada. Una entrega decidida ya no cambia. **Abierto:** qué
pasa si el almacén de KAFIM dice menos de lo que entregó (las piezas ya llegaron, así que su número
estaba mal).

### Slice 10 — La cuenta del proveedor

Entregado, quedan, salió y por cobrar, por producto y por tienda, con la fórmula de arriba.
**Supuesto:** lo que la tienda ya tenía contado de un producto cuando le puso proveedor cuenta como
saldo inicial suyo. Abierto: a qué precio se cobra ese saldo.

### Slice 11 — Devoluciones y corte

El proveedor se lleva lo que no se vendió: sale de la tienda, vuelve a su almacén y no suma a
«salió». Un corte pagado hace que la cuenta empiece de cero.

### Después, sin fecha

- **Pedidos de mercancía:** la tienda pide «mándame 20» y el proveedor lo surte con una entrega.
- **Terminar una relación**, y qué pasa con los productos ligados.
- Proveedores de compra: solo ven sus entregas.
- Asignar proveedor en bloque desde el panel.
- Buscar tiendas en los selectores cuando sean muchas.

## Riesgos

- **La base es compartida.** El esquema lo administra Alembic en `hazlo-sano-bot`; el espejo Drizzle
  se edita a mano después de aplicar, nunca con `drizzle-kit`.
- **Dos cuentas que no cuadran** es el riesgo de fondo, y el modelo lo evita: cada pieza está en un
  solo lugar a la vez. Lo que está en la tienda lo cuenta la tienda, y el proveedor lo ve desde su
  lado; lo que está en el almacén del proveedor lo cuenta él. Una entrega confirmada mueve piezas de
  un número al otro en la misma escritura, nunca las duplica.
- **Que el precio del proveedor se filtre al público** (desde el slice 8): cada escenario que lo
  muestra lleva su `But` negativo.
- **Fotos compartidas entre dos publicaciones** (slices 6 y 7): borrar una no puede dejar a la otra
  sin imágenes.
- **Que una relación dé más de lo que se aceptó:** cada permiso de los slices 4 a 9 verifica que la
  relación esté aceptada, no solo que exista.
