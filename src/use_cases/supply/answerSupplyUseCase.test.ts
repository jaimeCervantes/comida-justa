import { describe, expect, it } from "vitest";
import {
  InMemorySupplyRelationships,
  type StoredSupplyRelationship,
} from "./__fixtures__/inMemorySupplyRelationships";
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
import AnswerSupplyUseCase, {
  type AnswerSupplyRejection,
} from "./answerSupplyUseCase";

const PEDIDA_POR_HAZLO_SANO = relationshipBetween(KAFIM, HAZLO_SANO, "pending");

/** Escenario «Quién puede contestar una solicitud» de `consignacion.feature`, slice 2. */
describe("AnswerSupplyUseCase", () => {
  describe("aceptados", () => {
    it("el proveedor acepta: KAFIM surte a Hazlo Sano, decidido por su dueño", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [
        PEDIDA_POR_HAZLO_SANO,
      ]);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENO_KAFIM,
        relationshipId: PEDIDA_POR_HAZLO_SANO.id,
        answer: "accepted",
      });

      expect(result).toEqual({ ok: true, answer: "accepted" });
      expect(supply.relationships).toEqual([
        {
          ...PEDIDA_POR_HAZLO_SANO,
          status: "accepted",
          decidedBy: DUENO_KAFIM,
        },
      ]);
    });

    it("el proveedor no acepta: queda no aceptada, decidido por su dueño", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [
        PEDIDA_POR_HAZLO_SANO,
      ]);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENO_KAFIM,
        relationshipId: PEDIDA_POR_HAZLO_SANO.id,
        answer: "rejected",
      });

      expect(result).toEqual({ ok: true, answer: "rejected" });
      expect(supply.relationships).toEqual([
        {
          ...PEDIDA_POR_HAZLO_SANO,
          status: "rejected",
          decidedBy: DUENO_KAFIM,
        },
      ]);
    });

    it("la tienda acepta lo que le ofreció el proveedor: la regla sirve a los dos lados", async () => {
      const offered = relationshipBetween(
        KAFIM,
        HAZLO_SANO,
        "pending",
        "supplier",
      );
      const supply = new InMemorySupplyRelationships(ALL_STORES, [offered]);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENA_HAZLO_SANO,
        relationshipId: offered.id,
        answer: "accepted",
      });

      expect(result).toEqual({ ok: true, answer: "accepted" });
      expect(supply.relationships).toEqual([
        { ...offered, status: "accepted", decidedBy: DUENA_HAZLO_SANO },
      ]);
    });
  });

  describe("rechazados — nada se escribe", () => {
    it.each<
      [
        string,
        string,
        StoredSupplyRelationship,
        string,
        string,
        AnswerSupplyRejection,
      ]
    >([
      [
        "quien la pidió no la contesta",
        DUENA_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO.id,
        "accepted",
        "own-request",
      ],
      [
        "una aceptada ya se contestó",
        DUENO_KAFIM,
        relationshipBetween(KAFIM, HAZLO_SANO, "accepted"),
        PEDIDA_POR_HAZLO_SANO.id,
        "rejected",
        "already-answered",
      ],
      [
        "una no aceptada ya se contestó",
        DUENO_KAFIM,
        relationshipBetween(KAFIM, HAZLO_SANO, "rejected"),
        PEDIDA_POR_HAZLO_SANO.id,
        "accepted",
        "already-answered",
      ],
      [
        "a una tienda ajena no se le dice que existe",
        CAFE_DE_ALTURA.ownerId ?? "",
        PEDIDA_POR_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO.id,
        "accepted",
        "request-not-found",
      ],
      [
        "una solicitud borrada no existe",
        DUENO_KAFIM,
        PEDIDA_POR_HAZLO_SANO,
        "relacion-borrada",
        "accepted",
        "request-not-found",
      ],
      [
        "sin tienda no hay de parte de quién contestar",
        CUENTA_SIN_TIENDA,
        PEDIDA_POR_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO.id,
        "accepted",
        "no-store",
      ],
      [
        "una respuesta que no existe",
        DUENO_KAFIM,
        PEDIDA_POR_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO.id,
        "quizá",
        "unknown-answer",
      ],
      [
        "«pending» no es una respuesta: no se deshace lo contestado",
        DUENO_KAFIM,
        PEDIDA_POR_HAZLO_SANO,
        PEDIDA_POR_HAZLO_SANO.id,
        "pending",
        "unknown-answer",
      ],
    ])("%s", async (_caso, userId, stored, relationshipId, answer, reason) => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [stored]);
      const before = structuredClone(supply.relationships);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId,
        relationshipId,
        answer,
      });

      expect(result).toEqual({ ok: false, reason });
      expect(supply.relationships).toEqual(before);
    });
  });

  describe("si otra escritura llega primero", () => {
    it("un doble clic: la segunda respuesta dice que ya se contestó y no pisa la primera", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [
        PEDIDA_POR_HAZLO_SANO,
      ]);
      const accepted = {
        ...PEDIDA_POR_HAZLO_SANO,
        status: "accepted" as const,
        decidedBy: DUENO_KAFIM,
      };
      supply.loseNextWriteTo(accepted);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENO_KAFIM,
        relationshipId: PEDIDA_POR_HAZLO_SANO.id,
        answer: "rejected",
      });

      expect(result).toEqual({ ok: false, reason: "already-answered" });
      expect(supply.relationships).toEqual([accepted]);
    });

    it("una de las tiendas se borró a media respuesta: dice que ya no existe, no que se contestó", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [
        PEDIDA_POR_HAZLO_SANO,
      ]);
      supply.deleteBeforeNextWrite(PEDIDA_POR_HAZLO_SANO.id);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENO_KAFIM,
        relationshipId: PEDIDA_POR_HAZLO_SANO.id,
        answer: "accepted",
      });

      expect(result).toEqual({ ok: false, reason: "request-not-found" });
      expect(supply.relationships).toEqual([]);
    });

    it("se rechazó y la reabrió el otro lado: dice que ahora la mandó su tienda", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, [
        PEDIDA_POR_HAZLO_SANO,
      ]);
      // KAFIM no aceptó en otra pestaña y luego le ofreció surtir él: ahora contesta Hazlo Sano.
      const reopenedByKafim = relationshipBetween(
        KAFIM,
        HAZLO_SANO,
        "pending",
        "supplier",
      );
      supply.loseNextWriteTo(reopenedByKafim);

      const result = await new AnswerSupplyUseCase(supply).execute({
        userId: DUENO_KAFIM,
        relationshipId: PEDIDA_POR_HAZLO_SANO.id,
        answer: "accepted",
      });

      expect(result).toEqual({ ok: false, reason: "own-request" });
      expect(supply.relationships).toEqual([reopenedByKafim]);
    });
  });
});
