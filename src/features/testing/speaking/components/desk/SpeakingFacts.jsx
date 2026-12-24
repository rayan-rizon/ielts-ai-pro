import React from 'react';
import { Activity, AudioLines, Clock, Gauge, Link2 } from 'lucide-react';
import { spokenTime } from '@/features/testing/report-desk/deskStrings';
import { ENGLISH, Seen, Track } from '@/features/testing/report-desk/components/deskUi';

const SLOWEST_NATURAL = 110;
const FASTEST_NATURAL = 150;
const paceAt = (pace) => ((pace - 40) / (220 - 40)) * 100;
const PACE_ZONE = [paceAt(SLOWEST_NATURAL), paceAt(FASTEST_NATURAL)];

function paceVerdict(pace) {
  if (pace < SLOWEST_NATURAL) return 'paceSlow';
  return pace > FASTEST_NATURAL ? 'paceFast' : 'paceGood';
}

function clarityVerdict(clarity) {
  if (clarity >= 80) return 'clarityHigh';
  return clarity >= 60 ? 'clarityMiddle' : 'clarityLow';
}

/** One fact: its name, the figure with a small scale beside it, and what it means. */
function Tile({ icon: Icon, label, value, unit, scale, children }) {
  return (
    <div>
      <h3>
        <Icon size={14} aria-hidden="true" />
        {label}
      </h3>
      <div className="rd-figure">
        <strong className="rd-num">
          {value}
          {unit && <small>{unit}</small>}
        </strong>
        {scale}
      </div>
      {children}
    </div>
  );
}

/** A fact the test could not give says why, so nothing silently disappears. */
const Missing = ({ t, icon: Icon, label, reason }) => (
  <div className="rd-gone">
    <h3>
      <Icon size={14} aria-hidden="true" />
      {label}
    </h3>
    <strong>{t('notMeasured')}</strong>
    <p>{t(reason)}</p>
  </div>
);

function SpokenTime({ t, delivery: { speakingMs, words, answerCount } }) {
  const timed = speakingMs !== null;
  return (
    <Tile
      icon={Clock}
      label={t(timed ? 'speakTime' : 'statWords')}
      value={timed ? spokenTime(t, speakingMs) : words}
    >
      <p>
        {t('speakAnswers')}: <span className="rd-num">{answerCount}</span>
      </p>
    </Tile>
  );
}

function Pace({ t, delivery }) {
  const { wordsPerMinute: pace, timedAnswers } = delivery;
  const label = t('speakPace');
  if (pace === null) {
    const reason = timedAnswers ? 'paceTooShort' : 'paceNoTimes';
    return <Missing t={t} icon={Gauge} label={label} reason={reason} />;
  }
  return (
    <Tile
      icon={Gauge}
      label={label}
      value={pace}
      unit={t('paceUnit')}
      scale={<Track zone={PACE_ZONE} pin={paceAt(pace)} />}
    >
      <p>{t(paceVerdict(pace))}</p>
    </Tile>
  );
}

function Measured({ t, icon, label, value, verdict, reason }) {
  if (value === null) return <Missing t={t} icon={icon} label={label} reason={reason} />;
  return (
    <Tile
      icon={icon}
      label={label}
      value={value}
      unit={t('outOf100')}
      scale={<Track fill={value} />}
    >
      <p>{t(verdict(value))}</p>
    </Tile>
  );
}

const rhythmVerdict = (rhythm) => (rhythm >= 70 ? 'rhythmHigh' : 'rhythmLow');

function Sound({ t, delivery: { clarity, prosody, sampleCount } }) {
  return (
    <>
      <Measured
        t={t}
        icon={AudioLines}
        label={t('speakClarity')}
        value={clarity}
        verdict={clarityVerdict}
        reason="noSample"
      />
      <Measured
        t={t}
        icon={Activity}
        label={t('speakRhythm')}
        value={prosody}
        verdict={rhythmVerdict}
        reason={sampleCount ? 'noRhythm' : 'noSample'}
      />
    </>
  );
}

function Links({ t, words }) {
  return (
    <Tile icon={Link2} label={t('speakLinks')} value={words.length}>
      {words.length ? <p {...ENGLISH}>{words.slice(0, 5).join(', ')}</p> : <p>{t('linksNone')}</p>}
    </Tile>
  );
}

/** How the learner spoke: time, pace, clarity, rhythm and linking phrases. */
export function SpeakingFacts({ t, delivery }) {
  // Without a sound sample, clarity and rhythm share one tile and one reason.
  const silent = !delivery.sampleCount && delivery.clarity === null && delivery.prosody === null;
  return (
    <Seen
      early
      className={silent ? 'rd-card rd-stats rd-speak rd-four' : 'rd-card rd-stats rd-speak'}
    >
      <SpokenTime t={t} delivery={delivery} />
      <Pace t={t} delivery={delivery} />
      {silent ? (
        <Missing
          t={t}
          icon={AudioLines}
          label={`${t('speakClarity')} / ${t('speakRhythm')}`}
          reason="noSample"
        />
      ) : (
        <Sound t={t} delivery={delivery} />
      )}
      <Links t={t} words={delivery.linkingWords} />
    </Seen>
  );
}
