const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1280, height: 880 } });
    p.on("pageerror", console.log);
    p.on("console", (m) => console.log(m.text().slice(-600)));
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForTimeout(1000);
    for (let i = 0; i < 5; i++) {
      console.log(
        await p.evaluate(() => [
          document.querySelector("video").currentTime,
          document.querySelector("#frame").textContent,
        ]),
      );
      await p.waitForTimeout(1000);
    }
    await p.click("#play");
    await p.click("#next");
    await p.waitForTimeout(350);
    console.log(
      await p.evaluate(() => [
        document.querySelector("video").currentTime,
        document.querySelector("#frame").textContent,
      ]),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.screenshot({ path: "/tmp/vmobile.jpg" });
  } finally {
    await b.close();
  }
})();
