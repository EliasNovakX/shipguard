/**
 * Verifies NEBIUS_API_KEY and prints active Vision & Text models on Nebius Token Factory.
 *
 * Usage:
 *   NEBIUS_API_KEY=... npm run nebius:check
 */
const apiKey = process.env.NEBIUS_API_KEY?.trim();
if (!apiKey) {
  console.error("Missing NEBIUS_API_KEY. Get your key at https://dev.nebius.com/builders");
  process.exit(1);
}

const res = await fetch("https://api.tokenfactory.nebius.com/v1/models", {
  headers: { Authorization: `Bearer ${apiKey}` },
});

if (!res.ok) {
  console.error(`Nebius HTTP ${res.status}:`, await res.text());
  process.exit(1);
}

const json = await res.json();
const ids = (json.data || []).map((m) => m.id).sort();
const vision = ids.filter((id) => /vl|vision|nemotron|llava/i.test(id));
console.log(`Found ${ids.length} active models on Nebius Token Factory.`);
console.log("\nVision / Multimodal candidates:");
vision.forEach((m) => console.log("  -", m));
console.log("\nSample fast text models:");
ids.filter((id) => /qwen|llama/i.test(id)).slice(0, 12).forEach((m) => console.log("  -", m));
