# Connect Google Ads (service account)

ProfitLens reads **ad spend only** (cost per campaign per day). It never changes campaigns, budgets or bids.
For your own accounts it uses a Google Cloud **service account**: a robot user you add to Google Ads, the same way
you would add a colleague. No password is shared, and access can be removed from Google Ads at any time.

Verified against developers.google.com on 2026-10-19: Google Ads API v26; developer tokens were retired on
2026-09-09 and API access levels now belong to the Google Cloud project.

Takes about 15 minutes, plus Google's review of step 2 (Explorer access is usually quick).

## 1. Create a Google Cloud project and enable the API
1. Go to https://console.cloud.google.com/ and sign in with the Google account that manages your ads.
2. Top bar → project picker → **New project**. Name it `ProfitLens`. Create, then select it.
3. Menu → **APIs & Services → Library**, search **Google Ads API**, open it and click **Enable**.

## 2. Request API access for the project
1. Open the **Google Ads API** page of the project (APIs & Services → Enabled APIs → Google Ads API).
2. Find the **API access** / access level section and **apply for Explorer access**.
   Explorer allows 2,880 operations a day on real accounts. ProfitLens needs a handful per day.
3. Wait for the approval email. Without it, calls to real accounts fail with
   `CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION` (ProfitLens shows this error in the Sync Center).

## 3. Create the service account and its key
1. Menu → **IAM & Admin → Service accounts → Create service account**.
2. Name: `profitlens-reader`. Click **Create and continue**, skip the optional role steps, then **Done**.
3. Open the new service account → **Keys** tab → **Add key → Create new key → JSON → Create**.
   A `.json` file downloads. Treat it like a password: don't email it or paste it into chats.
4. Copy the service account's **email** (it looks like `profitlens-reader@<project>.iam.gserviceaccount.com`).

## 4. Give it read access in Google Ads
1. Sign in to https://ads.google.com as an administrator of the ad account.
2. **Admin → Access and security → Users → +**.
3. Paste the service account email, choose **Read only**, and click **Add account**.
   If you manage several accounts under a **manager account**, add it to the manager account instead and note the
   manager's customer ID (10 digits, top right in Google Ads).

## 5. Connect in ProfitLens
1. Open **Settings → Stores & integrations** and scroll to **Google Ads** (owners and admins only).
2. Open the downloaded `.json` key in a text editor, copy **all** of it, and paste it into **Service account key (JSON)**.
3. **Manager account ID**: only if you added the service account to a manager account in step 4 (format `123-456-7890`).
4. Click **Connect Google Ads**. ProfitLens checks access with Google and lists every ad account it can read.
5. In the accounts table, pick the **store** each ad account belongs to (or **Not used**). The first spend import starts
   right away; after that spend syncs every 6 hours. Leave **Sync** ticked.

The key is stored encrypted (AES-256-GCM) and never shown again. Developers can also connect from the worker CLI
(`pnpm --filter @profitlens/worker sync ads-connect <email>` with `GOOGLE_ADS_SERVICE_ACCOUNT_KEY` set).

## Adding another store's ad account later
1. In Google Ads for that account: **Admin → Access and security → Users → +**, add the same service account email
   as **Read only** (not needed if the account sits under a manager account the service account already has).
2. In ProfitLens, paste the same JSON key again and click **Update key**: the account list refreshes, existing
   store assignments are kept.
3. Pick the store for the new account.

## Removing access
Remove the service account user in Google Ads (Admin → Access and security), or delete its key in Google Cloud.
ProfitLens then marks the connection as needing attention and keeps the spend it already imported.
