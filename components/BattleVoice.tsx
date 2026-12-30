"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";
import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";

const native = registerPlugin<{
  listen(): Promise<{ text: string }>;
  stop(): Promise<void>;
}>("BattleSpeech");

interface Recognizer {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: (event: { error: string }) => void;
}
type BrowserSpeech = new () => Recognizer;
const unsupported = "Speech recognition is unavailable here. Try Chrome or use tap controls.";

function recognize(signal: AbortSignal): Promise<string> {
  if (Capacitor.getPlatform() === "android") {
    const cancel = () => { void native.stop().catch(() => {}); };
    signal.addEventListener("abort", cancel);
    return native.listen().then(r => r.text).finally(() => signal.removeEventListener("abort", cancel));
  }
  const w = window as Window & { SpeechRecognition?: BrowserSpeech; webkitSpeechRecognition?: BrowserSpeech };
  const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Speech) throw Error(unsupported);
  return new Promise((resolve, reject) => {
    const rec = new Speech();
    rec.lang = "en-US";
    const cancel = () => rec.abort();
    signal.addEventListener("abort", cancel);
    let text = "";
    rec.onresult = e => { text = e.results[0]?.[0]?.transcript.trim() ?? ""; };
    rec.onerror = e => {
      if (e.error === "no-speech") return;
      reject(Error(e.error === "not-allowed" ? "Allow microphone access to use voice commands."
        : e.error === "network" ? "Speech service unavailable. Check your connection." : unsupported));
    };
    rec.onend = () => {
      signal.removeEventListener("abort", cancel);
      resolve(text);
    };
    rec.start();
  });
}

export function BattleVoice({ disabled, audio, command }: {
  disabled: boolean;
  audio: RefObject<HTMLAudioElement | null>;
  command: (text: string) => string | false;
}) {
  const [message, setMessage] = useState("");
  const session = useRef<AbortController | null>(null);
  const latest = useRef(command);
  useEffect(() => { latest.current = command; }, [command]);

  function stop() {
    session.current?.abort();
  }
  useEffect(() => {
    if (disabled) stop();
    const visibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
    };
  }, [disabled]);

  function toggle() {
    if (session.current) return stop();
    const controller = new AbortController();
    const { signal } = controller;
    session.current = controller;
    const music = audio.current;
    const volume = music?.volume;
    if (music) music.volume = Math.min(music.volume, .07);
    setMessage("Say “Gojo use Hollow Purple on the left”");
    let idle = window.setTimeout(stop, 25000);
    let restart: number;
    signal.addEventListener("abort", () => {
      clearTimeout(idle);
      clearTimeout(restart);
      if (music && volume !== undefined) music.volume = volume;
      session.current = null;
      setMessage("");
    });
    async function listen() {
      try {
        const text = await recognize(signal);
        if (signal.aborted || document.hidden) return;
        if (!text) return stop();
        const feedback = latest.current(text);
        if (feedback === false) return stop();
        setMessage(feedback);
        clearTimeout(idle);
        idle = window.setTimeout(stop, 25000);
        restart = window.setTimeout(listen, 180);
      } catch (error) {
        if (!signal.aborted) {
          toast.error(error instanceof Error ? error.message : unsupported);
          stop();
        }
      }
    }
    void listen();
  }

  return <>
    <button type="button" className="deck-trigger" title="Voice commands" aria-label="Voice commands"
      aria-pressed={!!message} disabled={disabled} onClick={toggle}>
      <Mic size={19}/>
    </button>
    {message && createPortal(
      <div className="fixed z-[150] top-[max(4px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex w-[min(96vw,26rem)] items-center gap-3 rounded-xl border border-red-400/60 bg-[#1c1015] py-2 pl-4 pr-2 text-white shadow-xl">
        <span className="flex items-center gap-1 text-red-400 motion-safe:animate-pulse" aria-hidden="true">
          {[8,18,26,14,8].map((height,i) => <i key={i} className="w-0.5 rounded bg-current" style={{height}}/>)}
        </span>
        <div className="flex-1 text-sm" role="status">
          <strong className="block text-[10px] uppercase tracking-widest text-red-300">Listening</strong>
          {message}
        </div>
        <button type="button" onClick={stop} className="grid size-11 place-items-center rounded-lg bg-red-400/20" aria-label="Stop listening"><Square fill="currentColor" size={15}/></button>
      </div>, document.body)}
  </>;
}
