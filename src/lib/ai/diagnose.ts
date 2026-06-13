/**
 * Diagnostic script to verify your Gemini API key and list available models.
 *
 * Usage: npx tsx src/lib/ai/diagnose.ts
 * Or: node -e "require('fs').readFileSync('src/lib/ai/diagnose.ts')"
 */

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

async function diagnose() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error("❌ GEMINI_API_KEY is not set in .env.local");
    process.exit(1);
  }

  console.log("🔑 API Key found:", apiKey.slice(0, 10) + "...");
  console.log("");

  // Check if key looks valid
  if (!apiKey.startsWith("AIzaSy")) {
    console.warn("⚠️  WARNING: Your key doesn't start with 'AIzaSy'");
    console.warn("   Google AI Studio keys typically look like: AIzaSyC...");
    console.warn("   You may be using a key from a different service.");
    console.log("");
  }

  // List available models
  console.log("📋 Fetching available models...");
  try {
    const res = await fetch(`${GEMINI_API_BASE}/models?key=${apiKey}`);
    if (!res.ok) {
      const err = await res.text();
      console.error("❌ Failed to list models:", err);
      process.exit(1);
    }

    const data = await res.json();
    const models = data.models || [];

    console.log(`✅ Found ${models.length} models:\n`);
    models.forEach((m: any) => {
      const name = m.name?.replace("models/", "");
      const methods = m.supportedGenerationMethods?.join(", ") || "N/A";
      console.log(`   • ${name}`);
      console.log(`     Methods: ${methods}`);
      console.log("");
    });

    // Check specifically for embedding models
    const embeddingModels = models.filter((m: any) =>
      m.supportedGenerationMethods?.includes("embedContent")
    );

    if (embeddingModels.length === 0) {
      console.error("❌ No embedding models found for this API key!");
      console.error("   Your key may not have access to the Generative Language API.");
      console.error("   Go to https://aistudio.google.com/app/apikey and create a new key.");
    } else {
      console.log("✅ Embedding models available:");
      embeddingModels.forEach((m: any) => {
        console.log(`   • ${m.name?.replace("models/", "")}`);
      });
    }
  } catch (e) {
    console.error("❌ Network error:", e);
  }
}

diagnose();
