import type { Cell, Table } from './tables';

/** Tells Excel that the file is UTF-8, so that umlauts are read correctly. */
const BYTE_ORDER_MARK = '\uFEFF';

/** -123456 → "-1234,56", built from whole cents without any rounding. */
function germanAmount(cents: number): string {
  const digits = String(Math.abs(cents)).padStart(3, '0');
  return `${cents < 0 ? '-' : ''}${digits.slice(0, -2)},${digits.slice(-2)}`;
}

function toField(cell: Cell): string {
  switch (cell?.kind) {
    case undefined:
      return '';
    case 'date':
      return cell.value.split('-').reverse().join('.');
    case 'money':
      return germanAmount(cell.cents);
    case 'count':
      return String(cell.value);
    case 'text':
      return quote(cell.value);
  }
}

const quote = (value: string) =>
  /[";\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

/** German Excel expects semicolons between the columns. */
export function toCsv({ columns, rows }: Table): string {
  const lines = [
    columns.map(({ title }) => quote(title)),
    ...rows.map((row) => row.map(toField)),
  ];
  return (
    BYTE_ORDER_MARK + lines.map((line) => `${line.join(';')}\r\n`).join('')
  );
}
