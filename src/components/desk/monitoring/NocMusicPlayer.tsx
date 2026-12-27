import { useEffect, useRef } from "react";
import { Music2, VolumeX } from "lucide-react";
import { useNocPresentationValue } from "@/components/desk/monitoring/NocPresentationSync";
import { nocTracks } from "@/components/desk/monitoring/noc-tracks";

/**
 * Wallboard music: on by default. A browser that refuses sound before the
 * first interaction starts it on the first tap or key press instead.
 */
export function NocMusicPlayer({
  on,
  onToggle,
  onError,
}: {
  on: boolean;
  onToggle: () => void;
  onError: (message: string) => void;
}) {
  const [preset] = useNocPresentationValue("musicPreset");
  const [volume] = useNocPresentationValue("musicVolume");
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    if (!on) {
      player.pause();
      return;
    }
    let cancelled = false;
    const retry = () => {
      release();
      if (!cancelled) void player.play().catch(() => {});
    };
    const release = () => {
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown", retry);
    };
    void player.play().catch(() => {
      if (cancelled) return;
      window.addEventListener("pointerdown", retry);
      window.addEventListener("keydown", retry);
    });
    return () => {
      cancelled = true;
      release();
      player.pause();
    };
  }, [preset, on]);

  return (
    <>
      <audio
        ref={audio}
        src={nocTracks[preset].url}
        loop
        preload={on ? "auto" : "none"}
        data-testid="noc-music-player"
        onError={() => onError("تعذر تحميل الموسيقى؛ تحقق من الاتصال ثم أعد المحاولة.")}
      />
      <button
        type="button"
        aria-label={on ? "كتم الموسيقى" : "تشغيل الموسيقى"}
        aria-pressed={on}
        onClick={onToggle}
      >
        {on ? <Music2 size={15} /> : <VolumeX size={15} />}
      </button>
    </>
  );
}
