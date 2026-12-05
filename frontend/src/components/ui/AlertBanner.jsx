const TONES = {
  error: {
    border: 'border-error',
    icon: 'error',
    iconColor: 'text-error',
    role: 'alert',
  },
  success: {
    border: 'border-success',
    icon: 'check_circle',
    iconColor: 'text-success',
    role: 'status',
  },
  warning: {
    border: 'border-warning',
    icon: 'warning',
    iconColor: 'text-warning',
    role: 'status',
  },
  info: {
    border: 'border-primary',
    icon: 'info',
    iconColor: 'text-primary-container',
    role: 'status',
  },
};

export default function AlertBanner({
  tone = 'info',
  title,
  message,
  action,
  className = '',
}) {
  const config = TONES[tone] || TONES.info;

  return (
    <div
      role={config.role}
      className={`bg-surface-container-high border ${config.border} rounded-md p-md flex flex-col sm:flex-row sm:items-center justify-between gap-md ${className}`}
    >
      <div className="flex items-start gap-sm">
        <span
          className={`material-symbols-outlined ${config.iconColor} text-title-lg mt-0.5 shrink-0`}
          aria-hidden="true"
        >
          {config.icon}
        </span>
        <div className="flex flex-col gap-xs">
          {title && <p className="font-title text-title-md text-on-surface">{title}</p>}
          {message && <p className="font-body text-body-sm text-on-surface-variant">{message}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
