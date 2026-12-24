import { Link } from "react-router-dom";
import { numberFmt } from "../utils/format.js";

const PALETTE = ["#e24f2f", "#16324a", "#f5a524", "#1b7a4a", "#5c6b78", "#ff8a70", "#3d6f8f"];

function totalOf(slices) {
  return slices.reduce((sum, slice) => sum + Number(slice.value || 0), 0);
}

export function DonutChart({ slices, formatValue = numberFmt.format, empty = "No data yet" }) {
  const total = totalOf(slices);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="home-donut">
      <svg className="home-donut__svg" viewBox="0 0 160 160" role="img" aria-label="Pie chart">
        <circle cx="80" cy="80" r={radius} className="home-donut__track" />
        {total > 0 &&
          slices.map((slice, index) => {
            const value = Number(slice.value || 0);
            const length = (value / total) * circumference;
            const dash = `${length} ${circumference - length}`;
            const circle = (
              <circle
                key={slice.key}
                cx="80"
                cy="80"
                r={radius}
                className="home-donut__slice"
                stroke={PALETTE[index % PALETTE.length]}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
              />
            );
            offset += length;
            return circle;
          })}
        <text x="80" y="76" className="home-donut__total">
          {total > 0 ? formatValue(total) : "0"}
        </text>
        <text x="80" y="96" className="home-donut__caption">
          {total > 0 ? "Total" : empty}
        </text>
      </svg>
      <ul className="home-legend">
        {slices.map((slice, index) => (
          <li key={slice.key}>
            <span className="home-legend__swatch" style={{ background: PALETTE[index % PALETTE.length] }} />
            <span>{slice.label}</span>
            <strong>{formatValue(Number(slice.value || 0))}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ActivityChart({ rows }) {
  const series = [
    { key: "signups", label: "Signups", color: "#e24f2f" },
    { key: "payments", label: "Payments", color: "#16324a" },
    { key: "inquiries", label: "Inquiries", color: "#f5a524" },
  ];
  const max = Math.max(1, ...rows.flatMap((row) => series.map((item) => Number(row[item.key] || 0))));
  const width = 560;
  const height = 220;
  const pad = { top: 16, right: 8, bottom: 36, left: 28 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const groupW = plotW / Math.max(rows.length, 1);
  const barW = Math.min(14, groupW / 4);

  return (
    <div className="home-bars">
      <svg className="home-bars__svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Activity over the last 7 days">
        {[0, 0.5, 1].map((tick) => {
          const y = pad.top + plotH - tick * plotH;
          return (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="home-bars__grid" />
              <text x={pad.left - 6} y={y + 4} className="home-bars__tick">
                {Math.round(max * tick)}
              </text>
            </g>
          );
        })}
        {rows.map((row, index) => {
          const groupX = pad.left + index * groupW + groupW / 2;
          return (
            <g key={row.date}>
              {series.map((item, seriesIndex) => {
                const value = Number(row[item.key] || 0);
                const barH = (value / max) * plotH;
                const x = groupX - (series.length * barW + 6) / 2 + seriesIndex * (barW + 3);
                return (
                  <rect
                    key={item.key}
                    x={x}
                    y={pad.top + plotH - barH}
                    width={barW}
                    height={Math.max(barH, value > 0 ? 2 : 0)}
                    rx="4"
                    fill={item.color}
                  >
                    <title>{`${row.label}: ${item.label} ${value}`}</title>
                  </rect>
                );
              })}
              <text x={groupX} y={height - 12} className="home-bars__label">
                {row.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="home-legend home-legend--row">
        {series.map((item) => (
          <li key={item.key}>
            <span className="home-legend__swatch" style={{ background: item.color }} />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function QueueChart({ rows }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.value || 0)));
  return (
    <ul className="home-queue">
      {rows.map((row, index) => {
        const value = Number(row.value || 0);
        const body = (
          <>
            <div className="home-queue__meta">
              <span>{row.label}</span>
              <strong>{numberFmt.format(value)}</strong>
            </div>
            <div className="home-queue__track">
              <span
                className="home-queue__fill"
                style={{
                  width: `${(value / max) * 100}%`,
                  background: PALETTE[index % PALETTE.length],
                }}
              />
            </div>
          </>
        );
        return (
          <li key={row.key}>
            {row.to ? <Link to={row.to}>{body}</Link> : body}
          </li>
        );
      })}
    </ul>
  );
}
