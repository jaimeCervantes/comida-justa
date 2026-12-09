import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  SupplyRelationshipStatus,
  SupplySide,
} from "~/domain/supply/vocabulary";
import { users } from "./auth";
import { sellers } from "./sellers";

/**
 * Una tienda le surte a otra. Espejo de la tabla que crea la migración `0066_2026_12_08` del
 * backend Python; aquí solo se lee y se escribe, nunca se genera con `drizzle-kit`.
 *
 * La empieza cualquiera de las dos y la contesta la otra (`initiated_by`). Aceptada, es el permiso
 * para todo lo demás de `docs/features/commerce/033-2026-12-02-entregas-en-consignacion.md`.
 *
 * **Es de las tiendas, no de las personas.** Si se borra una de las dos tiendas se va con ella; si
 * se borra la cuenta que la pidió o la contestó, se queda y solo pierde el dato de quién.
 *
 * El `UNIQUE` de par es el que convierte mandarla dos veces en un `ON CONFLICT DO NOTHING`: una
 * solicitud rechazada no se duplica, se reabre sobre la misma fila.
 */
export const supplyRelationships = pgTable(
  "supply_relationships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "cascade" }),
    retailerId: uuid("retailer_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "cascade" }),
    status: text("status")
      .$type<SupplyRelationshipStatus>()
      .notNull()
      .default("pending"),
    initiatedBy: text("initiated_by").$type<SupplySide>().notNull(),
    requestedBy: text("requested_by").references(() => users.id, {
      onDelete: "set null",
    }),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    decidedBy: text("decided_by").references(() => users.id, {
      onDelete: "set null",
    }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (table) => [
    unique("supply_relationships_one_per_pair").on(
      table.supplierId,
      table.retailerId,
    ),
    index("ix_supply_relationships_retailer_id").on(table.retailerId),
    check(
      "supply_relationships_not_own_store",
      sql`${table.supplierId} <> ${table.retailerId}`,
    ),
    check(
      "supply_relationships_decided_has_date",
      sql`(${table.status} = 'pending') = (${table.decidedAt} IS NULL)`,
    ),
  ],
);
