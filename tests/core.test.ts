import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initial, simulate, sib, keys, joinRows } from "../src/simulation";
import { normalize, parseFile, closest } from "../src/model";
import { catalog, pages } from "../src/queries.js";
import bd from "../src/bd.json";
const read = (k: string) =>
  JSON.parse(readFileSync("public/data/" + k + ".json", "utf8"));
const raw = Object.fromEntries(
  Object.keys(catalog).map((k) => [k, read(k).Data]),
);
const db = normalize(raw, read("phases"), "");
test("BD2017DHS joins by SurveyId, types, report and raw size", () => {
  const s = db.byId.BD2017DHS;
  assert.equal(s.country, "Bangladesh");
  assert.equal(s.SurveyYearLabel, "2017-18");
  const f = s.files.find((f) => f.FileName === "BDPR7RDT.ZIP")!;
  assert.equal(f.FileSize, 5530708);
  assert.equal(f.FileType, "Household Member Recode");
  assert.equal(f.format, "Stata dataset (.dta)");
  assert.equal(s.phase, "DHS-7");
  assert.equal(s.recode, "DHS-7");
  assert.equal(s.iso, "BGD");
  assert.ok(s.reports.some((r) => r.PublicationTitle === "Final Report"));
  assert.match(bd.HV112[0], /^NA/);
  assert.deepEqual(parseFile(f.FileName).slice(0, 5), [
    "BD",
    "PR",
    "7",
    "R",
    "DT",
  ]);
  assert.equal(parseFile("AFAN7ADTSP.ZIP")[5], "SP");
});
test("all pages fetched and files matched without collisions", () => {
  for (const k in raw) assert.equal(raw[k].length, read(k).RecordCount);
  assert.equal(new Set(db.files.map((f) => f.fileId)).size, db.files.length);
  assert.equal(
    db.surveys.reduce((n, s) => n + s.files.length, 0),
    db.files.length,
  );
  assert.ok(db.surveys.some((s) => s.IndicatorData === 0));
});
test("selection window and preferred year", () => {
  const rows = db.byCode.BD.surveys.filter((s) =>
    s.files.some((f) => f.kind === "BR"),
  );
  assert.equal(closest(rows, 2019, 3, "near").id, "BD2017DHS");
  assert.equal(closest(rows, 2019, 1, "before"), undefined);
  assert.equal(closest(rows, 2019, 3, "latest").year, 2022);
});
test("family roster, deaths, partners and record linkage", () => {
  const d = simulate(initial);
  assert.deepEqual(
    Object.values(d).map((a) => a.length),
    [1, 5, 1, 4, 2, 1, 1],
  );
  assert.equal(d.IR[0].V218, 3);
  assert.equal(d.KR.filter((x) => !x.B5).length, 1);
  assert.equal(simulate(initial, false).CR.length, 0);
  const [a, b] = keys("PR", "BR");
  assert.deepEqual(a, ["SurveyId", "HV001", "HV002", "HVIDX"]);
  assert.equal(joinRows(d.PR, d.BR, a, b).filter((x) => x._matched).length, 2);
  assert.equal(
    joinRows(
      d.PR,
      d.BR.map((x) => ({ ...x, SurveyId: "elsewhere" })),
      a,
      b,
    ).filter((x) => x._matched).length,
    0,
  );
});
test("SIB is tri-state. No maternal interview still permits a roster match", () => {
  const edit = (id: number, patch: object) =>
    initial.map((x) => (x.id === id ? { ...x, ...patch } : x));
  assert.equal(
    sib(edit(2, { home: false }), 5, 18, true, true, false).every(
      (x) => x === null,
    ),
    true,
  );
  const result = sib(edit(2, { interview: false }), 5, 18, true, true, false);
  assert.equal(result[0], null);
  assert.equal(result[6], true);
  assert.equal(
    sib(edit(4, { home: false }), 5, 18, true, true, false)[6],
    false,
  );
});
test("pagination rejects partial responses", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (input) => {
      const i = Number(new URL(String(input)).searchParams.get("page"));
      return Response.json({
        Data: [i],
        Page: i,
        RecordCount: 2,
        TotalPages: 2,
      });
    };
    assert.deepEqual((await pages("countries")).Data, [1, 2]);
    globalThis.fetch = async () =>
      Response.json({ Data: [1], Page: 1, RecordCount: 2, TotalPages: 1 });
    await assert.rejects(() => pages("countries"), /Incomplete/);
  } finally {
    globalThis.fetch = original;
  }
});
test("PR remains unknown when another child lacks a maternal line", () => {
  const unknown = initial.map((x) => (x.id === 4 ? { ...x, mother: 0 } : x));
  assert.equal(sib(unknown, 5, 18, true, true, false)[6], null);
});
