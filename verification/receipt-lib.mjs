import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const PROOFS_DIR = path.resolve(process.cwd(), "../proofs");
fs.mkdirSync(PROOFS_DIR, { recursive: true });

export function writePermanentReceipt(filename, payload) {
  const runId = process.env.GITHUB_RUN_ID || "local-dry-run";
  const repo = process.env.GITHUB_REPOSITORY || "nicholasmacaskill/bet-bodhi-public";
  const commitSha = process.env.GITHUB_SHA || "local-dev";
  const runUrl =
    process.env.GITHUB_RUN_ID
      ? `https://github.com/${repo}/actions/runs/${runId}`
      : `https://github.com/${repo}/actions`;

  const body = {
    schemaVersion: "1.0.0",
    dossierId: payload.dossierId,
    provenanceTier: payload.provenanceTier,
    githubRepository: repo,
    githubRunId: String(runId),
    githubRunUrl: runUrl,
    commitSha,
    runnerOs: `${os.platform()}-${os.arch()} (${process.env.RUNNER_OS || "local"})`,
    nodeVersion: process.version,
    timestampUtc: new Date().toISOString(),
    externalInputs: payload.externalInputs,
    metrics: payload.metrics,
    observedFailureBoundaries: payload.observedFailureBoundaries,
    reproduceCommand: payload.reproduceCommand,
  };

  const digest = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex");
  const finalReceipt = { ...body, receiptSha256: digest };
  const outPath = path.join(PROOFS_DIR, filename);
  fs.writeFileSync(outPath, JSON.stringify(finalReceipt, null, 2) + "\n");
  console.log(`[RECEIPT] Wrote ${outPath} (sha256=${digest.slice(0, 16)}...)`);
  return finalReceipt;
}
