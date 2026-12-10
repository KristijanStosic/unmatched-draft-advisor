import defaultConfig from "./firebaseConfig.js";

/* Online storage in Firebase, used through its REST API (no SDK). The data is one Firestore document, swiss/main:
   everyone can read it, only the signed-in admin (e-mail + password) can write it. */

const SESSION_KEY = "unmatched-swiss-session";
const DOC = "swiss/main";
export const ONE_DAY_DOC = "swissOneDay/main"; // one-day tournaments live in their own collection

export const cloudConfigured = (config = defaultConfig) => Boolean(config.apiKey && config.projectId);

const AUTH_ERRORS = {
  INVALID_LOGIN_CREDENTIALS: "Wrong e-mail or password.",
  INVALID_PASSWORD: "Wrong e-mail or password.",
  EMAIL_NOT_FOUND: "Wrong e-mail or password.",
  INVALID_EMAIL: "That e-mail address is not valid.",
  TOO_MANY_ATTEMPTS_TRY_LATER: "Too many attempts. Try again later.",
  USER_DISABLED: "This account is disabled.",
};

function safeStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createCloud({ config = defaultConfig, fetchFn = (...args) => fetch(...args), storage = safeStorage(), now = () => Date.now() } = {}) {
  const enabled = cloudConfigured(config);
  const docUrlOf = (doc) => `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/(default)/documents/${doc}`;
  let idToken = null;
  let expiresAt = 0;
  const readSession = () => { try { return JSON.parse(storage?.getItem(SESSION_KEY)) ?? null; } catch { return null; } };
  const writeSession = (s) => { try { s ? storage?.setItem(SESSION_KEY, JSON.stringify(s)) : storage?.removeItem(SESSION_KEY); } catch { /* the session just ends with the page */ } };
  let session = readSession(); // { email, refreshToken }

  const failure = async (response, fallback) => {
    let code = "";
    try { code = (await response.json())?.error?.message ?? ""; } catch { /* no body */ }
    return new Error(AUTH_ERRORS[code.split(" ")[0]] ?? `${fallback} (${response.status}${code ? `: ${code}` : ""})`);
  };

  async function signIn(email, password) {
    const response = await fetchFn(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
    });
    if (!response.ok) throw await failure(response, "Sign-in failed");
    const body = await response.json();
    idToken = body.idToken;
    expiresAt = now() + Number(body.expiresIn) * 1000;
    session = { email: body.email ?? email.trim(), refreshToken: body.refreshToken };
    writeSession(session);
    return session.email;
  }

  async function token() {
    if (idToken && now() < expiresAt - 60000) return idToken;
    if (!session?.refreshToken) throw new Error("Sign in to save online.");
    const response = await fetchFn(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`,
    });
    if (!response.ok) { signOut(); throw new Error("Your sign-in expired. Sign in again."); }
    const body = await response.json();
    idToken = body.id_token;
    expiresAt = now() + Number(body.expires_in) * 1000;
    session = { ...session, refreshToken: body.refresh_token ?? session.refreshToken };
    writeSession(session);
    return idToken;
  }

  function signOut() { idToken = null; expiresAt = 0; session = null; writeSession(null); }

  /** The online data as { json, updatedAt }, or null when nothing was saved yet. */
  async function load(doc = DOC) {
    const response = await fetchFn(`${docUrlOf(doc)}?key=${config.apiKey}`, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw await failure(response, "Could not load the online data");
    const fields = (await response.json()).fields ?? {};
    if (typeof fields.data?.stringValue !== "string") return null;
    return { json: fields.data.stringValue, updatedAt: Number(fields.updatedAt?.integerValue ?? 0) };
  }

  /** Replaces the online data (admin only). Returns the new updatedAt. */
  async function save(json, doc = DOC) {
    const bearer = await token();
    const updatedAt = now();
    const response = await fetchFn(`${docUrlOf(doc)}?updateMask.fieldPaths=data&updateMask.fieldPaths=updatedAt&key=${config.apiKey}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearer}` },
      body: JSON.stringify({ fields: { data: { stringValue: json }, updatedAt: { integerValue: String(updatedAt) } } }),
    });
    if (response.status === 401 || response.status === 403) throw new Error("This account is not allowed to save online.");
    if (!response.ok) throw await failure(response, "Could not save online");
    return updatedAt;
  }

  return { enabled, email: () => session?.email ?? null, signedIn: () => Boolean(session), signIn, signOut, load, save };
}
