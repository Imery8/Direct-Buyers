import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy — Direct Auto Buyers" };

/**
 * Plain-language starter policy. Have the business (or their lawyer) review it before launch.
 */
export default function Privacy() {
  return (
    <article className="mx-auto max-w-2xl px-5 py-14 leading-relaxed text-ink [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mt-3 [&_li]:mt-1 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="font-display text-3xl font-semibold">Privacy policy</h1>
      <p className="text-muted">Last updated: November 2026</p>

      <h2>What we collect</h2>
      <p>When you send us your car, we collect:</p>
      <ul>
        <li>Details about your car (year, make, model, mileage, condition, and photos)</li>
        <li>Your asking price and any comments you add</li>
        <li>Your name, phone number and/or email, and ZIP code</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        We use this information only to review your car and contact you about buying it. We do not sell your
        personal information or share it with advertisers.
      </p>

      <h2>Who can see it</h2>
      <p>
        Your submission is visible only to the Direct Auto Buyers team. We use trusted service providers to host the
        website, store photos, and send email notifications, and they handle data only on our behalf.
      </p>

      <h2>How long we keep it</h2>
      <p>We keep submissions for as long as needed to follow up on them, then delete them.</p>

      <h2>Your choices</h2>
      <p>
        You can ask us to stop contacting you, or to delete your submission, at any time. Just reply to any message
        from us and let us know.
      </p>
    </article>
  );
}
