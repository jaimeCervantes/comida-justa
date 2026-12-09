import { describe, expect, it } from "vitest";
import type { SupplyRequestRejection } from "~/domain/supply/supplyRequest";
import {
  InMemorySupplyRelationships,
  type StoredSupplyRelationship,
} from "./__fixtures__/inMemorySupplyRelationships";
import {
  ALL_STORES,
  CUENTA_SIN_TIENDA,
  DUENA_HAZLO_SANO,
  HAZLO_SANO,
  KAFIM,
  PANADERIA_DE_LA_ESQUINA,
  relationshipBetween,
} from "./__fixtures__/stores";
import RequestSupplyUseCase from "./requestSupplyUseCase";

/** Escenario «A quién se le puede pedir surtido» de `consignacion.feature`, slice 1. */
describe("RequestSupplyUseCase", () => {
  describe("aceptados", () => {
    it("sin relación, queda pendiente, empezada por la tienda y a nombre de su dueña", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES);

      const result = await new RequestSupplyUseCase(supply).execute({
        userId: DUENA_HAZLO_SANO,
        supplierId: KAFIM.id,
      });

      expect(result).toEqual({ ok: true });
      expect(supply.relationships).toEqual([
        expect.objectContaining({
          supplierId: KAFIM.id,
          retailerId: HAZLO_SANO.id,
          status: "pending",
          initiatedBy: "retailer",
          requestedBy: DUENA_HAZLO_SANO,
          decidedBy: null,
        }),
      ]);
    });

    it("rechazada, vuelve a quedar pendiente sobre la misma relación y sin decisión", async () => {
      const rejected = relationshipBetween(KAFIM, HAZLO_SANO, "rejected");
      const supply = new InMemorySupplyRelationships(ALL_STORES, [rejected]);

      const result = await new RequestSupplyUseCase(supply).execute({
        userId: DUENA_HAZLO_SANO,
        supplierId: KAFIM.id,
      });

      expect(result).toEqual({ ok: true });
      expect(supply.relationships).toEqual([
        expect.objectContaining({
          id: rejected.id,
          status: "pending",
          requestedBy: DUENA_HAZLO_SANO,
          decidedBy: null,
        }),
      ]);
    });
  });

  describe("rechazados — nada se escribe", () => {
    it.each<
      [
        string,
        string,
        string,
        StoredSupplyRelationship[],
        SupplyRequestRejection,
      ]
    >([
      [
        "una tienda no se surte sola",
        DUENA_HAZLO_SANO,
        HAZLO_SANO.id,
        [],
        "own-store",
      ],
      [
        "una tienda sin dueño no tiene quién conteste",
        DUENA_HAZLO_SANO,
        PANADERIA_DE_LA_ESQUINA.id,
        [],
        "no-owner",
      ],
      [
        "ya hay una solicitud que empezó la tienda",
        DUENA_HAZLO_SANO,
        KAFIM.id,
        [relationshipBetween(KAFIM, HAZLO_SANO, "pending")],
        "already-pending",
      ],
      [
        "ya hay una solicitud que empezó el proveedor",
        DUENA_HAZLO_SANO,
        KAFIM.id,
        [relationshipBetween(KAFIM, HAZLO_SANO, "pending", "supplier")],
        "already-pending",
      ],
      [
        "ya la surte",
        DUENA_HAZLO_SANO,
        KAFIM.id,
        [relationshipBetween(KAFIM, HAZLO_SANO, "accepted")],
        "already-supplying",
      ],
      [
        "la tienda ya no existe",
        DUENA_HAZLO_SANO,
        "tienda-borrada",
        [],
        "store-not-found",
      ],
      [
        "el formulario llegó sin tienda",
        DUENA_HAZLO_SANO,
        "",
        [],
        "store-not-found",
      ],
      [
        "una cuenta sin tienda no tiene a quién surtirle",
        CUENTA_SIN_TIENDA,
        KAFIM.id,
        [],
        "no-store",
      ],
    ])("%s", async (_case, userId, supplierId, before, reason) => {
      const supply = new InMemorySupplyRelationships(ALL_STORES, before);

      const result = await new RequestSupplyUseCase(supply).execute({
        userId,
        supplierId,
      });

      expect(result).toEqual({ ok: false, reason });
      expect(supply.relationships).toEqual(before);
    });
  });

  describe("si otra solicitud entre las dos se escribe primero", () => {
    it("al crear, dice que ya hay una solicitud y no duplica", async () => {
      const supply = new InMemorySupplyRelationships(ALL_STORES);
      const offer = relationshipBetween(
        KAFIM,
        HAZLO_SANO,
        "pending",
        "supplier",
      );
      supply.loseNextWriteTo(offer);

      const result = await new RequestSupplyUseCase(supply).execute({
        userId: DUENA_HAZLO_SANO,
        supplierId: KAFIM.id,
      });

      expect(result).toEqual({ ok: false, reason: "already-pending" });
      expect(supply.relationships).toEqual([offer]);
    });

    it("al reabrir, dice que ya hay una solicitud y no la pisa", async () => {
      const rejected = relationshipBetween(KAFIM, HAZLO_SANO, "rejected");
      const supply = new InMemorySupplyRelationships(ALL_STORES, [rejected]);
      const offer = { ...rejected, status: "pending" as const };
      supply.loseNextWriteTo(offer);

      const result = await new RequestSupplyUseCase(supply).execute({
        userId: DUENA_HAZLO_SANO,
        supplierId: KAFIM.id,
      });

      expect(result).toEqual({ ok: false, reason: "already-pending" });
      expect(supply.relationships).toEqual([offer]);
    });
  });
});
