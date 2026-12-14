/**
 * Pre-bakes Playwright + Chromium Headless Shell into a reusable Luxor Sandbox snapshot
 * so live ShipGuard visual audits boot in <1s.
 *
 * Usage:
 *   LUXOR_API_KEY=... npm run luxor:snapshot
 */
import { LuxorSandbox, stdoutText } from "@luxorai/sandbox";

async function main() {
  const apiKey = process.env.LUXOR_API_KEY?.trim();
  if (!apiKey) {
    console.error("Missing LUXOR_API_KEY. Claim your $250 free workspace at https://luxor.ai/events/merry-shipmas");
    process.exit(1);
  }

  const client = new LuxorSandbox({ apiKey });
  console.log("1/3 Creating Luxor builder sandbox (2 vCPU, 4GB RAM)...");
  const session = await client.createAndWait({
    name: "shipguard-chromium-builder",
    cpuCores: 2,
    memoryMb: 4096,
    diskSizeGb: 10,
    allowOutbound: true,
    maxDurationMs: 600_000,
  });

  try {
    console.log(`    Sandbox ready: ${session.id}`);
    console.log("2/3 Installing Playwright + Chromium headless shell...");
    const install = await session.exec([
      "bash",
      "-lc",
      [
        "mkdir -p /opt/shipguard",
        "cd /opt/shipguard",
        "npm init -y",
        "npm install --no-audit --no-fund playwright",
        "npx playwright install --with-deps chromium-headless-shell",
      ].join(" && "),
    ]);

    if (install.exitCode !== 0) {
      console.error(stdoutText(install));
      throw new Error(`Playwright install failed with exit code ${install.exitCode}`);
    }

    console.log("3/3 Taking persistent Luxor snapshot...");
    const snapshot = await client.createSnapshotAndWait(session.id, {
      name: "shipguard-chromium-v1",
      timeoutMs: 600_000,
    });

    console.log("\nSnapshot created successfully!");
    console.log(`Add this to your .env.local:\n\nLUXOR_SNAPSHOT_ID=${snapshot.id}\n`);
  } finally {
    await session.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
