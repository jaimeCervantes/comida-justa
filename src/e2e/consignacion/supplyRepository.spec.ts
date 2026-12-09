import { expect, test } from "@playwright/test";
import { PostgresSupplyRelationshipRepository } from "~/infra/dataAccess/supply/PostgresSupplyRelationshipRepository";
import { SupplyWorld, type WorldStore } from "./supplyWorld";

/**
 * Lo que solo la base puede asegurar al contestar una solicitud: el `UPDATE` condicional de
 * `answerRequest`.
 *
 * No es un escenario del `.feature` sino una prueba de integración del repositorio. Va con
 * Playwright porque es lo que aquí ya habla con la base compartida y limpia lo que siembra. Las
 * pruebas de `AnswerSupplyUseCase` usan un doble en memoria que repite estas condiciones; esto es lo
 * que ata ese doble a Postgres. Sin `status = 'pending'`, dos pestañas contestarían a la vez y la
 * segunda pisaría la primera; sin `initiated_by`, en una carrera alguien aceptaría lo que mandó él.
 */
test.describe("La base no deja contestar dos veces ni contestar lo propio", () => {
  const world = new SupplyWorld();
  const repository = new PostgresSupplyRelationshipRepository();

  test.afterEach(async () => {
    await world.clear();
  });

  /** «Hazlo Sano» le pidió surtido a «KAFIM»; devuelve las dos tiendas y el id de la solicitud. */
  async function pendingRequest(): Promise<{
    hazloSano: WorldStore;
    kafim: WorldStore;
    id: string;
  }> {
    const hazloSano = await world.store("Hazlo Sano", { owned: true });
    const kafim = await world.store("KAFIM", { owned: true });
    await world.relationship(kafim, hazloSano, "pending");

    return {
      hazloSano,
      kafim,
      id: await world.relationshipId(kafim, hazloSano),
    };
  }

  test("la segunda respuesta no pisa la primera", async () => {
    const { hazloSano, kafim, id } = await pendingRequest();
    const decidedBy = kafim.owner?.id ?? "";

    const first = await repository.answerRequest(
      { id, initiatedBy: "retailer" },
      { status: "accepted", decidedBy },
    );
    const second = await repository.answerRequest(
      { id, initiatedBy: "retailer" },
      { status: "rejected", decidedBy },
    );

    expect([first, second]).toEqual([true, false]);
    expect(await world.readRelationship(kafim, hazloSano)).toMatchObject({
      status: "accepted",
      decidedBy,
    });
  });

  test("no contesta una solicitud que ya no la empezó el mismo lado", async () => {
    const { hazloSano, kafim, id } = await pendingRequest();

    const written = await repository.answerRequest(
      { id, initiatedBy: "supplier" },
      { status: "accepted", decidedBy: hazloSano.owner?.id ?? "" },
    );

    expect(written).toBe(false);
    expect(await world.readRelationship(kafim, hazloSano)).toMatchObject({
      status: "pending",
      decidedBy: null,
    });
  });

  test("un id sin forma de uuid no llega a la base: no existe", async () => {
    expect(await repository.findRelationshipById("no-es-un-id")).toBeNull();
  });
});
