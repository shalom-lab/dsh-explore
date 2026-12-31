import { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { ArrowLeft, Download, Play, Upload, ExternalLink } from "lucide-react";
import {
  base,
  catalog,
  query,
  fmt,
  uniq,
  sum,
  closest,
  type Row,
  type DB,
} from "./model";
import { examples, url } from "./queries.js";
import {
  useApp,
  Tabs,
  Select,
  Find,
  Multi,
  Code,
  Grid,
  Button,
  Link,
  Export,
  Status,
  CopyText,
  download,
  useData,
  list,
  type Params,
} from "./ui";
import { Fields, FilterBar, MatchOptions, filters } from "./explore";
import { Chart, seriesChart } from "./charts";
import { WorldMap } from "./overview";
const topics: Row = {
  Fertility: "生育 总和生育率 生育率",
  "Fertility Preferences": "生育意愿",
  "Family Planning": "计划生育 避孕",
  Marriage: "婚姻",
  "Sexual Activity": "性行为",
  "Infant and Child Mortality": "婴儿 儿童死亡率 五岁以下死亡率 新生儿死亡率",
  "Adult and Maternal Mortality": "成人 孕产妇死亡率",
  "Reproductive Health": "生殖健康 母婴健康 产前检查 分娩",
  "Child Health": "儿童健康 疫苗 免疫 发热 腹泻",
  "Child Nutrition": "儿童营养 喂养 母乳",
  "Adult Nutrition": "成人营养",
  Malaria: "疟疾",
  "HIV/AIDS": "艾滋病",
  "Adult Health": "成人健康",
  "Women's Empowerment": "女性赋权",
  Communication: "传播",
  "Domestic Violence": "家庭暴力",
  "Female Genital Cutting": "女性割礼",
  Fistula: "瘘管",
  "Child Protection": "儿童保护",
  Education: "教育",
  Employment: "就业",
  "Water and Sanitation": "饮用水 卫生 环境",
  "Household Characteristics": "家庭特征 家庭环境",
  "Survey Characteristics": "调查特征",
};
const keywords: Row = {
  总和生育率: "total fertility rate",
  五岁以下死亡率: "under-five mortality",
  婴儿死亡率: "infant mortality",
  新生儿死亡率: "neonatal mortality",
  贫血: "anemia",
  发热: "fever",
  腹泻: "diarrhea",
  消瘦: "wast",
  生长迟缓: "stunt",
  母乳: "breastfeed",
  饮用水: "drinking water",
  电力: "electricity",
  疫苗: "vaccin",
  吸烟: "smok",
  避孕: "contracept",
  疟疾: "malaria",
  肥胖: "obes",
  肺炎: "pneumonia",
  产前: "antenatal",
  营养不良: "malnutri",
};
function code(q: string, lang = "R") {
  const u = JSON.stringify(url(q));
  if (lang === "Python")
    return `import requests
url = ${u}
rows, page = [], 1
while True:
    r = requests.get(url.replace("&page=1", "&page=" + str(page)), timeout=60)
    r.raise_for_status()
    d = r.json()
    rows.extend(d["Data"])
    if page >= int(d["TotalPages"]): break
    page += 1
print(len(rows))`;
  if (lang === "JavaScript")
    return `const u = new URL(${u});
const rows = [];
for (let page = 1; ; page++) {
  u.searchParams.set('page', page);
  const r = await fetch(u);
  if (!r.ok) throw Error(r.status);
  const data = await r.json();
  rows.push(...data.Data);
  if (page >= Number(data.TotalPages)) break;
}
console.log(rows);`;
  return `library(jsonlite)
url <- ${u}
read_page <- function(i) fromJSON(sub("&page=1$", paste0("&page=", i), url))
first <- read_page(1)
n <- as.integer(first$TotalPages)
pages <- list(first$Data)
if (n > 1) for (i in 2:n) pages[[i]] <- read_page(i)$Data
df <- dplyr::bind_rows(pages)
stopifnot(nrow(df) == as.integer(first$RecordCount))`;
}
const endpoints = {
  ...catalog,
  data: "data?indicatorIds=FE_FRTR_W_TFR",
  geometry: "geometry?countryIds=BD&perpage=1",
};
const titles = [
  ["所有国家", "All countries"],
  ["孟加拉国全部调查", "Bangladesh surveys"],
  ["孟加拉国 2017–18", "Bangladesh 2017–18"],
  ["该调查的 PR 和 BR", "PR and BR files"],
  ["该调查的指标", "Survey indicators"],
  ["孟加拉国与肯尼亚生育率", "Fertility in BD and KE"],
  ["孟加拉国 PR · Stata", "Bangladesh PR · Stata"],
];
const params: Row = {
  countryIds: "DHS 国家码",
  surveyIds: "调查标识",
  indicatorIds: "指标标识",
  surveyYear: "调查年",
  surveyYearStart: "起始年份",
  surveyYearEnd: "截止年份",
  surveyType: "调查类型",
  surveyStatus: "状态 all / available / completed / ongoing",
  fileType: "文件类型 PR / BR / IR …",
  fileFormat: "文件格式 DT / FL / SV / SD",
  breakdown: "national / background / subnational / all",
  perpage: "每页条数，自动合并所有页",
};
const fields: Row = {
  SurveyId: "调查标识",
  CountryName: "国家或地区名称",
  DHS_CountryCode: "DHS 国家代码",
  FileSize: "字节数",
  SurveyYearLabel: "调查年份原标签",
  IndicatorId: "指标标识",
  Value: "数值",
  CharacteristicLabel: "分层标签",
  IsTotal: "是否合计",
  FileType: "数据文件类型",
  FileFormat: "文件格式",
  Definition: "定义",
  Denominator: "分母",
  SurveyType: "调查类型",
  SurveyYear: "调查年",
  FileName: "文件名",
  IndicatorData: "是否提供指标",
  SurveyNum: "调查序号",
  ISO3_CountryCode: "ISO 三位国家代码",
  ISO2_CountryCode: "ISO 两位国家代码",
};
export function Api() {
  const { p, patch, t, en } = useApp();
  const q = p.query || examples.countries,
    [draft, set] = useState(q),
    [n, run] = useState(0),
    [view, tab] = useState("JSON"),
    [ms, time] = useState(0);
  const endpoint = draft.split(/[/?]/)[0];
  const allowed =
    Object.hasOwn(endpoints, endpoint) &&
    /^[a-z]+(\/[A-Za-z0-9,_-]+)?(\?[A-Za-z0-9%+&=,_.-]*)?$/.test(draft) &&
    !/(?:\?|&)page=/i.test(draft);
  const parts = draft.split("?"),
    pairs = new URLSearchParams(parts[1]),
    safe =
      Object.hasOwn(endpoints, q.split(/[/?]/)[0]) &&
      /^[a-z]+(\/[A-Za-z0-9,_-]+)?(\?[A-Za-z0-9%+&=,_.-]*)?$/.test(q);
  const start = useRef(performance.now());
  const { data, error } = useData(safe ? q : "", n);
  useEffect(() => {
    if (data || error) time(Math.round(performance.now() - start.current));
  }, [data, error]);
  function send(v: string, live = false) {
    set(v);
    start.current = performance.now();
    run(live ? Date.now() : 0);
    patch({ query: v });
  }
  const ep = q.split(/[/?]/)[0];
  const keys = uniq([
    ...pairs.keys(),
    ...([
      "countries",
      "surveys",
      "datasets",
      "indicators",
      "data",
      "geometry",
      "publications",
    ].includes(endpoint)
      ? ["countryIds", "surveyIds", "surveyYear"]
      : []),
    ...(["surveys", "indicators", "data"].includes(endpoint)
      ? ["indicatorIds"]
      : []),
    ...(endpoint === "datasets" ? ["fileType", "fileFormat"] : []),
    ...(endpoint === "surveys" ? ["surveyStatus"] : []),
    ...(endpoint === "data" ? ["breakdown"] : []),
    "perpage",
  ]);
  const json = data ? JSON.stringify(data, null, 2) : "";
  return (
    <div className="split">
      <section className="card pad stack self-start">
        <h2>{t("查询示例", "Examples")}</h2>
        {Object.values(examples).map((v, i) => (
          <button
            key={v}
            className={"item " + (q === v ? "selected" : "")}
            onClick={() => send(v)}
          >
            {i + 1}. {t(titles[i][0], titles[i][1])}
          </button>
        ))}
        <Select
          label={t("接口", "Endpoint")}
          value={endpoint}
          change={(v) => set((endpoints as Row)[v])}
          options={Object.keys(endpoints)}
        />
        {keys.map((k) => (
          <label key={k} className="grid gap-1">
            <small>
              {k} ·{" "}
              {en
                ? k === "perpage"
                  ? "rows per page, fetch all"
                  : "comma-separated values"
                : params[k]}
            </small>
            <input
              value={pairs.get(k) || ""}
              onChange={(e) => {
                if (e.target.value) pairs.set(k, e.target.value);
                else pairs.delete(k);
                set(
                  parts[0] +
                    (pairs.size
                      ? "?" + pairs.toString().replaceAll("%2C", ",")
                      : ""),
                );
              }}
            />
          </label>
        ))}
      </section>
      <section className="card pad stack self-start">
        <div className="row">
          <b>GET</b>
          <input
            className="flex-1"
            aria-label="Query"
            value={draft}
            onChange={(e) => set(e.target.value)}
          />
          <Button
            variant="default"
            disabled={!allowed}
            onClick={() => send(draft, true)}
          >
            <Play />
            {t("发送", "Run")}
          </Button>
        </div>
        <p className="text-sm">{base + draft}</p>
        {!allowed && (
          <p>
            {t(
              "请检查接口和参数，page 由客户端控制。",
              "Check endpoint and parameters. Page is automatic.",
            )}
          </p>
        )}
        {safe && (
          <div className="row">
            <CopyText label="URL" value={url(q)} />
            <Link href={url(q)}>{t("当前结果请求", "Result URL")}</Link>
            <Link href={base + ep + "/fields"}>{t("字段文档", "Fields")}</Link>
            {data && (
              <Button onClick={() => download(ep + ".json", json)}>
                <Download />
                JSON
              </Button>
            )}
          </div>
        )}
        <Status error={error || (!safe ? "Invalid query" : "")} busy={!data} />
        {data && (
          <>
            <div className="row">
              <span className="tag">{data.origin}</span>
              <b>
                {fmt(data.Data.length)} {t("条", "rows")}
              </b>{" "}
              · {data.TotalPages} {t("页", "pages")} · {ms} ms
              <small>{data.updated?.slice(0, 10)}</small>
            </div>
            <Tabs
              options={[
                ["JSON"],
                ["table", t("表格", "Table")],
                ["fields", t("字段", "Fields")],
                ["R"],
                ["Python"],
                ["JavaScript"],
              ]}
              value={view}
              change={tab}
            />
            {view === "JSON" ? (
              <>
                <small>
                  {t(
                    "已合并全部页，Page 和 RecordsReturned 保留首页信息。大响应请下载查看全文。",
                    "Pages merged. Page and RecordsReturned refer to page one. Download for full data.",
                  )}
                </small>
                <pre>
                  {json.slice(0, 40000)}
                  {json.length > 40000 ? "…" : ""}
                </pre>
              </>
            ) : view === "table" ? (
              <Grid rows={data.Data} />
            ) : view === "fields" ? (
              <Grid
                rows={Object.keys(data.Data[0] || {}).map((k) => ({
                  Field: k,
                  Definition: en
                    ? k.replace(/([a-z])([A-Z])/g, "$1 $2")
                    : fields[k] || "见官方字段文档",
                  Example: String(data.Data[0][k]).slice(0, 65),
                }))}
              />
            ) : (
              <Code text={code(q, view)} lang={view} />
            )}
          </>
        )}
      </section>
    </div>
  );
}
export function Indicators() {
  const { db, t, p, patch, go, open } = useApp(),
    item = db.indicators.find((x) => x.IndicatorId === p.id);
  const breakdown = p.breakdown || "national";
  const q = item
    ? "data?indicatorIds=" +
      item.IndicatorId +
      (breakdown === "national" ? "" : "&breakdown=" + breakdown)
    : "";
  const [attempt, retry] = useState(0),
    { data, error } = useData(q, attempt);
  if (!item) {
    const term = p.q?.toLowerCase().trim() || "";
    const rows = db.indicators.filter(
      (x) =>
        (!p.topic || x.Level1 === p.topic) &&
        [
          x.Label,
          x.IndicatorId,
          x.Level1,
          x.Level2,
          x.ShortName,
          topics[x.Level1],
        ]
          .join(" ")
          .toLowerCase()
          .includes(keywords[term] || term),
    );
    return (
      <section className="card pad stack">
        <div className="row">
          <Find
            value={p.q || ""}
            change={(q) => patch({ q })}
            placeholder={t("关键词或指标 ID", "Label / Indicator ID")}
          />
          <Select
            value={p.topic || ""}
            change={(topic) => patch({ topic })}
            options={[
              ["", t("全部主题", "All topics")],
              ...uniq(db.indicators.map((x) => x.Level1)),
            ]}
          />
          <b>{fmt(rows.length)}</b>
          <Export name="indicators" rows={rows} />
        </div>
        <div className="row">
          {["FE_FRTR_W_TFR", "CM_ECMT_C_U5M", "HC_ELEC_H_ELC"].map((id, i) => (
            <Button key={id} onClick={() => go("indicators", { id })}>
              {t(["总和生育率", "五岁以下死亡率", "家庭用电"][i], id)}
            </Button>
          ))}
        </div>
        <Grid
          rows={rows}
          cols={[
            [
              "IndicatorId",
              "Indicator ID",
              (r) => <b className="link">{r.IndicatorId}</b>,
            ],
            ["Label", t("指标", "Label")],
            ["Level1", t("主题", "Topic")],
            ["Level3", t("人群", "Population")],
            ["MeasurementType", "Measure"],
          ]}
          onRow={(r) => go("indicators", { ...p, id: r.IndicatorId })}
        />
      </section>
    );
  }
  const all: Row[] = data?.Data || [],
    countries = list(p.countries);
  const sub = breakdown !== "national",
    group = (r: Row) =>
      r.CharacteristicCategory + " · " + r.CharacteristicLabel;
  const strata = uniq(all.map(group)),
    stratum = p.stratum || strata[0];
  const rows = all.filter(
    (r) =>
      (!countries.length || countries.includes(r.DHS_CountryCode)) &&
      (!sub || group(r) === stratum),
  );
  const valid = rows.filter(
    (r) => r.Value !== "" && r.Value != null && Number.isFinite(+r.Value),
  );
  const codes = uniq(valid.map((r) => r.DHS_CountryCode)),
    years = uniq(valid.map((r) => r.SurveyYear));
  const latest = codes
    .map(
      (c) =>
        valid
          .filter((r) => r.DHS_CountryCode === c)
          .sort(
            (a, b) =>
              b.SurveyYear - a.SurveyYear || b.IsPreferred - a.IsPreferred,
          )[0],
    )
    .sort((a, b) => b.Value - a.Value);
  const chosen = codes.slice(0, 8),
    view = p.view || "map";
  const table = [
    ["CountryName"],
    ["SurveyYearLabel"],
    ["Value"],
    ["SurveyId"],
    ["CharacteristicCategory"],
    ["CharacteristicLabel"],
    ["CILow"],
    ["CIHigh"],
  ] as [string][];
  return (
    <>
      <section className="card pad stack">
        <div className="cap">
          <Button onClick={() => go("indicators", { q: p.q, topic: p.topic })}>
            <ArrowLeft />
            {t("指标目录", "Indicators")}
          </Button>
          <span className="tag">{item.IndicatorId}</span>
        </div>
        <h1>{item.Label}</h1>
        <p>{item.Definition}</p>
        <Fields
          row={{
            [t("分母", "Denominator")]: item.Denominator,
            [t("分子", "Numerator")]:
              item.Numerator ||
              t("请核对定义及统计指南", "Check definition and Guide"),
            [t("计量 / 人群", "Measure / population")]:
              item.MeasurementType + " · " + item.Level3,
            [t("来源", "Source")]: "DHS API · " + item.Level1,
          }}
        />
      </section>
      <section className="card pad stack">
        <div className="row">
          <Multi
            label={t("比较国家", "Countries")}
            k="countries"
            options={db.countries.map((c) => [c.code, c.name])}
          />
          <Select
            value={breakdown}
            options={[
              ["national", t("全国估计", "National")],
              ["background", t("背景分层", "Background")],
              ["subnational", t("地区分层", "Subnational")],
            ]}
            change={(breakdown) =>
              patch({ breakdown, stratum: "", view: "table" })
            }
          />
          {sub && (
            <Select
              value={stratum || ""}
              options={strata}
              change={(stratum) => patch({ stratum })}
            />
          )}
          <Button onClick={() => retry(attempt + 1)}>
            {t("刷新", "Refresh")}
          </Button>
        </div>
        <Status busy={!data} error={error} />
        {data && (
          <>
            <small>
              {codes.length} {t("个国家及地区", "areas")} · {years[0]}–
              {years.at(-1)}　{data.origin} · {data.updated.slice(0, 10)}　
              {t(
                "地图与排名取各国最新可用值，趋势最多比较前 8 国。分层独立展示。",
                "Latest per country for map and rank. Trends show first 8 countries. Strata kept separate.",
              )}
            </small>
            <div className="cap">
              <Tabs
                options={[
                  ["map", t("地图", "Map")],
                  ["rank", t("排名", "Rank")],
                  ["trend", t("趋势", "Trend")],
                  ["table", t("全部记录", "Table")],
                  ["JSON"],
                  ["R"],
                ]}
                value={view}
                change={(view) => patch({ view })}
              />
              <Export rows={rows} name={item.IndicatorId} />
            </div>
            {view === "R" ? (
              <Code text={code(q)} />
            ) : view === "JSON" ? (
              <>
                <Button
                  onClick={() => download("data.json", JSON.stringify(data))}
                >
                  JSON ↓
                </Button>
                <pre>{JSON.stringify(data, null, 2).slice(0, 30000)}</pre>
              </>
            ) : !rows.length ? (
              <p>0 {t("条记录", "records")}</p>
            ) : view === "map" && latest.length ? (
              <WorldMap
                values={Object.fromEntries(
                  latest.map((r) => [r.DHS_CountryCode, r.Value]),
                )}
                onPick={(c) => patch({ countries: c.code, view: "trend" })}
              />
            ) : view === "trend" ? (
              <Chart
                height={360}
                option={seriesChart(
                  years,
                  chosen.map((c) => ({
                    name: db.byCode[c]?.name || c,
                    type: "line",
                    connectNulls: true,
                    symbolSize: 7,
                    data: years.map(
                      (y) =>
                        valid.find(
                          (r) => r.DHS_CountryCode === c && r.SurveyYear === y,
                        )?.Value ?? null,
                    ),
                  })),
                )}
              />
            ) : (
              <Grid
                rows={view === "rank" ? latest : rows}
                cols={table}
                onRow={(r) => open("survey", r.SurveyId)}
              />
            )}
          </>
        )}
        <p>
          <Link href={url(q)}>{url(q)}</Link>
        </p>
        <Button onClick={() => go("api", { query: q })}>
          API Playground →
        </Button>
      </section>
    </>
  );
}
const mapLabels = [
  "ISOCountry",
  "Country",
  "Income2019",
  "WHORegion",
  "pop_2019_u5",
];
export function coverageSummary(rows: Row[]) {
  const good = rows.filter((r) => r.SurveyId);
  const pct = (n: number, d: number) =>
    d ? ((100 * n) / d).toFixed(1) + "%" : "—";
  const complete = rows.every((r) => typeof r.Weight === "number"),
    total = complete ? sum(rows, "Weight") : 0;
  return {
    N: rows.length,
    Matched: good.length,
    Missing: rows.length - good.length,
    Coverage: pct(good.length, rows.length),
    Gap: pct(rows.length - good.length, rows.length),
    Weighted: pct(sum(good, "Weight"), total),
    WeightedGap: pct(total - sum(good, "Weight"), total),
  };
}
export function Coverage() {
  const { db, p, patch, t, open, toast } = useApp(),
    [source, set] = useState<Row[]>([]),
    [mapping, map] = useState<Params>({}),
    [error, fail] = useState(""),
    [file, setFile] = useState("");
  const year = +(p.year ?? 2019),
    range = +(p.range ?? 5),
    indicator = p.target || "";
  const { data, error: apiError } = useData(
    indicator ? "data?indicatorIds=" + indicator : "",
  );
  const ids = new Set<string>(
    data?.Data.filter((r: Row) => r.Value != null && r.Value !== "").map(
      (r: Row) => r.SurveyId,
    ),
  );
  async function upload(f: File) {
    try {
      let rows: Row[];
      if (/\.xlsx$/i.test(f.name)) {
        const read = (await import("read-excel-file")).default;
        const [headers, ...body] = await read(f);
        rows = body.map((values) =>
          Object.fromEntries(headers.map((h, i) => [String(h), values[i]])),
        );
      } else {
        const parsed = Papa.parse<Row>(await f.text(), {
          header: true,
          skipEmptyLines: "greedy",
        });
        if (parsed.errors.length) throw Error(parsed.errors[0].message);
        rows = parsed.data;
      }
      if (!rows.length) throw Error("Empty file");
      const cols = Object.keys(rows[0]);
      map(
        Object.fromEntries(
          mapLabels.map((v, i) => [
            v,
            cols.find((c) => c.toLowerCase() === v.toLowerCase()) ||
              cols.find((c) =>
                [/iso/i, /^country$|国家/i, /income/i, /region/i, /pop/i][
                  i
                ].test(c),
              ) ||
              "",
          ]),
        ),
      );
      set(rows);
      setFile(f.name);
      fail("");
    } catch (e) {
      fail(String(e));
    }
  }
  const kinds = uniq([
    "HR",
    "PR",
    "IR",
    "BR",
    "KR",
    "MR",
    "CR",
    ...list(p.kinds),
  ]);
  const input = source.length
    ? source
    : db.countries.filter((c) => c.iso).map((c) => ({ ISO: c.iso }));
  const seen = new Set<string>(),
    dupes: string[] = [];
  const rows: Row[] = input.flatMap((r: Row, i) => {
    const col = (k: number) => String(r[mapping[mapLabels[k]]] ?? "").trim();
    const iso = source.length ? col(0).toUpperCase() : r.ISO,
      name = col(1);
    const c = iso
      ? db.countries.find((x) => x.iso === iso || x.iso2 === iso)
      : db.countries.find((x) => x.name.toLowerCase() === name.toLowerCase());
    const key = c?.code || iso || name.toLowerCase() || "row" + i;
    if (seen.has(key)) {
      dupes.push(key);
      return [];
    }
    seen.add(key);
    const candidates =
      c?.surveys.filter(
        (s) =>
          filters(s, { ...p, kinds: "" }) &&
          Math.abs(s.year - year) <= range &&
          (p.mode !== "before" || s.year <= year),
      ) || [];
    const withFiles = candidates.filter((s) => filters(s, p));
    const hit = closest(
      withFiles.filter((s) => !indicator || ids.has(s.id)),
      year,
      range,
      p.mode,
    );
    const w = col(4).replaceAll(",", ""),
      Weight = w !== "" && Number.isFinite(+w) && +w >= 0 ? +w : null;
    return [
      {
        Country: c?.name || name || iso || "#" + (i + 1),
        ISO: c?.iso || iso,
        Income: col(2) || "—",
        Region: col(3) || "—",
        Weight,
        InCatalog: !!c,
        Survey: candidates.length > 0,
        Files: withFiles.length > 0,
        SurveyId: hit?.id,
        Year: hit?.year,
        Delta: hit ? hit.year - year : null,
        Access: "?",
        Variable: "?",
        Valid: "?",
        ...Object.fromEntries(
          kinds.map((k) => [
            k,
            candidates.some((s) => s.files.some((f) => f.kind === k)),
          ]),
        ),
      },
    ];
  });
  const summary = coverageSummary(rows),
    missing = rows.filter((r) => !r.SurveyId);
  const split = (k: string) =>
    uniq(rows.map((r) => r[k])).map((x) => ({
      [k]: x,
      ...coverageSummary(rows.filter((r) => r[k] === x)),
    }));
  const view = p.view || "all";
  const yes = (x: boolean) => (x ? "✓" : "—");
  const ready = !indicator || data;
  return (
    <>
      <section className="card pad stack">
        <div className="cap">
          <h2>
            {file ||
              t(
                "默认使用已映射 ISO3 的 DHS 目录",
                "Default · catalog with ISO3",
              )}
          </h2>
          <div className="row">
            <label className="item w-auto cursor-pointer">
              <Upload />
              {t("导入国家清单", "Import countries")} · CSV / XLSX
              <input
                className="hidden"
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
            </label>
            {file && (
              <Button
                onClick={() => {
                  set([]);
                  map({});
                  setFile("");
                }}
              >
                {t("移除", "Clear")}
              </Button>
            )}
          </div>
        </div>
        <small>
          {t(
            "文件只在浏览器中处理，不进入分享链接。人口列可映射到任意目标人群。缺失或无效权重会停用加权统计。",
            "Files stay in memory and out of links. Use any population column. Invalid weights disable weighted estimates.",
          )}
        </small>
        {source.length > 0 && (
          <div className="row">
            {mapLabels.map((k) => (
              <Select
                key={k}
                label={k}
                value={mapping[k] || ""}
                change={(v) => map({ ...mapping, [k]: v })}
                options={[["", "—"], ...Object.keys(source[0])]}
              />
            ))}
          </div>
        )}
        {dupes.length > 0 && (
          <p className="notice">
            {t("重复行仅取首条", "Duplicates, first row retained")} ·{" "}
            {dupes.join(", ")}
          </p>
        )}
        {error && <p>{error}</p>}
        <FilterBar coverage />
        <MatchOptions />
        <div className="row">
          <Select
            label={t("可选全国指标", "Optional national indicator")}
            value={indicator}
            options={[
              ["", "—"],
              ...db.indicators.map((x) => [
                x.IndicatorId,
                x.IndicatorId + " · " + x.Label,
              ]),
            ]}
            change={(target) => patch({ target })}
          />
        </div>
        <small>
          {t(
            "必需文件和指标须在同一次调查中满足。默认同距选较新年份。热图按窗口内每种文件独立判断。未映射国家保留在分母。",
            "Required files and indicator must coexist in one survey. Ties favor newer surveys. Heatmap checks each file separately in the window. Unmatched countries stay in the denominator.",
          )}
        </small>
      </section>
      <Status busy={!ready} error={apiError} />
      {ready && (
        <>
          <div className="parts card pad">
            {Object.entries(summary).map(([k, v], i) => (
              <div key={k}>
                <small>
                  {t(
                    [
                      "国家及地区",
                      "符合条件",
                      "未覆盖",
                      "覆盖率",
                      "缺失率",
                      "人口加权覆盖",
                      "人口加权缺失",
                    ][i],
                    k,
                  )}
                </small>
                <h2>{v}</h2>
              </div>
            ))}
          </div>
          <section className="card pad stack">
            <div className="cap">
              <Tabs
                options={[
                  ["all", t("覆盖明细", "Coverage")],
                  ["missing", t("缺失国家", "Missing")],
                  ["heat", t("文件热图", "Heatmap")],
                  ["Income", t("收入组", "Income")],
                  ["Region", t("区域", "Region")],
                ]}
                value={view}
                change={(view) => patch({ view })}
              />
              <Export
                name="coverage"
                rows={
                  view === "missing"
                    ? missing
                    : ["Income", "Region"].includes(view)
                      ? split(view)
                      : rows
                }
              />
            </div>
            {["Income", "Region"].includes(view) ? (
              <Grid rows={split(view)} />
            ) : view === "heat" ? (
              <Grid
                rows={rows}
                cols={[
                  ["Country"],
                  ...kinds.map(
                    (k) =>
                      [
                        k,
                        k,
                        (r: Row) => (
                          <div className={"heat " + (r[k] ? "hit" : "")}>
                            {yes(r[k])}
                          </div>
                        ),
                      ] as [string, string, (r: Row) => React.ReactNode],
                  ),
                ]}
              />
            ) : (
              <Grid
                rows={view === "missing" ? missing : rows}
                onRow={(r) => r.SurveyId && open("survey", r.SurveyId)}
                cols={[
                  ["Country"],
                  ["ISO"],
                  ["InCatalog", t("已映射", "Mapped"), (r) => yes(r.InCatalog)],
                  ["Survey", t("有调查", "Survey"), (r) => yes(r.Survey)],
                  ["Files", t("符合文件条件", "Files"), (r) => yes(r.Files)],
                  ["SurveyId"],
                  ["Year"],
                  ["Delta", "Δ"],
                  ["Access", t("授权", "Access")],
                  ["Variable", t("变量存在", "Variable")],
                  ["Valid", t("有效观测", "Valid")],
                  ["Weight"],
                  ["Income"],
                  ["Region"],
                ]}
              />
            )}
            <p>
              {t(
                "? 表示未知。权重取自导入清单，文件权限、变量与有效观测需另行核实。",
                "? means unknown. Weights come from the imported list. Verify permissions, variables and valid observations independently.",
              )}
            </p>
          </section>
        </>
      )}
    </>
  );
}
