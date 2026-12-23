import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

function redirectRoot(): Plugin {
  const send = (
    req: { url?: string },
    res: { writeHead: (code: number, headers: Record<string, string>) => void; end: () => void },
    next: () => void,
  ) => {
    const url = req.url ?? "";
    if (url === "/" || url === "/index.html") {
      res.writeHead(302, { Location: "/Docking_Desk/" });
      res.end();
      return;
    }
    next();
  };
  return {
    name: "redirect-root",
    configureServer(server) {
      server.middlewares.use(send);
    },
    configurePreviewServer(server) {
      server.middlewares.use(send);
    },
  };
}

export default defineConfig({
  base: "/Docking_Desk/",
  plugins: [react(), redirectRoot()],
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
