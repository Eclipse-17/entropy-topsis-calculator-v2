import DataTable, { Td } from './DataTable';
import { fmt } from '../utils/format';

/**
 * Tabel matriks (baris = alternatif, kolom = kriteria).
 * colHeads: string[] — rows: number[][] — highlight(i, j) → className tambahan (opsional).
 */
export default function MatrixTable({ rowLabels, colHeads, rows, highlight, caption, format = fmt, firstHead = 'Alternatif', onCellClick, selectedCell }) {
  const head = [{ content: firstHead }, ...colHeads.map((c) => ({ content: c, className: 'text-right' }))];
  return (
    <DataTable head={head} caption={caption}>
      {rows.map((row, i) => (
        <tr key={rowLabels[i] + i}>
          <Td className="font-body">{rowLabels[i]}</Td>
          {row.map((v, j) => {
            const active = selectedCell?.i === i && selectedCell?.j === j;
            return (
              <Td key={j} className={`text-right ${highlight?.(i, j) ?? ''}`}>
                <button
                  type="button"
                  onClick={() => onCellClick?.(i, j)}
                  className={`w-full rounded-sm px-2 py-1 text-right transition-colors ${active ? 'bg-cyan-accent/20 ring-2 ring-cyan-accent cell-active' : onCellClick ? 'hover:bg-cyan-accent/10' : ''}`}
                  aria-label={`${rowLabels[i]} ${colHeads[j]}: ${format(v)}`}
                >
                  {format(v)}
                </button>
              </Td>
            );
          })}
        </tr>
      ))}
    </DataTable>
  );
}
