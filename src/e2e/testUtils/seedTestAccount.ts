import { sql } from "drizzle-orm";
import { db } from "~/infra/dataAccess/db/connection";

export interface TestAccount {
  id: string;
  email: string;
  name: string;
}

/** Contador para que dos cuentas pedidas en el mismo milisegundo no choquen. */
let counter = 0;

/**
 * Una cuenta desechable para un escenario que necesita a varias personas a la vez.
 *
 * El correo es `pw.…@example.com`: el dominio está reservado por la RFC 2606, ninguna persona real
 * puede tenerlo, y es el patrón que `sweepTestData` borra si la corrida muere antes del
 * `afterEach`. `role` solo sirve para leer la base a mano: «pw.consignacion.kafim.…».
 */
export function testAccount(role: string, name: string): TestAccount {
  counter += 1;
  const stamp = `${Date.now()}${counter}`;

  return {
    id: `e2e-${role}-${stamp}`,
    email: `pw.${role}.${stamp}@example.com`,
    name,
  };
}

export async function seedTestAccount(account: TestAccount): Promise<void> {
  await db.execute(sql`
    INSERT INTO users (id, name, email, external_id)
    VALUES (${account.id}, ${account.name}, ${account.email}, ${account.id})
  `);
}

/** Va DESPUÉS de borrar sus tiendas: `sellers.user_id` apunta aquí. */
export async function deleteTestAccount(account: TestAccount): Promise<void> {
  await db.execute(sql`DELETE FROM sessions WHERE user_id = ${account.id}`);
  await db.execute(sql`DELETE FROM users WHERE id = ${account.id}`);
}
