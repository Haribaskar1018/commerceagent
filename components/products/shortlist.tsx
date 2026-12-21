"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import { copyText } from "@/lib/clipboard";
import { shortlistToMarkdown } from "@/lib/shortlist";
import { CompareTable } from "./compare-table";
import { ProductCard } from "./product-card";

/** 144 bits of randomness, hex-encoded: unguessable and URL-safe. */
function makeShareToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

function shareError(error: unknown) {
  if (error instanceof ConvexError) {
    const data = error.data as { message?: string } | undefined;
    return data?.message ?? "The share link could not be created.";
  }
  if (error instanceof Error) return error.message;
  return "The share link could not be created.";
}

/** Origin is a browser-only value; the server snapshot keeps hydration stable. */
const subscribeToOrigin = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function Shortlist({
  products,
  runId,
  runStatus,
  shareToken,
}: {
  products: Doc<"products">[];
  runId: Id<"runs"> | null;
  runStatus: Doc<"runs">["status"] | null;
  shareToken: string | null;
}) {
  const [view, setView] = useState<"cards" | "compare">("cards");
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const createShare = useMutation(api.shares.create);
  const revokeShare = useMutation(api.shares.revoke);

  const origin = useSyncExternalStore(
    subscribeToOrigin,
    getOrigin,
    getServerOrigin
  );
  const [shareOpen, setShareOpen] = useState(false);
  const [localToken, setLocalToken] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [shareErrorText, setShareErrorText] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const creatingRef = useRef(false);

  const token = shareToken ?? localToken;
  const shareUrl = token ? `${origin}/share/${token}` : null;
  const canShare = runStatus === "done" && runId !== null;

  // The mutation is idempotent per run, so a double-click is harmless and
  // reopening the dialog reuses the existing link.
  async function startCreate() {
    if (!runId || creatingRef.current) return;
    creatingRef.current = true;
    setShareErrorText(null);
    setCreating(true);
    try {
      const result = await createShare({ runId, token: makeShareToken() });
      setLocalToken(result.token);
    } catch (error) {
      setShareErrorText(shareError(error));
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  function onOpenShare() {
    setShareOpen(true);
    if (!token) void startCreate();
  }

  async function onCopyMarkdown() {
    const ok = await copyText(shortlistToMarkdown(products));
    if (!ok) return;
    setCopiedMarkdown(true);
    window.setTimeout(() => setCopiedMarkdown(false), 1800);
  }

  async function onCopyLink() {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (!ok) return;
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  async function onRevoke() {
    if (!runId) return;
    setRevoking(true);
    setShareErrorText(null);
    try {
      await revokeShare({ runId });
      setLocalToken(null);
      setShareOpen(false);
    } catch (error) {
      setShareErrorText(shareError(error));
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <p className="text-[10.5px] font-medium tracking-[0.12em] text-subtle uppercase">
            Shortlist
          </p>
          <span className="truncate text-[10.5px] text-subtle">
            {products.length} researched · features + live prices
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Shortlist view"
            className="inline-flex rounded-full border border-white/[0.07] bg-white/[0.02] p-0.5"
          >
            {(["cards", "compare"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={view === option}
                onClick={() => setView(option)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10.5px] capitalize transition-colors",
                  view === option
                    ? "bg-white/[0.08] text-foreground"
                    : "text-subtle hover:text-muted-foreground"
                )}
              >
                {option}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void onCopyMarkdown()}
            aria-label="Copy shortlist as Markdown"
            title="Copy as Markdown"
            className="inline-flex size-7 items-center justify-center rounded-full border border-white/[0.08] text-muted-foreground transition-colors hover:border-white/15 hover:bg-white/[0.04] hover:text-foreground"
          >
            {copiedMarkdown ? (
              <Check className="size-3 text-signal" aria-hidden />
            ) : (
              <Copy className="size-3" aria-hidden />
            )}
          </button>

          {canShare ? (
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-signal/30 bg-signal/10 px-2.5 text-[10.5px] font-medium text-foreground transition-colors hover:bg-signal/15"
            >
              <Share2 className="size-3 text-signal" aria-hidden />
              Share
              {token ? (
                <span
                  className="size-1 rounded-full bg-signal"
                  aria-label="Sharing is on"
                />
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {view === "cards" ? (
        <div className="mt-2 space-y-2">
          {products.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              total={products.length}
            />
          ))}
        </div>
      ) : (
        <CompareTable products={products} className="mt-2" />
      )}

      <Dialog
        open={shareOpen}
        onOpenChange={(open) => {
          setShareOpen(open);
          if (!open) setShareErrorText(null);
        }}
      >
        <DialogContent className="border border-white/[0.08] bg-[#101013] p-5 text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[15px] font-medium">
              <span className="grid size-7 place-items-center rounded-lg border border-signal/25 bg-signal/10">
                <Link2 className="size-3.5 text-signal" aria-hidden />
              </span>
              Share this shortlist
            </DialogTitle>
            <DialogDescription className="text-[12.5px] leading-relaxed text-muted-foreground">
              Anyone with the link can see the researched options, specs and
              your two picks — no sign-in needed. Cart contents and account
              details stay private.
            </DialogDescription>
          </DialogHeader>

          {creating && !shareUrl ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-3 text-[12px] text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Creating a read-only link…
            </div>
          ) : shareErrorText ? (
            <div className="rounded-xl border border-red-400/20 bg-red-400/[0.05] px-3 py-3">
              <p className="text-[12px] leading-relaxed text-red-200/85">
                {shareErrorText}
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="mt-2"
                onClick={() => void startCreate()}
              >
                Try again
              </Button>
            </div>
          ) : shareUrl ? (
            <>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-black/30 p-1.5 pl-3">
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
                  {shareUrl}
                </span>
                <Button
                  type="button"
                  size="xs"
                  onClick={() => void onCopyLink()}
                  className="h-7 shrink-0 gap-1.5 rounded-lg px-2.5 text-[11px]"
                >
                  {copiedLink ? (
                    <Check className="size-3" aria-hidden />
                  ) : (
                    <Copy className="size-3" aria-hidden />
                  )}
                  {copiedLink ? "Copied" : "Copy link"}
                </Button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ExternalLink className="size-3" aria-hidden />
                  Open shared page
                </a>
                <button
                  type="button"
                  onClick={() => void onRevoke()}
                  disabled={revoking}
                  className="text-[11.5px] text-subtle transition-colors hover:text-red-200/90 disabled:opacity-50"
                >
                  {revoking ? "Stopping…" : "Stop sharing"}
                </button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
