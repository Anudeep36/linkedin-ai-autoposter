
const apiKey = process.env.BUFFER_API_KEY;
const channelId = process.env.BUFFER_CHANNEL_ID;

async function main() {
  if (!apiKey || !channelId) {
    throw new Error("Buffer API key or channel ID is missing");
  }

  const query = `
    mutation CreateDraft($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            text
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
      text: "API connection test. This is a draft and is not intended for publication.",
      channelId,
      schedulingType: "automatic",
      mode: "addToQueue",
      saveToDraft: true
    }
  };

  const response = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({ query, variables })
  });

  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(JSON.stringify(result.errors || result));
  }

  const outcome = result.data?.createPost;

  if (!outcome?.post?.id) {
    throw new Error(
      "Buffer did not create the draft: " +
      (outcome?.message || "Unknown error")
    );
  }

  if (outcome.post.status !== "draft") {
    throw new Error(
      `Unexpected post status: ${outcome.post.status}`
    );
  }

  console.log("Buffer draft created successfully.");
  console.log("Draft ID:", outcome.post.id);
  console.log("Status:", outcome.post.status);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
