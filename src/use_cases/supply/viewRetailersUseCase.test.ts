import { describe, expect, it } from "vitest";
import { InMemorySupplyRelationships } from "./__fixtures__/inMemorySupplyRelationships";
import {
  ALL_STORES,
  CAFE_DE_ALTURA,
  CUENTA_SIN_TIENDA,
  DUENA_HAZLO_SANO,
  DUENO_KAFIM,
  HAZLO_SANO,
  KAFIM,
  relationshipBetween,
} from "./__fixtures__/stores";
import ViewRetailersUseCase from "./viewRetailersUseCase";

function names(entries: { retailer: { name: string } }[]): string[] {
  return entries.map((entry) => entry.retailer.name);
}

/** Lo que ve el proveedor en `/cuenta/puntos-de-venta`, slice 2 de `consignacion.feature`. */
describe("ViewRetailersUseCase", () => {
  it("separa lo que le toca contestar de las tiendas que ya surte", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "pending"),
      relationshipBetween(KAFIM, CAFE_DE_ALTURA, "accepted"),
    ]);

    const view = await new ViewRetailersUseCase(supply).execute(DUENO_KAFIM);

    expect(names(view?.requests ?? [])).toEqual([HAZLO_SANO.name]);
    expect(names(view?.retailers ?? [])).toEqual([CAFE_DE_ALTURA.name]);
  });

  it("no enseña a quien no aceptó: no hay nada que contestar ni que surtir", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "rejected"),
    ]);

    const view = await new ViewRetailersUseCase(supply).execute(DUENO_KAFIM);

    expect(view).toEqual({ requests: [], retailers: [] });
  });

  it("no le pide contestar lo que ofreció él: eso lo contesta la tienda", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "pending", "supplier"),
    ]);

    const view = await new ViewRetailersUseCase(supply).execute(DUENO_KAFIM);

    expect(view?.requests).toEqual([]);
  });

  it("la tienda que pidió no ve su propia solicitud entre las suyas por contestar", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES, [
      relationshipBetween(KAFIM, HAZLO_SANO, "pending"),
    ]);

    const view = await new ViewRetailersUseCase(supply).execute(
      DUENA_HAZLO_SANO,
    );

    expect(view).toEqual({ requests: [], retailers: [] });
  });

  it("sin tienda no hay nada que ver", async () => {
    const supply = new InMemorySupplyRelationships(ALL_STORES);

    expect(
      await new ViewRetailersUseCase(supply).execute(CUENTA_SIN_TIENDA),
    ).toBeNull();
  });
});
