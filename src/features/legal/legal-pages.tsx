import { Link } from "react-router-dom";
import { Mail, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";

/**
 * Public Privacy Policy page including Google AdSense cookie and privacy disclosures.
 */
export function PrivacyPolicyPage() {
  return (
    <section className="mx-auto max-w-3xl space-y-6 py-4 sm:py-8">
      <header className="border-b-2 border-primary/80 pb-4 space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-accent">
          Legal &amp; Compliance
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-tight">
          Privacy Policy
        </h1>
        <p className="font-mono text-xs text-secondary-text">
          Effective Date: December 3, 2026 · HackHub Campus
        </p>
      </header>

      <Card padding="lg" className="space-y-5 text-sm text-secondary-text leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            1. Student Account &amp; Competition Information
          </h2>
          <p>
            HackHub Campus collects student registration details (name, college email,
            register number, department, academic year, and semester) strictly to verify
            competition eligibility, manage campus team rosters, and allow students and
            authorized department coordinators to export records.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            2. Third-Party Advertising &amp; Google AdSense Cookies
          </h2>
          <p>
            HackHub Campus uses Google AdSense on public informational pages to support
            platform hosting. Third-party vendors, including Google, use cookies to serve
            ads based on a user&apos;s prior visits to this website or other websites.
          </p>
          <p>
            Google&apos;s use of advertising cookies enables it and its partners to serve
            ads based on visits to this site and/or other sites on the Internet. Users may
            opt out of personalized advertising by visiting{" "}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-accent hover:underline"
            >
              Google Ads Settings
            </a>{" "}
            or{" "}
            <a
              href="https://www.aboutads.info/choices/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-accent hover:underline"
            >
              aboutads.info
            </a>
            .
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            3. Security &amp; Access Controls
          </h2>
          <p>
            Student data and administrative operations are isolated using Supabase
            Row-Level Security, hCaptcha bot protection on authentication forms, strict
            HTTPS transport, and Content Security Policy rules.
          </p>
        </section>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link to="/terms" className="font-medium text-accent hover:underline">
            Read Terms of Use →
          </Link>
          <Link to="/about" className="font-medium text-primary hover:underline">
            About &amp; Contact
          </Link>
        </div>
      </Card>
    </section>
  );
}

/**
 * Public Terms of Use page for HackHub Campus.
 */
export function TermsOfUsePage() {
  return (
    <section className="mx-auto max-w-3xl space-y-6 py-4 sm:py-8">
      <header className="border-b-2 border-primary/80 pb-4 space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-accent">
          Platform Guidelines
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-tight">
          Terms of Use
        </h1>
        <p className="font-mono text-xs text-secondary-text">
          Effective Date: December 3, 2026 · HackHub Campus
        </p>
      </header>

      <Card padding="lg" className="space-y-5 text-sm text-secondary-text leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            1. Accurate Academic Records
          </h2>
          <p>
            Students must register using accurate institutional email addresses,
            register numbers, academic years, and semester details. Department coordinators
            may update or cancel entries that fail institutional verification.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            2. Fair Participation &amp; Security
          </h2>
          <p>
            Automated scraping, bypassing authentication or captcha checks, or
            impersonating another student&apos;s register number is prohibited.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="font-serif text-lg font-medium text-primary">
            3. Competition Listings &amp; External Links
          </h2>
          <p>
            Schedule deadlines, team size limits, and venue details are published by
            each academic department. External competition links open third-party event
            portals outside HackHub Campus.
          </p>
        </section>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link to="/privacy" className="font-medium text-accent hover:underline">
            Read Privacy Policy →
          </Link>
          <Link to="/hackathons" className="font-medium text-primary hover:underline">
            Explore Competitions
          </Link>
        </div>
      </Card>
    </section>
  );
}

/**
 * Public About & Contact page for HackHub Campus.
 */
export function AboutContactPage() {
  return (
    <section className="mx-auto max-w-3xl space-y-6 py-4 sm:py-8">
      <header className="border-b-2 border-primary/80 pb-4 space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-accent">
          Collegiate Directory
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-tight">
          About &amp; Contact
        </h1>
        <p className="text-sm text-secondary-text">
          HackHub Campus organizes department-level hackathons, coding sprints, and team
          registrations across academic departments.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center gap-2 text-primary font-medium text-sm">
            <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Department-Verified Access</span>
          </div>
          <p className="text-xs text-secondary-text leading-relaxed">
            Each department manages its own competition schedules, year/semester
            eligibility rules, student directory, and downloadable Excel/PDF records.
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <div className="flex items-center gap-2 text-primary font-medium text-sm">
            <Mail className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Contact &amp; Support</span>
          </div>
          <p className="text-xs text-secondary-text leading-relaxed">
            For portal inquiries, competition corrections, or privacy requests, reach out
            to{" "}
            <a
              href="mailto:agnizentechnologies@gmail.com"
              className="font-medium text-accent hover:underline"
            >
              agnizentechnologies@gmail.com
            </a>
            .
          </p>
        </Card>
      </div>
    </section>
  );
}
