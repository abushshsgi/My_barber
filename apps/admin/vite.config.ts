import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const devApiTarget = env.DEV_API_TARGET?.trim() || "http://127.0.0.1:8000";

  return {
    server: {
      host: true,
      proxy: {
        "/api/v1": {
          target: devApiTarget,
          changeOrigin: true,
          secure: false,
        },
        "/media": {
          target: devApiTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    plugins: [
      TanStackRouterVite({
        autoCodeSplitting: true,
      }),
      react(),
      tailwindcss(),
      tsconfigPaths(),
    ],
    build: {
      outDir: "dist/client",
      emptyOutDir: true,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("recharts")) return "vendor-recharts";
            if (id.includes("lucide-react")) return "vendor-lucide";
            if (id.includes("@radix-ui")) return "vendor-radix";
            if (id.includes("@tanstack/react-query") || id.includes("@tanstack/query-core")) {
              return "vendor-query";
            }
            if (id.includes("@tanstack/react-router") || id.includes("@tanstack/router-core")) {
              return "vendor-router";
            }
            if (id.includes("date-fns")) return "vendor-date-fns";
            if (id.includes("react-hook-form") || id.includes("@hookform")) return "vendor-forms";
          },
        },
      },
    },
  };
});
