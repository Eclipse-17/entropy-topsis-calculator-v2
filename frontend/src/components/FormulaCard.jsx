import MathText from './MathText';
import { panel } from '../utils/styles';

/** Kartu rumus (Entropy: 3 kartu). accent = kelas warna judul, mis. 'text-cyan-accent'. */
export default function FormulaCard({ title, accent, tex, description }) {
  return (
    <article className={`p-gutter-md rounded-lg ${panel} flex flex-col justify-between gap-2`}>
      <span className={`font-label text-label-md ${accent}`}>{title}</span>
      <div className="py-2 text-center font-mono text-body-md text-light-on-surface dark:text-dark-on-surface">
        <MathText>{`$$${tex}$$`}</MathText>
      </div>
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <MathText>{description}</MathText>
      </p>
    </article>
  );
}
