import type { TripReportRow } from '@/lib/api';

/** YYYY-MM-DD no fuso do aparelho. */
const ymd = (d: Date) => d.toLocaleDateString('sv-SE');

export function formatMinutes(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
}

type Day = { label: string; trips: number; passengers: number; first?: number; last?: number; busyMin: number };

/** Agrega por dia (todos os dias do período, inclusive sem viagem) e por mês. */
export function summarize(trips: TripReportRow[], from: string, to: string) {
  const days = new Map<string, Day>();
  for (const d = new Date(`${from}T00:00`); ymd(d) <= to; d.setDate(d.getDate() + 1)) {
    days.set(ymd(d), {
      label: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      trips: 0,
      passengers: 0,
      busyMin: 0,
    });
  }
  const months = new Map<string, { label: string; hours: number }>();
  // por e-mail (único); o nome pode repetir ou faltar
  const drivers = new Map<string, { label: string; minutes: number; trips: number }>();

  for (const t of trips) {
    const start = new Date(t.startedAt);
    const driver = drivers.get(t.driverEmail) ?? { label: t.driverName || t.driverEmail, minutes: 0, trips: 0 };
    driver.trips += 1;
    driver.minutes += t.durationMinutes ?? 0;
    drivers.set(t.driverEmail, driver);
    const day = days.get(ymd(start));
    if (day) {
      day.trips += 1;
      day.passengers += t.passengerCount ?? 0;
    }
    // viagem em andamento não tem fim: fica fora dos tempos
    if (!t.endedAt || t.durationMinutes == null) continue;
    const end = new Date(t.endedAt).getTime();
    if (day) {
      day.busyMin += t.durationMinutes;
      day.first = Math.min(day.first ?? Infinity, start.getTime());
      day.last = Math.max(day.last ?? -Infinity, end);
    }
    const mk = ymd(start).slice(0, 7);
    const month = months.get(mk) ?? {
      label: `${String(start.getMonth() + 1).padStart(2, '0')}/${start.getFullYear()}`,
      hours: 0,
    };
    month.hours += t.durationMinutes / 60;
    months.set(mk, month);
  }

  const daily = [...days.values()].map((d) => ({
    label: d.label,
    trips: d.trips,
    passengers: d.passengers,
    // parada = do início da 1ª viagem ao fim da última do dia, menos o tempo em viagem
    // ponytail: viagens sobrepostas (uma esquecida aberta) dariam negativo; trava em 0
    stoppedMin: d.first == null || d.last == null ? 0 : Math.max(0, (d.last - d.first) / 60000 - d.busyMin),
  }));
  const daysWithTrips = daily.filter((d) => d.trips > 0).length;
  // nome repetido (dois "Marcelo"): o e-mail diferencia no eixo do gráfico
  const nameCount = new Map<string, number>();
  for (const d of drivers.values()) nameCount.set(d.label, (nameCount.get(d.label) ?? 0) + 1);

  return {
    daily,
    monthly: [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, m]) => ({ label: m.label, hours: Math.round(m.hours * 10) / 10 })),
    byDriver: [...drivers.entries()]
      .sort(([, a], [, b]) => b.minutes - a.minutes)
      .map(([email, d]) => ({
        key: email,
        label: (nameCount.get(d.label) ?? 0) > 1 ? `${d.label} (${email})` : d.label,
        hours: Math.round((d.minutes / 60) * 10) / 10,
        text: `${formatMinutes(d.minutes)} · ${d.trips} ${d.trips === 1 ? 'viagem' : 'viagens'}`,
      })),
    avgTripsPerDay: daysWithTrips ? trips.length / daysWithTrips : 0,
    totalMinutes: trips.reduce((s, t) => s + (t.durationMinutes ?? 0), 0),
    stoppedMinutes: daily.reduce((s, d) => s + d.stoppedMin, 0),
  };
}
