import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/* Single-series charts in the site's ink colour: thin bars with rounded data ends, recessive
   grid, hover tooltip, and a table view for screen readers / exact values. */

const INK = '#111111';
const GRID = '#ebeae6';
const AXIS = { fontSize: 11, fill: '#8a8986' };

function Tip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] bg-ink px-3 py-2 text-[12px] text-white shadow-lg">
      <div className="text-white/60">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey}><strong className="font-semibold">{p.value}</strong> {p.name || unit}</div>
      ))}
    </div>
  );
}

export function ChartCard({ title, sub, rows, columns, children }) {
  return (
    <figure className="bg-white p-[20px] sm:p-[28px]">
      <figcaption className="mb-5">
        <p className="label text-[#8a8986]">{title}</p>
        {sub && <p className="mt-2 text-[13px] text-[#6b6a67]">{sub}</p>}
      </figcaption>
      <div aria-hidden>{children}</div>
      <details className="mt-3 text-[12px]">
        <summary className="cursor-pointer text-[#8a8986] hover:text-ink">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead><tr>{columns.map((c) => <th key={c.key} className="py-1 font-medium text-[#8a8986]">{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-[#efeeea]">{columns.map((c) => <td key={c.key} className="py-1">{r[c.key]}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/* Vertical bars (time series / categories). */
export function ColumnChart({ data, x, y, unit, height = 240 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={x} tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'rgba(17,17,17,0.05)' }} />
        <Bar dataKey={y} name={unit} fill={INK} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* Horizontal bars with category labels on the left (ranked lists). */
export function RankChart({ data, x, y, unit }) {
  const height = Math.max(120, data.length * 34 + 16);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap="30%">
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey={x} tick={{ ...AXIS, fill: '#111' }} axisLine={false} tickLine={false} width={92} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'rgba(17,17,17,0.05)' }} />
        <Bar dataKey={y} name={unit} fill={INK} radius={[0, 4, 4, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}
