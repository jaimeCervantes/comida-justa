import { expect, type Locator, type Page } from "@playwright/test";
import es from "~/i18n/messages/es.json";

/**
 * Los proveedores de una tienda, `/cuenta/proveedores`.
 *
 * Los escenarios hablan de tiendas y de estados; dónde está cada `data-testid` se decide aquí.
 */
export class SuppliersPage {
  constructor(private readonly page: Page) {}

  /** Espera al título, que está con tienda y sin ella. */
  async open(): Promise<void> {
    await this.page.goto("/cuenta/proveedores");
    await expect(
      this.page.getByRole("heading", {
        level: 1,
        name: es.supply.suppliersHeading,
      }),
    ).toBeVisible();
  }

  /** «Pedir surtido»: la tarjeta entera, con su lista y su botón. */
  get requestSection(): Locator {
    return this.page.getByTestId("supply-request");
  }

  get needsStore(): Locator {
    return this.page.getByTestId("suppliers-needs-store");
  }

  private get storeSelect(): Locator {
    return this.page.getByTestId("supply-request-store");
  }

  /** Las tiendas que ofrece «Pedir surtido», sin la opción de «Elige una tienda». */
  async storesOffered(): Promise<string[]> {
    return this.storeSelect.locator("option:not([value=''])").allInnerTexts();
  }

  /** Elige la tienda y pide surtido; espera al «listo» del servidor. */
  async requestSupplyFrom(storeName: string): Promise<void> {
    await this.storeSelect.selectOption({ label: storeName });
    await this.page.getByTestId("supply-request-submit").click();
    await expect(this.page.getByTestId("supply-request-sent")).toBeVisible({
      timeout: 30_000,
    });
  }

  /** El renglón de ese proveedor, con su estado y lo que se pueda hacer con él. */
  rowOf(storeName: string): Locator {
    return this.page.getByTestId("supplier-row").filter({ hasText: storeName });
  }

  /** El estado que dice el renglón de ese proveedor. */
  statusOf(storeName: string): Locator {
    return this.rowOf(storeName).getByTestId("supplier-status");
  }
}
