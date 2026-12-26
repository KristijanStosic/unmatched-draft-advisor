import defaultConfig from "./firebaseConfig.js";
import { COLLECTIONS, joinData, splitData } from "./splitStore.js";

/* Online storage in Firebase, used through its REST API (no SDK). The data is one Firestore document, swiss/main:
   everyone can read it, only the signed-in admin (e-mail + password) can write it. */

const SESSION_KEY = "unmatched-swiss-session";
const DOC = "swiss/main";
export const ONE_DAY_DOC = "swissOneDay/main"; // one-day tournaments live in their own collection
export const PLAYOFF_DOC = "swissPlayoff/main"; // play-in / play-off events too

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

  const basePath = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/(default)/documents`;
  /** Every document of a collection as [{ id, json }]. */
  async function listDocs(collection) {
    const out = [];
    let pageToken = "";
    do {
      const response = await fetchFn(`${basePath}/${collection}?pageSize=300&key=${config.apiKey}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`, { cache: "no-store" });
      if (response.status === 404) return out;
      if (!response.ok) throw await failure(response, "Could not load the online data");
      const body = await response.json();
      for (const d of body.documents ?? []) {
        const data = d.fields?.data?.stringValue;
        if (typeof data === "string") out.push({ id: String(d.name).split("/").pop(), json: data });
      }
      pageToken = body.nextPageToken ?? "";
    } while (pageToken);
    return out;
  }
  async function deleteDoc(path) {
    const bearer = await token();
    const response = await fetchFn(`${basePath}/${path}?key=${config.apiKey}`, { method: "DELETE", headers: { Authorization: `Bearer ${bearer}` } });
    if (response.status === 401 || response.status === 403) throw new Error("This account is not allowed to save online.");
    if (!response.ok && response.status !== 404) throw await failure(response, "Could not save online");
  }

  let known = null; // path -> json of what is online as far as this page knows (null until loaded or saved once)

  /** All data from the collections as { json, updatedAt } (json = the combined data), or null when the collections are empty and the old single document is empty too. */
  async function loadAll() {
    const [groups, tournaments, players, meta, communities] = await Promise.all(["groups", "tournaments", "players", "meta", "communities"].map((k) => listDocs(COLLECTIONS[k])));
    if (!groups.length && !tournaments.length && !players.length && !communities.length) {
      known = new Map();
      return load(); // data saved before the split: still one document
    }
    known = new Map([
      ...groups.map((d) => [`${COLLECTIONS.groups}/${d.id}`, d.json]), ...tournaments.map((d) => [`${COLLECTIONS.tournaments}/${d.id}`, d.json]),
      ...players.map((d) => [`${COLLECTIONS.players}/${d.id}`, d.json]), ...meta.map((d) => [`${COLLECTIONS.meta}/${d.id}`, d.json]), ...communities.map((d) => [`${COLLECTIONS.communities}/${d.id}`, d.json]),
    ]);
    return { json: JSON.stringify(joinData({ groups, tournaments, players, meta, communities })), updatedAt: now() };
  }

  /** Saves the combined data into the collections (admin only): only documents that changed are written, documents that are gone are deleted. */
  async function saveAll(data) {
    if (!known) {
      known = new Map();
      const keys = ["groups", "tournaments", "players", "meta", "communities"];
      const lists = await Promise.all(keys.map((k) => listDocs(COLLECTIONS[k])));
      keys.forEach((k, i) => lists[i].forEach((d) => known.set(`${COLLECTIONS[k]}/${d.id}`, d.json)));
    }
    const docs = splitData(data), next = new Map(docs.map((d) => [d.path, d.json]));
    const writes = docs.filter((d) => known.get(d.path) !== d.json);
    const removes = [...known.keys()].filter((path) => !next.has(path));
    const bearer = await token();
    const updatedAt = now();
    for (let i = 0; i < writes.length; i += 8) {
      await Promise.all(writes.slice(i, i + 8).map(async (d) => {
        const mask = ["data", "updatedAt", ...(d.groupId ? ["groupId"] : [])].map((f) => `updateMask.fieldPaths=${f}`).join("&");
        const response = await fetchFn(`${basePath}/${d.path}?${mask}&key=${config.apiKey}`, {
          method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearer}` },
          body: JSON.stringify({ fields: { data: { stringValue: d.json }, updatedAt: { integerValue: String(updatedAt) }, ...(d.groupId ? { groupId: { stringValue: d.groupId } } : {}) } }),
        });
        if (response.status === 401 || response.status === 403) throw new Error("This account is not allowed to save online.");
        if (!response.ok) throw await failure(response, "Could not save online");
      }));
    }
    for (const path of removes) await deleteDoc(path);
    known = next;
    return updatedAt;
  }

  return { loadAll, saveAll, enabled, email: () => session?.email ?? null, signedIn: () => Boolean(session), signIn, signOut, load, save };
}
