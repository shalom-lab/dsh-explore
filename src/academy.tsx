import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Files,
  ChartNoAxesCombined,
  BookOpen,
  Globe2,
  Network,
  ChartColumn,
  CloudDownload,
  Circle,
  CircleCheck,
  Lightbulb,
  ChevronDown,
  GraduationCap,
} from "lucide-react";
import {
  useApp,
  Button,
  Find,
  Link,
  Code,
  Num,
  Tabs,
  Select,
  useData,
  type T,
} from "./ui";
import { sources, fmt, type Row } from "./model";
import { lessons, checks, modules, findLessons } from "./course";
import { initial, simulate, units, keys } from "./simulation";
import { variables } from "./learn";
import { examples } from "./queries.js";
import { LessonArt } from "./LessonArt";
import "./academy.css";

const chapterIcons = [Globe2, Network, ChartColumn, CloudDownload];

const number = (i: number) => String(i + 1).padStart(2, "0");
const labels = [
  ["同一次调查的三类数据", "Three ways to explore one survey"],
  ["孟加拉国的 DHS 调查时间轴", "Bangladesh DHS timeline"],
  ["按研究问题选择调查", "Choose a survey for your question"],
  ["按执行阶段查找调查", "Explore contract phases"],
  ["对照合同阶段和重编码结构", "Compare contract and recode phases"],
  ["从抽样层到受访者", "From strata to respondents"],
  ["一名儿童搬出家庭后", "When a child moves out"],
  ["一行数据代表谁？", "Who does one row represent?"],
  ["读懂变量前缀", "Read variable prefixes"],
  ["还原抽样权重", "Decode a sample weight"],
  ["从分析单位确定连接键", "Choose keys by unit of analysis"],
  ["从申请到使用", "From application to use"],
  ["沿着 SurveyId 查询", "Follow a SurveyId"],
];
function Example({ i }: { i: number }) {
  const { db, t, go, open } = useApp();
  const [n, pick] = useState(0),
    [weight, setWeight] = useState(750000);
  const bd = db.byId.BD2017DHS;
  const { data, error } = useData(
    i === 0 ? "data?indicatorIds=FE_FRTR_W_TFR" : "",
  );
  const switcher = (values: string[]) => (
    <Tabs
      options={values.map((x, j) => [String(j), x])}
      value={String(n)}
      change={(v) => pick(+v)}
    />
  );
  const action = (label: string, fn: () => void) => (
    <button className="link row" onClick={fn}>
      {label}
      <ArrowRight />
    </button>
  );
  const inspect = (title: string, body: string, button: React.ReactNode) => (
    <div className="lesson-demo" aria-live="polite">
      <h3>{title}</h3>
      <p>{body}</p>
      {button}
    </div>
  );
  if (i === 0) {
    if (!bd)
      return (
        <Button onClick={() => go("surveys")}>
          {t("打开调查目录", "Open surveys")}
        </Button>
      );
    const f = bd.files.find(
      (x) => x.kind === "PR" && x.format.startsWith("Stata"),
    );
    const value = data?.Data.find(
      (x: Row) => x.SurveyId === bd.id && x.IsTotal === 1,
    )?.Value;
    const tiles = [
      {
        icon: ClipboardList,
        label: t("调查信息", "Survey"),
        sub: "Survey ID",
        value: bd.id,
      },
      {
        icon: Files,
        label: t("数据文件", "Datasets"),
        sub: t("目录记录", "File listings"),
        value: fmt(bd.files.length),
      },
      {
        icon: ChartNoAxesCombined,
        label: t("公开指标", "Indicators"),
        sub: t("全国总和生育率", "National TFR"),
        value: value ?? (error || data ? "—" : "…"),
      },
    ];
    return (
      <>
        <div className="lesson-tiles">
          {tiles.map(({ icon: Icon, label, sub, value }, j) => (
            <button key={j} aria-pressed={n === j} onClick={() => pick(j)}>
              <span className="row">
                <span className="tile-symbol">
                  <Icon />
                </span>
                {label}
                {n === j ? (
                  <CircleCheck className="tile-radio" />
                ) : (
                  <Circle className="tile-radio" />
                )}
              </span>
              <strong>{value}</strong>
              <small>{sub}</small>
            </button>
          ))}
        </div>
        {n === 0
          ? inspect(
              t("调查覆盖了谁？", "Who was interviewed?"),
              t(
                `孟加拉国 ${bd.SurveyYearLabel} 年 DHS 记录了 ${fmt(bd.NumberofHouseholds)} 户家庭和 ${fmt(bd.NumberOfWomen)} 名受访女性。调查编号可以把这一轮的文件、报告和指标关联起来。`,
                `Bangladesh DHS ${bd.SurveyYearLabel} reports ${fmt(bd.NumberofHouseholds)} households and ${fmt(bd.NumberOfWomen)} women. Its SurveyId connects files, reports and indicators.`,
              ),
              action(t("查看这次调查", "View survey"), () =>
                open("survey", bd.id),
              ),
            )
          : n === 1
            ? inspect(
                t(
                  "哪份文件记录了家庭成员？",
                  "Which file records household members?",
                ),
                t(
                  `PR 文件按名册成员展开。目录中的 ${f?.FileName ?? "PR"} 是 Stata 文件的元信息。下载个体记录需要另行申请。`,
                  `PR has one row per roster member. The catalog describes ${f?.FileName ?? "PR"}. Access to individual records requires authorization.`,
                ),
                action(t("查看 PR 文件", "Inspect PR file"), () =>
                  f ? open("file", f.fileId) : go("datasets", { q: bd.id }),
                ),
              )
            : inspect(
                t("如何理解总和生育率？", "How do I interpret TFR?"),
                t(
                  "这里展示调查前 3 年的全国估计。它描述一名女性若一生经历该时期的各年龄别生育率，预计会生育的子女数。",
                  "This national estimate uses the three years before interview. It describes births per woman if she experienced those age-specific rates throughout her reproductive years.",
                ),
                action(t("查看历年生育率", "Explore fertility trends"), () =>
                  go("indicators", {
                    id: "FE_FRTR_W_TFR",
                    countries: "BD",
                    view: "trend",
                  }),
                ),
              )}
      </>
    );
  }
  if (i === 1) {
    const options = db.byCode.BD.surveys
      .filter((x) => x.type === "DHS")
      .sort((a, b) => b.year - a.year);
    const s = options[n] || options[0];
    return (
      <>
        {switcher(options.map((x) => x.SurveyYearLabel))}
        {inspect(
          s.id,
          `${t("实地调查", "Fieldwork")}　${s.FieldworkStart} → ${s.FieldworkEnd}　·　SurveyYear = ${s.year}`,
          action(t("在时间轴中定位", "Locate on timeline"), () =>
            go("timeline", {
              countries: "BD",
              types: "DHS",
              year: String(s.year),
            }),
          ),
        )}
      </>
    );
  }
  if (i === 2 || i === 3) {
    const types = ["DHS", "MIS", "AIS", "SPA"];
    const items =
      i === 2
        ? types
        : [
            "DHS-I",
            "DHS-II",
            "DHS-III",
            "DHS-IV",
            "DHS-V",
            "DHS-VI",
            "DHS-7",
            "DHS-8",
            "DHS-9",
          ];
    const desc = [
      ["人口、家庭与健康", "Demographic and Health Survey"],
      ["疟疾防控与感染", "Malaria Indicator Survey"],
      ["HIV 知识、行为与检测", "AIDS Indicator Survey"],
      ["卫生机构服务能力", "Service Provision Assessment"],
    ];
    const field = i === 2 ? "type" : "phase",
      ss = db.surveys.filter((s) => s[field] === items[n]);
    return (
      <>
        {switcher(items)}
        {inspect(
          i === 2 ? t(desc[n][0], desc[n][1]) : items[n],
          ss.length
            ? t(
                `当前目录中有 ${ss.length} 次调查，涉及 ${new Set(ss.map((s) => s.code)).size} 个国家及地区。各轮次的调查对象和问卷请以报告为准。`,
                `${ss.length} surveys across ${new Set(ss.map((s) => s.code)).size} countries and areas. Check the questionnaire for each round.`,
              )
            : t("当前无匹配调查", "No surveys in this selection"),
          action(t("浏览匹配调查", "Browse matching surveys"), () =>
            go("surveys", { [i === 2 ? "types" : "phase"]: items[n] }),
          ),
        )}
      </>
    );
  }
  if (i === 4) {
    const samples = db.surveys.filter(
      (s) =>
        s.phase !== s.recode &&
        s.recode.startsWith("DHS") &&
        s.phase.startsWith("DHS"),
    );
    const s = samples[n] || bd;
    return (
      <>
        <Select
          label={t("对照案例", "Compare")}
          options={samples.map((v, j) => [String(j), v.id])}
          value={String(n)}
          change={(v) => pick(+v)}
        />
        {inspect(
          s.country + " · " + s.SurveyYearLabel,
          `Contract Phase　${s.phase}　　 Recode　${s.recode}`,
          action(t("查看官方目录字段", "Inspect catalog fields"), () =>
            open("survey", s.id),
          ),
        )}
      </>
    );
  }
  if (i === 5 || i === 8) {
    const items =
      i === 5
        ? ["HV022", "HV021", "HV002", "HVIDX"]
        : ["HV105", "V012", "B8", "HV112"];
    const v = variables.find((v) => v.key === items[n])!;
    return (
      <>
        {switcher(items)}
        {inspect(
          v.key + " · " + t(v.zh, v.label),
          v.group + "　/　" + v.label,
          action(t("核对调查字典", "Check survey dictionary"), () =>
            go("dictionary", { v: v.key }),
          ),
        )}
      </>
    );
  }
  if (i === 6 || i === 7) {
    const tables = simulate(
      initial.map((x) =>
        i === 6 && n === 1 && x.id === 4 ? { ...x, home: false } : x,
      ),
    );
    const kind = i === 6 ? "PR" : Object.keys(units)[n];
    return (
      <>
        <small>
          {t("教学模拟 · 2019 年虚拟家庭", "Simulation · 2019 household")}
        </small>
        {switcher(
          i === 6
            ? [
                t("女儿同住", "Daughter at home"),
                t("女儿搬出", "Daughter moved out"),
              ]
            : Object.keys(units),
        )}
        {inspect(
          i === 6
            ? `PR · ${tables.PR.length}　 BR · ${tables.BR.length}`
            : `${kind} · ${tables[kind].length} ${t("行", "rows")}`,
          i === 6
            ? t(
                "搬出后，女儿离开当前名册。母亲的活产史仍然包括她，因此 BR 行数不变。",
                "When the daughter leaves the roster, her birth remains in the mother’s history. BR is unchanged.",
              )
            : t(
                `每行代表一个分析单位（${units[kind][0]}）。下方列出本例部分字段。`,
                `One row per ${units[kind][1].toLowerCase()}. Example fields follow.`,
              ) +
                " " +
                (i === 7
                  ? Object.keys(tables[kind][0])
                      .filter((k) => !k.startsWith("_"))
                      .slice(1, 6)
                      .join(" · ")
                  : ""),
          action(t("编辑虚拟家庭", "Edit household"), () =>
            go("structure", { kind }),
          ),
        )}
      </>
    );
  }
  if (i === 9)
    return (
      <>
        <div className="row">
          <Num label="V005" value={weight} change={setWeight} max={99999999} />
          <b>÷ 1,000,000 = {weight / 1e6}</b>
        </div>
        <Code
          text={
            "# Verify strata in the survey report first\nir$w <- ir$v005 / 1e6\nd <- survey::svydesign(ids=~v021, strata=~v022, weights=~w, data=ir, nest=TRUE)\nsurvey::svymean(~v012, d, na.rm=TRUE)"
          }
        />
        {action(t("试算家庭加权比例", "Try household weighting"), () =>
          go("cases", { case: "weights" }),
        )}
      </>
    );
  if (i === 10) {
    const paths = ["IR → BR", "PR → BR", "HR → PR", "IR → MR"],
      [left, right] = paths[n].split(" → "),
      [a, b] = keys(left, right);
    return (
      <>
        {switcher(paths)}
        {inspect(
          t("连接键", "Join keys"),
          a.map((k, j) => (k === b[j] ? k : k + " ↔ " + b[j])).join("　·　"),
          action(t("检查匹配结果和 R 代码", "Inspect matches and R code"), () =>
            go("linkage", { left, right }),
          ),
        )}
      </>
    );
  }
  if (i === 11) {
    const steps = [
      ["注册研究项目", "Register project"],
      ["选择国家与数据", "Select data"],
      ["审核与下载", "Approval"],
      ["规范使用", "Use securely"],
    ];
    const notes = [
      [
        "说明研究问题、方法与研究团队。",
        "Describe the question, methods and research team.",
      ],
      [
        "核查国家、调查年份与所需文件。GPS、HIV 等可能需要单独审批。",
        "Check country, year and files. GPS and HIV may need separate approval.",
      ],
      [
        "以项目实际获批范围为准，检查数据版本和随附说明。",
        "Stay within approved scope and check version and accompanying notes.",
      ],
      [
        "按许可保存、分析和引用数据，不向他人分发受限文件。",
        "Follow terms for storage, analysis and citation. Do not redistribute restricted files.",
      ],
    ];
    return (
      <>
        {switcher(steps.map(([a, b]) => t(a, b)))}
        {inspect(
          t(...(steps[n] as [string, string])),
          t(...(notes[n] as [string, string])),
          <Link href={sources.apply}>
            {t("官方申请流程", "Official instructions")}
          </Link>,
        )}
      </>
    );
  }
  const queries = [
    examples.bd,
    examples.survey,
    examples.files,
    examples.list,
    examples.comparison,
  ];
  return (
    <>
      {switcher(["surveys / BD", "SurveyId", "datasets", "indicators", "data"])}
      {inspect(
        "GET",
        queries[n],
        action(t("运行示例查询", "Open request"), () =>
          go("api", { query: queries[n] }),
        ),
      )}
    </>
  );
}

const storageKey = "dhs-academy-checks-v1";
export default function Academy() {
  const { p, t, go, en } = useApp();
  const i = Number.isInteger(+p.lesson) && lessons[+p.lesson] ? +p.lesson : 0;
  const lesson = lessons[i];
  const [search, setSearch] = useState(""),
    [menu, toggle] = useState(false),
    [attempt, setAttempt] = useState<Record<number, number>>({});
  const [done, mark] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved)
        ? saved.filter((x) => Number.isInteger(x) && lessons[x])
        : [];
    } catch {
      return [];
    }
  });
  const module = modules.find(([a, b]) => a <= i && i < b)!;
  const chapter = modules.indexOf(module);
  const choose = (j: number) => {
    go("academy", { lesson: String(j) });
    toggle(false);
    setSearch("");
  };
  const answers = checks[i],
    correct = answers[4],
    picked = attempt[i] ?? (done.includes(i) ? correct : undefined);
  const found = findLessons(search);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [i]);
  const courseList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = courseList.current;
    if (!list) return;
    const reveal = () => {
      if (!list.clientHeight || search) return;
      const active = list
        .querySelector('[aria-current="step"]')
        ?.getBoundingClientRect();
      if (!active) return;
      const { top, bottom } = list.getBoundingClientRect();
      if (active.top < top || active.bottom > bottom) {
        list.scrollTop +=
          active.top - top - (list.clientHeight - active.height) / 2;
      }
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    reveal();
    return () => observer.disconnect();
  }, [i, search, menu, en]);
  const answer = (choice: number) => {
    setAttempt({ ...attempt, [i]: choice });
    if (choice === correct && !done.includes(i)) {
      const next = [...done, i];
      mark(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
    }
  };
  return (
    <div className="academy">
      <section className={"card curriculum " + (menu ? "expanded" : "")}>
        <div className="course-level">
          <div className="cap">
            <h2 className="row">
              <BookOpen />
              {t("课程目录", "Lessons")}
            </h2>
            <small>
              {t("已掌握", "Passed")} {done.length} / {lessons.length}
            </small>
          </div>
          <progress
            max={lessons.length}
            value={done.length}
            aria-label={t("学习进度", "Progress")}
          />
          <button
            className="chapter-menu"
            onClick={() => toggle(!menu)}
            aria-expanded={menu}
          >
            {number(i)}　{t(lesson[0], lesson[1])}
            <ChevronDown />
          </button>
        </div>
        <div className="course-search">
          <Find
            value={search}
            change={setSearch}
            placeholder={t(
              "搜索课程、变量或关键词",
              "Search lessons and variables",
            )}
          />
        </div>
        <div className="course-list" ref={courseList}>
          {!found.length && (
            <div className="empty">
              {t("没有匹配章节", "No matching lessons")}
              <Button onClick={() => setSearch("")}>
                {t("显示全部", "Show all")}
              </Button>
            </div>
          )}
          {modules.map(([a, b, title, en], index) => {
            const Icon = chapterIcons[index];
            const group = found.filter((x) => x.i >= a && x.i < b);
            if (!group.length) return null;
            return (
              <section key={title} data-chapter={index}>
                <h3 className="row">
                  <Icon />
                  {t(title, en)}
                </h3>
                {group.map(({ lesson: l, i: j }) => (
                  <button
                    className="course-entry"
                    aria-current={j === i ? "step" : undefined}
                    onClick={() => choose(j)}
                    key={j}
                  >
                    <span>{number(j)}</span>
                    {t(l[0], l[1])}
                    {done.includes(j) ? (
                      <CheckCircle2 aria-label={t("已掌握", "Passed")} />
                    ) : j === i ? (
                      <ChevronRight />
                    ) : null}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      </section>
      <div className="stack">
        <section className="card lesson">
          <div className="lesson-heading" data-chapter={chapter}>
            <div>
              <div className="lesson-kicker">
                <span>{t(module[2], module[3])}</span>
                {t(`第 ${number(i)} 节`, `Lesson ${number(i)}`)} /{" "}
                {lessons.length}
              </div>
              <h2>{t(lesson[0], lesson[1])}</h2>
              {!en && <div className="lesson-en">{lesson[1]}</div>}
            </div>
            <LessonArt chapter={chapter} />
          </div>
          {i === 0 && (
            <p>
              {t(
                "人口与健康调查项目（DHS）在多个国家开展标准化抽样调查，涵盖生育、死亡、营养、妇幼健康和家庭生活条件。",
                "The Demographic and Health Surveys Program runs standardized sample surveys on fertility, mortality, nutrition, maternal and child health, and household conditions.",
              )}
            </p>
          )}
          {i !== 0 && <p>{t(lesson[2], lesson[3])}</p>}
          <section className="lab-example stack">
            <div className="cap exercise-title">
              <h3 className="row">
                <Lightbulb />
                {t(labels[i][0], labels[i][1])}
              </h3>
              <Link href={sources[lesson[4] as keyof typeof sources]}>
                {t("官方参考", "Official source")}
              </Link>
            </div>
            {i === 0 && (
              <p className="exercise-hint">
                {t(
                  "点击下方选项，查看孟加拉国 2017–18 年调查的不同信息。",
                  "Select an option to explore the 2017–18 Bangladesh survey.",
                )}
              </p>
            )}
            <Example i={i} key={i} />
          </section>
        </section>
        <section className="card quickcheck">
          <div className="row">
            <GraduationCap />
            <b>{t("随堂自测", "Quick check")}</b>
            <small>
              {done.includes(i) ? (
                <span className="passed">
                  <CheckCircle2 />
                  {t("本节已掌握", "Lesson passed")}
                </span>
              ) : (
                t(
                  "答对后自动保存本节进度",
                  "Correct answers save progress locally",
                )
              )}
            </small>
          </div>
          <h3>{t(answers[0], answers[1])}</h3>
          <div className="quiz-options">
            {t(answers[2], answers[3])
              .split("|")
              .map((text, j) => (
                <button
                  key={j}
                  aria-pressed={picked === j}
                  className={
                    picked === j ? (correct === j ? "right" : "wrong") : ""
                  }
                  onClick={() => answer(j)}
                >
                  <span>{"ABC"[j]}</span>
                  {text}
                </button>
              ))}
          </div>
          {picked != null && (
            <p
              role="status"
              className={picked === correct ? "notice" : "retry"}
            >
              {picked === correct
                ? t("回答正确。", "Correct. ")
                : t("再想一想。", "Try again. ")}
              {t(answers[5], answers[6])}
            </p>
          )}
        </section>
        <div className="cap">
          <Button disabled={!i} onClick={() => choose(i - 1)}>
            <ArrowLeft />
            {t("上一节", "Previous")}
          </Button>
          {i < lessons.length - 1 ? (
            <Button variant="default" onClick={() => choose(i + 1)}>
              {t("下一节", "Next")} · {t(lessons[i + 1][0], lessons[i + 1][1])}
              <ArrowRight />
            </Button>
          ) : (
            <Button
              variant="default"
              onClick={() =>
                choose(
                  Math.max(
                    0,
                    lessons.findIndex((_, j) => !done.includes(j)),
                  ),
                )
              }
            >
              {done.length === lessons.length
                ? t("回到第一节", "Back to start")
                : t("继续未完成章节", "Resume unfinished lessons")}
              <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
