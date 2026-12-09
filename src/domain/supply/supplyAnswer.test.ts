import { describe, expect, it } from "vitest";
import {
  decideSupplyAnswer,
  type SupplyAnswerDecision,
  type SupplyRelationship,
} from "./supplyAnswer";
import type { SupplyStore } from "./supplyRequest";

const KAFIM: SupplyStore = { id: "kafim", ownerId: "dueno-kafim" };
const HAZLO_SANO: SupplyStore = {
  id: "hazlo-sano",
  ownerId: "duena-hazlo-sano",
};
const CAFE_DE_ALTURA: SupplyStore = {
  id: "cafe-de-altura",
  ownerId: "dueno-cafe",
};

function between(
  status: SupplyRelationship["status"],
  initiatedBy: SupplyRelationship["initiatedBy"],
): SupplyRelationship {
  return {
    id: "relacion",
    supplierId: KAFIM.id,
    retailerId: HAZLO_SANO.id,
    status,
    initiatedBy,
  };
}

/** La corrida de escritorio del `Scenario Outline` «Quién puede contestar una solicitud». */
describe("decideSupplyAnswer", () => {
  it.each<{
    caso: string;
    answerer: SupplyStore | null;
    relationship: SupplyRelationship | null;
    expected: SupplyAnswerDecision;
  }>([
    {
      caso: "el proveedor contesta lo que le pidió la tienda",
      answerer: KAFIM,
      relationship: between("pending", "retailer"),
      expected: { ok: true },
    },
    {
      caso: "la tienda contesta lo que le ofreció el proveedor",
      answerer: HAZLO_SANO,
      relationship: between("pending", "supplier"),
      expected: { ok: true },
    },
    {
      caso: "quien la pidió no la contesta",
      answerer: HAZLO_SANO,
      relationship: between("pending", "retailer"),
      expected: { ok: false, reason: "own-request" },
    },
    {
      caso: "quien la ofreció no la contesta",
      answerer: KAFIM,
      relationship: between("pending", "supplier"),
      expected: { ok: false, reason: "own-request" },
    },
    {
      caso: "una aceptada ya se contestó",
      answerer: KAFIM,
      relationship: between("accepted", "retailer"),
      expected: { ok: false, reason: "already-answered" },
    },
    {
      caso: "una no aceptada ya se contestó",
      answerer: KAFIM,
      relationship: between("rejected", "retailer"),
      expected: { ok: false, reason: "already-answered" },
    },
    {
      caso: "una tienda ajena no la ve: no existe",
      answerer: CAFE_DE_ALTURA,
      relationship: between("pending", "retailer"),
      expected: { ok: false, reason: "request-not-found" },
    },
    {
      caso: "una solicitud borrada no existe",
      answerer: KAFIM,
      relationship: null,
      expected: { ok: false, reason: "request-not-found" },
    },
    {
      caso: "sin tienda no hay de parte de quién contestar",
      answerer: null,
      relationship: between("pending", "retailer"),
      expected: { ok: false, reason: "no-store" },
    },
  ])("$caso", ({ answerer, relationship, expected }) => {
    expect(decideSupplyAnswer({ answerer, relationship })).toEqual(expected);
  });
});
