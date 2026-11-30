---
name: review-silent-failures
description: review a slice's diff for silent failures — swallowed errors, fallbacks that hide a failure, lost error causes, unhandled db/http/payment edges, and domain errors that end as a blank screen or a 500. use on demand, when the user asks for it or when nextjs-bdd-feature classifies the change as large. Do not use it for style, naming, or general code review.
---

# Revisión de fallos silenciosos

Un error que se traga no le facilita la vida a nadie: quien compra ve una lista vacía en vez de un
aviso, quien vende cree que guardó, y el yo del futuro diagnostica a ciegas. Esta revisión busca
solo eso, sobre el diff del slice, no sobre todo el repo.

## Cómo correrla

- **Con contexto limpio.** En Claude Code, en un subagente al que le pasas el diff y la ruta de este
  archivo; en Codex, aplícala tú al diff. Quien revisa no debe cargar las suposiciones de quien
  escribió el código.
- **El diff:** `git diff <rama-base>...HEAD`, más lo que haya sin commitear del slice.
- **Hallazgos verificados leyendo el código**, no supuestos. Si una ruta de error ya está cubierta
  más arriba en la cadena, no es un hallazgo.

## Qué buscar

1. **`catch` vacíos o que convierten el error en `null`, `[]` o `undefined` sin dejar rastro**, como
   `.catch(() => [])`.
2. **Respaldos que esconden la falla:** una consulta caída que llega a la pantalla como «no hay
   resultados», o un valor por defecto que hace pasar un error por un dato válido.
3. **Causas perdidas:** `throw new Error("falló")` sin `cause`, relanzar genéricos, lanzar strings.
   La regla del repo: subclases de `Error` en `src/domain/<feature>/errors.ts`, o un tipo
   Result/unión cuando encaja mejor.
4. **Promesas sueltas:** `async` sin `await`, promesas sin manejar, efectos que pueden fallar después
   de responder éxito.
5. **Bordes sin manejo:** llamadas a la base (Drizzle), HTTP, Stripe o almacenamiento sin manejo de
   error; trabajo que debía ser transaccional sin rollback.
6. **Errores de dominio que llegan sin traducir a `src/app/`:** terminan en un 500 o en una UI en
   blanco en vez de una respuesta estructurada o `error.tsx`; acciones de servidor que contestan
   éxito cuando algo falló.
7. **Registro sin contexto:** un `console.error` como único manejo, o un log sin qué ni dónde.

Fuera de alcance: estilo, nombres y arquitectura. No propongas refactors amplios; el arreglo de
cada hallazgo es el mínimo que hace visible la falla.

## Reporte

Por hallazgo: ubicación (`ruta:línea`), severidad (crítica, importante, menor), qué pasa, a quién le
cuesta (quien compra, quien vende, quien administra, el yo del futuro) y el arreglo propuesto.
Ordénalos de mayor a menor. Si no hay hallazgos, dilo en una línea.

---

Basada en el agente `silent-failure-hunter` de [ECC](https://github.com/affaan-m/ECC) (licencia
MIT, © 2026 Affaan Mustafa), adaptada a las reglas de este repo.
