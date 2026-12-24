import React from 'react';
import { Volume2 } from 'lucide-react';
import { ENGLISH, SectionHead } from '@/features/testing/report-desk/components/deskUi';
import { useSpeech } from '@/features/testing/report-desk/deskHooks';
import { MouthPicture, hasMouth } from './MouthPicture';

/** English words to hear; plain text where the browser cannot speak. */
function HearButton({ speech, words, own }) {
  const text = words.join(', ');
  const label = words.join(' / ');
  const look = own ? 'rd-b rd-own' : 'rd-b';
  if (!speech.available) return <span className={own ? 'rd-tag' : undefined}>{label}</span>;
  return (
    <button
      type="button"
      className={look}
      aria-pressed={speech.speaking === text}
      onClick={() => speech.say(text)}
    >
      <Volume2 size={16} aria-hidden="true" />
      {label}
    </button>
  );
}

function Sound({ t, item, speech, tagged }) {
  const { sound, name, words, pairs } = item;
  return (
    <div className="rd-mo">
      <span className="rd-face">
        {hasMouth(sound) ? (
          <MouthPicture sound={sound} label={t('soundMouth')} />
        ) : (
          <span className="rd-sound" {...ENGLISH}>
            {sound}
          </span>
        )}
      </span>
      <div>
        <h3 className="rd-h3" {...ENGLISH}>
          {name}
        </h3>
        {tagged && <p className="rd-small">{t('soundExtra')}</p>}
        <div className="rd-act" {...ENGLISH}>
          {words.map((word) => (
            <HearButton key={word} speech={speech} words={[word]} own />
          ))}
          {pairs.slice(0, words.length ? 1 : 2).map((pair) => (
            <HearButton key={pair[0]} speech={speech} words={pair} />
          ))}
        </div>
      </div>
    </div>
  );
}

const LEADS = { found: 'soundsSub', clear: 'soundsClear', unchecked: 'soundsUnchecked' };

export function SoundPractice({ t, practice, headingId }) {
  const speech = useSpeech();
  const { state, sounds, words } = practice;
  return (
    <section className="rd-card" aria-labelledby={headingId}>
      <SectionHead id={headingId} title={t('soundsTitle')} sub={t(LEADS[state])} />
      <p className="rd-small rd-how">
        {t('soundsHow')} {t('soundPairs')}
      </p>
      <div className="rd-snd">
        {sounds.map((item) => (
          <Sound
            key={item.sound}
            t={t}
            item={item}
            speech={speech}
            tagged={state === 'found' && item.extra}
          />
        ))}
      </div>
      {words.length > 0 && (
        <div className="rd-hard">
          <h3 className="rd-h4">{t('hardWords')}</h3>
          <div className="rd-act" {...ENGLISH}>
            {words.map((word) => (
              <HearButton key={word} speech={speech} words={[word]} own />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
