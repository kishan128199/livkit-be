import "dotenv/config";
import express from "express";
import cors from "cors";
import { AccessToken } from "livekit-server-sdk";

const app = express();
app.use(cors());

app.get("/api/token", async (req, res) => {
  const identity = (req.query.identity as string) || `user-${Date.now()}`;
  const room = (req.query.room as string) || "demo-room";

  const token = new AccessToken(
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!,
    { identity },
  );

  token.addGrant({
    roomJoin: true,
    room,
    canPublish: true,
    canSubscribe: true,
    roomRecord: true,
  });

  res.json({
    token: await token.toJwt(),
    url: process.env.LIVEKIT_URL,
  });
});

app.listen(3001, () => {
  console.log("✅ Token server running on http://localhost:3001");
});
