import type { Metadata } from "next";

import attributionManifest from "../../../data/products/open-license-candidates/attributions.json";
import acceptedManifest from "../../../data/products/open-license-candidates/accepted-manifest.json";

export const metadata: Metadata = {
  title: "Image Credits",
  description:
    "Authors, licenses, source pages, and change notices for open-license product photography used by JASNGUY QUAVENTA.",
  alternates: {
    canonical: "/image-credits",
  },
};

interface Attribution {
  auditId: string;
  imageUrl: string;
  author: string;
  license: string;
  licenseURL: string;
  sourcePage: string;
  changes: string;
}

const productNames = new Map(
  acceptedManifest.candidates.map((candidate) => [
    candidate.auditId,
    candidate.productName,
  ]),
);

const attributions = attributionManifest.attributions as Attribution[];

function fallbackProductName(auditId: string) {
  return auditId
    .replace(/^open-/, "")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center font-semibold text-forest underline decoration-line decoration-1 underline-offset-4 transition-colors hover:text-terracotta hover:decoration-terracotta"
    >
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export default function ImageCreditsPage() {
  return (
    <div className="bg-paper">
      <header className="border-b border-line">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
          <h1 className="max-w-3xl font-display text-5xl font-semibold leading-[0.96] tracking-[-0.025em] text-forest sm:text-6xl">
            Image credits
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-muted sm:text-lg">
            JASNGUY QUAVENTA uses real product photography. The records below
            preserve the creator credit, original source, license, and any
            changes made for every open-license product image in our catalog.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col gap-3 border-b border-line pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold text-forest">
              Product photography
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              License terms apply to the photographs themselves. Product and
              brand names remain the property of their respective owners.
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-forest">
            {attributions.length}{" "}
            {attributions.length === 1 ? "image" : "images"}
          </p>
        </div>

        {attributions.length > 0 ? (
          <ol className="divide-y divide-line">
            {attributions.map((attribution, index) => {
              const productName =
                productNames.get(attribution.auditId) ??
                fallbackProductName(attribution.auditId);

              return (
                <li
                  key={`${attribution.auditId}-${attribution.imageUrl}`}
                  className="grid gap-6 py-9 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-12"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-terracotta">
                      Image {String(index + 1).padStart(2, "0")}
                    </p>
                    <h3 className="mt-3 font-display text-2xl font-semibold leading-tight text-forest sm:text-3xl">
                      {productName}
                    </h3>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      Photograph by{" "}
                      <span className="font-semibold text-ink">
                        {attribution.author}
                      </span>
                    </p>
                  </div>

                  <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm leading-6">
                    <dt className="py-2 font-semibold text-ink">License</dt>
                    <dd>
                      <ExternalLink href={attribution.licenseURL}>
                        {attribution.license}
                      </ExternalLink>
                    </dd>

                    <dt className="py-2 font-semibold text-ink">Source</dt>
                    <dd>
                      <ExternalLink href={attribution.sourcePage}>
                        Original source page
                      </ExternalLink>
                    </dd>

                    <dt className="py-2 font-semibold text-ink">
                      Original file
                    </dt>
                    <dd>
                      <ExternalLink href={attribution.imageUrl}>
                        View full-resolution image
                      </ExternalLink>
                    </dd>

                    <dt className="py-2 font-semibold text-ink">Changes</dt>
                    <dd className="py-2 text-muted">{attribution.changes}</dd>
                  </dl>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="py-12 text-base leading-7 text-muted">
            No open-license product images are currently published.
          </p>
        )}
      </main>
    </div>
  );
}
