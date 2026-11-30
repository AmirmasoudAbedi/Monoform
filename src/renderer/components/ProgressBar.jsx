import { useMemo } from 'react';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`;
}

function createWaveform(seed = '') {
  let seedValue = 0;
  for (let index = 0; index < String(seed).length; index += 1) {
    seedValue = (seedValue * 31 + String(seed).charCodeAt(index)) >>> 0;
  }

  return Array.from({ length: 64 }, (_, index) => {
    const envelope = 0.32 + 0.68 * Math.abs(Math.sin(index * 0.19 + seedValue));
    const texture = Math.abs(
      Math.sin((index + seedValue) * 12.9898) *
        Math.cos((index + seedValue) * 4.1414),
    );
    return 4 + Math.round(envelope * texture * 17);
  });
}

export default function ProgressBar({
  currentTime,
  duration,
  onSeek,
  className = '',
  waveformSeed = '',
  isPlaying = false,
}) {
  const max = Number.isFinite(duration) && duration > 0 ? duration : 1;
  const value = Math.max(0, Math.min(currentTime || 0, max));
  const progress = (value / max) * 100;
  const bars = useMemo(() => createWaveform(waveformSeed), [waveformSeed]);

  return (
    <div className={`progress-control ${className}`}>
      <span className="progress-time">{formatTime(value)}</span>
      <div
        className={`waveform ${isPlaying ? 'is-playing' : ''}`}
        style={{ '--progress': `${progress}%` }}
      >
        <div className="waveform-bars" aria-hidden="true">
          {bars.map((height, index) => (
            <span
              className="waveform-bar"
              key={index}
              style={{ '--bar-height': `${height}px` }}
            />
          ))}
        </div>
        <div className="waveform-bars waveform-played" aria-hidden="true">
          {bars.map((height, index) => (
            <span
              className="waveform-bar"
              key={index}
              style={{ '--bar-height': `${height}px` }}
            />
          ))}
        </div>
        <input
          className="waveform-seek"
          type="range"
          min="0"
          max={max}
          step="0.05"
          value={value}
          disabled={!duration}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="Playback position"
        />
      </div>
      <span className="progress-time">{formatTime(duration)}</span>
    </div>
  );
}
