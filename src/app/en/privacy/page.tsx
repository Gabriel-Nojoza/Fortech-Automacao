import type { Metadata } from "next";
import PaginaLegal, { Contato } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Privacy Policy — Fortech Agenda" };

// English version of /privacidade (helps TikTok's app review). Keep both versions in sync.
export default function Privacy() {
  return (
    <PaginaLegal titulo="Privacy Policy" lang="en">
      <p>
        This policy explains what data Fortech Agenda collects, what it is used for and how you can control it, in
        accordance with Brazil&apos;s General Data Protection Law (LGPD, Law 13,709/2018).
      </p>

      <h2>1. Data we collect</h2>
      <ul>
        <li><b>Dashboard account:</b> e-mail and password (the password is stored encrypted by the login provider).</li>
        <li><b>Content you submit:</b> videos, product name, description, price and link, captions and posting times.</li>
        <li>
          <b>Your TikTok account data</b>, only after you authorize it through TikTok&apos;s official login: account
          identifier (open_id), display name, username, profile picture, the privacy and interaction options available
          on the account, and the access codes (tokens) that allow posting on your behalf.
        </li>
        <li><b>Publishing results:</b> the status of each video (queued, published, error) and the published video&apos;s identifier.</li>
      </ul>
      <p>
        We <b>do not access</b> your messages, followers, likes, comments, payment data or your TikTok password.
      </p>

      <h2>2. How we use it</h2>
      <ul>
        <li>To show which TikTok account the video will be posted to and which privacy options it allows.</li>
        <li>To publish on TikTok the videos you scheduled, at the time and with the options you chose.</li>
        <li>To show you the status of each post.</li>
        <li>To generate caption suggestions, when you ask for them.</li>
      </ul>
      <p>We do not sell your data and do not use it for advertising.</p>

      <h2>3. Who we share it with</h2>
      <ul>
        <li><b>TikTok:</b> the video, caption and posting options, to make the post you requested.</li>
        <li><b>Supabase</b> (database, login and file storage), where the data is stored.</li>
        <li>
          <b>Google (Gemini):</b> when you click to generate a caption, the product name, description, price and link
          are sent to create the suggestion. Videos and TikTok data are not sent.
        </li>
      </ul>

      <h2>4. Security</h2>
      <ul>
        <li>Connections are always encrypted (HTTPS).</li>
        <li>TikTok access codes are kept only on the server, in a table the browser cannot access, and are never displayed.</li>
        <li>Each customer can only see their own videos and data.</li>
      </ul>

      <h2>5. Retention</h2>
      <ul>
        <li>
          <b>TikTok data:</b> while the account is connected. When you click &quot;Disconnect&quot;, we revoke the
          authorization on TikTok and delete the access codes and profile data.
        </li>
        <li><b>Videos and schedules:</b> while you use the service or until you delete them.</li>
        <li>When the contract ends, all of the customer&apos;s data is deleted within 30 days, unless required by law.</li>
      </ul>

      <h2>6. Your rights</h2>
      <p>
        You can request access, correction, a copy or deletion of your data, and revoke TikTok&apos;s authorization at any
        time, in the dashboard (&quot;Conta TikTok&quot; screen) or in the TikTok app (Settings → Security → Apps and
        services). For other requests, contact Fortech <Contato en />.
      </p>

      <h2>7. Changes</h2>
      <p>If this policy changes, the date at the top will be updated. If the Portuguese and English versions differ, the Portuguese version prevails.</p>
    </PaginaLegal>
  );
}
