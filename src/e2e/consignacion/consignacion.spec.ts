import { expect, test } from "@playwright/test";
import es from "~/i18n/messages/es.json";
import {
  type DbSession,
  deleteSession,
  simulateLogin,
} from "../testUtils/simulateLogin";
import { SuppliersPage } from "./SuppliersPage";
import {
  type SupplyRelationshipRow,
  SupplyWorld,
  type WorldStore,
} from "./supplyWorld";

/** La fila que deja pedirle surtido a `supplier`: la tabla del primer escenario. */
function pendingRequest(
  supplier: WorldStore,
  retailer: WorldStore,
): SupplyRelationshipRow {
  return {
    supplier: supplier.name,
    retailer: retailer.name,
    status: "pending",
    initiatedBy: "retailer",
    requestedBy: retailer.owner?.id ?? null,
    decidedBy: null,
  };
}

/**
 * Los escenarios `@slice-1` de `consignacion.feature`: la tienda le pide a otra que la surta.
 *
 * El `Scenario Outline` de a quién se le puede pedir lo cubren las pruebas de
 * `RequestSupplyUseCase` (`@component`): aquí va solo lo que se ve en el navegador.
 */
test.describe("Le pido a otra tienda que me surta", () => {
  const world = new SupplyWorld();
  let session: DbSession | null = null;

  test.afterEach(async () => {
    if (session) await deleteSession(session.sessionToken);
    session = null;
    await world.clear();
  });

  /** «Hazlo Sano», con su dueña ya dentro de su cuenta. */
  async function signInAsHazloSano(
    page: import("@playwright/test").Page,
    browserName: Parameters<typeof simulateLogin>[1],
  ): Promise<WorldStore> {
    const hazloSano = await world.store("Hazlo Sano", { owned: true });
    session = await simulateLogin(page, browserName, {
      email: hazloSano.owner?.email,
    });

    return hazloSano;
  }

  test("Le pido a KAFIM que me surta", async ({ page, browserName }) => {
    const hazloSano = await signInAsHazloSano(page, browserName);
    const kafim = await world.store("KAFIM", { owned: true });
    const suppliers = new SuppliersPage(page);

    await suppliers.open();
    await suppliers.requestSupplyFrom(kafim.name);

    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusPending,
    );
    expect(await world.readRelationship(kafim, hazloSano)).toEqual(
      pendingRequest(kafim, hazloSano),
    );
  });

  test("Solo se ofrecen las tiendas a las que se les puede pedir", async ({
    page,
    browserName,
  }) => {
    const hazloSano = await signInAsHazloSano(page, browserName);
    const kafim = await world.store("KAFIM", { owned: true });
    const cafeDeAltura = await world.store("Café de Altura", { owned: true });
    const panaderia = await world.store("Panadería de la esquina", {
      owned: false,
    });
    await world.relationship(cafeDeAltura, hazloSano, "pending");
    const suppliers = new SuppliersPage(page);

    await suppliers.open();
    const offered = await suppliers.storesOffered();

    expect(offered).toContain(kafim.name);
    expect(offered).not.toContain(hazloSano.name);
    expect(offered).not.toContain(panaderia.name);
    expect(offered).not.toContain(cafeDeAltura.name);
  });

  test("Vuelvo a pedir surtido a quien no aceptó", async ({
    page,
    browserName,
  }) => {
    const hazloSano = await signInAsHazloSano(page, browserName);
    const kafim = await world.store("KAFIM", { owned: true });
    await world.relationship(kafim, hazloSano, "rejected");
    const suppliers = new SuppliersPage(page);

    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusRejected,
    );
    await suppliers.requestSupplyFrom(kafim.name);

    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusPending,
    );
    // La misma fila, sin la decisión de KAFIM: si quedara, la relación diría que ya contestó.
    expect(await world.readRelationship(kafim, hazloSano)).toEqual(
      pendingRequest(kafim, hazloSano),
    );
  });

  test("Sin tienda no hay a quién surtirle", async ({ page, browserName }) => {
    // La cuenta de la suite no tiene tienda: es el caso tal cual, sin sembrar nada.
    session = await simulateLogin(page, browserName);
    const suppliers = new SuppliersPage(page);

    await suppliers.open();

    await expect(suppliers.needsStore).toHaveText(es.supply.needsStore);
    await expect(suppliers.requestSection).toHaveCount(0);
  });
});
