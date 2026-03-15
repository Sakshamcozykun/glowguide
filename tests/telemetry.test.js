const test = require("node:test");
const assert = require("node:assert/strict");

require("../assets/js/config.js");
const telemetry = require("../assets/js/telemetry.js");

test("redact removes keys, emails, phone numbers and full URLs", () => {
  const text =
    "key=AIzaSyDUMMYKEY123456789 email me@example.com phone 9876543210 link https://example.com/private/path";
  const redacted = telemetry.redact(text);

  assert.doesNotMatch(redacted, /AIzaSyDUMMYKEY123456789/);
  assert.doesNotMatch(redacted, /me@example\.com/);
  assert.doesNotMatch(redacted, /9876543210/);
  assert.doesNotMatch(redacted, /private\/path/);
  assert.match(redacted, /example\.com/);
});

test("trace lifecycle stores redacted, bounded records", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };

  try {
    telemetry.clear();
    const trace = telemetry.start("recommendation");
    telemetry.span(trace, "retrieval", { count: 8, note: "email me@example.com" });
    const record = telemetry.finish(trace, {
      status: "ok",
      candidateCount: 8,
      selectedIds: ["p1", "p2"],
      promptVersion: "rag-v2",
    });

    assert.equal(record.status, "ok");
    assert.equal(record.spans[0].spanDetail, undefined);
    assert.equal(record.spans[0].detail.count, "8");
    assert.doesNotMatch(record.spans[0].detail.note, /example\.com/);
    assert.equal(telemetry.list().length, 1);
    assert.equal(telemetry.list()[0].traceId, record.traceId);

    telemetry.clear();
    assert.equal(telemetry.list().length, 0);
  } finally {
    delete globalThis.localStorage;
  }
});
