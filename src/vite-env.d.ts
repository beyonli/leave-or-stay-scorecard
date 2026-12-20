/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHARE_SHORT_URL?: string;
  readonly VITE_PUBLIC_SITE_URL?: string;
  readonly VITE_MINIPROGRAM_URL_LINK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
