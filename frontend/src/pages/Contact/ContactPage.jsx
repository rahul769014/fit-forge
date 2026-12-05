import PublicLayout from '../../components/layout/PublicLayout.jsx';
import AlertBanner from '../../components/ui/AlertBanner.jsx';
import { CONTACT_PLACEHOLDERS } from '../../config/placeholders.js';

export default function ContactPage() {
  return (
    <PublicLayout>
      <section className="py-2xl md:py-section">
        <div className="max-w-7xl mx-auto px-lg flex flex-col gap-xl">
          <div className="flex flex-col gap-sm max-w-2xl">
            <h1 className="font-display text-display-xl-mobile md:text-display-xl text-on-surface">
              Contact Us
            </h1>
            <p className="font-body text-body-lg text-on-surface-variant">
              Official club contact details appear below and will update as opening information is confirmed.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            {/* Contact Details Card */}
            <div className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-lg">
              <h2 className="font-headline text-headline-md text-on-surface">Club Details</h2>

              <div className="flex flex-col gap-md">
                <div className="flex items-start gap-sm">
                  <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
                    location_on
                  </span>
                  <div>
                    <p className="font-title text-title-md text-on-surface">Address</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {CONTACT_PLACEHOLDERS.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-sm">
                  <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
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
                  <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
                    mail
                  </span>
                  <div>
                    <p className="font-title text-title-md text-on-surface">Email</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {CONTACT_PLACEHOLDERS.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-sm">
                  <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
                    schedule
                  </span>
                  <div>
                    <p className="font-title text-title-md text-on-surface">Hours</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {CONTACT_PLACEHOLDERS.hours}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-outline-variant pt-md flex flex-wrap items-center justify-between gap-md">
                <span className="font-label text-label-md text-on-surface-variant">
                  Social Channels
                </span>
                <div className="flex flex-wrap items-center gap-sm">
                  {CONTACT_PLACEHOLDERS.socials.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-sm py-xs rounded bg-surface-container-high border border-outline-variant font-label text-label-sm text-on-surface-variant"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Pending Decision Blocks: Contact Form & Map */}
            <div className="lg:col-span-6 flex flex-col gap-lg">
              <div className="bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col gap-md">
                <h2 className="font-headline text-headline-md text-on-surface">
                  Contact Form (Pending Decision)
                </h2>
                <AlertBanner
                  tone="info"
                  title="Contact form not yet enabled"
                  message="A working contact form requires owner confirmation on form fields, delivery method, and recipient email address."
                />
              </div>

              <div className="bg-surface-container border border-outline-variant rounded-md p-xl flex flex-col items-center justify-center text-center gap-sm min-h-56">
                <span className="w-12 h-12 rounded-full bg-surface-container-high border border-primary flex items-center justify-center text-primary-container">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    location_on
                  </span>
                </span>
                <p className="font-title text-title-md text-on-surface">
                  Club Location Map
                </p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
                  {CONTACT_PLACEHOLDERS.mapNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
