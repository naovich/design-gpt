const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1200, height: 750 } });
    p.on("pageerror", console.log);
    p.on("console", (m) => console.log(m.text().slice(-1100)));
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForTimeout(700);
    await p.click("#dream");
    for (let [n, d] of [
      ["start", 2200],
      ["mid", 4800],
      ["end", 5500],
    ]) {
      await p.waitForTimeout(d);
      await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 94 });
    }
    await p.click("#pause");
    await p.click("#again");
    await p.click("#still");
    await p.waitForTimeout(1200);
    await p.screenshot({ path: "/tmp/back.jpg" });
  } finally {
    await b.close();
  }
})();
