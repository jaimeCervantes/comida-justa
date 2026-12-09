import { describe, expect, it } from "vitest";
import { InMemorySupplyRelationships } from "./__fixtures__/inMemorySupplyRelationships";
import {
  ALL_STORES,
  CAFE_DE_ALTURA,
  CUENTA_SIN_TIENDA,
  DUENA_HAZLO_SANO,
  HAZLO_SANO,
  KAFIM,
  PANADERIA_DE_LA_ESQUINA,
  relationshipBetween,
} from "./__fixtures__/stores";
import ViewSuppliersUseCase from "./viewSuppliersUseCase";

function namesOf(stores: { name: string }[]): string[] {
  return stores.map((store) => store.name);
}

/** Escenario «Solo se ofrecen las tiendas a las que se les puede pedir» de `consignacion.feature`. */
describe("ViewSuppliersUseCase", () => {
  it("ofrece KAFIM, pero no la propia tienda, ni una sin dueño, ni una a la que ya se le pidió", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(CAFE_DE_ALTURA, HAZLO_SANO, "pending"),
    ]);

    const view = await new ViewSuppliersUseCase(supply).execute(
      DUENA_HAZLO_SANO,
    );

    expect(namesOf(view?.candidates ?? [])).toEqual([KAFIM.name]);
    expect(namesOf(view?.candidates ?? [])).not.toContain(HAZLO_SANO.name);
    expect(namesOf(view?.candidates ?? [])).not.toContain(
      PANADERIA_DE_LA_ESQUINA.name,
    );
    expect(namesOf(view?.candidates ?? [])).not.toContain(CAFE_DE_ALTURA.name);
  });

  it("no ofrece a quien ya la surte, y sí a quien no aceptó", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "accepted"),
      relationshipBetween(CAFE_DE_ALTURA, HAZLO_SANO, "rejected"),
    ]);

    const view = await new ViewSuppliersUseCase(supply).execute(
      DUENA_HAZLO_SANO,
    );

    expect(namesOf(view?.candidates ?? [])).toEqual([CAFE_DE_ALTURA.name]);
  });

  it("no ofrece a quien ya se ofreció a surtirla: esa solicitud se contesta, no se repite", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "pending", "supplier"),
    ]);

    const view = await new ViewSuppliersUseCase(supply).execute(
      DUENA_HAZLO_SANO,
    );

    expect(namesOf(view?.candidates ?? [])).toEqual([CAFE_DE_ALTURA.name]);
  });

  it("lista sus proveedores con el estado de cada relación, y solo los suyos", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "pending"),
      relationshipBetween(CAFE_DE_ALTURA, HAZLO_SANO, "rejected"),
      // Al revés: Hazlo Sano surte a Café de Altura. No es proveedor suyo.
      relationshipBetween(HAZLO_SANO, CAFE_DE_ALTURA, "accepted"),
    ]);

    const view = await new ViewSuppliersUseCase(supply).execute(
      DUENA_HAZLO_SANO,
    );

    expect(
      view?.suppliers.map((entry) => [entry.supplier.name, entry.status]),
    ).toEqual([
      [KAFIM.name, "pending"],
      [CAFE_DE_ALTURA.name, "rejected"],
    ]);
  });

  it("sin tienda no hay nada que ver", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES);

    expect(
      await new ViewSuppliersUseCase(supply).execute(CUENTA_SIN_TIENDA),
    ).toBeNull();
  });
});
