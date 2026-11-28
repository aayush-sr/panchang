import { useState } from 'react';
import { CelestialDial, type DialHighlight } from './components/CelestialDial';
import { LimbPanel } from './components/LimbPanel';
import { ScholarReadout } from './components/ScholarReadout';
import { TelemetryStrip } from './components/TelemetryStrip';
import { TimeControls } from './components/TimeControls';
import { TopBar } from './components/TopBar';
import { WhatChanged } from './components/WhatChanged';
import { animatedAyanamsha } from './state/derive';
import { SWITCH_ANIM_MS, useObservatory } from './state/useObservatory';

export default function App() {
  const o = useObservatory();
  const [highlight, setHighlight] = useState<DialHighlight>(null);
  const [anchor, setAnchor] = useState(o.jd);
  const s = o.snapshot;
  const displayA = animatedAyanamsha(s.jd, o.ayanamsha, o.frameSwitch, o.nowMs, SWITCH_ANIM_MS);
  const rotating = !!o.frameSwitch && o.nowMs - o.frameSwitch.wallMs < SWITCH_ANIM_MS;

  return (
    <div className="min-h-screen">
      <TopBar o={o} />
      <TelemetryStrip s={s} depth={o.depth} sw={o.frameSwitch} />
      <main className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="relative flex flex-col gap-4">
          <div className="relative">
            <CelestialDial s={s} displayA={displayA} script={o.script} depth={o.depth} highlight={highlight} rotating={rotating} />
          </div>
          <TimeControls o={o} anchor={anchor} setAnchor={setAnchor} />
        </section>
        <section className="flex flex-col gap-4">
          {o.frameSwitch && <WhatChanged sw={o.frameSwitch} script={o.script} onClose={o.dismissSwitch} />}
          {o.depth === 'beginner' && (
            <p className="rounded-xl border border-saffron/25 bg-saffron/5 p-4 text-sm leading-relaxed text-lunar/85">
              <b className="text-solar">The hardest clock problem in history:</b> the Moon laps the Sun every 29.53 days, the Sun laps the stars every 365.26
              days, and neither divides the other. The Panchanga doesn't pick one. It reads both clocks at once as angles on the sky. Press ▶ and watch the
              Moon sweep through the 12° Tithi wedges.
            </p>
          )}
          <LimbPanel s={s} depth={o.depth} script={o.script} onHighlight={setHighlight} />
          {o.depth === 'scholar' && <ScholarReadout s={s} />}
        </section>
      </main>
    </div>
  );
}
