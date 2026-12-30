import styles from "./particle-orbits.module.css";

const rings = [
  { angle: -29, radius: 83, depth: .35, count: 68 },
  { angle: 34, radius: 73, depth: .5, count: 54 },
  { angle: -67, radius: 64, depth: .61, count: 46 },
];

export function ParticleOrbits() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 220 190" className={styles.field}>
      {rings.map(({ angle, radius, depth, count }, ring) => (
        <g key={angle} transform={`translate(110 95) rotate(${angle}) scale(1 ${depth})`}>
          <circle r={radius} fill="none" stroke="currentColor" strokeOpacity=".16" strokeWidth=".8" />
          {ring === 0 && <g data-tap-orbit="" opacity="0"><circle cx={radius} r="3.6" fill="currentColor" /></g>}
          <g className={styles.orbit}>
            {Array.from({ length: count }, (_, i) => {
              const phase = i * 2 * Math.PI / count;
              const spread = radius + 3.5 * Math.sin(i * 7.3 + ring);
              const bright = i % 9 === 0;
              return <circle key={i} cx={(Math.cos(phase) * spread).toFixed(3)}
                cy={(Math.sin(phase) * spread).toFixed(3)} r={bright ? 2.8 : 1.55}
                fill="currentColor" opacity={bright ? .95 : .35 + .3 * (1 + Math.cos(phase))} />;
            })}
          </g>
        </g>
      ))}
      <circle cx="110" cy="95" r="3" fill="currentColor" opacity=".75" />
    </svg>
  );
}
