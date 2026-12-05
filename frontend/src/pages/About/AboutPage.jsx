import { Link } from 'react-router-dom';
import PublicLayout from '../../components/layout/PublicLayout.jsx';
import MediaSlot from '../../components/ui/MediaSlot.jsx';
import { ABOUT_CONTENT, BRAND_INFO, HOME_PLACEHOLDERS } from '../../config/placeholders.js';
import { SITE_MEDIA } from '../../config/media.js';

export default function AboutPage() {
  return (
    <PublicLayout>
      {/* Introduction Hero */}
      <section className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-lg">
            <h1 className="font-display text-display-xl-mobile md:text-display-xl text-on-surface">
              {ABOUT_CONTENT.heroHeadline}
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant">
              {ABOUT_CONTENT.heroBody}
            </p>
            <div>
              <Link
                to="/membership"
                className="inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
              >
                <span>Explore Memberships</span>
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaSlot
              media={SITE_MEDIA.aboutTurf}
              className="rounded-lg border border-outline-variant"
              priority
            />
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-2xl md:py-section bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 md:grid-cols-2 gap-lg items-stretch">
          <article className="h-full bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
            <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                flag
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-on-surface">Our Mission</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {ABOUT_CONTENT.missionBody}
            </p>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
            <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                visibility
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-on-surface">Our Vision</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {ABOUT_CONTENT.visionBody}
            </p>
          </article>
        </div>
      </section>

      {/* Facilities & Environment */}
      <section className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <div className="flex flex-col gap-sm max-w-2xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Purpose-built zones and training environment
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Dedicated spacing across strength, conditioning, and recovery areas designed for focused training.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
            {HOME_PLACEHOLDERS.facilities.map((item, idx) => (
              <article
                key={idx}
                className="h-full bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col"
              >
                <MediaSlot
                  media={SITE_MEDIA.facilities[idx]}
                  className="border-b border-outline-variant"
                />
                <div className="p-lg flex flex-col gap-sm flex-1 min-w-0">
                  <h3 className="font-title text-title-lg text-on-surface break-words">{item.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant break-words">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Fit Forge (Stitch 4-Card Section) */}
      <section className="py-2xl md:py-section bg-surface-container-low">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <div className="flex flex-col gap-sm max-w-2xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Why members choose {BRAND_INFO.name}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Everything from our training zones to online billing and QR check-in is built to respect your time.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg items-stretch">
            {ABOUT_CONTENT.reasons.map((reason, idx) => (
              <article
                key={idx}
                className="h-full bg-surface-container border border-outline-variant rounded-md p-lg flex flex-col gap-sm"
              >
                <span
                  className="material-symbols-outlined text-primary-container text-headline-md"
                  aria-hidden="true"
                >
                  {reason.icon}
                </span>
                <h3 className="font-title text-title-md text-on-surface">{reason.title}</h3>
                <p className="font-body text-body-sm text-on-surface-variant">{reason.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
