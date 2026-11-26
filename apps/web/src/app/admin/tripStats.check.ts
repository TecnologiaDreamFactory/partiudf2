// Confere as contas do PDF do relatório. Rodar: npx tsx src/app/admin/tripStats.check.ts
import assert from 'node:assert/strict';
import type { TripReportRow } from '@/lib/api';
import { formatMinutes, summarize } from './tripStats';

const trip = (start: string, end: string | null, passengers: number | null): TripReportRow => ({
  id: start,
  status: end ? 'ENDED' : 'ACTIVE',
  startedAt: new Date(start).toISOString(),
  endedAt: end ? new Date(end).toISOString() : null,
  durationMinutes: end ? (new Date(end).getTime() - new Date(start).getTime()) / 60000 : null,
  driverName: null,
  driverEmail: 'x',
  passengerCount: passengers,
});

const s = summarize(
  [
    // dia 01: 07:00-08:00 e 09:30-10:00 -> 90 min em viagem, 90 min parada entre elas
    trip('2026-10-01T07:00', '2026-10-01T08:00', 10),
    trip('2026-10-01T09:30', '2026-10-01T10:00', null),
    // dia 03: uma viagem só -> nada de parada; dia 02 sem viagem
    trip('2026-10-03T07:00', '2026-10-03T07:45', 5),
    // novembro, em andamento: conta como viagem, fora dos tempos
    trip('2026-11-02T07:00', null, null),
  ],
  '2026-10-01',
  '2026-11-02',
);

assert.equal(s.daily.length, 33); // todos os dias do período, inclusive sem viagem
assert.deepEqual(s.daily[0], { label: '01/10', trips: 2, passengers: 10, stoppedMin: 90 });
assert.deepEqual(s.daily[1], { label: '02/10', trips: 0, passengers: 0, stoppedMin: 0 });
assert.equal(s.daily[2].stoppedMin, 0);
assert.equal(s.stoppedMinutes, 90);
assert.equal(s.totalMinutes, 135);
assert.equal(s.avgTripsPerDay, 4 / 3); // 4 viagens em 3 dias com viagem
assert.deepEqual(s.monthly, [{ label: '10/2026', hours: 2.3 }]);

// por motorista: soma o tempo das encerradas, conta todas, maior tempo primeiro
const d = summarize(
  [
    { ...trip('2026-10-01T07:00', '2026-10-01T07:30', 1), driverName: 'Ana', driverEmail: 'ana' },
    { ...trip('2026-10-01T08:00', '2026-10-01T10:00', 1), driverName: 'Bia', driverEmail: 'bia' },
    { ...trip('2026-10-01T11:00', '2026-10-01T11:45', 1), driverName: 'Ana', driverEmail: 'ana' },
    { ...trip('2026-10-01T12:00', null, null), driverName: null, driverEmail: 'sem@nome' },
  ],
  '2026-10-01',
  '2026-10-01',
);
assert.deepEqual(d.byDriver, [
  { key: 'bia', label: 'Bia', hours: 2, text: '2h 00min · 1 viagem' },
  { key: 'ana', label: 'Ana', hours: 1.3, text: '1h 15min · 2 viagens' },
  { key: 'sem@nome', label: 'sem@nome', hours: 0, text: '0 min · 1 viagem' },
]);

// dois motoristas com o mesmo nome: barras separadas, e-mail no rótulo
const twins = summarize(
  [
    { ...trip('2026-10-01T07:00', '2026-10-01T08:00', 1), driverName: 'Marcelo', driverEmail: 'm1@x' },
    { ...trip('2026-10-01T09:00', '2026-10-01T09:30', 1), driverName: 'Marcelo', driverEmail: 'm2@x' },
  ],
  '2026-10-01',
  '2026-10-01',
);
assert.deepEqual(
  twins.byDriver.map((x) => [x.key, x.label]),
  [
    ['m1@x', 'Marcelo (m1@x)'],
    ['m2@x', 'Marcelo (m2@x)'],
  ],
);

// viagens sobrepostas (uma esquecida aberta) não dão parada negativa
const o = summarize(
  [trip('2026-10-01T07:00', '2026-10-01T09:00', 1), trip('2026-10-01T08:00', '2026-10-01T08:30', 1)],
  '2026-10-01',
  '2026-10-01',
);
assert.equal(o.stoppedMinutes, 0);

assert.equal(formatMinutes(45), '45 min');
assert.equal(formatMinutes(135), '2h 15min');
console.log('tripStats ok');
