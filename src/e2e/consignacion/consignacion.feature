Feature: Entregas en consignación entre tiendas

  Context:
  - Problem: KAFIM le deja cacao y chocolate a "Hazlo Sano" en consignación y le manda por WhatsApp
    lo que trajo. La dueña captura a mano productos y existencias, y KAFIM no sabe cuánto se ha
    vendido ni cuánto se le debe sin preguntarle. Su precio y el de la tienda son distintos —la
    tienda le gana algo— y hoy el de KAFIM no vive en ningún lado.
  - Savings: la recaptura de cada entrega, los "¿cuánto llevas vendido?" por WhatsApp y los errores
    al cuadrar cuentas. Para el proveedor, saber qué reponer sin preguntar.
  - Why: que quien produce tenga un punto de venta transparente, y que cualquier tienda pueda surtir
    a otra en una red regional.

  As dueña de una tienda que vende lo que otras tiendas le surten
  I want que el proveedor registre lo que me trae y vea cómo va su mercancía en mi tienda
  So that ninguno de los dos tenga que capturar ni preguntar lo que el otro ya sabe

  # Proveedor y punto de venta no son tipos de tienda: son los dos extremos de una relación que
  # cualquiera de las dos empieza y la otra acepta. La misma tienda puede surtir a una y vender lo que
  # le surte otra.
  #
  # Los datos son de la base (2026-12-03): "Hazlo Sano" vende 7 productos de la marca KAFIM,
  # publicados el 27 y el 29 de noviembre, todos con inventario; la "Barrita de cacao amargo 20g,
  # KAFIM" está a 20 con 16 piezas. Supuesto: la tienda del proveedor se llamará "KAFIM" cuando la
  # abra. Su precio no hace falta hasta el slice 8, y se pone el real al detallarlo.
  #
  # La spec siembra sus propias tiendas e2e, con y sin dueño, y no toca "Hazlo Sano": sus 432
  # productos repartirían lo sembrado por veintidós páginas del panel, y su dueña es una cuenta real.
  # "Café de Altura" y "Panadería de la esquina" solo existen en lo sembrado.

  # ---------------------------------------------------------------------------------------------
  # Slice 1 — Le pido a otra tienda que me surta
  # ---------------------------------------------------------------------------------------------

  @slice-1
  Scenario: Le pido a KAFIM que me surta
    Given existe la tienda "KAFIM", con dueño, sin relación con "Hazlo Sano"
    When la dueña de "Hazlo Sano" le pide surtido a "KAFIM" desde sus proveedores
    Then al volver a abrir sus proveedores, "KAFIM" dice "esperando respuesta"
    And la relación queda así:
      | campo        | valor                    |
      | supplier_id  | KAFIM                    |
      | retailer_id  | Hazlo Sano               |
      | status       | pending                  |
      | initiated_by | retailer                 |
      | requested_by | la dueña de "Hazlo Sano" |
      | decided_by   | vacío                    |

  @slice-1
  Scenario: Solo se ofrecen las tiendas a las que se les puede pedir
    Given existen "KAFIM" y "Café de Altura", con dueño, y "Panadería de la esquina", sin dueño
    And "Hazlo Sano" ya le pidió surtido a "Café de Altura"
    When la dueña de "Hazlo Sano" abre "Pedir surtido"
    Then puede elegir "KAFIM"
    But no puede elegir "Hazlo Sano", ni "Panadería de la esquina", ni "Café de Altura"

  # Supuesto: no aceptar hoy no cierra la puerta para siempre.
  @slice-1
  Scenario: Vuelvo a pedir surtido a quien no aceptó
    Given "KAFIM" no aceptó surtir a "Hazlo Sano"
    When la dueña de "Hazlo Sano" le vuelve a pedir surtido
    Then "KAFIM" dice "esperando respuesta"
    And la relación vuelve a quedar como la primera vez: pendiente, empezada por "Hazlo Sano", sin decisión

  @slice-1
  Scenario: Sin tienda no hay a quién surtirle
    Given una cuenta sin tienda
    When abre sus proveedores
    Then se le dice que primero abra una tienda
    But no puede pedir surtido

  # @component: lo cubren las pruebas de `RequestSupplyUseCase`. Un envío forzado no pasa por la
  # pantalla —la lista ni siquiera ofrece estas tiendas—, así que el navegador no prueba nada que el
  # caso de uso no pruebe mejor. La solicitud siempre va a nombre de la tienda de quien la hace.
  @slice-1 @component
  Scenario Outline: A quién se le puede pedir surtido
    Given <quien> le pide surtido a "<tienda>"
    And entre las dos la relación está "<relación>"
    When se envía la solicitud
    Then <resultado>

    Examples: aceptados
      | quien                    | tienda | relación     | resultado                 |
      | la dueña de "Hazlo Sano" | KAFIM  | sin relación | queda pendiente           |
      | la dueña de "Hazlo Sano" | KAFIM  | rechazada    | vuelve a quedar pendiente |

    Examples: rechazados — nada se escribe
      | quien                    | tienda                  | relación     | resultado                                        | razón                         |
      | la dueña de "Hazlo Sano" | Hazlo Sano              | sin relación | se rechaza: una tienda no se surte sola          | también lo prohíbe la base    |
      | la dueña de "Hazlo Sano" | Panadería de la esquina | sin relación | se rechaza: esa tienda no tiene quién te conteste | no tiene dueño                |
      | la dueña de "Hazlo Sano" | KAFIM                   | pendiente    | se rechaza: ya hay una solicitud entre las dos   | la empezara quien la empezara |
      | la dueña de "Hazlo Sano" | KAFIM                   | aceptada     | se rechaza: ya te surte                          | no se pide dos veces          |
      | la dueña de "Hazlo Sano" | una tienda borrada      | sin relación | se rechaza: esa tienda no existe                 | la lista pudo quedar vieja    |
      | una cuenta sin tienda    | KAFIM                   | sin relación | se rechaza: necesitas una tienda para pedir surtido | no hay a quién surtirle    |

  # ---------------------------------------------------------------------------------------------
  # Slice 2 — El proveedor acepta o no
  # ---------------------------------------------------------------------------------------------

  @slice-2
  Scenario: El proveedor acepta surtir a una tienda
    Given "Hazlo Sano" le pidió surtido a "KAFIM"
    When el dueño de "KAFIM" la acepta desde sus puntos de venta
    Then "KAFIM" ve a "Hazlo Sano" entre las tiendas que surte
    And ya no la ve entre las solicitudes por contestar
    And la relación queda así:
      | campo        | valor                    |
      | supplier_id  | KAFIM                    |
      | retailer_id  | Hazlo Sano               |
      | status       | accepted                 |
      | initiated_by | retailer                 |
      | requested_by | la dueña de "Hazlo Sano" |
      | decided_by   | el dueño de "KAFIM"      |
    And en los proveedores de "Hazlo Sano", "KAFIM" dice "te surte"

  @slice-2
  Scenario: El proveedor no acepta
    Given "Hazlo Sano" le pidió surtido a "KAFIM"
    When el dueño de "KAFIM" no la acepta
    Then "KAFIM" no ve a "Hazlo Sano" ni entre las solicitudes ni entre las tiendas que surte
    And la relación queda en "rejected", decidida por el dueño de "KAFIM"
    And en los proveedores de "Hazlo Sano", "KAFIM" dice "no aceptó"

  @slice-2
  Scenario: Quien pidió no contesta su propia solicitud
    Given "Hazlo Sano" le pidió surtido a "KAFIM"
    When la dueña de "Hazlo Sano" abre sus puntos de venta
    Then no tiene solicitudes por contestar
    But en sus proveedores, "KAFIM" sigue "esperando respuesta", sin nada que aceptar

  @slice-2
  Scenario: Sin tienda no hay qué surtir
    Given una cuenta sin tienda
    When abre sus puntos de venta
    Then se le dice que primero abra una tienda
    But no ve solicitudes ni tiendas que surta

  # @component: lo cubren las pruebas de `AnswerSupplyUseCase`. Un envío forzado no pasa por la
  # pantalla —la lista solo trae las solicitudes que esa cuenta puede contestar—, así que el
  # navegador no prueba nada que el caso de uso no pruebe mejor. La regla se escribe ya para los dos
  # lados: en el slice 3 el proveedor ofrece y contesta la tienda.
  @slice-2 @component
  Scenario Outline: Quién puede contestar una solicitud
    Given entre "KAFIM" (proveedor) y "Hazlo Sano" (punto de venta) la relación está "<relación>"
    When <quien> responde "<respuesta>"
    Then <resultado>

    Examples: aceptados
      | quien                    | relación                          | respuesta  | resultado                     |
      | el dueño de "KAFIM"      | pendiente, la pidió "Hazlo Sano"  | aceptar    | "KAFIM" surte a "Hazlo Sano"  |
      | el dueño de "KAFIM"      | pendiente, la pidió "Hazlo Sano"  | no aceptar | queda no aceptada             |
      | la dueña de "Hazlo Sano" | pendiente, la ofreció "KAFIM"     | aceptar    | "KAFIM" surte a "Hazlo Sano"  |

    Examples: rechazados — nada se escribe
      | quien                        | relación                         | respuesta  | resultado                                          | razón                                        |
      | la dueña de "Hazlo Sano"     | pendiente, la pidió "Hazlo Sano" | aceptar    | se rechaza: no contestas tu propia solicitud       | contesta el lado que no la empezó            |
      | el dueño de "KAFIM"          | aceptada                         | no aceptar | se rechaza: esa solicitud ya se contestó           | terminar una relación es otra rebanada       |
      | el dueño de "KAFIM"          | no aceptada                      | aceptar    | se rechaza: esa solicitud ya se contestó           | la tienda la vuelve a pedir si quiere        |
      | el dueño de "Café de Altura" | pendiente, la pidió "Hazlo Sano" | aceptar    | se rechaza: esa solicitud ya no existe             | no es suya, y no se delata que existe        |
      | el dueño de "KAFIM"          | una solicitud borrada            | aceptar    | se rechaza: esa solicitud ya no existe             | la lista pudo quedar vieja                   |
      | una cuenta sin tienda        | pendiente, la pidió "Hazlo Sano" | aceptar    | se rechaza: necesitas una tienda                   | no hay de parte de quién contestar           |
      | el dueño de "KAFIM"          | pendiente, la pidió "Hazlo Sano" | quizá      | se rechaza: esa respuesta no existe                | solo llega con un envío forzado              |

  # ---------------------------------------------------------------------------------------------
  # Slice 3 — El proveedor ofrece surtir a una tienda con la que ya habló
  # ---------------------------------------------------------------------------------------------

  # La misma solicitud y la misma respuesta de los slices 1 y 2, empezadas desde el otro lado.
  @slice-3 @future
  Scenario: El proveedor ofrece surtir a una tienda con la que ya habló en persona
    Given "KAFIM" y "Hazlo Sano" ya quedaron de acuerdo en persona, sin relación en la plataforma
    When el dueño de "KAFIM" elige "Hazlo Sano" en "Ofrecer surtido" desde sus puntos de venta
    Then en los proveedores de "Hazlo Sano" aparece "KAFIM quiere surtirte", con "Aceptar" y "No aceptar"
    But "KAFIM" no ve nada de "Hazlo Sano" ni puede registrarle entregas mientras ella no acepte

  @slice-3 @future
  Scenario: La tienda acepta al proveedor que se ofreció
    Given "KAFIM" le ofreció surtir a "Hazlo Sano"
    When la dueña de "Hazlo Sano" la acepta
    Then "KAFIM" surte a "Hazlo Sano"
    But el dueño de "KAFIM" no puede aceptar su propia oferta

  # ---------------------------------------------------------------------------------------------
  # Slice 4 — El producto dice qué tienda te lo surte
  # ---------------------------------------------------------------------------------------------

  @slice-4 @future
  Scenario: Le digo al inventario qué tienda me surte un producto
    Given "KAFIM" surte a "Hazlo Sano"
    And "Hazlo Sano" vende "Barrita de cacao amargo 20g, KAFIM" a 20 con 16 piezas, sin proveedor
    When la dueña de "Hazlo Sano" elige en su inventario "KAFIM" como proveedor de "Barrita de cacao amargo 20g, KAFIM"
    Then al volver a abrir el inventario, ese renglón dice que lo surte "KAFIM"
    And su fila queda así:
      | campo          | valor |
      | supplier_id    | KAFIM |
      | price          | 20    |
      | stock_quantity | 16    |

  @slice-4 @future
  Scenario: Le quito el proveedor a un producto
    Given "Barrita de cacao amargo 20g, KAFIM" de "Hazlo Sano" lo surte "KAFIM"
    When la dueña de "Hazlo Sano" elige "Sin proveedor" en ese renglón
    Then el renglón ya no dice quién lo surte
    And su fila queda con supplier_id vacío

  @slice-4 @future
  Scenario: Solo se ofrecen los proveedores que aceptaron
    Given "KAFIM" surte a "Hazlo Sano" y "Café de Altura" no ha contestado su solicitud
    When la dueña de "Hazlo Sano" abre el proveedor de "Barrita de cacao amargo 20g, KAFIM"
    Then puede elegir "KAFIM" o "Sin proveedor"
    But no puede elegir "Café de Altura" ni "Hazlo Sano"

  # Supuesto: decir quién lo surte invita a saltarse a la tienda. Con KAFIM no hay secreto —es la
  # marca y va en el título—, pero un distribuidor que surte marcas ajenas sí lo tendría. Lo que se
  # prohíbe es que la ficha delate la relación: un enlace a la tienda proveedora o un "lo surte…".
  @slice-4 @future
  Scenario: Quien visita la ficha no se entera de quién lo surte
    Given "Barrita de cacao amargo 20g, KAFIM" de "Hazlo Sano" lo surte "KAFIM"
    When un visitante abre la ficha de "Barrita de cacao amargo 20g, KAFIM"
    Then ve su precio de 20
    But la ficha no enlaza a la tienda "KAFIM" ni dice quién lo surte

  @slice-4 @future @component
  Scenario Outline: Quién y qué puede llevar proveedor
    Given "<producto>", de tipo "<tipo>", en "Hazlo Sano"
    When <quien> le pone como proveedor "<proveedor>"
    Then <resultado>

    Examples: aceptados
      | producto                           | tipo     | quien                    | proveedor     | resultado               |
      | Barrita de cacao amargo 20g, KAFIM | producto | la dueña de "Hazlo Sano" | KAFIM         | se guarda               |
      | Barrita de cacao amargo 20g, KAFIM | producto | la dueña de "Hazlo Sano" | Sin proveedor | se guarda sin proveedor |

    Examples: rechazados — nada se escribe
      | producto                                            | tipo     | quien                    | proveedor          | resultado                                    | razón                                     |
      | Barrita de cacao amargo 20g, KAFIM                  | producto | la dueña de "Hazlo Sano" | Hazlo Sano         | se rechaza: una tienda no se surte sola      | también lo prohíbe la base                |
      | Barrita de cacao amargo 20g, KAFIM                  | producto | la dueña de "Hazlo Sano" | Café de Altura     | se rechaza: esa tienda no te surte           | su solicitud sigue pendiente              |
      | Barrita de cacao amargo 20g, KAFIM                  | producto | la dueña de "Hazlo Sano" | una tienda borrada | se rechaza: esa tienda no existe             | la lista pudo quedar vieja                |
      | Sesión de yoga para dolor de espalda, principiantes | servicio | la dueña de "Hazlo Sano" | KAFIM              | se rechaza: solo un producto lleva proveedor | un servicio no se entrega en piezas       |
      | Barrita de cacao amargo 20g, KAFIM                  | producto | el dueño de "KAFIM"      | KAFIM              | se rechaza: no es suyo                       | el proveedor no decide en la tienda ajena |
      | Barrita de cacao amargo 20g, KAFIM                  | producto | una cuenta sin tienda    | KAFIM              | se rechaza: no es suyo                       | el mismo error que editar lo ajeno        |

  # ---------------------------------------------------------------------------------------------
  # Slice 5 — El proveedor ve cuánto queda en cada punto de venta
  # ---------------------------------------------------------------------------------------------

  @slice-5 @future
  Scenario: El proveedor ve en qué tiendas están sus productos y cuántos quedan
    Given "Barrita de cacao amargo 20g, KAFIM" de "Hazlo Sano" lo surte "KAFIM" y le quedan 16
    When el dueño de "KAFIM" abre sus puntos de venta
    Then ve "Hazlo Sano" con "Barrita de cacao amargo 20g, KAFIM": quedan 16
    But no ve ningún producto de "Hazlo Sano" que no le surta

  # ---------------------------------------------------------------------------------------------
  # Slice 6 — El proveedor publica en su tienda desde las publicaciones de su punto de venta
  # ---------------------------------------------------------------------------------------------

  @slice-6 @future
  Scenario: El proveedor publica en su tienda lo que ya publicó su punto de venta
    Given "Barrita de cacao amargo 20g, KAFIM" de "Hazlo Sano" lo surte "KAFIM"
    When el dueño de "KAFIM" la publica en su tienda con su precio y 40 piezas en su almacén
    Then la tienda "KAFIM" muestra "Barrita de cacao amargo 20g, KAFIM" con las mismas fotos y descripción
    And la de "Hazlo Sano" sigue a 20 con 16 piezas
    But el dueño de "KAFIM" no puede publicar desde un producto de "Hazlo Sano" que no le surte

  # ---------------------------------------------------------------------------------------------
  # Slice 7 — La tienda agrega a su catálogo desde el del proveedor
  # ---------------------------------------------------------------------------------------------

  # La misma pieza del slice 6, usada al revés.
  @slice-7 @future
  Scenario: Agrego a mi tienda un producto del catálogo de mi proveedor
    Given "KAFIM" surte a "Hazlo Sano" y publica "Chocolate de mesa 70%, KAFIM" en su tienda
    When la dueña de "Hazlo Sano" lo agrega a su tienda a 85 con 10 piezas
    Then "Hazlo Sano" muestra "Chocolate de mesa 70%, KAFIM" a 85, con las mismas fotos y descripción
    And su inventario dice que lo surte "KAFIM"
    But la dueña de "Hazlo Sano" no puede ver el catálogo de "Café de Altura", que no ha aceptado surtirla

  # ---------------------------------------------------------------------------------------------
  # Slice 8 — El proveedor registra la entrega: elige cliente y productos de su inventario
  # ---------------------------------------------------------------------------------------------

  @slice-8 @future
  Scenario: El proveedor registra lo que trajo y queda por confirmar
    Given "KAFIM" tiene 40 "Barrita de cacao amargo 20g, KAFIM" en su almacén y "Hazlo Sano" tiene 16
    When el dueño de "KAFIM" registra para "Hazlo Sano" 10 piezas a su precio
    Then la entrega aparece "por confirmar" para los dos
    But ninguna existencia cambia todavía: 40 y 16
    But ningún visitante ve el precio de KAFIM

  # ---------------------------------------------------------------------------------------------
  # Slice 9 — La tienda confirma o rechaza la entrega
  # ---------------------------------------------------------------------------------------------

  @slice-9 @future
  Scenario: Confirmo la entrega y las piezas pasan de su almacén a mi tienda
    Given una entrega por confirmar de 10 "Barrita de cacao amargo 20g, KAFIM", con 40 en el almacén de "KAFIM" y 16 en "Hazlo Sano"
    When la dueña de "Hazlo Sano" la confirma
    Then el almacén de "KAFIM" queda con 30 y "Hazlo Sano" con 26

  @slice-9 @future
  Scenario: Rechazo una entrega que no llegó
    Given una entrega por confirmar de 10 "Barrita de cacao amargo 20g, KAFIM", con 40 en el almacén de "KAFIM" y 16 en "Hazlo Sano"
    When la dueña de "Hazlo Sano" la rechaza
    Then nada se mueve: 40 y 16

  # ---------------------------------------------------------------------------------------------
  # Slice 10 — La cuenta del proveedor
  # ---------------------------------------------------------------------------------------------

  # salió = entregado − devuelto − queda. La merma la absorbe la tienda, así que no se resta aparte.
  @slice-10 @future
  Scenario: La cuenta del proveedor se calcula sola
    Given a "Hazlo Sano" se le confirmaron 10 "Barrita de cacao amargo 20g, KAFIM" y hoy le quedan 20
    When el dueño de "KAFIM" abre su cuenta con "Hazlo Sano"
    Then ve cuánto entregó, cuánto queda, cuánto salió y cuánto se le debe

  # ---------------------------------------------------------------------------------------------
  # Slice 11 — Devoluciones y corte
  # ---------------------------------------------------------------------------------------------

  @slice-11 @future
  Scenario: El proveedor se lleva lo que no se vendió
    Given a "Hazlo Sano" le quedan 20 "Barrita de cacao amargo 20g, KAFIM" y el almacén de "KAFIM" tiene 30
    When se registra que KAFIM se llevó 5
    Then "Hazlo Sano" queda con 15, el almacén de "KAFIM" con 35, y lo devuelto no se cobra
