import { Mistral } from "@mistralai/mistralai";

const apiKey = process.env.MISTRAL_API_KEY;

if (!apiKey) {
  console.error("MISTRAL_API_KEY is not set. Run: export MISTRAL_API_KEY=<your-api-key>");
  process.exit(1);
}

const client = new Mistral({ apiKey });

const response = await client.chat.complete({
  model: "mistral-5-0-flash",
  messages: [{ role: "user", content: "How far is the moon from earth?" }],
});

console.log(response.choices[0].message.content);
