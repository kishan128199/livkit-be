import { ServerOptions, cli } from "@livekit/agents";
import { fileURLToPath } from "node:url";

// Point ServerOptions to the agent file path — AgentServer dynamically imports it
const opts = new ServerOptions({
  // Path to the agent file that has `export default defineAgent(...)`
  agent: fileURLToPath(new URL("./agent.js", import.meta.url)),

  // LiveKit server connection — can also be set via env vars:
  // LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
  wsURL: process.env.LIVEKIT_URL ?? "ws://localhost:7880",
  apiKey: process.env.LIVEKIT_API_KEY,
  apiSecret: process.env.LIVEKIT_API_SECRET,

  // Optional overrides
  agentName: "my-agent",
  logLevel: "info",
  production: process.env.NODE_ENV === "production",
});

// cli.runApp handles start/drain/connect CLI commands automatically
// Equivalent to: new AgentServer(opts).run()
cli.runApp(opts);
