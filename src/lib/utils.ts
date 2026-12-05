import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Task 99b: sentence case for stored option values ("man" -> "Man", "prefer_not" -> "Prefer not", "nonbinary" -> "Non-binary"). */
export function sentence(v: string | null | undefined): string {
  if (!v) return "";
  const s = v === "nonbinary" ? "non-binary" : v.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
