const assert = require("assert");
const fs = require("fs");
const path = require("path");

/**
 * Assessment submit V2 moved from cb-ext (SB_EXT_API_BASE_2) to the common
 * service (COMMON_SERVICE_API_BASE). This guard keeps it there.
 */
describe("assessment submit V2 -> common service", function () {
  const helper = fs.readFileSync(
    path.join(__dirname, "..", "src", "utils", "assessmentSubmitHelper.ts"),
    "utf8"
  );
  const env = fs.readFileSync(path.join(__dirname, "..", "src", "utils", "env.ts"), "utf8");

  it("assessmentSubmitV2 uses COMMON_SERVICE_API_BASE", function () {
    assert.ok(
      /assessmentSubmitV2:\s*`\$\{CONSTANTS\.COMMON_SERVICE_API_BASE\}\/v2\/user`/.test(helper),
      "assessmentSubmitV2 must point at COMMON_SERVICE_API_BASE/v2/user"
    );
  });

  it("assessment submit no longer goes to cb-ext", function () {
    assert.ok(!/SB_EXT_API_BASE_2/.test(helper), "assessmentSubmitHelper must not reference SB_EXT_API_BASE_2");
  });

  it("COMMON_SERVICE_API_BASE is defined in env", function () {
    assert.ok(/COMMON_SERVICE_API_BASE:\s*env\.COMMON_SERVICE_API_BASE/.test(env));
  });
});
