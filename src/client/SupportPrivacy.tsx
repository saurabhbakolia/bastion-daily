import { context, navigateTo } from "@devvit/web/client";
import { browserPractice } from "./api";
import { standaloneMode } from "./standaloneAuth";
import { StandaloneSupport } from "./StandaloneSupport";
import type { MouseEvent } from "react";

export function SupportPrivacy() {
  if (standaloneMode) return <StandaloneSupport />;
  const subreddit = context?.subredditName;
  const postUrl = context?.postId ? `https://www.reddit.com/comments/${context.postId.replace(/^t3_/, "")}/` : undefined;
  const contactUrl = (dataRequest: boolean) => {
    const params = new URLSearchParams({
      to: `/r/${subreddit}`,
      subject: dataRequest ? "Bastion Daily — data request" : "Bastion Daily — problem report",
      message: [
        dataRequest ? "I have a question or request about my Bastion Daily data:" : "I want to report a bug, accessibility issue, or safety concern in Bastion Daily:",
        "", "Please describe your request here.", "",
        ...(postUrl ? [`Game post: ${postUrl}`] : [])
      ].join("\n")
    });
    return `https://www.reddit.com/message/compose?${params}`;
  };
  const openContact = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateTo(event.currentTarget.href);
  };

  return <div className="help-content support-content">
    <h3>Get help or report a problem</h3>
    <p>Report bugs, accessibility issues, or safety concerns to the moderators of the community hosting this game. For privacy questions or requests to access or delete game data, use the data request option.</p>
    {subreddit ? <>
      <p>Messages go to <b>r/{subreddit}</b> moderators, who can review reports and coordinate with the app developer. Include what happened, your device, and steps to reproduce a problem. Avoid passwords or sensitive personal information.</p>
      <div className="support-links">
        <a href={contactUrl(false)} onClick={openContact} target="_blank" rel="noopener noreferrer">Report a problem</a>
        <a href={contactUrl(true)} onClick={openContact} target="_blank" rel="noopener noreferrer">Ask about my data</a>
      </div>
      <p>You will open Reddit's message composer to review, edit, and send your message. Opening it sends nothing. You may need to sign in. If it does not open, use “Message the mods” on r/{subreddit} and mention Bastion Daily.</p>
    </> : <p>In this preview, contact the developer running the preview. When playing on Reddit, open this panel inside the game to message the hosting community's moderators, or use “Message the mods” on that community and mention Bastion Daily.</p>}

    <h3>Your game data</h3>
    {browserPractice && <p><b>Browser practice:</b> Only your draft fortress is saved in this browser. Simulations run on your device. This mode sends no game API requests, uploads no results, and stores no Reddit account data. Clear this site’s browser storage to remove your drafts. The Reddit data details below apply when playing on Reddit.</p>}
    <p><b>What is stored:</b> Your Reddit account ID, published fortress layout and publication time, daily opponent assignment, completed waves and results, defense statistics, current and best streak, and last successful play date. Sharing also stores the game post ID and a comment receipt to prevent duplicate comments.</p>
    <p><b>Why:</b> To save your progress, match community defenses, show rankings, count streaks, verify results, and avoid counting raids or posting comments twice. This game has no advertising or third-party analytics integrations and does not ask for your password or email.</p>
    <p><b>What others see:</b> Published fortresses, their author account IDs, and defense statistics are visible to other players in this community. Your personal raid progress and streak are returned to you. “Share to Comments” posts a result summary publicly as your Reddit account only when you choose it; Reddit controls that comment, and you can delete it on Reddit.</p>
    <p><b>How long:</b> On Reddit, daily fortress, assignment, raid, and comment-receipt records expire 14 days after their last update. Streak records have no automatic expiry. Unpublished drafts stay in this browser until its app storage is cleared or Reddit changes the app's storage location. Clearing browser storage does not delete saved game records or Reddit comments.</p>
    <p><b>Local preview:</b> A browser cookie identifies your local player instead of a Reddit account. Game records are saved on the developer's computer without automatic expiry; drafts stay in your browser. Local preview data is separate from the Reddit game.</p>
    <p><b>Your choices:</b> You can practice without publishing a fortress or sharing comments. Contact the hosting community's moderators about access, deletion, or other data concerns; they can coordinate with the developer. Reddit also processes data to run its platform under its own policies.</p>
  </div>;
}
