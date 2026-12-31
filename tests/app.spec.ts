import { test, expect } from "@playwright/test";
test("Bangladesh country → survey → file → Playground", async ({ page }) => {
  await page.goto("./");
  await page
    .getByRole("button", { name: /Bangladesh/ })
    .first()
    .click();
  await page.getByText("2017-18", { exact: true }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").selectOption("50");
  await drawer.getByText("BDPR7RDT.ZIP", { exact: true }).click();
  await expect(drawer.getByText("5530708")).toBeVisible();
  await drawer.getByRole("button", { name: "API", exact: true }).click();
  await expect(page.locator("pre")).toContainText("BDPR7RDT.ZIP");
  await page.getByText("Python", { exact: true }).click();
  await expect(page.locator("pre")).toContainText("requests.get");
});
test("all routes render and fit narrow screens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.locator("svg.world")).toBeVisible();
  for (const id of [
    "overview",
    "countries",
    "surveys",
    "datasets",
    "timeline",
    "academy",
    "structure",
    "dictionary",
    "linkage",
    "indicators",
    "indicators?id=FE_FRTR_W_TFR",
    "coverage",
    "cases?case=sib",
    "api",
    "resources",
  ]) {
    await page.goto("./#" + id);
    await expect(page.locator(".page > *").first()).toBeVisible();
    await expect(page.locator(".page")).not.toBeEmpty();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
        message: id,
        timeout: 2000,
      })
      .toBeLessThanOrEqual(391);
  }
  expect(errors).toEqual([]);
});
test("edit family, test linked records, unknown mother", async ({ page }) => {
  await page.goto("./#structure");
  await expect(
    page.getByRole("button", { name: "PR 5", exact: true }),
  ).toBeVisible();
  await page.getByLabel("共同居住", { exact: true }).uncheck();
  await expect(
    page.getByRole("button", { name: "PR 4", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "BR 0", exact: true }),
  ).toBeVisible();
  await page.getByRole("navigation").getByText("研究案例").click();
  await page.getByText(/SIB ·/).click();
  await expect(
    page.getByRole("cell", { name: "无法判断", exact: true }),
  ).toHaveCount(9);
});
test("local CSV matching, weighted coverage, paths and downloads", async ({
  page,
}) => {
  await page.goto("./#coverage?types=DHS&kinds=BR&range=3");
  await page.locator("input[type=file]").setInputFiles({
    name: "example.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "ISOCountry,Country,Income2019,WHORegion,pop_2019_u5\nBGD,Bangladesh,A,X,30\nXXX,Unmapped,B,Y,70",
    ),
  });
  await expect(page.getByText("30.0%")).toBeVisible();
  await expect(page.getByText("BD2017DHS", { exact: true })).toBeVisible();
  const d = page.waitForEvent("download");
  await page.getByRole("button", { name: "Excel" }).click();
  expect((await d).suggestedFilename()).toEqual("coverage.xlsx");
});
test("timeline and file filtering", async ({ page }) => {
  await page.goto("./#timeline?countries=BD&types=DHS&kinds=PR&year=2019");
  await expect(page.locator(".picked")).toHaveAttribute("title", /BD2017DHS/);
  await page.locator(".picked").click();
  await expect(page.getByRole("dialog")).toContainText("BD2017DHS");
  await page.goto("./#datasets?q=BDPR7RDT");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByText("BDPR7RDT.ZIP", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("5530708");
});
test("1920 desktop filters, language, theme and survey-specific NA flag", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("./#surveys");
  const m = page.locator("details.multi").first();
  await m.locator("summary").click();
  await m.getByText("Bangladesh", { exact: true }).click();
  await m.getByText("Kenya", { exact: true }).click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page).toHaveURL(/countries=BD%7CKE/);
  await page.getByRole("button", { name: "Theme" }).click();
  await expect(page.locator("html")).toHaveClass("dark");
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await page.getByRole("button", { name: "Dictionary", exact: true }).click();
  await page.getByPlaceholder("Variable name or keyword").fill("HV112");
  await expect(page.locator(".notice")).toContainText(
    "NA - Mother's line number",
  );
});
test("linkage graph, false links and wide household columns", async ({
  page,
}) => {
  await page.goto("./#linkage");
  await expect(page.getByText("one-to-one", { exact: true })).toBeVisible();
  await page.getByText(/错误示范/).click();
  await expect(page.getByText(/跨调查误配/)).toContainText("跨调查误配 2");
  await page.getByRole("button", { name: "IR BR", exact: true }).press("Enter");
  await expect(page.getByText("one-to-many", { exact: true })).toBeVisible();
  await page.goto("./#structure?kind=HR");
  await expect(page.getByText(/HV105_01/)).toBeVisible();
});
test("Chinese global search, survey-specific measures, national comparisons", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.getByPlaceholder(/搜索国家/);
  await search.fill("孟加拉国");
  await search.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("BD2017DHS");
  await page.getByText("2017-18", { exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "指标", exact: true })
    .click();
  await expect(page.getByRole("dialog").locator("tbody tr")).toHaveCount(15);
  await page.goto("./#indicators?id=FE_FRTR_W_TFR&countries=BD%7CKE&view=rank");
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByText("趋势", { exact: true }).click();
  await expect(page.locator("canvas")).toBeVisible();
});
test("timeline names sorting metric and keeps header, matrix and dropdown in sync", async ({
  page,
}) => {
  await page.goto(
    "./#timeline?countries=AF%7CBD%7CNG%7CKE&types=DHS&range=3&year=2019",
  );
  const sort = page.getByLabel("排序指标", { exact: true });
  await sort.selectOption("near");
  await expect(page.locator("tbody tr").first()).toContainText("Nigeria");
  await expect(page.getByText(/按匹配调查年份与参考年/)).toBeVisible();
  await page.getByText("匹配表格", { exact: true }).click();
  await expect(page.locator("tbody tr").nth(1)).toContainText("早 2 年");
  await expect(page.locator("tbody tr").nth(2)).toContainText("晚 3 年");
  await page.getByRole("button", { name: "切换排序方向" }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Kenya");
  await expect(page.locator("tbody tr").last()).toContainText("Afghanistan");
  await page.getByRole("columnheader", { name: /匹配调查年份/ }).click();
  await expect(sort).toHaveValue("year");
  await expect(
    page.getByRole("columnheader", { name: /匹配调查年份/ }),
  ).toHaveAttribute("aria-sort", /ascending|descending/);
});
test("academy explores real survey, validates answers, remembers progress and searches lessons", async ({
  page,
}) => {
  await page.goto("./#academy");
  await expect(page.locator(".lesson-tiles")).toContainText("BD2017DHS");
  await page.locator(".lesson-tiles button").nth(1).click();
  await expect(page.locator(".lesson-demo")).toContainText("BDPR7RDT.ZIP");
  await page.locator(".quiz-options button").first().click();
  await expect(page.getByRole("status")).toContainText("再想一想");
  await page.locator(".quiz-options button").last().click();
  await page.reload();
  await expect(page.locator("progress")).toHaveAttribute("value", "1");
  await page.setViewportSize({ width: 1280, height: 625 });
  await page.getByPlaceholder("搜索课程、变量或关键词").fill("V005");
  await page.locator(".course-entry").filter({ hasText: "权重与方差" }).click();
  await expect(page.locator(".lab-example")).toContainText("0.75");
  await expect(
    page.locator('.course-entry[aria-current="step"]'),
  ).toBeInViewport({ ratio: 1 });
  const weight = page.getByRole("spinbutton", { name: "V005" });
  await expect(weight).toHaveValue("750000");
  await weight.fill("12345678");
  await expect(page.locator(".lab-example")).toContainText("12.345678");
  expect(await weight.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.getByPlaceholder(/搜索国家/).fill("分层整群抽样");
  await page
    .locator(".search button")
    .filter({ hasText: "课程" })
    .first()
    .click();
  await expect(page.locator(".lesson h2")).toHaveText("分层整群抽样");
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 13; i++) {
    await page.locator(".chapter-menu").click();
    await page.locator(".course-entry").nth(i).click();
    await expect(page.locator(".chapter-menu")).toContainText(
      String(i + 1).padStart(2, "0"),
    );
    await expect(page.locator(".quiz-options button")).toHaveCount(3);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(391);
  }
});
