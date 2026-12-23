import { useState } from 'react';
import { Mic, Square, LoaderCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { cx } from '../lib/format.js';
import { speechSupported, useSpeechRecognition } from '../lib/speech.js';

const LANG_KEY = 'smartspend.voiceLang';
const LANGS = [
  { value: 'vi-VN', label: 'VI', example: '“ăn phở 50 nghìn”' },
  { value: 'en-US', label: 'EN', example: '“coffee 4 dollars”' },
];

function initialLang(user) {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGS.some((l) => l.value === saved)) return saved;
  } catch {
    // no storage: fall through to a guess
  }
  return user?.currency === 'VND' || navigator.language?.startsWith('vi') ? 'vi-VN' : 'en-US';
}

/** Mic button for the add-transaction form. Calls onDraft with what the server understood. */
export function VoiceInput({ onDraft }) {
  const { user } = useAuth();
  const [lang, setLang] = useState(() => initialLang(user));
  const [heard, setHeard] = useState('');
  const [parsing, setParsing] = useState(false);
  const [note, setNote] = useState('');

  const speech = useSpeechRecognition({
    lang,
    onFinal: async (text) => {
      setHeard(text);
      setParsing(true);
      try {
        const { draft } = await api('/transactions/parse', { method: 'POST', body: { text } });
        onDraft(draft);
        const missing = [!draft.amount && 'the amount', !draft.categoryId && 'a category'].filter(Boolean);
        setNote(missing.length ? `Filled in what I could. Please add ${missing.join(' and ')}.` : 'Check the details, then press Add.');
      } catch (err) {
        setNote(err.message);
      } finally {
        setParsing(false);
      }
    },
  });

  const chooseLang = (value) => {
    speech.cancel();
    setLang(value);
    try {
      localStorage.setItem(LANG_KEY, value);
    } catch {
      // not remembered, that's fine
    }
  };

  if (!speechSupported) {
    return <p className="rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-xs text-ink-3">Voice input works in Chrome, Edge and Safari.</p>;
  }

  const example = LANGS.find((l) => l.value === lang).example;
  const status = speech.listening ? speech.interim || 'Listening…' : heard ? `“${heard}”` : `Say it, e.g. ${example}`;
  const message = speech.error || (!speech.listening && !parsing && note);

  return (
    <div className="rounded-2xl border-2 border-dashed border-line/30 p-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={speech.listening ? speech.stop : speech.start}
          disabled={parsing}
          aria-label={speech.listening ? 'Stop listening' : 'Speak a transaction'}
          aria-pressed={speech.listening}
          className={cx(
            'relative grid size-12 shrink-0 place-items-center rounded-full border-2 border-line transition-colors disabled:opacity-60',
            speech.listening ? 'bg-[var(--neo-coral)] text-[#14102B]' : 'bg-[var(--neo-yellow)] text-[#14102B] hover:brightness-95',
          )}
        >
          {speech.listening && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--neo-coral)] opacity-40" />}
          {parsing ? <LoaderCircle className="size-5 animate-spin" /> : speech.listening ? <Square className="size-4 fill-current" /> : <Mic className="size-5" />}
        </button>
        <p className={cx('min-w-0 flex-1 text-sm', heard || speech.listening ? 'text-ink' : 'text-ink-3')} aria-live="polite">
          {status}
        </p>
        <div className="inline-flex shrink-0 rounded-lg bg-[var(--surface-alt)] p-0.5" role="group" aria-label="Voice language">
          {LANGS.map((l) => (
            <button
              key={l.value}
              type="button"
              aria-pressed={lang === l.value}
              onClick={() => chooseLang(l.value)}
              className={cx('rounded-md px-2 py-1 text-xs font-semibold transition-colors', lang === l.value ? 'bg-[var(--surface)] text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>
      {message && <p className={cx('mt-2 text-xs', speech.error ? 'text-red-600' : 'text-ink-3')}>{message}</p>}
    </div>
  );
}
