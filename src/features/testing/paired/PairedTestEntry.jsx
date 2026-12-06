import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { useAuth } from '@/features/auth/context/AuthContext';
import { cn } from '@/lib/cn';
import { pairedRequest, roomLobbyPath } from './pairedApi';
import PairedRoomHeader from './components/PairedRoomHeader';
import MemberAvatar from './components/MemberAvatar';
import PairedEntryCta from './components/PairedEntryCta';
import PairedEntryHistory from './components/PairedEntryHistory';
import { rise } from './components/pairedTheme';
import './components/paired.css';

const ERROR_PATTERNS = [
  {
    test: (m) => m.includes('origin'),
    message:
      'Unable to reach the paired study service from this address. Check your connection or retry.',
  },
  {
    test: (m) => m.includes('sign in'),
    message: 'Please sign in to start or join a paired test session.',
  },
  {
    test: (m) => m.includes('not available'),
    message: 'Paired practice is temporarily unavailable. Please check back shortly.',
  },
  {
    test: (m) => /timeout|network|reach/.test(m),
    message: 'Network timeout connecting to study room. Check your connection and retry.',
  },
];

function formatErrorMessage(raw) {
  if (!raw) return 'Unable to connect to the study room service. Please try again.';
  const msg = String(raw).toLowerCase();
  const matched = ERROR_PATTERNS.find(({ test }) => test(msg));
  return matched ? matched.message : raw;
}

function entryCopy(invitation) {
  return invitation
    ? {
        heading: 'You’re invited to test together',
        intro: 'Join, and the test starts for both of you at the same second.',
      }
    : {
        heading: 'Take this test with a friend',
        intro: 'Send one link. You start together and compare bands at the end.',
      };
}

function SeatPreview({ me, invited }) {
  return (
    <div className="mt-6 flex items-center justify-center">
      <MemberAvatar member={me} isMine size="xl" ring />
      <span aria-hidden="true" className="paired-wire mx-3 h-0.5 w-10 sm:w-16" />
      <span className="relative grid h-16 w-16 place-items-center rounded-full border-2 border-dashed border-[#cdd1f7] bg-white text-2xl font-bold text-[#5a63df] dark:border-[#8f97ff]/40 dark:bg-[#141319] dark:text-[#afb5ff]">
        <span aria-hidden="true" className="paired-seat-pulse absolute inset-0 rounded-full" />
        <span className="sr-only">
          {invited ? 'Your seat is saved' : 'Empty seat for your friend'}
        </span>
        <span aria-hidden="true">{invited ? '✓' : '+'}</span>
      </span>
    </div>
  );
}

export default function PairedTestEntry({ type, invitation }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [history, setHistory] = useState([]);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const me = { display_name: userProfile?.full_name || userProfile?.display_name || 'You' };
  const copy = entryCopy(invitation);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    setPreview(null);

    if (invitation) {
      pairedRequest('preview', null, { token: invitation })
        .then((data) => {
          if (!live) return;
          if (!data.preview) navigate(roomLobbyPath(data), { replace: true });
          else setPreview(data);
        })
        .catch((e) => {
          if (live) setError(formatErrorMessage(e.message));
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    } else {
      setLoading(false);
      pairedRequest('list')
        .then((data) => {
          if (live && Array.isArray(data)) {
            setHistory(data.filter((room) => room.test_type === type));
          }
        })
        .catch(() => {
          // History is optional; the page works without it.
        });
    }

    return () => {
      live = false;
    };
  }, [invitation, navigate, type]);

  // Pressing the button is the agreement to share scores (stated under it).
  const proceed = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await pairedRequest(
        invitation ? 'join' : 'create',
        null,
        invitation ? { token: invitation, consent: true } : { passage_id: id, consent: true }
      );
      navigate(roomLobbyPath(result), { replace: true });
    } catch (e) {
      setError(formatErrorMessage(e.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-full w-full bg-[#f4f3fb] px-3 py-4 sm:px-6 sm:py-6 dark:bg-[#08080a]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <PairedRoomHeader
          testType={type}
          title={invitation ? preview?.title || 'Test with a friend' : 'Test with a friend'}
          duration={preview?.duration_seconds}
        />

        <m.section
          {...rise(0)}
          className={cn(PANEL, 'mx-auto w-full max-w-xl p-5 text-center sm:p-8')}
        >
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
            {copy.heading}
          </h2>
          <p className="mt-2 text-[15px] text-slate-600 dark:text-slate-300">{copy.intro}</p>
          <SeatPreview me={me} invited={Boolean(invitation)} />
          <PairedEntryCta
            error={error}
            busy={busy}
            loading={loading}
            invitation={invitation}
            preview={preview}
            proceed={proceed}
          />
        </m.section>

        {!invitation && (
          <div className="mx-auto w-full max-w-xl">
            <PairedEntryHistory history={history} type={type} passageId={id} />
          </div>
        )}
      </div>
    </main>
  );
}
