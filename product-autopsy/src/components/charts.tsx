/** Recharts visualisations, styled for the forensic palette. */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  LabelList,
} from 'recharts';
import type { DnaMatch, FailureScenario, PmfScore } from '../../shared/types';
import { FAILURE_PATTERNS, patternById } from '../../shared/taxonomy';

const C = { crimson: '#E63946', bone: '#F2EFE8', ash: '#8A8A8A', line: '#2E2E33', charcoal: '#1C1C1E', amber: '#D9A441' };
const tick = { fill: C.ash, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' };
const tooltipStyle = {
  contentStyle: { background: C.charcoal, border: `1px solid ${C.line}`, borderRadius: 0, fontFamily: 'JetBrains Mono, monospace', fontSize: 12 },
  labelStyle: { color: C.bone },
  itemStyle: { color: C.bone },
  cursor: { fill: 'rgba(242,239,232,0.04)' },
};

export function PmfRadar({ scores }: { scores: PmfScore[] }) {
  const data = scores.map((s) => ({ dimension: s.dimension, score: s.score }));
  return (
    <div className="h-80 w-full" role="img" aria-label={`Product-market fit radar: ${scores.map((s) => `${s.dimension} ${s.score} of 10`).join(', ')}`}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke={C.line} />
          <PolarAngleAxis dataKey="dimension" tick={tick} />
          <PolarRadiusAxis domain={[0, 10]} tickCount={6} tick={{ ...tick, fontSize: 9 }} axisLine={false} />
          <Radar dataKey="score" name="AI assessment" stroke={C.crimson} fill={C.crimson} fillOpacity={0.22} strokeWidth={2} isAnimationActive />
          <Tooltip {...tooltipStyle} formatter={(v) => [`${v}/10`, 'AI assessment']} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DnaBars({ dna }: { dna: DnaMatch[] }) {
  const data = dna.map((d) => ({ name: patternById(d.patternId)?.code ?? d.patternId, full: patternById(d.patternId)?.name ?? d.patternId, strength: d.strength }));
  return (
    <div className="w-full" style={{ height: Math.max(160, data.length * 44) }} role="img" aria-label={`Failure DNA strengths: ${data.map((d) => `${d.full} ${d.strength}`).join(', ')}`}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 36 }}>
          <CartesianGrid horizontal={false} stroke={C.line} />
          <XAxis type="number" domain={[0, 100]} tick={tick} stroke={C.line} />
          <YAxis type="category" dataKey="name" tick={{ ...tick, fill: C.bone }} width={44} stroke={C.line} />
          <Tooltip {...tooltipStyle} formatter={(v) => [`${v}/100`, 'Match strength']} labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ''} />
          <Bar dataKey="strength" barSize={16} isAnimationActive>
            {data.map((_, i) => (
              <Cell key={i} fill={i === 0 ? C.crimson : C.bone} fillOpacity={i === 0 ? 1 : 0.55 - i * 0.05} />
            ))}
            <LabelList dataKey="strength" position="right" style={{ ...tick, fill: C.bone }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CompareRadar({ a, b, nameA, nameB }: { a: DnaMatch[]; b: DnaMatch[]; nameA: string; nameB: string }) {
  const ids = FAILURE_PATTERNS.map((p) => p.id).filter((id) => a.some((x) => x.patternId === id) || b.some((x) => x.patternId === id));
  const data = ids.map((id) => ({
    code: patternById(id)?.code ?? id,
    A: a.find((x) => x.patternId === id)?.strength ?? 0,
    B: b.find((x) => x.patternId === id)?.strength ?? 0,
  }));
  if (data.length < 3) {
    // Radar needs ≥3 axes; fall back to grouped bars.
    return <GroupedBars data={data.map((d) => ({ label: d.code, A: d.A, B: d.B }))} nameA={nameA} nameB={nameB} max={100} />;
  }
  return (
    <div className="h-96 w-full" role="img" aria-label={`Failure DNA overlay of ${nameA} and ${nameB}`}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke={C.line} />
          <PolarAngleAxis dataKey="code" tick={{ ...tick, fill: C.bone }} />
          <PolarRadiusAxis domain={[0, 100]} tick={{ ...tick, fontSize: 9 }} axisLine={false} />
          <Radar dataKey="A" name={nameA} stroke={C.crimson} fill={C.crimson} fillOpacity={0.25} strokeWidth={2} />
          <Radar dataKey="B" name={nameB} stroke={C.bone} fill={C.bone} fillOpacity={0.12} strokeWidth={2} strokeDasharray="5 3" />
          <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }} />
          <Tooltip {...tooltipStyle} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupedBars({ data, nameA, nameB, max }: { data: { label: string; A: number; B: number }[]; nameA: string; nameB: string; max: number }) {
  return (
    <div className="h-72 w-full" role="img" aria-label={`Comparison of ${nameA} and ${nameB}`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: -16 }}>
          <CartesianGrid vertical={false} stroke={C.line} />
          <XAxis dataKey="label" tick={tick} stroke={C.line} interval={0} />
          <YAxis domain={[0, max]} tick={tick} stroke={C.line} />
          <Tooltip {...tooltipStyle} />
          <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }} />
          <Bar dataKey="A" name={nameA} fill={C.crimson} barSize={14} />
          <Bar dataKey="B" name={nameB} fill={C.bone} fillOpacity={0.6} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RiskMatrix({ scenarios }: { scenarios: FailureScenario[] }) {
  const data = scenarios.map((s, i) => ({ x: s.likelihood, y: s.impact, z: s.likelihood * s.impact, n: i + 1, title: s.title }));
  return (
    <div className="h-80 w-full relative" role="img" aria-label={`Risk matrix: ${scenarios.map((s, i) => `${i + 1}. ${s.title}, likelihood ${s.likelihood}, impact ${s.impact}`).join('; ')}`}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 0 }}>
          <CartesianGrid stroke={C.line} />
          <XAxis type="number" dataKey="x" name="Likelihood" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]} tick={tick} stroke={C.line} label={{ value: 'LIKELIHOOD →', position: 'insideBottom', offset: -12, style: { ...tick, letterSpacing: 2 } }} />
          <YAxis type="number" dataKey="y" name="Impact" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]} tick={tick} stroke={C.line} label={{ value: 'IMPACT →', angle: -90, position: 'insideLeft', offset: 18, style: { ...tick, letterSpacing: 2 } }} />
          <ZAxis type="number" dataKey="z" range={[220, 900]} />
          <Tooltip cursor={false} content={({ payload }) => {
            const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
            return p ? <div className="panel bg-charcoal p-2.5 font-mono text-xs max-w-60"><div className="text-bone mb-1">#{p.n} {p.title}</div><div className="text-ash">Likelihood {p.x}/5 · Impact {p.y}/5</div></div> : null;
          }} />
          <Scatter data={data} isAnimationActive>
            {data.map((d, i) => (
              <Cell key={i} fill={d.z >= 12 ? C.crimson : d.z >= 6 ? C.amber : C.ash} fillOpacity={0.85} />
            ))}
            <LabelList dataKey="n" style={{ fill: '#0D0D0D', fontSize: 11, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PatternFrequency({ counts, onSelect }: { counts: { id: string; count: number }[]; onSelect?: (id: string) => void }) {
  const data = counts.map((c) => ({ id: c.id, code: patternById(c.id)?.code ?? c.id, name: patternById(c.id)?.name ?? c.id, count: c.count }));
  return (
    <div className="h-72 w-full" role="img" aria-label={`Pattern frequency across cases: ${data.map((d) => `${d.name} ${d.count}`).join(', ')}`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: -20 }}>
          <CartesianGrid vertical={false} stroke={C.line} />
          <XAxis dataKey="code" tick={{ ...tick, fill: C.bone }} stroke={C.line} interval={0} />
          <YAxis allowDecimals={false} tick={tick} stroke={C.line} />
          <Tooltip {...tooltipStyle} formatter={(v) => [v, 'Cases']} labelFormatter={(_, p) => p?.[0]?.payload?.name ?? ''} />
          <Bar dataKey="count" barSize={26} onClick={(d: { payload?: { id?: string } }) => d?.payload?.id && onSelect?.(d.payload.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
            {data.map((d, i) => (
              <Cell key={i} fill={i === 0 ? C.crimson : C.bone} fillOpacity={i === 0 ? 1 : 0.5} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
