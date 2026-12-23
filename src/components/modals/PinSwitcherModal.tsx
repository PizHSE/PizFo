import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Delete, KeyRound, ShieldCheck, UserCheck, X } from 'lucide-react';
import { db } from '../../db/database';
import { useAppContext } from '../../context/AppContext';
import { useI18n } from '../../i18n/I18nContext';
import type { Member } from '../../types/models';

export function PinSwitcherModal() {
  const { pinModalOpen, setPinModalOpen, activeMember, setActiveMemberId } = useAppContext();
  const { t } = useI18n();
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [matchedMembers, setMatchedMembers] = useState<Member[]>([]);

  useEffect(() => {
    if (pinModalOpen) {
      setPinInput('');
      setError(null);
      setMatchedMembers([]);
    }
  }, [pinModalOpen]);

  const evaluatePin = (nextPin: string) => {
    setError(null);
    if (nextPin.length < 4) {
      setMatchedMembers([]);
      return;
    }

    const activeList = members.filter((m) => m.isActive);
    const matches = activeList.filter((m) => m.pin === nextPin);

    if (matches.length === 1) {
      setActiveMemberId(matches[0].id);
      setPinModalOpen(false);
    } else if (matches.length > 1) {
      setMatchedMembers(matches);
    } else {
      setError(t('pin.invalid'));
      setMatchedMembers([]);
    }
  };

  const handleDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    evaluatePin(next);
  };

  const handleBackspace = () => {
    const next = pinInput.slice(0, -1);
    setPinInput(next);
    setError(null);
    setMatchedMembers([]);
  };

  const handleClear = () => {
    setPinInput('');
    setError(null);
    setMatchedMembers([]);
  };

  useEffect(() => {
    if (!pinModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinModalOpen(false);
      } else if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!pinModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Crew PIN Switcher"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t('pin.title')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('pin.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPinModalOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="Close PIN Switcher"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {/* Active Operator Banner */}
          {activeMember && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-emerald-500" />
                <span className="text-slate-500 dark:text-slate-400">Current:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeMember.rank} {activeMember.lastName}
                </span>
              </div>
              <span className="font-mono-tabular rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                #{activeMember.badgeNumber}
              </span>
            </div>
          )}

          {/* PIN Dots */}
          <div className="mb-4 flex flex-col items-center">
            <div className="flex gap-3">
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pinInput.length;
                return (
                  <div
                    key={idx}
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 text-xl font-bold transition-colors ${
                      filled
                        ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        : 'border-slate-300 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-950'
                    }`}
                  >
                    {filled ? '•' : ''}
                  </div>
                );
              })}
            </div>
            {error && (
              <p className="mt-2.5 text-center text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
          </div>

          {/* Multiple matches for shared default PIN (e.g. 1234) */}
          {matchedMembers.length > 1 ? (
            <div className="mb-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Multiple crew members share PIN {pinInput} — select operator:
              </p>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {matchedMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setActiveMemberId(m.id);
                      setPinModalOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-amber-500 hover:bg-amber-500/10 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-amber-500"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {m.firstName} {m.lastName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {m.rank} • Badge #{m.badgeNumber}
                      </div>
                    </div>
                    <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {m.role}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Re-enter PIN
              </button>
            </div>
          ) : (
            /* Tactile 4-digit Keypad */
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="font-mono-tabular flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-900 transition active:scale-95 hover:border-amber-500/60 hover:bg-amber-500/10 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-amber-500/60"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleClear}
                className="flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-600 transition active:scale-95 hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="font-mono-tabular flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-900 transition active:scale-95 hover:border-amber-500/60 hover:bg-amber-500/10 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-amber-500/60"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition active:scale-95 hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Backspace"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Demo Hint Footer */}
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-[11px] text-slate-600 dark:bg-slate-950/70 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
              Demo PINs: <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">1234</strong> (Chief/Capt/Prob) or{' '}
              <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">2109</strong> (Lt)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
