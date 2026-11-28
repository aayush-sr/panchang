import { memo } from 'react';
import { formatDMS, NAKSHATRA_SPAN, NAKSHATRAS, PADA_SPAN, RASHIS } from '../engine';
import type { Depth, Snapshot } from '../state/derive';
import type { Script } from '../state/useObservatory';
import { arcPath, DIAL, moonLitPath, polar, sectorPath, sunwardRotation, tick } from '../ui/geometry';
import { nm } from '../ui/text';

export type DialHighlight = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'ayanamsha' | 'rashi' | null;

interface Props {
  s: Snapshot;
  /** Ayanamsha used to place the sidereal rings (animated during a frame switch). */
  displayA: number;
  script: Script;
  depth: Depth;
  highlight: DialHighlight;
  rotating: boolean;
}

const { c } = DIAL;
const norm = (x: number) => ((x % 360) + 360) % 360;
/** SVG rotation that lays text along the ring at λ, flipped so it never reads upside down. */
const uprightTangent = (lambda: number) => {
  const r = norm(90 - (180 + lambda));
  return r > 90 && r < 270 ? r - 180 : r;
};

/** Deterministic star field (Park–Miller LCG) so the background never shimmers. */
const STARS = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 160 }, () => ({ x: rnd() * 1040 - 20, y: rnd() * 1040 - 20, r: rnd() * 1.3 + 0.2, o: rnd() * 0.5 + 0.15 }));
})();

const StarField = memo(function StarField() {
  const stars = STARS;
  return (
    <g aria-hidden>
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#fff" opacity={st.o} />
      ))}
    </g>
  );
});

export function CelestialDial({ s, displayA, script, depth, highlight, rotating }: Props) {
  const { L } = s;
  const lamS = L.sunTropical;
  const lamM = L.moonTropical;
  const E = L.elongation;
  // Sidereal rings are drawn at tropical λ = sidereal + A.
  const sidToTrop = (x: number) => x + displayA;
  const sunRashi = Math.floor(norm(lamS - displayA) / 30);
  const moonNak = Math.floor(norm(lamM - displayA) / NAKSHATRA_SPAN);
  const tithiIdx = Math.floor(E / 12);
  const karanaHalf = Math.floor(E / 6) % 2;
  const scholar = depth === 'scholar';
  const beginner = depth === 'beginner';
  const hl = (k: DialHighlight) => highlight === k;

  const [sx, sy] = polar(lamS, DIAL.sunR);
  const [mx, my] = polar(lamM, DIAL.moonR);
  const yogaLam = sidToTrop(norm(L.sunSidereal + L.moonSidereal));

  return (
    <svg viewBox="-20 -20 1040 1040" className="h-auto w-full select-none" role="img" aria-label="Celestial dial showing the Sun and Moon against the Rashi and Nakshatra rings">
      <defs>
        <radialGradient id="sky" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1a1b46" />
          <stop offset="70%" stopColor="#0c0d24" />
          <stop offset="100%" stopColor="#07070f" />
        </radialGradient>
        <radialGradient id="sunGlow">
          <stop offset="0%" stopColor="#fff4c2" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#f5a524" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="elong" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#e8e6f0" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx={c} cy={c} r={DIAL.scaleOuter + 18} fill="url(#sky)" />
      <StarField />

      {/* Fixed tropical degree scale: does not rotate when the Ayanamsha changes */}
      <g opacity={0.7}>
        <circle cx={c} cy={c} r={DIAL.scaleInner} fill="none" stroke="#3a3d6e" strokeWidth={1} />
        {Array.from({ length: 72 }, (_, i) => {
          const t = tick(i * 5, DIAL.scaleInner, i % 6 === 0 ? DIAL.scaleOuter + 4 : i % 2 === 0 ? DIAL.scaleOuter - 4 : DIAL.scaleInner + 7);
          return <line key={i} {...t} stroke="#6b6f9e" strokeWidth={i % 6 === 0 ? 1.5 : 1} />;
        })}
        {!beginner &&
          Array.from({ length: 12 }, (_, i) => {
            const [x, y] = polar(i * 30, DIAL.scaleOuter + 16);
            return (
              <text key={i} x={x} y={y} fontSize={13} fill="#8f93c4" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                {i * 30}°
              </text>
            );
          })}
      </g>

      {/* Rashi ring (sidereal, rotates with the Ayanamsha) */}
      <g>
        {RASHIS.map((r, i) => {
          const l1 = sidToTrop(i * 30);
          const active = i === sunRashi;
          const [tx, ty] = polar(l1 + 15, (DIAL.rashiOuter + DIAL.rashiInner) / 2 + 17);
          const [gx, gy] = polar(l1 + 15, (DIAL.rashiOuter + DIAL.rashiInner) / 2 - 17);
          return (
            <g key={r.iast}>
              <path
                d={sectorPath(l1, l1 + 30, DIAL.rashiInner, DIAL.rashiOuter)}
                fill={active ? (hl('rashi') ? '#f5a52455' : '#f5a52430') : i % 2 ? '#14163a' : '#101231'}
                stroke="#2c2f63"
                strokeWidth={1}
              />
              <text x={gx} y={gy} fontSize={22} textAnchor="middle" dominantBaseline="middle" fill={active ? '#ffd166' : '#a7aad6'}>
                {r.glyph + '\uFE0E'}
              </text>
              <text
                x={tx}
                y={ty}
                fontSize={script === 'deva' ? 16 : 14}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={active ? '#ffd166' : '#c9cbe6'}
                className={script === 'deva' ? 'font-deva' : ''}
              >
                {nm(r, script)}
              </text>
            </g>
          );
        })}
      </g>

      {/* Nakshatra ring + Pada ticks */}
      <g>
        {NAKSHATRAS.map((n, i) => {
          const l1 = sidToTrop(i * NAKSHATRA_SPAN);
          const active = i === moonNak;
          const [tx, ty] = polar(l1 + NAKSHATRA_SPAN / 2, (DIAL.nakOuter + DIAL.nakInner) / 2);
          const label = beginner ? String(i + 1) : nm(n, script);
          return (
            <g key={n.iast}>
              <path
                d={sectorPath(l1, l1 + NAKSHATRA_SPAN, DIAL.nakInner, DIAL.nakOuter)}
                fill={active ? (hl('nakshatra') ? '#e8e6f055' : '#e8e6f02a') : i % 2 ? '#0f1030' : '#12143a'}
                stroke="#2a2d5e"
                strokeWidth={1}
              />
              <text
                x={tx}
                y={ty}
                fontSize={beginner ? 15 : script === 'deva' ? 12 : 10.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={active ? '#ffffff' : '#9da1cc'}
                transform={`rotate(${uprightTangent(l1 + NAKSHATRA_SPAN / 2)} ${tx} ${ty})`}
                className={script === 'deva' ? 'font-deva' : ''}
              >
                {label}
              </text>
            </g>
          );
        })}
        {!beginner &&
          Array.from({ length: 108 }, (_, i) =>
            i % 4 === 0 ? null : <line key={i} {...tick(sidToTrop(i * PADA_SPAN), DIAL.nakInner, DIAL.nakInner + 7)} stroke="#4b4f86" strokeWidth={1} />,
          )}
      </g>

      {/* Ayanamsha wedge: vernal equinox (fixed) vs sidereal zero (rotating) */}
      <g filter={rotating || hl('ayanamsha') ? 'url(#glow)' : undefined}>
        <line {...tick(0, DIAL.tithiOuter + 6, DIAL.scaleOuter + 6)} stroke="#7dd3fc" strokeWidth={2} strokeDasharray="6 5" />
        <line {...tick(sidToTrop(0), DIAL.nakInner, DIAL.rashiOuter + 6)} stroke="#f5a524" strokeWidth={2.5} />
        {Math.abs(displayA) > 0.05 && (
          <path d={arcPath(Math.min(0, displayA), Math.max(0, displayA), DIAL.rashiOuter + 3)} stroke="#f5a524" strokeWidth={5} fill="none" opacity={rotating || hl('ayanamsha') ? 1 : 0.6} />
        )}
        {!beginner && (
          <text {...(() => { const [x, y] = polar(displayA / 2, DIAL.nakInner - 18); return { x, y }; })()} fontSize={12} fill="#f5a524" textAnchor="middle" className="font-mono">
            {formatDMS(displayA, 0)}
          </text>
        )}
      </g>

      {/* Tithi ring: 30 × 12° wedges anchored to the Sun */}
      <g>
        {Array.from({ length: 30 }, (_, i) => {
          const l1 = lamS + i * 12;
          const active = i === tithiIdx;
          const shukla = i < 15;
          let fill = shukla ? '#1b1d4a' : '#0d0e26';
          if (active) fill = hl('tithi') || hl('karana') ? '#ffd16666' : '#ffd16638';
          const [tx, ty] = polar(l1 + 6, (DIAL.tithiInner + DIAL.tithiOuter) / 2);
          return (
            <g key={i}>
              <path d={sectorPath(l1, l1 + 12, DIAL.tithiInner, DIAL.tithiOuter)} fill={fill} stroke="#2e3168" strokeWidth={1} />
              <text x={tx} y={ty} fontSize={11} fill={active ? '#fff4c2' : shukla ? '#b9bcdf' : '#6d70a0'} textAnchor="middle" dominantBaseline="middle" className="font-mono">
                {(i % 15) + 1}
              </text>
            </g>
          );
        })}
        {hl('karana') && (
          <path d={sectorPath(lamS + tithiIdx * 12 + karanaHalf * 6, lamS + tithiIdx * 12 + karanaHalf * 6 + 6, DIAL.tithiInner - 10, DIAL.tithiInner - 2)} fill="#ffd166" />
        )}
      </g>

      {/* Elongation arc Δλ from Sun to Moon */}
      <path d={arcPath(lamS, lamM, DIAL.tithiOuter + 12)} stroke="url(#elong)" strokeWidth={hl('tithi') ? 6 : 3.5} fill="none" filter="url(#glow)" opacity={0.9} />
      <line x1={c} y1={c} x2={sx} y2={sy} stroke="#ffd166" strokeOpacity={0.35} strokeWidth={1.5} />
      <line x1={c} y1={c} x2={mx} y2={my} stroke="#e8e6f0" strokeOpacity={0.35} strokeWidth={1.5} />

      {/* Yoga pointer (sidereal sum) */}
      {(hl('yoga') || scholar) && (
        <g opacity={hl('yoga') ? 1 : 0.55}>
          <line {...tick(yogaLam, DIAL.nakInner - 10, DIAL.nakOuter)} stroke="#c4b5fd" strokeWidth={hl('yoga') ? 4 : 2} />
          <text {...(() => { const [x, y] = polar(yogaLam, DIAL.nakInner - 22); return { x, y }; })()} fontSize={11} fill="#c4b5fd" textAnchor="middle" dominantBaseline="middle">
            Yoga
          </text>
        </g>
      )}

      {/* Earth */}
      <circle cx={c} cy={c} r={DIAL.earthR} fill="#1d4ed8" stroke="#93c5fd" strokeWidth={2} />
      <text x={c} y={c + DIAL.earthR + 18} fontSize={13} fill="#93c5fd" textAnchor="middle">
        {script === 'deva' ? 'भू' : 'Bhū'}
      </text>

      {/* Sun */}
      <g transform={`translate(${sx} ${sy})`}>
        <circle r={46} fill="url(#sunGlow)" />
        <circle r={18} fill="#ffd166" stroke="#fff4c2" strokeWidth={2} />
        {!beginner && (
          <text y={-34} fontSize={13} fill="#ffd166" textAnchor="middle" className="font-mono">
            ☉ {formatDMS(L.sunSidereal, 0)}
          </text>
        )}
      </g>

      {/* Moon with phase: lit limb always faces the Sun */}
      <g transform={`translate(${mx} ${my})`} filter="url(#glow)">
        <circle r={17} fill="#1e1f38" stroke="#e8e6f0" strokeOpacity={0.5} strokeWidth={1.5} />
        <path d={moonLitPath(E, 17)} fill="#ece9f6" transform={`rotate(${sunwardRotation(lamS)})`} />
      </g>
      {!beginner && (
        <text x={mx} y={my + 34} fontSize={13} fill="#e8e6f0" textAnchor="middle" className="font-mono">
          ☾ {formatDMS(L.moonSidereal, 0)}
        </text>
      )}

      {/* Elongation readout */}
      <text x={c} y={c - DIAL.earthR - 14} fontSize={beginner ? 18 : 15} fill="#fff4c2" textAnchor="middle" className="font-mono">
        E = {E.toFixed(beginner ? 1 : 3)}°
      </text>
    </svg>
  );
}
