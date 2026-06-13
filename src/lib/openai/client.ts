import OpenAI from "openai";

let openaiClient: OpenAI | null = null;

/**
 * Singleton OpenAI client for embeddings and completions.
 */
export function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY is not defined. Add it to your .env.local file."
      );
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

/**
 * Generates a vector embedding for the given text using OpenAI's text-embedding-3-small.
 * Returns a 1536-dimension float array.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const openai = getOpenAIClient();
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

/**
 * Generates a completion from the LLM with system and user messages.
 */
export async function generateCompletion({
  systemPrompt,
  userPrompt,
  temperature = 0.7,
  maxTokens = 1000,
}: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const openai = getOpenAIClient();
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature,
    max_tokens: maxTokens,
  });
  return response.choices[0]?.message?.content ?? "No response generated.";
}
