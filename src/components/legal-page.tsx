import { Link, useRouter } from "@tanstack/react-router";
import { LEGAL_DOCS, TERMS_VERSION } from "@/lib/legal-content";

/** Task 38: public legal page (no sign-in needed, so it opens from sign-up too). */
export function LegalPage({ id }: { id: keyof typeof LEGAL_DOCS }) {
  const doc = LEGAL_DOCS[id];
  const router = useRouter();
  return (
    <main data-testid={`legal-${id}`} className="mx-auto max-w-lg bg-bg px-6 pt-10 pb-16 text-fg">
      <button type="button" onClick={() => router.history.back()} className="text-sm text-muted underline">
        ← Back
      </button>
      <h1 className="mt-4 font-display text-3xl">{doc.title}</h1>
      <p className="mt-1 text-xs text-muted">Version {TERMS_VERSION}</p>
      {doc.sections.map((s) => (
        <section key={s.h} className="mt-6">
          <h2 className="font-semibold">{s.h}</h2>
          {s.p.map((t, i) => (
            <p key={i} className="mt-2 text-sm text-muted">
              {t}
            </p>
          ))}
        </section>
      ))}
      <LegalLinks className="mt-8" />
    </main>
  );
}

export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <p data-testid="legal-links" className={`flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted ${className}`}>
      <Link to="/terms" className="underline">
        Terms of Service
      </Link>
      <Link to="/privacy" className="underline">
        Privacy policy
      </Link>
      <Link to="/fair-use" className="underline">
        Fair use & rules
      </Link>
    </p>
  );
}
