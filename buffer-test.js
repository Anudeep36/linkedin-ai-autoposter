
const apiKey = process.env.BUFFER_API_KEY;

if (!apiKey) {
  throw new Error("BUFFER_API_KEY is missing");
}

async function bufferQuery(query, variables = {}) {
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
    throw new Error(
      JSON.stringify(result.errors || result)
    );
  }

  return result.data;
}

async function main() {
  const account = await bufferQuery(`
    query {
      account {
        organizations {
          id
          name
        }
      }
    }
  `);

  const organizations = account.account.organizations;

  if (!organizations.length) {
    throw new Error("No Buffer organizations found");
  }

  for (const org of organizations) {
    console.log("Organization:", org.name);

    const result = await bufferQuery(`
      query GetChannels($input: ChannelsInput!) {
        channels(input: $input) {
          id
          name
          service
        }
      }
    `, {
      input: { organizationId: org.id }
    });

    for (const channel of result.channels) {
      console.log(
        `Channel: ${channel.name} | ` +
        `Service: ${channel.service} | ` +
        `ID: ${channel.id}`
      );
    }
  }
}

main().catch(error => {
  console.error("Buffer test failed:", error.message);
  process.exitCode = 1;
});
