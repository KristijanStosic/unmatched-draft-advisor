import { fileURLToPath } from "node:url"
import { join } from "node:path"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runDeckSync } from "./scripts/syncDecks.mjs"
import { runSidekickSync } from "./scripts/syncSidekicks.mjs"

const root = fileURLToPath(new URL(".", import.meta.url))
const decksDirectory = join(root, "public", "decks")

// Keeps src/data/decks.json in sync with public/decks: on start-up, and (in dev)
// whenever a card image is added, renamed or removed, without restarting the server.
function deckSync() {
  const sync = () => runDeckSync({ root }).catch((error) => console.error("[decks]", error.message))
  return {
    name: "deck-sync",
    async buildStart() {
      await sync()
    },
    configureServer(server) {
      server.watcher.add(decksDirectory)
      let timer
      const onChange = (file) => {
        if (!file.replaceAll("\\", "/").includes("/public/decks/")) return
        if (!/\.(avif|jpe?g|png|webp)$/i.test(file)) return
        clearTimeout(timer)
        timer = setTimeout(sync, 200)
      }
      server.watcher.on("add", onChange).on("unlink", onChange)
    },
  }
}

// Same idea for sidekick portraits: keeps src/data/sidekickImages.json in sync with public/sidekicks.
function sidekickSync() {
  const sync = () => runSidekickSync({ root }).catch((error) => console.error("[sidekicks]", error.message))
  return {
    name: "sidekick-sync",
    async buildStart() {
      await sync()
    },
    configureServer(server) {
      server.watcher.add(join(root, "public", "sidekicks"))
      let timer
      const onChange = (file) => {
        if (!file.replaceAll("\\", "/").includes("/public/sidekicks/")) return
        if (!/\.(avif|jpe?g|png|webp)$/i.test(file)) return
        clearTimeout(timer)
        timer = setTimeout(sync, 200)
      }
      server.watcher.on("add", onChange).on("unlink", onChange)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), deckSync(), sidekickSync()],
  resolve: {
    alias: {
      // Replaces path.resolve(__dirname, "./src")
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    }
  },
})
