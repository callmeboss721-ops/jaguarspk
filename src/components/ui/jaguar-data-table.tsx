import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

function IndeterminateCheckbox({
  checked,
  indeterminate,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = !checked && indeterminate;
    }
  }, [checked, indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={ariaLabel}
      className="size-4 cursor-pointer rounded border-[var(--fy-border)] bg-[var(--fy-card)] accent-[#2A67E8] dark:accent-[#2D5BFF]"
    />
  );
}

/**
 * NameThatUI Data Table (`@tanstack/react-table` + semantic `<table>`):
 *  - Clickable column headers with `aria-sort="ascending" | "descending"` on the single sorted column
 *  - True numeric/custom sorting across the entire dataset
 *  - CSS `tbody tr:nth-child(even)` zebra stripes
 *  - Indeterminate select-all checkbox + `aria-selected="true"` row highlight + Bulk Action bar
 *  - Right-aligned numeric columns (`meta: { align: "right" }`)
 */
export function JaguarDataTable<TData>({
  data,
  columns,
  getRowId,
  selectable = false,
  renderBulkBar,
  emptyText = "ไม่มีข้อมูลในตาราง",
  id,
}: {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  getRowId?: (row: TData, index: number) => string;
  selectable?: boolean;
  renderBulkBar?: (selectedRows: TData[], clearSelection: () => void) => ReactNode;
  emptyText?: string;
  id?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const allColumns: ColumnDef<TData, unknown>[] = selectable
    ? [
        {
          id: "__select__",
          enableSorting: false,
          size: 40,
          header: ({ table }) => (
            <IndeterminateCheckbox
              checked={table.getIsAllRowsSelected()}
              indeterminate={table.getIsSomeRowsSelected()}
              onChange={() => table.toggleAllRowsSelected()}
              ariaLabel="เลือกทั้งหมด"
            />
          ),
          cell: ({ row }) => (
            <IndeterminateCheckbox
              checked={row.getIsSelected()}
              indeterminate={false}
              onChange={() => row.toggleSelected()}
              ariaLabel="เลือกแถวนี้"
            />
          ),
        },
        ...columns,
      ]
    : columns;

  const table = useReactTable({
    data,
    columns: allColumns,
    state: { sorting, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    enableRowSelection: selectable,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);

  return (
    <div id={id} className="grid gap-2.5">
      {/* Bulk Action Bar when rows are selected */}
      {selectable && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fintech-cobalt)]/40 bg-[var(--fintech-cobalt)]/10 px-3.5 py-2 text-xs">
          <span className="font-bold text-[var(--fy-fg)]">
            เลือกแล้ว <b className="font-mono tabular-nums text-[var(--fintech-cobalt)]">{selectedRows.length}</b> รายการ
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {renderBulkBar?.(selectedRows, () => setRowSelection({}))}
            <button
              type="button"
              onClick={() => setRowSelection({})}
              className="rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
            >
              ยกเลิกที่เลือก
            </button>
          </div>
        </div>
      )}

      {/* Horizontal scroll wrapper so narrow phones never break column alignment */}
      <div className="overflow-x-auto rounded-[20px] border border-[var(--fy-border)] bg-[var(--fy-card)]">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs text-[var(--fy-fg)]">
          <thead className="border-b border-[var(--fy-border)] bg-[var(--fy-muted)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--fy-fg-m)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const alignRight =
                    (header.column.columnDef.meta as { align?: "left" | "right" } | undefined)?.align === "right";
                  const ariaSort =
                    sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined;

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={ariaSort}
                      style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                      className={`px-3 py-2.5 select-none ${alignRight ? "text-right" : "text-left"}`}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={`inline-flex items-center gap-1 font-extrabold transition hover:text-[var(--fintech-cobalt)] ${
                            sorted ? "text-[var(--fintech-cobalt)]" : ""
                          } ${alignRight ? "ml-auto flex-row-reverse" : ""}`}
                        >
                          <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                          {sorted === "asc" ? (
                            <ArrowUp size={13} className="shrink-0 text-[var(--fintech-cobalt)]" />
                          ) : sorted === "desc" ? (
                            <ArrowDown size={13} className="shrink-0 text-[var(--fintech-cobalt)]" />
                          ) : (
                            <ArrowUpDown size={12} className="shrink-0 opacity-45" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-[var(--fy-border)] [&>tr:nth-child(even)]:bg-[var(--fy-muted)]/35">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={allColumns.length} className="py-10 text-center text-xs text-[var(--fy-fg-m)]">
                  {emptyText}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const isSelected = row.getIsSelected();
                return (
                  <tr
                    key={row.id}
                    aria-selected={selectable ? isSelected : undefined}
                    className={`transition ${
                      isSelected
                        ? "!bg-[var(--fintech-cobalt)]/10 ring-1 ring-inset ring-[var(--fintech-cobalt)]/40"
                        : "hover:bg-[var(--fy-muted)]/60"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const alignRight =
                        (cell.column.columnDef.meta as { align?: "left" | "right" } | undefined)?.align === "right";
                      return (
                        <td
                          key={cell.id}
                          className={`px-3 py-2.5 align-middle ${
                            alignRight ? "text-right font-mono tabular-nums" : "text-left"
                          }`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
