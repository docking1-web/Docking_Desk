/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FEED_URL?: string;
  readonly VITE_STATUS_URL?: string;
  readonly VITE_ANSWER_URL?: string;
}

/** Chrome and Edge. Absent in other browsers, which use a plain popup instead. */
interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  readonly window: Window | null;
}

interface Window {
  documentPictureInPicture?: DocumentPictureInPicture;
}
