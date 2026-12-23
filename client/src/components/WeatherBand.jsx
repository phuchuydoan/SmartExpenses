import { useEffect, useState } from 'react';
import { WEATHER_IMAGES } from '../lib/weather.js';

const HILLS = {
  clear: { sky: '#B9DCE8', far: '#7FB3B0', mid: '#3E8A84', near: '#0F4C4C', accent: '#E0B04A' },
  cloudy: { sky: '#C5D0D4', far: '#8AA0A3', mid: '#5C7878', near: '#2C4A4A', accent: '#C5D0D4' },
  rain: { sky: '#8AA3AD', far: '#5E7C84', mid: '#3A5C64', near: '#1C3338', accent: '#8AA3AD' },
  neutral: { sky: '#D5E4EA', far: '#A9C2C8', mid: '#6F9396', near: '#3D6366', accent: '#D5E4EA' },
};

function Hills({ state }) {
  const c = HILLS[state] ?? HILLS.neutral;
  return (
    <svg className="weather-hills" viewBox="0 0 375 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="375" height="120" fill={c.sky} />
      {state === 'clear' && <circle cx="312" cy="28" r="16" fill={c.accent} />}
      {state === 'cloudy' && (
        <>
          <ellipse cx="78" cy="30" rx="34" ry="12" fill="#EEF3F4" />
          <ellipse cx="108" cy="26" rx="22" ry="10" fill="#F7FBFC" />
          <ellipse cx="250" cy="34" rx="40" ry="13" fill="#E4EBED" />
        </>
      )}
      {state === 'rain' && (
        <g stroke="#D5E4EA" strokeWidth="1.6" strokeLinecap="round">
          <path d="M46 18v16M78 12v18M118 20v16M168 10v18M214 18v16M262 12v18M312 20v16M338 14v16" />
        </g>
      )}
      <path d="M0 78 L48 52 L92 70 L148 40 L210 68 L268 46 L330 72 L375 58 L375 120 L0 120 Z" fill={c.far} />
      <path d="M0 92 L62 64 L118 86 L176 58 L240 88 L302 66 L375 90 L375 120 L0 120 Z" fill={c.mid} />
      <path d="M0 108 L70 84 L140 104 L210 80 L280 106 L375 88 L375 120 L0 120 Z" fill={c.near} />
    </svg>
  );
}

function Art({ state }) {
  const src = WEATHER_IMAGES[state];
  const [failed, setFailed] = useState(!src);
  useEffect(() => {
    setFailed(!src);
  }, [src]);
  if (src && !failed) {
    return <img className="weather-photo" src={src} alt="" onError={() => setFailed(true)} />;
  }
  return <Hills state={state} />;
}

export function WeatherBand({ weather, compact = false }) {
  return (
    <section className={compact ? 'weather-band weather-band-compact' : 'weather-band'} aria-label={weather.label}>
      <div className="weather-art">
        <Art key={weather.state} state={weather.state} />
      </div>
      <div className="weather-copy">
        <p className="weather-kicker">Today’s spending</p>
        <p className="weather-label">{weather.label}</p>
      </div>
    </section>
  );
}
