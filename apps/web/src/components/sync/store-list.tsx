"use client";

import type { StoreSummary } from "@profitlens/core";
import { FlaskConical, Store, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteStoreAction, type ActionState } from "@/app/(app)/settings/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * The workspace's stores. Owners and admins can delete a connected store; the outcome is kept here (not in the
 * row) because the row disappears once the page revalidates.
 */
export function StoreList({ stores, canDelete }: { stores: readonly StoreSummary[]; canDelete: boolean }) {
  const [result, setResult] = useState<ActionState | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y rounded-lg border">
        {stores.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            {s.isDemo ? <FlaskConical className="size-4 text-demo" aria-hidden /> : <Store className="size-4 text-muted-foreground" aria-hidden />}
            <span className="font-medium">{s.name}</span>
            {s.isDemo ? <Badge variant="demo">Demo — sample data</Badge> : <Badge variant="positive">Shopify</Badge>}
            <span className="ml-auto text-muted-foreground">
              {s.currency} · {s.timezone}
            </span>
            {canDelete && !s.isDemo ? <DeleteStoreDialog store={s} onDone={setResult} /> : null}
          </li>
        ))}
      </ul>
      {result ? (
        <p role={result.ok ? "status" : "alert"} className={cn("text-sm", result.ok ? "text-positive" : "text-negative")}>
          {result.message}
        </p>
      ) : null}
    </div>
  );
}

function DeleteStoreDialog({ store, onDone }: { store: StoreSummary; onDone: (r: ActionState) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const matches = typed.trim() === store.name.trim();
  const inputId = `confirm-delete-${store.id}`;

  const confirm = () =>
    start(async () => {
      const r = await deleteStoreAction(store.id, typed);
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setOpen(false);
      onDone(r);
      // Drop a ?store= that may still point at the deleted store.
      router.replace("/settings/stores");
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) {
          setTyped("");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-negative hover:text-negative" aria-label={`Delete ${store.name}`}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent heading={`Delete ${store.name}?`} description="This permanently removes the store from ProfitLens. It cannot be undone.">
        <form
          className="flex flex-col gap-4 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (matches && !pending) confirm();
          }}
        >
          <div className="flex flex-col gap-1.5 text-muted-foreground">
            <p>This deletes all of the store&apos;s data in ProfitLens:</p>
            <ul className="list-disc pl-5">
              <li>synced orders, products, refunds and customers</li>
              <li>product costs, shipping, fee and expense settings</li>
              <li>profit history, reports, sync history and payment connections</li>
            </ul>
            <p>Ad accounts mapped to this store stay connected but become unassigned. Nothing in your Shopify store is changed.</p>
            <p>
              Afterwards, uninstall the ProfitLens app in Shopify admin (Settings → Apps) to fully revoke its access. You can connect the store again later;
              its history is re-imported from Shopify, but costs and settings entered in ProfitLens are not recoverable.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={inputId}>
              Type <span className="font-semibold">{store.name}</span> to confirm
            </Label>
            <Input id={inputId} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" disabled={pending} />
          </div>
          {error ? (
            <p role="alert" className="text-negative">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={!matches || pending}>
              {pending ? "Deleting…" : "Delete store"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
