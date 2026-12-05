export default function EmptyState({ icon = 'inbox', title, description, action }) {
  return (
    <section className="bg-surface-container border border-outline-variant rounded-md p-2xl flex flex-col items-center text-center gap-md">
      <span
        className="w-12 h-12 rounded-full bg-surface-container-high border border-outline flex items-center justify-center text-primary-container"
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-headline-md">{icon}</span>
      </span>
      <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
      {description && (
        <p className="font-body text-body-md text-on-surface-variant max-w-md">{description}</p>
      )}
      {action && <div className="pt-xs">{action}</div>}
    </section>
  );
}
