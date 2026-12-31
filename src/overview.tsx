import { useEffect, useRef, useState, useMemo } from "react";
import { feature } from "topojson-client";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import iso from "i18n-iso-countries";
import world from "world-atlas/countries-50m.json";
import { Chart, seriesChart } from "./charts";
import {
  Globe2,
  ClipboardList,
  CalendarDays,
  Files,
  ChartNoAxesCombined,
  Plus,
  Minus,
  Maximize,
  ArrowUpRight,
  ArrowRight,
} from "lucide-react";
import { useApp, Tabs, Button } from "./ui";
import { flag, fmt, type Row, type Country } from "./model";
const features = (
  feature(world as any, world.objects.countries as any) as any
).features.filter((x: any) => x.id !== "010");
const path = geoPath(
  geoNaturalEarth1().fitSize([940, 445], {
    type: "FeatureCollection",
    features,
  }),
).digits(1);
const shapes = features.map((x: any) => ({
  iso: iso.numericToAlpha3(x.id || "000"),
  d: path(x),
  name: x.properties.name,
}));
const ramp = ["#cbf0e6", "#91ddcc", "#54c0ae", "#20a391", "#087e74", "#075953"];
export function WorldMap({
  values,
  mode = "value",
  onPick,
}: {
  values: Record<string, number>;
  mode?: string;
  onPick?: (c: Country) => void;
}) {
  const { db, open, t } = useApp(),
    [zoom, z] = useState(1),
    [pos, move] = useState([0, 0]),
    [tip, setTip] = useState<any>();
  const drag = useRef<number[]>([]),
    moved = useRef(false);
  const scale = (v: number) =>
    mode === "count"
      ? [1, 3, 5, 7, 9, 11]
      : mode === "recent"
        ? [1980, 2000, 2010, 2015, 2020, 2025]
        : Array.from(
            { length: 6 },
            (_, i) =>
              Math.min(...Object.values(values)) +
              (i * (v - Math.min(...Object.values(values)))) / 6,
          );
  const stops = scale(Math.max(...Object.values(values)));
  const fill = (v: number) =>
    v == null
      ? "var(--land)"
      : ramp[
          Math.max(
            0,
            stops.findLastIndex((x) => v >= x),
          )
        ];
  const byISO = Object.fromEntries(
    db.countries.filter((c) => c.iso).map((c) => [c.iso, c]),
  );
  function reset() {
    z(1);
    move([0, 0]);
  }
  return (
    <div className="mapbox">
      <div className="zoom">
        <button
          aria-label="Zoom in"
          onClick={() => z(Math.min(zoom * 1.4, 10))}
        >
          <Plus />
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => (zoom < 1.5 ? reset() : z(zoom / 1.4))}
        >
          <Minus />
        </button>
        <button aria-label="Reset map" onClick={reset}>
          <Maximize />
        </button>
      </div>
      <svg
        viewBox="0 0 940 445"
        className="world"
        style={{ touchAction: zoom > 1 ? "none" : "pan-y" }}
        onPointerDown={(e) => {
          moved.current = false;
          drag.current = [e.clientX, e.clientY, ...pos];
        }}
        onPointerUp={() => (drag.current = [])}
        onPointerLeave={() => {
          drag.current = [];
          setTip(null);
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect(),
            [x, y, a, b] = drag.current;
          if (zoom > 1 && x != null && e.buttons) {
            moved.current = true;
            move([
              a + ((e.clientX - x) * 940) / rect.width,
              b + ((e.clientY - y) * 445) / rect.height,
            ]);
            setTip(null);
            return;
          }
          const code = (e.target as SVGPathElement).dataset.country;
          setTip(
            code
              ? {
                  x: Math.min(e.clientX - rect.left + 10, rect.width - 170),
                  y: e.clientY - rect.top,
                  code,
                }
              : null,
          );
        }}
      >
        <g
          transform={`translate(${470 + pos[0]} ${222 + pos[1]}) scale(${zoom}) translate(-470 -222)`}
        >
          {shapes.map((s: any, i: number) => {
            const c = byISO[s.iso];
            return (
              <path
                key={i}
                d={s.d}
                data-country={c?.code}
                aria-label={c?.name}
                fill={fill(values[c?.code])}
                stroke="var(--card)"
                strokeWidth={0.8 / zoom}
                onClick={() => {
                  if (c && !moved.current)
                    onPick ? onPick(c) : open("country", c.code);
                }}
              />
            );
          })}
        </g>
      </svg>
      {tip && (
        <div className="maptip" style={{ left: tip.x, top: tip.y }}>
          {db.byCode[tip.code].name} · {values[tip.code] ?? "—"}
        </div>
      )}
      <div className="legend">
        {stops.map((v, i) => (
          <span key={i}>
            <i style={{ background: ramp[i] }} />
            {mode === "count"
              ? i === 5
                ? "11+"
                : v + "–" + (v + 1)
              : mode === "recent"
                ? i === 0
                  ? "<2000"
                  : v + "+"
                : Number(v.toPrecision(3)) + "+"}
          </span>
        ))}
        <span>
          <i style={{ background: "var(--land)" }} />
          {t("无数据", "No data")}
        </span>
      </div>
    </div>
  );
}
export default function Overview() {
  const { db, p, patch, go, open, t } = useApp(),
    mode = p.metric || "count",
    done = p.status === "completed";
  const surveys = db.surveys.filter(
    (s) => !done || s.SurveyStatus === "Completed",
  );
  const years = [...new Set(surveys.map((s) => s.year))].sort();
  const ranked = db.countries
    .map((c) => ({
      ...c,
      surveys: c.surveys.filter((s) => !done || s.SurveyStatus === "Completed"),
    }))
    .filter((c) => c.surveys.length)
    .map((c) => ({
      ...c,
      value:
        mode === "count"
          ? c.surveys.length
          : Math.max(...c.surveys.map((s) => s.year)),
    }))
    .sort((a, b) => b.value - a.value);
  const stats: [any, string, string, string, string][] = [
    [
      Globe2,
      t("覆盖国家及地区", "Countries & areas"),
      fmt(ranked.length),
      "#0a9285",
      "countries",
    ],
    [
      ClipboardList,
      t("调查总数", "Surveys"),
      fmt(surveys.length),
      "#417bd8",
      "surveys",
    ],
    [
      CalendarDays,
      t("调查年份", "Survey years"),
      years[0] + "–" + years.at(-1),
      "#8165c8",
      "timeline",
    ],
    [
      Files,
      t("数据文件", "Dataset files"),
      fmt(surveys.reduce((n, s) => n + s.files.length, 0)),
      "#dc8c30",
      "datasets",
    ],
    [
      ChartNoAxesCombined,
      t("指标目录", "Indicators"),
      fmt(db.indicators.length),
      "#078cae",
      "indicators",
    ],
  ];
  const distribution = (k: string) =>
    Object.entries(
      surveys.reduce((r: Row, s) => {
        r[s[k]] = (r[s[k]] || 0) + 1;
        return r;
      }, {}),
    )
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  const types = distribution("type"),
    phases = distribution("phase");
  const trend = seriesChart(years, [
    {
      type: "bar",
      itemStyle: { borderRadius: [3, 3, 0, 0] },
      barMaxWidth: 18,
      data: years.map((y) => surveys.filter((s) => s.year === y).length),
    },
  ]);
  return (
    <>
      <section className="metrics">
        {stats.map(([Icon, title, v, color, dest]) => (
          <button
            key={dest}
            onClick={() =>
              go(
                dest,
                done && dest !== "indicators" ? { status: "completed" } : {},
              )
            }
          >
            <div className="row">
              <span style={{ color, background: color + "15" }}>
                <Icon />
              </span>
              {title}
            </div>
            <strong>{v}</strong>
          </button>
        ))}
      </section>
      <div className="overviewGrid">
        <section className="card mapcard">
          <div className="cap">
            <h2>{t("全球调查分布", "Global survey coverage")}</h2>
            <Tabs
              options={[
                ["count", t("调查次数", "Survey count")],
                ["recent", t("最近调查年份", "Latest year")],
              ]}
              value={mode}
              change={(metric) => patch({ metric })}
            />
          </div>
          <WorldMap
            mode={mode}
            values={Object.fromEntries(ranked.map((c) => [c.code, c.value]))}
          />
        </section>
        <section className="card ranks">
          <div className="cap">
            <h2>
              {mode === "count"
                ? t("调查次数排名", "Most surveys")
                : t("最近调查", "Latest surveys")}
            </h2>
            <button className="link row" onClick={() => go("countries", p)}>
              {t("查看全部", "View all")}
              <ArrowRight />
            </button>
          </div>
          <div className="ranklist">
            {ranked.slice(0, 8).map((c, i) => (
              <button key={c.code} onClick={() => open("country", c.code)}>
                <small>{i + 1}</small>
                <span className="flag">{flag(c.iso2)}</span>
                <span className="truncate">{c.name}</span>
                <span className="track">
                  <i
                    style={{
                      width:
                        (mode === "count"
                          ? c.value / ranked[0].value
                          : (c.value - years[0]) /
                            (ranked[0].value - years[0])) *
                          100 +
                        "%",
                    }}
                  />
                </span>
                <b>{c.value}</b>
              </button>
            ))}
          </div>
        </section>
      </div>
      <div className="charts">
        <section className="card">
          <div className="cap">
            <h2>{t("历年调查趋势", "Surveys by year")}</h2>
            <Button size="icon" variant="ghost" onClick={() => go("timeline")}>
              <ArrowUpRight />
            </Button>
          </div>
          <Chart
            option={trend}
            click={(e) =>
              go("surveys", {
                from: e.name,
                to: e.name,
                status: p.status || "",
              })
            }
          />
        </section>
        <section className="card">
          <div className="cap">
            <h2>{t("调查类型分布", "Survey types")}</h2>
          </div>
          <Chart
            option={{
              legend: {
                orient: "vertical",
                right: "5%",
                top: "middle",
                icon: "circle",
                itemWidth: 9,
                itemGap: 14,
                textStyle: { color: "#8091a4" },
                formatter: (v: string) =>
                  v + "   " + types.find((x) => x.name === v)?.value,
              },
              series: [
                {
                  type: "pie",
                  center: ["32%", "49%"],
                  radius: ["42%", "65%"],
                  itemStyle: {
                    borderWidth: 2,
                    borderColor: "transparent",
                    borderRadius: 3,
                  },
                  label: { show: false },
                  data: types,
                },
              ],
            }}
            click={(e) =>
              go("surveys", { types: e.name, status: p.status || "" })
            }
          />
        </section>
        <section className="card">
          <div className="cap">
            <h2>{t("调查阶段分布", "Survey phases")}</h2>
          </div>
          <Chart
            option={{
              ...seriesChart(
                phases.map((x) => x.name),
                [
                  {
                    type: "bar",
                    itemStyle: { color: "#5589d3", borderRadius: [0, 3, 3, 0] },
                    data: phases.map((x) => x.value),
                  },
                ],
              ),
              grid: { left: 65, top: 8, right: 27, bottom: 28 },
              xAxis: { type: "value", splitLine: { show: false } },
              yAxis: {
                type: "category",
                inverse: true,
                data: phases.map((x) => x.name),
                axisLabel: { interval: 0 },
              },
            }}
            click={(e) =>
              go("surveys", { phase: e.name, status: p.status || "" })
            }
          />
        </section>
      </div>
    </>
  );
}
