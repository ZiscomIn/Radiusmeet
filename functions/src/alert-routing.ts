type Link = { from: string; to: string; status: string; via: string };

export function contactRecipient(link: Link, previous?: string) {
  if (previous === link.status) return;
  if (link.status === "pending") return { uid: link.to, sender: link.from, kind: "request" as const };
  if (link.status !== "accepted") return;
  return link.via === "welcome"
    ? { uid: link.to, sender: link.from, kind: "accepted" as const }
    : { uid: link.from, sender: link.to, kind: "accepted" as const };
}

export function messageRecipient(members: string[], status: string, sender: string) {
  if (status !== "accepted" || !members.includes(sender)) return;
  return members.find(id => id !== sender);
}
