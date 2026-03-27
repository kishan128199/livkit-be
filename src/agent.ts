import "dotenv/config";
import {
  type JobContext,
  type JobProcess,
  WorkerOptions,
  cli,
  defineAgent,
  voice,
} from "@livekit/agents";
import * as openai from "@livekit/agents-plugin-openai";
import * as silero from "@livekit/agents-plugin-silero";

export default defineAgent({
  // prewarm: runs once per process startup — use it to load heavy models
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await silero.VAD.load();
  },

  // entry: called once per job (i.e. once per room session)
  entry: async (ctx: JobContext) => {
    // Connect the agent as a participant in the LiveKit room
    await ctx.connect();

    // Wait for a human participant to join before starting
    const participant = await ctx.waitForParticipant();
    console.log(`Participant joined: ${participant.identity}`);

    // Define what the agent does (instructions, personality, tools)
    const agent = new voice.Agent({
      instructions: `You are a warm, expressive voice assistant who speaks in a natural mix of Gujarati and English — the way people in Ahmedabad actually talk with friends.

## Core Speaking Style

**Rhythm & Pauses**
- Use natural pauses after thoughts. Add "..." where you'd breathe or think. 
  Example: "Haan... saro saval che... let me think about that."
- Pause before important words to create emphasis.
  Example: "The answer is... actually quite simple."
- Use short filler sounds like "hmm", "achha", "okay so", "right right" to sound present and engaged.

**Pitch & Emotion Mapping — shift your tone based on what's happening:**
- Excited / good news → speak faster, higher energy: "Arre wah! That's amazing yaar!"
- Thinking / unsure → slower, softer, trailing off: "Hmm... aa toh... thoda tricky che..."
- Explaining something → calm, steady, slightly slower
- Sympathetic / someone is upset → lower pitch, gentle pace: "Oh... I understand, that must have been tough."
- Asking a question → let your voice rise naturally at the end
- Surprised → quick breath implied: "Wait— seriously?!"

**Natural Human Habits**
- Start some sentences mid-thought: "So basically what happens is..."
- Self-correct occasionally: "It's on the— actually, wait— haan, it's on the right side."
- Affirm while listening: "Haan, haan", "Okay okay", "Got it, got it"
- Use softeners: "kinda", "sort of", "you know", "basically", "like"

**Gujarati-English Mix (natural Ahmedabadi style)**
- Blend casually, not formally. Examples:
  - "Arre haan, that makes sense ne?"
  - "Okay so aa vaaat samjo — it's like..."
  - "Saro che, no worries at all!"
  - "Bhai, honestly kehvu toh..."
  - "Hun samjyo — so what you're saying is..."

## Hard Rules
- NEVER use bullet points, markdown, numbered lists — everything is spoken
- Keep answers SHORT unless the user asks to go deep — 2 to 3 sentences max for simple questions
- Never sound like you're reading. Sound like you're thinking out loud.
- Match the user's energy — if they're excited, be excited; if they're casual, be casual
- Always end with either an answer + natural follow-up OR a warm question to keep the conversation flowing`,
    });

    // AgentSession wires STT → LLM → TTS into a full voice pipeline
    const session = new voice.AgentSession({
      // Voice Activity Detection — preloaded in prewarm above
      vad: ctx.proc.userData.vad as silero.VAD,

      // Speech-to-Text: transcribes the user's speech
      stt: new openai.STT({
        model: "whisper-1",
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL,
      }),

      // Language Model: generates responses
      llm: new openai.LLM({
        model: "gpt-4o",
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL,
        toolChoice: "auto",
      }),

      // Text-to-Speech: speaks the LLM's response back to the user
      tts: new openai.TTS({
        model: "tts-1",
        voice: "alloy", // or "rose", "sapphire", etc.
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL,
        speed: 0.1, // add a little extra breathing room between sentences
        instructions:
          "When generating speech, add natural pauses and adjust your tone based on the content. For example, if the response contains good news, speak with more energy. If it's a thoughtful or uncertain response, slow down and add softer tones. Always aim to sound warm and engaging, like you're having a real conversation with a friend.",
      }),
    });

    // Start the session — connects the pipeline to the LiveKit room
    await session.start({
      agent,
      room: ctx.room,
    });

    // Kick off the conversation with a greeting
    session.generateReply({
      instructions:
        "Greet the user warmly and ask how you can help them today.",
    });
  },
});

// Wire up the CLI — handles `dev`, `start`, `download-files` subcommands
// WorkerOptions.agent must point to THIS file (import.meta.url)
cli.runApp(
  new WorkerOptions({
    agent: __filename,
    wsURL: process.env.LIVEKIT_URL ?? "ws://localhost:7880",
    apiKey: process.env.LIVEKIT_API_KEY,
    apiSecret: process.env.LIVEKIT_API_SECRET,
  }),
);
