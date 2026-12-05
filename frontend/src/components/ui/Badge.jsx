const TONE_MAP = {
  success: {
    classes: 'bg-success text-on-success',
    defaultIcon: 'check_circle',
  },
  warning: {
    classes: 'bg-warning text-on-warning',
    defaultIcon: 'schedule',
  },
  error: {
    classes: 'bg-error text-on-error',
    defaultIcon: 'error',
  },
  primary: {
    classes: 'bg-primary-container text-on-primary-container',
    defaultIcon: 'star',
  },
  neutral: {
    classes: 'bg-surface-container-highest text-on-surface-variant',
    defaultIcon: 'info',
  },
};

export default function Badge({ tone = 'neutral', icon, children, className = '' }) {
  const config = TONE_MAP[tone] || TONE_MAP.neutral;
  const resolvedIcon = icon === undefined ? config.defaultIcon : icon;

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-label-sm whitespace-nowrap ${config.classes} ${className}`}
    >
      {resolvedIcon && (
        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
          {resolvedIcon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
