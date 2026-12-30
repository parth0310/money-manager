import writeExcelFile from 'write-excel-file/universal-single-thread';
import { toUtc } from '../../lib/dates';
import type { Cell, Table } from './tables';

const EURO_FORMAT = '#,##0.00';

function toExcelCell(cell: Cell) {
  switch (cell?.kind) {
    case undefined:
      return null;
    case 'date':
      return { value: toUtc(cell.value), format: 'dd.mm.yyyy' };
    case 'money':
      // Excel has no cents. This is the only place where they become euros.
      return { value: cell.cents / 100, format: EURO_FORMAT };
    case 'count':
      return { value: cell.value };
    case 'text':
      return cell.value ? { value: cell.value, type: String } : null;
  }
}

/** One workbook with a sheet for each table. */
export function toExcel(tables: readonly Table[]): Promise<Blob> {
  return writeExcelFile(
    tables.map(({ name, columns, rows }) => ({
      sheet: name,
      columns: columns.map(({ width }) => ({ width })),
      stickyRowsCount: 1,
      data: [
        columns.map(({ title }) => ({
          value: title,
          fontWeight: 'bold' as const,
        })),
        ...rows.map((row) => row.map(toExcelCell)),
      ],
    })),
  ).toBlob();
}
