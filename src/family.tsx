import { Relations } from "./relations";
import { createContext, useContext, useState, type ReactNode } from "react";
import { UserRound, Plus, RotateCcw, Trash2, ArrowRight } from "lucide-react";
import {
  initial,
  person,
  simulate,
  units,
  keys,
  pairs,
  joinRows,
  sib,
  type Person,
} from "./simulation";
import { useApp, Button, Grid, Code, Num, Tabs, Select, Link } from "./ui";
import { type Row, sources, uniq } from "./model";
import { variables } from "./learn";
function useFamilyState() {
  const [people, set] = useState(initial),
    [couple, pair] = useState(true),
    [active, select] = useState(2);
  const edit = (id: number, d: Partial<Person>) =>
    set(people.map((x) => (x.id === id ? { ...x, ...d } : x)));
  const reset = () => {
    set(initial);
    pair(true);
    select(2);
  };
  return {
    people,
    set,
    edit,
    active,
    select,
    tables: simulate(people, couple),
    reset,
    couple,
    pair,
  };
}
const Context = createContext<ReturnType<typeof useFamilyState>>(null!);
export function FamilyProvider({ children }: { children: ReactNode }) {
  return (
    <Context.Provider value={useFamilyState()}>{children}</Context.Provider>
  );
}
function Check({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="row">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
      {label}
    </label>
  );
}
function SimBanner() {
  const { reset } = useContext(Context),
    { t, go, page } = useApp();
  return (
    <div className="cap notice">
      <b>
        {t(
          "教学模拟 · 2019 年虚拟家庭",
          "Teaching simulation · 2019 household",
        )}
      </b>
      <div className="row">
        {page !== "structure" && (
          <Button onClick={() => go("structure")}>
            {t("编辑家庭", "Edit family")}
          </Button>
        )}
        <Button onClick={reset}>
          <RotateCcw />
          {t("恢复示例", "Reset family")}
        </Button>
      </div>
    </div>
  );
}
export function Structure() {
  const { people, set, edit, active, select, tables, couple, pair } =
    useContext(Context);
  const { t, p, go, patch } = useApp(),
    x = people.find((a) => a.id === active) || people[0];
  const kind = Object.hasOwn(units, p.kind) ? p.kind : "PR",
    rows = tables[kind];
  const add = () => {
    const id = Math.max(7, ...people.map((y) => y.id)) + 1;
    set([
      ...people,
      person(
        id,
        "成员 " + id,
        "Member " + id,
        1,
        1,
        true,
        true,
        false,
        people.some((x) => x.id === 2) ? 2 : 0,
      ),
    ]);
    select(id);
  };
  const drop = () => {
    const rest = people
      .filter((a) => a !== x)
      .map((a) => ({
        ...a,
        mother: a.mother === x.id ? 0 : a.mother,
        father: a.father === x.id ? 0 : a.father,
      }));
    set(rest);
    select(rest[0]?.id || 0);
  };
  const personCard = (a: Person) => (
    <button
      key={a.id}
      className={
        "person " +
        (x === a ? "selected " : "") +
        (!a.alive || !a.home ? "away" : "")
      }
      onClick={() => select(a.id)}
    >
      <UserRound style={{ color: a.sex === 2 ? "#9366c2" : "#4585c5" }} />
      <b>{t(a.name, a.en)}</b>
      <small>
        {a.alive ? a.age + t(" 岁", " y") : 2019 - a.age + " †"} ·{" "}
        {a.alive
          ? a.home
            ? t("同住", "Home")
            : t("在外", "Away")
          : t("已故", "Died")}
      </small>
    </button>
  );
  const relationship = (parent: "mother" | "father", sex: number) => (
    <Select
      label={sex === 2 ? t("母亲", "Mother") : t("父亲", "Father")}
      value={String(x[parent])}
      options={[
        ["0", t("未指定", "Unlinked")],
        ...people
          .filter(
            (a) =>
              a !== x &&
              a.sex === sex &&
              (a.age >= x.age + 12 || a.id === x[parent]),
          )
          .map((a) => [String(a.id), t(a.name, a.en)]),
      ]}
      change={(v) => edit(x.id, { [parent]: +v })}
    />
  );
  return (
    <>
      <SimBanner />
      <div className="split">
        <section className="card pad stack">
          <div className="cap">
            <h2>{t("家庭关系", "Family tree")}</h2>
            <Button onClick={add}>
              <Plus />
              {t("添加成员", "Add member")}
            </Button>
          </div>
          <div className="tree">
            <div className="row justify-center">
              {people.filter((a) => !a.mother && !a.father).map(personCard)}
            </div>
            {uniq(
              people
                .filter((a) => a.mother || a.father)
                .map((a) => a.mother + "-" + a.father),
            ).map((group) => (
              <div key={group} className="children">
                <small>
                  {String(group)
                    .split("-")
                    .map((id) => people.find((a) => a.id === +id))
                    .filter(Boolean)
                    .map((a) => t(a!.name, a!.en))
                    .join(" + ")}{" "}
                  ↓
                </small>
                <div className="row justify-center">
                  {people
                    .filter((a) => a.mother + "-" + a.father === group)
                    .map(personCard)}
                </div>
              </div>
            ))}
          </div>
          <Check
            label={t("爸爸和妈妈为配对伴侣", "Parents are partners")}
            value={couple}
            change={pair}
          />
          <small>
            {t(
              "虚线表示未列入名册。年龄按距出生的整年简化，假设同月同日访谈。",
              "Dashed outlines indicate people outside the roster. Birthdays are aligned to the interview date.",
            )}
          </small>
        </section>
        <section className="card pad stack">
          {x && (
            <>
              <div className="cap">
                <h2>{t(x.name, x.en)}</h2>
                <Button onClick={drop}>
                  <Trash2 />
                  {t("删除", "Remove")}
                </Button>
              </div>
              <div className="row">
                <Num
                  label={x.alive ? t("周岁", "Age") : t("出生年", "Born")}
                  value={x.alive ? x.age : 2019 - x.age}
                  max={x.alive ? 110 : 2019}
                  change={(v) => edit(x.id, { age: x.alive ? v : 2019 - v })}
                />
                {x.id > 7 && (
                  <Select
                    value={String(x.sex)}
                    options={[
                      ["1", t("男", "Male")],
                      ["2", t("女", "Female")],
                    ]}
                    change={(v) => edit(x.id, { sex: +v })}
                  />
                )}
                {relationship("mother", 2)}
                {relationship("father", 1)}
              </div>
              <div className="row">
                <Check
                  label={t("存活", "Alive")}
                  value={x.alive}
                  change={(alive) =>
                    edit(x.id, { alive, home: alive && x.home })
                  }
                />
                {x.alive && (
                  <Check
                    label={t("共同居住", "Resident")}
                    value={x.home}
                    change={(home) => edit(x.id, { home })}
                  />
                )}
                {x.age >= 15 && x.alive && x.home && (
                  <Check
                    label={t("完成个体访谈", "Interview completed")}
                    value={x.interview}
                    change={(interview) => edit(x.id, { interview })}
                  />
                )}
              </div>
              <p className="notice">
                {t(
                  "选择母亲即可将该成员加入她的活产史。PR 按名册展开，BR 包括受访女性的全部活产，KR 保留出生距访谈不足 60 个月的记录，包括已死亡儿童。",
                  "Assign a mother to add a live birth. PR expands the roster. BR includes all births to interviewed women. KR retains births within 60 months, including deceased children.",
                )}
              </p>
              <small>
                {t(
                  "本例仅模拟常住成员，假定女性访谈年龄 15–49 岁、男性 15–59 岁，亲生父母行号限未满 18 岁成员。真实范围需核对问卷。",
                  "Residents only. Assumed eligibility is 15–49 for women and 15–59 for men, with parent lines under 18. Verify real forms.",
                )}
              </small>
              <div className="row">
                {Object.keys(tables).map((k) => (
                  <Button key={k} onClick={() => patch({ kind: k })}>
                    {k} ·{" "}
                    {tables[k].filter((r) => r._ids.includes(x.id)).length}
                  </Button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <section className="card pad stack">
        <div className="cap">
          <Tabs
            value={kind}
            options={Object.keys(units).map((k) => [
              k,
              k + " " + tables[k].length,
            ])}
            change={(kind) => patch({ kind })}
          />
          <b>
            {t("一行代表", "One row per")} · {t(units[kind][0], units[kind][1])}
          </b>
        </div>
        {kind === "HR" && (
          <p className="notice">
            {t(
              "HR 宽表把名册成员放在同一行，后缀对应行号。切换到 PR 后，每位成员占一行。",
              "HR repeats roster columns within a household. Suffixes mark member lines. In PR each member has one row.",
            )}
          </p>
        )}
        <Grid
          rows={rows}
          mark={(r) => r._ids.includes(active)}
          cols={Object.keys(rows[0] || {})
            .filter((k) => k !== "_ids")
            .map((k) => {
              const v = variables.find((a) => a.key === k.split("_")[0]);
              return [
                k,
                v ? (
                  <button
                    className="link"
                    onClick={(e) => {
                      e.stopPropagation();
                      go("dictionary", { v: v.key });
                    }}
                  >
                    {k}
                    <br />
                    <small>{t(v.zh, v.label)}</small>
                  </button>
                ) : (
                  k
                ),
              ];
            })}
        />
        <div className="cap">
          <small>
            {t(
              "高亮包括本人及父母关联。点击变量查看定义。",
              "Highlights include parent links. Click a variable for details.",
            )}
          </small>
          <Button onClick={() => go("linkage")}>
            {t("练习合并", "Explore links")}
            <ArrowRight />
          </Button>
        </div>
      </section>
    </>
  );
}
export function Linkage() {
  const { t, p, patch } = useApp(),
    { tables } = useContext(Context);
  const left = Object.hasOwn(units, p.left) ? p.left : "PR",
    right = Object.hasOwn(units, p.right) ? p.right : "BR";
  const allowed =
      pairs.includes(left + " " + right) || pairs.includes(right + " " + left),
    canMother = [left, right].sort().join(" ") === "IR PR",
    maternal = canMother && p.parent === "1";
  const [a, b] = keys(left, right, maternal),
    unsafe = p.example === "bad";
  const ka = unsafe ? [a.at(-1)!] : a,
    kb = unsafe ? [b.at(-1)!] : b;
  const l = tables[left],
    r = tables[right],
    extra = unsafe ? r.map((x) => ({ ...x, SurveyId: "SIM_OTHER" })) : [];
  const out = joinRows(l, [...r, ...extra], ka, kb);
  const many = (k: string) =>
    (["BR", "KR"].includes(k) &&
      ![left, right].includes("PR") &&
      ![left, right].every((v) => ["BR", "KR"].includes(v))) ||
    (k === "PR" && maternal) ||
    (k !== "HR" && [left, right].includes("HR")) ||
    (["IR", "CR"].includes(k) && [left, right].includes("MR"));
  const relation =
    (many(left) ? "many" : "one") + "-to-" + (many(right) ? "many" : "one");
  const [v, set] = useState("out");
  const cols = uniq(out.flatMap((x) => Object.keys(x))).filter(
    (k) => !k.startsWith("_") && !k.includes("._"),
  );
  return (
    <>
      <SimBanner />
      <section className="card pad stack">
        <h2>
          {t("文件关系图 · 点击路径", "File relationships · select a path")}
        </h2>
        <Relations left={left} right={right} tables={tables} />
        <div className="row">
          <Select
            label={t("左表", "Left")}
            value={left}
            options={Object.keys(units)}
            change={(left) => patch({ left })}
          />
          {t(units[left][0], units[left][1])}
          <ArrowRight />
          <Select
            label={t("右表", "Right")}
            value={right}
            options={Object.keys(units)}
            change={(right) => patch({ right })}
          />
          {t(units[right][0], units[right][1])}
          {canMother && (
            <Check
              label={t("通过 HV112 连接母亲", "Match mother via HV112")}
              value={maternal}
              change={(v) => patch({ parent: v ? "1" : "" })}
            />
          )}
        </div>
        {allowed ? (
          <>
            <div className="row">
              {a.map((k, i) => (
                <span key={k} className="tag">
                  {k} ↔ {b[i]}
                </span>
              ))}
              <b>{relation}</b>
            </div>
            <p>
              {[left, right].includes("HR")
                ? t(
                    "家庭信息可重复到多行。汇总家庭属性时应按家庭去重。",
                    "Household attributes repeat across member records. Deduplicate households before summarizing.",
                  )
                : maternal
                  ? t(
                      "多个孩子可以指向同一位母亲。核实母亲行号和访谈状态。",
                      "Children may share one mother. Verify maternal line and interview status.",
                    )
                  : ![left, right].some((k) => ["PR", "MR"].includes(k))
                    ? t(
                        "同一母亲的多条活产共享女性行号。合并两份出生文件还需核对出生序号 BIDX。",
                        "Births to one mother share her line. Check BIDX when joining two birth files.",
                      )
                    : t(
                        "PR 与出生史按儿童行号 B16 匹配，未同住或死亡可能无法匹配。伴侣用 V034 对 MV003，需核实伴侣资格与多配偶关系。请先清理特殊码并检查唯一性。",
                        "Match child lines via B16. Nonresidence or death can prevent matches. For partners verify V034, eligibility and polygyny. Clean special codes and check uniqueness.",
                      )}
            </p>
            <Tabs
              value={unsafe ? "bad" : "ok"}
              options={[
                ["ok", t("完整键", "Full keys")],
                ["bad", t("错误示范 · 只用末列", "Unsafe · last key only")],
              ]}
              change={(example) => patch({ example })}
            />
            {unsafe && (
              <p className="notice">
                {t(
                  "加入另一轮模拟调查的相同行号，省略调查、集群等键会产生错误匹配。",
                  "A second simulated survey repeats line numbers. Omitting survey and cluster creates false matches.",
                )}
              </p>
            )}
            <div className="cap">
              <Tabs
                value={v}
                change={set}
                options={[
                  ["left", left + " · " + l.length],
                  ["right", right + " · " + (r.length + extra.length)],
                  ["out", "Left join · " + out.length],
                ]}
              />
              <b>
                {t("未匹配", "Unmatched")}{" "}
                {out.filter((x) => !x._matched).length} ·{" "}
                {t("跨调查误配", "False links")}{" "}
                {out.filter((x: Row) => x["R.SurveyId"] === "SIM_OTHER").length}
              </b>
            </div>
            {v === "out" ? (
              <Grid
                rows={out}
                cols={[
                  ["_matched", "Match", (r) => (r._matched ? "✓" : "—")],
                  ...cols.map((k) => [k] as [string]),
                ]}
              />
            ) : (
              <Grid rows={v === "left" ? l : [...r, ...extra]} />
            )}
            <Code
              text={`library(dplyr)
# Uppercase variable names. Add SurveyId to both files first.
# Recode survey-specific nonresponse codes to NA.
${right}_valid <- ${right} |> filter(if_all(c(${b.slice(1).join(", ")}), ~ !is.na(.x)))${b.some((k) => /B16|V034|HV112/.test(k)) ? " |> filter(" + b.at(-1) + " > 0)" : ""}
${left} |> left_join(${right}_valid,
  by = c(${a.map((k, i) => '"' + k + '" = "' + b[i] + '"').join(", ")}),
  na_matches = "never", relationship = "${relation}")`}
            />
          </>
        ) : (
          <p className="notice">
            {t(
              "没有为此组合验证直接的个体连接键。请先通过家庭或其他中间表核实，避免笛卡尔积。",
              "No verified direct person join. Use a documented bridge to avoid Cartesian products.",
            )}
          </p>
        )}
        <Link href={sources.merge}>DHS · Merging datasets</Link>
      </section>
    </>
  );
}
export function Cases() {
  const { t, p, patch, go } = useApp(),
    { people, edit } = useContext(Context);
  const kids = people.filter(
      (x) => x.mother && x.alive && x.home && x.age < 18,
    ),
    child =
      kids.find((a) => a.id === +p.child) ||
      kids.find((a) => a.id === 5) ||
      kids[0],
    mother = people.find((x) => x.id === child?.mother);
  const limit = +(p.limit ?? 18),
    res = p.res !== "0",
    alive = p.alive !== "0",
    older = p.older === "1";
  const labels = [
    "V201 ≥ 2",
    "V218 ≥ 2",
    "V202 + V203 ≥ 2",
    t("BR · 存活", "BR · living"),
    t("BR · 同住", "BR · resident"),
    t("BR · 同住且 <18 岁", "BR · resident <18"),
    t("PR · HV112，同住且 <18 岁", "PR · same HV112, <18"),
    t("BR · 存活且年长", "BR · living and older"),
    t("自定义 BR", "Custom BR"),
  ];
  const results = sib(people, child?.id, limit, res, alive, older);
  const mode = p.case || "weights";
  return (
    <>
      <Tabs
        options={[
          ["weights", t("家庭与抽样权重", "Household weights")],
          ["fertility", t("多国生育率", "Fertility comparison")],
          ["sib", t("SIB · 兄弟姐妹暴露", "SIB · sibling exposure")],
        ]}
        value={mode}
        change={(v) => patch({ case: v })}
      />
      {mode === "weights" ? (
        <Weights />
      ) : mode === "fertility" ? (
        <section className="card pad stack">
          <h2>
            {t(
              "比较孟加拉国与肯尼亚的总和生育率",
              "Compare fertility in Bangladesh and Kenya",
            )}
          </h2>
          <p>
            {t(
              "选取全国总和生育率，比较各轮调查。先查看定义、回顾期和调查年份，避免把地区估计当成全国结果。",
              "Select national TFR. Compare survey years, definitions and reference periods. Keep regional estimates separate.",
            )}
          </p>
          <Button
            onClick={() =>
              go("indicators", {
                id: "FE_FRTR_W_TFR",
                countries: "BD|KE",
                view: "trend",
              })
            }
          >
            FE_FRTR_W_TFR →
          </Button>
        </section>
      ) : (
        <>
          <SimBanner />
          <section className="card pad stack">
            <div className="row">
              {child && (
                <>
                  <Select
                    label={t("目标儿童", "Index child")}
                    value={String(child.id)}
                    options={kids.map((x) => [String(x.id), t(x.name, x.en)])}
                    change={(child) => patch({ child })}
                  />
                  <Num
                    label={t("周岁", "Age")}
                    value={child.age}
                    max={17}
                    change={(age) => edit(child.id, { age })}
                  />
                </>
              )}
              {mother?.alive && (
                <Check
                  label={t("母亲同住", "Mother resident")}
                  value={mother.home}
                  change={(home) => edit(mother.id, { home })}
                />
              )}
            </div>
            <div className="row">
              <b>{t("自定义", "Custom")}</b>
              <Num
                label={t("同胞年龄 <", "Sibling age <")}
                value={limit}
                max={110}
                change={(v) => patch({ limit: String(v) })}
              />
              {[
                ["res", res, t("同住", "Resident")],
                ["alive", alive, t("存活", "Alive")],
                ["older", older, t("仅年长", "Older only")],
              ].map(([k, v, n]) => (
                <Check
                  key={String(k)}
                  label={String(n)}
                  value={!!v}
                  change={(b) => patch({ [String(k)]: b ? "1" : "0" })}
                />
              ))}
            </div>
            <p>
              {t(
                "分母为可识别、同住且存活的目标儿童（未满 18 岁）。分子为满足各行条件者。IR / BR 需要确认母亲访谈，PR 需要有效母亲行号。无法判断者移出分母并单列。前三项是母亲层面的代理定义。",
                "Denominator is an identifiable living resident index child under 18. Numerator meets the row condition. IR / BR need a maternal interview, PR a valid mother line. Unknowns are excluded. First three are maternal proxies.",
              )}
            </p>
            <Grid
              rows={labels.map((method, i) => ({
                method,
                value: results[i],
                fraction:
                  results[i] === null ? "— / 0" : Number(results[i]) + " / 1",
                reason:
                  results[i] != null
                    ? "—"
                    : i === 6
                      ? "HV112 / HVIDX"
                      : t(
                          "儿童或母亲访谈不可识别",
                          "Index child or maternal interview unavailable",
                        ),
              }))}
              cols={[
                ["method", t("纳入条件", "Criteria")],
                [
                  "value",
                  t("结果", "Status"),
                  (r) =>
                    r.value == null ? (
                      t("无法判断", "Unknown")
                    ) : r.value ? (
                      <span className="tag">{t("有暴露", "Exposed")}</span>
                    ) : (
                      t("无暴露", "Unexposed")
                    ),
                ],
                ["fraction", t("分子 / 分母", "Numerator / denominator")],
                ["reason", t("不可判定原因", "Unknown reason")],
              ]}
            />
            <Code
              text={`library(dplyr)
# One complete maternal history. idx = BIDX of the linked index child.
# mom = one linked IR record. kid = one linked PR record.
flags <- function(hist, idx, mom, roster, kid) {
  out <- rep(NA, 9)
  if (nrow(kid) != 1L) return(out)
  if (isTRUE(kid$HV112 > 0)) {
    other <- filter(roster, HVIDX != kid$HVIDX, HV105 < 18)
    out[7] <- any(other$HV112 == kid$HV112)
  }
  if (nrow(mom) != 1L || sum(hist$BIDX == idx, na.rm=TRUE) != 1L ||
      !isTRUE(nrow(hist) == mom$V201)) return(out)
  out[1:3] <- with(mom, c(V201 >= 2, V218 >= 2, V202 + V203 >= 2))
  age <- hist$B19[hist$BIDX == idx]
  s <- filter(hist, BIDX != idx)
  live <- s$B5 == 1
  home <- live & s$B16 > 0
  out[c(4:6,8,9)] <- c(any(live), any(home), any(home & s$B19 < 216),
    any(live & s$B19 > age),
    any(s$B19 < ${limit * 12}${alive ? " & live" : ""}${res ? " & home" : ""}${older ? " & s$B19 > age" : ""}))
  out
}`}
            />
          </section>
        </>
      )}
    </>
  );
}
function Weights() {
  const { t } = useApp(),
    [a, set] = useState(2),
    [b, change] = useState(5);
  return (
    <section className="card pad stack">
      <h2>
        {t("家庭用电率 · 教学模拟", "Household electricity · simulation")}
      </h2>
      <p>
        {t(
          "两户中只有 A 户通电。改变抽样权重，比较简单比例与加权比例。真实分析还需考虑抽样层和集群。",
          "Only household A has electricity. Change the weights to compare raw and weighted shares. Include strata and clusters for inference.",
        )}
      </p>
      <div className="row">
        <Num label="A · HV005 / 10⁶" min={1} value={a} change={set} />
        <Num label="B · HV005 / 10⁶" min={1} value={b} change={change} />
      </div>
      <h1>50% → {((100 * a) / (a + b)).toFixed(1)}%</h1>
      <Code
        text={`hv005 <- c(${a}, ${b}) * 1e6
weighted.mean(c(1, 0), hv005 / 1e6)`}
      />
    </section>
  );
}
