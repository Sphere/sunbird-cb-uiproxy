// Meghalaya ANM registration: which existing accounts may be moved into the Meghalaya org.
// TNAI members must be accepted alongside aastrika / SPhere Team 1; other state orgs must not be.
require("ts-node/register");
const assert = require("assert");
const { isMigratableOrg } = require("../src/publicApi_v8/meghalayaUser.ts");

describe("Meghalaya isMigratableOrg", () => {
  it("accepts the existing aastrika and SPhere Team 1 orgs", () => {
    assert.strictEqual(isMigratableOrg("aastrika"), true);
    assert.strictEqual(isMigratableOrg("SPhere Team 1"), true);
  });

  it("accepts TNAI under both spellings used in the codebase", () => {
    assert.strictEqual(isMigratableOrg("THE TRAINED NURSES ASSOCIATION OF INDIA (TNAI)"), true);
    assert.strictEqual(isMigratableOrg("TRAINED NURSES' ASSOCIATION OF INDIA (TNAI)"), true);
  });

  it("accepts TNAI regardless of case and surrounding whitespace", () => {
    assert.strictEqual(isMigratableOrg("  The Trained Nurses Association of India (tnai) "), true);
  });

  it("rejects other state orgs so they are never moved silently", () => {
    assert.strictEqual(isMigratableOrg("Bihar Nurses Registration Council"), false);
    assert.strictEqual(isMigratableOrg("Tamil nadu Nurses & Midwives Council"), false);
    assert.strictEqual(isMigratableOrg("Maharashtra Nursing Council"), false);
  });

  it("rejects names that only mention TNAI without the org tag", () => {
    assert.strictEqual(isMigratableOrg("TNAI"), false);
    assert.strictEqual(isMigratableOrg("Not (TNAI) affiliated"), false);
  });

  it("rejects empty or missing org names", () => {
    assert.strictEqual(isMigratableOrg(""), false);
    assert.strictEqual(isMigratableOrg(undefined), false);
    assert.strictEqual(isMigratableOrg(null), false);
  });
});
