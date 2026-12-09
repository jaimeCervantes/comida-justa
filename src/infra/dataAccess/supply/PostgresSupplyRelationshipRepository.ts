import { and, asc, eq, sql } from "drizzle-orm";
import type {
  NamedSupplyStore,
  RetailerEntry,
  SupplierEntry,
  SupplyAnswerWrite,
  SupplyPair,
  SupplyRelationshipRepository,
  SupplyRequestWrite,
} from "~/domain/supply/ports";
import type { SupplyRelationship } from "~/domain/supply/supplyAnswer";
import type {
  ExistingSupplyRelationship,
  SupplyStore,
} from "~/domain/supply/supplyRequest";
import { db } from "~/infra/dataAccess/db/connection";
import { sellers } from "~/infra/dataAccess/db/schema/sellers";
import { supplyRelationships } from "~/infra/dataAccess/db/schema/supplyRelationships";

/** Un id que no es uuid haría fallar la consulta en Postgres en vez de no encontrar nada. */
const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STORE_COLUMNS = {
  id: sellers.id,
  name: sellers.name,
  ownerId: sellers.userId,
};

/** Las relaciones de surtido entre tiendas (`supply_relationships`) y las tiendas que unen. */
export class PostgresSupplyRelationshipRepository
  implements SupplyRelationshipRepository
{
  async findStoreOwnedBy(userId: string): Promise<SupplyStore | null> {
    const [store] = await db
      .select({ id: sellers.id, ownerId: sellers.userId })
      .from(sellers)
      .where(eq(sellers.userId, userId))
      .limit(1);

    return store ?? null;
  }

  async findStore(storeId: string): Promise<SupplyStore | null> {
    if (!UUID_SHAPE.test(storeId)) return null;

    const [store] = await db
      .select({ id: sellers.id, ownerId: sellers.userId })
      .from(sellers)
      .where(eq(sellers.id, storeId))
      .limit(1);

    return store ?? null;
  }

  async findRelationship(
    pair: SupplyPair,
  ): Promise<ExistingSupplyRelationship | null> {
    const [relationship] = await db
      .select({
        id: supplyRelationships.id,
        status: supplyRelationships.status,
      })
      .from(supplyRelationships)
      .where(this.isPair(pair))
      .limit(1);

    return relationship ?? null;
  }

  /**
   * Si la otra tienda se borra justo entre la lectura y este `INSERT`, la FK lo rechaza y el error
   * sube a `cuenta/error.tsx` en vez de volver como «esa tienda ya no existe». Se aceptó así: es una
   * ventana de milisegundos sobre una tienda que alguien está borrando.
   */
  async createRequest(request: SupplyRequestWrite): Promise<boolean> {
    const created = await db
      .insert(supplyRelationships)
      .values({
        supplierId: request.supplierId,
        retailerId: request.retailerId,
        status: "pending",
        initiatedBy: request.initiatedBy,
        requestedBy: request.requestedBy,
      })
      .onConflictDoNothing({
        target: [
          supplyRelationships.supplierId,
          supplyRelationships.retailerId,
        ],
      })
      .returning({ id: supplyRelationships.id });

    return created.length > 0;
  }

  /**
   * Vuelve a mandar una solicitud rechazada sobre la misma fila: quien la manda ahora y cuándo, y
   * sin decisión. Solo si **sigue** rechazada, para no pisar lo que haya pasado desde la lectura.
   */
  async reopenRequest(
    relationshipId: string,
    request: SupplyRequestWrite,
  ): Promise<boolean> {
    const reopened = await db
      .update(supplyRelationships)
      .set({
        status: "pending",
        initiatedBy: request.initiatedBy,
        requestedBy: request.requestedBy,
        requestedAt: sql`now()`,
        decidedBy: null,
        decidedAt: null,
      })
      .where(
        and(
          eq(supplyRelationships.id, relationshipId),
          eq(supplyRelationships.status, "rejected"),
        ),
      )
      .returning({ id: supplyRelationships.id });

    return reopened.length > 0;
  }

  async findRelationshipById(
    relationshipId: string,
  ): Promise<SupplyRelationship | null> {
    if (!UUID_SHAPE.test(relationshipId)) return null;

    const [relationship] = await db
      .select({
        id: supplyRelationships.id,
        supplierId: supplyRelationships.supplierId,
        retailerId: supplyRelationships.retailerId,
        status: supplyRelationships.status,
        initiatedBy: supplyRelationships.initiatedBy,
      })
      .from(supplyRelationships)
      .where(eq(supplyRelationships.id, relationshipId))
      .limit(1);

    return relationship ?? null;
  }

  /**
   * Contesta solo si la solicitud **sigue** siendo la que se leyó: pendiente y empezada por el mismo
   * lado. Un doble clic, o la otra tienda volviéndola a mandar desde su lado, no se pisan.
   */
  async answerRequest(
    relationship: Pick<SupplyRelationship, "id" | "initiatedBy">,
    answer: SupplyAnswerWrite,
  ): Promise<boolean> {
    const answered = await db
      .update(supplyRelationships)
      .set({
        status: answer.status,
        decidedBy: answer.decidedBy,
        decidedAt: sql`now()`,
      })
      .where(
        and(
          eq(supplyRelationships.id, relationship.id),
          eq(supplyRelationships.status, "pending"),
          eq(supplyRelationships.initiatedBy, relationship.initiatedBy),
        ),
      )
      .returning({ id: supplyRelationships.id });

    return answered.length > 0;
  }

  async listSuppliersOf(retailerId: string): Promise<SupplierEntry[]> {
    const rows = await db
      .select({
        relationshipId: supplyRelationships.id,
        status: supplyRelationships.status,
        supplier: STORE_COLUMNS,
      })
      .from(supplyRelationships)
      .innerJoin(sellers, eq(sellers.id, supplyRelationships.supplierId))
      .where(eq(supplyRelationships.retailerId, retailerId))
      .orderBy(asc(sellers.name), asc(sellers.id));

    return rows;
  }

  async listRetailersOf(supplierId: string): Promise<RetailerEntry[]> {
    const rows = await db
      .select({
        relationshipId: supplyRelationships.id,
        status: supplyRelationships.status,
        initiatedBy: supplyRelationships.initiatedBy,
        retailer: STORE_COLUMNS,
      })
      .from(supplyRelationships)
      .innerJoin(sellers, eq(sellers.id, supplyRelationships.retailerId))
      .where(eq(supplyRelationships.supplierId, supplierId))
      .orderBy(asc(sellers.name), asc(sellers.id));

    return rows;
  }

  /** Todas, sin paginar: hoy son dos. Buscar en el selector llega cuando pasen de unas decenas. */
  async listStores(): Promise<NamedSupplyStore[]> {
    return db
      .select(STORE_COLUMNS)
      .from(sellers)
      .orderBy(asc(sellers.name), asc(sellers.id));
  }

  private isPair(pair: SupplyPair) {
    return and(
      eq(supplyRelationships.supplierId, pair.supplierId),
      eq(supplyRelationships.retailerId, pair.retailerId),
    );
  }
}
