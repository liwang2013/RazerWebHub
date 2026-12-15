import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync } from "node:fs";
const licenses = ["three", "lucide"]
  .map((name) => readFileSync("node_modules/" + name + "/LICENSE", "utf8"))
  .join("\n");
export default defineConfig({
  base: "./",
  plugins: [
    viteSingleFile(),
    {
      name: "include-notices",
      enforce: "post",
      transformIndexHtml(html) {
        return html + "\n<!--\n" + licenses + "\n-->";
      },
    },
  ],
  build: { target: "es2022", assetsInlineLimit: 2000000 },
});
