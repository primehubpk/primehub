import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "primehubmall-preview",
    entrypoint: "./cloudflare/read-only-preview.ts",
    compatibilityDate: "2026-12-04",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      PRIMEHUB_CF_PREVIEW_READONLY: bindings.text("0"),
      PRIMEHUB_DATA_READ_MODE: bindings.text("supabase-primary"),
      SUPABASE_ANON_KEY: bindings.text("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5taHd3eGhhbnZjZXpuaGJyaHJpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNjIxMTksImV4cCI6MjEwNTczODExOX0.06hC_lnUqcKw2Wb_WLN-Gr0ZdM4DAqKPLl2ipRHkyLM"),
      SUPABASE_URL: bindings.text("https://nmhwwxhanvceznhbrhri.supabase.co"),
    },
  }),
});
