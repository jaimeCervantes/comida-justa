import { expect, type Locator, type Page } from "@playwright/test";
import type { SupplyAnswer } from "~/domain/supply/vocabulary";
import es from "~/i18n/messages/es.json";

const ANSWER_LABEL: Record<SupplyAnswer, string> = {
  accepted: es.supply.answerAcceptLabel,
  rejected: es.supply.answerRejectLabel,
};

/**
 * Los puntos de venta de una tienda, `/cuenta/puntos-de-venta`.
 *
 * Los escenarios hablan de tiendas y de respuestas; dónde está cada `data-testid` se decide aquí.
 */
export class RetailersPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto("/cuenta/puntos-de-venta");
    await expect(
      this.page.getByRole("heading", {
        level: 1,
        name: es.supply.retailersHeading,
      }),
    ).toBeVisible();
  }

  /** El renglón de la solicitud de esa tienda, entre las que hay que contestar. */
  requestFrom(storeName: string): Locator {
    return this.page
      .getByTestId("supply-request-row")
      .filter({ hasText: storeName });
  }

  get needsStore(): Locator {
    return this.page.getByTestId("retailers-needs-store");
  }

  /** Las dos tarjetas: lo que hay que contestar y las tiendas que surte. */
  get sections(): Locator {
    return this.page
      .getByTestId("supply-requests")
      .or(this.page.getByTestId("retailers"));
  }

  get noRequests(): Locator {
    return this.page.getByTestId("supply-requests-empty");
  }

  /** El renglón de esa tienda, entre las que ya surte. */
  suppliedStore(storeName: string): Locator {
    return this.page.getByTestId("retailer-row").filter({ hasText: storeName });
  }

  /** Contesta la solicitud de esa tienda; espera al «listo» del servidor. */
  async answer(storeName: string, answer: SupplyAnswer): Promise<void> {
    await this.requestFrom(storeName)
      // Exacto: sin él, «Aceptar surtir a…» también encuentra «No aceptar surtir a…».
      .getByRole("button", {
        name: ANSWER_LABEL[answer].replace("{store}", storeName),
        exact: true,
      })
      .click();
    await expect(this.page.getByTestId("supply-answer-sent")).toBeVisible({
      timeout: 30_000,
    });
  }
}
