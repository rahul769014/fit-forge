import { useState } from 'react';

/**
 * Renders a local Stitch photograph matching Google Stitch sizing, aspect ratio, and
 * object-cover framing, with a safe surface fallback only if an asset fails to load.
 */
export default function MediaSlot({
  media,
  variant = 'frame',
  priority = false,
  className = '',
}) {
  const [failed, setFailed] = useState(false);
  const hasImage = Boolean(media?.src) && !failed;
  const objectPosition = media?.objectPositionClass || 'object-center';

  if (variant === 'hero') {
    return (
      <>
        {hasImage ? (
          <img
            src={media.src}
            alt={media.alt || 'Fit Forge gym floor'}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover ${objectPosition}`}
          />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 bg-surface-container-low" />
        )}
        <div
          className="absolute inset-0 bg-scrim opacity-75 pointer-events-none"
          aria-hidden="true"
        />
      </>
    );
  }

  const aspectClass = media?.aspectClass || 'aspect-[4/3]';

  return (
    <div className={`w-full overflow-hidden bg-surface-container-high ${aspectClass} ${className}`}>
      {hasImage ? (
        <img
          src={media.src}
          alt={media.alt || 'Fit Forge photograph'}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${objectPosition} block`}
        />
      ) : (
        <div
          role="img"
          aria-label={media?.alt || 'Fit Forge photograph unavailable'}
          className="w-full h-full flex items-center justify-center p-lg text-center"
        >
          <span className="material-symbols-outlined text-headline-md text-primary-container" aria-hidden="true">
            image
          </span>
        </div>
      )}
    </div>
  );
}
