import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { watchRemoteInbox } from "@/lib/local-api";

/** Keeps the inbox in sync with Firestore for real members (BUG-017). Renders nothing. */
export function ChatSync() {
  const qc = useQueryClient();
  useEffect(
    () =>
      watchRemoteInbox(() => {
        void qc.invalidateQueries({ queryKey: ["inbox"] });
      }),
    [qc],
  );
  return null;
}
