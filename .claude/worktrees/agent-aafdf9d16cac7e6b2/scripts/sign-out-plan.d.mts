type Plan = {
  livePreview: boolean;
  hasBearer: boolean;
  requestSignOut: () => unknown | Promise<unknown>;
  clearToken: () => void;
};
export function runPreSignInSignOut(opts: Plan): Promise<void>;
export function runSignOut(opts: Plan & { redirect: () => void }): Promise<void>;
