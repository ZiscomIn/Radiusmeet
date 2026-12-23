import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { listInbox, watchRemoteInbox } from "@/lib/local-api";
import { isBlockedEitherWay } from "@/lib/local-store";
import { playFeedback } from "@/lib/sounds";
import { strangerAlertsLoud } from "@/lib/stranger-world";

/** Keeps the inbox in sync with Firestore for real members (BUG-017). Renders nothing. */
export function ChatSync() {
  const qc = useQueryClient();
  useEffect(() => {
    // Task 94: sound for a new incoming message while that chat is not open (the open chat plays its own).
    let unread: Map<string, number> | null = null;
    const check = async () => {
      const inbox = await listInbox().catch(() => null);
      if (!inbox) return;
      const next = new Map(inbox.conversations.map((c) => [String(c.id), c.unread] as const));
      if (unread) {
        const here = decodeURIComponent(window.location.pathname);
        // Task 108: new people (not contacts) never make a sound on the home screen or while
        // Discoverable is off: badge only; inside Find new people only if set to "loud".
        const rose = inbox.conversations.some(
          (c) =>
            c.unread > (unread!.get(String(c.id)) ?? 0) &&
            here !== `/chats/${c.id}` &&
            !isBlockedEitherWay(c.peer_id) &&
            (c.contact || strangerAlertsLoud(inbox.discoverable, here)),
        );
        if (rose) playFeedback("message");
      }
      unread = next;
    };
    void check();
    return watchRemoteInbox(() => {
      void qc.invalidateQueries({ queryKey: ["chat"] });
      void qc.invalidateQueries({ queryKey: ["safety"] });
      void qc.invalidateQueries({ queryKey: ["inbox"] });
      void check();
    });
  }, [qc]);
  return null;
}
