import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, IndianRupee, QrCode, RefreshCw } from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout.jsx';
import PlanCard from '../../components/ui/PlanCard.jsx';
import { CardSkeleton } from '../../components/ui/Skeleton.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import MediaSlot from '../../components/ui/MediaSlot.jsx';
import {
  BRAND_INFO,
  CONTACT_PLACEHOLDERS,
  FALLBACK_PLANS_PLACEHOLDER,
  HOME_PLACEHOLDERS,
} from '../../config/placeholders.js';
import { SITE_MEDIA } from '../../config/media.js';
import { planApi } from '../../services/api.js';
import { useAuth } from '../../hooks/useAuth.js';

const HIGHLIGHT_ICONS = {
  calendar: Calendar,
  rupee: IndianRupee,
  qr: QrCode,
  refresh: RefreshCw,
};

export default function HomePage() {
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    planApi
      .getPlans()
      .then((res) => {
        if (!active) return;
        const apiPlans = res?.data?.plans || [];
        setPlans(apiPlans.length > 0 ? apiPlans : FALLBACK_PLANS_PLACEHOLDER);
      })
      .catch((err) => {
        if (!active) return;
        setPlansError(err.message);
        setPlans(FALLBACK_PLANS_PLACEHOLDER);
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSelectPlan(plan) {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/checkout?plan=${plan.slug}`,
          authNotice: 'Please log in or create an account to purchase a membership.',
        },
      });
      return;
    }
    if (user?.role === 'staff') {
      navigate('/membership');
      return;
    }
    navigate(`/checkout?plan=${plan.slug}`);
  }

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-outline-variant bg-surface-container-low">
        <MediaSlot media={SITE_MEDIA.heroFloor} variant="hero" priority />
        <div className="relative z-10 max-w-7xl mx-auto px-lg py-2xl md:py-section">
          <div className="max-w-2xl flex flex-col gap-lg">
            <h1 className="font-display text-display-xl-mobile md:text-display-xl text-on-surface text-balance">
              {HOME_PLACEHOLDERS.heroHeadline}
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant max-w-prose">
              {HOME_PLACEHOLDERS.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-md pt-sm">
              <Link
                to="/membership"
                className="inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
              >
                <span>Explore Memberships</span>
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-surface-container-high text-on-surface border border-outline font-label text-label-lg hover:bg-surface-container-highest transition-colors duration-state-change"
              >
                <span>{isAuthenticated ? 'Go to Portal' : 'Join Now'}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Card Feature Highlights Strip */}
      <section aria-label="Club highlights" className="bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg py-xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg">
          {HOME_PLACEHOLDERS.stats.map((item, idx) => {
            const IconComponent = HIGHLIGHT_ICONS[item.icon] || Calendar;
            const targetPath = isAuthenticated ? item.authTo : item.guestTo;
            return (
              <Link
                key={idx}
                to={targetPath}
                className="group block cursor-pointer min-w-0 bg-surface-container border border-outline-variant rounded-md p-lg transition-all duration-200 hover:border-orange-500/40 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className="flex flex-col gap-md h-full">
                  <div className="flex items-center justify-between gap-sm">
                    <span
                      className="w-11 h-11 rounded-md bg-orange-500/10 text-orange-500 border border-orange-500/20 inline-flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <IconComponent className="w-5 h-5" />
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-zinc-500 transition-all duration-200 group-hover:text-orange-500 group-hover:translate-x-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-xs">
                    <h2 className="text-lg font-semibold text-white transition-colors duration-200 group-hover:text-orange-400">
                      {item.title}
                    </h2>
                    <p className="text-sm text-zinc-400 leading-relaxed">{item.subtitle}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* About Overview */}
      <section className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl items-center">
          <div className="lg:col-span-6">
            <MediaSlot
              media={SITE_MEDIA.aboutTurf}
              className="rounded-lg border border-outline-variant"
            />
          </div>
          <div className="lg:col-span-6 flex flex-col gap-lg min-w-0">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface break-words">
              {HOME_PLACEHOLDERS.aboutHeadline}
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              {HOME_PLACEHOLDERS.aboutBody}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-xs">
              {HOME_PLACEHOLDERS.aboutHighlights.map((highlight, idx) => (
                <div key={idx} className="flex items-start gap-sm">
                  <span
                    className="material-symbols-outlined text-primary-container text-title-lg mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-on-surface">{highlight.title}</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {highlight.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <Link
                to="/about"
                className="font-label text-label-lg text-primary-container hover:underline inline-flex items-center gap-xs"
              >
                <span>Learn more about {BRAND_INFO.name}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Facilities Placeholder */}
      <section id="facilities" className="py-2xl md:py-section bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <div className="flex flex-col gap-sm max-w-xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              {HOME_PLACEHOLDERS.facilitiesSectionTitle}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {HOME_PLACEHOLDERS.facilitiesSectionSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
            {HOME_PLACEHOLDERS.facilities.map((facility, idx) => (
              <article
                key={idx}
                className="h-full bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col"
              >
                <MediaSlot
                  media={SITE_MEDIA.facilities[idx]}
                  className="border-b border-outline-variant"
                />
                <div className="p-lg flex flex-col gap-sm flex-1 min-w-0">
                  <h3 className="font-title text-title-lg text-on-surface break-words">{facility.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant break-words">
                    {facility.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Membership Plans Preview */}
      <section id="membership" className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-md">
            <div className="flex flex-col gap-sm max-w-2xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                Membership Plans (INR)
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Choose from 1-month (₹1,500), 6-month (₹7,500), or 1-year (₹12,000) plans. One-time INR payments with manual renewal via Razorpay.
              </p>
            </div>
            <Link
              to="/membership"
              className="font-label text-label-lg text-primary-container hover:underline shrink-0"
            >
              Compare all plans
            </Link>
          </div>

          {plansError && (
            <AlertBanner
              tone="warning"
              title="Live plans unavailable"
              message={`${plansError} Showing placeholder durations until plans are seeded.`}
            />
          )}

          {plansLoading ? (
            <CardSkeleton rows={3} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-stretch">
              {plans.map((plan) => (
                <PlanCard key={plan.id || plan._id || plan.slug} plan={plan} onSelect={handleSelectPlan} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Trainer / Coaching Section (Confirmed Informational Placeholders Only) */}
      <section className="py-2xl md:py-section bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-lg min-w-0">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface break-words">
              {HOME_PLACEHOLDERS.coachingSection.headline}
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              {HOME_PLACEHOLDERS.coachingSection.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
              {HOME_PLACEHOLDERS.coachingSection.highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="min-w-0 bg-surface-container border border-outline-variant rounded-md p-md"
                >
                  <p className="font-title text-title-md text-on-surface break-words">{item.title}</p>
                  <p className="font-body text-body-sm text-on-surface-variant pt-xs break-words">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5">
            <MediaSlot
              media={SITE_MEDIA.coachPortrait}
              className="rounded-lg border border-outline-variant"
            />
          </div>
        </div>
      </section>

      {/* Testimonials Section (Confirmed Informational Placeholders Only) */}
      <section className="py-2xl md:py-section border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Member Testimonials
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
            {HOME_PLACEHOLDERS.testimonials.map((t, idx) => (
              <article
                key={idx}
                className="h-full bg-surface-container border border-outline-variant rounded-md p-lg flex flex-col justify-between gap-lg"
              >
                <p className="font-body text-body-md text-on-surface">{t.quote}</p>
                <footer className="border-t border-outline-variant pt-md">
                  <p className="font-title text-title-md text-on-surface">{t.author}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{t.meta}</p>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Info Preview (Stitch 5/7 Grid) */}
      <section className="py-2xl md:py-section bg-surface-container-low">
        <div className="max-w-7xl mx-auto px-lg grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          <div className="lg:col-span-5 flex flex-col gap-lg">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Visit the club or reach out
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Official address, phone, and staffed hours appear below as they are finalized for opening.
            </p>
            <div className="flex flex-col gap-md pt-xs">
              <div className="flex items-start gap-sm">
                <span className="material-symbols-outlined text-primary-container text-title-lg shrink-0" aria-hidden="true">
                  location_on
                </span>
                <div>
                  <p className="font-title text-title-md text-on-surface">Club Address</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {CONTACT_PLACEHOLDERS.address}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-sm">
                <span className="material-symbols-outlined text-primary-container text-title-lg shrink-0" aria-hidden="true">
                  call
                </span>
                <div>
                  <p className="font-title text-title-md text-on-surface">Phone</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {CONTACT_PLACEHOLDERS.phone}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-sm">
                <span className="material-symbols-outlined text-primary-container text-title-lg shrink-0" aria-hidden="true">
                  mail
                </span>
                <div>
                  <p className="font-title text-title-md text-on-surface">Email</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {CONTACT_PLACEHOLDERS.email}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
            <div className="flex flex-col gap-xs">
              <h3 className="font-headline text-headline-md text-on-surface">
                Club Hours &amp; Member Inquiries
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                {CONTACT_PLACEHOLDERS.hours} Online member registration, plan selection, and digital QR passes are available in the Member Portal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-md pt-xs">
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
              >
                <span>Open Contact Page</span>
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/membership"
                className="inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-surface-container-high text-on-surface border border-outline font-label text-label-lg hover:bg-surface-container-highest transition-colors duration-state-change"
              >
                <span>Compare Plans</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
