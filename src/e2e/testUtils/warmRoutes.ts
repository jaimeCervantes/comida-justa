/**
 * Next dev compila **cada ruta la primera vez que alguien la pide**, no al arrancar. Playwright ya
 * espera a que el puerto responda (`webServer.url`), pero responder no es lo mismo que tener
 * `/productos` compilada: el primer escenario que la visita paga la compilación **dentro** de su
 * presupuesto de espera, y ahí es donde revienta.
 *
 * Ya mordió tres veces en la misma corrida —`about.spec.ts`, `createPost.spec.ts` y el submenú
 * sobre el mapa—, las tres tras borrar `.next`, y las tres pasaron en aislamiento sin tocar una
 * línea. Un fallo que no distingue "está roto" de "aún no compila" no informa de nada.
 *
 * Dormir unos segundos no lo arregla: corto sigue fallando y largo se lo cobra a todas las
 * corridas, incluidas las calientes. Esto espera **el hecho** —la ruta respondió— y cuando ya está
 * caliente cuesta milisegundos.
 */

/**
 * No son URLs, son **unidades de compilación**: Next compila por segmento de ruta, así que
 * `/buscar?q=pan` calienta todas las búsquedas y `/productos` calienta el mapa para quien lo pida
 * después.
 *
 * La lista es corta a propósito. Calentar una ruta que la corrida no va a visitar es pagar una
 * compilación de balde, así que aquí solo están las que la suite pisa casi siempre o las que ya
 * fallaron por frías.
 */
const RUTAS = [
  "/", // Casi todos los escenarios empiezan aquí.
  "/productos", // El mapa entra por import dinámico: es la más cara de todas.
  "/productores-locales",
  "/negocios-locales",
  "/publicar", // El formulario; fue uno de los tres fallos en frío.
  "/info", // Fue otro.
  "/buscar?q=pan",
  /* `/cuenta`. Entra por los dos motivos de esta lista a la vez: la pisan siete specs —los cuatro
     de `sellerStore` y los tres de `compartir`— y ya falló en frío. Se volvió cara: arrastra el
     desplegable de Radix del menú de compartir, sus iconos, y el `ImageVideoUploader` con la
     medición de imágenes, que `page.tsx` importa siempre aunque solo lo pinte quien ya tiene
     tienda. El síntoma era el de siempre: un `click` esperando 90 s un formulario que aún no
     existía, y verde al reintentarlo solo. */
  "/cuenta",
  /* Los proveedores de la tienda (consignación, slice 1). Ruta nueva con un formulario, y una acción
     de servidor es su propia unidad de compilación. Sin sesión redirige a identificarse, y con eso
     el segmento ya se compiló. */
  "/cuenta/proveedores",
  /* Sus puntos de venta (slice 2): la otra mitad, donde se contesta. Ruta y acción nuevas, por lo
     mismo. */
  "/cuenta/puntos-de-venta",

  /* Las tres del carrito y los pedidos. Entraron aquí por el mismo camino que `/cuenta`: la
     corrida siguiente a estrenarlas dio **siete fallos** repartidos por tres archivos, todos
     esperando un elemento de una ruta que aún no existía compilada, y todos verdes al reintentar.
     Las pisa cada escenario de `orders`. */
  "/carrito",
  "/citas",
  "/pedidos",
  /* Sin sesión redirige a identificarse, y eso basta: lo que se busca es compilar el segmento, no
     ver un pedido. El uuid de ceros no existe ni existirá. */
  "/pedido/00000000-0000-0000-0000-000000000000",
  /* La página del repartidor, que no pide sesión: sin token que coincida responde 404, y con eso
     ya se compiló el segmento. */
  "/pedido/00000000-0000-0000-0000-000000000000/repartidor/calentar",

  /* La búsqueda pagina por query string: es la misma unidad de compilación que `/buscar`, pero con
     datos suficientes para calentar el flujo que usan los escenarios de resultados. */
  "/buscar?q=pan&page=1",
  "/pilares",
  "/pilares/sueno",
  "/pilares/alimentacion",
  "/pilares/movimiento",
  "/pilares/mente-espiritu",

  /* El catálogo de prácticas y «Mis hábitos». Entraron por el camino de siempre: dos corridas
     seguidas dieron dos fallos cada una, **distintos entre sí**, todos en la primera interacción de
     su escenario —un `click` en el botón de empezar y detrás un `toBeVisible` de 5 s sobre lo que
     devuelve la acción de servidor—, y todos verdes al repetirlos en aislamiento.

     `/practicas` es de las caras: pinta las 45 tarjetas con sus cuatro consultas y arrastra dos
     acciones de servidor, y **una acción de servidor es su propia unidad de compilación**, así que
     no basta con que la página parezca barata. `/habitos` la pisan los escenarios que comprueban
     que lo adoptado se ve donde uno busca lo suyo. */
  "/practicas",
  "/habitos",

  /* La imagen del banner de ofertas de la portada (`ofertasEnPortada`). Compila `next/og`, `sharp`
     y las fuentes: la primera petición en frío tarda varios segundos. Sin promociones vigentes
     responde 404, y con eso ya se compiló. */
  "/api/ofertas/banner",

  /* Identificarse son **dos unidades de compilación**, y la que muerde es la segunda.
     `/auth/signin` se pinta sola, pero los botones de proveedor no vienen del servidor: los trae
     `getProviders()` desde el navegador contra `/api/auth/providers`, y ese controlador no lo
     compila nadie más en toda la corrida —la aplicación no monta `SessionProvider`, la sesión se
     lee en el servidor—. Así que el primer escenario que pide el botón de Google paga ahí la
     compilación, y la paga con el plazo corto de `toBeVisible` (5 s), no con los 90 s del
     escenario. Eso es lo que tumbó a `createPost.spec.ts:31` el 2026-08-12; en aislamiento pasa.
     Calentar la página sin la API no serviría de nada: es la API la que llega tarde. */
  "/auth/signin",
  "/api/auth/providers",

  /* El «cargar más» del inicio, que es la **segunda** unidad de compilación de la portada: la página
     la calienta `/`, pero `PostsWithLoadMore` pide `/api/posts/page/N/pageSize/M` desde el navegador
     y ese controlador no lo compila nadie más. Entró por el mismo camino que `/api/auth/providers`:
     una corrida en shards dejó el registro lleno de «GET /api/posts failed with status 404» y con
     ella los fallos de ese lote, todos verdes al repetir. Los números no importan —lo que se compila
     es el segmento, no la consulta—. */
  "/api/posts/page/2/pageSize/9",

  /* El buscador del Header, que es la **tercera** de esta familia y entró por el mismo camino: la
     página `/buscar` no lo calienta, porque esa consulta la hace el servidor llamando al caso de
     uso directamente (ver el docstring de `buscar/data.ts`). `/api/search` solo la pide
     `SearchBar` desde el navegador, así que nadie más la compila en toda la corrida y el primer
     escenario que teclea en el buscador paga esa compilación dentro del plazo de 5 s de un
     `toBeVisible`. Es lo que tumbó a `publicationPillarFilter.spec.ts:95` el 2026-09-10, verde al
     repetirlo. El término no importa: lo que se compila es el segmento, no la consulta. */
  "/api/search?q=pan",

  /* La edición. La pisan siete escenarios —los tres de `managePost` y los cuatro de `editarMedia`—
     y acaba de encarecerse: desde que se puede cambiar la media, arrastra el selector de archivos,
     la bandeja con sus miniaturas y la medición de imágenes, que antes solo compilaba `/publicar`.
     Sin sesión redirige a identificarse, y eso basta: lo que se busca es compilar el segmento, no
     ver una publicación. El slug no existe ni tiene que existir. */
  "/editar/e2e-calentar",

  /* Difusión en grupos: diez segmentos y cuatro acciones de servidor que solo pisa `difusionEnGrupos`.
     Sin sesión de admin las cuatro responden 404, y eso basta: lo que se busca es compilar el
     segmento, no ver un texto. El uuid de ceros no existe ni existirá. */
  "/admin/difusion",
  "/admin/difusion/nueva",
  "/admin/difusion/00000000-0000-0000-0000-000000000000",
  "/admin/difusion/00000000-0000-0000-0000-000000000000/editar",
  "/admin/difusion/grupos",
  "/admin/difusion/grupos/nuevo",
  "/admin/difusion/grupos/00000000-0000-0000-0000-000000000000/editar",
  "/admin/difusion/pies",
  "/admin/difusion/pies/nuevo",
  "/admin/difusion/pies/00000000-0000-0000-0000-000000000000/editar",
] as const;

/** Compilar una ruta pesada en frío pasa de largo cualquier plazo corto. */
const MARGEN_MS = 90_000;

async function calentar(baseUrl: string, ruta: string): Promise<void> {
  await fetch(new URL(ruta, baseUrl), {
    // El sitio decide el idioma por `Accept-Language` y la suite corre en español (ver
    // `playwright.config.ts`). Sin esto calentaríamos `/en/...`, que son otras rutas.
    headers: { "Accept-Language": "es-MX" },
    signal: AbortSignal.timeout(MARGEN_MS),
  });
}

/**
 * Nunca tumba la suite. Si una ruta no responde, el escenario que la use dirá qué pasa con mucho
 * más contexto que un fallo aquí, en un gancho que el informe apenas menciona.
 *
 * Por eso no se mira el código de estado: un 500 —la base tarda en despertar más de lo que aguanta
 * el pool— también compila la ruta, que es lo único que se busca. El único hueco conocido es que si
 * el render del servidor revienta, sus imports dinámicos de cliente no llegan a compilar; el mapa
 * de `/productos` es el caso a vigilar.
 */
export async function warmRoutes(baseUrl: string): Promise<void> {
  const inicio = Date.now();
  const frias: string[] = [];

  /*
   * De una en una, y no con `Promise.allSettled`.
   *
   * En paralelo Next compila varias rutas a la vez y **cada compilación reescribe**
   * `.next/dev/prerender-manifest.json`. Sin reemplazo atómico, dos escrituras solapadas dejan el
   * archivo con un JSON válido seguido de basura, y a partir de ahí el servidor responde 500 a todo
   * con un `SyntaxError` que no menciona ni el archivo ni la ruta. Se diagnostica fatal: parece un
   * fallo de la aplicación.
   *
   * Calentar en serie tarda más, pero es una vez por corrida y fuera del presupuesto de cualquier
   * escenario. Un calentamiento que rompe el servidor no calienta nada.
   */
  for (const ruta of RUTAS) {
    try {
      await calentar(baseUrl, ruta);
    } catch {
      frias.push(ruta);
    }
  }

  if (frias.length > 0) {
    console.warn(
      `[e2e] no respondieron al calentarlas: ${frias.join(", ")}. ` +
        "Si un escenario de esas rutas falla por tiempo, es esto y no una regresión.",
    );
  }

  console.log(
    `[e2e] ${RUTAS.length - frias.length}/${RUTAS.length} rutas calientes en ${Math.round((Date.now() - inicio) / 1000)} s.`,
  );
}
