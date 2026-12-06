import { Suspense } from "react";
import { ChatView } from "./chat-view";

export default function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ChatViewSkeleton />}>
      <ChatRoute params={params} />
    </Suspense>
  );
}

/** Reading `params` is request data, so it stays inside the Suspense boundary. */
async function ChatRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <ChatView
      conversationId={id}
      localAgent={process.env.LOCAL_AGENT === "1"}
    />
  );
}

function ChatViewSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-4rem)] overflow-hidden">
      <div className="flex flex-1 flex-col border-r border-white/[0.06]">
        <div className="flex h-14 items-center border-b border-white/[0.06] px-5">
          <div className="h-3.5 w-40 animate-pulse rounded bg-white/[0.05]" />
        </div>
        <div className="flex-1 space-y-4 p-5">
          <div className="ml-auto h-16 w-3/4 animate-pulse rounded-2xl bg-white/[0.04]" />
          <div className="h-40 w-full animate-pulse rounded-2xl bg-white/[0.03]" />
        </div>
        <div className="border-t border-white/[0.06] p-4">
          <div className="h-11 w-full animate-pulse rounded-full bg-white/[0.04]" />
        </div>
      </div>
      <div className="hidden flex-1 flex-col bg-[#070709] lg:flex">
        <div className="h-12 border-b border-white/[0.06]" />
        <div className="grid flex-1 place-items-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-signal" />
        </div>
      </div>
    </div>
  );
}
