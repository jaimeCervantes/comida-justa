import { describe, expect, it } from "vitest";
import {
  decideSupplyRequest,
  type ExistingSupplyRelationship,
  type SupplyRequestDecision,
  type SupplyStore,
} from "./supplyRequest";

const hazloSano: SupplyStore = { id: "hazlo-sano", ownerId: "duena" };
const kafim: SupplyStore = { id: "kafim", ownerId: "dueno-kafim" };
const panaderiaSinDueno: SupplyStore = { id: "panaderia", ownerId: null };

function relationship(
  status: ExistingSupplyRelationship["status"],
): ExistingSupplyRelationship {
  return { id: "relacion-1", status };
}

describe("decideSupplyRequest", () => {
  it.each<
    [
      string,
      SupplyStore | null,
      SupplyStore | null,
      ExistingSupplyRelationship | null,
      SupplyRequestDecision,
    ]
  >([
    [
      "sin relación, queda pendiente",
      hazloSano,
      kafim,
      null,
      { ok: true, action: "create" },
    ],
    [
      "rechazada, vuelve a quedar pendiente sobre la misma fila",
      hazloSano,
      kafim,
      relationship("rejected"),
      { ok: true, action: "reopen", relationshipId: "relacion-1" },
    ],
    [
      "una tienda no se surte sola",
      hazloSano,
      hazloSano,
      null,
      { ok: false, reason: "own-store" },
    ],
    [
      "una tienda sin dueño no tiene quién conteste",
      hazloSano,
      panaderiaSinDueno,
      null,
      { ok: false, reason: "no-owner" },
    ],
    [
      "ya hay una solicitud entre las dos",
      hazloSano,
      kafim,
      relationship("pending"),
      { ok: false, reason: "already-pending" },
    ],
    [
      "ya la surte",
      hazloSano,
      kafim,
      relationship("accepted"),
      { ok: false, reason: "already-supplying" },
    ],
    [
      "la tienda ya no existe",
      hazloSano,
      null,
      null,
      { ok: false, reason: "store-not-found" },
    ],
    [
      "quien pide no tiene tienda",
      null,
      kafim,
      null,
      { ok: false, reason: "no-store" },
    ],
  ])("%s", (_case, requester, counterpart, existing, expected) => {
    expect(decideSupplyRequest({ requester, counterpart, existing })).toEqual(
      expected,
    );
  });
});
