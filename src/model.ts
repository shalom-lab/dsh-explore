import { get, set } from "idb-keyval";
import { pages, catalog, extras, base } from "./queries.js";
export { catalog, extras, base };
export type Row = Record<string, any>;
export type Survey = Row & {
  id: string;
  country: string;
  code: string;
  year: number;
  type: string;
  phase: string;
  recode: string;
  files: Row[];
  meta: Row;
  reports: Row[];
};
export type Country = Row & {
  name: string;
  zh?: string;
  code: string;
  iso: string;
  iso2: string;
  surveys: Survey[];
};
export const uniq = (a: any[]) =>
  Array.from(new Set(a.filter((x) => x !== undefined && x !== ""))).sort();
export const sum = (a: Row[], k: string) =>
  a.reduce((n, x) => n + Number(x[k] || 0), 0);
export const fmt = (n: number) => n.toLocaleString("en-US");
export const bytes = (n: number) =>
  n > 1e9
    ? (n / 1e9).toFixed(2) + " GB"
    : n > 1e6
      ? (n / 1e6).toFixed(2) + " MB"
      : fmt(n) + " B";
export function parseFile(name: string) {
  const m =
    /^([A-Z]{2})([A-Z0-9]{2})([0-9])([A-Z0-9])([A-Z0-9]{2})?(SP|SR)?(?:\.ZIP)?$/.exec(
      name.trim().toUpperCase().replace(/ +\./, "."),
    );
  return m ? m.slice(1) : [];
}
export function normalize(
  raw: Record<string, Row[]>,
  phases: Row,
  updated: string,
) {
  const regions = new Intl.DisplayNames(["zh-CN"], { type: "region" });
  const byCode: Record<string, Country> = {},
    byId: Record<string, Survey> = {};
  function add(c: Row) {
    const code = c.DHS_CountryCode;
    return (byCode[code] ??= {
      code,
      name: c.CountryName,
      zh: /^[A-Z]{2}$/.test(c.ISO2_CountryCode)
        ? regions.of(c.ISO2_CountryCode)
        : "",
      iso: c.ISO3_CountryCode || "",
      iso2: c.ISO2_CountryCode || "",
      region: c.RegionName,
      raw: c,
      surveys: [],
    });
  }
  raw.countries.forEach(add);
  const surveys: Survey[] = raw.surveys.map((s) => {
    const c = add(s),
      id = s.SurveyId,
      meta = phases[id] || {};
    const item: Survey = {
      ...s,
      id,
      code: c.code,
      iso: c.iso,
      country: c.name,
      countryZh: c.zh,
      year: +s.SurveyYear,
      type: s.SurveyType,
      phase: meta.phase || "—",
      recode: meta.recode === "--" ? "—" : meta.recode || "—",
      files: [],
      meta,
      reports: [],
    };
    byId[id] = item;
    c.surveys.push(item);
    return item;
  });
  const files = raw.datasets.map((f) => {
    const row: Row = {
      ...f,
      fileId: f.SurveyId + "~" + f.FileName,
      kind: parseFile(f.FileName)[1] || f.FileType,
      format: f.FileFormat.trim(),
      DatasetURL: byId[f.SurveyId]?.meta.url || "",
    };
    byId[f.SurveyId]?.files.push(row);
    return row;
  });
  raw.publications.forEach((r) => byId[r.SurveyId]?.reports.push(r));
  const countries = Object.values(byCode).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  return {
    raw,
    updated,
    byCode,
    byId,
    countries,
    surveys,
    files,
    indicators: raw.indicators,
    types: uniq(surveys.map((s) => s.type)),
    kinds: uniq(files.map((f) => f.kind)),
    years: uniq(surveys.map((s) => s.year)),
    phases: uniq(surveys.map((s) => s.phase)),
    recodes: uniq(surveys.map((s) => s.recode)),
  };
}
export type DB = ReturnType<typeof normalize>;
const asset = async (k: string) => {
  const r = await fetch(import.meta.env.BASE_URL + "data/" + k + ".json");
  if (!r.ok) throw Error(k + " " + r.status);
  return r.json();
};
const save = (key: string, data: any) => set(key, data).catch(() => {});
const read = (key: string) => get(key).catch(() => null);
export async function loadDB(refresh = false) {
  const phases = await asset("phases");
  const raw: Record<string, Row[]> = {};
  const ref = await asset("surveys");
  const cache = await read("catalog-v2");
  if (!refresh && cache?.updated >= ref.updated)
    return normalize(cache.raw, phases, cache.updated);
  const queue = Object.entries(catalog);
  async function worker() {
    while (queue.length) {
      const [k, q] = queue.shift()!;
      const d = refresh
        ? await pages(q)
        : k === "surveys"
          ? ref
          : await asset(k);
      if (!d.Data.length || d.Data.length !== Number(d.RecordCount))
        throw Error(k);
      raw[k] = d.Data;
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  const updated = refresh ? new Date().toISOString() : ref.updated;
  await save("catalog-v2", { raw, updated });
  return normalize(raw, phases, updated);
}
export async function query(q: string, force = false) {
  const key = "query:" + q;
  const cached = await read(key);
  const ttl = q.startsWith("data?") ? 86400000 : 604800000;
  if (!force && cached && Date.now() - Date.parse(cached.updated) < ttl)
    return { ...cached, origin: "IndexedDB" };
  const local = Object.entries({ ...catalog, ...extras }).find(
    ([, v]) => v === q,
  );
  if (!force && local) return { ...(await asset(local[0])), origin: "JSON" };
  try {
    const result = {
      ...(await pages(q)),
      updated: new Date().toISOString(),
      origin: "API",
    };
    await save(key, result);
    return result;
  } catch (e) {
    if (cached) return { ...cached, origin: "Offline · IndexedDB" };
    if (local) return { ...(await asset(local[0])), origin: "Offline · JSON" };
    throw e;
  }
}
export function closest(
  rows: Survey[],
  year: number,
  range: number,
  mode: string,
) {
  return rows
    .filter(
      (s) =>
        Math.abs(s.year - year) <= range &&
        (mode !== "before" || s.year <= year),
    )
    .sort(
      (a, b) =>
        (mode === "latest"
          ? b.year - a.year
          : Math.abs(a.year - year) - Math.abs(b.year - year)) ||
        b.year - a.year ||
        a.id.localeCompare(b.id),
    )[0];
}
export const flag = (iso: string) =>
  /^[A-Z]{2}$/.test(iso)
    ? String.fromCodePoint(...[...iso].map((x) => x.charCodeAt(0) + 127397))
    : "◌";
export const surveyLink = (s: Survey) =>
  "https://www.dhsprogram.com/what-we-do/survey/survey-display-" +
  s.SurveyNum +
  ".cfm";
export const sources = {
  api: "https://api.dhsprogram.com/",
  site: "https://www.dhsprogram.com/",
  catalog: "https://www.dhsprogram.com/data/available-datasets.cfm",
  apply: "https://www.dhsprogram.com/data/Access-Instructions.cfm",
  files: "https://www.dhsprogram.com/data/File-Types-and-Names.cfm",
  guide:
    "https://www.dhsprogram.com/pubs/pdf/DHSG1/Guide_to_DHS_Statistics_DHS-8.pdf",
  manual:
    "https://www.dhsprogram.com/pubs/pdf/DHSG4/Recode7_DHS_10Sep2018_DHSG4.pdf",
  rdhs: "https://docs.ropensci.org/rdhs/",
  wb: "https://microdata.worldbank.org/catalog/3825/data-dictionary",
  forms: "https://www.dhsprogram.com/Methodology/Questionnaires.cfm",
  merge: "https://www.dhsprogram.com/data/Merging-Datasets.cfm",
  sampling:
    "https://www.dhsprogram.com/Methodology/Survey-Types/DHS-Methodology.cfm",
  revision: "https://blog.dhsprogram.com/dhs-8-questionnaires/",
};
