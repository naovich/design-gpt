const fs = require("fs");
let script = require("esbuild").buildSync({
  entryPoints: ["main.js"],
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].text;
fs.writeFileSync(
  "index.html",
  fs
    .readFileSync("page.tpl", "utf8")
    .replace("CLIP", () => fs.readFileSync("../V1/v1.mp4").toString("base64"))
    .replace("AVATAR64",()=>fs.readFileSync("avatar.glb").toString("base64")).replace("/*SCRIPT*/", () => script.replace(/<\/script/gi, "<\\/script")),
);
