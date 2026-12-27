export interface AppFrameProps {
  /** The address to open. */
  url: string;
  /** Changing it loads the page again from scratch. */
  reloadKey: number;
  /** Called when the page asks to return to the app list. */
  onExit: () => void;
  /** Filled by the frame: steps one page back inside the opened app; false when there is no earlier step. */
  stepBack: { current: (() => boolean) | null };
  /** Called with each text message the opened page posts to the phone app. */
  onMessage?: (message: string) => void;
}
