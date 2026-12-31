import { geoGraticule, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/land-110m.json";
import type { Topology, GeometryCollection } from "topojson-specification";

const project = geoPath(
  geoOrthographic().rotate([-63, -22]).translate([126, 69]).scale(55),
).digits(1);
const world = atlas as unknown as Topology<{ land: GeometryCollection }>;
const land = project(feature(world, world.objects.land));
const grid = project(geoGraticule().step([30, 30])());

// Decorative figures use the chapter colour. Actual survey estimates appear only in the lesson.
function DocumentFigure({ chapter }: { chapter: number }) {
  switch (chapter) {
    case 0:
      return (
        <>
          <rect
            x="13"
            y="13"
            width="28"
            height="4"
            rx="2"
            fill="currentColor"
          />
          {[29, 45, 61].map((y) => (
            <g key={y} transform={`translate(13 ${y})`}>
              <rect
                width="10"
                height="10"
                rx="3"
                fill="currentColor"
                opacity=".18"
              />
              <path
                d="m2 4 3 3 6-7"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
              <path
                d="M17 5h24"
                stroke="currentColor"
                strokeWidth="3"
                opacity=".45"
              />
            </g>
          ))}
        </>
      );
    case 1:
      return (
        <>
          <path
            d="M34 26v14H14v14m20-14v14m0-14h20v14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="22"
            y="12"
            width="24"
            height="16"
            rx="4"
            fill="currentColor"
          />
          {[7, 27, 47].map((x) => (
            <rect
              key={x}
              x={x}
              width="14"
              y="53"
              height="16"
              rx="4"
              fill="currentColor"
              opacity=".65"
            />
          ))}
        </>
      );
    case 2:
      return (
        <>
          {[22, 33, 27, 46].map((h, i) => (
            <rect
              key={i}
              x={10 + i * 13}
              y={71 - h}
              width="9"
              height={h}
              rx="2"
              fill="currentColor"
              opacity={0.28 + 0.2 * i}
            />
          ))}
          <path
            d="M11 39l14-15 13 6 17-18m-9 0h9v9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
          />
        </>
      );
    default:
      return (
        <>
          <path
            d="M13 16h43M13 67h43"
            stroke="currentColor"
            opacity=".32"
            strokeWidth="4"
          />
          <path
            d="M22 33l-10 9 10 9m24-18 10 9-10 9M38 28l-8 28"
            stroke="currentColor"
            strokeWidth="3.5"
            fill="none"
          />
        </>
      );
  }
}

export function LessonArt({ chapter }: { chapter: number }) {
  return (
    <svg
      className="lesson-art"
      aria-hidden="true"
      viewBox="0 0 280 136"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g fill="currentColor">
        <circle cx="126" cy="69" r="69" opacity=".06" />
        <circle cx="126" cy="69" r="55" opacity=".15" />
        <path d={land ?? undefined} opacity=".67" />
      </g>
      <path
        d={grid ?? undefined}
        fill="none"
        stroke="var(--card)"
        strokeWidth=".8"
        opacity=".72"
      />
      <ellipse
        cx="130"
        cy="69"
        rx="116"
        ry="35"
        transform="rotate(-18 130 69)"
        fill="none"
        stroke="currentColor"
        strokeDasharray="3 5"
        opacity=".48"
      />
      <g fill="currentColor">
        <circle cx="37" cy="77" r="4" />
        <circle cx="228" cy="27" r="3" />
        <circle cx="63" cy="26" r="2.5" />
        <circle cx="245" cy="87" r="2" />
      </g>
      <g transform="translate(151 33) rotate(8 34 42)">
        <rect
          width="68"
          height="84"
          x="5"
          y="5"
          rx="9"
          fill="currentColor"
          opacity=".24"
        />
        <rect
          width="68"
          height="84"
          rx="9"
          fill="var(--card)"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <DocumentFigure chapter={chapter} />
      </g>
      <g transform="translate(58 87)">
        <rect width="57" height="34" rx="8" fill="currentColor" />
        <path
          d="M10 23l12-11 10 6L46 8"
          fill="none"
          stroke="var(--card)"
          strokeWidth="2.2"
        />
        <circle cx="46" cy="8" r="3" fill="var(--card)" />
      </g>
    </svg>
  );
}
