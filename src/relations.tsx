import { useApp } from "./ui";
import { units } from "./simulation";
import type { Row } from "./model";
const positions: Record<string, number[]> = {
  HR: [84, 126],
  PR: [304, 43],
  IR: [304, 126],
  MR: [304, 209],
  BR: [544, 43],
  KR: [544, 126],
  CR: [544, 209],
};
const edges = [
  "HR PR",
  "HR IR",
  "HR MR",
  "IR BR",
  "IR KR",
  "PR BR",
  "PR KR",
  "MR CR",
  "IR CR",
];
export function Relations({
  left,
  right,
  tables,
}: {
  left: string;
  right: string;
  tables: Record<string, Row[]>;
}) {
  const { patch, t } = useApp();
  const links =
    edges.some(
      (e) => e.split(" ").includes(left) && e.split(" ").includes(right),
    ) || left === right
      ? edges
      : [...edges, left + " " + right];
  return (
    <div className="scroll">
      <svg
        className="graph"
        viewBox="0 0 630 252"
        aria-label={t(
          "选择任一连线查看连接键",
          "Select a link to inspect keys",
        )}
      >
        {links.map((e, i) => {
          const [a, b] = e.split(" "),
            [x, y] = positions[a],
            [u, v] = positions[b];
          const active = [left, right].includes(a) && [left, right].includes(b);
          const d =
            x === u
              ? `M${x},${y} C${x + 108},${y} ${x + 108},${v} ${u},${v}`
              : `M${x},${y} C${(x + u) / 2},${y} ${(x + u) / 2},${v} ${u},${v}`;
          const select = () => patch({ left: a, right: b, example: "" });
          return (
            <g
              key={i}
              className={active ? "edge active" : "edge"}
              role="button"
              tabIndex={0}
              aria-label={e}
              onClick={select}
              onKeyDown={(k) => k.key === "Enter" && select()}
            >
              <title>
                {a} → {b}
              </title>
              <path d={d} stroke="transparent" strokeWidth="16" />
              <path d={d} strokeWidth={active ? 3.5 : 2} />
            </g>
          );
        })}
        {Object.entries(positions).map(([k, [x, y]]) => {
          const on = [left, right].includes(k);
          const select = () =>
            patch(
              k === left ? { left: right, right: left } : { left, right: k },
            );
          return (
            <g
              key={k}
              role="button"
              tabIndex={0}
              onClick={select}
              onKeyDown={(e) => e.key === "Enter" && select()}
              className="node"
              transform={`translate(${x},${y})`}
            >
              <rect
                x="-67"
                y="-28"
                width="134"
                height="56"
                rx="9"
                stroke={on ? "var(--accent)" : "var(--line)"}
                strokeWidth={on ? 2 : 1}
                fill={on ? "var(--soft)" : "var(--card)"}
              />
              <text
                y="-3"
                textAnchor="middle"
                fill={on ? "var(--link)" : "var(--ink)"}
                fontWeight="650"
              >
                {k} · {tables[k].length}
              </text>
              <text
                y="16"
                textAnchor="middle"
                fontSize="12"
                fill="var(--muted)"
              >
                {t(units[k][0], units[k][1])}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
