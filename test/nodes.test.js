// Checks the n8n nodes without an n8n install: descriptions, REST-hook lifecycle, signed webhooks.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { QuickSop } = require("../dist/nodes/QuickSop/QuickSop.node.js");
const { QuickSopTrigger, verify, EVENTS } = require("../dist/nodes/QuickSop/QuickSopTrigger.node.js");
const { QuickSopApi } = require("../dist/credentials/QuickSopApi.credentials.js");
const pkg = require("../package.json");

const BASE = "https://api.example.test";
const sign = (secret, body, t) => `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

test("package lists the built nodes and credential (n8n community node rules)", () => {
  assert.ok(pkg.keywords.includes("n8n-community-node-package"));
  assert.ok(pkg.name.startsWith("n8n-nodes-"));
  for (const f of [...pkg.n8n.nodes, ...pkg.n8n.credentials]) assert.doesNotThrow(() => require(`../${f}`), f);
});

test("credential sends the key as a Bearer token and tests with /v1/me", () => {
  const c = new QuickSopApi();
  assert.equal(c.authenticate.properties.headers.Authorization, "=Bearer {{$credentials.apiKey}}");
  assert.equal(c.test.request.url, "/v1/me");
});

test("action node covers the same actions as Zapier, routed to API v1", () => {
  const d = new QuickSop().description;
  const ops = d.properties.filter((p) => p.name === "operation").flatMap((p) => p.options.map((o) => `${o.routing.request.method} ${o.routing.request.url}`));
  for (const want of ["POST /v1/people", "POST /v1/assignments", "GET /v1/signoffs", "GET /v1/check-sheets", "GET /v1/skills", "GET /v1/sops"]) assert.ok(ops.includes(want), want);
  // Every parameter that is shown somewhere has a default (n8n requires it).
  for (const p of d.properties) assert.ok("default" in p, p.name);
});

test("optional fields sit in collections and reach the request", () => {
  const d = new QuickSop().description;
  const opts = d.properties.filter((p) => p.name === "operation").flatMap((p) => p.options);
  const add = opts.find((o) => o.action === "Add a person").routing.request.body;
  assert.match(add.email, /additionalFields\.email/);
  assert.match(add.jobRoles, /additionalFields\.jobRoles/);
  const checks = opts.find((o) => o.action === "Get check sheets").routing.request.qs;
  assert.match(checks.result, /filters\.result/);
  assert.match(checks.since, /filters\.since/);
  for (const p of d.properties.filter((x) => x.type === "collection")) assert.deepEqual(p.default, {});
});

function hookCtx(staticData, calls, events = ["check_sheet.failed"]) {
  return {
    getWorkflowStaticData: () => staticData,
    getCredentials: async () => ({ baseUrl: BASE, apiKey: "qsk_x" }),
    getNodeWebhookUrl: () => "https://n8n.example.test/webhook/abc",
    getNodeParameter: () => events,
    helpers: { httpRequestWithAuthentication: async (cred, opts) => { calls.push([cred, opts.method, opts.url, opts.body]); return opts.method === "POST" ? { id: "w1", secret: "whsec_test" } : opts.method === "GET" ? { data: [{ id: "w1", url: "https://n8n.example.test/webhook/abc" }] } : { deleted: true }; } },
  };
}

test("trigger: subscribes when activated, checks, unsubscribes when deactivated", async () => {
  const node = new QuickSopTrigger();
  const data = {}; const calls = [];
  const ctx = hookCtx(data, calls);
  assert.equal(await node.webhookMethods.default.checkExists.call(ctx), false);
  await node.webhookMethods.default.create.call(ctx);
  assert.deepEqual(calls[0], ["quickSopApi", "POST", `${BASE}/v1/webhooks`, { url: "https://n8n.example.test/webhook/abc", events: ["check_sheet.failed"] }]);
  assert.equal(data.secret, "whsec_test");
  assert.equal(await node.webhookMethods.default.checkExists.call(ctx), true);
  await node.webhookMethods.default.delete.call(ctx);
  assert.equal(calls.at(-1)[1], "DELETE");
  assert.equal(data.webhookId, undefined);
  assert.equal(EVENTS.length, 18);
});

test("trigger: accepts correctly signed deliveries, rejects others", async () => {
  const node = new QuickSopTrigger();
  const body = JSON.stringify({ id: "evt_1", type: "check_sheet.failed", createdAt: "2026-12-13T09:05:00.000Z", data: { sopTitle: "Fryer clean down", failedItems: ["Valve"] } });
  const now = Math.floor(Date.now() / 1000);
  const run = async (header) => {
    let status = 200;
    const ctx = {
      getRequestObject: () => ({ rawBody: Buffer.from(body), body: JSON.parse(body) }),
      getWorkflowStaticData: () => ({ secret: "whsec_test" }),
      getHeaderData: () => ({ "quick-sop-signature": header }),
      getResponseObject: () => ({ status(s) { status = s; return this; }, send() {} }),
      helpers: { returnJsonArray: (a) => a.map((json) => ({ json })) },
    };
    return { out: await node.webhook.call(ctx), status };
  };
  const ok = await run(sign("whsec_test", body, now));
  assert.equal(ok.out.workflowData[0][0].json.sopTitle, "Fryer clean down");
  assert.equal(ok.out.workflowData[0][0].json.type, "check_sheet.failed");
  const bad = await run(sign("whsec_other", body, now));
  assert.equal(bad.status, 401);
  assert.equal(bad.out.noWebhookResponse, true);
  assert.equal(verify("whsec_test", body, sign("whsec_test", body, now - 3600), now), false);
});
