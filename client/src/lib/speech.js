// Speech-to-text with the browser's Web Speech API (Chrome, Edge, Safari; not Firefox).
// The browser sends the audio to its own speech service; our server only ever sees the text.
import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const speechSupported = Boolean(Recognition);

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow it from the icon in the address bar, then try again.',
  'service-not-allowed': 'Microphone access is blocked. Allow it from the icon in the address bar, then try again.',
  'no-speech': "I didn't hear anything. Tap the mic and speak again.",
  'audio-capture': 'No microphone was found.',
  network: 'Voice input needs an internet connection, and does not work in every browser. Try Chrome, Edge or Safari.',
  'language-not-supported': 'This browser cannot recognise that language.',
};

/**
 * One utterance at a time: start() listens until the user pauses, then calls
 * onFinal(text). `interim` shows the words as they are recognised.
 */
export function useSpeechRecognition({ lang, onFinal }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const current = useRef(null);
  const onFinalRef = useRef(onFinal);
  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const cancel = useCallback(() => {
    const rec = current.current;
    if (!rec) return;
    rec.onend = null; // a cancelled utterance is not used
    rec.abort();
    current.current = null;
    setListening(false);
  }, []);

  const start = useCallback(() => {
    if (!Recognition) return;
    cancel();
    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = '';
    let lastHeard = '';
    rec.onresult = (event) => {
      const results = Array.from(event.results);
      lastHeard = results.map((r) => r[0].transcript).join(' ').trim();
      finalText = results.filter((r) => r.isFinal).map((r) => r[0].transcript).join(' ').trim();
      setInterim(lastHeard);
    };
    rec.onerror = (event) => {
      if (event.error !== 'aborted') setError(ERRORS[event.error] ?? 'Voice input stopped. Please try again.');
    };
    rec.onend = () => {
      current.current = null;
      setListening(false);
      const text = finalText || lastHeard; // Safari sometimes ends without marking a result final
      if (text) onFinalRef.current?.(text);
    };
    setError('');
    setInterim('');
    try {
      rec.start();
      current.current = rec;
      setListening(true);
    } catch {
      setError('Voice input could not start. Please try again.');
    }
  }, [lang, cancel]);

  /** Stops listening early; what was heard so far is still used. */
  const stop = useCallback(() => current.current?.stop(), []);

  useEffect(() => cancel, [cancel]);

  return { listening, interim, error, start, stop, cancel };
}
