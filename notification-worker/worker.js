const e = new TextEncoder(),
  t = new TextDecoder(),
  n = new TextDecoder(`utf-8`, { fatal: !0 });
function r(...e) {
  let t = e.reduce((e, { length: t }) => e + t, 0),
    n = new Uint8Array(t),
    r = 0;
  for (let t of e) (n.set(t, r), (r += t.length));
  return n;
}
function i(e) {
  let t = new Uint8Array(e.length);
  for (let n = 0; n < e.length; n++) {
    let r = e.charCodeAt(n);
    if (r > 127) throw TypeError(`non-ASCII string encountered in encode()`);
    t[n] = r;
  }
  return t;
}
const a = (e, t = `algorithm.name`) =>
  TypeError(`CryptoKey does not support this operation, its ${t} must be ${e}`);
function o(e, t) {
  if (t && !e.usages.includes(t))
    throw TypeError(
      `CryptoKey does not support this operation, its usages must include ${t}.`,
    );
}
function s(e, t) {
  let { modulusLength: n } = t.algorithm;
  if (typeof n != `number` || n < 2048)
    throw TypeError(
      `${e} requires key modulusLength to be 2048 bits or larger`,
    );
}
function c(e, t, n) {
  let r = e.algorithm;
  if (r.name !== t.name) throw a(t.name);
  if (t.hash && r.hash?.name !== t.hash) throw a(t.hash, `algorithm.hash`);
  if (t.namedCurve && r.namedCurve !== t.namedCurve)
    throw a(t.namedCurve, `algorithm.namedCurve`);
  if (t.length !== void 0 && r.length !== t.length)
    throw a(t.length, `algorithm.length`);
  o(e, n);
}
function l(e, t, ...n) {
  if (n.length > 2) {
    let t = n.pop();
    e += `one of type ${n.join(`, `)}, or ${t}.`;
  } else
    n.length === 2
      ? (e += `one of type ${n[0]} or ${n[1]}.`)
      : (e += `of type ${n[0]}.`);
  return (
    t == null
      ? (e += ` Received ${t}`)
      : typeof t == `function` && t.name
        ? (e += ` Received function ${t.name}`)
        : typeof t == `object` &&
          t &&
          t.constructor?.name &&
          (e += ` Received an instance of ${t.constructor.name}`),
    e
  );
}
const u = (e, t, ...n) => l(`Key for the ${e} algorithm must be `, t, ...n);
var d = class extends Error {
    static code = `ERR_JOSE_GENERIC`;
    code = `ERR_JOSE_GENERIC`;
    constructor(e, t) {
      (super(e, t),
        (this.name = this.constructor.name),
        Error.captureStackTrace?.(this, this.constructor));
    }
  },
  f = class extends d {
    static code = `ERR_JWT_CLAIM_VALIDATION_FAILED`;
    code = `ERR_JWT_CLAIM_VALIDATION_FAILED`;
    claim;
    reason;
    payload;
    constructor(e, t, n = `unspecified`, r = `unspecified`) {
      (super(e, { cause: { claim: n, reason: r, payload: t } }),
        (this.claim = n),
        (this.reason = r),
        (this.payload = t));
    }
  },
  p = class extends d {
    static code = `ERR_JWT_EXPIRED`;
    code = `ERR_JWT_EXPIRED`;
    claim;
    reason;
    payload;
    constructor(e, t, n = `unspecified`, r = `unspecified`) {
      (super(e, { cause: { claim: n, reason: r, payload: t } }),
        (this.claim = n),
        (this.reason = r),
        (this.payload = t));
    }
  },
  m = class extends d {
    static code = `ERR_JOSE_ALG_NOT_ALLOWED`;
    code = `ERR_JOSE_ALG_NOT_ALLOWED`;
  },
  h = class extends d {
    static code = `ERR_JOSE_NOT_SUPPORTED`;
    code = `ERR_JOSE_NOT_SUPPORTED`;
  },
  g = class extends d {
    static code = `ERR_JWS_INVALID`;
    code = `ERR_JWS_INVALID`;
  },
  _ = class extends d {
    static code = `ERR_JWT_INVALID`;
    code = `ERR_JWT_INVALID`;
  },
  v = class extends d {
    static code = `ERR_JWKS_INVALID`;
    code = `ERR_JWKS_INVALID`;
  },
  y = class extends d {
    static code = `ERR_JWKS_NO_MATCHING_KEY`;
    code = `ERR_JWKS_NO_MATCHING_KEY`;
    constructor(e = `no applicable key found in the JSON Web Key Set`, t) {
      super(e, t);
    }
  },
  b = class extends d {
    [Symbol.asyncIterator] = async function* () {};
    static code = `ERR_JWKS_MULTIPLE_MATCHING_KEYS`;
    code = `ERR_JWKS_MULTIPLE_MATCHING_KEYS`;
    constructor(e = `multiple matching keys found in the JSON Web Key Set`, t) {
      super(e, t);
    }
  },
  x = class extends d {
    static code = `ERR_JWKS_TIMEOUT`;
    code = `ERR_JWKS_TIMEOUT`;
    constructor(e = `request timed out`, t) {
      super(e, t);
    }
  },
  ee = class extends d {
    static code = `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`;
    code = `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`;
    constructor(e = `signature verification failed`, t) {
      super(e, t);
    }
  };
const te = (e) => {
    if (e?.[Symbol.toStringTag] === `CryptoKey`) return !0;
    try {
      return e instanceof CryptoKey;
    } catch {
      return !1;
    }
  },
  ne = (e) => e?.[Symbol.toStringTag] === `KeyObject`,
  re = (e) => te(e) || ne(e);
function ie(e) {
  if (Uint8Array.prototype.toBase64) return e.toBase64();
  let t = 32768,
    n = [];
  for (let r = 0; r < e.length; r += t)
    n.push(String.fromCharCode.apply(null, e.subarray(r, r + t)));
  return btoa(n.join(``));
}
function ae(e) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(e);
  let t = atob(e),
    n = new Uint8Array(t.length);
  for (let e = 0; e < t.length; e++) n[e] = t.charCodeAt(e);
  return n;
}
const oe = `The input to be decoded is not correctly encoded.`;
function S(e) {
  if (Uint8Array.fromBase64)
    try {
      return Uint8Array.fromBase64(typeof e == `string` ? e : t.decode(e), {
        alphabet: `base64url`,
      });
    } catch (e) {
      throw TypeError(oe, { cause: e });
    }
  let n = e;
  if (
    (n instanceof Uint8Array && (n = t.decode(n)),
    n.includes(`+`) || n.includes(`/`))
  )
    throw TypeError(oe);
  n = n.replace(/-/g, `+`).replace(/_/g, `/`);
  try {
    return ae(n);
  } catch {
    throw TypeError(oe);
  }
}
function C(t) {
  let n = t;
  return (
    typeof n == `string` && (n = e.encode(n)),
    Uint8Array.prototype.toBase64
      ? n.toBase64({ alphabet: `base64url`, omitPadding: !0 })
      : ie(n).replace(/=/g, ``).replace(/\+/g, `-`).replace(/\//g, `_`)
  );
}
function w(e) {
  if (
    typeof e != `object` ||
    !e ||
    Object.prototype.toString.call(e) !== `[object Object]`
  )
    return !1;
  let t = Object.getPrototypeOf(e);
  if (t === null) return !0;
  let n = t;
  for (; Object.getPrototypeOf(n) !== null;) n = Object.getPrototypeOf(n);
  return t === n;
}
function se(...e) {
  let t = new Set();
  for (let n of e)
    if (n)
      for (let e of Object.keys(n)) {
        if (t.has(e)) return !1;
        t.add(e);
      }
  return !0;
}
const ce = (e) => w(e) && typeof e.kty == `string`,
  le = (e) =>
    e.kty !== `oct` &&
    ((e.kty === `AKP` && typeof e.priv == `string`) || typeof e.d == `string`),
  ue = (e) => e.kty !== `oct` && e.d === void 0 && e.priv === void 0,
  de = (e) => e.kty === `oct` && typeof e.k == `string`;
function fe(e, t) {
  if (e) throw TypeError(`${t} can only be called once`);
}
function pe(e, t, n) {
  try {
    return S(e);
  } catch {
    throw new n(`Failed to base64url decode the ${t}`);
  }
}
function me(e, t, n) {
  try {
    return i(e);
  } catch {
    throw new n(`The ${t} is not a valid base64url string`);
  }
}
function he(e, t, r) {
  let i;
  try {
    i = JSON.parse(n.decode(S(e)));
  } catch {
    throw new t(r);
  }
  if (!w(i)) throw new t(r);
  return i;
}
async function ge(e, t) {
  if (t.kty === `RSA` && `oth` in t && t.oth !== void 0)
    throw new h(
      `RSA JWK "oth" (Other Primes Info) Parameter value is not supported`,
    );
  if (!e.kty.includes(t.kty))
    throw new h(`Invalid or unsupported JWK "alg" (Algorithm) Parameter value`);
  let n = e.resolve?.({ kty: t.kty, crv: t.crv }) ?? e.subtle,
    r = !!(t.d || t.priv),
    i = { ...t };
  return (
    i.kty !== `AKP` && delete i.alg,
    delete i.use,
    crypto.subtle.importKey(
      `jwk`,
      i,
      n,
      t.ext ?? !r,
      t.key_ops ?? e.usages[+!!r],
    )
  );
}
const T = (e) => e[Symbol.toStringTag],
  _e = (e, t, n) => {
    let { alg: r } = e;
    if (t.use !== void 0) {
      let e = n === `sign` || n === `verify` ? `sig` : `enc`;
      if (t.use !== e)
        throw TypeError(
          `Invalid key for this operation, its "use" must be "${e}" when present`,
        );
    }
    if (t.alg !== void 0 && t.alg !== r)
      throw TypeError(
        `Invalid key for this operation, its "alg" must be "${r}" when present`,
      );
    if (Array.isArray(t.key_ops)) {
      let r =
        n === `encrypt` || n === `decrypt`
          ? e.ops?.[n === `encrypt` ? 0 : 1]
          : n;
      if (r && !t.key_ops.includes(r))
        throw TypeError(
          `Invalid key for this operation, its "key_ops" must include "${r}" when present`,
        );
    }
  };
function ve(e, t, n) {
  let { alg: r, secret: i } = e,
    a = n === `decrypt` || n === `sign`;
  if (i && t instanceof Uint8Array) return [ye, t];
  if (ce(t)) {
    if (i ? !de(t) : !(a ? le(t) : ue(t)))
      throw TypeError(
        i
          ? `JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present`
          : `JSON Web Key for this operation must be a ${a ? `private` : `public`} JWK`,
      );
    return (_e(e, t, n), [Se, t]);
  }
  if (!re(t))
    throw TypeError(
      i
        ? u(r, t, `CryptoKey`, `KeyObject`, `JSON Web Key`, `Uint8Array`)
        : u(r, t, `CryptoKey`, `KeyObject`, `JSON Web Key`),
    );
  if (i) {
    if (t.type !== `secret`)
      throw TypeError(
        `${T(t)} instances for symmetric algorithms must be of type "secret"`,
      );
  } else {
    if (t.type === `secret`)
      throw TypeError(
        `${T(t)} instances for asymmetric algorithms must not be of type "secret"`,
      );
    let e = a ? `private` : `public`;
    if ((t.type === `public` || t.type === `private`) && t.type !== e) {
      let r =
        n === `sign`
          ? `signing`
          : n === `verify`
            ? `verifying`
            : `${n.slice(0, -1)}tion`;
      throw TypeError(
        `${T(t)} instances for asymmetric algorithm ${r} must be of type "${e}"`,
      );
    }
  }
  return te(t) ? [be, t] : [xe, t];
}
const ye = 0,
  be = 1,
  xe = 2,
  Se = 3;
let E;
const Ce = {
  __proto__: null,
  prime256v1: `P-256`,
  secp384r1: `P-384`,
  secp521r1: `P-521`,
};
function D(e, t, n) {
  E ||= new WeakMap();
  let r = E.get(e);
  return (
    n && (r ? (r[t] = n) : E.set(e, { __proto__: null, [t]: n })),
    n ?? r?.[t]
  );
}
const we = async (e, t, n) =>
    D(e, n.alg) ?? D(e, n.alg, await ge(n, { ...t, alg: n.alg })),
  Te = (e, t) => {
    let n = D(e, t.alg);
    if (n) return n;
    let r = e.type === `public`,
      i = t.usages[+!r],
      { asymmetricKeyType: a } = e,
      o = Ce[e.asymmetricKeyDetails?.namedCurve],
      s = t.resolve?.({ crv: o, asymmetricKeyType: a }) ?? t.subtle;
    return D(e, t.alg, e.toCryptoKey(s, r, i));
  };
async function Ee(e, t, n) {
  let r = ve(e, t, n);
  switch (r[0]) {
    case 0:
    case 1:
      return r[1];
    case 3: {
      let t = r[1];
      if (t.k) return S(t.k);
      if (!Object.isFrozen(t)) {
        let { key_ops: e } = t;
        (Array.isArray(e) && Object.freeze(e), Object.freeze(t));
      }
      return we(t, t, e);
    }
    case 2: {
      let t = r[1];
      return t.type === `secret`
        ? t.export()
        : `toCryptoKey` in t && typeof t.toCryptoKey == `function`
          ? Te(t, e)
          : we(t, t.export({ format: `jwk` }), e);
    }
  }
}
function O(e) {
  let t = { __proto__: null };
  for (let n in e) t[n] = { ...e[n], alg: n };
  return t;
}
const De = [
    [`encrypt`, `wrapKey`],
    [`decrypt`, `unwrapKey`],
  ],
  Oe = [[], [`deriveBits`]],
  k = [[], []];
function A(e) {
  return {
    kty: [`RSA`],
    subtle: { name: `RSA-OAEP`, hash: `SHA-${e}` },
    usages: De,
    ops: [`wrapKey`, `unwrapKey`],
  };
}
function j() {
  return {
    kty: [`EC`, `OKP`],
    subtle: { name: `ECDH` },
    resolve: ({ kty: e, crv: t, asymmetricKeyType: n }) => {
      if (t === `X25519` || n === `x25519`) return { name: `X25519` };
      if (e === `OKP`)
        throw new h(
          `Invalid or unsupported JWK "alg" (Algorithm) Parameter value`,
        );
      return { name: `ECDH`, namedCurve: t };
    },
    usages: Oe,
    ops: [void 0, `deriveBits`],
  };
}
function M(e, t = !1) {
  return {
    kty: [`oct`],
    secret: !0,
    subtle: { name: t ? `AES-GCM` : `AES-KW`, length: e },
    usages: k,
    ops: t ? [`encrypt`, `decrypt`] : [`wrapKey`, `unwrapKey`],
  };
}
function N() {
  return {
    kty: [`oct`],
    secret: !0,
    subtle: { name: `PBKDF2` },
    usages: k,
    ops: [`deriveBits`, `deriveBits`],
  };
}
const ke = O({
    dir: {
      kty: [`oct`],
      secret: !0,
      subtle: { name: `AES-GCM` },
      usages: k,
      ops: [`encrypt`, `decrypt`],
    },
    "RSA-OAEP": A(1),
    "RSA-OAEP-256": A(256),
    "RSA-OAEP-384": A(384),
    "RSA-OAEP-512": A(512),
    "ECDH-ES": j(),
    "ECDH-ES+A128KW": j(),
    "ECDH-ES+A192KW": j(),
    "ECDH-ES+A256KW": j(),
    A128KW: M(128),
    A192KW: M(192),
    A256KW: M(256),
    A128GCMKW: M(128, !0),
    A192GCMKW: M(192, !0),
    A256GCMKW: M(256, !0),
    "PBES2-HS256+A128KW": N(),
    "PBES2-HS384+A192KW": N(),
    "PBES2-HS512+A256KW": N(),
  }),
  Ae = [`encrypt`, `decrypt`];
function P(e, t = !1) {
  return {
    kty: [`oct`],
    secret: !0,
    subtle: { name: t ? `AES-CBC` : `AES-GCM`, length: e },
    usages: k,
    ops: Ae,
    cekBits: e,
    ivBits: t ? 128 : 96,
    cbc: t,
  };
}
O({
  A128GCM: P(128),
  A192GCM: P(192),
  A256GCM: P(256),
  "A128CBC-HS256": P(256, !0),
  "A192CBC-HS384": P(384, !0),
  "A256CBC-HS512": P(512, !0),
});
const je = { __proto__: null, b64: !0 };
function Me(e, t) {
  if (
    t !== void 0 &&
    (!Array.isArray(t) || t.some((e) => typeof e != `string`))
  )
    throw TypeError(`"${e}" option must be an array of strings`);
  if (t) return new Set(t);
}
function Ne(e, t) {
  let { crit: n } = t ?? {};
  if (Array.isArray(n) && new Set(n).size !== n.length)
    throw new e(
      `"crit" (Critical) Header Parameter MUST NOT contain duplicate values`,
    );
}
function Pe(e, t, n, r, i) {
  if (i.crit !== void 0 && r?.crit === void 0)
    throw new e(
      `"crit" (Critical) Header Parameter MUST be integrity protected`,
    );
  if (!r || r.crit === void 0) return [];
  if (
    !Array.isArray(r.crit) ||
    r.crit.length === 0 ||
    r.crit.some((e) => typeof e != `string` || e.length === 0)
  )
    throw new e(
      `"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present`,
    );
  let a = n === void 0 ? t : { __proto__: null, ...n, ...t };
  for (let t of r.crit) {
    if (!(t in a))
      throw new h(`Extension Header Parameter "${t}" is not recognized`);
    if (!Object.hasOwn(i, t) || i[t] === void 0)
      throw new e(`Extension Header Parameter "${t}" is missing`);
    if (a[t] && (!Object.hasOwn(r, t) || r[t] === void 0))
      throw new e(
        `Extension Header Parameter "${t}" MUST be integrity protected`,
      );
  }
  return r.crit;
}
async function Fe(e, t, n) {
  return t instanceof Uint8Array
    ? crypto.subtle.importKey(`raw`, t, e.subtle, !1, [n])
    : (c(t, e.subtle, n), e.minRsaBits && s(e.alg, t), t);
}
async function Ie(e, t, n) {
  let r = await Fe(e, t, `sign`),
    i = await crypto.subtle.sign(e.signing, r, n);
  return new Uint8Array(i);
}
async function Le(e, t, n, r) {
  let i = await Fe(e, t, `verify`);
  try {
    return await crypto.subtle.verify(e.signing, i, n, r);
  } catch {
    return !1;
  }
}
const F = [[`verify`], [`sign`]];
function I(e) {
  let t = { name: `HMAC`, hash: `SHA-${e}` };
  return { kty: [`oct`], secret: !0, subtle: t, signing: t, usages: F };
}
function L(e, t) {
  let n = { name: t ? `RSA-PSS` : `RSASSA-PKCS1-v1_5`, hash: `SHA-${e}` };
  return {
    kty: [`RSA`],
    subtle: n,
    signing: t ? { ...n, saltLength: t } : n,
    usages: F,
    minRsaBits: 2048,
  };
}
function Re(e, t) {
  return {
    kty: [`EC`],
    crv: e,
    subtle: { name: `ECDSA`, namedCurve: e },
    signing: { name: `ECDSA`, hash: `SHA-${t}` },
    usages: F,
  };
}
function ze() {
  let e = { name: `Ed25519` };
  return { kty: [`OKP`], crv: `Ed25519`, subtle: e, signing: e, usages: F };
}
function Be(e) {
  let t = { name: `ML-DSA-${e}` };
  return { kty: [`AKP`], subtle: t, signing: t, usages: F };
}
const Ve = O({
  HS256: I(256),
  HS384: I(384),
  HS512: I(512),
  RS256: L(256),
  RS384: L(384),
  RS512: L(512),
  PS256: L(256, 32),
  PS384: L(384, 48),
  PS512: L(512, 64),
  ES256: Re(`P-256`, 256),
  ES384: Re(`P-384`, 384),
  ES512: Re(`P-521`, 512),
  EdDSA: ze(),
  Ed25519: ze(),
  "ML-DSA-44": Be(44),
  "ML-DSA-65": Be(65),
  "ML-DSA-87": Be(87),
});
function He(e) {
  let t = typeof e == `string` ? Ve[e] : void 0;
  if (!t)
    throw new h(
      `alg ${e} is not supported either by JOSE or your javascript runtime`,
    );
  return t;
}
function Ue(e) {
  return [e && Me(`algorithms`, e.algorithms), e?.crit];
}
async function We(t, n, a) {
  let { protected: o, header: s, payload: c } = t,
    l = {};
  o && (l = he(o, g, `JWS Protected Header is invalid`));
  let u;
  if (s !== void 0) {
    if (!se(l, s))
      throw new g(
        `JWS Protected and JWS Unprotected Header Parameter names must be disjoint`,
      );
    u = { ...l, ...s };
  } else u = l;
  let d = Pe(g, je, n[1], l, u),
    f = !0;
  if (d.includes(`b64`) && ((f = l.b64), typeof f != `boolean`))
    throw new g(
      `The "b64" (base64url-encode payload) Header Parameter must be a boolean`,
    );
  let { alg: p } = u;
  if (typeof p != `string` || !p)
    throw new g(`JWS "alg" (Algorithm) Header Parameter missing or invalid`);
  if (n[0] && !n[0].has(p))
    throw new m(`"alg" (Algorithm) Header Parameter value not allowed`);
  if (f) {
    if (typeof c != `string`) throw new g(`JWS Payload must be a string`);
  } else if (typeof c != `string` && !(c instanceof Uint8Array))
    throw new g(`JWS Payload must be a string or an Uint8Array instance`);
  let h = !1;
  typeof a == `function` && ((a = await a(l, t)), (h = !0));
  let _ = He(p),
    v = r(
      o === void 0 ? new Uint8Array() : i(o),
      i(`.`),
      typeof c == `string`
        ? f
          ? (n[2] ??= me(c, `payload`, g))
          : e.encode(c)
        : c,
    ),
    y = pe(t.signature, `signature`, g),
    b = await Ee(_, a, `verify`);
  if (!(await Le(_, b, y, v))) throw new ee();
  let x;
  return (
    (x = f ? pe(c, `payload`, g) : typeof c == `string` ? e.encode(c) : c),
    [x, l, f, b, h]
  );
}
async function Ge(e, n, r) {
  if ((e instanceof Uint8Array && (e = t.decode(e)), typeof e != `string`))
    throw new g(`Compact JWS must be a string or Uint8Array`);
  let { 0: i, 1: a, 2: o, length: s } = e.split(`.`);
  if (s !== 3) throw new g(`Invalid Compact JWS`);
  return We({ payload: a, protected: i, signature: o }, n, r);
}
const R = (e) => Math.floor(e.getTime() / 1e3),
  Ke = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 31557600 },
  qe =
    /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i,
  z = `check_failed`;
function B(e) {
  let t = qe.exec(e);
  if (!t || (t[4] && t[1])) throw TypeError(`Invalid time period format`);
  let n = parseFloat(t[2]),
    r = Math.round(n * Ke[t[3][0].toLowerCase()]);
  return t[1] === `-` || t[4] === `ago` ? -r : r;
}
function V(e, t) {
  if (!Number.isFinite(t)) throw TypeError(`Invalid ${e} input`);
  return t;
}
function H(e, t) {
  return typeof e == `number`
    ? V(t, e)
    : e instanceof Date
      ? V(t, R(e))
      : R(new Date()) + B(e);
}
const Je = (e) =>
    e.includes(`/`) ? e.toLowerCase() : `application/${e.toLowerCase()}`,
  Ye = (e, t) =>
    typeof e == `string`
      ? t.includes(e)
      : Array.isArray(e)
        ? t.some((t) => e.includes(t))
        : !1;
function U(e, t, n = !1) {
  let r = e[t];
  if (r !== void 0 || n) {
    if (typeof r != `number`)
      throw new f(`"${t}" claim must be a number`, e, t, `invalid`);
    return r;
  }
}
function W(e, t) {
  throw new f(`unexpected "${t}" claim value`, e, t, z);
}
function Xe(e, t, r = {}) {
  let i;
  try {
    i = JSON.parse(n.decode(t));
  } catch {}
  if (!w(i)) throw new _(`JWT Claims Set must be a top-level JSON object`);
  let { typ: a } = r;
  if (a && (typeof e.typ != `string` || Je(e.typ) !== Je(a)))
    throw new f(`unexpected "typ" JWT header value`, i, `typ`, z);
  let {
      requiredClaims: o = [],
      issuer: s,
      subject: c,
      audience: l,
      maxTokenAge: u,
    } = r,
    d = [...o];
  (u !== void 0 && d.push(`iat`),
    l !== void 0 && d.push(`aud`),
    c !== void 0 && d.push(`sub`),
    s !== void 0 && d.push(`iss`));
  for (let e of new Set(d.reverse()))
    if (!Object.hasOwn(i, e))
      throw new f(`missing required "${e}" claim`, i, e, `missing`);
  (s !== void 0 && !(Array.isArray(s) ? s : [s]).includes(i.iss) && W(i, `iss`),
    c !== void 0 && i.sub !== c && W(i, `sub`),
    l !== void 0 && !Ye(i.aud, typeof l == `string` ? [l] : l) && W(i, `aud`));
  let { clockTolerance: m } = r,
    h = 0;
  if (typeof m == `string`) h = B(m);
  else if (m !== void 0) {
    if (typeof m != `number`)
      throw TypeError(`Invalid clockTolerance option type`);
    h = m;
  }
  V(`clockTolerance option`, h);
  let { currentDate: g } = r,
    v = V(`currentDate option`, R(g || new Date())),
    y = U(i, `iat`, u !== void 0),
    b = U(i, `nbf`);
  if (b !== void 0 && b > v + h)
    throw new f(`"nbf" claim timestamp check failed`, i, `nbf`, z);
  let x = U(i, `exp`);
  if (x !== void 0 && x <= v - h)
    throw new p(`"exp" claim timestamp check failed`, i, `exp`, z);
  if (u !== void 0) {
    let e = v - y,
      t = typeof u == `number` ? u : B(u);
    if (e - h > t)
      throw new p(
        `"iat" claim timestamp check failed (too far in the past)`,
        i,
        `iat`,
        z,
      );
    if (e < 0 - h)
      throw new f(
        `"iat" claim timestamp check failed (it should be in the past)`,
        i,
        `iat`,
        z,
      );
  }
  return i;
}
var Ze = class {
  #e;
  constructor(e) {
    if (!w(e)) throw TypeError(`JWT Claims Set MUST be an object`);
    this.#e = structuredClone(e);
  }
  data() {
    return e.encode(JSON.stringify(this.#e));
  }
  get iss() {
    return this.#e.iss;
  }
  set iss(e) {
    this.#e.iss = e;
  }
  get sub() {
    return this.#e.sub;
  }
  set sub(e) {
    this.#e.sub = e;
  }
  get aud() {
    return this.#e.aud;
  }
  set aud(e) {
    this.#e.aud = e;
  }
  set jti(e) {
    this.#e.jti = e;
  }
  set nbf(e) {
    this.#e.nbf = H(e, `setNotBefore`);
  }
  set exp(e) {
    this.#e.exp = H(e, `setExpirationTime`);
  }
  set iat(e) {
    e === void 0
      ? (this.#e.iat = R(new Date()))
      : typeof e == `string`
        ? (this.#e.iat = V(`setIssuedAt`, R(new Date()) + B(e)))
        : (this.#e.iat = H(e, `setIssuedAt`));
  }
};
async function Qe(e, t, n) {
  let r = await Ge(e, Ue(n), t);
  if (!r[2]) throw new _(`JWTs MUST NOT use unencoded payload`);
  let i = { payload: Xe(r[1], r[0], n), protectedHeader: r[1] };
  return typeof t == `function` ? { ...i, key: r[3] } : i;
}
function $e(e) {
  return e?.b64 === !1 && Array.isArray(e.crit) && e.crit.includes(`b64`);
}
async function et(e, t) {
  let { protectedHeader: n, unprotectedHeader: a } = e;
  if (!n && !a)
    throw new g(
      `either setProtectedHeader or setUnprotectedHeader must be called before #sign()`,
    );
  if (!se(n, a))
    throw new g(
      `JWS Protected and JWS Unprotected Header Parameter names must be disjoint`,
    );
  let o = { ...n, ...a };
  Ne(g, n);
  let s = Pe(g, je, e.crit, n, o),
    c = !0;
  if (s.includes(`b64`) && ((c = n.b64), typeof c != `boolean`))
    throw new g(
      `The "b64" (base64url-encode payload) Header Parameter must be a boolean`,
    );
  let { alg: l } = o;
  if (typeof l != `string` || !l)
    throw new g(`JWS "alg" (Algorithm) Header Parameter missing or invalid`);
  let u = He(l),
    d,
    f;
  if (c) {
    let t = (e.encoded ??= []);
    ((t[0] ??= C(e.payload)), (t[1] ??= i(t[0])), (d = t[0]), (f = t[1]));
  } else ((f = e.payload), (d = ``));
  let p, m;
  n
    ? ((p = C(JSON.stringify(n))), (m = i(p)))
    : ((p = ``), (m = new Uint8Array()));
  let h = r(m, i(`.`), f),
    _ = { signature: C(await Ie(u, await Ee(u, t, `sign`), h)), payload: d };
  return (n && (_.protected = p), a && (_.header = a), _);
}
var tt = class {
    #e;
    #t;
    #n;
    constructor(e) {
      if (!(e instanceof Uint8Array))
        throw TypeError(`payload must be an instance of Uint8Array`);
      this.#e = e;
    }
    setProtectedHeader(e) {
      return (fe(this.#t, `setProtectedHeader`), (this.#t = e), this);
    }
    setUnprotectedHeader(e) {
      return (fe(this.#n, `setUnprotectedHeader`), (this.#n = e), this);
    }
    async sign(e, t) {
      return et(
        {
          payload: this.#e,
          protectedHeader: this.#t,
          unprotectedHeader: this.#n,
          crit: t?.crit,
        },
        e,
      );
    }
  },
  nt = class {
    #e;
    #t;
    constructor(e) {
      this.#e = new tt(e);
    }
    setProtectedHeader(e) {
      return (this.#e.setProtectedHeader(e), (this.#t = e), this);
    }
    async sign(e, t) {
      if ($e(this.#t))
        throw TypeError(
          `use the flattened module for creating JWS with b64: false`,
        );
      let n = await this.#e.sign(e, t);
      return `${n.protected}.${n.payload}.${n.signature}`;
    }
  },
  rt = class {
    #e;
    #t;
    constructor(e = {}) {
      this.#t = new Ze(e);
    }
    setIssuer(e) {
      return ((this.#t.iss = e), this);
    }
    setSubject(e) {
      return ((this.#t.sub = e), this);
    }
    setAudience(e) {
      return ((this.#t.aud = e), this);
    }
    setJti(e) {
      return ((this.#t.jti = e), this);
    }
    setNotBefore(e) {
      return ((this.#t.nbf = e), this);
    }
    setExpirationTime(e) {
      return ((this.#t.exp = e), this);
    }
    setIssuedAt(e) {
      return ((this.#t.iat = e), this);
    }
    setProtectedHeader(e) {
      return ((this.#e = e), this);
    }
    async sign(e, t) {
      let n = new nt(this.#t.data());
      if ((n.setProtectedHeader(this.#e), $e(this.#e)))
        throw new _(`JWTs MUST NOT use unencoded payload`);
      return n.sign(e, t);
    }
  };
const it = `"alg" (Algorithm)`;
function at(e = `JWK "alg" (Algorithm) Parameter`) {
  throw new h(`Invalid or unsupported ${e} value`);
}
function ot(e, t) {
  return (typeof e == `string` ? (Ve[e] ?? ke[e]) : void 0) ?? at(t);
}
const G = (e, t) => {
    if (e.byteLength !== t.length) return !1;
    for (let n = 0; n < e.byteLength; n++) if (e[n] !== t[n]) return !1;
    return !0;
  },
  st = (e) => ({ data: e, pos: 0 }),
  K = (e) => {
    let t = e.data[e.pos++];
    if (t === void 0) throw Error(`Unexpected end of ASN.1 input`);
    return t;
  },
  q = (e) => {
    let t = K(e);
    if (t & 128) {
      let n = t & 127,
        r = 0;
      for (let t = 0; t < n; t++) r = (r << 8) | K(e);
      return r;
    }
    return t;
  },
  J = (e, t, n) => {
    if (K(e) !== t) throw Error(n);
  },
  ct = (e, t) => {
    if (t < 0 || e.pos + t > e.data.length)
      throw Error(`Unexpected end of ASN.1 input`);
    let n = e.data.subarray(e.pos, e.pos + t);
    return ((e.pos += t), n);
  },
  lt = (e) => {
    J(e, 6, `Expected algorithm OID`);
    let t = q(e);
    return ct(e, t);
  };
function ut(e, t) {
  if (
    (J(e, 48, `Invalid ${t === `spki` ? `SPKI` : `PKCS#8`} structure`),
    q(e),
    t === `pkcs8`)
  ) {
    J(e, 2, `Expected version field`);
    let t = q(e);
    e.pos += t;
  }
  (J(e, 48, `Expected algorithm identifier`), q(e));
}
const dt = (e) => {
    let t = lt(e);
    if (G(t, [43, 101, 110])) return `X25519`;
    if (!G(t, [42, 134, 72, 206, 61, 2, 1]))
      throw Error(`Unsupported key algorithm`);
    J(e, 6, `Expected curve OID`);
    let n = q(e),
      r = ct(e, n);
    if (G(r, [42, 134, 72, 206, 61, 3, 1, 7])) return `P-256`;
    if (G(r, [43, 129, 4, 0, 34])) return `P-384`;
    if (G(r, [43, 129, 4, 0, 35])) return `P-521`;
    throw Error(`Unsupported named curve`);
  },
  ft = async (e, t, n, r) => {
    let i = ot(n, it);
    i.secret && at(it);
    let a = e === `spki`,
      o;
    if (i.resolve)
      try {
        let n = st(t);
        (ut(n, e), (o = i.resolve({ crv: dt(n) })));
      } catch {
        throw new h(`Invalid or unsupported key format`);
      }
    else o = i.subtle;
    return crypto.subtle.importKey(e, t, o, r?.extractable ?? a, i.usages[+!a]);
  },
  pt = (e, t) => ae(e.replace(t, ``)),
  mt = (e, t, n) => {
    let r = pt(e, /(?:-----(?:BEGIN|END) PRIVATE KEY-----|\s)/g);
    return ft(`pkcs8`, r, t, n);
  };
function ht(e) {
  let t = typeof e == `string` ? Ve[e] : void 0;
  if (!t || t.secret)
    throw new h(`Unsupported "alg" value for a JSON Web Key Set`);
  return t;
}
function gt(e) {
  if (!e || typeof e != `object`) return !1;
  let { keys: t } = e;
  return Array.isArray(t) && t.every(w);
}
var _t = class {
  #e;
  #t = new WeakMap();
  constructor(e) {
    if (!gt(e)) throw new v(`JSON Web Key Set malformed`);
    this.#e = structuredClone(e);
  }
  jwks() {
    return this.#e;
  }
  async getKey(e, t) {
    let { alg: n, kid: r } = { ...e, ...t?.header },
      i = ht(n),
      a = this.#e.keys.filter(
        (e) =>
          i.kty.includes(e.kty) &&
          (typeof r != `string` || r === e.kid) &&
          ((typeof e.alg != `string` && e.kty !== `AKP`) || n === e.alg) &&
          (typeof e.use != `string` || e.use === `sig`) &&
          (!Array.isArray(e.key_ops) || e.key_ops.includes(`verify`)) &&
          (!i.crv || e.crv === i.crv),
      ),
      { 0: o, length: s } = a;
    if (s === 0) throw new y();
    if (s !== 1) {
      let e = new b(),
        t = this.#t;
      throw (
        (e[Symbol.asyncIterator] = async function* () {
          for (let e of a)
            try {
              yield await vt(t, e, i);
            } catch {}
        }),
        e
      );
    }
    return vt(this.#t, o, i);
  }
};
async function vt(e, t, n) {
  let r = e.get(t) || e.set(t, { __proto__: null }).get(t);
  if (r[n.alg] === void 0) {
    let e = await ge(n, { ...t, alg: n.alg, ext: !0 });
    if (e.type !== `public`)
      throw new v(`JSON Web Key Set members must be public keys`);
    r[n.alg] = e;
  }
  return r[n.alg];
}
function Y(e) {
  let t = new _t(e),
    n = async (e, n) => t.getKey(e, n);
  return (
    Object.defineProperty(n, "jwks", {
      value: () => structuredClone(t.jwks()),
    }),
    n
  );
}
function yt() {
  return (
    typeof WebSocketPair < `u` ||
    (typeof navigator < `u` && navigator.userAgent === `Cloudflare-Workers`) ||
    (typeof EdgeRuntime < `u` && EdgeRuntime === `vercel`)
  );
}
let X;
(typeof navigator > `u` ||
  !navigator.userAgent?.startsWith?.(`Mozilla/5.0 `)) &&
  (X = `jose/v6.2.9`);
const bt = Symbol();
async function xt(e, t, n, r = fetch) {
  let i = await r(e, {
    method: `GET`,
    signal: n,
    redirect: `manual`,
    headers: t,
  }).catch((e) => {
    throw e.name === `TimeoutError` ? new x() : e;
  });
  if (i.status !== 200)
    throw new d(`Expected 200 OK from the JSON Web Key Set HTTP response`);
  try {
    return await i.json();
  } catch {
    throw new d(`Failed to parse the JSON Web Key Set HTTP response as JSON`);
  }
}
const St = Symbol();
function Ct(e, t) {
  return !(
    typeof e != `object` ||
    !e ||
    !(`uat` in e) ||
    typeof e.uat != `number` ||
    Date.now() - e.uat >= t ||
    !(`jwks` in e) ||
    !w(e.jwks) ||
    !Array.isArray(e.jwks.keys) ||
    !Array.prototype.every.call(e.jwks.keys, w)
  );
}
var wt = class {
  #e;
  #t;
  #n;
  #r;
  #i;
  #a;
  #o;
  #s;
  #c;
  #l;
  constructor(e, t) {
    if (!(e instanceof URL)) throw TypeError(`url must be an instance of URL`);
    this.#e = new URL(e.href);
    let n = t ?? {};
    ((this.#t = typeof n.timeoutDuration == `number` ? n.timeoutDuration : 5e3),
      (this.#n =
        typeof n.cooldownDuration == `number` ? n.cooldownDuration : 3e4),
      (this.#r = typeof n.cacheMaxAge == `number` ? n.cacheMaxAge : 6e5),
      (this.#o = new Headers(n.headers)),
      X && !this.#o.has(`User-Agent`) && this.#o.set(`User-Agent`, X),
      this.#o.has(`accept`) ||
        (this.#o.set(`accept`, `application/json`),
        this.#o.append(`accept`, `application/jwk-set+json`)),
      (this.#s = n[bt]));
    let r = n[St];
    r !== void 0 &&
      ((this.#l = r),
      Ct(r, this.#r) && ((this.#i = this.#l.uat), (this.#c = Y(this.#l.jwks))));
  }
  pendingFetch() {
    return !!this.#a;
  }
  #u(e) {
    return typeof this.#i == `number` && Date.now() < this.#i + e;
  }
  coolingDown() {
    return this.#u(this.#n);
  }
  fresh() {
    return this.#u(this.#r);
  }
  jwks() {
    return this.#c?.jwks();
  }
  async getKey(e, t) {
    (!this.#c || !this.fresh()) && (await this.reload());
    try {
      return await this.#c(e, t);
    } catch (n) {
      if (n instanceof y && this.coolingDown() === !1)
        return (await this.reload(), this.#c(e, t));
      throw n;
    }
  }
  async reload() {
    (this.#a && yt() && (this.#a = void 0),
      (this.#a ||= xt(
        this.#e.href,
        this.#o,
        AbortSignal.timeout(this.#t),
        this.#s,
      )
        .then((e) => {
          ((this.#c = Y(e)),
            this.#l && ((this.#l.uat = Date.now()), (this.#l.jwks = e)),
            (this.#i = Date.now()));
        })
        .finally(() => {
          this.#a = void 0;
        })),
      await this.#a);
  }
};
function Tt(e, t) {
  let n = new wt(e, t),
    r = async (e, t) => n.getKey(e, t);
  return (
    Object.defineProperties(r, {
      coolingDown: { get: () => n.coolingDown(), enumerable: !0 },
      fresh: { get: () => n.fresh(), enumerable: !0 },
      reload: { value: () => n.reload(), enumerable: !0 },
      reloading: { get: () => n.pendingFetch(), enumerable: !0 },
      jwks: { value: () => n.jwks(), enumerable: !0 },
    }),
    r
  );
}
async function Et(e, t, n) {
  if (typeof e != `string` || e.indexOf(`-----BEGIN PRIVATE KEY-----`) !== 0)
    throw TypeError(`"pkcs8" must be PKCS#8 formatted string`);
  return mt(e, t, n);
}
var Dt = class extends Error {
  status;
  http;
  constructor(e, t, n = 400) {
    (super(t), (this.status = e), (this.http = n));
  }
};
const Ot = (e) => !!e.FIRESTORE_EMULATOR_HOST;
let kt = null;
function At(e) {
  return e.TEST_JWKS && Ot(e)
    ? Y(JSON.parse(e.TEST_JWKS))
    : ((kt ??= Tt(
        new URL(
          `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`,
        ),
        { cacheMaxAge: 216e5 },
      )),
      kt);
}
async function jt(e, t) {
  let n = /^Bearer\s+(.+)$/i.exec(t ?? ``);
  if (!n) throw new Dt(`unauthenticated`, `Sign in first.`, 401);
  try {
    let { payload: t } = await Qe(n[1], At(e), {
        issuer: `https://securetoken.google.com/${e.FIREBASE_PROJECT_ID}`,
        audience: e.FIREBASE_PROJECT_ID,
        algorithms: [`RS256`],
        clockTolerance: 30,
      }),
      r = typeof t.sub == `string` ? t.sub : ``;
    if (!r || r.length > 128) throw Error(`no sub`);
    if (typeof t.auth_time == `number` && t.auth_time > Date.now() / 1e3 + 30)
      throw Error(`auth_time`);
    return {
      uid: r,
      email: typeof t.email == `string` ? t.email : ``,
      emailVerified: t.email_verified === !0,
      admin: t.admin === !0,
    };
  } catch {
    throw new Dt(
      `unauthenticated`,
      `Invalid or expired sign-in. Sign in again.`,
      401,
    );
  }
}
const Mt = new Map();
function Nt(e) {
  if (!e)
    throw Error(
      `Service account key missing (wrangler secret put FIREBASE_SA_JSON)`,
    );
  let t = JSON.parse(e);
  if (!t.client_email || !t.private_key)
    throw Error(`Service account key is not valid JSON key`);
  return t;
}
async function Pt(e, t) {
  let n = Nt(e),
    r = `${n.client_email}|${t}`,
    i = Mt.get(r),
    a = Math.floor(Date.now() / 1e3);
  if (i && i.exp - 60 > a) return i.token;
  let o = await Et(n.private_key, `RS256`),
    s = await new rt({ scope: t })
      .setProtectedHeader({ alg: `RS256`, typ: `JWT` })
      .setIssuer(n.client_email)
      .setAudience(`https://oauth2.googleapis.com/token`)
      .setIssuedAt(a)
      .setExpirationTime(a + 3600)
      .sign(o),
    c = await fetch(`https://oauth2.googleapis.com/token`, {
      method: `POST`,
      headers: { "content-type": `application/x-www-form-urlencoded` },
      body: new URLSearchParams({
        grant_type: `urn:ietf:params:oauth:grant-type:jwt-bearer`,
        assertion: s,
      }),
    });
  if (!c.ok)
    throw Error(
      `OAuth token failed: ${c.status} ${(await c.text()).slice(0, 200)}`,
    );
  let l = await c.json();
  return (
    Mt.set(r, { token: l.access_token, exp: a + (l.expires_in || 3600) }),
    l.access_token
  );
}
const Ft = `https://firestore.googleapis.com/v1/projects/radiusmeet/databases/(default)/documents/`,
  It = {
    "Access-Control-Allow-Origin": `*`,
    "Access-Control-Allow-Headers": `authorization,content-type`,
    "Access-Control-Allow-Methods": `POST,OPTIONS`,
  },
  Z = (e) => new Response(null, { status: e, headers: It }),
  Q = new Map(),
  Lt = new Map(),
  $ = (e) => typeof e == `string` && /^[a-zA-Z0-9_-]{1,260}$/.test(e);
function Rt(e, t, n) {
  let r = t?.from?.stringValue,
    i = t?.to?.stringValue;
  if (!$(r) || !$(i) || ![r, i].includes(e) || r === i) return;
  let a = t.status?.stringValue;
  if (n)
    return a === `accepted` && n.senderUid?.stringValue === e
      ? [e === i ? r : i, `message`]
      : void 0;
  if (a === `pending` && e === r) return [i, `request`];
  if (a !== `accepted`) return;
  let o = t.via?.stringValue === `welcome`;
  if (e === (o ? r : i)) return [o ? i : r, `accepted`];
}
async function zt(e, t, n, r) {
  let i = e.fields.to.stringValue,
    a = e.fields.from.stringValue,
    o = (await n(`settings/welcome`))?.fields;
  if (!o?.enabled?.booleanValue || o.target?.stringValue !== i) return;
  let s = await n(`profiles/` + i + `?mask.fieldPaths=banned`);
  if (!s || s.fields?.banned?.booleanValue) return;
  let c =
      `projects/radiusmeet/databases/(default)/documents/conversations/` + t,
    l = (e) => ({ stringValue: e }),
    u = (e, t) =>
      fetch(Ft.slice(0, -1) + `:` + e, {
        method: `POST`,
        headers: r,
        body: JSON.stringify(t),
        redirect: `error`,
      }),
    { transaction: d } = await (await u(`beginTransaction`, {})).json();
  if (!d) throw Error(`Missing transaction`);
  let f = `?transaction=` + encodeURIComponent(d),
    [p, m, h, g] = await Promise.all([
      n(`contactLinks/` + t + f),
      n(`blocks/` + i + `/blocked/` + a + f),
      n(`blocks/` + a + `/blocked/` + i + f),
      n(`settings/welcome` + f),
    ]);
  if (
    p?.updateTime !== e.updateTime ||
    m ||
    h ||
    !g?.fields?.enabled?.booleanValue ||
    g.fields.target?.stringValue !== i
  ) {
    await u(`rollback`, { transaction: d });
    return;
  }
  let _ = { integerValue: String(Date.now()) },
    v = await u(`commit`, {
      writes: [
        {
          update: {
            name: c + `/messages/personal-welcome`,
            fields: {
              senderUid: l(i),
              body: l(`🎁 Welcome to Radius Meet`),
              kind: l(`gift`),
              payload: l(`personal-welcome`),
              createdAt: _,
            },
          },
          currentDocument: { exists: !1 },
        },
        {
          update: {
            name: c,
            fields: {
              members: { arrayValue: { values: [i, a].sort().map(l) } },
              lastBody: l(`🎁 Gift`),
              lastAt: _,
              lastSender: l(i),
            },
          },
          updateMask: {
            fieldPaths: [`members`, `lastBody`, `lastAt`, `lastSender`],
          },
          updateTransforms: [
            {
              fieldPath: "unread.`" + a + "`",
              increment: { integerValue: `1` },
            },
          ],
        },
      ],
      transaction: d,
    });
  if (!v.ok && v.status !== 409) throw Error(`Welcome commit failed`);
}
async function Bt(e, t) {
  if (e.method === `OPTIONS`) return Z(204);
  if (e.method !== `POST` || new URL(e.url).pathname !== `/notify`)
    return Z(404);
  if (Number(e.headers.get(`content-length`)) > 2048) return Z(413);
  let { pair: n, message: r } = (await e.json().catch(() => ({}))) || {};
  if (!$(n) || (r !== void 0 && !$(r))) return Z(400);
  let i = await jt(
    { FIREBASE_PROJECT_ID: `radiusmeet` },
    e.headers.get(`authorization`),
  ).catch(() => null);
  if (!i || !$(i.uid)) return Z(401);
  let a = i.uid,
    o = Date.now();
  for (let e of [Q, Lt]) for (let [t, n] of e) n.until < o && e.delete(t);
  let s = Lt.get(a) || { count: 0, until: o + 6e4 };
  if ((Lt.set(a, s), ++s.count > 40)) return Z(429);
  let c = n + `/` + (r || `contact`) + `/` + a;
  if (Q.has(c)) return Z(204);
  let l = t.FIREBASE_SA_JSON;
  if (
    JSON.parse(l).client_email !==
    `radiusmeet-notifications@radiusmeet.iam.gserviceaccount.com`
  )
    return Z(503);
  let u = {
    Authorization:
      `Bearer ` +
      (await Pt(
        l,
        `https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging`,
      )),
    "Content-Type": `application/json`,
  };
  async function d(e) {
    let t = await fetch(Ft + e, { headers: u, redirect: `error` });
    if (t.status === 404) return null;
    if (!t.ok) throw Error(`Firestore`);
    return t.json();
  }
  let f = await d(`contactLinks/` + n);
  if (!f) return Z(204);
  let p = r ? await d(`conversations/` + n + `/messages/` + r) : f;
  if (!p || !(Math.abs(o - Date.parse(p.updateTime)) < 12e4)) return Z(204);
  let m = Rt(a, f.fields, r ? p.fields : null);
  if (!m || n !== [a, m[0]].sort().join(`_`)) return Z(204);
  let [h, g] = m,
    [_, v, y] = await Promise.all([
      d(`blocks/` + a + `/blocked/` + h),
      d(`blocks/` + h + `/blocked/` + a),
      d(`profiles/` + a + `?mask.fieldPaths=banned`),
    ]);
  if (_ || v || !y || y.fields?.banned?.booleanValue) return Z(204);
  g === `accepted` &&
    t.WELCOME_GIFT === `enabled` &&
    (await zt(f, n, d, u).catch(() => console.warn(`Welcome delivery failed`)));
  let b = await d(
    `pushDevices/` + h + `/tokens?pageSize=10&orderBy=updated%20desc`,
  );
  if (Q.has(c)) return Z(204);
  Q.set(c, { until: o + 12e4 });
  for (let e of b?.documents || []) {
    let t = e.fields?.token?.stringValue;
    if (!t) continue;
    let n = await fetch(
      `https://fcm.googleapis.com/v1/projects/radiusmeet/messages:send`,
      {
        method: `POST`,
        headers: u,
        body: JSON.stringify({
          message: {
            token: t,
            android: { priority: `HIGH`, ttl: `3600s` },
            data: { uid: h, kind: g, event: p.updateTime + `:` + g },
          },
        }),
      },
    );
    (n.ok || console.warn(`FCM delivery failed`, n.status),
      await n.body?.cancel());
  }
  return Z(204);
}
var Vt = {
  fetch(e, t) {
    return Bt(e, t).catch(() => Z(503));
  },
};
export { Vt as default };
