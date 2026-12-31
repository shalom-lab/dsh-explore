import { useState, useMemo, useRef, useLayoutEffect } from "react";
import { ArrowRight, RotateCcw, FileSearch, ChevronRight } from "lucide-react";
import {
  type Row,
  type Survey,
  bytes,
  flag,
  fmt,
  sum,
  uniq,
  parseFile,
  sources,
  surveyLink,
  closest,
} from "./model";
import {
  useApp,
  Grid,
  Export,
  Num,
  Select,
  Multi,
  Find,
  Button,
  Link,
  Tabs,
  list,
  type Col,
  type T,
  type Params,
  useData,
  Status,
} from "./ui";
export const colors: Row = {
  DHS: "#09998a",
  MIS: "#5084db",
  SPA: "#926ccc",
  AIS: "#d48232",
  OTH: "#9ba9b9",
  SPE: "#dc6689",
};
export function Badge({ v }: { v: string }) {
  return (
    <span
      className="badge"
      style={{ background: colors[v] + "17", color: colors[v] }}
    >
      {v}
    </span>
  );
}
export function filters(s: Survey, p: Params) {
  const has = (k: string, v: string) => !p[k] || list(p[k]).includes(v);
  return (
    has("countries", s.code) &&
    has("types", s.type) &&
    has("phase", s.phase) &&
    has("recode", s.recode) &&
    s.year >= +(p.from || 0) &&
    s.year <= +(p.to || 9999) &&
    (!p.status || s.SurveyStatus.toLowerCase() === p.status) &&
    (!p.ind || String(s.IndicatorData) === p.ind) &&
    list(p.kinds).every((k) => s.files.some((f) => f.kind === k))
  );
}
export function FilterBar({
  files = false,
  coverage = false,
}: {
  files?: boolean;
  coverage?: boolean;
}) {
  const { t, p, db, patch, go, page } = useApp();
  return (
    <div className="row filters">
      {!coverage && (
        <Multi
          k="countries"
          label={t("国家 / 地区", "Countries")}
          options={db.countries.map((c) => [c.code, c.name])}
        />
      )}
      {!coverage && (
        <div className="row">
          <Num
            label={t("调查年份", "Survey years")}
            value={+(p.from ?? db.years[0])}
            change={(v) => patch({ from: String(v) })}
          />
          –
          <Num
            label=""
            value={+(p.to ?? db.years.at(-1))}
            change={(v) => patch({ to: String(v) })}
          />
        </div>
      )}
      <Multi
        k="types"
        label={t("调查类型", "Survey type")}
        options={db.types}
      />
      {!coverage && (
        <>
          <Multi k="phase" label="Phase" options={db.phases} />
          <Multi k="recode" label="Recode" options={db.recodes} />
        </>
      )}
      <Multi
        k="kinds"
        label={
          files ? t("文件类型", "File type") : t("必需文件", "Required files")
        }
        options={db.kinds}
      />
      {files ? (
        <Multi
          k="formats"
          label={t("文件格式", "File format")}
          options={uniq(db.files.map((f) => f.format))}
        />
      ) : (
        !coverage && (
          <Select
            value={p.ind || ""}
            change={(ind) => patch({ ind })}
            options={[
              ["", t("公开指标", "Indicators")],
              ["1", t("有公开指标", "Available")],
              ["0", t("无公开指标", "Unavailable")],
            ]}
          />
        )
      )}
      <Select
        value={p.status || ""}
        change={(status) => patch({ status })}
        options={[
          ["", t("全部状态", "All statuses")],
          ["completed", t("已完成", "Completed")],
          ["ongoing", t("进行中", "Ongoing")],
        ]}
      />
      <Button variant="ghost" onClick={() => go(page)}>
        <RotateCcw />
        {t("重置", "Reset")}
      </Button>
    </div>
  );
}
function countryCell(s: Row, iso2: string) {
  return (
    <span className="row">
      <span className="flag">{flag(iso2)}</span>
      {s.country || s.CountryName}
    </span>
  );
}
export function Countries() {
  const { db, p, t, patch, open } = useApp();
  const rows = db.countries
    .map((c) => {
      const ss = c.surveys.filter((s) => filters(s, p));
      return {
        ...c,
        count: ss.length,
        latest: ss.length ? Math.max(...ss.map((s) => s.year)) : null,
      };
    })
    .filter((c) =>
      [c.name, c.zh, c.iso, c.code, c.iso2]
        .join(" ")
        .toLowerCase()
        .includes(p.q?.toLowerCase() || ""),
    )
    .sort((a, b) =>
      p.metric === "recent"
        ? Number(b.latest) - Number(a.latest)
        : b.count - a.count,
    );
  return (
    <section className="card pad">
      <div className="cap">
        <Find
          placeholder="Country / ISO3 / DHS"
          value={p.q || ""}
          change={(q) => patch({ q })}
        />
        <Export rows={rows} name="countries" />
      </div>
      <Grid
        rows={rows}
        cols={[
          [
            "name",
            t("国家及地区", "Country / area"),
            (c) => countryCell({ country: c.name }, c.iso2),
          ],
          ["code", "DHS"],
          ["iso2", "ISO2"],
          ["iso", "ISO3"],
          ["region", "Region"],
          ["count", t("调查数", "Surveys")],
          ["latest", t("最新年份", "Latest")],
        ]}
        onRow={(c) => open("country", c.code)}
      />
    </section>
  );
}
export function Surveys({ files = false }: { files?: boolean }) {
  const { db, p, t, patch, open } = useApp(),
    [checked, set] = useState<string[]>([]);
  const rows = useMemo(
    () =>
      db.surveys
        .filter((s) => filters(s, files ? { ...p, kinds: "" } : p))
        .sort((a, b) => b.year - a.year || a.country.localeCompare(b.country))
        .flatMap<Row>((s) => {
          const term = p.q?.trim().toLowerCase() || "";
          const match = [
            s.id,
            s.country,
            s.countryZh,
            s.code,
            s.iso,
            s.SurveyYearLabel,
            s.type,
          ]
            .join(" ")
            .toLowerCase()
            .includes(term);
          if (files)
            return s.files.filter(
              (f) =>
                (!p.kinds || list(p.kinds).includes(f.kind)) &&
                (!p.formats || list(p.formats).includes(f.format)) &&
                (match ||
                  [f.FileName, f.FileType, f.format]
                    .join(" ")
                    .toLowerCase()
                    .includes(term)),
            );
          return match
            ? [
                {
                  ...s,
                  Dataset: s.meta.access?.Survey,
                  GPS: s.meta.access?.GPS,
                  HIV_Other: s.meta.access?.["HIV/Other Biomarkers"],
                  Files: s.files.length,
                  FinalReport: s.reports.find(
                    (r) => r.PublicationTitle === "Final Report",
                  )?.PublicationURL,
                  Official: surveyLink(s),
                },
              ]
            : [];
        }),
    [db, p, files],
  );
  const selectedKeys = new Set(checked);
  const selected = checked.length
    ? rows.filter((r) => selectedKeys.has(r.fileId))
    : rows;
  const common: Col[] = [
    [
      "CountryName",
      t("国家 / 地区", "Country"),
      (r) => countryCell(r, db.byCode[r.DHS_CountryCode]?.iso2),
    ],
    ["SurveyYearLabel", t("调查年份", "Year")],
    ["SurveyType", t("类型", "Type"), (r) => <Badge v={r.SurveyType} />],
    [
      "SurveyId",
      "Survey ID",
      (r) => <span className="link">{r.SurveyId}</span>,
    ],
  ];
  const cols: Col[] = files
    ? [
        [
          "select",
          <input
            type="checkbox"
            aria-label="Select all"
            onClick={(e) => e.stopPropagation()}
            checked={
              !!rows.length &&
              !!checked.length &&
              selected.length === rows.length
            }
            onChange={(e) =>
              set(e.target.checked ? rows.map((r) => r.fileId) : [])
            }
          />,
          (r) => (
            <input
              type="checkbox"
              aria-label={r.FileName}
              checked={selectedKeys.has(r.fileId)}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...checked, r.fileId]
                    : checked.filter((v) => v !== r.fileId),
                )
              }
            />
          ),
        ],
        [
          "FileName",
          t("文件名", "File name"),
          (r) => <b className="link">{r.FileName}</b>,
        ],
        ...common,
        ["kind", "Code"],
        ["FileType", "File type"],
        ["format", "Format"],
        ["FileSize", t("大小", "Size"), (r) => bytes(r.FileSize)],
        ["DatasetType"],
        ["FileDateLastModified", "Last modified"],
      ]
    : [
        ...common,
        ["phase", "Phase"],
        ["recode", "Recode"],
        ["Files", t("文件", "Files")],
        [
          "IndicatorData",
          t("公开指标", "Indicators"),
          (r) => (r.IndicatorData ? "✓" : "—"),
        ],
        ["SurveyStatus", "Status"],
        ["DHS_CountryCode", "DHS"],
        ["iso", "ISO3"],
        ["SurveyYear"],
        ["FieldworkStart"],
        ["FieldworkEnd"],
        ["NumberofHouseholds", "Households"],
        ["NumberOfWomen", "Women"],
        ["NumberOfMen", "Men"],
        ["Dataset"],
        ["GPS"],
        ["HIV_Other", "HIV / Other biomarkers"],
        ["Official", "DHS", (r) => <Link href={r.Official}>DHS</Link>],
        [
          "FinalReport",
          "Report",
          (r) => (r.FinalReport ? <Link href={r.FinalReport}>PDF</Link> : "—"),
        ],
      ];
  return (
    <>
      <section className="card pad">
        <FilterBar files={files} />
      </section>
      <section className="card pad">
        <div className="cap">
          <div className="row">
            <Find
              placeholder={
                files ? "File name / Survey ID" : "Country / Survey ID / ISO3"
              }
              value={p.q || ""}
              change={(q) => patch({ q })}
            />
            <b>
              {fmt(rows.length)}{" "}
              {files ? t("个文件", "files") : t("次调查", "surveys")}
            </b>
            {files && (
              <small>
                {checked.length
                  ? t("已选", "Selected") + " " + selected.length + " · "
                  : ""}
                {bytes(sum(selected, "FileSize"))}
              </small>
            )}
          </div>
          <div className="row">
            {files && (
              <Button onClick={() => open("parser", "file")}>
                <FileSearch />
                {t("文件名解析", "Parse filename")}
              </Button>
            )}
            <Export
              rows={selected}
              name={files ? "download-manifest" : "surveys"}
            />
          </div>
        </div>
        <Grid
          rows={rows}
          cols={cols}
          sticky={!files}
          onRow={(r) =>
            open(files ? "file" : "survey", files ? r.fileId : r.SurveyId)
          }
        />
      </section>
      {files && (
        <p>
          {t(
            "导出内容为文件元信息和待下载清单。个体数据须向 DHS 申请授权。",
            "Exports contain file metadata only. Apply to DHS for microdata access.",
          )}{" "}
          <Link href={sources.apply}>DHS</Link>
        </p>
      )}
    </>
  );
}
export function MatchOptions() {
  const { p, patch, t } = useApp();
  return (
    <div className="row">
      <Num
        label={t("参考年份", "Reference year")}
        value={+(p.year ?? 2019)}
        change={(v) => patch({ year: String(v) })}
      />
      <Num
        label={t("容许年差 ±", "Window ±")}
        value={+(p.range ?? 5)}
        change={(v) => patch({ range: String(v) })}
        max={100}
      />
      <Select
        label={t("调查选择规则", "Select survey")}
        value={p.mode || "near"}
        change={(mode) => patch({ mode })}
        options={[
          ["near", t("最接近", "Closest")],
          ["before", t("参考年及之前", "At or before")],
          ["latest", t("窗口内最新", "Latest in range")],
        ]}
      />
    </div>
  );
}
export function yearOffset(delta: number | null, t: T) {
  if (delta == null) return "—";
  if (delta === 0) return t("同年", "Same year");
  const n = Math.abs(delta);
  return t(
    (delta < 0 ? "早 " : "晚 ") + n + " 年",
    n +
      " " +
      (n === 1 ? "year" : "years") +
      (delta < 0 ? " earlier" : " later"),
  );
}
export function Timeline() {
  const { t, p, patch, db, open } = useApp(),
    ref = +(p.year ?? 2019),
    range = +(p.range ?? 5),
    w = +(p.zoom || 36);
  const years = Array.from(
    {
      length: Math.max(
        0,
        Math.min(2100, +(p.to || db.years.at(-1))) -
          Math.max(1800, +(p.from || db.years[0])) +
          1,
      ),
    },
    (_, i) => Math.max(1800, +(p.from || db.years[0])) + i,
  );
  const matrix = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = matrix.current;
    const year = el?.querySelector<HTMLElement>("th.reference");
    if (el && year)
      el.scrollLeft +=
        year.getBoundingClientRect().left -
        el.getBoundingClientRect().left -
        (el.clientWidth + 170) / 2;
  }, [ref, w, p.from, p.to, p.view]);
  const sortFields = [
    ["", "Country", t("国家名称", "Country")],
    ["count", "SurveyCount", t("调查次数", "Survey count")],
    ["year", "Year", t("匹配调查年份", "Matched year")],
    ["near", "YearGap", t("年份差距", "Year gap")],
    ["iso", "ISO3", "ISO3"],
    ["survey", "SurveyId", "Survey ID"],
    ["files", "Files", t("文件类型", "File types")],
  ];
  const [order, sortKey, sortTitle] =
    sortFields.find(([value]) => value === (p.order || "")) || sortFields[0];
  const desc = p.dir ? p.dir === "desc" : order === "count" || order === "year";
  const direction =
    order === "near"
      ? desc
        ? t("从远到近", "Farthest first")
        : t("从近到远", "Closest first")
      : order === "year"
        ? desc
          ? t("从新到旧", "Newest first")
          : t("从旧到新", "Oldest first")
        : order === "count"
          ? desc
            ? t("从多到少", "Most first")
            : t("从少到多", "Fewest first")
          : desc
            ? "Z → A"
            : "A → Z";
  const setSort = (id: string, descending: boolean) =>
    patch({
      order: sortFields.find(([, key]) => key === id)?.[0] || "",
      dir: descending ? "desc" : "asc",
    });
  const sortedCol = (r: Row) =>
    order === "near" ? yearOffset(r.Delta, t) : (r[sortKey] ?? "—");
  const rows = db.countries
    .filter((c) => !p.countries || list(p.countries).includes(c.code))
    .map((c) => {
      const ss = c.surveys.filter((s) => filters(s, p)),
        hit = closest(ss, ref, range, p.mode);
      return {
        Country: c.name,
        ISO3: c.iso,
        SurveyId: hit?.id,
        SurveyCount: ss.length,
        Year: hit?.year,
        ReferenceYear: ref,
        YearGap: hit ? Math.abs(hit.year - ref) : null,
        Delta: hit ? hit.year - ref : null,
        Files: uniq(hit?.files.map((f) => f.kind) || []).join(", "),
        ss,
        hit,
      };
    })
    .sort((a, b) => {
      const x = (a as Row)[sortKey],
        y = (b as Row)[sortKey];
      if (x == null || x === "" || y == null || y === "")
        return Number(x == null || x === "") - Number(y == null || y === "");
      return (
        (desc ? -1 : 1) * (typeof x === "number" ? x - y : x.localeCompare(y))
      );
    });
  return (
    <>
      <section className="card pad stack">
        <FilterBar />
        <MatchOptions />
      </section>
      <section className="card pad stack">
        <div className="cap">
          <div className="row">
            <Tabs
              value={p.view || "plot"}
              options={[
                ["plot", t("时间矩阵", "Matrix")],
                ["table", t("匹配表格", "Matches")],
              ]}
              change={(view) => patch({ view })}
            />
            <div className="row timeline-sort">
              <Select
                label={t("排序指标", "Sort by")}
                value={order}
                change={(order) => patch({ order, dir: "" })}
                options={sortFields.map(([id, , title]) => [id, title])}
              />
              <Button
                aria-label={t("切换排序方向", "Reverse sort direction")}
                onClick={() => setSort(sortKey, !desc)}
              >
                {desc ? "↓" : "↑"} {direction}
              </Button>
            </div>
            <b>
              {t("已匹配", "Matched")} {rows.filter((r) => r.hit).length} /{" "}
              {rows.length}
            </b>
          </div>
          <Export
            name="timeline"
            rows={rows}
            keys={[
              "Country",
              "ISO3",
              "SurveyCount",
              "SurveyId",
              "Year",
              "ReferenceYear",
              "YearGap",
              "Delta",
              "Files",
            ]}
          />
        </div>
        {order === "near" && (
          <small>
            {t(
              `按匹配调查年份与参考年（${ref}）之差的绝对值排序。早 2 年和晚 2 年的差距相同，未匹配的国家排在最后。`,
              `Sorted by the absolute difference from ${ref}. Two years earlier and two years later are tied. Unmatched countries appear last.`,
            )}
          </small>
        )}
        {p.view === "table" ? (
          <Grid
            key={sortKey + direction}
            rows={rows}
            externalSort={{ id: sortKey, desc, change: setSort }}
            cols={[
              ["Country", t("国家 / 地区", "Country")],
              ["ISO3"],
              ["SurveyCount", t("调查次数", "Survey count")],
              ["SurveyId", "Survey ID"],
              ["Year", t("匹配调查年份", "Matched year")],
              [
                "YearGap",
                t(`年份差距（相对 ${ref}）`, `Year gap (vs ${ref})`),
                (r) => yearOffset(r.Delta, t),
              ],
              ["Files", t("文件类型", "File types")],
            ]}
            onRow={(r) => r.hit && open("survey", r.hit.id)}
          />
        ) : (
          <>
            <div className="row">
              {db.types.map((k) => (
                <button
                  key={k}
                  onClick={() => patch({ types: p.types === k ? "" : k })}
                >
                  <Badge v={k} />
                </button>
              ))}
              <small>
                ◎{" "}
                {t(
                  "选中调查 · 悬停查看详情",
                  "Matched survey · hover for details",
                )}
              </small>
              <input
                aria-label="Zoom"
                type="range"
                min="26"
                max="75"
                value={w}
                onChange={(e) => patch({ zoom: e.target.value })}
              />
            </div>
            <div className="scroll matrix" ref={matrix}>
              <table
                className="stickyFirst"
                style={{ width: 170 + years.length * w }}
              >
                <thead>
                  <tr>
                    <th>
                      {t("国家 / 地区", "Country")}
                      {order && (
                        <span className="matrix-value">
                          {sortTitle} {desc ? "↓" : "↑"}
                        </span>
                      )}
                    </th>
                    {years.map((y) => (
                      <th
                        key={y}
                        className={ref === y ? "reference" : ""}
                        style={{ width: w }}
                      >
                        {w < 35 ? String(y).slice(2) : y}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.Country}>
                      <td>
                        {r.Country}
                        {order && (
                          <span className="matrix-value">{sortedCol(r)}</span>
                        )}
                      </td>
                      {years.map((y) => (
                        <td
                          className={
                            y === ref
                              ? "reference"
                              : Math.abs(y - ref) <= range
                                ? "window"
                                : ""
                          }
                          key={y}
                        >
                          {r.ss
                            .filter((s) => s.year === y)
                            .map((s) => (
                              <button
                                key={s.id}
                                title={[
                                  s.country,
                                  s.SurveyYearLabel,
                                  s.type,
                                  s.id,
                                  s.phase,
                                  s.files.length + " files",
                                ].join(" · ")}
                                style={{ background: colors[s.type] }}
                                className={r.hit === s ? "dot picked" : "dot"}
                                onClick={() => open("survey", s.id)}
                              />
                            ))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}
function Parser({ initial }: { initial?: string }) {
  const { db, t, open } = useApp(),
    [v, set] = useState(
      initial ||
        db.files.find(
          (f) =>
            f.SurveyId === "BD2017DHS" &&
            f.kind === "PR" &&
            f.format.startsWith("Stata"),
        )?.FileName ||
        "",
    );
  const [c, k, h, r, f, suffix] = parseFile(v),
    matched = db.files.filter(
      (x) => x.FileName.toUpperCase() === v.trim().toUpperCase(),
    ),
    found = matched.length === 1 ? matched[0] : undefined;
  return (
    <div className="stack">
      <Find value={v} change={set} placeholder="CCDDVVFF.ZIP" />
      {c ? (
        <>
          <div className="parts">
            {[
              [c, db.byCode[c]?.name],
              [
                k,
                found?.FileType || db.files.find((x) => x.kind === k)?.FileType,
              ],
              [h, "DHS phase · filename"],
              [r, "Release version"],
              [
                f,
                found?.format ||
                  db.files.find((x) => parseFile(x.FileName)[4] === f)?.format,
              ],
            ].map(([key, label], i) => (
              <div key={i}>
                <b>{key || "—"}</b>
                <p>{label || "?"}</p>
              </div>
            ))}
          </div>
          {found && !initial && (
            <Button onClick={() => open("file", found.fileId)}>
              {found.FileName}
              <ArrowRight />
            </Button>
          )}{" "}
          {suffix && <p>SPA · {suffix}</p>}
          {matched.length > 1 &&
            matched.map((m) => (
              <Button key={m.fileId} onClick={() => open("file", m.fileId)}>
                {m.SurveyId} · {m.CountryName}
              </Button>
            ))}
          {!matched.length && (
            <p>
              {t("仅按格式拆解，文件未核实", "Pattern only, file unverified")}
            </p>
          )}
        </>
      ) : (
        <p>{t("无法按标准格式解析", "Nonstandard filename")}</p>
      )}
      <Link href={sources.files}>
        {t("官方命名规范", "Official naming rules")}
      </Link>
    </div>
  );
}
export function Details({ type, id }: { type: string; id: string }) {
  const { db, t, go, open } = useApp(),
    [view, switchTo] = useState("files");
  const data = useData(
    type === "survey" && view === "ind" ? "indicators?surveyIds=" + id : "",
  );
  if (type === "parser") return <Parser />;
  if (type === "country") {
    const c = db.byCode[id];
    if (!c) return null;
    return (
      <div className="stack">
        <h1>
          {flag(c.iso2)} {c.name}
        </h1>
        <p>
          DHS {c.code}　 ISO2 {c.iso2 || "—"}　 ISO3 {c.iso || "—"} · {c.region}
        </p>
        <div className="row">
          <Button onClick={() => go("timeline", { countries: id })}>
            {t("调查时间轴", "Timeline")}
          </Button>
          <Button onClick={() => go("datasets", { countries: id })}>
            {t("数据文件", "Datasets")}
          </Button>
        </div>
        {[...c.surveys]
          .sort((a, b) => b.year - a.year)
          .map((s) => (
            <button
              key={s.id}
              className="item"
              onClick={() => open("survey", s.id)}
            >
              <b>{s.SurveyYearLabel}</b>
              <Badge v={s.type} />
              {s.id}
              <small className="ml-auto">
                {s.files.length} {t("个文件", "files")}
              </small>
              <ChevronRight />
            </button>
          ))}
      </div>
    );
  }
  const file =
    type === "file"
      ? db.files.find((f) => f.fileId === id || f.FileName === id)
      : null;
  const s = db.byId[file?.SurveyId || id];
  if (!s) return <p>—</p>;
  const q =
    file && parseFile(file.FileName)[4]
      ? "datasets/" +
        s.code +
        "?fileType=" +
        file.kind +
        "&fileFormat=" +
        (parseFile(file.FileName)[4] || "") +
        "&surveyYear=" +
        s.year
      : file
        ? "datasets?surveyIds=" + s.id
        : "surveys?surveyIds=" + id;
  return (
    <div className="stack">
      <button
        className="link text-left"
        onClick={() => open(file ? "survey" : "country", file ? s.id : s.code)}
      >
        {s.country} / {file ? s.id : s.iso}
      </button>
      <h1>{file ? file.FileName : s.SurveyYearLabel + " " + s.type}</h1>
      <div className="row">
        <Link href={surveyLink(s)}>{t("官方调查页", "Survey")}</Link>
        <Link href={s.meta.url || sources.catalog}>
          {t("数据目录", "Dataset page")}
        </Link>
        <Link href={sources.apply}>{t("申请数据", "Apply")}</Link>
      </div>
      <div className="row">
        <Button
          onClick={() =>
            go(
              "dictionary",
              file ? { kind: file.kind, survey: s.id } : { survey: s.id },
            )
          }
        >
          {t("变量字典", "Dictionary")}
        </Button>
        <Button
          onClick={() => go("structure", file ? { kind: file.kind } : {})}
        >
          {t("数据结构", "Structure")}
        </Button>
        <Button onClick={() => go("api", { query: q })}>
          API <ArrowRight />
        </Button>
      </div>
      {file ? (
        <>
          <Parser initial={file.FileName} />
          <Fields row={file} />
        </>
      ) : (
        <>
          <Fields
            row={{
              SurveyId: id,
              "Phase / Recode": s.phase + " / " + s.recode,
              Fieldwork: s.FieldworkStart + " → " + s.FieldworkEnd,
              Households: s.NumberofHouseholds,
              Women: s.NumberOfWomen,
              Men: s.NumberOfMen,
              ...s.meta.access,
            }}
          />
          <Tabs
            value={view}
            change={switchTo}
            options={[
              ["files", t("文件", "Files") + " " + s.files.length],
              ["ind", t("指标", "Indicators")],
              ["feat", t("特征", "Features")],
              ["reports", t("报告与问卷", "Reports & forms")],
            ]}
          />
          {view === "files" ? (
            <Grid
              rows={s.files}
              cols={[
                [
                  "FileName",
                  "File",
                  (f) => <span className="link">{f.FileName}</span>,
                ],
                ["kind", "Code"],
                ["format", "Format"],
                ["FileSize", "Bytes"],
              ]}
              onRow={(f) => open("file", f.fileId)}
            />
          ) : view === "ind" ? (
            <>
              <Status error={data.error} busy={!data.data} />
              {data.data && (
                <Grid
                  rows={data.data.Data}
                  cols={[["IndicatorId"], ["Label"]]}
                  onRow={(r) =>
                    go("indicators", { id: r.IndicatorId, countries: s.code })
                  }
                />
              )}
            </>
          ) : view === "feat" ? (
            <div className="row">
              {db.raw.surveycharacteristics
                .filter((x) =>
                  (s.SurveyCharacteristicIds || "")
                    .split(/,\s*/)
                    .includes(String(x.SurveyCharacteristicID)),
                )
                .map((x) => (
                  <span className="tag" key={x.SurveyCharacteristicID}>
                    {x.SurveyCharacteristicName}
                  </span>
                ))}
            </div>
          ) : (
            <>
              {s.reports.map((r) => (
                <Link key={r.PublicationId} href={r.PublicationURL}>
                  {r.PublicationTitle} · {r.PublicationDescription}
                </Link>
              ))}
              <p>
                {t(
                  "调查专用问卷请核对最终报告附录。",
                  "Check final report appendices for survey-specific forms.",
                )}
              </p>
              <Link href={sources.forms}>Model Questionnaires</Link>
            </>
          )}
        </>
      )}
    </div>
  );
}
export function Fields({ row }: { row: Row }) {
  return (
    <div className="fields">
      {Object.entries(row).map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <span>{String(v ?? "") || "—"}</span>
        </div>
      ))}
    </div>
  );
}
