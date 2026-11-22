import { assertRole, schema, type OrgScope } from "@profitlens/db";
import { and, eq, notExists } from "drizzle-orm";
import { ConnectionError, type ShopifyDeps } from "./connection";
import { removeShopifyWebhooks } from "./webhook-subscriptions";

export interface DeleteStoreResult {
  readonly name: string;
  readonly shopDomain: string;
  /** ProfitLens webhook subscriptions removed in Shopify; null when they were not removed (see webhookError). */
  readonly webhooksRemoved: number | null;
  /** Why Shopify could not be cleaned up (credentials no longer valid, Shopify unreachable); the store is deleted anyway. */
  readonly webhookError: string | null;
}

/**
 * Permanently deletes a connected store and all of its data: orders, products, costs, expenses, profit results,
 * payment connections and sync history (every store-owned table cascades from `store`). Ad accounts mapped to the
 * store stay connected but become unmapped. Owners and admins only; `confirmName` must match the store's name.
 *
 * Before erasing, ProfitLens's own webhook subscriptions in Shopify are removed so events stop arriving. That step
 * is best effort: a store whose credentials no longer work is still deleted, and the result says what happened.
 * The custom app itself stays installed in Shopify until the merchant uninstalls it there; its stored credentials
 * are erased here once no other store uses them.
 */
export async function deleteStore(deps: ShopifyDeps, scope: OrgScope, storeId: string, input: { confirmName: string }): Promise<DeleteStoreResult> {
  assertRole(scope, "admin");
  const [row] = await deps.db
    .select({ store: schema.store, connection: schema.storeConnection })
    .from(schema.store)
    .leftJoin(schema.storeConnection, eq(schema.storeConnection.storeId, schema.store.id))
    .where(and(eq(schema.store.id, storeId), eq(schema.store.organizationId, scope.organizationId)))
    .limit(1);
  if (!row) throw new ConnectionError("Store not found in this workspace", "not_found");
  const { store, connection } = row;
  if (input.confirmName.trim() !== store.name.trim()) throw new ConnectionError(`Type the store name "${store.name}" exactly to confirm.`, "invalid_input");

  let webhooksRemoved: number | null = null;
  let webhookError: string | null = null;
  if (connection && connection.status !== "revoked") {
    try {
      webhooksRemoved = await removeShopifyWebhooks(deps, storeId);
    } catch (e) {
      webhookError = e instanceof Error ? e.message : "Shopify could not be reached";
      deps.log?.("store.delete.webhooks_failed", { storeId, error: webhookError });
    }
  }

  await deps.db.transaction(async (tx) => {
    // storeId stays null: the audit row must outlive the store (its FK would be set null anyway).
    await tx.insert(schema.auditLog).values({
      organizationId: scope.organizationId,
      storeId: null,
      actorUserId: scope.userId,
      action: "store.delete",
      entityType: "store",
      entityId: storeId,
      before: { name: store.name, shopDomain: store.shopDomain, status: store.status, connectionStatus: connection?.status ?? null },
      after: { webhooksRemoved, webhookError },
    });
    await tx.delete(schema.store).where(and(eq(schema.store.id, storeId), eq(schema.store.organizationId, scope.organizationId)));
    if (connection) {
      const stillUsed = tx.select({ id: schema.storeConnection.id }).from(schema.storeConnection).where(eq(schema.storeConnection.shopifyAppId, connection.shopifyAppId));
      await tx
        .delete(schema.shopifyApp)
        .where(and(eq(schema.shopifyApp.id, connection.shopifyAppId), eq(schema.shopifyApp.organizationId, scope.organizationId), notExists(stillUsed)));
    }
  });

  return { name: store.name, shopDomain: store.shopDomain, webhooksRemoved, webhookError };
}
