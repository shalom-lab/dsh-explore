import { indicatorMatches } from "./topics";
import { useEffect, useState, useRef, useMemo, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard,
  ClipboardList,
  CalendarRange,
  Files,
  Globe2,
  ChartColumnIncreasing,
  GraduationCap,
  Network,
  BookOpen,
  GitMerge,
  FlaskConical,
  Terminal,
  LibraryBig,
  PanelLeft,
  ChevronRight,
  Search,
  Languages,
  Sun,
  Moon,
  X,
  RefreshCw,
  Share2,
  MapPinned,
  Database,
  ChevronDown,
} from "lucide-react";
import { AppContext, Button, Find, Select, type Params } from "./ui";
import { loadDB, type DB, flag } from "./model";
import { Details, Surveys, Timeline, Countries } from "./explore";
import { Dictionary, variables, Resources } from "./learn";
import { findLessons } from "./course";
const Academy = lazy(() => import("./academy"));
import { Structure, Linkage, Cases, FamilyProvider } from "./family";
const Api = lazy(() => import("./research").then((m) => ({ default: m.Api })));
const Coverage = lazy(() =>
  import("./research").then((m) => ({ default: m.Coverage })),
);
const Indicators = lazy(() =>
  import("./research").then((m) => ({ default: m.Indicators })),
);
import "./style.css";
const Overview = lazy(() => import("./overview"));
const nav = [
  ["overview", "全球概览", "Overview", LayoutDashboard, 0],
  ["countries", "国家与地区", "Countries", Globe2, 0],
  ["surveys", "调查浏览器", "Surveys", ClipboardList, 0],
  ["timeline", "调查时间轴", "Survey timeline", CalendarRange, 0],
  ["datasets", "数据文件", "Datasets", Files, 0],
  ["indicators", "公开指标", "Indicators", ChartColumnIncreasing, 0],
  ["academy", "DHS 学院", "DHS Academy", GraduationCap, 1],
  ["structure", "数据结构实验室", "Data structure", Network, 1],
  ["dictionary", "变量字典", "Dictionary", BookOpen, 1],
  ["linkage", "数据关联与合并", "Data linkage", GitMerge, 1],
  ["cases", "研究案例", "Case studies", FlaskConical, 1],
  ["coverage", "数据覆盖分析", "Coverage", MapPinned, 2],
  ["api", "API 实验室", "API playground", Terminal, 2],
  ["resources", "参考资料", "Resources", LibraryBig, 2],
] as const;
function App() {
  const [db, setDB] = useState<DB>(),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [hash, setHash] = useState(location.hash),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [en, lang] = useState(localStorage.lang === "en"),
    [collapsed, collapse] = useState(false),
    [mobile, menu] = useState(false),
    [message, toast] = useState(""),
    [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const t = (a: string, b: string) => (en ? b : a);
  const [page, p] = useMemo(() => {
    const [id, q] = hash.slice(1).split("?");
    return [
      nav.some((a) => a[0] === id) ? id : "overview",
      Object.fromEntries(new URLSearchParams(q)),
    ] as const;
  }, [hash]);
  const active = nav.find((a) => a[0] === page)!;
  const groups = [
    t("数据探索", "Explore"),
    t("学习中心", "Learn"),
    t("研究工具", "Tools"),
  ];
  const go = (id: string, params: Params = {}, replace = false) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => !!v),
    ).toString();
    const next = "#" + id + (qs ? "?" + qs : "");
    if (replace) {
      history.replaceState(null, "", next);
      setHash(next);
    } else location.hash = next;
    menu(false);
    setSearch("");
  };
  const patch = (d: Params) => go(page, { ...p, ...d }, true);
  const open = (type: string, id: string) =>
    go(page, { ...p, panel: type, idPanel: id });
  const reload = async (refresh = false) => {
    setBusy(true);
    fail("");
    try {
      setDB(await loadDB(refresh));
      if (refresh) toast(t("数据已更新", "Catalog updated"));
    } catch (e) {
      fail(String(e));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    reload();
    window.onhashchange = () => setHash(location.hash);
    window.onkeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") {
        setSearch("");
        menu(false);
      }
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
    localStorage.lang = en ? "en" : "zh";
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = t(active[1], active[2]) + " · DHS Explorer";
  }, [dark, en, page]);
  useEffect(() => {
    if (message) {
      const h = setTimeout(() => toast(""), 3000);
      return () => clearTimeout(h);
    }
  }, [message]);
  if (!db)
    return (
      <div className="loader">
        <img width="50" src="./mark.svg" />
        <h2>DHS Explorer</h2>
        {error ? (
          <>
            <p>{error}</p>
            <Button onClick={() => reload()}>{t("重试", "Retry")}</Button>
          </>
        ) : (
          t("正在读取 DHS 目录…", "Loading DHS catalog…")
        )}
      </div>
    );
  const term = search.toLowerCase().trim();
  const results = term
    ? ([
        ...nav
          .filter((a) => a.slice(0, 3).join(" ").toLowerCase().includes(term))
          .map((a) => [t(a[1], a[2]), () => go(a[0])]),
        ...db.countries
          .filter((c) =>
            [c.name, c.zh, c.code, c.iso, c.iso2]
              .join(" ")
              .toLowerCase()
              .includes(term),
          )
          .slice(0, 4)
          .map((c) => [
            flag(c.iso2) + " " + c.name + " · " + c.iso,
            () => open("country", c.code),
          ]),
        ...db.surveys
          .filter((s) =>
            [s.country, s.countryZh, s.id, s.SurveyYearLabel]
              .join(" ")
              .toLowerCase()
              .includes(term),
          )
          .slice(0, 4)
          .map((s) => [s.country + " · " + s.id, () => open("survey", s.id)]),
        ...db.files
          .filter((f) => f.FileName.toLowerCase().includes(term))
          .slice(0, 3)
          .map((f) => [
            f.FileName + " · " + f.SurveyId,
            () => open("file", f.fileId),
          ]),
        ...variables
          .filter((x) =>
            [x.key, x.label, x.zh].join(" ").toLowerCase().includes(term),
          )
          .slice(0, 4)
          .map((x) => [
            x.key + " · " + t(x.zh, x.label),
            () => go("dictionary", { v: x.key }),
          ]),
        ...findLessons(term)
          .slice(0, 3)
          .map(({ i, lesson }) => [
            t("课程", "Lesson") +
              " " +
              String(i + 1).padStart(2, "0") +
              " · " +
              t(lesson[0], lesson[1]),
            () => go("academy", { lesson: String(i) }),
          ]),
        ...db.indicators
          .filter((i) => indicatorMatches(i, term))
          .slice(0, 4)
          .map((i) => [
            i.IndicatorId + " · " + i.Label,
            () => go("indicators", { id: i.IndicatorId }),
          ]),
      ] as [string, () => void][])
    : [];
  const views: Record<string, React.ReactNode> = {
    overview: <Overview />,
    countries: <Countries />,
    surveys: <Surveys />,
    datasets: <Surveys files />,
    timeline: <Timeline />,
    structure: <Structure />,
    cases: <Cases />,
    linkage: <Linkage />,
    dictionary: <Dictionary />,
    academy: <Academy />,
    resources: <Resources />,
    coverage: <Coverage />,
    api: <Api />,
    indicators: <Indicators />,
  };
  return (
    <AppContext.Provider
      value={{ db, page, p, t, en, patch, go, open, toast, dark }}
    >
      <FamilyProvider>
        <div
          className={
            "shell " + (collapsed ? "fold " : "") + (mobile ? "mobile" : "")
          }
        >
          {mobile && (
            <button
              aria-label="Close menu"
              className="shade"
              onClick={() => menu(false)}
            />
          )}
          <aside>
            <button className="brand" onClick={() => go("overview")}>
              <img src="./mark.svg" />
              <span>
                DHS <em>Explorer</em>
              </span>
            </button>
            <nav>
              {groups.map((g, i) => (
                <section key={g}>
                  <div className="group">{g}</div>
                  {nav
                    .filter((x) => x[4] === i)
                    .map(([id, zh, eng, Icon]) => (
                      <button
                        key={id}
                        title={t(zh, eng)}
                        className={page === id ? "active" : ""}
                        onClick={() => go(id)}
                      >
                        <Icon />
                        <span>{t(zh, eng)}</span>
                      </button>
                    ))}
                </section>
              ))}
            </nav>
            <button className="source" onClick={() => go("resources")}>
              <span className="db">
                <Database />
              </span>
              <span>
                <b>The DHS Program</b>
                <small>
                  <i /> API v{db.raw.info[0]?.Value}
                </small>
              </span>
              <ChevronRight className="ml-auto" />
            </button>
          </aside>
          <main>
            <header>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Menu"
                onClick={() =>
                  innerWidth <= 900 ? menu(!mobile) : collapse(!collapsed)
                }
              >
                <PanelLeft />
              </Button>
              <div className="crumb">
                {groups[active[4]]}
                <ChevronRight />
                <b>{t(active[1], active[2])}</b>
              </div>
              <div
                className="search"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setSearch("");
                }}
              >
                <Search />
                <input
                  ref={input}
                  placeholder={t(
                    "搜索国家、调查、变量、指标或课程…",
                    "Search countries, surveys, variables, courses…",
                  )}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") results[0]?.[1]();
                  }}
                />
                <kbd>⌘ K</kbd>
                {term && (
                  <div>
                    {results.map(([label, action], i) => (
                      <button key={i} onClick={action}>
                        {label}
                      </button>
                    ))}
                    {!results.length && <p>{t("没有结果", "No results")}</p>}
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                className="lang"
                onClick={() => lang(!en)}
              >
                <Languages />
                {en ? "EN" : "中文"}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Theme"
                onClick={() => theme(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </Button>
            </header>
            <article>
              <div className="pageTitle">
                <div className="row">
                  <h1>{t(active[1], active[2])}</h1>
                  {!en && <span>{active[2]}</span>}
                </div>
                <div className="row">
                  {page === "overview" ? (
                    <>
                      <small>
                        {t("更新于", "Updated")} {db.updated.slice(0, 10)}
                      </small>
                      <Button
                        size="icon"
                        disabled={busy}
                        title={t("从 DHS 刷新目录", "Refresh from DHS")}
                        onClick={() => reload(true)}
                      >
                        <RefreshCw className={busy ? "animate-spin" : ""} />
                      </Button>
                      <Select
                        value={p.status || ""}
                        options={[
                          ["", t("全部调查", "All surveys")],
                          ["completed", t("已完成调查", "Completed surveys")],
                        ]}
                        change={(status) => patch({ status })}
                      />
                    </>
                  ) : (
                    <Button
                      onClick={async () => {
                        await navigator.clipboard.writeText(location.href);
                        toast(
                          t(
                            "链接已复制，仅包含公开筛选条件",
                            "Public filter link copied",
                          ),
                        );
                      }}
                    >
                      <Share2 />
                      {t("分享", "Share")}
                    </Button>
                  )}
                </div>
              </div>
              {error && (
                <p className="notice">
                  {t(
                    "刷新失败，继续使用本地目录",
                    "Refresh failed, using local data",
                  )}{" "}
                  · {error}
                </p>
              )}
              <Suspense fallback={<div className="empty">Loading…</div>}>
                <div key={page} className="stack page">
                  {views[page]}
                </div>
              </Suspense>
              <footer>
                The DHS Program Indicator Data API · ICF　 /　
                {t("公开元数据与汇总指标", "Public metadata and estimates")}
                　·　
                <button className="link" onClick={() => go("resources")}>
                  {t("数据来源及局限", "Sources & limitations")}
                </button>
              </footer>
            </article>
          </main>
        </div>
        <Dialog.Root
          open={!!p.panel}
          onOpenChange={(v) => !v && patch({ panel: "", idPanel: "" })}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="shade" />
            <Dialog.Content
              key={p.idPanel}
              className="drawer"
              aria-describedby={undefined}
            >
              <div className="cap">
                <Dialog.Title>
                  {
                    (
                      {
                        file: t("文件详情", "Dataset"),
                        survey: t("调查详情", "Survey"),
                        country: t("国家与地区", "Country"),
                        parser: t("文件名解析", "Parse file"),
                      } as Params
                    )[p.panel]
                  }
                </Dialog.Title>
                <Dialog.Close asChild>
                  <Button size="icon" aria-label="Close">
                    <X />
                  </Button>
                </Dialog.Close>
              </div>
              <Details key={p.idPanel} type={p.panel} id={p.idPanel} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        {message && <div className="toast">{message}</div>}
      </FamilyProvider>
    </AppContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
