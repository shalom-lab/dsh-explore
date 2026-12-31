export const base = "https://api.dhsprogram.com/rest/dhs/";
export const catalog = {
  countries: "countries",
  surveys: "surveys?surveyStatus=all",
  datasets: "datasets",
  indicators: "indicators",
  publications: "publications",
  surveycharacteristics: "surveycharacteristics",
  tags: "tags",
  dataupdates: "dataupdates",
  info: "info",
};
export const examples = {
  countries: "countries",
  bd: "surveys?countryIds=BD&surveyStatus=all",
  survey: "surveys?surveyIds=BD2017DHS",
  files: "datasets?surveyIds=BD2017DHS&fileType=PR,BR",
  list: "indicators?surveyIds=BD2017DHS",
  comparison: "data?countryIds=BD,KE&indicatorIds=FE_FRTR_W_TFR",
  pr: "datasets/BD?fileType=PR&fileFormat=DT&surveyYear=2017",
};
export const extras = {
  ...examples,
  tfr: "data?indicatorIds=FE_FRTR_W_TFR",
  under5: "data?indicatorIds=CM_ECMT_C_U5M",
  electricity: "data?indicatorIds=HC_ELEC_H_ELC",
  geometry: "geometry?countryIds=BD&perpage=20",
};
export function url(q, page = 1, size = 2000) {
  const u = new URL(base + q);
  if (!u.searchParams.has("perpage"))
    u.searchParams.set("perpage", String(size));
  u.searchParams.set("page", String(page));
  return u.href;
}
export async function pages(q, onPage = () => {}) {
  let Data = [],
    first;
  for (let p = 1; p <= 1000; p++) {
    const r = await fetch(url(q, p), { signal: AbortSignal.timeout(65000) });
    if (!r.ok) throw Error(r.status + " · " + q);
    const d = await r.json();
    if (
      !Array.isArray(d.Data) ||
      Number(d.Page) !== p ||
      !Number.isFinite(+d.RecordCount)
    )
      throw Error("Invalid API page " + p);
    first ??= d;
    Data.push(...d.Data);
    onPage(p, d.TotalPages);
    if (p >= +d.TotalPages || d.RecordCount === 0) {
      if (Data.length !== +first.RecordCount)
        throw Error(
          "Incomplete response " + Data.length + "/" + first.RecordCount,
        );
      return { ...first, Data };
    }
  }
  throw Error("Too many pages");
}
