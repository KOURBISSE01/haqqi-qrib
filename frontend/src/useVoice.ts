import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from './offline';
import { apiUrl } from './lib/api';
import { speechLocale } from './lib/i18n';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>; resultIndex: number }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognition(): SpeechRecognitionConstructor | null {
  const candidate = (window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor });
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

export function useDarijaVoice(language: Lang, onFinalTranscript?: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [sttConfigured, setSttConfigured] = useState(false);
  const [engine, setEngine] = useState<'api' | 'browser'>('browser');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const finalRef = useRef('');
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  });

  useEffect(() => {
    setSupported(Boolean(getRecognition()) || Boolean(navigator.mediaDevices?.getUserMedia));
    const controller = new AbortController();
    fetch(apiUrl('/models/status'), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then((status: { stt?: { configured?: boolean } } | null) => {
        if (controller.signal.aborted || !status) return;
        setSttConfigured(Boolean(status.stt?.configured));
        if (status.stt?.configured) setEngine('api');
      })
      .catch(() => { /* statut indisponible : moteur navigateur */ });
    return () => {
      controller.abort();
      recognitionRef.current?.abort();
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  const stopRecording = useCallback(() => {
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  const requestMicrophone = useCallback(async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSupported(false);
      setError('voiceUnsupported');
      return null;
    }
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      setError(
        name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError'
          ? 'voicePermission'
          : name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'voiceNoDevice'
            : name === 'NotReadableError' || name === 'TrackStartError'
              ? 'voiceBusy'
              : 'voicePermission',
      );
      return null;
    }
  }, []);

  const startListening = useCallback(async () => {
    setError('');
    setTranscript('');

    if (sttConfigured && typeof MediaRecorder !== 'undefined') {
      // API serveur : le micro est obligatoire (envoi audio).
      const stream = await requestMicrophone();
      if (!stream) { setListening(false); return; }
      chunksRef.current = [];
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        setListening(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        if (blob.size === 0) { setError('voiceNoSpeech'); return; }
        const form = new FormData();
        form.append('audio', blob, 'voice.webm');
        try {
          const response = await fetch(apiUrl('/voice/transcribe'), { method: 'POST', body: form });
          if (!response.ok) { setError('voiceError'); return; }
          const payload = await response.json() as { transcript?: string };
          const text = payload.transcript ?? '';
          if (!text) { setError('voiceNoSpeech'); return; }
          setTranscript(text);
          onFinalRef.current?.(text);
        } catch {
          setError('voiceError');
        }
      };
      recorder.start();
      setListening(true);
      return;
    }

    const Recognition = getRecognition();
    if (!Recognition) {
      setSupported(false);
      setError('voiceUnsupported');
      return;
    }
    // Web Speech API (navigateur) gère elle-même la permission micro via recognition.start().
    // On n'appelle pas getUserMedia ici pour ne pas bloquer les PC sans micro / sans permission.

    finalRef.current = '';
    const recognition = new Recognition();
    recognition.lang = speechLocale(language);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = event => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) final += text;
        else interim += text;
      }
      if (final) finalRef.current += final;
      setTranscript(`${finalRef.current}${interim}`.trim());
    };
    recognition.onerror = event => {
      setError(
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'voicePermission'
          : event.error === 'no-speech'
            ? 'voiceNoSpeech'
            : event.error === 'audio-capture'
              ? 'voiceNoDevice'
              : 'voiceError',
      );
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
      const heard = finalRef.current.trim();
      if (heard) onFinalRef.current?.(heard);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError('voiceError');
      setListening(false);
    }
  }, [language, sttConfigured, requestMicrophone]);

  const stopListening = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      stopRecording();
      return;
    }
    recognitionRef.current?.stop();
    setListening(false);
  }, [stopRecording]);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  return {
    listening,
    supported,
    transcript,
    error,
    speaking,
    sttConfigured,
    engine,
    startListening,
    stopListening,
    stopSpeaking,
    setSpeaking,
    clearTranscript: () => setTranscript(''),
    clearError: () => setError(''),
  };
}
