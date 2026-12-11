const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1360, height: 850 } });
    p.on("pageerror", console.log);
    p.on("console", (m) => console.log(m.text().slice(0, 200)));
    await p.goto("file://" + process.cwd() + "/index.html");
    for (let n of process.argv.slice(2)) {
      if (n === "m") await p.setViewportSize({ width: 390, height: 844 });
      else if (n != "1") await p.keyboard.press(n);
      await p.waitForTimeout(1400);
      await p.screenshot({ path: "/tmp/mag" + n + ".jpg", quality: 94 });
    }
  } finally {
    await b.close();
  }
})();
