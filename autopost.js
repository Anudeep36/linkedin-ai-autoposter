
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

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function generatePost() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  // Rotate topics approximately every two days
  const dayNumber = Math.floor(
    Date.now() / (24 * 60 * 60 * 1000)
  );

  const topicIndex =
    Math.floor(dayNumber / 2) % topics.length;

  const topic = topics[topicIndex];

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

  // Model name reported by your Gemini API
  const model =
    process.env.GEMINI_MODEL || "gemini-3.8-flash";

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const requestBody = {
    contents: [
      {
        parts: [
          { text: prompt }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1200
    }
  };

  let response;
  let result;

  const maxAttempts = 5;

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt++
  ) {
    console.log(
      `Gemini API attempt ${attempt}/${maxAttempts}`
    );

    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(requestBody)
    });

    result = await response.json();

    if (response.ok) {
      console.log("Gemini API request successful");
      break;
    }

    const retryableErrors = [
      429,
      500,
      502,
      503,
      504
    ];

    if (
      !retryableErrors.includes(response.status) ||
      attempt === maxAttempts
    ) {
      break;
    }

    const delay = Math.min(
      5000 * 2 ** (attempt - 1),
      60000
    );

    console.log(
      `Gemini returned HTTP ${response.status}. ` +
      `Retrying in ${delay / 1000} seconds...`
    );

    await sleep(delay);
  }

  // Check API response
  if (!response.ok) {
    throw new Error(
      `Gemini API error ${response.status}: ` +
      (result.error?.message || "Unknown error")
    );
  }

  // Extract generated text
  const post = result.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!post) {
    throw new Error(
      "Gemini returned an empty LinkedIn post"
    );
  }

  console.log("\n============================");
  console.log("GENERATED LINKEDIN POST");
  console.log("============================\n");

  console.log(post);

  console.log("\n============================");
  console.log("Generation successful.");
  console.log("============================");

  return post;
}

generatePost().catch((error) => {
  console.error("Automation failed:", error.message);
  process.exitCode = 1;
});
