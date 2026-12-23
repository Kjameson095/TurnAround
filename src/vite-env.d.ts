/// <reference types="vite/client" />

// Build-time app version injected by vite.config.ts. The launcher serves releases whose
// web build and local server share the same release tag.
declare const __APP_VERSION__: string;
