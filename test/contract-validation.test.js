import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { evaluateSkill, readJsonFile } from "../src/index.js";

test("malformed contract fixture is rejected with stable validation error", () => {
  assert.throws(
    () => evaluateSkill({ skillText: "", contract: readJsonFile("fixtures/invalid-contract.json") }),
    (error) => {
      assert.equal(error.name, "TypeError");
      assert.equal(error.message, "Invalid contract: requiredSections must be an array of non-empty strings.");
      return true;
    }
  );
});

test("non-directory fixture input is rejected consistently", () => {
  const fixturePath = path.resolve("fixtures/sample-skill/fixtures/company.json");
  const expected = `Invalid fixture directory: expected a directory: ${fixturePath}.`;
  assert.throws(
    () => evaluateSkill({ skillText: "", contract: { minimumFixtures: 0 }, fixtureDir: fixturePath }),
    (error) => error.message === expected
  );

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-fixture-validation-"));
  const skillPath = path.join(tempDir, "SKILL.md");
  const contractPath = path.join(tempDir, "contract.json");
  fs.writeFileSync(skillPath, "# Example\n");
  fs.writeFileSync(contractPath, JSON.stringify({ minimumFixtures: 0 }));
  try {
    const result = spawnSync(
      process.execPath,
      ["src/cli.js", "--skill", skillPath, "--contract", contractPath, "--fixtures", fixturePath],
      { encoding: "utf8" }
    );
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `${expected}\n`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("strict contract fixture remains valid and enforces its fixture threshold", () => {
  const result = evaluateSkill({
    skillText: "## Validation\n\n```sh\nnpm test\n```\n",
    contract: readJsonFile("fixtures/strict-contract.json"),
    fixtureDir: "fixtures/sample-skill/fixtures"
  });
  assert.equal(result.status, "fail");
  assert.equal(result.findings.find((finding) => finding.id === "fixtures:minimum").message,
    "2 fixture file(s) found; minimum is 3.");
});
