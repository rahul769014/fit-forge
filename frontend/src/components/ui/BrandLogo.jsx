import { Link } from 'react-router-dom';
import { BRAND_INFO } from '../../config/placeholders.js';

export default function BrandLogo({ to = '/' }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
    >
      <span
        className="w-9 h-9 rounded bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-title-lg">fitness_center</span>
      </span>
      <span className="font-headline text-headline-md text-on-surface tracking-tight">
        {BRAND_INFO.name}
      </span>
    </Link>
  );
}
