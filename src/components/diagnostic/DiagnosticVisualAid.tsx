"use client";

import type { VisualAid } from "@/lib/diagnostic/types";

interface DiagnosticVisualAidProps {
  visualAid: VisualAid;
}

/**
 * Clean, single-concept diagram: regular hexagon ABCDEF inscribed in a circle
 * with centre O, dashed radii OA–OF, and 6 equal central angles sharing 360°.
 * No irrelevant shape comparisons and zero answer leak (never writes 60°).
 */
function HexagonSectorsSvg() {
  const cx = 135;
  const cy = 100;
  const r = 68;
  const labelR = 82;
  const labels = ["A", "B", "C", "D", "E", "F"];

  const vertices = labels.map((label, i) => {
    const angle = ((i * 60 - 90) * Math.PI) / 180;
    return {
      label,
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      lx: cx + labelR * Math.cos(angle),
      ly: cy + labelR * Math.sin(angle),
    };
  });

  // Highlight one sector (AOB) gently to illustrate "one side subtends one angle at O".
  const a = vertices[0];
  const b = vertices[1];

  return (
    <svg
      viewBox="0 0 270 205"
      className="w-full max-w-[270px] h-auto mx-auto"
      role="img"
      aria-label="Regular hexagon ABCDEF inscribed in a circle with centre O and six radii dividing the full 360 degrees around O into 6 equal central angles"
    >
      {/* Circle */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#f8fafc"
        stroke="#475569"
        strokeWidth="1.75"
      />

      {/* Highlighted single central sector OAB */}
      <path
        d={`M ${cx} ${cy} L ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)} Z`}
        fill="#dbeafe"
        fillOpacity="0.9"
      />

      {/* Hexagon perimeter */}
      <polygon
        points={vertices
          .map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke="#1865f2"
        strokeWidth="2"
      />

      {/* 6 equal radii from centre O to vertices A-F */}
      {vertices.map((v) => (
        <line
          key={v.label}
          x1={cx}
          y1={cy}
          x2={v.x.toFixed(1)}
          y2={v.y.toFixed(1)}
          stroke="#1d4ed8"
          strokeWidth="1.35"
          strokeDasharray="4 3"
        />
      ))}

      {/* Vertex dots & labels */}
      {vertices.map((v) => (
        <g key={`pt-${v.label}`}>
          <circle cx={v.x.toFixed(1)} cy={v.y.toFixed(1)} r="3" fill="#1865f2" />
          <text
            x={v.lx.toFixed(1)}
            y={(v.ly + 4).toFixed(1)}
            textAnchor="middle"
            className="fill-[#21242c] text-[11px] font-semibold"
          >
            {v.label}
          </text>
        </g>
      ))}

      {/* Centre O */}
      <circle cx={cx} cy={cy} r="3.5" fill="#1e293b" />
      <text
        x={cx - 11}
        y={cy + 4}
        textAnchor="middle"
        className="fill-[#1e293b] text-[11px] font-bold italic"
      >
        O
      </text>

      {/* One unknown angle marker */}
      <text
        x={cx + 12}
        y={cy - 18}
        textAnchor="middle"
        className="fill-[#1d4ed8] text-[11px] font-bold"
      >
        ?
      </text>

      {/* Concept anchor label */}
      <text
        x={cx}
        y="196"
        textAnchor="middle"
        className="fill-[#334155] text-[10.5px] font-semibold"
      >
        6 equal central angles share 360° around O
      </text>
    </svg>
  );
}

/**
 * Accurately labeled same-circle comparison showing chord AB subtending larger
 * ∠AOB and chord CD subtending smaller ∠COD.
 */
function ChordAngleCompareSvg() {
  return (
    <svg
      viewBox="0 0 280 175"
      className="w-full max-w-sm h-auto mx-auto"
      role="img"
      aria-label="Two chords in the same circle with centre O: chord AB subtends a larger central angle AOB, and chord CD subtends a smaller central angle COD"
    >
      {/* Left: Smaller ∠COD -> shorter chord CD */}
      <g>
        <circle cx="72" cy="82" r="50" fill="#f8fafc" stroke="#475569" strokeWidth="1.75" />
        <line x1="72" y1="82" x2="50" y2="37" stroke="#475569" strokeWidth="1.4" strokeDasharray="4 3" />
        <line x1="72" y1="82" x2="94" y2="37" stroke="#475569" strokeWidth="1.4" strokeDasharray="4 3" />
        <line x1="50" y1="37" x2="94" y2="37" stroke="#b45309" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="50" cy="37" r="3" fill="#b45309" />
        <circle cx="94" cy="37" r="3" fill="#b45309" />
        <circle cx="72" cy="82" r="3" fill="#1e293b" />
        <text x="41" y="34" textAnchor="middle" className="fill-[#21242c] text-[10.5px] font-semibold italic">
          C
        </text>
        <text x="103" y="34" textAnchor="middle" className="fill-[#21242c] text-[10.5px] font-semibold italic">
          D
        </text>
        <text x="72" y="96" textAnchor="middle" className="fill-[#1e293b] text-[10.5px] font-bold italic">
          O
        </text>
        <text x="72" y="23" textAnchor="middle" className="fill-amber-800 text-[10px] font-semibold">
          Shorter chord CD
        </text>
        <text x="72" y="150" textAnchor="middle" className="fill-[#475569] text-[10.5px] font-semibold">
          Smaller ∠COD
        </text>
      </g>

      <text x="140" y="86" textAnchor="middle" className="fill-slate-400 text-[14px] font-bold">
        →
      </text>

      {/* Right: Larger ∠AOB -> longer chord AB */}
      <g>
        <circle cx="208" cy="82" r="50" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="1.75" />
        <line x1="208" y1="82" x2="162" y2="62" stroke="#1d4ed8" strokeWidth="1.4" strokeDasharray="4 3" />
        <line x1="208" y1="82" x2="254" y2="62" stroke="#1d4ed8" strokeWidth="1.4" strokeDasharray="4 3" />
        <line x1="162" y1="62" x2="254" y2="62" stroke="#0f766e" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="162" cy="62" r="3" fill="#0f766e" />
        <circle cx="254" cy="62" r="3" fill="#0f766e" />
        <circle cx="208" cy="82" r="3" fill="#1d4ed8" />
        <text x="152" y="61" textAnchor="middle" className="fill-[#21242c] text-[10.5px] font-semibold italic">
          A
        </text>
        <text x="264" y="61" textAnchor="middle" className="fill-[#21242c] text-[10.5px] font-semibold italic">
          B
        </text>
        <text x="208" y="96" textAnchor="middle" className="fill-[#1d4ed8] text-[10.5px] font-bold italic">
          O
        </text>
        <text x="208" y="23" textAnchor="middle" className="fill-teal-800 text-[10px] font-semibold">
          Longer chord AB
        </text>
        <text x="208" y="150" textAnchor="middle" className="fill-[#1d4ed8] text-[10.5px] font-semibold">
          Larger ∠AOB
        </text>
      </g>
    </svg>
  );
}

/**
 * Single-circle diagram strictly bound to Q3 (equal chords XY and MN).
 * Labels centre O, equal chords XY = MN (with tick marks), dashed radii,
 * and unknown angle markers (?) at O without revealing ∠XOY = ∠MON.
 */
function EqualChordsXyMnSvg() {
  return (
    <svg
      viewBox="0 0 260 200"
      className="w-full max-w-[260px] h-auto mx-auto"
      role="img"
      aria-label="Circle with centre O showing two equal chords XY and MN connected to O by radii OX, OY, OM, and ON"
    >
      <circle
        cx="130"
        cy="100"
        r="70"
        fill="#f8fafc"
        stroke="#475569"
        strokeWidth="1.75"
      />

      {/* Radii to X, Y */}
      <line x1="130" y1="100" x2="72" y2="61" stroke="#1d4ed8" strokeWidth="1.35" strokeDasharray="4 3" />
      <line x1="130" y1="100" x2="100" y2="37" stroke="#1d4ed8" strokeWidth="1.35" strokeDasharray="4 3" />
      {/* Chord XY */}
      <line x1="72" y1="61" x2="100" y2="37" stroke="#0f766e" strokeWidth="2.8" strokeLinecap="round" />

      {/* Radii to M, N (symmetric equal chord) */}
      <line x1="130" y1="100" x2="160" y2="163" stroke="#1d4ed8" strokeWidth="1.35" strokeDasharray="4 3" />
      <line x1="130" y1="100" x2="188" y2="139" stroke="#1d4ed8" strokeWidth="1.35" strokeDasharray="4 3" />
      {/* Chord MN */}
      <line x1="160" y1="163" x2="188" y2="139" stroke="#0f766e" strokeWidth="2.8" strokeLinecap="round" />

      {/* Dots */}
      <circle cx="72" cy="61" r="3" fill="#0f766e" />
      <circle cx="100" cy="37" r="3" fill="#0f766e" />
      <circle cx="160" cy="163" r="3" fill="#0f766e" />
      <circle cx="188" cy="139" r="3" fill="#0f766e" />
      <circle cx="130" cy="100" r="3.5" fill="#1e293b" />

      {/* Labels */}
      <text x="60" y="59" textAnchor="middle" className="fill-[#21242c] text-[11px] font-semibold italic">
        X
      </text>
      <text x="98" y="27" textAnchor="middle" className="fill-[#21242c] text-[11px] font-semibold italic">
        Y
      </text>
      <text x="157" y="177" textAnchor="middle" className="fill-[#21242c] text-[11px] font-semibold italic">
        M
      </text>
      <text x="200" y="143" textAnchor="middle" className="fill-[#21242c] text-[11px] font-semibold italic">
        N
      </text>
      <text x="120" y="106" textAnchor="middle" className="fill-[#1e293b] text-[11px] font-bold italic">
        O
      </text>

      {/* Unknown angle markers at centre O */}
      <text x="114" y="81" textAnchor="middle" className="fill-[#1d4ed8] text-[10px] font-bold">
        ?
      </text>
      <text x="148" y="126" textAnchor="middle" className="fill-[#1d4ed8] text-[10px] font-bold">
        ?
      </text>

      {/* Concept anchor */}
      <text x="130" y="194" textAnchor="middle" className="fill-[#334155] text-[10.5px] font-semibold">
        Given: XY = MN (all radii from O are equal)
      </text>
    </svg>
  );
}

/**
 * Renders only allowlisted local React/SVG diagrams. Unknown IDs are ignored
 * safely (EC-14).
 */
export function DiagnosticVisualAid({ visualAid }: DiagnosticVisualAidProps) {
  let diagram: React.ReactNode = null;

  if (visualAid.svgMarkupId === "hexagon-sectors") {
    diagram = <HexagonSectorsSvg />;
  } else if (visualAid.svgMarkupId === "chord-angle-compare") {
    diagram = <ChordAngleCompareSvg />;
  } else if (visualAid.svgMarkupId === "equal-chords-xy-mn") {
    diagram = <EqualChordsXyMnSvg />;
  }

  if (!diagram) return null;

  return (
    <figure className="mt-2.5 rounded-lg border border-blue-200/80 bg-white p-3 space-y-1.5">
      {diagram}
      <figcaption className="text-center text-xs text-ink-muted">
        {visualAid.caption}
      </figcaption>
    </figure>
  );
}
