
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

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Validate the generated LinkedIn post
function validatePost(post) {
  const words = post.trim().split(/\s+/).filter(Boolean);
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

  // Remove trailing hashtags before checking the ending
  const withoutHashtags = post
    .replace(/(?:\s*#[A-Za-z][A-Za-z0-9]*)+\s*$/, "")
    .trim();

  if (!/[.!?]$/.test(withoutHashtags)) {
    throw new Error("Post appears incomplete");
  }

  return true;
}

// Remove formatting that LinkedIn doesn't render well
function cleanPost(post) {
  return post
    .replace(/```(?:javascript|js|typescript|ts)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
}

// Generate content using Gemini
async function generatePost() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY");
  }

  const day = Math.floor(Date.now() / 86400000);
  const topicIndex = Math.floor(day / 2) % topics.length;
  const topic = topics[topicIndex];

  console.log("Selected topic:", topic);

  const prompt = `
Write a polished LinkedIn post about ${topic}.

Audience:
Software engineers, recruiters, and technology leaders.

Requirements:
- 130 to 170 words
- Start with an engaging technical hook
- Explain one useful engineering concept
- Include a practical example or takeaway
- Use clear, natural English
- End with an engaging question
- Include 3 to 5 relevant hashtags after the question
- Make every sentence complete
- Avoid unsupported claims
- Do not invent personal experience
- Do not invent recent announcements
- Do not include Markdown code fences
- Return only the finished LinkedIn post
`;

  const model =
    process.env.GEMINI_MODEL || "gemini-3.8-flash";

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(
      `Gemini API attempt ${attempt}/${maxAttempts}`
    );

    let response;
    let data;

    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 4096,
            thinkingConfig: {
              thinkingLevel: "low"
            }
          }
        })
      });

      data = await response.json();
    } catch (error) {
      console.log("Gemini request failed:", error.message);

      if (attempt === maxAttempts) {
        throw error;
      }

      await sleep(5000);
      continue;
    }

    if (!response.ok) {
      const retryable = [429, 500, 502, 503, 504];

      console.log(
        `Gemini returned HTTP ${response.status}`
      );

      if (
        retryable.includes(response.status) &&
        attempt < maxAttempts
      ) {
        const delay = Math.min(
          5000 * 2 ** (attempt - 1),
          60000
        );

        console.log(
          `Retrying in ${delay / 1000} seconds`
        );

        await sleep(delay);
        continue;
      }

      throw new Error(
        `Gemini API error ${response.status}: ` +
        (data.error?.message || "Unknown error")
      );
    }

    const candidate = data.candidates?.[0];

    if (candidate?.finishReason !== "STOP") {
      console.log(
        "Gemini response incomplete; retrying"
      );

      if (attempt === maxAttempts) {
        throw new Error(
          "Gemini did not finish the post"
        );
      }

      await sleep(3000);
      continue;
    }

    const rawPost = candidate.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    try {
      const cleanedPost = cleanPost(rawPost || "");

      validatePost(cleanedPost);

      console.log(
        "Post generated and validated successfully"
      );

      return cleanedPost;
    } catch (error) {
      console.log(
        "Post validation failed:",
        error.message
      );

      if (attempt === maxAttempts) {
        throw error;
      }

      await sleep(3000);
    }
  }

  throw new Error(
    "Could not generate a valid LinkedIn post"
  );
}

// Add the generated post to Buffer's publishing queue
async function queueBufferPost(post) {
  const apiKey = process.env.BUFFER_API_KEY;
  const channelId = process.env.BUFFER_CHANNEL_ID;

  if (!apiKey || !channelId) {
    throw new Error(
      "Missing Buffer API key or channel ID"
    );
  }

  const query = `
    mutation CreatePost($input: CreatePostInput!) {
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

  const variables = {
    input: {
      text: post,
      channelId,
      schedulingType: "automatic",
      mode: "addToQueue",
      saveToDraft: false,
      aiAssisted: true
    }
  };

  console.log(
    "Submitting post to Buffer publishing queue..."
  );

  const response = await fetch(
    "https://api.buffer.com",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        query,
        variables
      })
    }
  );

  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(
      "Buffer API error: " +
      JSON.stringify(result.errors || result)
    );
  }

  const outcome = result.data?.createPost;

  if (!outcome?.post?.id) {
    throw new Error(
      "Buffer post creation failed: " +
      (outcome?.message || "Unexpected response")
    );
  }

  console.log(
    "Buffer post queued successfully"
  );
  console.log("Post ID:", outcome.post.id);
  console.log("Post status:", outcome.post.status);

  return outcome.post;
}

// Main automation
async function main() {
  console.log(
    "Starting LinkedIn AI AutoPoster..."
  );

  const post = await generatePost();

  console.log("\n==========================");
  console.log("GENERATED LINKEDIN POST");
  console.log("==========================\n");

  console.log(post);

  console.log("\n==========================");

  const bufferPost = await queueBufferPost(post);

  console.log(
    "AI post successfully submitted to Buffer queue"
  );

  console.log(
    "Buffer post ID:",
    bufferPost.id
  );

  console.log(
    "Automation completed successfully"
  );
}

main().catch((error) => {
  console.error(
    "Automation failed:",
    error.message
  );

  process.exitCode = 1;
});
