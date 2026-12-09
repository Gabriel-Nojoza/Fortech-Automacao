import type { Metadata } from "next";
import PaginaLegal, { Contato } from "@/components/PaginaLegal";

export const metadata: Metadata = { title: "Terms of Service — Fortech Agenda" };

// English version of /termos (helps TikTok's app review). Keep both versions in sync.
export default function Terms() {
  return (
    <PaginaLegal titulo="Terms of Service" lang="en">
      <h2>1. The service</h2>
      <p>
        Fortech Agenda is an online dashboard provided by Fortech (Brazil). Sellers and creators upload videos of their
        products, write (or generate with the help of artificial intelligence) the caption, choose the posting options
        and the time, and the dashboard publishes the video to the user&apos;s own TikTok account through TikTok&apos;s
        official API.
      </p>

      <h2>2. Account and access</h2>
      <ul>
        <li>Access to the dashboard uses an e-mail and password provided to the customer. You are responsible for keeping your password secret.</li>
        <li>
          To publish, you connect your TikTok account through TikTok&apos;s official login and authorize Fortech Agenda.
          You can disconnect at any time in the dashboard (&quot;Conta TikTok&quot; screen) or in the TikTok app.
        </li>
        <li>You may only connect TikTok accounts that belong to you or to your company.</li>
      </ul>

      <h2>3. How publishing works</h2>
      <ul>
        <li>No video is published unless you uploaded it, chose the options and confirmed the schedule.</li>
        <li>
          For each video you choose who can view it, whether comments, duets and stitches are allowed, and whether the
          content is promotional. The dashboard sends exactly these choices to TikTok.
        </li>
        <li>
          TikTok may take a few minutes to process the video and may reject or restrict it under its own rules. The
          posting time also depends on TikTok&apos;s availability.
        </li>
        <li>While a video is in the queue, you can delete it from the dashboard.</li>
      </ul>

      <h2>4. Your responsibilities for the content</h2>
      <ul>
        <li>
          You are solely responsible for the videos, captions, prices and links you publish, and you warrant that you
          hold the rights to them (images, music, trademarks).
        </li>
        <li>
          You must follow TikTok&apos;s{" "}
          <a href="https://www.tiktok.com/community-guidelines" target="_blank" rel="noreferrer">Community Guidelines</a>,{" "}
          <a href="https://www.tiktok.com/legal/terms-of-service" target="_blank" rel="noreferrer">Terms of Service</a>,{" "}
          <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Music Usage Confirmation</a>{" "}
          and, when applicable, the{" "}
          <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Branded Content Policy</a>,
          as well as Brazilian consumer protection law.
        </li>
        <li>Using the dashboard for spam, illegal products or products prohibited by TikTok, misleading content or content that infringes third-party rights is forbidden.</li>
        <li>AI-generated captions are suggestions: review them before scheduling.</li>
      </ul>

      <h2>5. Limits</h2>
      <p>
        To protect your account, the dashboard limits the number of videos per day and respects TikTok&apos;s limits.
        We may suspend access for anyone who uses the service in breach of these terms.
      </p>

      <h2>6. Availability and liability</h2>
      <p>
        We work to keep the service running without interruptions, but it depends on third-party services (TikTok,
        hosting, database). We are not liable for losses caused by the unavailability of those services, by
        TikTok&apos;s decisions about your content or account, or for the content you publish.
      </p>

      <h2>7. Privacy</h2>
      <p>
        How we handle your data, including your TikTok account data, is described in the{" "}
        <a href="/en/privacy">Privacy Policy</a>.
      </p>

      <h2>8. Termination</h2>
      <p>
        You can stop using the service at any time. When you disconnect your TikTok account, the permissions are revoked
        and videos still in the queue will not be published.
      </p>

      <h2>9. Changes and contact</h2>
      <p>
        We may update these terms; the date at the top shows the latest version. Questions: contact Fortech{" "}
        <Contato en />. These terms are governed by the laws of Brazil. If the Portuguese and English versions differ,
        the Portuguese version prevails.
      </p>
    </PaginaLegal>
  );
}
