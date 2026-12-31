import type { Row } from "./model";
export type Person = {
  id: number;
  name: string;
  en: string;
  age: number;
  sex: number;
  home: boolean;
  alive: boolean;
  interview: boolean;
  mother: number;
  father: number;
};
export function person(
  id: number,
  name: string,
  en: string,
  age: number,
  sex: number,
  home = true,
  alive = true,
  interview = false,
  mother = 0,
  father = 0,
): Person {
  return { id, name, en, age, sex, home, alive, interview, mother, father };
}
export const initial = [
  person(1, "爸爸", "Father", 35, 1, true, true, true),
  person(2, "妈妈", "Mother", 32, 2, true, true, true),
  person(3, "奶奶", "Grandmother", 65, 2),
  person(4, "女儿", "Daughter", 8, 2, true, true, false, 2, 1),
  person(5, "儿子", "Son", 2, 1, true, true, false, 2, 1),
  person(6, "长子", "Older son", 11, 1, false, true, false, 2, 1),
  person(7, "次女", "Younger daughter", 4, 2, false, false, false, 2, 1),
];
export const units: Row = {
  HR: ["家庭", "Household"],
  PR: ["名册成员", "Member"],
  IR: ["受访女性", "Woman"],
  BR: ["活产", "Live birth"],
  KR: ["近五年活产", "Recent birth"],
  MR: ["受访男性", "Man"],
  CR: ["配对伴侣", "Couple"],
};
export function simulate(
  people: Person[],
  couple = true,
): Record<string, Row[]> {
  const home = people.filter((p) => p.alive && p.home),
    line = (id: number) => home.findIndex((p) => p.id === id) + 1;
  const hh = { SurveyId: "SIM2019", HV001: 1, HV002: 1 };
  const HR = [
    {
      ...hh,
      HV009: home.length,
      ...Object.fromEntries(
        home.flatMap((x, i) => [
          ["HV104_" + String(i + 1).padStart(2, "0"), x.sex],
          ["HV105_" + String(i + 1).padStart(2, "0"), x.age],
        ]),
      ),
      _ids: home.map((x) => x.id),
    },
  ];
  const PR = home.map((x) => ({
    ...hh,
    HVIDX: line(x.id),
    HV104: x.sex,
    HV105: x.age,
    HV112: x.age < 18 && x.mother ? line(x.mother) : null,
    HV114: x.age < 18 && x.father ? line(x.father) : null,
    _ids: [x.id, x.mother, x.father],
  }));
  const eligible = home.filter(
    (x) => x.interview && x.age >= 15 && x.age <= (x.sex === 2 ? 49 : 59),
  );
  const MR = eligible
    .filter((x) => x.sex === 1)
    .map((x) => ({
      SurveyId: "SIM2019",
      MV001: 1,
      MV002: 1,
      MV003: line(x.id),
      MV012: x.age,
      _ids: [x.id],
    }));
  const BR: Row[] = [],
    CR: Row[] = [];
  const IR = eligible
    .filter((x) => x.sex === 2)
    .map((m) => {
      const births = people
        .filter((x) => x.mother === m.id)
        .sort((a, b) => a.age - b.age || b.id - a.id);
      const count = (sex: number, alive: boolean, home?: boolean) =>
        births.filter(
          (x) =>
            x.sex === sex &&
            x.alive === alive &&
            (home == null || x.home === home),
        ).length;
      const key = { SurveyId: "SIM2019", V001: 1, V002: 1, V003: line(m.id) };
      const row = {
        ...key,
        V012: m.age,
        V034: couple && m.id === 2 ? line(1) : 0,
        V201: births.length,
        V202: count(1, true, true),
        V203: count(2, true, true),
        V204: count(1, true, false),
        V205: count(2, true, false),
        V206: count(1, false),
        V207: count(2, false),
        V218: births.filter((x) => x.alive).length,
        _ids: [m.id],
      };
      births.forEach((x, i) =>
        BR.push({
          ...key,
          BIDX: i + 1,
          BORD: births.length - i,
          B2: 2019 - x.age,
          B4: x.sex,
          B5: +x.alive,
          B8: x.alive ? x.age : null,
          B16: x.alive ? line(x.id) : null,
          B19: x.age * 12,
          _ids: [x.id, m.id],
        }),
      );
      const partner = MR.find((x) => x.MV003 === row.V034);
      if (partner) CR.push({ ...row, ...partner, _ids: [m.id, 1] });
      return row;
    });
  return { HR, PR, IR, BR, KR: BR.filter((x) => x.B19 < 60), MR, CR };
}
export const pairs = [
  "HR PR",
  "HR IR",
  "HR MR",
  "HR BR",
  "HR KR",
  "HR CR",
  "IR BR",
  "IR KR",
  "PR BR",
  "PR KR",
  "IR MR",
  "PR IR",
  "PR MR",
  "BR KR",
  "IR CR",
  "MR CR",
  "PR CR",
  "CR BR",
  "CR KR",
];
export function keys(left: string, right: string, maternal = false) {
  const files = [left, right],
    has = (s: string) => files.includes(s);
  const build = (k: string) => {
    const prefix = ["HR", "PR"].includes(k) ? "HV" : k === "MR" ? "MV" : "V";
    const base = ["SurveyId", prefix + "001", prefix + "002"];
    if (has("HR")) return base;
    if (has("BR") && has("KR")) return [...base, "V003", "BIDX"];
    let id = prefix + "003";
    if (k === "PR") id = maternal ? "HV112" : "HVIDX";
    if (has("PR") && ["BR", "KR"].includes(k)) id = "B16";
    if (k === "IR" && has("MR")) id = "V034";
    if (k === "CR" && has("MR")) id = "MV003";
    return [...base, id];
  };
  return [build(left), build(right)];
}
export function joinRows(a: Row[], b: Row[], ka: string[], kb: string[]) {
  return a.flatMap((x) => {
    const matched = b.filter((y) =>
      ka.every((k, i) => x[k] != null && x[k] !== 0 && x[k] === y[kb[i]]),
    );
    return matched.length
      ? matched.map((y) => ({
          ...x,
          ...Object.fromEntries(
            Object.entries(y).map(([k, v]) => ["R." + k, v]),
          ),
          _matched: true,
        }))
      : [{ ...x, _matched: false }];
  });
}
export function sib(
  people: Person[],
  target: number,
  limit: number,
  home: boolean,
  alive: boolean,
  older: boolean,
) {
  const x = people.find((p) => p.id === target),
    m = people.find((p) => p.id === x?.mother),
    tables = simulate(people);
  const mom = tables.IR.find((r) => r._ids[0] === m?.id);
  const other = people.filter((p) => p.mother === m?.id && p.id !== x?.id);
  const roster = tables.PR.find((r) => r._ids[0] === target);
  const candidates = tables.PR.filter(
    (r) => r._ids[0] !== target && r.HV105 < 18,
  );
  const pr = !roster?.HV112
    ? null
    : candidates.some((r) => r.HV112 === roster.HV112)
      ? true
      : candidates.some((r) => r.HV112 == null)
        ? null
        : false;
  const valid = x && x.age < 18 && x.alive && x.home && m && mom;
  const tests = [
    mom?.V201 >= 2,
    mom?.V218 >= 2,
    mom?.V202 + mom?.V203 >= 2,
    other.some((p) => p.alive),
    other.some((p) => p.home && p.alive),
    other.some((p) => p.home && p.alive && p.age < 18),
    pr,
    other.some((p) => p.alive && p.age > (x?.age ?? 0)),
    other.some(
      (p) =>
        (!alive || p.alive) &&
        (!home || (p.home && p.alive)) &&
        p.age < limit &&
        (!older || p.age > (x?.age ?? 0)),
    ),
  ];
  return tests.map((v, i) =>
    i === 6
      ? pr == null || !roster?.HV112 || !m
        ? null
        : !!v
      : valid
        ? !!v
        : null,
  );
}
