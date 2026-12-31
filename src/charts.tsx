import { useRef, useEffect } from "react";
import { useApp } from "./ui";
import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([
  BarChart,
  LineChart,
  PieChart,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  CanvasRenderer,
]);
const palette = [
  "#109b88",
  "#5187d9",
  "#efb35c",
  "#8c7dcc",
  "#de8387",
  "#94aec4",
];
export function Chart({
  option,
  click,
  height = 255,
}: {
  option: any;
  click?: (v: any) => void;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null),
    { dark } = useApp();
  useEffect(() => {
    const c = echarts.init(ref.current!);
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(ref.current!);
    c.setOption({
      color: palette,
      textStyle: {
        fontFamily: "Inter, sans-serif",
        color: dark ? "#c9d8e3" : "#657488",
      },
      tooltip: { trigger: "item", renderMode: "richText" },
      ...option,
    });
    if (click) c.on("click", click);
    return () => {
      ro.disconnect();
      c.dispose();
    };
  }, [option, dark]);
  return <div ref={ref} style={{ height, width: "100%" }} />;
}
export function seriesChart(labels: any[], series: any[]) {
  return {
    grid: { left: 44, right: 18, top: 35, bottom: 32 },
    tooltip: { trigger: "axis", renderMode: "richText" },
    legend:
      series.length > 1
        ? { type: "scroll", textStyle: { color: "#8595a9" } }
        : undefined,
    xAxis: {
      type: "category",
      data: labels,
      axisLabel: { hideOverlap: true },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#dce4eb" } },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "#8595a930", type: "dashed" } },
    },
    series,
  };
}
