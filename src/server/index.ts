import express from "express";
import { context, createServer, getServerPort, reddit } from "@devvit/web/server";
import { redisStore } from "./redis";
import { handleApiRequest } from "./router";

const app = express();
app.use(express.text({ type: "application/json", limit: "32kb" }));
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
