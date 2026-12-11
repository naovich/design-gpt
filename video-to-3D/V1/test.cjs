const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1040, height: 940 } });
    p.on("pageerror", console.log);
    p.on("console", (m) => console.log(m.text().slice(-800)));
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForTimeout(600);
    await p.click("[data-tab=compare]");
    for (let n of process.argv.slice(2)) {
      if (isNaN(+n)) await p.click("[data-tab=" + n + "]");
      else
        await p.evaluate((n) => {
          let i = document.querySelector("input");
          i.value = n;
          i.dispatchEvent(new Event("input"));
        }, n);
      await p.waitForTimeout(360);
      await p.screenshot({ path: "/tmp/v" + n + ".jpg", quality: 94 });
    }
  } finally {
    await b.close();
  }
})();
