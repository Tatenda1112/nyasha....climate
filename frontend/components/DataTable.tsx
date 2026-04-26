interface Column {
  key: string;
  label: string;
  render?: (value: any, row: any) => React.ReactNode;
}

interface DataTableProps {
  columns: Column[];
  rows: any[];
  loading?: boolean;
}

export function DataTable({ columns, rows, loading }: DataTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-9 bg-[#f5f5f5] rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="border-b border-[#f0f0f0]">
            {columns.map((col) => (
              <th
                key={col.key}
                className="text-left py-2 px-3 text-[10px] font-semibold text-[#999] uppercase tracking-wider"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[#fafafa] hover:bg-[#fafafa] transition-colors">
              {columns.map((col) => (
                <td key={col.key} className="py-2.5 px-3 text-[#333]">
                  {col.render ? col.render(row[col.key], row) : row[col.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <p className="text-center text-[#ccc] text-[12px] py-8">No data available</p>
      )}
    </div>
  );
}
