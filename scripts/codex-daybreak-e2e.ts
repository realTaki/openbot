import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-daybreak-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-daybreak-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const fakeCodex = join(root, "codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.167.2\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [
      { model: "gpt-6-sol", availableAccessPrograms: { cyber: ["standard", "daybreakBlue"] } },
      { model: "gpt-6-luna", availableAccessPrograms: { cyber: ["standard"] } },
    ] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
    case "thread/resume": {
      const threadId = message.method === "thread/start" ? "thread-" + (++threads) : params.threadId;
      return write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
    }
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const threadId = params.threadId;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
      write({ method: "item/completed", params: { threadId, turnId, item } });
      write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
      return;
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});
const report: { passed: boolean; turns: Array<{ model: string; program: string | null }>; error?: string } = {
  passed: false,
  turns: [],
};

try {
  await runCauseEffect(agents.initialize());
  await waitFor(
    "the account model list",
    () => agents.getStatus().providers?.find((provider) => provider.id === "codex")?.state === "available",
  );
  const models = agents.listModels();
  assert.equal(models.find((model) => model.id === "gpt-6-sol")?.daybreakBlue, true);
  assert.equal(models.find((model) => model.id === "gpt-6-luna")?.daybreakBlue, false);
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Daybreak picker",
      description: "Checks model and access program selection.",
      avatarSeed: "daybreak-picker",
      avatarHue: null,
      initialMessage: "Say hello.",
      provider: "codex",
      model: "gpt-6-sol",
    }),
  );
  await waitFor("the first message to complete", () =>
    agents.listQueue(agent.id).deliveries.some((entry) => entry.status === "completed"),
  );
  async function send(model: string, program: string | null) {
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: "Reply with Done." }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert(deliveryId);
    const delivery = await waitFor("the message to complete", () => {
      const entry = mailbox.getDelivery(deliveryId)?.delivery;
      return entry?.status === "completed" || entry?.status === "failed" ? entry : null;
    });
    assert.equal(delivery.status, "completed");
    const start = readFileSync(logPath, "utf8")
      .trim()
      .split("\n")
      .map((line): unknown => JSON.parse(line))
      .filter((entry) => isRecord(entry) && getString(entry, "method") === "turn/start")
      .at(-1);
    assert(isRecord(start) && isRecord(start.params));
    assert.equal(start.params.model, model);
    assert.equal(start.params.cyberAccessProgram ?? null, program);
    report.turns.push({ model, program });
  }
  const change = (input: { model?: string; daybreak?: boolean }) =>
    runCauseEffect(agents.updateAgent({ agentId: agent.id, ...input }));
  await send("gpt-6-sol", "standard");
  await change({ daybreak: true });
  await send("gpt-6-sol", "daybreakBlue");
  await change({ daybreak: false });
  await send("gpt-6-sol", "standard");
  await change({ daybreak: true });
  await change({ model: "gpt-6-luna" });
  await send("gpt-6-luna", "standard");
  await change({ model: "gpt-6-sol" });
  await send("gpt-6-sol", "standard");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
  await rm(root, { recursive: true, force: true });
}
