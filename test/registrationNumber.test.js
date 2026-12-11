// Executed tests (ts-node), like courseSortDate.test.js.
require("ts-node/register");
const assert = require("assert");
const { cleanRegNumber } = require("../src/publicApi_v8/adapters/registrationNumber.ts");

/**
 * A TAB in the RN/RM number made the certificate signer reject the credential JSON,
 * which stopped the certificate generator for every learner queued behind it.
 */
describe("registrationNumber", function () {
  it("strips the leading TAB and space seen from the council SSO feed", function () {
    assert.strictEqual(cleanRegNumber("\t XXIX-29621"), "XXIX-29621");
    assert.strictEqual(cleanRegNumber("\tXVIII-8937"), "XVIII-8937");
  });

  it("turns inner control characters into a single space", function () {
    assert.strictEqual(cleanRegNumber("RN\t\n123"), "RN 123");
    assert.strictEqual(cleanRegNumber("RN \r\n 123\u007f"), "RN 123");
  });

  it("leaves a clean value unchanged", function () {
    assert.strictEqual(cleanRegNumber("XXIX-29621"), "XXIX-29621");
  });

  it("converts numbers to strings, as the old toString() calls did", function () {
    assert.strictEqual(cleanRegNumber(12345), "12345");
  });

  it("passes undefined and null through and reduces whitespace-only to empty", function () {
    assert.strictEqual(cleanRegNumber(undefined), undefined);
    assert.strictEqual(cleanRegNumber(null), null);
    assert.strictEqual(cleanRegNumber(" \t "), "");
  });
});
