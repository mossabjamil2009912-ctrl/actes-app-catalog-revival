import { Music2 } from "lucide-react";
import { useNocPresentationValue } from "@/components/desk/monitoring/NocPresentationSync";
import { nocTracks as tracks } from "@/components/desk/monitoring/noc-tracks";

/** Track and volume are shared by every device; playback lives in NocMusicPlayer. */
export function NocMusicSettings() {
  const [preset, setPreset] = useNocPresentationValue("musicPreset");
  const [volume, setVolume] = useNocPresentationValue("musicVolume");
  return (
    <section className="noc-music-settings" aria-label="إعدادات النغمات">
      <h2><Music2 size={20} /> نغمات شاشة المحطات</h2>
      <div className="noc-music-options">
        {(Object.keys(tracks) as (keyof typeof tracks)[]).map((key) => (
          <button type="button" key={key} aria-pressed={preset === key} onClick={() => setPreset(key)}>
            <Music2 size={16} /> {tracks[key].label}
          </button>
        ))}
      </div>
      <div className="noc-music-controls">
        <label>
          مستوى صوت النغمة — {Math.round(volume * 100)}٪
          <input
            aria-label="مستوى صوت النغمة"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(volume * 100)}
            onChange={(event) => setVolume(Number(event.target.value) / 100)}
          />
        </label>
      </div>
      <p>اختيار النغمة ومستوى الصوت محفوظان لجميع الأجهزة. الموسيقى تعمل تلقائياً، وزر الكتم في أعلى الشاشة؛ صوت التنبيهات مستقل.</p>
    </section>
  );
}
