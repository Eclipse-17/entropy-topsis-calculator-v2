import Icon from './Icon';
import { panel } from '../utils/styles';

/** Kartu statistik dashboard (tilt 3D saat hover). */
export default function ResultCard({ label, icon, iconClass, value, valueClass = 'text-light-on-surface dark:text-dark-on-surface', sub }) {
  return (
    <article className={`tilt-card h-full p-gutter-lg rounded-lg ${panel} shadow-lg flex flex-col justify-between gap-2`}>
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span>
        <Icon name={icon} className={`${iconClass} text-title-lg`} />
      </div>
      <p className={`font-mono text-headline-lg font-bold tabular-nums ${valueClass}`}>{value}</p>
      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate" title={typeof sub === 'string' ? sub : undefined}>
        {sub}
      </span>
    </article>
  );
}
