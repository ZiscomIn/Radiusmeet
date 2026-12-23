import { notifyContact } from "@/lib/notify";
import { useEffect, useState } from "react";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getFirebaseDb } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import {
  contactPairId,
  getProfile,
  isBlockedEitherWay,
  putContactLink,
} from "@/lib/local-store";
import { getContacts, openContactChat } from "@/lib/local-api";

type Settings = { enabled: boolean; audience: string; target: string };
const button =
  "rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg disabled:opacity-60";

export function WelcomeSettings({ name }: { name: string }) {
  const [value, setValue] = useState<Settings>({
    enabled: true,
    audience: "all",
    target: "",
  });
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return setNote("Sign in with Firebase to manage the welcome.");
    void getDoc(doc(db, "settings/welcome"))
      .then((s) => {
        if (s.exists()) setValue(s.data() as Settings);
        setReady(true);
      })
      .catch(() => setNote("Couldn't load welcome settings."));
  }, []);
  async function save() {
    setReady(false);
    try {
      const db = getFirebaseDb()!;
      const target = await realCallUid();
      if (!target) return setNote("Sign in again to save your welcome.");
      await setDoc(doc(db, "settings/welcome"), { ...value, target });
      setValue({ ...value, target });
      setNote(value.enabled ? "Welcome enabled for this profile." : "Welcome turned off.");
    } catch {
      setNote("Couldn't save. Check your account and connection.");
    } finally {
      setReady(true);
    }
  }
  return (
    <fieldset
      disabled={!ready}
      className="my-4 space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm"
    >
      <legend className="px-1 text-lg font-medium">Personal welcome</legend>
      <p>People who accept will see your contact profile and chat with <strong>{name}</strong> for free in Personal Chats. Support queries stay in Admin.</p>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => setValue({ ...value, enabled: e.target.checked })}
        />{" "}
        Show welcome
      </label>
      <select
        aria-label="Welcome audience"
        className="mr-2 rounded-xl bg-surface p-2"
        value={value.audience}
        onChange={(e) => setValue({ ...value, audience: e.target.value })}
      >
        <option value="all">Everyone</option>
        <option value="woman">Women only</option>
        <option value="man">Men only</option>
      </select>
      <button type="button" className={button} onClick={() => void save()}>
        Save welcome
      </button>
      <p role="status">{note}</p>
    </fieldset>
  );
}

export function WelcomeCard() {
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = getProfile();
  const key = "welcome-dismissed:" + me?.userId;
  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !me || localStorage.getItem(key)) return;
    let stop = () => {};
    let disposed = false;
    void realCallUid().then((uid) => {
      if (!uid || disposed) return;
      stop = onSnapshot(
        doc(db, "settings/welcome"),
        (snap) => {
          const w = snap.data() as Settings | undefined;
          setTarget(
            w?.enabled &&
              uid !== w.target &&
              !isBlockedEitherWay(w.target) &&
              (w.audience === "all" || w.audience === me.gender) &&
              !localStorage.getItem(key)
              ? w.target
              : "",
          );
        },
        () => setTarget(""),
      );
    });
    return () => {
      disposed = true;
      stop();
    };
  }, [key, me?.gender]);
  const contacts = useQuery({
    queryKey: ["contacts"],
    queryFn: () => getContacts(),
  }).data;
  function dismiss() {
    localStorage.setItem(key, "1");
    setTarget("");
  }
  async function connect() {
    setBusy(true);
    try {
      const uid = await realCallUid();
      if (!uid || !me || isBlockedEitherWay(target)) throw Error();
      const id = contactPairId(uid, target);
      const members = [uid, target].sort() as [string, string];
      const link = {
        members,
        from: uid,
        to: target,
        fromName: me.displayName.slice(0, 60),
        status: "accepted" as const,
        createdAt: Date.now(),
      };
      await setDoc(doc(getFirebaseDb()!, "contactLinks", id), {
        ...link,
        via: "welcome",
        updatedAt: link.createdAt,
      });
      notifyContact(id);
      putContactLink({ ...link, id, toName: "Indrjeet", remote: true });
      const result = await openContactChat({ data: { peerId: target } });
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      if (!result.ok) throw Error();
      dismiss();
      await navigate({
        to: "/chats/$id",
        params: { id: result.conversationId },
      });
    } catch {
      setError(
        "Couldn't open chat. Check your connection or refresh Personal Chats.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (
    !target ||
    !me ||
    !contacts ||
    contacts.contacts.some((c) => c.peerId === target) ||
    [...contacts.incoming, ...contacts.outgoing].some(
      (c) => c.id === contactPairId(me.userId, target),
    )
  )
    return null;
  return (
    <section className="mt-4 rounded-3xl border border-primary/25 bg-primary/5 p-5">
      <h2 className="font-display text-xl">Welcome to Radius Meet &#128075;</h2>
      <p className="my-2 text-sm leading-relaxed">
        I'm Indrjeet. I built Radius Meet, a chat app, and I'd like to hear from
        you.
      </p>
      <p className="mb-4 text-xs text-muted">
        Chat for free as friends. You'll both see each other's contact profiles.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className={button}
          disabled={busy}
          onClick={() => void connect()}
        >
          {busy ? "Opening..." : "Add friend & message"}
        </button>
        <button className="px-3 text-sm" disabled={busy} onClick={dismiss}>
          No thanks
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
