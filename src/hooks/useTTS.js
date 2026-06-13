import { useCallback, useRef, useState } from 'react';

/**
 * useTTS — Browser-native Text-to-Speech with debouncing.
 *
 * Speaks a new gesture name only when it differs from the last spoken one,
 * and enforces a cooldown to prevent stuttering on held gestures.
 *
 * @param {object} options
 * @param {number} options.cooldownMs — Min ms between utterances (default 1500)
 * @param {number} options.rate — Speech rate 0.1–10 (default 1.0)
 * @param {number} options.pitch — Pitch 0–2 (default 1.1)
 */
export function useTTS({ cooldownMs = 1500, rate = 1.0, pitch = 1.1 } = {}) {
  const [enabled, setEnabled] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const lastSpokenRef = useRef(null);
  const lastTimeRef = useRef(0);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  /**
   * Pick the best available English voice.
   * Prefers: Google UK English Female → any en-GB → any en-US → first English → default
   */
  const pickVoice = useCallback(() => {
    if (!supported) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    // Priority order
    const preferred = [
      (v) => v.name.includes('Google UK English Female'),
      (v) => v.name.includes('Samantha'),
      (v) => v.lang === 'en-GB',
      (v) => v.lang === 'en-US',
      (v) => v.lang.startsWith('en'),
    ];

    for (const test of preferred) {
      const match = voices.find(test);
      if (match) return match;
    }
    return voices[0];
  }, [supported]);

  /**
   * Speak a gesture name. Debounced — won't repeat the same gesture
   * within the cooldown window.
   */
  const speak = useCallback((text) => {
    if (!supported || !enabled || !text) return;
    if (text === 'Unknown' || text === 'Error: Invalid input') return;

    const now = Date.now();

    // Debounce: same gesture within cooldown
    if (text === lastSpokenRef.current && (now - lastTimeRef.current) < cooldownMs) return;

    // Cancel any in-progress speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = 1.0;

    const voice = pickVoice();
    if (voice) utterance.voice = voice;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);

    lastSpokenRef.current = text;
    lastTimeRef.current = now;
  }, [supported, enabled, cooldownMs, rate, pitch, pickVoice]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      if (prev) window.speechSynthesis?.cancel();
      return !prev;
    });
  }, []);

  return { speak, toggle, enabled, speaking, supported };
}
