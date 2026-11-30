---
name: review-behavior-coverage
description: review whether a slice's tests would fail if the behavior it promises broke — each current-slice gherkin scenario driven by a spec, each new domain or use-case rule unit-tested, negative steps and rejected examples asserted, and assertions on the promise rather than the implementation. use on demand, when the user asks for it or when nextjs-bdd-feature classifies the change as large. Never reports a coverage percentage.
---

# Revisión de cobertura de comportamiento

«No medimos, creamos calidad.» Esta revisión no calcula porcentajes. Hace una sola pregunta por
cada comportamiento que el slice promete: si mañana se rompe, ¿hay una prueba que falle?

## Cómo correrla

- **Con contexto limpio.** En Claude Code, en un subagente al que le pasas el diff, el `.feature`
  del slice y la ruta de este archivo; en Codex, aplícala tú. Quien revisa no debe cargar las
  suposiciones de quien escribió las pruebas.
- **Entradas:** `git diff <rama-base>...HEAD` y el `.feature` en `src/e2e/<area>/`.

## Qué revisar

1. **El mapa.** Cada escenario del slice actual (`@slice-N`, no los `@future`) tiene una spec de
   Playwright que recorre sus pasos, o una prueba de Vitest marcada `@component` con su motivo.
   Cada regla nueva en `src/domain/` o `src/use_cases/` tiene su prueba unitaria al lado.
2. **Los casos que duelen.** Las filas de rechazo de un `Scenario Outline` se prueban, no solo las
   aceptadas. Cada `But` negativo («no ve», «no se crea») tiene una aserción que fallaría si el
   efecto prohibido ocurriera. Las rutas de error del dominio tienen al menos un caso.
3. **La promesa, no la implementación.** Aplica la tabla «Write specs that survive a redesign» de
   `nextjs-bdd-feature` (colores congelados, conteos que dependen del día, `getByRole` sin región,
   formas exactas con `toEqual`). Señala también las pruebas que solo comprueban que algo no
   lanza, las esperas fijas y los datos de prueba inventados donde el repo pide datos reales.
4. **La pirámide.** Una regla que Vitest puede probar no debe vivir solo en un e2e; el e2e es para
   el flujo.

## Reporte

1. Resumen en dos líneas: qué promete el slice y qué parte queda con red.
2. Brechas por impacto (crítica, importante, deseable). Cada una dice qué comportamiento queda sin
   red y qué prueba lo cubriría, con su ruta.
3. Lo que está bien, breve, para no tocarlo.

Nunca reportes un porcentaje de cobertura.

---

Basada en el agente `pr-test-analyzer` de [ECC](https://github.com/affaan-m/ECC) (licencia MIT,
© 2026 Affaan Mustafa), adaptada a las reglas de este repo.
