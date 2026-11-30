// Regression for #132: the deadline for a non-streaming model reply must
// cover its body, not just its headers. The stream still has an idle timer.
// Use a fetch double that delivers headers immediately and advances a fake
// clock only when the reader asks for body bytes, so this takes milliseconds
// and fails even if the old code cleared its timer too early.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { getEventListeners } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { register } from "node:module";
import { mock } from "node:test";
import { removeTempDir } from "./lib/remove-temp-dir.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "odm-model-body-timeout-"));
process.env.SQLITE_DB_PATH = path.join(dir, "test.sqlite");
process.env.DB_ENCRYPTION_KEY = randomBytes(32).toString("hex");
process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
register("./lib/register-alias.mjs", import.meta.url);

const { requestCustomMessage, requestLocalMessage } = await import("../src/lib/model-client.ts");
const { createDmJobControl, runInDmJob } = await import("../src/lib/dm/job-control.ts");
const realFetch = globalThis.fetch;
const timeoutMs = 30_000;
const messages = [{ role: "user", content: "Plan the saga." }];
const tool = { type: "function", function: { name: "test_tool", description: "Test", parameters: { type: "object", properties: {} } } };
const encoder = new TextEncoder();
const backends = [
  {
    name: "Chat Completions",
    endpoint: "/chat/completions",
    call: (options) => requestCustomMessage("http://127.0.0.1:8080/v1", "body-timeout-test", "", messages, options),
    whole: { choices: [{ message: { content: "Plan." }, finish_reason: "stop" }] },
    stream: ["data: {\"choices\":[{\"delta\":{\"content\":\"Plan\"}}]}\n\n", "data: {\"choices\":[{\"delta\":{\"content\":\" ready.\"},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n"],
  },
  {
    name: "Ollama",
    endpoint: "/api/chat",
    call: (options) => requestLocalMessage("body-timeout-test", messages, options),
    whole: { message: { content: "Plan." }, done: true, done_reason: "stop" },
    stream: ["{\"message\":{\"content\":\"Plan\"},\"done\":false}\n", "{\"message\":{\"content\":\" ready.\"},\"done\":true,\"done_reason\":\"stop\"}\n"],
  },
  {
    name: "Responses",
    endpoint: "/responses",
    call: (options) => requestCustomMessage("https://api.openai.com/v1", "body-timeout-test", "sk-test", messages, { tools: [tool], ...options }),
    whole: { output: [{ type: "message", content: [{ type: "output_text", text: "Plan." }] }] },
    stream: ["data: {\"type\":\"response.output_text.delta\",\"delta\":\"Plan\"}\n\n", "data: {\"type\":\"response.output_text.delta\",\"delta\":\" ready.\"}\n\ndata: [DONE]\n\n"],
  },
];

// A body that waits until the client reads it. If the expected abort never
// comes, finish the reply anyway, so a regression fails rather than hanging.
async function exercise(backend, { status = 200, action, streaming = false }) {
  const job = createDmJobControl("body-timeout-test", "work", () => {});
  let signal;
  let reads = 0;
  let shown = "";
  let calls = 0;
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    globalThis.fetch = async (url, init) => {
      const endpoint = String(url);
      if (endpoint.endsWith("/api/show")) return Response.json({ model_info: {} });
      // Learn the Responses route in the same way a real provider names it.
      if (backend.name === "Responses" && endpoint.endsWith("/chat/completions")) {
        return Response.json({ error: { message: "Function tools with reasoning_effort are not supported for body-timeout-test in /v1/chat/completions. To use function tools, use /v1/responses or set reasoning_effort to 'none'.", type: "invalid_request_error", param: "reasoning_effort", code: null } }, { status: 400 });
      }
      assert.ok(endpoint.endsWith(backend.endpoint), endpoint);
      calls += 1;
      signal = init.signal;
      const parts = streaming ? backend.stream : [JSON.stringify(status === 200 ? backend.whole : { error: "Backend refused the request." })];
      const body = new ReadableStream({
        start(controller) {
          signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
        },
        pull(controller) {
          reads += 1;
          if (action === "timeout") mock.timers.tick(timeoutMs + 1);
          if (action === "stop") {
            job.stopReason = "Stopped by the test lead.";
            job.controller.abort();
          }
          if (action === "slow-stream") mock.timers.tick(20_000);
          if (signal.aborted) return;
          controller.enqueue(encoder.encode(parts[reads - 1]));
          if (reads === parts.length) controller.close();
        },
      }, { highWaterMark: 0 });
      return new Response(body, { status, headers: { "Content-Type": streaming ? (backend.name === "Ollama" ? "application/x-ndjson" : "text/event-stream") : "application/json" } });
    };
    const result = await runInDmJob(job, () => backend.call({ timeoutMs, ...(streaming ? { onDelta: (delta) => { shown += delta; } } : {}) }));
    assert.equal(calls, 1, "the body is not retried");
    assert.ok(reads > 0, "the client reached the body");
    assert.equal(getEventListeners(job.controller.signal, "abort").length, 0, "the completed request removed its Stop listener");
    if (action === "timeout" || action === "stop") {
      assert.ok(signal.aborted, "the transport was aborted");
      assert.equal(result.error?.status, action === "timeout" ? 504 : 499, backend.name);
      assert.equal(result.message, undefined);
      if (action === "stop") assert.equal((await result.error.json()).code, "stopped");
    } else {
      assert.equal(result.error, undefined);
      assert.equal(result.message?.content, streaming ? "Plan ready." : "Plan.");
      if (streaming) assert.equal(shown, "Plan ready.");
      // No timer or job listener from a completed request may abort it.
      mock.timers.tick(timeoutMs + 1);
      job.controller.abort();
      assert.equal(signal.aborted, false, "the finished request is detached");
    }
  } finally {
    mock.timers.reset();
    globalThis.fetch = realFetch;
  }
}

try {
  for (const backend of backends) {
    for (const status of [200, 503]) {
      await exercise(backend, { status, action: "timeout" });
      await exercise(backend, { status, action: "stop" });
      console.log(`ok: ${backend.name} HTTP ${status} body obeys timeout and Stop`);
    }
    await exercise(backend, { action: "complete" });
    await exercise(backend, { action: "slow-stream", streaming: true });
    await exercise(backend, { action: "timeout", streaming: true });
    console.log(`ok: ${backend.name} whole reply cleanup and streaming idle deadline`);
  }
} finally {
  globalThis.fetch = realFetch;
  removeTempDir(dir);
}
