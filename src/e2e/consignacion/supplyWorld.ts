import type { Page, PlaywrightWorkerOptions } from "@playwright/test";
import { sql } from "drizzle-orm";
import type { SupplyRelationshipStatus } from "~/domain/supply/vocabulary";
import { db } from "~/infra/dataAccess/db/connection";
import { deleteTestSellerByHandle } from "../testUtils/deleteTestSeller";
import { seedStore } from "../testUtils/seedStore";
import {
  deleteTestAccount,
  seedTestAccount,
  type TestAccount,
  testAccount,
} from "../testUtils/seedTestAccount";
import { deleteSession, simulateLogin } from "../testUtils/simulateLogin";
import { testStore } from "../testUtils/testSlug";

export interface WorldStore {
  name: string;
  handle: string;
  phone: string;
  owner: TestAccount | null;
}

/** Una fila de `supply_relationships`, con las tiendas y cuentas ya por nombre. */
export interface SupplyRelationshipRow {
  supplier: string;
  retailer: string;
  status: string;
  initiatedBy: string;
  requestedBy: string | null;
  decidedBy: string | null;
}

/**
 * Las tiendas, cuentas y sesiones de un escenario de consignación, sembradas y borradas juntas.
 *
 * Ninguna es real: los escenarios dicen «Hazlo Sano» y «KAFIM», pero aquí se llaman
 * «E2E Hazlo Sano …» y cuelgan de cuentas `@example.com`. La de verdad tiene 432 productos y una
 * dueña real, y una solicitud de surtido sembrada sobre ella le llegaría a esa dueña.
 *
 * Las relaciones no se borran aparte: `supply_relationships` cae en cascada con sus tiendas.
 */
export class SupplyWorld {
  private readonly stores: WorldStore[] = [];
  private readonly sessionTokens: string[] = [];

  /**
   * Entra como el dueño de `store`, o con la cuenta de la suite —que no tiene tienda— si no se da
   * ninguna. Quien estuviera dentro sale: es la misma cookie.
   */
  async signIn(
    page: Page,
    browserName: PlaywrightWorkerOptions["browserName"],
    store?: WorldStore,
  ): Promise<void> {
    if (store && !store.owner) {
      throw new Error(
        `«${store.name}» no tiene dueño: nadie puede entrar por ella.`,
      );
    }

    const session = await simulateLogin(page, browserName, {
      email: store?.owner?.email,
    });
    this.sessionTokens.push(session.sessionToken);
  }

  /** Una tienda con dueño, o sin él si `owned` es `false`. */
  async store(
    name: string,
    { owned }: { owned: boolean },
  ): Promise<WorldStore> {
    const seeded = testStore(name);
    const owner = owned
      ? testAccount("consignacion", `E2E dueño de ${name}`)
      : null;

    if (owner) await seedTestAccount(owner);
    await seedStore(seeded, null, owner?.id ?? null);

    const store = { ...seeded, owner };
    this.stores.push(store);

    return store;
  }

  /**
   * `retailer` le pidió surtido a `supplier`, y la relación quedó en `status`. Si ya se decidió, la
   * decidió el dueño del proveedor, como en el slice 2.
   */
  async relationship(
    supplier: WorldStore,
    retailer: WorldStore,
    status: SupplyRelationshipStatus,
  ): Promise<void> {
    const decided = status !== "pending";

    await db.execute(sql`
      INSERT INTO supply_relationships
        (supplier_id, retailer_id, status, initiated_by, requested_by, decided_by, decided_at)
      SELECT s.id, r.id, ${status}, 'retailer', ${retailer.owner?.id ?? null},
             ${decided ? (supplier.owner?.id ?? null) : null},
             ${decided ? sql`now()` : sql`NULL`}
      FROM sellers s, sellers r
      WHERE s.slug = ${supplier.handle} AND r.slug = ${retailer.handle}
    `);
  }

  /** El id de la relación entre las dos, para hablarle directo al repositorio. */
  async relationshipId(
    supplier: WorldStore,
    retailer: WorldStore,
  ): Promise<string> {
    const result = await db.execute(sql`
      SELECT sr.id
      FROM supply_relationships sr
      JOIN sellers s ON s.id = sr.supplier_id
      JOIN sellers r ON r.id = sr.retailer_id
      WHERE s.slug = ${supplier.handle} AND r.slug = ${retailer.handle}
    `);
    const row = result.rows[0] as { id: string } | undefined;

    if (!row) {
      throw new Error(
        `No hay relación entre «${supplier.name}» y «${retailer.name}».`,
      );
    }

    return row.id;
  }

  async readRelationship(
    supplier: WorldStore,
    retailer: WorldStore,
  ): Promise<SupplyRelationshipRow | null> {
    const result = await db.execute(sql`
      SELECT s.name AS supplier, r.name AS retailer, sr.status,
             sr.initiated_by AS "initiatedBy", sr.requested_by AS "requestedBy",
             sr.decided_by AS "decidedBy"
      FROM supply_relationships sr
      JOIN sellers s ON s.id = sr.supplier_id
      JOIN sellers r ON r.id = sr.retailer_id
      WHERE s.slug = ${supplier.handle} AND r.slug = ${retailer.handle}
    `);

    return (result.rows[0] as unknown as SupplyRelationshipRow) ?? null;
  }

  async clear(): Promise<void> {
    for (const token of this.sessionTokens.splice(0)) {
      await deleteSession(token);
    }
    for (const store of this.stores.splice(0)) {
      await deleteTestSellerByHandle(store.handle);
      if (store.owner) await deleteTestAccount(store.owner);
    }
  }
}
