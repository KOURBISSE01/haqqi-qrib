import type { Lang } from './offline';
import { apiUrl } from './lib/api';
import { speechLocale } from './lib/i18n';

let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

function stopAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = '';
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

function speakBrowser(text: string, lang: Lang, onEnd?: () => void): boolean {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const locale = speechLocale(lang);
  const prefix = locale.split('-')[0];
  const preferred = voices.find(voice => voice.lang.toLowerCase().startsWith(prefix));
  if (preferred) utterance.voice = preferred;
  utterance.lang = locale;
  utterance.rate = 0.92;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

/**
 * Lecture vocale : API /voice/speak si configurée, sinon synthèse du navigateur.
 * Retourne true si une lecture a démarré.
 */
export async function speakText(text: string, lang: Lang, onEnd?: () => void): Promise<boolean> {
  stopSpeaking();
  try {
    const response = await fetch(apiUrl('/voice/speak'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: text }),
    });
    if (response.ok) {
      const blob = await response.blob();
      if (blob.size > 0) {
        currentUrl = URL.createObjectURL(blob);
        const audio = new Audio(currentUrl);
        currentAudio = audio;
        audio.onended = () => { stopAudio(); onEnd?.(); };
        audio.onerror = () => { stopAudio(); speakBrowser(text, lang, onEnd); };
        await audio.play();
        return true;
      }
    }
  } catch {
    // Pas de réseau ou API TTS absente : repli sur la voix du navigateur.
  }
  return speakBrowser(text, lang, onEnd);
}

export function stopSpeaking() {
  stopAudio();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
