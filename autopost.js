
const topics = [
  "React performance optimization",
  "TypeScript best practices",
  "Node.js asynchronous programming",
  "Java 17 features",
  "Spring Boot microservices",
  "Angular architecture",
  "AWS serverless development",
  "Azure cloud architecture",
  "Apache Kafka event-driven systems",
  "AI tools for software engineers"
];

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

function validatePost(post) {
  const words = post.trim().split(/\s+/);
  const hashtags = post.match(/#[A-Za-z][A-Za-z0-9]*/g) || [];

  if (words.length < 110 || words.length > 220) {
    throw new Error(
      `Invalid post length: ${words.length} words`
    );
  }

  if (hashtags.length < 3 || hashtags.length > 5) {
    throw new Error(
      `Expected 3-5 hashtags, got ${hashtags.length}`
    );
  }

  if (!post.includes("?")) {
    throw new Error("Post must include a question");
  }

  const withoutHashtags = post
  .replace(/(?:\s*#[A-Za-z][A-Za-z0-9]*)+\s*$/, "")
  .trim();

if (!/[.!?]$/.test(withoutHashtags)) {
  throw new Error("Post appears incomplete");
}

  return true;
}

async function generatePost() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

  const day = Math.floor(Date.now() / 86400000);
  const topic = topics[Math.floor(day / 2) % topics.length];

  console.log("Selected topic:", topic);

  const prompt = `
Write a polished LinkedIn post about ${topic}.

Audience: software engineers and tech recruiters.

Requirements:
- 130 to 170 words
- Start with a strong technical hook
- Explain a useful engineering concept
- Include a practical example
- End with an engaging question
- Include 3 to 5 hashtags after the question
- Make the final sentence complete
- Avoid unsupported claims or invented experience
- Return only the finished post
`;

  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  for (let attempt = 1; attempt <= 5; attempt++) {
    console.log(`Gemini attempt ${attempt}/5`);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
          thinkingConfig: {
            thinkingLevel: "low"
            }
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const retryable = [429, 500, 502, 503, 504];

      if (retryable.includes(response.status) && attempt < 5) {
        await sleep(Math.min(5000 * 2 ** (attempt - 1), 60000));
        continue;
      }

      throw new Error(
        `Gemini error ${response.status}: ` +
        (data.error?.message || "Unknown error")
      );
    }

    const candidate = data.candidates?.[0];

    if (candidate?.finishReason !== "STOP") {
      console.log("Gemini response incomplete; retrying");
      if (attempt < 5) {
        await sleep(3000);
        continue;
      }
      throw new Error("Gemini did not finish the post");
    }

    const post = candidate.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    try {
      validatePost(post || "");
      
        const cleanedPost = post
          .replace(/```(?:javascript|js|typescript|ts)?\s*/gi, "")
          .replace(/```/g, "")
          .trim();
        
        return cleanedPost;

    } catch (error) {
      console.log("Validation failed:", error.message);
      if (attempt === 5) throw error;
      await sleep(3000);
    }
  }

  throw new Error("Could not generate a valid post");
}

async function saveBufferDraft(post) {
  const apiKey = process.env.BUFFER_API_KEY;
  const channelId = process.env.BUFFER_CHANNEL_ID;

  if (!apiKey || !channelId) {
    throw new Error("Missing Buffer configuration");
  }

  const query = `
    mutation CreateDraft($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            status
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `;

  const response = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      query,
      variables: {
        input: {
          text: post,
          channelId,
          schedulingType: "automatic",
          mode: "addToQueue",
          saveToDraft: false,
          aiAssisted: true
        }
      }
    })
  });

  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(JSON.stringify(result.errors || result));
  }

  const outcome = result.data?.createPost;

  if (!outcome?.post?.id || outcome.post.status !== "draft") {
    throw new Error(
      "Buffer draft creation failed: " +
      (outcome?.message || "Unexpected response")
    );
  }

  console.log("Buffer draft created successfully");
  console.log("Draft ID:", outcome.post.id);
}

async function main() {
  const post = await generatePost();

  console.log("\nGENERATED POST\n");
  console.log(post);

  await saveBufferDraft(post);

  console.log("AI post safely saved to Buffer drafts");
}

main().catch(error => {
  console.error("Automation failed:", error.message);
  process.exitCode = 1;
});
