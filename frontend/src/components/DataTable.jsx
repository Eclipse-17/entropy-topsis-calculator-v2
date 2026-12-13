import { theadRow, tbodyCls } from '../utils/styles';

/**
 * Cangkang tabel standar desain Stitch (scroll horizontal, header, tbody bertabular-nums).
 * head: [{ content, className }]  — children: <tr> baris.
 */
export default function DataTable({ head, children, caption, tableClassName = '' }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full text-left border-collapse ${tableClassName}`}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className={theadRow}>
            {head.map((h, i) => (
              <th key={i} scope="col" className={`px-gutter-md py-3 font-label text-label-md ${h.className ?? ''}`}>
                {h.content}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={tbodyCls}>{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className = '', ...rest }) => (
  <td className={`px-gutter-md py-3 ${className}`} {...rest}>
    {children}
  </td>
);
