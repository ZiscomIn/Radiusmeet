import { getFirebaseAuth } from "@/lib/firebase";

// Delivery is independent of the committed chat write.
export function notifyContact(pair: string, message?: string) {
  const user = getFirebaseAuth()?.currentUser;
  if (!user) return;
  void user.getIdToken().then(async token => {
    const response = await fetch("https://radiusmeet-notifications.radiusmeet.workers.dev/notify", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ pair, message }),
    });
    if (!response.ok) console.warn("Notification unavailable", response.status);
  }).catch(() => console.warn("Notification unavailable"));
}
