import Groq from "groq-sdk";

const MODEL = "openai/gpt-oss-120b";

function getClient() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not set in .env.local");
  }
  return new Groq({ apiKey });
}

export async function generateJson<T>(prompt: string): Promise<T> {
  const groq = getClient();
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) {
    throw new Error("Empty response from Groq API");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Groq API returned invalid JSON");
  }
}

export async function generateText(prompt: string): Promise<string> {
  const groq = getClient();
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) {
    throw new Error("Empty response from Groq API");
  }

  return text.trim();
}
