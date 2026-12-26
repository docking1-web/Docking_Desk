#!/usr/bin/env node
/**
 * Zero-dependency bot-status.v1 bridge.
 * GET  /status.json
 * POST /bot-status
 * DELETE /bot-status/:id
 * POST /answer
 * GET  /answers.json
 */
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const SCHEMA = "bot-status.v1";
const ANSWER_SCHEMA = "bot-answer.v1";
const STATES = new Set(["idle", "working", "waiting", "done", "error"]);

const ALLOWED_ORIGINS = new Set([
  "http://localhost",
  "http://127.0.0.1",
  "https://docking1-web.github.io",
]);

function originAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
    if (origin === "https://docking1-web.github.io") return true;
  } catch {
    return false;
  }
  return false;
}

function corsHeaders(origin) {
  const allow = originAllowed(origin) ? origin || "*" : "http://127.0.0.1";
  return {
    "Access-Control-Allow-Origin": allow === "*" ? "*" : allow,
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, If-None-Match, If-Modified-Since",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function send(res, status, body, origin, extra = {}) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders(origin),
    ...extra,
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function nowIso() {
  return new Date().toISOString();
}

function asText(value, max) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function parseQuestion(value) {
  if (!value || typeof value !== "object") return undefined;
  const id = asText(value.id, 200);
  const text = asText(value.text, 500);
  if (!id || !text || !Array.isArray(value.options)) return undefined;
  const options = [];
  for (const item of value.options.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const optionId = asText(item.id, 40);
    const label = asText(item.label, 80);
    if (optionId && label) options.push({ id: optionId, label });
  }
  if (options.length === 0) return undefined;
  return { id, text, options };
}

export function createBridgeState() {
  return {
    bots: new Map(),
    answers: [],
    updated: nowIso(),
  };
}

export function snapshot(state) {
  return {
    schema: SCHEMA,
    updated: state.updated,
    bots: [...state.bots.values()],
  };
}

export function upsertBot(state, raw) {
  if (!raw || typeof raw !== "object") throw new Error("bot must be an object");
  const id = asText(raw.id, 200);
  if (!id) throw new Error("id is required");
  const previous = state.bots.get(id) ?? {};
  const stateName = raw.state ?? previous.state ?? "idle";
  if (!STATES.has(stateName)) throw new Error("state must be idle, working, waiting, done, or error");
  const bot = {
    id,
    name: asText(raw.name, 80) ?? previous.name,
    look: asText(raw.look, 80) ?? previous.look,
    project: asText(raw.project, 80) ?? previous.project,
    state: stateName,
    activity: asText(raw.activity, 300) ?? previous.activity,
    progress:
      typeof raw.progress === "number" && Number.isFinite(raw.progress)
        ? Math.min(1, Math.max(0, raw.progress))
        : previous.progress,
    updated: nowIso(),
  };
  if (stateName === "waiting") {
    const question = parseQuestion(raw.question) ?? previous.question;
    if (question) bot.question = question;
  }
  state.bots.set(id, bot);
  state.updated = bot.updated;
  return bot;
}

export function removeBot(state, id) {
  const existed = state.bots.delete(id);
  if (existed) state.updated = nowIso();
  return existed;
}

export function recordBridgeAnswer(state, raw) {
  if (!raw || typeof raw !== "object") throw new Error("answer must be an object");
  const questionId = asText(raw.questionId, 200);
  const botId = asText(raw.botId, 200);
  const answer = asText(raw.answer, 500);
  if (!questionId || !botId || !answer) throw new Error("questionId, botId, and answer are required");
  const source = raw.source === "voice" || raw.source === "text" ? raw.source : "touch";
  const row = {
    schema: ANSWER_SCHEMA,
    questionId,
    botId,
    choiceId: asText(raw.choiceId, 40),
    answer,
    source,
    at: asText(raw.at, 40) ?? nowIso(),
  };
  state.answers.push(row);
  const bot = state.bots.get(botId);
  if (bot?.question?.id === questionId) {
    const next = { ...bot, state: "working", activity: "Answer received", updated: nowIso() };
    delete next.question;
    state.bots.set(botId, next);
    state.updated = next.updated;
  }
  return row;
}

export async function handleBridgeRequest(req, res, state) {
  const origin = req.headers.origin;
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(origin));
    res.end();
    return;
  }
  try {
    if (req.method === "GET" && url.pathname === "/status.json") {
      send(res, 200, snapshot(state), origin);
      return;
    }
    if (req.method === "GET" && url.pathname === "/answers.json") {
      send(res, 200, { schema: ANSWER_SCHEMA, answers: state.answers }, origin);
      return;
    }
    if (req.method === "POST" && url.pathname === "/bot-status") {
      const bot = upsertBot(state, await readBody(req));
      send(res, 200, bot, origin);
      return;
    }
    if (req.method === "DELETE" && url.pathname.startsWith("/bot-status/")) {
      const id = decodeURIComponent(url.pathname.slice("/bot-status/".length));
      const existed = removeBot(state, id);
      send(res, existed ? 200 : 404, { ok: existed, id }, origin);
      return;
    }
    if (req.method === "POST" && url.pathname === "/answer") {
      const row = recordBridgeAnswer(state, await readBody(req));
      send(res, 200, row, origin);
      return;
    }
    send(res, 404, { error: "not found" }, origin);
  } catch (error) {
    send(res, 400, { error: error instanceof Error ? error.message : "bad request" }, origin);
  }
}

export function startBridge(port = Number(process.env.PORT) || 4177) {
  const state = createBridgeState();
  const server = createServer((req, res) => {
    void handleBridgeRequest(req, res, state);
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      const actual = typeof address === "object" && address ? address.port : port;
      resolve({ server, state, port: actual });
    });
  });
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (entry === import.meta.url) {
  const port = Number(process.env.PORT) || 4177;
  startBridge(port).then(({ port: actual }) => {
    console.log(`bot-status bridge on http://127.0.0.1:${actual}/status.json`);
  });
}
