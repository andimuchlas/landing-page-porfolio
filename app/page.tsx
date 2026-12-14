import LandingPage from "@/components/LandingPage";
import { LINKS } from "@/lib/content";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Andi Muchlas",
  jobTitle: "Full-Stack & Spatial Systems Engineer",
  email: `mailto:${LINKS.email}`,
  url: LINKS.website,
  sameAs: [LINKS.linkedin, LINKS.github, LINKS.website],
  knowsAbout: [
    "PostGIS",
    "Geospatial systems",
    "Go",
    "TypeScript",
    "Next.js",
    "NestJS",
    "Flutter",
    "Unity",
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <LandingPage />
    </>
  );
}
