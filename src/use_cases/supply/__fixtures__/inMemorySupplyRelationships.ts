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
import type {
  SupplyRelationshipStatus,
  SupplySide,
} from "~/domain/supply/vocabulary";

/** Una fila de `supply_relationships`, con lo que los escenarios comprueban. */
export interface StoredSupplyRelationship {
  id: string;
  supplierId: string;
  retailerId: string;
  status: SupplyRelationshipStatus;
  initiatedBy: SupplySide;
  requestedBy: string | null;
  decidedBy: string | null;
}

/**
 * La tabla y las tiendas en memoria, con las mismas reglas que la base hace cumplir por su cuenta:
 * una relación por par, reabrir solo lo que sigue rechazado y contestar solo lo que sigue pendiente
 * y empezado por el mismo lado.
 *
 * `loseNextWriteTo` simula que otra escritura sobre las mismas tiendas llega justo antes que la de
 * la prueba, entre su lectura y su escritura.
 */
export class InMemorySupplyRelationships
  implements SupplyRelationshipRepository
{
  readonly relationships: StoredSupplyRelationship[];
  private raceWith: StoredSupplyRelationship | null = null;
  private raceDeletes: string | null = null;

  constructor(
    private readonly stores: NamedSupplyStore[],
    relationships: StoredSupplyRelationship[] = [],
  ) {
    this.relationships = relationships.map((row) => ({ ...row }));
  }

  /** La próxima escritura encuentra esta relación ya guardada. */
  loseNextWriteTo(relationship: StoredSupplyRelationship): void {
    this.raceWith = relationship;
  }

  /** La próxima escritura ya no encuentra esta relación: una de sus tiendas se borró. */
  deleteBeforeNextWrite(relationshipId: string): void {
    this.raceDeletes = relationshipId;
  }

  async findStoreOwnedBy(userId: string): Promise<SupplyStore | null> {
    const store = this.stores.find((candidate) => candidate.ownerId === userId);

    return store ? { id: store.id, ownerId: store.ownerId } : null;
  }

  async findStore(storeId: string): Promise<SupplyStore | null> {
    const store = this.stores.find((candidate) => candidate.id === storeId);

    return store ? { id: store.id, ownerId: store.ownerId } : null;
  }

  async findRelationship(
    pair: SupplyPair,
  ): Promise<ExistingSupplyRelationship | null> {
    const row = this.rowFor(pair);

    return row ? { id: row.id, status: row.status } : null;
  }

  async createRequest(request: SupplyRequestWrite): Promise<boolean> {
    this.applyRace();

    if (this.rowFor(request)) return false;

    this.relationships.push({
      id: `relacion-${this.relationships.length + 1}`,
      supplierId: request.supplierId,
      retailerId: request.retailerId,
      status: "pending",
      initiatedBy: request.initiatedBy,
      requestedBy: request.requestedBy,
      decidedBy: null,
    });

    return true;
  }

  async reopenRequest(
    relationshipId: string,
    request: SupplyRequestWrite,
  ): Promise<boolean> {
    this.applyRace();

    const row = this.relationships.find(
      (candidate) =>
        candidate.id === relationshipId && candidate.status === "rejected",
    );

    if (!row) return false;

    row.status = "pending";
    row.initiatedBy = request.initiatedBy;
    row.requestedBy = request.requestedBy;
    row.decidedBy = null;

    return true;
  }

  async findRelationshipById(
    relationshipId: string,
  ): Promise<SupplyRelationship | null> {
    const row = this.relationships.find(
      (candidate) => candidate.id === relationshipId,
    );

    return row
      ? {
          id: row.id,
          supplierId: row.supplierId,
          retailerId: row.retailerId,
          status: row.status,
          initiatedBy: row.initiatedBy,
        }
      : null;
  }

  async answerRequest(
    relationship: Pick<SupplyRelationship, "id" | "initiatedBy">,
    answer: SupplyAnswerWrite,
  ): Promise<boolean> {
    this.applyRace();

    const row = this.relationships.find(
      (candidate) =>
        candidate.id === relationship.id &&
        candidate.status === "pending" &&
        candidate.initiatedBy === relationship.initiatedBy,
    );

    if (!row) return false;

    row.status = answer.status;
    row.decidedBy = answer.decidedBy;

    return true;
  }

  async listSuppliersOf(retailerId: string): Promise<SupplierEntry[]> {
    return this.relationships
      .filter((row) => row.retailerId === retailerId)
      .flatMap((row) => {
        const supplier = this.stores.find(
          (store) => store.id === row.supplierId,
        );

        return supplier
          ? [{ relationshipId: row.id, supplier, status: row.status }]
          : [];
      });
  }

  async listRetailersOf(supplierId: string): Promise<RetailerEntry[]> {
    return this.relationships
      .filter((row) => row.supplierId === supplierId)
      .flatMap((row) => {
        const retailer = this.stores.find(
          (store) => store.id === row.retailerId,
        );

        return retailer
          ? [
              {
                relationshipId: row.id,
                retailer,
                status: row.status,
                initiatedBy: row.initiatedBy,
              },
            ]
          : [];
      });
  }

  async listStores(): Promise<NamedSupplyStore[]> {
    return [...this.stores];
  }

  private rowFor(pair: SupplyPair): StoredSupplyRelationship | undefined {
    return this.relationships.find(
      (row) =>
        row.supplierId === pair.supplierId &&
        row.retailerId === pair.retailerId,
    );
  }

  private applyRace(): void {
    if (this.raceDeletes) {
      const index = this.relationships.findIndex(
        (row) => row.id === this.raceDeletes,
      );
      if (index >= 0) this.relationships.splice(index, 1);
      this.raceDeletes = null;
    }

    if (!this.raceWith) return;

    const winner = this.raceWith;
    const index = this.relationships.findIndex((row) => row.id === winner.id);

    if (index >= 0) this.relationships[index] = { ...winner };
    else this.relationships.push({ ...winner });

    this.raceWith = null;
  }
}
