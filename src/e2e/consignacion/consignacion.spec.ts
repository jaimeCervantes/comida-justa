import { expect, test } from "@playwright/test";
import es from "~/i18n/messages/es.json";
import { RetailersPage } from "./RetailersPage";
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

/** La misma fila, ya contestada por el dueño del proveedor. */
function answeredRequest(
  supplier: WorldStore,
  retailer: WorldStore,
  status: "accepted" | "rejected",
): SupplyRelationshipRow {
  return {
    ...pendingRequest(supplier, retailer),
    status,
    decidedBy: supplier.owner?.id ?? null,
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

  test.afterEach(async () => {
    await world.clear();
  });

  /** «Hazlo Sano», con su dueña ya dentro de su cuenta. */
  async function signInAsHazloSano(
    page: import("@playwright/test").Page,
    browserName: import("@playwright/test").PlaywrightWorkerOptions["browserName"],
  ): Promise<WorldStore> {
    const hazloSano = await world.store("Hazlo Sano", { owned: true });
    await world.signIn(page, browserName, hazloSano);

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
    await world.signIn(page, browserName);
    const suppliers = new SuppliersPage(page);

    await suppliers.open();

    await expect(suppliers.needsStore).toHaveText(es.supply.needsStore);
    await expect(suppliers.requestSection).toHaveCount(0);
  });
});

/**
 * Los escenarios `@slice-2`: el proveedor acepta o no. Cada uno entra con dos cuentas, una tras
 * otra: el dueño de «KAFIM» contesta, y la dueña de «Hazlo Sano» ve la respuesta en sus proveedores.
 *
 * El `Scenario Outline` de quién puede contestar lo cubren las pruebas de `AnswerSupplyUseCase`
 * (`@component`).
 */
test.describe("El proveedor acepta o no", () => {
  const world = new SupplyWorld();

  test.afterEach(async () => {
    await world.clear();
  });

  /** «Hazlo Sano» le pidió surtido a «KAFIM», y nadie ha contestado. */
  async function hazloSanoAskedKafim(): Promise<{
    hazloSano: WorldStore;
    kafim: WorldStore;
  }> {
    const hazloSano = await world.store("Hazlo Sano", { owned: true });
    const kafim = await world.store("KAFIM", { owned: true });
    await world.relationship(kafim, hazloSano, "pending");

    return { hazloSano, kafim };
  }

  test("El proveedor acepta surtir a una tienda", async ({
    page,
    browserName,
  }) => {
    const { hazloSano, kafim } = await hazloSanoAskedKafim();
    const retailers = new RetailersPage(page);

    await world.signIn(page, browserName, kafim);
    await retailers.open();
    await retailers.answer(hazloSano.name, "accepted");

    // Sin recargar: la acción revalida, y el renglón se muda de lista en la misma pantalla.
    await expect(retailers.requestFrom(hazloSano.name)).toHaveCount(0);
    await expect(retailers.suppliedStore(hazloSano.name)).toBeVisible();

    await retailers.open();
    await expect(retailers.suppliedStore(hazloSano.name)).toBeVisible();
    await expect(retailers.requestFrom(hazloSano.name)).toHaveCount(0);
    expect(await world.readRelationship(kafim, hazloSano)).toEqual(
      answeredRequest(kafim, hazloSano, "accepted"),
    );

    await world.signIn(page, browserName, hazloSano);
    const suppliers = new SuppliersPage(page);
    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusAccepted,
    );
  });

  test("El proveedor no acepta", async ({ page, browserName }) => {
    const { hazloSano, kafim } = await hazloSanoAskedKafim();
    const retailers = new RetailersPage(page);

    await world.signIn(page, browserName, kafim);
    await retailers.open();
    await retailers.answer(hazloSano.name, "rejected");
    await expect(retailers.requestFrom(hazloSano.name)).toHaveCount(0);

    await retailers.open();
    await expect(retailers.requestFrom(hazloSano.name)).toHaveCount(0);
    await expect(retailers.suppliedStore(hazloSano.name)).toHaveCount(0);
    expect(await world.readRelationship(kafim, hazloSano)).toEqual(
      answeredRequest(kafim, hazloSano, "rejected"),
    );

    await world.signIn(page, browserName, hazloSano);
    const suppliers = new SuppliersPage(page);
    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusRejected,
    );
  });

  test("Quien pidió no contesta su propia solicitud", async ({
    page,
    browserName,
  }) => {
    const { hazloSano, kafim } = await hazloSanoAskedKafim();

    await world.signIn(page, browserName, hazloSano);
    const retailers = new RetailersPage(page);
    await retailers.open();

    await expect(retailers.noRequests).toHaveText(es.supply.requestsEmpty);

    const suppliers = new SuppliersPage(page);
    await suppliers.open();
    await expect(suppliers.statusOf(kafim.name)).toHaveText(
      es.supply.statusPending,
    );
    await expect(suppliers.rowOf(kafim.name).getByRole("button")).toHaveCount(
      0,
    );
    expect(await world.readRelationship(kafim, hazloSano)).toEqual(
      pendingRequest(kafim, hazloSano),
    );
  });

  test("Sin tienda no hay qué surtir", async ({ page, browserName }) => {
    // La cuenta de la suite no tiene tienda: es el caso tal cual, sin sembrar nada.
    await world.signIn(page, browserName);
    const retailers = new RetailersPage(page);

    await retailers.open();

    await expect(retailers.needsStore).toHaveText(
      es.supply.retailersNeedsStore,
    );
    await expect(retailers.sections).toHaveCount(0);
  });
});
