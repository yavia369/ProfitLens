# Connect a Shopify store to ProfitLens (owner's own stores)

Time: about 10 minutes. You need to be the **store owner** (or a staff member with app development
permissions) of the store you're connecting.

This creates a private ProfitLens app inside your store's own Shopify organization, with **read-only**
access. ProfitLens never writes to your store.

> Why this method: apps created in your store's own Shopify organization can be installed from the Dev Dashboard,
> and ProfitLens then requests short-lived (24-hour) access tokens from Shopify with the app's client
> credentials. This is Shopify's documented method for apps acting on stores in your own organization:
> https://shopify.dev/docs/apps/build/dev-dashboard/create-apps-using-dev-dashboard
> The app must be created in the **same organization as the store**; create one app per store.

---

## Step 1: Open the Dev Dashboard
1. Sign in to the Shopify admin of the store you're connecting, as the owner.
2. Open https://dev.shopify.com/dashboard in the same browser.
   - Alternative route: Shopify admin → **Settings** → **Apps** → **Develop apps** → follow the link to build apps in the Dev Dashboard.
3. If you're asked to choose an organization, pick the one that contains **this store** (not a Partner organization).

## Step 2: Create the app
1. Make sure **Apps** is selected in the left sidebar, then click **Create app** (top right).
2. Choose **Start from Dev Dashboard**.
3. Name it **ProfitLens** (e.g. `ProfitLens – <store name>` if you connect several stores), then click **Create**.

## Step 3: Create and release a version (this sets the permissions)
On the app's **Versions** page, fill in:

| Field | Value |
|---|---|
| **App URL** | leave the default `https://shopify.dev/apps/default-app-home` |
| **Embed app in Shopify admin** | off, if the option is shown (ProfitLens runs on its own site) |
| **Webhooks API version** | `2026-10` |
| **Scopes** | the list below |
| **Compliance webhooks** (if shown) | `https://<your ProfitLens address>/api/webhooks/shopify` for all three |

Scopes to add (all read-only):
```
read_orders, read_all_orders, read_products, read_inventory, read_customers, read_returns, read_shopify_payments_payouts, read_shopify_payments_disputes
```
| Scope | Why ProfitLens needs it |
|---|---|
| `read_orders` | orders, line items, refunds, transactions, sales ledger (last 60 days) |
| `read_all_orders` | order history older than 60 days |
| `read_products`, `read_inventory` | products, variants and Shopify's "cost per item" |
| `read_customers` | new vs returning customers (we store only an ID, country and first-order date: no names or emails) |
| `read_returns` | returns and restock information |
| `read_shopify_payments_payouts` | actual Shopify Payments fees |
| `read_shopify_payments_disputes` | chargebacks |

Click **Release**.

> **If Release fails** with an error mentioning `read_all_orders` or access approval: remove `read_all_orders`
> and release again. ProfitLens then imports the last 60 days and shows "history limited" until access is granted.

## Step 3b: Enable bulk queries (required for the historical import)
1. In the app, open **Settings** → **Access requests**.
2. Next to **Bulk queries**, click **Enable bulk queries** (granted immediately, no review). Bulk *mutations* are not needed.

Without this, the import fails with "Access denied for bulkOperationRunQuery". Shopify switches the permission off
again if the app runs no bulk query for 31 days; if a later **Re-import history** fails the same way, enable it again.

## Step 4: Install the app on the store
1. Open the app and click **Install app** at the top of the **Installs** card.
2. In the tab that opens, select the store.
3. Review the requested permissions (all "read"/"view") and click **Install**.

## Step 5: Copy the credentials
1. In the app, open **Settings** (or **App settings**).
2. Copy the **Client ID** and the **Client secret**. Don't paste them into chats or emails.
3. Note the store's **myshopify.com** domain: Shopify admin → **Settings** → **Domains** (shown as
   `something.myshopify.com`). A custom domain such as `example.com` does not work here.

## Step 6: Connect in ProfitLens
1. Sign in to ProfitLens as a workspace owner or admin and open **Settings → Stores & integrations**.
2. Under **Connect a Shopify store**, enter the myshopify.com domain, the Client ID and the Client secret.
3. Click **Connect store**. ProfitLens checks the credentials, scopes and shop with Shopify before saving anything,
   then starts the historical import. Follow it in **Settings → Sync center**.
4. Then set up costs (Costs → Product costs, Shipping, Transaction fees, Expenses) so net profit is complete.

Developers can also connect from the worker CLI with `SHOPIFY_SHOP_DOMAIN`, `SHOPIFY_CLIENT_ID` and
`SHOPIFY_CLIENT_SECRET` environment variables (`pnpm --filter @profitlens/worker sync connect <email>`).

---

### Security notes
- The client secret only ever lives in environment configuration, never in the repository or the browser.
- Access tokens last 24 hours and are requested on demand; they're stored encrypted (AES-256-GCM) if persisted.
- To revoke access at any time: Shopify admin → **Settings** → **Apps** → ProfitLens → **Uninstall**, or rotate the
  client secret in the Dev Dashboard.

### Updates after connecting
ProfitLens polls Shopify for changes every 15 minutes. Optional real-time webhooks (changes within seconds) are
registered per store with the worker CLI `webhooks-register <storeId>` (docs/DEPLOYMENT.md, "After the first deploy").
