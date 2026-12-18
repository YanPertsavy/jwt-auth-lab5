// Сквозная проверка работающего сервера: BASE_URL=http://localhost:8080 JWT_SECRET=... npm run smoke
const assert = require("assert");
const jwt = require("jsonwebtoken");

const BASE = process.env.BASE_URL || "http://localhost:8080";
const SECRET = process.env.JWT_SECRET;
const UA_A = "Mozilla/5.0 (Windows NT 10.0) Chrome/126.0";
const UA_B = "curl/8.5.0";

async function call(method, path, { body, token, ua } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (ua) headers["User-Agent"] = ua;
  const res = await fetch(BASE + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch (_) {}
  return { status: res.status, data };
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`ok  ${name}`);
}

(async () => {
  const user = { username: "u" + Date.now(), email: `u${Date.now()}@example.com`, password: "Passw0rd!x" };

  await check("signup returns 201 without tokens/password", async () => {
    const r = await call("POST", "/api/auth/signup", { body: user, ua: UA_A });
    assert.strictEqual(r.status, 201);
    assert.ok(!r.data.accessToken && !r.data.refreshToken && !r.data.password);
  });

  await check("duplicate signup -> 409", async () => {
    const r = await call("POST", "/api/auth/signup", { body: user, ua: UA_A });
    assert.strictEqual(r.status, 409);
  });

  await check("client-supplied roles are ignored", async () => {
    const u2 = { username: user.username + "r", email: "r" + user.email, password: user.password, roles: ["admin"] };
    assert.strictEqual((await call("POST", "/api/auth/signup", { body: u2, ua: UA_A })).status, 201);
    const s = await call("POST", "/api/auth/signin", { body: { username: u2.username, password: u2.password }, ua: UA_A });
    assert.deepStrictEqual(s.data.roles, ["user"]);
  });

  await check("signin without User-Agent -> 400", async () => {
    const res = await fetch(BASE + "/api/auth/signin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "" },
      body: JSON.stringify({ username: user.username, password: user.password })
    });
    assert.strictEqual(res.status, 400);
  });

  await check("wrong password / unknown user -> 401", async () => {
    const a = await call("POST", "/api/auth/signin", { body: { username: user.username, password: "nope" }, ua: UA_A });
    const b = await call("POST", "/api/auth/signin", { body: { username: "nobody", password: "nope" }, ua: UA_A });
    assert.strictEqual(a.status, 401);
    assert.strictEqual(b.status, 401);
    assert.deepStrictEqual(a.data, b.data);
  });

  let pair;
  await check("signin -> pair; access JWT is HS256, 15 min, correct payload", async () => {
    const r = await call("POST", "/api/auth/signin", { body: { username: user.username, password: user.password }, ua: UA_A });
    assert.strictEqual(r.status, 200);
    pair = r.data;
    assert.ok(!("password" in pair));
    const { header, payload } = jwt.decode(pair.accessToken, { complete: true });
    assert.strictEqual(header.alg, "HS256");
    assert.strictEqual(payload.exp - payload.iat, 900);
    assert.strictEqual(payload.type, "access");
    assert.strictEqual(payload.username, user.username);
    assert.deepStrictEqual(payload.roles, ["user"]);
    assert.ok(payload.sub);
    assert.ok(typeof pair.refreshToken === "string" && pair.refreshToken.length >= 40);
  });

  await check("protected route: valid / missing / garbage / alg=none / refresh-as-access", async () => {
    assert.strictEqual((await call("GET", "/api/test/user", { token: pair.accessToken })).status, 200);
    const missing = await call("GET", "/api/test/user");
    assert.strictEqual(missing.status, 401);
    assert.strictEqual(missing.data.code, "TOKEN_MISSING");
    assert.strictEqual((await call("GET", "/api/test/user", { token: "abc.def.ghi" })).data.code, "TOKEN_INVALID");
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: "1", type: "access", roles: ["admin"] })}.`;
    assert.strictEqual((await call("GET", "/api/test/admin", { token: none })).data.code, "TOKEN_INVALID");
    assert.strictEqual((await call("GET", "/api/test/user", { token: pair.refreshToken })).data.code, "TOKEN_INVALID");
  });

  if (SECRET) {
    await check("expired access -> TOKEN_EXPIRED; wrong type -> TOKEN_INVALID_TYPE; wrong secret -> TOKEN_INVALID", async () => {
      const base = { username: "x", roles: ["user"] };
      const expired = jwt.sign({ ...base, type: "access" }, SECRET, { algorithm: "HS256", subject: "1", expiresIn: -10 });
      assert.strictEqual((await call("GET", "/api/test/user", { token: expired })).data.code, "TOKEN_EXPIRED");
      const wrongType = jwt.sign({ ...base, type: "refresh" }, SECRET, { algorithm: "HS256", subject: "1", expiresIn: 60 });
      assert.strictEqual((await call("GET", "/api/test/user", { token: wrongType })).data.code, "TOKEN_INVALID_TYPE");
      const forged = jwt.sign({ ...base, type: "access" }, "x".repeat(40), { algorithm: "HS256", subject: "1", expiresIn: 60 });
      assert.strictEqual((await call("GET", "/api/test/user", { token: forged })).data.code, "TOKEN_INVALID");
    });
  }

  await check("user cannot open admin route -> 403", async () => {
    assert.strictEqual((await call("GET", "/api/test/admin", { token: pair.accessToken })).status, 403);
  });

  let pair2;
  await check("refresh (same User-Agent) -> new pair; old refresh is dead (reuse -> 401)", async () => {
    const r = await call("POST", "/api/auth/refresh", { body: { refreshToken: pair.refreshToken }, ua: UA_A });
    assert.strictEqual(r.status, 200);
    pair2 = r.data;
    assert.notStrictEqual(pair2.refreshToken, pair.refreshToken);
    const reuse = await call("POST", "/api/auth/refresh", { body: { refreshToken: pair.refreshToken }, ua: UA_A });
    assert.strictEqual(reuse.status, 401);
  });

  await check("VARIANT 8: refresh from another User-Agent -> 401 and token is burned", async () => {
    const r = await call("POST", "/api/auth/refresh", { body: { refreshToken: pair2.refreshToken }, ua: UA_B });
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.data.code, "REFRESH_TOKEN_CLIENT_MISMATCH");
    // даже с исходным клиентом тот же токен больше не работает -> нужен новый вход
    const again = await call("POST", "/api/auth/refresh", { body: { refreshToken: pair2.refreshToken }, ua: UA_A });
    assert.strictEqual(again.status, 401);
  });

  await check("new signin replaces previous refresh token; signin from another client rebinds", async () => {
    const s1 = await call("POST", "/api/auth/signin", { body: { username: user.username, password: user.password }, ua: UA_A });
    const s2 = await call("POST", "/api/auth/signin", { body: { username: user.username, password: user.password }, ua: UA_B });
    assert.strictEqual((await call("POST", "/api/auth/refresh", { body: { refreshToken: s1.data.refreshToken }, ua: UA_A })).status, 401);
    assert.strictEqual((await call("POST", "/api/auth/refresh", { body: { refreshToken: s2.data.refreshToken }, ua: UA_B })).status, 200);
  });

  await check("parallel refresh with one token: exactly one succeeds", async () => {
    const s = await call("POST", "/api/auth/signin", { body: { username: user.username, password: user.password }, ua: UA_A });
    const rs = await Promise.all([1, 2, 3, 4].map(() =>
      call("POST", "/api/auth/refresh", { body: { refreshToken: s.data.refreshToken }, ua: UA_A })));
    assert.strictEqual(rs.filter((r) => r.status === 200).length, 1);
  });

  await check("logout removes stored refresh hash", async () => {
    const s = await call("POST", "/api/auth/signin", { body: { username: user.username, password: user.password }, ua: UA_A });
    assert.strictEqual((await call("POST", "/api/auth/logout", { token: s.data.accessToken })).status, 200);
    assert.strictEqual((await call("POST", "/api/auth/refresh", { body: { refreshToken: s.data.refreshToken }, ua: UA_A })).status, 401);
    assert.strictEqual((await call("POST", "/api/auth/logout")).status, 401);
  });

  console.log(`\nAll ${passed} checks passed`);
})().catch((e) => {
  console.error("\nFAILED:", e.message);
  process.exit(1);
});
