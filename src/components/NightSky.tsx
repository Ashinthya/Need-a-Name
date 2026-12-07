// Stars and floating candles. Positions come from a seeded generator so the
// server and the browser render the same thing (no hydration mismatch).

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = seeded(7);

const stars = Array.from({ length: 90 }, () => ({
  top: rand() * 100,
  left: rand() * 100,
  size: rand() * 2 + 0.6,
  delay: rand() * 5,
  duration: 2.5 + rand() * 4,
}));

const candles = Array.from({ length: 14 }, (_, i) => ({
  left: (i / 14) * 100 + rand() * 5,
  top: 6 + rand() * 70,
  height: 34 + rand() * 30,
  delay: rand() * 6,
  duration: 5 + rand() * 4,
  scale: 0.6 + rand() * 0.6,
}));

export default function NightSky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="sky absolute inset-0" />
      {stars.map((s, i) => (
        <span
          key={`s${i}`}
          className="star"
          style={{
            top: `${s.top}%`,
            left: `${s.left}%`,
            width: s.size,
            height: s.size,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        />
      ))}
      {candles.map((c, i) => (
        <div
          key={`c${i}`}
          className="candle"
          style={{
            left: `${c.left}%`,
            top: `${c.top}%`,
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.duration}s`,
            transform: `scale(${c.scale})`,
            opacity: 0.35 + c.scale * 0.5,
          }}
        >
          <span className="flame" style={{ animationDelay: `${c.delay / 3}s` }} />
          <span className="wax" style={{ height: c.height }} />
        </div>
      ))}
      <div className="vignette absolute inset-0" />
    </div>
  );
}
