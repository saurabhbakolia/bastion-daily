import express from "express";
import { context, createServer, getServerPort, reddit } from "@devvit/web/server";
import { redisStore } from "./redis";
import { handleApiRequest } from "./router";
import type { UiResponse } from "@devvit/web/shared";

const app = express();
app.use(express.text({ type: "application/json", limit: "32kb" }));
// Menu actions use Reddit's internal transport, separate from the webview API.
app.post("/internal/menu/create-game-post", async (_req, res) => {
  try {
    const { subredditName, userId } = context;
    const username = context.username ?? await reddit.getCurrentUsername();
    if (!userId || !username || !subredditName) {
      res.status(403).json({ showToast: "Sign in as a community moderator to create a game post." } satisfies UiResponse);
      return;
    }
    const moderators = await reddit.getModerators({ subredditName, username }).all();
    if (!moderators.some(moderator => moderator.id === userId)) {
      res.status(403).json({ showToast: "Only community moderators can create game posts." } satisfies UiResponse);
      return;
    }
    const post = await reddit.submitCustomPost({
      subredditName,
      title: "Bastion Daily — Build your fortress. Challenge the community!",
      entry: "default",
      textFallback: { text: "Build a fortress, test three enemy waves, and raid community defenses. Open this post in Reddit to play Bastion Daily." }
    });
    res.json({ navigateTo: post.url } satisfies UiResponse);
  } catch (error) {
    console.error("Could not create Bastion Daily game post", error);
    res.json({ showToast: "Could not create the game post. Check the playtest logs before trying again." } satisfies UiResponse);
  }
});
app.use(async (req, res) => {
  const request = new Request(`http://devvit${req.originalUrl}`, { method: req.method, ...(req.method === "GET" || req.method === "HEAD" ? {} : { body: req.body, headers: { "Content-Type": "application/json" } }) });
  const postId = context.postId;
  const response = await handleApiRequest(request, redisStore, {
    playerId: context.userId ?? null, postId,
    comment: postId ? async text => (await reddit.submitComment({ id: postId, text, runAs: "USER" })).id : undefined
  });
  res.status(response.status).type("json").set("Cache-Control", "no-store").send(await response.text());
});
createServer(app).listen(getServerPort());
