import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPreset, jdUT, LOCATION_PRESETS, type AyanamshaId, type GeoLocation } from '../engine';
import { compareFrames, SnapshotCache, SPEEDS, type Depth, type FrameSwitch, type SpeedId } from './derive';

export type Script = 'iast' | 'deva';

const STORE_KEY = 'surya-chandra:prefs:v1';

interface Prefs {
  depth: Depth;
  script: Script;
  ayanamsha: AyanamshaId;
  locationId: string;
}

const DEFAULT_PREFS: Prefs = { depth: 'beginner', script: 'iast', ayanamsha: 'lahiri', locationId: 'ujjain' };

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = { ...DEFAULT_PREFS, ...JSON.parse(raw) } as Prefs;
    if (!LOCATION_PRESETS.some((l) => l.id === p.locationId)) p.locationId = DEFAULT_PREFS.locationId;
    return p;
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: preferences just won't persist */
  }
}

export const SWITCH_ANIM_MS = 1100;
export const SWITCH_BADGE_MS = 9000;

export function useObservatory() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [jd, setJd] = useState(() => jdUT(new Date()));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<SpeedId>('hour');
  const [frameSwitch, setFrameSwitch] = useState<FrameSwitch>();
  const [nowMs, setNowMs] = useState(() => performance.now());

  useEffect(() => savePrefs(prefs), [prefs]);

  const location: GeoLocation = useMemo(() => getPreset(prefs.locationId), [prefs.locationId]);
  const [cache] = useState(() => new SnapshotCache());
  const snapshot = useMemo(() => cache.compute(jd, prefs.ayanamsha, location), [cache, jd, prefs.ayanamsha, location]);

  // Animation loop: advances sky time while playing, and ticks the wall clock during the
  // Ayanamsha rotation so the dial can ease between frames.
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  const animating = frameSwitch !== undefined && nowMs - frameSwitch.wallMs < SWITCH_BADGE_MS;
  useEffect(() => {
    if (!playing && !animating) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      if (playing) setJd((j) => j + dt * SPEEDS[speedRef.current].daysPerSec);
      setNowMs(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, animating]);

  const setAyanamsha = useCallback(
    (to: AyanamshaId) => {
      if (to === prefs.ayanamsha) return;
      const t = performance.now();
      setFrameSwitch(compareFrames(jd, prefs.ayanamsha, to, t));
      setNowMs(t);
      setPrefs((p) => ({ ...p, ayanamsha: to }));
    },
    [jd, prefs.ayanamsha],
  );

  return {
    jd,
    setJd,
    playing,
    setPlaying,
    speed,
    setSpeed,
    snapshot,
    location,
    depth: prefs.depth,
    setDepth: (depth: Depth) => setPrefs((p) => ({ ...p, depth })),
    script: prefs.script,
    setScript: (script: Script) => setPrefs((p) => ({ ...p, script })),
    ayanamsha: prefs.ayanamsha,
    setAyanamsha,
    setLocation: (locationId: string) => setPrefs((p) => ({ ...p, locationId })),
    frameSwitch: frameSwitch && nowMs - frameSwitch.wallMs < SWITCH_BADGE_MS ? frameSwitch : undefined,
    dismissSwitch: () => setFrameSwitch(undefined),
    nowMs,
  };
}

export type Observatory = ReturnType<typeof useObservatory>;
