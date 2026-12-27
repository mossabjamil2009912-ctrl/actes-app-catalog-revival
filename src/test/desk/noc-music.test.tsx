import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NocMusicPlayer } from "@/components/desk/monitoring/NocMusicPlayer";
import { NocMusicSettings } from "@/components/desk/monitoring/NocMusicSettings";
import epic from "@/assets/desk/noc-epic-energy.mp3.local.json";
import synth from "@/assets/desk/noc-synthwave.mp3.local.json";
import tech from "@/assets/desk/noc-tech-pulse.mp3.local.json";

// One shared value store, standing in for the wallboard's presentation provider.
const shared = vi.hoisted(() => ({
  values: { musicPreset: "tech", musicVolume: 0.35 } as Record<string, unknown>,
  listeners: new Set<() => void>(),
}));
vi.mock("@/components/desk/monitoring/NocPresentationSync", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useNocPresentationValue: (key: string) => {
      const value = useSyncExternalStore(
        (notify: () => void) => {
          shared.listeners.add(notify);
          return () => shared.listeners.delete(notify);
        },
        () => shared.values[key],
      );
      return [
        value,
        (next: unknown) => {
          shared.values[key] = next;
          shared.listeners.forEach((notify) => notify());
        },
      ];
    },
  };
});

let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  shared.values = { musicPreset: "tech", musicVolume: 0.35 };
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function Screen() {
  const [on, setOn] = useState(true);
  return (
    <>
      <NocMusicPlayer on={on} onToggle={() => setOn(!on)} onError={() => {}} />
      <NocMusicSettings />
    </>
  );
}

describe("wallboard music", () => {
  it("plays by default, mutes from the top button and switches between all three music models", async () => {
    await act(async () => { render(<Screen />); });
    const player = screen.getByTestId("noc-music-player");
    expect(play).toHaveBeenCalled();
    for (const [label, file] of [["سينمائي ملحمي", epic.url], ["حماسي سريع", synth.url], ["إلكتروني تقني", tech.url]]) {
      await act(async () => fireEvent.click(screen.getByRole("button", { name: label! })));
      expect(player.getAttribute("src")).toContain(file);
      expect(screen.getByRole("button", { name: label! })).toHaveAttribute("aria-pressed", "true");
    }
    fireEvent.change(screen.getByRole("slider", { name: "مستوى صوت النغمة" }), { target: { value: "65" } });
    expect((player as HTMLAudioElement).volume).toBe(0.65);
    play.mockClear();
    pause.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "كتم الموسيقى" }));
    expect(pause).toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل الموسيقى" })));
    expect(play).toHaveBeenCalled();
  });
  it("pauses on leaving the screen", async () => {
    let view!: ReturnType<typeof render>;
    await act(async () => { view = render(<Screen />); });
    pause.mockClear();
    view.unmount();
    expect(pause).toHaveBeenCalled();
  });
  it("starts on the first tap when the browser blocks automatic sound, and not after muting", async () => {
    play.mockRejectedValue(new Error("blocked"));
    await act(async () => { render(<Screen />); });
    expect(play).toHaveBeenCalledTimes(1);
    play.mockResolvedValue();
    await act(async () => { fireEvent.pointerDown(window); });
    expect(play).toHaveBeenCalledTimes(2);
    await act(async () => { fireEvent.pointerDown(window); });
    expect(play).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "كتم الموسيقى" }));
    play.mockClear();
    await act(async () => { fireEvent.pointerDown(window); });
    expect(play).not.toHaveBeenCalled();
  });
});
