import { useState } from "react";
import { useApp, Button, Code, Select, Find, Link, Grid } from "./ui";
import { sources, type Row, uniq } from "./model";
import { Fields } from "./explore";
import bd from "./bd.json";
const names: Row = {
  HV001: "抽样集群编号",
  HV002: "家庭编号",
  HV005: "家庭抽样权重（六位小数）",
  HV009: "家庭成员数",
  HV021: "初级抽样单元",
  HV022: "抽样误差计算分层",
  HV023: "抽样设计分层",
  HV024: "地区",
  HV025: "城乡类型",
  HV201: "饮用水来源",
  HV226: "烹饪燃料",
  HV270: "财富指数五分位组",
  HVIDX: "家庭成员行号",
  HV101: "与户主关系",
  HV102: "通常居住在此",
  HV103: "昨夜在此留宿",
  HV104: "家庭成员性别",
  HV105: "年龄（周岁）",
  HV111: "生母是否健在",
  HV112: "生母在家庭名册中的行号",
  HV113: "生父是否健在",
  HV114: "生父在家庭名册中的行号",
  V001: "抽样集群编号",
  V002: "家庭编号",
  V003: "女性受访者行号",
  V005: "女性个体抽样权重",
  V008: "访谈日期（世纪月码）",
  V011: "出生日期（世纪月码）",
  V012: "受访女性周岁",
  V034: "丈夫行号",
  V201: "累计活产子女数",
  V202: "同住儿子数",
  V203: "同住女儿数",
  V204: "在外儿子数",
  V205: "在外女儿数",
  V206: "已故儿子数",
  V207: "已故女儿数",
  V218: "存活子女数",
  BIDX: "出生史逆序号",
  BORD: "活产顺序",
  B0: "多胎中的出生顺位",
  B1: "出生月",
  B2: "出生年",
  B3: "出生日期（世纪月码）",
  B4: "子女性别",
  B5: "是否存活",
  B7: "死亡月龄（含插补）",
  B8: "存活子女当前周岁",
  B9: "子女与谁同住",
  B16: "子女在家庭名册中的行号",
  B19: "自出生以来的月数",
  MV001: "男性访谈集群编号",
  MV002: "男性访谈家庭编号",
  MV003: "男性受访者行号",
  MV012: "受访男性周岁",
};
const codes: Row = {
  HV025: "1 Urban · 2 Rural",
  HV270: "1 Poorest → 5 Richest",
  HV101: "1 Head · 2 Spouse · 3 Child · …",
  HV104: "1 Male · 2 Female",
  B4: "1 Male · 2 Female",
  B0: "0 Singleton · 1, 2, … multiple",
  B1: "1–12",
  B9: "0 Respondent · …",
  BIDX: "1 = most recent",
  BORD: "1 = first birth",
  HV005: "x / 10⁶",
  V005: "x / 10⁶",
};
const extra: Row = {
  MV001: "Cluster number",
  MV002: "Household number",
  MV003: "Respondent's line number",
  MV012: "Man’s current age",
  HV024: "Region",
};
export const variables = Object.keys(names).map((key) => {
  const [actual, file, id] = (bd as Row)[key] || [];
  const group =
    key.startsWith("HV1") || key === "HVIDX"
      ? "PR"
      : key.startsWith("HV")
        ? "HR"
        : key.startsWith("MV")
          ? "MR"
          : key.startsWith("V")
            ? "IR"
            : "BR";
  const kinds: Row = {
    HR: ["HR", "PR"],
    PR: ["PR", "HR"],
    IR: ["IR", "BR", "KR", "CR"],
    MR: ["MR", "CR"],
    BR: ["BR", "KR", "IR"],
  };
  return {
    key,
    zh: names[key],
    label: extra[key] || actual?.replace(/^NA - /, "") || key,
    actual,
    file,
    id,
    group,
    kinds: kinds[group] as string[],
  };
});
export function Dictionary() {
  const { t, p, patch, db } = useApp(),
    survey = p.survey || "BD2017DHS";
  const rows = variables.filter(
    (x) =>
      (!p.kind || x.kinds.includes(p.kind)) &&
      [x.key, x.zh, x.label]
        .join(" ")
        .toLowerCase()
        .includes(p.q?.toLowerCase() || ""),
  );
  const v = rows.find((x) => x.key === p.v) || rows[0],
    k = v?.key || "";
  const unknown = t("待核实", "Unverified");
  const actual = survey === "BD2017DHS" && v?.actual;
  const ages: Row = {
    HR: t("家庭 · 不适用", "Household · all"),
    PR: /^HV11/.test(k)
      ? t(
          "名册儿童，通常 <18 岁，核对问卷",
          "Roster children, typically <18. Verify form",
        )
      : t("家庭名册成员", "Roster members"),
    IR: t("受访女性，通常 15–49 岁", "Eligible women, usually 15–49"),
    MR: t("受访男性，年龄依调查而定", "Eligible men, survey-specific ages"),
    BR: t(
      "活产史，KR 通常限近 60 个月",
      "Live births, KR usually last 60 months",
    ),
  };
  const coding =
    codes[k] ||
    (/^HV10[23]$|^HV11[13]$|^B5$/.test(k)
      ? "0 No · 1 Yes"
      : /V008|V011|B3$/.test(k)
        ? "(year − 1900) × 12 + month"
        : /B16|HV11[24]/.test(k)
          ? t(
              "正行号对应 HVIDX，0 不可连接。核实特殊码。",
              "Positive roster line, never join 0. Verify special codes.",
            )
          : /^V2|HV009/.test(k)
            ? t("非负计数", "Nonnegative count")
            : unknown);
  return (
    <>
      <section className="card pad row">
        <Find
          value={p.q || ""}
          placeholder={t(
            "变量名或含义，例如 HV112",
            "Variable name or keyword",
          )}
          change={(q) => patch({ q, v: "" })}
        />
        <Select
          value={p.kind || ""}
          options={[
            ["", t("所有文件", "All files")],
            ...uniq(variables.flatMap((x) => x.kinds)),
            ...(p.kind && !variables.some((v) => v.kinds.includes(p.kind))
              ? [p.kind]
              : []),
          ]}
          change={(kind) => patch({ kind, v: "" })}
        />
        <Select
          label={t("核对调查", "Verify survey")}
          value={survey}
          options={db.surveys.map((s) => s.id)}
          change={(survey) => patch({ survey })}
        />
        <small>
          {rows.length} / {variables.length}
        </small>
      </section>
      {v ? (
        <div className="split">
          <section className="card pad">
            <Grid
              size={13}
              rows={rows}
              mark={(r) => r.key === k}
              cols={[
                ["key", "Variable", (r) => <b>{r.key}</b>],
                ["zh", t("含义", "Label"), (r) => t(r.zh, r.label)],
                ["group", "File"],
              ]}
              onRow={(r) => patch({ v: r.key })}
            />
          </section>
          <section className="card pad stack">
            <div className="row">
              <h1>{k}</h1>
              {v.kinds.map((x) => (
                <span className="tag" key={x}>
                  {x}
                </span>
              ))}
            </div>
            <h2>
              {t(v.zh + " · ", "")}
              {v.label}
            </h2>
            <Fields
              row={{
                [t("标准参考", "Standard")]: "DHS-7 · " + v.group,
                [t("对象与年龄", "Universe & age")]: ages[v.group],
                [t("变量类型", "Type")]: "Numeric",
                [t("编码示例", "Coding")]: coding,
                [t("缺失值编码", "Missing codes")]: unknown,
                [t("其他阶段", "Other phases")]: unknown,
              }}
            />
            <div className="notice">
              <b>
                {survey} · {t("实际字典", "Survey dictionary")}
              </b>
              <p>{actual ? v.file + " · " + v.id + " · " + actual : unknown}</p>
              {actual?.startsWith("NA") && (
                <p>
                  {t(
                    "该字段带 NA 标记，不能据此判定可用于分析。",
                    "Marked NA. Do not infer usability.",
                  )}
                </p>
              )}
              <p>
                {t("有效观测", "Valid observations")} · {unknown}
              </p>
            </div>
            <p>
              {t(
                "文件标签表示常见关联。宽表可能带成员或出生序号后缀。需在获批文件中核实字段、值标签、跳答与缺失值。",
                "File tags indicate common links. Wide files may add suffixes. Check labels, skips and missingness in authorized data.",
              )}
            </p>
            <div className="row">
              {t("相关变量", "Related")}{" "}
              {variables
                .filter((x) => x.group === v.group && x.key !== k)
                .sort(
                  (a, b) =>
                    Math.abs(variables.indexOf(v) - variables.indexOf(a)) -
                    Math.abs(variables.indexOf(v) - variables.indexOf(b)),
                )
                .slice(0, 5)
                .map((x) => (
                  <Button
                    key={x.key}
                    onClick={() => patch({ v: x.key, q: "", kind: "" })}
                  >
                    {x.key}
                  </Button>
                ))}
            </div>
            <Code
              text={`# ${v.group} · df from an authorized file
names(df) <- toupper(names(df))
stopifnot("${k}" %in% names(df))
attr(df$${k}, "labels")
table(df$${k}, useNA = "always")${k.endsWith("005") ? "\nw <- df$" + k + " / 1e6" : ""}`}
            />
            <div className="row">
              <Link href={sources.manual}>DHS-7 Recode Manual</Link>
              {survey === "BD2017DHS" && (
                <Link href={sources.wb}>World Bank DDI · 3825</Link>
              )}
            </div>
          </section>
        </div>
      ) : (
        <section className="card pad">
          <p>
            {t(
              "当前字典未收录匹配的定义。",
              "No matching definitions in this dictionary.",
            )}
          </p>
          <Button onClick={() => patch({ kind: "", q: "" })}>
            {t("显示全部", "Show all")}
          </Button>
        </section>
      )}
    </>
  );
}
export function Resources() {
  const { db, t } = useApp();
  const names = [
    "DHS API",
    "The DHS Program",
    "Available datasets",
    "Access instructions",
    "File types & names",
    "Guide to DHS Statistics · DHS-8",
    "DHS-7 Recode Manual",
    "rdhs · rOpenSci",
    "Bangladesh 2017–18 · World Bank",
    "Questionnaires",
    "Merging datasets",
    "Sampling methodology",
    "DHS-8 changes",
  ];
  return (
    <>
      <section className="card pad stack">
        <h2>{t("数据来源与使用边界", "Sources & limitations")}</h2>
        <p>
          The DHS Program Indicator Data API, The Demographic and Health Surveys
          (DHS) Program. ICF. Originally funded by the United States Agency for
          International Development (USAID). Available from api.dhsprogram.com.
          [Accessed {db.updated.slice(0, 10)}]
        </p>
        <p>
          {t(
            "调查包含进行中项目和单独列出的地区。地图按可匹配的 ISO3 绘制。文件目录不代表个人权限、变量存在或有效观测。Phase 和 Recode 来自官方数据目录快照，页面刷新只更新 API。家庭实验仅供教学。",
            "Surveys include ongoing projects and separately listed areas. Maps use matched ISO3. File metadata cannot establish permission, variables or observations. Phase and recode are catalog snapshots. Refresh updates the API only. Families are synthetic.",
          )}
        </p>
        <small>Natural Earth · world-atlas / D3 · {db.updated}</small>
      </section>
      <section className="cols3">
        {Object.values(sources).map((href, i) => (
          <div key={href} className="card pad">
            <Link href={href}>{names[i]}</Link>
            <p>
              <small>{new URL(href).host}</small>
            </p>
          </div>
        ))}
      </section>
    </>
  );
}
