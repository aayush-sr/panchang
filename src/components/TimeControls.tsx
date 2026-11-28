import { useEffect } from 'react';
import { jdUT } from '../engine';
import { SPEEDS, type SpeedId } from '../state/derive';
import type { Observatory } from '../state/useObservatory';
import { fromLocalInput, localShort, toLocalInput } from '../ui/text';

const RANGE_DAYS = 45;

export function TimeControls({ o, anchor, setAnchor }: { o: Observatory; anchor: number; setAnchor: (jd: number) => void }) {
  const tz = o.location.timeZone;
  const offset = o.jd - anchor;
  // Re-anchor the slider when playback carries time past either end.
  const outOfRange = Math.abs(offset) > RANGE_DAYS;
  useEffect(() => {
    if (outOfRange) setAnchor(o.jd);
  }, [outOfRange, o.jd, setAnchor]);
  const step = (days: number) => o.setJd(o.jd + days);

  return (
    <div className="rounded-xl border border-white/10 bg-indigo-night/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => o.setPlaying(!o.playing)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-saffron text-lg text-obsidian hover:bg-solar"
          aria-label={o.playing ? 'Pause' : 'Play'}
        >
          {o.playing ? '❚❚' : '▶'}
        </button>
        <div role="radiogroup" aria-label="Playback speed" className="flex rounded-full border border-white/10 p-0.5">
          {(Object.keys(SPEEDS) as SpeedId[]).map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={o.speed === id}
              onClick={() => o.setSpeed(id)}
              className={`rounded-full px-2.5 py-1 font-mono text-xs ${o.speed === id ? 'bg-lunar text-obsidian' : 'text-lunar/70 hover:text-lunar'}`}
            >
              {SPEEDS[id].label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 font-mono text-xs">
          {([
            ['−1d', -1],
            ['−1h', -1 / 24],
            ['+1h', 1 / 24],
            ['+1d', 1],
          ] as const).map(([label, d]) => (
            <button key={label} onClick={() => step(d)} className="rounded-md border border-white/10 px-2 py-1 text-lunar/80 hover:border-saffron/50">
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            const now = jdUT(new Date());
            o.setJd(now);
            setAnchor(now);
          }}
          className="rounded-md border border-saffron/40 px-2.5 py-1 text-xs text-solar hover:bg-saffron/10"
        >
          Now
        </button>
        <input
          type="datetime-local"
          value={toLocalInput(o.jd, tz)}
          onChange={(e) => {
            const jd = fromLocalInput(e.target.value, tz);
            if (jd !== null) {
              o.setJd(jd);
              setAnchor(jd);
            }
          }}
          className="ml-auto rounded-md border border-white/10 bg-obsidian px-2 py-1 font-mono text-xs text-lunar [color-scheme:dark]"
          aria-label="Jump to date and time"
        />
      </div>
      <input
        type="range"
        min={-RANGE_DAYS * 24 * 60}
        max={RANGE_DAYS * 24 * 60}
        step={10}
        value={Math.round(offset * 1440)}
        onChange={(e) => o.setJd(anchor + Number(e.target.value) / 1440)}
        className="mt-3 w-full accent-[#f5a524]"
        aria-label="Time scrubber, ±45 days"
      />
      <div className="mt-1 flex justify-between font-mono text-[10px] text-lunar/45">
        <span>{localShort(anchor - RANGE_DAYS, tz)}</span>
        <span className="text-lunar/80">{localShort(o.jd, tz, true)}</span>
        <span>{localShort(anchor + RANGE_DAYS, tz)}</span>
      </div>
    </div>
  );
}
