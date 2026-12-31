import test from "node:test";
import assert from "node:assert/strict";
import { request } from "../requests.mjs";

test("caller cancellation is distinct from a network deadline", async t => {
  t.mock.method(globalThis, "fetch", (_, {signal}) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  }));
  const controller = new AbortController();
  const pending = request("unused", controller.signal, 5000, response => response.json());
  controller.abort();
  await assert.rejects(pending, {name:"AbortError"});
  await assert.rejects(request("unused", null, 5, response => response.json()), {name:"TimeoutError"});
});
