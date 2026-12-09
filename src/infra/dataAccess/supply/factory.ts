import { PostgresSupplyRelationshipRepository } from "./PostgresSupplyRelationshipRepository";

let instance: PostgresSupplyRelationshipRepository | null = null;

export function createSupplyRelationshipRepository(): PostgresSupplyRelationshipRepository {
  if (instance) return instance;
  instance = new PostgresSupplyRelationshipRepository();
  return instance;
}
