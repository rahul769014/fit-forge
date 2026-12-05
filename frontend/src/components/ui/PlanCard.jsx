import Badge from './Badge.jsx';
import Button from './Button.jsx';
import { formatINR } from '../../utils/formatters.js';

export default function PlanCard({ plan, onSelect, actionLabel = 'Select Plan', disabled = false }) {
  const hasApprovedPrice = Number.isInteger(plan.priceInPaise) && plan.priceInPaise > 0;
  const priceLabel = hasApprovedPrice ? formatINR(plan.priceInPaise) : '₹ —';
  const inclusions = Array.isArray(plan.inclusions) ? plan.inclusions : [];
  const isDisabled = disabled || !hasApprovedPrice || plan.isPlaceholder;

  return (
    <article
      className={`group h-full bg-surface-container rounded-md p-xl flex flex-col justify-between gap-xl border border-outline-variant transition-all duration-200 ${
        isDisabled ? '' : 'hover:-translate-y-1 hover:border-primary'
      }`}
    >
      <div className="flex flex-col gap-lg">
        <header className="flex flex-col gap-xs">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant transition-colors duration-200 group-hover:text-primary-container">
              {plan.durationLabel}
            </span>
            {plan.isRecommended && (
              <Badge tone="neutral" icon={null}>
                Recommended
              </Badge>
            )}
          </div>

          <h3 className="font-headline text-headline-md text-on-surface">{plan.name}</h3>

          <div className="pt-sm flex items-baseline gap-xs flex-wrap">
            <span className="font-display text-display-lg-mobile md:text-display-lg text-on-surface tabular-nums">
              {priceLabel}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              / {plan.durationLabel.toLowerCase()}
              {!hasApprovedPrice ? ' · Price pending approval' : ''}
            </span>
          </div>

          {plan.description && (
            <p className="font-body text-body-sm text-on-surface-variant pt-xs">
              {plan.description}
            </p>
          )}
        </header>

        <ul className="flex flex-col gap-sm pt-lg border-t border-outline-variant">
          {inclusions.length > 0 ? (
            inclusions.map((item, idx) => (
              <li
                key={idx}
                className="flex items-center gap-sm font-body text-body-md text-on-surface-variant transition-colors duration-200 group-hover:text-on-surface"
              >
                <span
                  className="material-symbols-outlined text-primary-container text-title-md shrink-0"
                  aria-hidden="true"
                >
                  check
                </span>
                <span>{item}</span>
              </li>
            ))
          ) : (
            <li className="font-body text-body-sm text-on-surface-variant">
              Plan benefits will be confirmed at launch.
            </li>
          )}
        </ul>
      </div>

      <footer>
        <Button
          variant="secondary"
          className={`w-full transition-all duration-200 ${
            isDisabled
              ? ''
              : 'group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary group-hover:hover:bg-primary-container'
          }`}
          disabled={isDisabled}
          onClick={() => onSelect?.(plan)}
        >
          {hasApprovedPrice && !plan.isPlaceholder ? actionLabel : 'Price Pending Approval'}
        </Button>
      </footer>
    </article>
  );
}
