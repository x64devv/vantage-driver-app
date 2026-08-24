'use client';

/* 8 · Recorded — show that the stop produced RECORDS, not claims.
 *
 * ⚠⚠ This screen is the argument of the whole app. No screen makes a claim that
 * has no record behind it, and every record says where it is going and whether
 * it has got there. If you shorten one row here, shorten the claim it supports
 * first.
 */

import { useRouter } from 'next/navigation';
import { ASSEMBLY, CAPTURED, stopById } from '@/lib/run';
import { assemblyLines, useRun } from '@/lib/state';
import { ACC, BG, Btn, Card, DIV, INK, SectionHead, TrailRow } from '@/components/ui';

export default function ClosedView({ id }: { id: number }) {
  const router = useRouter();
  const { s, set, setAssembly, nextStop } = useRun();
  const stop = stopById(id);
  const outcome = s.done[stop.id] ?? s.lastOutcome ?? 'delivered';
  const failed = outcome === 'failed';

  /* ⚠⚠ This screen can be reached cold — a shared URL, a rail jump, a reload
     after Reset run. Without this guard it printed "Stop 4 closed" over an empty
     record list: a screen reporting work it did not do, which is the worst
     defect class in this codebase and has happened three times. If nothing was
     written for this stop on this device, the screen says exactly that. */
  const wrote = s.stopTrail.length > 0 && !!s.done[stop.id];

  /* ⚠ The next stop follows the order in force — the dispatcher's, or the
     optimised one if the driver confirmed it. Walking the stop list in id order
     would quietly undo the decision he took on the route screen. */
  const nextId = nextStop();
  const next = nextId === null ? null : stopById(nextId);

  /* ⚠⚠ TRP-001 §5.7. The job is ALREADY RAISED by the time this screen renders —
     completing the delivery did it, which is the only thing that ever gives the
     48-hour clock a start time. There is deliberately no "alert the assembler"
     button: that is the phone call in a new costume, and a forgotten press is a
     clock that never starts. These controls say the two things automation cannot
     know — how big a job it is, and whether the customer wants it at all. */
  const needsAssembly = !failed && wrote && assemblyLines(stop).length > 0;

  return (
    <div style={{ padding: '18px 18px 26px' }}>
      <div style={{ font: '800 30px/1.05 Archivo, system-ui', letterSpacing: '-.02em' }}>
        {!wrote
          ? `Stop ${stop.seq} is not closed`
          : failed
            ? 'Not delivered, and recorded'
            : `Stop ${stop.seq} closed`}
      </div>
      <div className="pretty" style={{ fontSize: 13, lineHeight: 1.5, opacity: 0.78, marginTop: 8 }}>
        {!wrote
          ? `Nothing has been written for ${stop.customer} on this device. Open the stop and work through it — this screen only ever shows records that exist.`
          : failed
            ? 'The consignment goes back to READY for re-planning, and the exception is on the dispatch board within seconds of signal — ageing, with your name on it.'
            : 'Nothing here is a claim. Every line below is a record, with the place it is going and whether it has got there yet.'}
      </div>

      <div style={{ height: 2, background: DIV, margin: '16px 0' }} />

      {wrote ? (
        <>
          <SectionHead>What this stop wrote, and where it is going</SectionHead>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 10, borderTop: `1px solid ${DIV}` }}>
            {s.stopTrail.map((t, i) => (
              <TrailRow key={t.ref + i} entry={t} />
            ))}
          </div>
        </>
      ) : (
        <Btn
          kind="primary"
          height={56}
          fontSize={15}
          style={{ width: '100%' }}
          onClick={() => router.push(`/stop/${stop.id}`)}
        >
          Open stop {stop.seq} · {stop.customer} →
        </Btn>
      )}

      {needsAssembly && (
        <Card style={{ marginTop: 16, padding: 12 }}>
          <SectionHead>Assembly · raised automatically</SectionHead>
          <div className="pretty" style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.78, marginTop: 8 }}>
            {s.serviceDeclined
              ? `Recorded as not required — ${stop.customer} will assemble it. No clock runs, and nobody drives out.`
              /* ⚠ "started at the signature, 14:11, Saturday 22 August" read as
                 though the signature happened on Saturday. Start and due are two
                 different times and the sentence has to say so. */
              : `The ${ASSEMBLY.clockHours}-hour clock started at the signature, ${CAPTURED.signature} — due ${ASSEMBLY.dueLabel}. Nobody had to phone anyone.`}
          </div>

          {!s.serviceDeclined && (
            <>
              <div style={{ font: '600 13px Archivo, system-ui', marginTop: 12 }}>
                How big a job is it?
              </div>
              {/* ⚠ SIMPLE / COMPLEX is TRP-001 §3.2's own vocabulary and is the
                  only service-time estimate that exists anywhere in TVSH. Not a
                  minutes field nobody will maintain. */}
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {ASSEMBLY.sizes.map((size) => {
                  const on = s.serviceSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setAssembly({ size })}
                      className={on ? undefined : 'tap8'}
                      style={{
                        flex: 1,
                        minHeight: 48,
                        border: `1px solid ${DIV}`,
                        background: on ? ACC : 'transparent',
                        color: on ? BG : INK,
                        font: '600 13px Archivo, system-ui',
                        cursor: 'pointer',
                        textAlign: 'left',
                        paddingLeft: 12,
                        borderRadius: 0,
                      }}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <Btn
            kind="ghost"
            height={44}
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => setAssembly({ declined: !s.serviceDeclined })}
          >
            {s.serviceDeclined
              ? 'The customer does want an assembler after all'
              : 'The customer will assemble it themselves'}
          </Btn>
        </Card>
      )}

      {/* ⚠ "Next stop" only exists once this one actually closed. Offering it
          over an empty record list would be the same claim in a button. */}
      {wrote && (
      <Btn
        kind="primary"
        height={56}
        fontSize={15}
        style={{ width: '100%', marginTop: 18 }}
        onClick={() => {
          if (!next) {
            router.push('/debrief');
            return;
          }
          /* ⚠ Moving on resets the per-stop state — checks, test, photographs,
             signature, cash and reason. A carried-over "yes" from the last
             doorway would be a lie about this one. */
          set({
            stopId: next.id,
            checks: {},
            funcTest: null,
            swipeIdx: 0,
            photos: { goods: false, id: false, refusal: false },
            sigInk: false,
            collected: '',
            failReason: null,
            serviceSize: null,
            serviceDeclined: false,
            stopTrail: [],
          });
          router.push(`/stop/${next.id}`);
        }}
      >
        {next ? `Next stop · ${next.customer} →` : 'All stops done · go to debrief'}
      </Btn>
      )}
      <Btn height={48} style={{ width: '100%', marginTop: 8 }} onClick={() => router.push('/run')}>
        Back to the run
      </Btn>
    </div>
  );
}
