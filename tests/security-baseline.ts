import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { hashPassword, hashSecret } from "../src/lib/auth";
import { db } from "../src/lib/db";

const base = "http://localhost:3000";

function request(path: string, init?: RequestInit) {
  return fetch(base + path, { redirect: "manual", ...init });
}

function post(path: string, data: object, headers: Record<string, string> = {}) {
  return request(path, { method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json", ...headers } });
}

async function checkAccess() {
  const publicPaths = ["/", "/login", "/register"];
  const nonces = new Set<string>();
  for (const path of publicPaths) {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    const policy = response.headers.get("content-security-policy") ?? "";
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce && !nonces.has(nonce), "Expected a fresh script nonce.");
    nonces.add(nonce);
    const html = await response.text();
    assert.match(html, new RegExp(`nonce="${nonce.replace(/[+]/g, "\\+")}"`));
    assert.doesNotMatch(html, /passwordHash|nationalIdCiphertext|nationalIdHash|PII_ENCRYPTION_KEY|DATABASE_URL|AUTH_SECRET/);
  }
  for (const path of ["/panel/admin", "/panel/guardian", "/panel/doctor", "/panel/support"]) {
    const response = await request(path);
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location") ?? "", base).pathname, "/login");
  }
  const restricted = [
    "/api/admin/audit-logs", "/api/admin/audit-logs?format=csv", "/api/admin/users/credentials",
    "/api/admin/guardian-content", "/api/admin/cases/local-test/assignment-history", "/api/cases/inbox",
    "/api/cases/call-requests", "/api/portal-banner",
  ];
  for (const path of restricted) {
    const response = await request(path);
    assert.equal(response.status, 403, path);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  }
  const crossOrigin = await post("/api/auth/password", {}, { Origin: "https://example.invalid" });
  assert.equal(crossOrigin.status, 403);
  assert.equal(crossOrigin.headers.has("set-cookie"), false);
}

function rateKeys(phone: string) {
  const now = Date.now();
  return ([["password", 15], ["otp", 10]] as const).flatMap(([scope, minutes]) => {
    const window = minutes * 60_000;
    const end = (Math.floor(now / window) + 1) * window;
    return [end - window, end, end + window].map((at) => hashSecret(`auth-rate:${scope}:${phone}:${at}`));
  });
}

async function checkAuthentication() {
  const suffix = String(randomInt(0, 10_000_000)).padStart(7, "0");
  const phone = `+98916${suffix}`;
  const unknown = `+98917${suffix}`;
  assert.equal(await db.user.count({ where: { phone: { in: [phone, unknown] } } }), 0, "Generate fresh fixture phones.");
  const password = "TemporarySecurity8256";
  const user = await db.user.create({
    data: { phone, role: "GUARDIAN", status: "ACTIVE", passwordHash: hashPassword(password), firstName: "Test", lastName: "Security" },
    select: { id: true },
  });
  try {
    const noUser = await post("/api/auth/password", { phone: unknown, password });
    const invalid = await post("/api/auth/password", { phone, password: "WrongTemporaryPassword" });
    assert.equal(noUser.status, 401);
    assert.equal(invalid.status, 401);
    assert.deepEqual(await noUser.json(), await invalid.json());

    const login = await post("/api/auth/password", { phone, password });
    assert.equal(login.status, 200);
    const cookieHeader = login.headers.get("set-cookie") ?? "";
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /SameSite=Lax/i);
    assert.match(login.headers.get("cache-control") ?? "", /no-store/);
    const cookie = cookieHeader.split(";")[0];
    const existingPassword = await post("/api/auth/password/set", { password: "AnotherTemporary8256" }, { cookie });
    assert.equal(existingPassword.status, 409);
    assert.equal((await request("/api/admin/audit-logs", { headers: { cookie } })).status, 403);

    const denied = await post("/api/auth/logout", {}, { cookie, Origin: "https://example.invalid" });
    assert.equal(denied.status, 403);
    assert.equal((await request("/api/cases/call-requests", { headers: { cookie } })).status, 200);
    assert.equal((await post("/api/auth/logout", {}, { cookie })).status, 200);
    assert.equal((await request("/api/cases/call-requests", { headers: { cookie } })).status, 403);

    // Initialize a rate-limit bucket at its limit to test the boundary without a burst of requests.
    const passwordWindowMs = 15 * 60_000;
    const end = (Math.floor(Date.now() / passwordWindowMs) + 1) * passwordWindowMs;
    await db.authRateBucket.updateMany({ where: { key: hashSecret(`auth-rate:password:${unknown}:${end}`) }, data: { count: 10 } });
    const limited = await post("/api/auth/password", { phone: unknown, password });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get("retry-after")) > 0);

    const requests = await Promise.all([
      post("/api/auth/otp/request", { phone: unknown, mode: "login" }),
      post("/api/auth/otp/request", { phone, mode: "register" }),
    ]);
    for (const otp of requests) {
      assert.equal(otp.status, 200);
      const payload = await otp.json();
      assert.deepEqual(Object.keys(payload).sort(), ["challengeId", "expiresIn"]);
      assert.equal(payload.expiresIn, 120);
    }
    const code = "756231";
    const challenge = await db.otpChallenge.create({
      data: { phone, purpose: "SIGN_IN", codeHash: hashSecret(code), expiresAt: new Date(Date.now() + 60_000) },
      select: { id: true },
    });
    const confirm = () => post("/api/auth/otp/verify", { challengeId: challenge.id, code });
    const responses = await Promise.all([confirm(), confirm()]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 400]);
    assert.equal(responses.filter((response) => response.headers.has("set-cookie")).length, 1);

    await db.user.update({ where: { id: user.id }, data: { role: "SUPPORT" } });
    const supportLogin = await post("/api/auth/password", { phone, password });
    assert.equal(supportLogin.status, 200);
    const supportCookie = supportLogin.headers.get("set-cookie")?.split(";")[0];
    const adminLogin = await post("/api/auth/password", { phone: "09120000001", password: "AdminDemo2026" });
    assert.equal(adminLogin.status, 200, "Run the local demo seed first.");
    const adminCookie = adminLogin.headers.get("set-cookie")?.split(";")[0];
    assert.ok(supportCookie && adminCookie);
    try {
      for (const status of ["SUSPENDED", "ACTIVE"]) {
        const change = await request(`/api/admin/support/${user.id}`, {
          method: "PATCH", body: JSON.stringify({ status }),
          headers: { "Content-Type": "application/json", cookie: adminCookie },
        });
        assert.equal(change.status, 200);
        assert.equal((await request("/api/cases/inbox", { headers: { cookie: supportCookie } })).status, 403);
      }
    } finally {
      await post("/api/auth/logout", {}, { cookie: adminCookie });
    }
  } finally {
    await db.$transaction([
      db.otpChallenge.deleteMany({ where: { phone: { in: [phone, unknown] } } }),
      db.authRateBucket.deleteMany({ where: { key: { in: [...rateKeys(phone), ...rateKeys(unknown)] } } }),
      db.auditLog.deleteMany({ where: { OR: [{ actorId: user.id }, { entityId: user.id, entityType: "User" }] } }),
      db.user.delete({ where: { id: user.id } }),
    ]);
  }
}

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/pdgrowth").hostname;
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(host), "Use a local demo database.");
  await checkAccess();
  await checkAuthentication();
  console.log("Security baseline passed.");
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
