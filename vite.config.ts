import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

function adminMpaRewritePlugin(): Plugin {
  const rewriteAdminUrl = (req: { url?: string }) => {
    const url = req.url ?? "/";
    const pathname = url.split("?")[0];
    if (
      (pathname === "/admin" || pathname.startsWith("/admin/")) &&
      !pathname.includes(".")
    ) {
      req.url = "/admin.html";
    }
  };

  return {
    name: "hackhub-admin-mpa-rewrite",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewriteAdminUrl(req);
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewriteAdminUrl(req);
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react(), adminMpaRewritePlugin()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      input: {
        main: path.resolve(import.meta.dirname, "index.html"),
        admin: path.resolve(import.meta.dirname, "admin.html"),
      },
      output: {
        entryFileNames: "assets/e-[hash].js",
        chunkFileNames: "assets/c-[hash].js",
        assetFileNames: "assets/a-[hash][extname]",
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("@supabase")) return "v-db";
          if (id.includes("framer-motion")) return "v-anim";
          if (id.includes("@tanstack")) return "v-q";
          if (id.includes("react-hook-form") || id.includes("zod")) {
            return "v-f";
          }
          if (id.includes("lucide-react")) return "v-i";
          if (id.includes("react-router") || id.includes("react-dom") || id.includes("/react/")) {
            return "v-r";
          }
          return undefined;
        },
      },
    },
  },
});
