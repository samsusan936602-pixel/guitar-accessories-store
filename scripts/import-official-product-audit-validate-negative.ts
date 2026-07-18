// @ts-nocheck -- executable Node audit validator mutation test.
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const SOURCE_DIR = path.join(
  ROOT,
  "data",
  "raw",
  "product-catalog",
  "official-audit",
);
const VALIDATOR = path.join(
  ROOT,
  "scripts",
  "import-official-product-audit-validate.ts",
);

async function loadDocuments() {
  const entries = await Promise.all(
    [
      ["candidates", "candidates.json"],
      ["sources", "source-audit.json"],
      ["accepted", "accepted-manifest.json"],
      ["rejected", "rejected-manifest.json"],
      ["visual", path.join("review", "visual-decisions.json")],
    ].map(async ([key, relativePath]) => [
      key,
      JSON.parse(
        await readFile(path.join(SOURCE_DIR, relativePath), "utf8"),
      ),
    ]),
  );
  return Object.fromEntries(entries);
}

async function writeFixture(root, documents) {
  await mkdir(path.join(root, "review"), { recursive: true });
  await Promise.all([
    writeFile(
      path.join(root, "candidates.json"),
      JSON.stringify(documents.candidates),
    ),
    writeFile(
      path.join(root, "source-audit.json"),
      JSON.stringify(documents.sources),
    ),
    writeFile(
      path.join(root, "accepted-manifest.json"),
      JSON.stringify(documents.accepted),
    ),
    writeFile(
      path.join(root, "rejected-manifest.json"),
      JSON.stringify(documents.rejected),
    ),
    writeFile(
      path.join(root, "review", "visual-decisions.json"),
      JSON.stringify(documents.visual),
    ),
  ]);
}

function runValidator(fixtureDir) {
  const command = process.platform === "win32"
    ? (process.env.ComSpec ?? "cmd.exe")
    : "npx";
  const args = process.platform === "win32"
    ? [
      "/d",
      "/s",
      "/c",
      "npx tsx scripts/import-official-product-audit-validate.ts",
    ]
    : ["tsx", VALIDATOR];
  return spawnSync(command, args, {
    cwd: ROOT,
    env: {
      ...process.env,
      OFFICIAL_AUDIT_DIR: fixtureDir,
    },
    encoding: "utf8",
  });
}

function expectRejected(result, expectedText) {
  const expectedTexts = Array.isArray(expectedText)
    ? expectedText
    : [expectedText];
  if (result.error) throw result.error;
  const output = `${result.stdout}\n${result.stderr}`;
  if (result.status === 0) {
    throw new Error(
      `Mutation unexpectedly passed validation; expected ${expectedTexts.join(", ")}`,
    );
  }
  for (const text of expectedTexts) {
    if (!output.includes(text)) {
      throw new Error(
        `Mutation failed for the wrong reason; expected output containing "${text}", got:\n${output}`,
      );
    }
  }
}

async function main() {
  const tempRoot = await mkdtemp(
    path.join(os.tmpdir(), "common-chord-audit-mutations-"),
  );
  try {
    const moved = await loadDocuments();
    const movedCandidate = moved.rejected.candidates.shift();
    moved.accepted.candidates.push(movedCandidate);
    const movedDir = path.join(tempRoot, "rejected-moved-to-accepted");
    await writeFixture(movedDir, moved);
    expectRejected(
      runValidator(movedDir),
      "accepted manifest entry must have decision=accepted",
    );

    const duplicate = await loadDocuments();
    const base = duplicate.rejected.candidates.find(
      (candidate) =>
        candidate.auditId.startsWith("jade-") &&
        candidate.imageEvidence.longestEdge >= 1600 &&
        candidate.procurementEvidence.proofLevel ===
          "current-price-and-stock",
    );
    if (!base) throw new Error("No eligible fixture base candidate found");

    const acceptedBase = structuredClone(base);
    acceptedBase.decision = "accepted";
    acceptedBase.rejectionReasons = [];
    const acceptedClone = structuredClone(acceptedBase);
    acceptedClone.auditId = `${acceptedBase.auditId}-duplicate`;
    duplicate.candidates.candidates = duplicate.candidates.candidates.filter(
      (candidate) => candidate.auditId !== acceptedBase.auditId,
    );
    duplicate.candidates.candidates.push(acceptedBase, acceptedClone);
    duplicate.rejected.candidates = duplicate.rejected.candidates.filter(
      (candidate) => candidate.auditId !== acceptedBase.auditId,
    );
    duplicate.accepted.candidates.push(acceptedBase, acceptedClone);
    duplicate.visual.decisions = duplicate.visual.decisions.filter(
      (decision) => decision.auditId !== acceptedBase.auditId,
    );
    const acceptedVisual = {
      ...duplicate.visual.decisions[0],
      auditId: acceptedBase.auditId,
      sku: acceptedBase.modelOrSku,
      category: acceptedBase.category,
      imageSha256: acceptedBase.imageEvidence.sha256,
      visualDecision: "accepted",
      cameraOrigin: "verified-photograph",
      observation: "Mutation fixture: otherwise fully accepted product.",
    };
    duplicate.visual.decisions.push(acceptedVisual, {
      ...acceptedVisual,
      auditId: acceptedClone.auditId,
    });
    const duplicateDir = path.join(tempRoot, "duplicate-product");
    await writeFixture(duplicateDir, duplicate);
    expectRejected(
      runValidator(duplicateDir),
      [
        "duplicate accepted normalized brand+model/SKU",
        "duplicate accepted SKU",
        "duplicate accepted image hash",
      ],
    );

    console.log(
      JSON.stringify(
        {
          passed: true,
          mutations: [
            "rejected record moved into accepted manifest",
            "same product/image duplicated under a new auditId",
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
