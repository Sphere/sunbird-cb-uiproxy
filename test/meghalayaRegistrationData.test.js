// Meghalaya registration tracking: the row written to meghalaya_registration_data, and that a missing
// table or an unreachable data lake never fails a registration.
require("ts-node/register");
const assert = require("assert");
const {
  buildMeghalayaRegistrationRow,
  recordMeghalayaRegistration,
} = require("../src/publicApi_v8/meghalayaRegistrationData.ts");

const journey = (extra) => ({
  createAccount: "success",
  isUserMigrated: false,
  profileUpdate: "success",
  roleAssign: "success",
  userAlreadyExists: false,
  userExistingOrganisation: "NA",
  ...extra,
});

const form = {
  appointedBy: "",
  block: "Mawryngkneng",
  designation: "ANM_MEGHALAYA",
  district: "East Khasi Hills",
  dob: "01/02/1990",
  facilityCode: "IN1710000677",
  facilityName: "PHC Mawryngkneng",
  facilityType: "PHC",
  firstName: "Iba",
  lastName: "Lyngdoh",
  phone: 9876543210,
  role: "In Service",
  roleForInService: "Public Health Facility",
  serviceType: "Regular",
};

const record = (extra) => ({
  form,
  gender: "Female",
  journey: journey(),
  organisationId: "org-1",
  organisationName: "Meghalaya",
  qualification: "ANM",
  registrationSuccess: true,
  ...extra,
});

describe("Meghalaya registration tracking row", () => {
  const now = new Date("2026-12-02T10:00:00Z");

  it("maps a successful registration to all 31 columns", () => {
    const row = buildMeghalayaRegistrationRow(record(), "id-1", now);
    assert.strictEqual(row.length, 31);
    assert.deepStrictEqual(row, [
      "id-1", now, "9876543210", "Iba", "Lyngdoh", "01/02/1990", "Female", "ANM",
      "ANM_MEGHALAYA", "In Service", "Public Health Facility", "Regular", "", "East Khasi Hills", "Mawryngkneng",
      "PHC Mawryngkneng", "IN1710000677", "PHC", "org-1", "Meghalaya",
      "Self Registration", "success", "success", "success", "false",
      "false", "NA", "success", "success", "", now,
    ]);
  });

  it("records a validation failure with the raw form, bounded and stringified", () => {
    const row = buildMeghalayaRegistrationRow(record({
      form: { block: { bad: true }, firstName: "x".repeat(400), phone: null },
      journey: journey({ createAccount: "failed", profileUpdate: "failed", roleAssign: "failed" }),
      registrationSuccess: false,
      validationFailedReason: "\"district\" is required",
    }), "id-2", now);
    assert.strictEqual(row[2], "");
    assert.strictEqual(row[3].length, 255);
    assert.strictEqual(row[14], "{\"bad\":true}");
    assert.strictEqual(row[27], "failed");
    assert.strictEqual(row[28], "failed");
    assert.strictEqual(row[29], "\"district\" is required");
  });

  it("records a migrated existing user", () => {
    const row = buildMeghalayaRegistrationRow(record({
      journey: journey({ createAccount: "failed", isUserMigrated: true, userAlreadyExists: true, userExistingOrganisation: "aastrika" }),
    }), "id-3", now);
    assert.deepStrictEqual(row.slice(21, 27), ["failed", "success", "success", "true", "true", "aastrika"]);
  });
});

describe("Meghalaya registration tracking write", () => {
  it("resolves false instead of throwing when the data lake is unreachable", async function () {
    this.timeout(30000);
    // No DATA_LAKE_POSTGRES_* in the test env: the table check fails and the write is skipped.
    const written = await recordMeghalayaRegistration(record());
    assert.strictEqual(written, false);
  });
});
