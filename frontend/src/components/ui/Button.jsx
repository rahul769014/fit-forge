const VARIANT_CLASSES = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-container focus-visible:outline-primary-container',
  secondary:
    'bg-surface-container-high text-on-surface border border-outline hover:bg-surface-container-highest focus-visible:outline-outline',
  tertiary:
    'text-on-surface-variant hover:text-on-surface hover:bg-surface-container focus-visible:outline-primary',
  danger:
    'bg-error text-on-error hover:opacity-90 focus-visible:outline-error',
};

export default function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  disabled = false,
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-sm px-lg py-md rounded font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${base} ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
