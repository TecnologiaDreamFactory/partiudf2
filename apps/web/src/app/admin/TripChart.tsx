'use client';

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from 'recharts';
import type { TripReportRow } from '@/lib/api';
import { formatMinutes, summarize } from './tripStats';

/**
 * Conteúdo do PDF do relatório (só sai na impressão). Cores do papel branco; largura fixa
 * porque o bloco fica escondido na tela e não dá para medir o container.
 */
const C = { tick: '#4b5563', grid: '#e5e7eb', axis: '#9ca3af', ink: '#111318' };
/**
 * Uma cor por métrica (a caixa do total e o gráfico dela usam a mesma). Conjunto validado no
 * branco, todos os pares (validate_palette.js --pairs all); verde x vermelho fica na faixa de
 * daltonismo 6-8, por isso cada gráfico tem título e cada caixa tem nome.
 */
const METRIC = { trips: '#0099ef', passengers: '#6250d6', time: '#008300', stopped: '#e34948' };
/**
 * Motoristas: paleta categórica de 8 (azul da marca no lugar do azul padrão), validada no branco.
 * Amarelo, aqua e rosa ficam abaixo de 3:1: compensado pelo nome no eixo e o valor na ponta.
 * ponytail: do 9º motorista em diante fica cinza (nunca repetir cor); facetar se crescer.
 */
const DRIVER_COLORS = ['#0099ef', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
const OTHER = '#9ca3af';

function Dot({ color }: { color: string }) {
  return <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ background: color }} aria-hidden />;
}
// A4 com margem padrão do navegador menos o padding do card
const WIDTH = 660;

function Chart({
  title,
  data,
  dataKey,
  color,
  showValues,
  format = String,
}: {
  title: string;
  color: string;
  data: { label: string; [key: string]: string | number }[];
  dataKey: string;
  /** número em cima de cada barra: só com poucas barras (no papel não tem tooltip) */
  showValues?: boolean;
  // eslint-disable-next-line no-unused-vars -- nome de parametro num tipo
  format?: (v: number) => string;
}) {
  return (
    <section className="mb-6 break-inside-avoid">
      <h3 className="mb-2 text-sm font-semibold" style={{ color: C.ink }}>
        <Dot color={color} />
        {title}
      </h3>
      <BarChart width={WIDTH} height={200} data={data} margin={{ top: 18, right: 16, bottom: 0, left: -16 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: C.axis }}
          tick={{ fill: C.tick, fontSize: 11 }}
          minTickGap={12}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: C.tick, fontSize: 11 }} />
        <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
          {showValues && (
            <LabelList dataKey={dataKey} position="top" fill={C.ink} fontSize={11} formatter={(v) => format(Number(v))} />
          )}
        </Bar>
      </BarChart>
    </section>
  );
}

/** Barras horizontais (nome do motorista cabe no eixo), maior primeiro, valor escrito na ponta. */
function DriverChart({ data }: { data: { key: string; label: string; hours: number; text: string }[] }) {
  // cor pelo nome em ordem alfabética, não pela posição no ranking: reordenar não troca as cores
  const byName = data.map((d) => d.label).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const colorOf = (label: string) => DRIVER_COLORS[byName.indexOf(label)] ?? OTHER;
  return (
    <section className="mb-6 break-inside-avoid">
      <h3 className="mb-2 text-sm font-semibold" style={{ color: C.ink }}>
        Tempo em viagem por motorista
      </h3>
      <BarChart
        layout="vertical"
        width={WIDTH}
        height={data.length * 36 + 8}
        data={data}
        margin={{ top: 0, right: 175, bottom: 0, left: 0 }}
        barCategoryGap={6}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="label"
          width={130}
          tickLine={false}
          axisLine={{ stroke: C.axis }}
          tick={{ fill: C.ink, fontSize: 12 }}
        />
        <Bar dataKey="hours" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.key} fill={colorOf(d.label)} />
          ))}
          <LabelList dataKey="text" position="right" fill={C.ink} fontSize={11} />
        </Bar>
      </BarChart>
    </section>
  );
}

function Stat({ label, value, note, color }: { label: string; value: string; note?: string; color: string }) {
  return (
    <div className="rounded-2xl bg-df-surface-2 p-4">
      <dt className="text-xs font-semibold uppercase tracking-tag text-df-muted">
        <Dot color={color} />
        {label}
      </dt>
      <dd className="text-2xl font-semibold text-df-ink">{value}</dd>
      {note && <dd className="text-xs text-df-muted">{note}</dd>}
    </div>
  );
}

export function TripPrintReport({
  trips,
  totalPassengers,
  from,
  to,
}: {
  trips: TripReportRow[];
  totalPassengers: number;
  from: string;
  to: string;
}) {
  const s = summarize(trips, from, to);
  const withoutCount = trips.filter((t) => t.passengerCount == null).length;
  const stoppedDaily = s.daily.map((d) => ({ label: d.label, hours: Math.round((d.stoppedMin / 60) * 10) / 10 }));

  return (
    <>
      <dl className="mb-6 grid grid-cols-3 gap-3 break-inside-avoid">
        <Stat label="Viagens" color={METRIC.trips} value={String(trips.length)} />
        <Stat
          label="Média por dia"
          color={METRIC.trips}
          value={s.avgTripsPerDay.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          note="viagens, nos dias com viagem"
        />
        <Stat
          label="Passageiros"
          color={METRIC.passengers}
          value={String(totalPassengers)}
          note={withoutCount ? `${withoutCount} viagens sem número informado` : undefined}
        />
        <Stat label="Tempo em viagem" color={METRIC.time} value={formatMinutes(s.totalMinutes)} note="da abertura ao encerramento" />
        <Stat label="Van parada" color={METRIC.stopped} value={formatMinutes(s.stoppedMinutes)} note="entre viagens no mesmo dia" />
      </dl>

      <DriverChart data={s.byDriver} />
      <Chart title="Viagens por dia" color={METRIC.trips} data={s.daily} dataKey="trips" />
      <Chart title="Passageiros por dia" color={METRIC.passengers} data={s.daily} dataKey="passengers" />
      <Chart
        title="Tempo em viagem por mês (horas)"
        color={METRIC.time}
        data={s.monthly}
        dataKey="hours"
        showValues
        format={(v) => `${v.toLocaleString('pt-BR')}h`}
      />
      <Chart title="Tempo da van parada por dia (horas)" color={METRIC.stopped} data={stoppedDaily} dataKey="hours" />
    </>
  );
}
