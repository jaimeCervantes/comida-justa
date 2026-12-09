import { beforeEach, describe, expect, it, vi } from "vitest";
import { InMemorySupplyRelationships } from "~/use_cases/supply/__fixtures__/inMemorySupplyRelationships";
import {
  ALL_STORES,
  DUENA_HAZLO_SANO,
  DUENO_KAFIM,
  HAZLO_SANO,
  KAFIM,
  relationshipBetween,
} from "~/use_cases/supply/__fixtures__/stores";

const { readViewerId, revalidateLocalizedPath, repository } = vi.hoisted(
  () => ({
    readViewerId: vi.fn(),
    revalidateLocalizedPath: vi.fn(),
    repository: { current: null as unknown },
  }),
);

vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));
vi.mock("~/infra/auth/readViewerId", () => ({ readViewerId }));
vi.mock("~/infra/auth/redirectToSignIn", () => ({
  redirectToSignIn: vi.fn(() => {
    throw new Error("redirect");
  }),
}));
vi.mock("~/i18n/revalidateLocalizedPath", () => ({ revalidateLocalizedPath }));
vi.mock("~/infra/dataAccess/supply/factory", () => ({
  createSupplyRelationshipRepository: () => repository.current,
}));

import { answerSupply } from "./actions";

const PEDIDA = relationshipBetween(KAFIM, HAZLO_SANO, "pending");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();

  for (const [key, value] of Object.entries(fields)) data.append(key, value);

  return data;
}

describe("answerSupply", () => {
  let supply: InMemorySupplyRelationships;

  beforeEach(() => {
    vi.clearAllMocks();
    supply = new InMemorySupplyRelationships(ALL_STORES, [PEDIDA]);
    repository.current = supply;
  });

  it("sin sesión, manda a identificarse y no contesta nada", async () => {
    readViewerId.mockResolvedValue(null);

    await expect(
      answerSupply({}, form({ relationshipId: PEDIDA.id, answer: "accepted" })),
    ).rejects.toThrow("redirect");
    expect(supply.relationships).toEqual([PEDIDA]);
  });

  it("contesta a nombre de la sesión, aunque el formulario traiga otra cuenta", async () => {
    readViewerId.mockResolvedValue(DUENO_KAFIM);

    const state = await answerSupply(
      {},
      form({
        relationshipId: PEDIDA.id,
        answer: "accepted",
        userId: DUENA_HAZLO_SANO,
      }),
    );

    expect(state).toEqual({ answered: "accepted" });
    expect(supply.relationships).toEqual([
      { ...PEDIDA, status: "accepted", decidedBy: DUENO_KAFIM },
    ]);
  });

  it("un rechazo vuelve como motivo, y la lista se revalida igual", async () => {
    readViewerId.mockResolvedValue(DUENA_HAZLO_SANO);

    const state = await answerSupply(
      {},
      form({ relationshipId: PEDIDA.id, answer: "accepted" }),
    );

    expect(state).toEqual({ rejection: "own-request" });
    expect(revalidateLocalizedPath).toHaveBeenCalledWith(
      "/cuenta/puntos-de-venta",
    );
    expect(supply.relationships).toEqual([PEDIDA]);
  });
});
