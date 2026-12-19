import { Capacitor, registerPlugin } from "@capacitor/core";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";
import { sha256Hex } from "@/lib/contacts-remote";
import { isBlockedEitherWay } from "@/lib/local-store";
import { playFeedback } from "@/lib/sounds";

const android = Capacitor.getPlatform() === "android";
const bridge = registerPlugin<{
  configure(options: {
    uid: string;
    prompt: boolean;
  }): Promise<{ token: string }>;
}>("RadiusAlerts");
const key = "rm_alert_mode";
const mode = () => localStorage.getItem(key) || "open";
let pending = Promise.resolve();
let retryTimer: number | undefined;

function configure(value: string, prompt = false) {
  window.clearTimeout(retryTimer);
  const task = pending.then(async () => {
    if (android) {
      const db = getFirebaseDb();
      const uid = getFirebaseAuth()?.currentUser?.uid;
      if (value === "always" && (!uid || !db))
        throw Error("Sign in to enable Android notifications.");
      const result = await bridge.configure({
        uid: value === "always" ? uid! : "",
        prompt,
      });
      if (uid && db) {
        const previous = localStorage.getItem("alert-token:" + uid);
        const id = result?.token ? await sha256Hex(result.token) : "";
        const ref = (hash: string) =>
          doc(db, "pushDevices", uid, "tokens", hash);
        if (previous && previous !== id)
          void deleteDoc(ref(previous)).catch(() => {});
        if (id) {
          try {
            await setDoc(ref(id), {
              token: result.token,
              updated: serverTimestamp(),
            });
            localStorage.setItem("alert-token:" + uid, id);
          } catch {
            await bridge.configure({ uid: "", prompt: false });
            throw Error("Couldn't register for alerts. Check your connection.");
          }
        } else localStorage.removeItem("alert-token:" + uid);
      }
    }
    localStorage.removeItem("rm_alert_pending");
    window.dispatchEvent(new Event("rm-alerts-ready"));
    if (prompt) localStorage.setItem(key, value);
  });
  pending = task.catch(() => {
    if (value === "always" && getFirebaseAuth()?.currentUser) {
      localStorage.setItem(key, "always");
      localStorage.setItem("rm_alert_pending","1");
      retryTimer = window.setTimeout(() => {
        if (mode() === "always") void configure("always").catch(()=>{});
      }, 120000);
    }
  });
  return task;
}

export function AlertSettings() {
  const [selected, setSelected] = useState(mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => localStorage.getItem("rm_alert_pending") ? "Phone registration pending. Retrying automatically." : "");
  useEffect(() => {
    const clear = () => setError("");
    window.addEventListener("rm-alerts-ready", clear);
    return () => window.removeEventListener("rm-alerts-ready", clear);
  }, []);
  return (
    <fieldset
      disabled={busy}
      className="mt-4 rounded-2xl border border-border p-3 text-sm"
    >
      <legend className="px-1 font-semibold">Friends and messages</legend>
      {Object.entries({
        always: "Always, even when closed",
        open: "Only while the app is open",
        off: "Off",
      }).map(([id, label]) =>
        android || id !== "always" ? (
          <label key={id} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="alerts"
              checked={selected === id}
              onChange={async () => {
                setBusy(true);
                setError("");
                try {
                  await configure(id, true);
                  setSelected(id);
                } catch (e) {
                  setSelected(mode());
                  setError((e instanceof Error ? e.message : "Could not update alerts.") +
                    (localStorage.getItem("rm_alert_pending") ? " Registration pending. Retrying automatically." : ""));
                } finally {
                  setBusy(false);
                }
              }}
            />
            {label}
          </label>
        ) : null,
      )}
      <p className="text-xs text-muted">
        Friend requests, new friends and messages from friends on this device.
        Unread counts remain visible.
      </p>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

export function ContactAlerts() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const auth = getFirebaseAuth(),
      db = getFirebaseDb();
    if (!auth || !db) return;
    let stop = () => {};
    let timer: number;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      stop();
      setNotice("");
      if (android && (!user || mode() === "always"))
        void configure(user ? mode() : "off").catch(() => {});
      if (!user) return;
      let initial = true;
      stop = onSnapshot(
        query(
          collection(db, "contactLinks"),
          where("members", "array-contains", user.uid),
        ),
        (snap) => {
          void qc.invalidateQueries({ queryKey: ["contacts"] });
          if (!initial && mode() !== "off" && !document.hidden) {
            for (const change of snap.docChanges()) {
              const link = change.doc.data();
              if (
                change.type === "removed" ||
                change.doc.metadata.hasPendingWrites
              )
                continue;
              const incoming = link.to === user.uid;
              if (isBlockedEitherWay(incoming ? link.from : link.to)) continue;
              const request = incoming && link.status === "pending";
              const accepted =
                link.status === "accepted" &&
                (link.via === "welcome" ? incoming : !incoming);
              if (!request && !accepted) continue;
              playFeedback("message");
              setNotice(
                request ? "New friend request" : "You have a new friend",
              );
              window.clearTimeout(timer);
              timer = window.setTimeout(() => setNotice(""), 5000);
            }
          }
          initial = false;
        },
        () => {},
      );
    });
    return () => {
      unsubscribe();
      stop();
      window.clearTimeout(timer);
    };
  }, [qc]);
  return notice ? (
    <div
      role="status"
      className="fixed inset-x-4 top-16 z-50 mx-auto w-fit rounded-full bg-primary px-5 py-3 text-primary-fg shadow-lg"
    >
      {notice}
    </div>
  ) : null;
}
