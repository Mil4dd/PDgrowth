import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";

const origin = "http://localhost:3000";
const demoCase = "PD-DEMO-001";

async function login(phone: string, password: string) {
  const response = await fetch(`${origin}/api/auth/password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password }),
  });
  assert.equal(response.status, 200, `Login failed for ${phone}`);
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return cookie;
}

async function testCalls(sourceCaseId: string, guardian: string, support: string, otherGuardian: string, otherSupport: string) {
  const source = await db.patientCase.findUniqueOrThrow({
    where: { id: sourceCaseId },
    select: { childId: true, supporters: { where: { status: "ACTIVE", support: { phone: "+989120000002" } }, select: { supportId: true, assignedById: true }, take: 1 } },
  });
  assert.ok(source.supporters[0], "Demo support assignment is missing.");
  const fixture = await db.patientCase.create({
    data: { caseNumber: `TEST-CALL-${randomUUID()}`, childId: source.childId, status: "ACTIVE", supporters: { create: source.supporters[0] } },
    select: { id: true },
  });
  const endpoint = `${origin}/api/cases/call-requests`;
  const params = `?caseId=${fixture.id}`;
  const write = (cookie: string, method: string, body: object) => fetch(endpoint, { method, headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const list = async (cookie: string) => {
    const response = await fetch(endpoint + params, { headers: { cookie } });
    assert.equal(response.status, 200);
    return (await response.json()).items;
  };
  try {
    assert.equal((await fetch(endpoint)).status, 403);
    assert.equal((await write(otherGuardian, "POST", { caseId: fixture.id, note: "" })).status, 404);
    const data = { caseId: fixture.id, note: "Local call workflow fixture" };
    const opened = await write(guardian, "POST", data);
    assert.equal(opened.status, 201, await opened.clone().text());
    const { id } = await opened.json();
    assert.equal((await write(guardian, "POST", data)).status, 409);
    assert.equal((await list(otherGuardian)).length, 0);
    assert.equal((await list(otherSupport)).length, 0);
    assert.equal((await list(support))[0].status, "WAITING");
    assert.equal((await write(otherSupport, "PATCH", { id, status: "IN_PROGRESS" })).status, 409);
    assert.equal((await write(guardian, "PATCH", { id, status: "IN_PROGRESS" })).status, 403);
    assert.equal((await write(support, "PATCH", { id, status: "DONE" })).status, 409);
    assert.equal((await write(support, "PATCH", { id, status: "IN_PROGRESS" })).status, 200);
    assert.equal((await list(guardian))[0].status, "IN_PROGRESS");
    assert.equal((await write(support, "PATCH", { id, status: "DONE" })).status, 200);
    assert.equal((await list(guardian))[0].status, "DONE");
    assert.equal((await write(guardian, "POST", data)).status, 201);
  } finally {
    const requests = await db.callRequest.findMany({ where: { caseId: fixture.id }, select: { id: true } });
    await db.$transaction([
      db.auditLog.deleteMany({ where: { entityType: "CallRequest", entityId: { in: requests.map(({ id }) => id) } } }),
      db.callRequest.deleteMany({ where: { caseId: fixture.id } }),
      db.caseSupport.deleteMany({ where: { caseId: fixture.id } }),
      db.patientCase.delete({ where: { id: fixture.id } }),
    ]);
  }
}

async function main() {
  const databaseHost = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/pdgrowth").hostname;
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(databaseHost), "Use a local demo database.");
  const fixture = await db.patientCase.findUniqueOrThrow({
    where: { caseNumber: demoCase },
    select: { id: true, activities: { where: { publicSummary: { not: null }, internalNote: { not: null } }, take: 1, select: { publicSummary: true, internalNote: true } } },
  });
  const activity = fixture.activities[0];
  assert.ok(activity?.publicSummary && activity.internalNote, "Run the local demo seed first.");
  const endpoint = `${origin}/api/cases/${fixture.id}/conversation`;
  const conversationPage = `${origin}/panel/conversation/${fixture.id}`;
  const [guardian, doctor, support, otherGuardian, otherSupport, admin] = await Promise.all([
    login("09121234567", "LocalTest2026"),
    login("09120000004", "DoctorDemo2026"),
    login("09120000002", "SupportDemo2026"),
    login("09121111111", "DemoPatient2026"),
    login("09120000003", "SupportDemo2026"),
    login("09120000001", "AdminDemo2026"),
  ]);
  await testCalls(fixture.id, guardian, support, otherGuardian, otherSupport);
  const send = (cookie: string, body: string) => fetch(endpoint, {
    method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ body }),
  });
  const token = randomUUID();
  const ids: string[] = [];
  try {
    assert.equal((await fetch(endpoint)).status, 401);
    for (const cookie of [otherGuardian, otherSupport, admin]) {
      assert.equal((await fetch(endpoint, { headers: { cookie } })).status, 404);
      assert.equal((await send(cookie, "unauthorized test")).status, 404);
      assert.equal((await fetch(conversationPage, { headers: { cookie } })).status, 404);
    }
    for (const [index, cookie] of [guardian, doctor, support].entries()) {
      const response = await send(cookie, `${token}-member-${index}`);
      assert.equal(response.status, 201, await response.clone().text());
      ids.push((await response.json() as { id: string }).id);
    }
    for (const [cookie, visible, overview] of [[doctor, true, false], [support, true, false], [otherSupport, false, false], [admin, true, true]] as const) {
      const response = await fetch(`${origin}/api/cases/inbox`, { headers: { cookie } });
      assert.equal(response.status, 200);
      const inbox = await response.json();
      const item = inbox.items.find((entry: { caseId: string }) => entry.caseId === fixture.id);
      assert.equal(Boolean(item), visible);
      assert.equal(inbox.overview, overview);
      if (overview) {
        assert.equal(item.label, null);
        assert.ok(!JSON.stringify(inbox).includes(token));
      }
    }
    const author = await db.user.findUniqueOrThrow({ where: { phone: "+989120000002" } });
    const privateMessage = `${token}-private`;
    ids.push((await db.message.create({
      data: { threadId: fixture.id, authorId: author.id, visibility: "SUPPORT_INTERNAL", body: privateMessage },
    })).id);
    for (const [index, cookie] of [guardian, doctor, support].entries()) {
      const response = await fetch(endpoint, { headers: { cookie } });
      assert.equal(response.status, 200);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      const contents = await response.text();
      for (let message = 0; message < 3; message++) assert.ok(contents.includes(`${token}-member-${message}`));
      assert.ok(!contents.includes(privateMessage));
      assert.ok(!contents.includes(activity.internalNote));
      if (index === 2) continue;
      const panel = await fetch(`${origin}/panel/${index === 0 ? "guardian?section=cases" : "doctor"}`, { headers: { cookie } });
      assert.equal(panel.status, 200);
      const html = await panel.text();
      assert.ok(html.includes(activity.publicSummary));
      assert.ok(!html.includes(activity.internalNote));
      assert.doesNotMatch(html, /nationalIdCiphertext|nationalIdHash|passwordHash/);
      if (index === 0) {
        const links = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => new URL(href.replace(/&amp;/g, "&"), origin));
        assert.ok(links.some((link) => link.pathname === "/panel/guardian" &&
          link.searchParams.get("section") === "contact" && link.searchParams.get("case") === fixture.id));
        const home = await fetch(`${origin}/panel/guardian`, { headers: { cookie } });
        assert.ok(!(await home.text()).includes(activity.publicSummary));
        const contact = await fetch(`${origin}/panel/guardian?section=contact&case=${fixture.id}`, { headers: { cookie } });
        assert.equal(contact.status, 200);
        assert.match(await contact.text(), /id="case-message"/);
      } else {
        assert.equal((await fetch(conversationPage, { headers: { cookie } })).status, 200);
      }
    }
  } finally {
    await db.$transaction([
      db.auditLog.deleteMany({ where: { action: "CASE_MESSAGE_CREATED", entityId: { in: ids } } }),
      db.message.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }
  console.log("Conversation membership and private-note isolation passed.");
}

main().finally(() => db.$disconnect());
