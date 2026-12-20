/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHARE_SHORT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
