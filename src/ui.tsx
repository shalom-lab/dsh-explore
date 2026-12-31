import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Check,
  Copy,
  Download,
  ExternalLink,
  X,
} from "lucide-react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
} from "@tanstack/react-table";
import Papa from "papaparse";
import { Button } from "./components/ui/button";
import { type DB, type Row, query, fmt } from "./model";
export { Button };
export type T = (zh: string, en: string) => string;
export type Params = Record<string, string>;
type Context = {
  db: DB;
  t: T;
  en: boolean;
  page: string;
  p: Params;
  patch: (p: Params) => void;
  go: (page: string, p?: Params) => void;
  open: (type: string, id: string) => void;
  toast: (text: string) => void;
  dark: boolean;
};
export const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
export const list = (v?: string) => (v ? v.split("|") : []);
export function useData(q: string, n = 0) {
  const [state, set] = useState<{ key: string; data?: any; error?: string }>({
    key: "",
  });
  useEffect(() => {
    let ok = true;
    set({ key: q });
    if (q)
      query(q, n > 0)
        .then((data) => ok && set({ key: q, data }))
        .catch((e) => ok && set({ key: q, error: String(e) }));
    return () => {
      ok = false;
    };
  }, [q, n]);
  return state.key === q ? state : { key: q };
}
export function download(
  name: string,
  data: BlobPart,
  type = "application/json",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function Export({
  rows,
  name = "dhs",
  keys,
}: {
  rows: Row[];
  name?: string;
  keys?: string[];
}) {
  const { t, toast } = useApp();
  const run = async (xlsx: boolean) => {
    const fields =
      keys ||
      Object.keys(rows[0] || {}).filter(
        (k) => rows[0][k] == null || typeof rows[0][k] !== "object",
      );
    const matrix = [fields, ...rows.map((r) => fields.map((k) => r[k] ?? ""))];
    try {
      if (xlsx) {
        const write = (await import("write-excel-file/browser")).default;
        await write(
          matrix.map((r) =>
            r.map((v) => ({ value: typeof v === "number" ? v : String(v) })),
          ),
        ).toFile(name + ".xlsx");
      } else
        download(
          name + ".csv",
          "\ufeff" + Papa.unparse(matrix, { escapeFormulae: true }),
          "text/csv;charset=utf-8",
        );
    } catch (e) {
      toast(String(e));
    }
  };
  return (
    <div className="flex gap-1.5">
      <Button disabled={!rows.length} onClick={() => run(false)}>
        <Download />
        CSV
      </Button>
      <Button disabled={!rows.length} onClick={() => run(true)}>
        Excel
      </Button>
      <span className="sr-only">{t("导出", "Export")}</span>
    </div>
  );
}
export function CopyText({ value, label }: { value: string; label?: string }) {
  const { t, toast } = useApp();
  return (
    <Button
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast(t("已复制", "Copied"));
        } catch {
          toast(t("请手动复制", "Select and copy manually"));
        }
      }}
    >
      <Copy />
      {label || t("复制", "Copy")}
    </Button>
  );
}
export function Code({ text, lang = "R" }: { text: string; lang?: string }) {
  return (
    <div className="code">
      <div className="flex justify-between items-center">
        <b>{lang}</b>
        <CopyText value={text} />
      </div>
      <pre>{text}</pre>
    </div>
  );
}
export function Link({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} <ExternalLink className="inline" />
    </a>
  );
}
export function Tabs({
  options,
  value,
  change,
}: {
  options: string[][];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="tabs">
      {options.map(([k, label]) => (
        <button
          key={k}
          className={k === value ? "on" : ""}
          onClick={() => change(k)}
        >
          {label || k}
        </button>
      ))}
    </div>
  );
}
export function Multi({
  label,
  k,
  options,
}: {
  label: string;
  k: string;
  options: (string | string[])[];
}) {
  const { p, patch, t } = useApp(),
    values = list(p[k]),
    [search, set] = useState("");
  return (
    <details
      className="multi"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
    >
      <summary className={values.length ? "chosen" : ""}>
        {label}{" "}
        {values.length > 0 && (
          <b>{values.length === 1 ? values[0] : values.length}</b>
        )}{" "}
        <ChevronDown />
      </summary>
      <section>
        <div className="row">
          <input
            value={search}
            placeholder={t("搜索", "Search")}
            onChange={(e) => set(e.target.value)}
          />
          <button className="link" onClick={() => patch({ [k]: "" })}>
            {t("清空", "Clear")}
          </button>
        </div>
        {options
          .map((x) => (typeof x === "string" ? [x, x] : x))
          .filter((x) =>
            x.join(" ").toLowerCase().includes(search.toLowerCase()),
          )
          .map(([v, n]) => (
            <button
              key={v}
              className={values.includes(v) ? "selected" : ""}
              onClick={() =>
                patch({
                  [k]: (values.includes(v)
                    ? values.filter((a) => a !== v)
                    : [...values, v]
                  ).join("|"),
                })
              }
            >
              {values.includes(v) ? <Check /> : <span className="size-4" />}
              {n}
            </button>
          ))}
      </section>
    </details>
  );
}
export function Find({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="find">
      <Search />
      <input
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button onClick={() => change("")}>
          <X />
        </button>
      )}
    </div>
  );
}
export function Select({
  label,
  value,
  change,
  options,
}: {
  label?: string;
  value: string;
  change: (s: string) => void;
  options: (string | string[])[];
}) {
  return (
    <label className="inline-flex gap-2 items-center">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {options.map((x) =>
          typeof x === "string" ? (
            <option key={x}>{x}</option>
          ) : (
            <option key={x[0]} value={x[0]}>
              {x[1]}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
export function Num({
  label,
  value,
  change,
  min = 0,
  max = 2100,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="inline-flex gap-2 items-center">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        className="w-22"
        value={value || value === 0 ? value : ""}
        onChange={(e) => change(Math.min(max, Math.max(min, +e.target.value)))}
      />
    </label>
  );
}
export type Col = [string, ReactNode?, ((r: any) => ReactNode)?];
export function Grid({
  rows,
  cols,
  onRow,
  size = 15,
  mark,
  sticky = false,
  externalSort,
}: {
  rows: any[];
  cols?: Col[];
  onRow?: (r: any) => void;
  size?: number;
  mark?: (r: any) => boolean;
  sticky?: boolean;
  externalSort?: {
    id: string;
    desc: boolean;
    change: (id: string, desc: boolean) => void;
  };
}) {
  const { t } = useApp(),
    [sorting, setSort] = useState<SortingState>([]);
  const [pagination, setPage] = useState({ pageIndex: 0, pageSize: size });
  const columns = useMemo(
    () =>
      (
        (cols ||
          Object.keys(rows[0] || {})
            .filter((k) => !k.startsWith("_"))
            .map((k) => [k])) as Col[]
      ).map(([k, name, render]) => ({
        id: k,
        accessorFn: (r: any) => r[k],
        header: () => name ?? k,
        cell: ({ row }: { row: any }) =>
          render ? render(row.original) : String(row.original[k] ?? "") || "—",
      })),
    [cols, rows],
  );
  const table = useReactTable({
    columns,
    data: rows,
    state: {
      sorting: externalSort
        ? [{ id: externalSort.id, desc: externalSort.desc }]
        : sorting,
      pagination,
    },
    manualSorting: !!externalSort,
    enableMultiSort: !externalSort,
    enableSortingRemoval: !externalSort,
    onSortingChange: externalSort
      ? (update) => {
          const current = [{ id: externalSort.id, desc: externalSort.desc }];
          const next = (
            typeof update === "function" ? update(current) : update
          )[0];
          if (next) externalSort.change(next.id, next.desc);
        }
      : setSort,
    onPaginationChange: setPage,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });
  const pages = table.getPageCount();
  useEffect(() => {
    if (pagination.pageIndex >= pages && pagination.pageIndex)
      table.setPageIndex(0);
  }, [pages, pagination.pageIndex]);
  return (
    <>
      <div className="scroll">
        <table className={sticky ? "stickyFirst" : ""}>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => (
                  <th
                    key={h.id}
                    aria-sort={
                      h.column.getIsSorted() === "asc"
                        ? "ascending"
                        : h.column.getIsSorted() === "desc"
                          ? "descending"
                          : undefined
                    }
                    onClick={h.column.getToggleSortingHandler()}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}{" "}
                    {h.column.getIsSorted() === "asc" ? (
                      "↑"
                    ) : h.column.getIsSorted() === "desc" ? (
                      "↓"
                    ) : (
                      <ArrowDownUp />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr
                key={r.id}
                className={
                  (onRow ? "click " : "") +
                  (mark?.(r.original) ? "highlight" : "")
                }
                tabIndex={onRow ? 0 : undefined}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && e.key === "Enter")
                    onRow?.(r.original);
                }}
                onClick={(e) => {
                  if (!(e.target as Element).closest("a")) onRow?.(r.original);
                }}
              >
                {r.getVisibleCells().map((c) => (
                  <td
                    key={c.id}
                    title={
                      typeof c.getValue() === "string"
                        ? String(c.getValue()).slice(0, 800)
                        : undefined
                    }
                  >
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length ? (
        <div className="empty">
          {t("没有匹配的记录", "No matching records")}
        </div>
      ) : (
        rows.length > size && (
          <div className="row pager">
            <span className="mr-auto">
              {fmt(rows.length)} {t("条记录", "records")}
            </span>
            <select
              value={pagination.pageSize}
              onChange={(e) => table.setPageSize(+e.target.value)}
            >
              {[size, 30, 50, 100].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <Button
              size="icon"
              aria-label="Previous"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              <ChevronLeft />
            </Button>
            {pagination.pageIndex + 1} / {pages}
            <Button
              size="icon"
              aria-label="Next"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              <ChevronRight />
            </Button>
          </div>
        )
      )}
    </>
  );
}
export function Status({ error, busy }: { error?: string; busy?: boolean }) {
  const { t } = useApp();
  return error ? (
    <p className="notice">
      {t("请求失败，请重试", "Request failed, retry")} · {error}
    </p>
  ) : busy ? (
    <p className="empty">{t("正在加载…", "Loading…")}</p>
  ) : null;
}
