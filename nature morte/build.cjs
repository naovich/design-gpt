const fs = require("fs");
const js = require("esbuild").buildSync({
  entryPoints: ["main.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
fs.writeFileSync(
  "index.html",
  fs
    .readFileSync("index.tpl", "utf8")
    .replace("/*JS*/", () => js.replace(/<\/script/gi, "<\\/script")),
);
