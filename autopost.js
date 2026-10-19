
const topics = [
  "React performance optimization",
  "TypeScript best practices",
  "Node.js asynchronous programming",
  "Java 17 and modern Java",
  "Spring Boot microservices",
  "Angular architecture",
  "AWS serverless applications",
  "Azure cloud development",
  "Apache Kafka event-driven systems",
  "AI tools for software developers"
];

async function generatePost() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  const dayNumber = Math.floor(
    Date.now() / (24 * 60 * 60 * 1000)
  );

  const topic = topics[
    Math.floor(dayNumber / 2) % topics.length
  ];

  console.log("Generating content about:", topic);

  const prompt = `
Write a professional LinkedIn post about:
${topic}

Audience:
Software engineers, recruiters, and tech leaders.

Requirements:
- 120 to 180 words
- Start with an engaging technical hook
- Explain one useful engineering concept
- Include a practical example or takeaway
- Use clear, natural English
- Add 3 to 5 relevant hashtags
- End with an engaging question
- Avoid exaggerated claims
- Do not invent recent announcements
- Do not claim personal experience
- Return only the LinkedIn post
`;

  const model = "gemini-2.5-flash";

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1200
        }
      })
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      `Gemini API error ${response.status}: ` +
      (result.error?.message || "Unknown error")
    );
  }

  const post = result.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!post) {
    throw new Error("Gemini returned an empty post");
  }

  console.log("\nGENERATED LINKEDIN POST:\n");
  console.log(post);
  console.log("\nGeneration successful.");
}

generatePost().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
