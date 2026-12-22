#!/usr/bin/env node
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "rates-2026.json"), "utf8"));
const BASE_URL = DATA.siteUrl.replace(/\/+$/, "");
const BASE_PATH = (() => {
  try {
    return new URL(BASE_URL).pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
})();

function walkHtml(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkHtml(full, results);
    } else if (entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

function resolveDistTarget(urlPath) {
  let clean = urlPath.split("#")[0].split("?")[0];
  if (BASE_PATH) {
    assert(
      clean === BASE_PATH || clean.startsWith(`${BASE_PATH}/`),
      `Unprefixed internal path "${urlPath}" (expected prefix "${BASE_PATH}/")`
    );
    clean = clean.slice(BASE_PATH.length) || "/";
  }
  const rel = clean.replace(/^\/+/, "");
  if (!rel) return path.join(DIST, "index.html");
  const exact = path.join(DIST, rel);
  if (fs.existsSync(exact) && fs.statSync(exact).isFile()) return exact;
  const asIndex = path.join(DIST, rel, "index.html");
  if (fs.existsSync(asIndex) && fs.statSync(asIndex).isFile()) return asIndex;
  return null;
}

function verify() {
  const requiredFiles = [
    "index.html",
    "404.html",
    "sitemap.xml",
    "rss.xml",
    "robots.txt",
    "ads.txt",
    "llms.txt",
    ".nojekyll",
    "about/index.html",
    "privacy/index.html",
    "tips/index.html",
    "year-end-tax/index.html",
    "year-end-tax/5000-manwon/index.html",
    "year-end-tax/checklist/index.html",
    "year-end-tax/card-deduction/index.html",
    "year-end-tax/pension-irp/index.html",
    "year-end-tax/monthly-rent/index.html",
    "year-end-tax/child-credit/index.html",
    "year-end-tax/medical-deduction/index.html",
    "year-end-tax/education-deduction/index.html",
    "year-end-tax/mid-year/index.html",
    "year-end-tax/couple-deduction/index.html",
    "severance/retirement-tax/index.html",
    "salary/2026-vs-2025/index.html",
    "salary/compare-5000-manwon/index.html",
    "couple-tax/index.html",
    "couple-tax/7000-5000/index.html",
    "business-tax/index.html",
    "inheritance-tax/index.html",
    "transfer-tax/index.html",
    "vat/index.html",
    "vat/6000-manwon/index.html",
    "financial-tax/index.html",
    "financial-tax/3000-manwon/index.html",
    "car-tax/index.html",
    "car-tax/january-prepay/index.html",
    "car-tax/hybrid/index.html",
    "car-tax/3000cc/index.html",
    "car-tax/van-11/index.html",
    "other-income/index.html",
    "other-income/100-manwon/index.html",
    "holding-tax/index.html",
    "eitc/index.html",
    "eitc/dual-2500/index.html",
    "weekly-holiday/2027-minimum-wage/index.html",
    "pension/2027-contribution/index.html",
    "welfare/2027-livelihood-housing/index.html",
    "guide/index.html",
    "guide/refund-decreased/index.html",
    "guide/year-end-tax-schedule-2026/index.html",
    "assets/styles.css",
    "assets/wage-tax-table-2026.js",
    "assets/calculators.js",
    "assets/calculators-ext.js",
    "assets/app.js",
    "assets/app-ext.js",
    "assets/favicon.svg",
    "assets/apple-touch-icon.png",
    "assets/og-image.png",
    "assets/og-image.svg"
  ];
  const ratesData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/rates-2026.json"), "utf8"));
  if (ratesData.verification && ratesData.verification.indexNowKey) {
    requiredFiles.push(`${ratesData.verification.indexNowKey}.txt`);
  }
  for (const rel of requiredFiles) {
    assert(fs.existsSync(path.join(DIST, rel)), `Missing required dist file: ${rel}`);
  }

  const htmlFiles = walkHtml(DIST);
  assert(htmlFiles.length >= 280, `Expected at least 280 HTML files, found ${htmlFiles.length}`);

  let checkedLinks = 0;
  const seenTitles = new Map();
  const seenDescs = new Map();
  for (const file of htmlFiles) {
    const relFile = path.relative(DIST, file);
    const html = fs.readFileSync(file, "utf8");

    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert(titleMatch, `Missing <title> in ${relFile}`);
    const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
    assert(descMatch, `Missing description in ${relFile}`);
    assert(/<link rel="canonical" href="https?:\/\/[^"]+"/.test(html), `Missing canonical in ${relFile}`);
    assert(/<meta property="og:image" content="https?:\/\/[^"]+\/assets\/og-image\.png"/.test(html), `Expected PNG og:image in ${relFile}`);
    assert(/<h1[\s>]/.test(html), `Missing <h1> in ${relFile}`);
    assert(!html.includes("#affiliate-"), `Dummy #affiliate-* link found in ${relFile}`);

    if (relFile !== "404.html") {
      assert(!seenTitles.has(titleMatch[1]), `Duplicate <title> "${titleMatch[1]}" in ${relFile} and ${seenTitles.get(titleMatch[1])}`);
      seenTitles.set(titleMatch[1], relFile);
      assert(!seenDescs.has(descMatch[1]), `Duplicate description "${descMatch[1]}" in ${relFile} and ${seenDescs.get(descMatch[1])}`);
      seenDescs.set(descMatch[1], relFile);
    }

    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert(jsonLdMatch, `Missing JSON-LD in ${relFile}`);
    const parsedLd = JSON.parse(jsonLdMatch[1]);
    assert(Array.isArray(parsedLd) && parsedLd.length > 0, `Invalid JSON-LD array in ${relFile}`);

    const attrRegex = /\b(?:href|src)="([^"]+)"/g;
    let m;
    while ((m = attrRegex.exec(html)) !== null) {
      const target = m[1];
      if (/^(https?:|mailto:|tel:|#|data:)/i.test(target)) continue;
      checkedLinks++;
      const resolved = resolveDistTarget(target);
      assert(resolved, `Broken internal link "${target}" in ${relFile}`);
    }
  }

  const sitemap = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
  assert(sitemap.includes(`<loc>${BASE_URL}/</loc>`), "Sitemap missing home URL");
  assert(sitemap.includes(`<loc>${BASE_URL}/tips/</loc>`), "Sitemap missing /tips/");
  assert(sitemap.includes(`<loc>${BASE_URL}/about/</loc>`), "Sitemap missing /about/");
  assert(sitemap.includes(`<loc>${BASE_URL}/privacy/</loc>`), "Sitemap missing /privacy/");
  assert(
    sitemap.includes(`<loc>${BASE_URL}/year-end-tax/education-deduction/</loc>`),
    "Sitemap missing /year-end-tax/education-deduction/"
  );
  assert(
    sitemap.includes(`<loc>${BASE_URL}/weekly-holiday/2027-minimum-wage/</loc>`),
    "Sitemap missing /weekly-holiday/2027-minimum-wage/"
  );
  assert(
    sitemap.includes(`<loc>${BASE_URL}/pension/2027-contribution/</loc>`),
    "Sitemap missing /pension/2027-contribution/"
  );
  assert(
    sitemap.includes(`<loc>${BASE_URL}/welfare/2027-livelihood-housing/</loc>`),
    "Sitemap missing /welfare/2027-livelihood-housing/"
  );
  const lastmodMatch = sitemap.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/);
  assert(lastmodMatch && lastmodMatch[1] >= "2026-12-02", `Expected fresh sitemap lastmod >= 2026-12-02, got ${lastmodMatch && lastmodMatch[1]}`);
  assert(!sitemap.includes("404.html"), "Sitemap must not include 404.html");

  // 금액만 바꾼 하위 페이지는 noindex + 사이트맵 제외, 대표 페이지는 색인 유지
  const thinSample = fs.readFileSync(path.join(DIST, "salary/2400-manwon/index.html"), "utf8");
  assert(thinSample.includes('<meta name="robots" content="noindex, follow" />'), "Thin variant /salary/2400-manwon/ must be noindex");
  assert(!sitemap.includes(`<loc>${BASE_URL}/salary/2400-manwon/</loc>`), "Thin variant must not be in sitemap");
  assert(!sitemap.includes(`<loc>${BASE_URL}/severance/300-manwon-3-year/</loc>`), "Severance variants must not be in sitemap");
  const keptSample = fs.readFileSync(path.join(DIST, "salary/5000-manwon/index.html"), "utf8");
  assert(!keptSample.includes('content="noindex'), "/salary/5000-manwon/ must stay indexable");
  assert(keptSample.includes('data-band-note="salary"'), "/salary/5000-manwon/ must include its unique band note");
  assert(sitemap.includes(`<loc>${BASE_URL}/salary/5000-manwon/</loc>`), "Sitemap missing /salary/5000-manwon/");
  // 궁금한 세금(FAQ): 목록·글은 색인, 홈과 관련 계산기에 연결
  assert(sitemap.includes(`<loc>${BASE_URL}/guide/</loc>`), "Sitemap missing /guide/");
  assert(sitemap.includes(`<loc>${BASE_URL}/guide/refund-decreased/</loc>`), "Sitemap missing /guide/refund-decreased/");
  assert(sitemap.includes(`<loc>${BASE_URL}/guide/year-end-tax-schedule-2026/</loc>`), "Sitemap missing /guide/year-end-tax-schedule-2026/");
assert(sitemap.includes(`<loc>${BASE_URL}/guide/college-student-year-end-tax-2026/</loc>`), "Sitemap missing /guide/college-student-year-end-tax-2026/");
assert(sitemap.includes(`<loc>${BASE_URL}/guide/year-end-tax-refund-date-2026/</loc>`), "Sitemap missing /guide/year-end-tax-refund-date-2026/");
assert(sitemap.includes(`<loc>${BASE_URL}/guide/job-change-year-end-tax-2026/</loc>`), "Sitemap missing /guide/job-change-year-end-tax-2026/");
  const guideHtml = fs.readFileSync(path.join(DIST, "guide/refund-decreased/index.html"), "utf8");
  assert(!guideHtml.includes('content="noindex'), "Guide article must be indexable");
  assert(guideHtml.includes('"@type":"Article"') || guideHtml.includes('"@type": "Article"'), "Guide article must use Article JSON-LD");
  assert(fs.readFileSync(path.join(DIST, "index.html"), "utf8").includes("data-home-guides"), "Home must show recent guides");
  assert(fs.readFileSync(path.join(DIST, "year-end-tax/index.html"), "utf8").includes("data-related-guides"), "/year-end-tax/ must link related guides");
  const sitemapCount = (sitemap.match(/<loc>/g) || []).length;
  assert(sitemapCount >= 35 && sitemapCount <= 80, `Expected 35-80 sitemap URLs after thin-page cleanup, got ${sitemapCount}`);

  // 애드센스 대응: noindex 페이지 광고 제거, 홈에서 noindex 페이지로 가는 링크 없음, 허브 근거 섹션 존재
  for (const rel of ["salary/2400-manwon/index.html", "real-estate/6-eok/index.html", "gift-tax/adult-child-1-eok/index.html"]) {
    const thinHtml = fs.readFileSync(path.join(DIST, rel), "utf8");
    assert(thinHtml.includes('content="noindex'), `${rel} must be noindex`);
    assert(!thinHtml.includes("adsbygoogle"), `noindex page ${rel} must not carry AdSense code`);
  }
  // 검색 수요 페이지 재색인(12/4): 색인 가능 + 사이트맵 포함 + 고유 해설 존재
  for (const [route, note] of [["car-tax/2500cc/", "car-tax"], ["holding-tax/20-eok/", "holding-tax"], ["business-tax/20000-manwon/", "business-tax"], ["year-end-tax/3000-manwon/", "year-end-tax"], ["year-end-tax/3500-manwon/", "year-end-tax"]]) {
    const html = fs.readFileSync(path.join(DIST, route, "index.html"), "utf8");
    assert(!html.includes('content="noindex'), `/${route} must be indexable`);
    assert(sitemap.includes(`<loc>${BASE_URL}/${route}</loc>`), `Sitemap missing /${route}`);
    assert(html.includes(`data-band-note="${note}"`), `/${route} missing unique note`);
  }
  const bizOver = fs.readFileSync(path.join(DIST, "business-tax/20000-manwon/index.html"), "utf8");
  assert(bizOver.replace(/&nbsp;|\u00a0|\s/g, "").includes("단순경비율(64.1%)을쓸수없습니다"), "Business 2억 page must warn that simple expense rate does not apply");
  const homeHtml = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  if (DATA.monetization && DATA.monetization.adsensePublisherId) {
    assert(homeHtml.includes("adsbygoogle.js"), "Home must keep the AdSense script");
  }
  const homeLinks = [...homeHtml.matchAll(/href="(\/[^"#?]*)/g)].map((x) => x[1]);
  for (const href of new Set(homeLinks)) {
    const target = resolveDistTarget(href);
    if (!target || !target.endsWith(".html")) continue;
    const targetHtml = fs.readFileSync(target, "utf8");
    assert(!targetHtml.includes('content="noindex'), `Home links to noindex page ${href}`);
  }
  const basisPages = [
    "salary", "freelancer", "stock-tax", "real-estate", "jeonse", "severance", "unemployment", "weekly-holiday", "gift-tax",
    "year-end-tax", "couple-tax", "business-tax", "inheritance-tax", "transfer-tax", "vat", "financial-tax", "car-tax",
    "other-income", "holding-tax", "eitc",
    "year-end-tax/card-deduction", "year-end-tax/pension-irp", "year-end-tax/monthly-rent", "year-end-tax/child-credit",
    "year-end-tax/medical-deduction", "year-end-tax/education-deduction",
    "year-end-tax/mid-year", "year-end-tax/couple-deduction", "severance/retirement-tax", "pension/2027-contribution",
    "welfare/2027-livelihood-housing"
  ];
  const coreHubs20 = basisPages.slice(0, 20);
  for (const p of basisPages) {
    const html = fs.readFileSync(path.join(DIST, p, "index.html"), "utf8");
    assert(html.includes(`data-hub-basis="/${p}/"`), `Missing calc-basis section on /${p}/`);
    assert(html.includes("basis-table"), `Missing example result table on /${p}/`);
    assert(html.includes("https://www.law.go.kr/"), `Missing statute link on /${p}/`);
    assert(html.includes("data-basis-dates"), `Missing checked-date line on /${p}/`);
    assert(html.replace(/&nbsp;|\u00a0/g, " ").includes("적용 연도 2026년 기준"), `Missing 적용 연도 on /${p}/`);
    assert(html.replace(/&nbsp;|\u00a0/g, " ").includes("입력값은 서버로 보내지"), `Missing privacy notice on /${p}/`);
    assert(!/NaN|undefined/.test(html.split('data-hub-basis=')[1].split("</section>")[0]), `Broken value in calc-basis on /${p}/`);
    if (coreHubs20.includes(p)) {
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const faqLd = ld.find((n) => n["@type"] === "FAQPage");
      const maxFaq = p === "stock-tax" ? 6 : p === "year-end-tax" ? 8 : 5;
      assert(faqLd && faqLd.mainEntity && faqLd.mainEntity.length >= 3 && faqLd.mainEntity.length <= maxFaq, `Core hub /${p}/ must have 3-${maxFaq} FAQs in FAQPage JSON-LD, got ${faqLd && faqLd.mainEntity && faqLd.mainEntity.length}`);
    }
  }
  // 서치콘솔 노출 상위 페이지 제목 개선 검증
  assert(fs.readFileSync(path.join(DIST, "car-tax/2500cc/index.html"), "utf8").includes("<title>2500cc 자동차세 2026년 얼마? 연납 할인 포함 계산</title>"), "/car-tax/2500cc/ title mismatch");
  assert(fs.readFileSync(path.join(DIST, "salary/9000-manwon/index.html"), "utf8").includes("<title>연봉 9000(9천) 실수령액 2026년"), "/salary/9000-manwon/ title mismatch");
  assert(fs.readFileSync(path.join(DIST, "salary/4200-manwon/index.html"), "utf8").includes("<title>연봉 4200 실수령액 2026년"), "/salary/4200-manwon/ title mismatch");
  assert(fs.readFileSync(path.join(DIST, "eitc/index.html"), "utf8").includes("<title>근로장려금 계산기 2026"), "/eitc/ title mismatch");
  assert(fs.readFileSync(path.join(DIST, "gift-tax/spouse-15-eok/index.html"), "utf8").includes("<title>15억 증여세 2026년 얼마?"), "/gift-tax/spouse-15-eok/ title mismatch");
  const privacyHtml = fs.readFileSync(path.join(DIST, "privacy/index.html"), "utf8");
  assert(!privacyHtml.includes("향후 아래와 같은 제3자 도구를 사용할 수 있습니다"), "Privacy policy must describe AdSense in present tense");

  const yeIndexHtml = fs.readFileSync(path.join(DIST, "year-end-tax/index.html"), "utf8");
  assert(yeIndexHtml.includes('id="ye-dday"'), "Missing D-day badge on /year-end-tax/");
  assert(yeIndexHtml.includes("/year-end-tax/education-deduction/"), "Missing education-deduction internal link on /year-end-tax/");
  assert(!yeIndexHtml.includes('data-detail-focus="'), "Main /year-end-tax/ must keep detail fields collapsed inside details");
  const cardHtml = fs.readFileSync(path.join(DIST, "year-end-tax/card-deduction/index.html"), "utf8");
  assert(
    cardHtml.includes('data-detail-focus="card-deduction"') &&
      cardHtml.includes('id="ye-market"') &&
      cardHtml.includes('id="ye-transit"') &&
      cardHtml.includes('id="ye-culture"'),
    "/year-end-tax/card-deduction/ missing expanded card detail inputs"
  );
  const medHtml = fs.readFileSync(path.join(DIST, "year-end-tax/medical-deduction/index.html"), "utf8");
  assert(
    medHtml.includes('data-detail-focus="medical-deduction"') &&
      medHtml.includes('id="ye-medical-unlimited"') &&
      medHtml.includes('id="ye-medical-insurance"'),
    "/year-end-tax/medical-deduction/ missing expanded medical detail inputs"
  );
  const rentHtml = fs.readFileSync(path.join(DIST, "year-end-tax/monthly-rent/index.html"), "utf8");
  assert(rentHtml.includes("주말부부") && rentHtml.includes("1,400만"), "Missing weekend-couple and 2027 1,400만 reference note on /year-end-tax/monthly-rent/");
  assert(
    rentHtml.includes('data-detail-focus="monthly-rent"') &&
      rentHtml.includes('id="ye-rent-monthly"') &&
      rentHtml.includes('id="ye-rent-months"') &&
      rentHtml.includes('id="ye-rent"'),
    "/year-end-tax/monthly-rent/ missing expanded monthly rent inputs"
  );
  for (const [label, html] of [
    ["/year-end-tax/", yeIndexHtml],
    ["/year-end-tax/card-deduction/", cardHtml],
    ["/year-end-tax/medical-deduction/", medHtml],
    ["/year-end-tax/monthly-rent/", rentHtml]
  ]) {
    for (const id of ["ye-market", "ye-transit", "ye-culture", "ye-medical", "ye-medical-unlimited", "ye-medical-insurance", "ye-rent", "ye-rent-monthly", "ye-rent-months"]) {
      const count = (html.match(new RegExp(`id="${id}"`, "g")) || []).length;
      assert(count === 1, `${label} expected exactly 1 id="${id}", found ${count}`);
    }
  }

  // 신설 연말정산·퇴직소득세·국민연금·생계주거급여 계산기 검증 (사이트맵·FAQ·표·예상치·광고 슬롯 미추가)
  for (const route of ["year-end-tax/mid-year/", "year-end-tax/couple-deduction/", "severance/retirement-tax/", "pension/2027-contribution/", "welfare/2027-livelihood-housing/"]) {
    const html = fs.readFileSync(path.join(DIST, route, "index.html"), "utf8");
    assert(!html.includes('content="noindex'), `/${route} must be indexable`);
    assert(sitemap.includes(`<loc>${BASE_URL}/${route}</loc>`), `Sitemap missing /${route}`);
    assert(!html.includes('<div class="ad-unit">'), `New calculator /${route} must not add ad slots`);
    assert(html.includes("예상치"), `/${route} must include 예상치 notice`);
    assert(html.includes('<table class="compare-table'), `/${route} must include comparison/rule table`);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const faqLd = ld.find((n) => n["@type"] === "FAQPage");
    assert(faqLd && faqLd.mainEntity && faqLd.mainEntity.length >= 3 && faqLd.mainEntity.length <= 5, `/${route} must have 3-5 FAQs`);
  }
  const p27Html = fs.readFileSync(path.join(DIST, "pension/2027-contribution/index.html"), "utf8");
  assert(p27Html.includes("150,000원") && p27Html.includes("142,500원"), "/pension/2027-contribution/ must render 300만원 2026→2027 check");
  assert(p27Html.includes("미확정") && p27Html.includes("12개월 환산") && p27Html.includes("659만"), "/pension/2027-contribution/ missing required statutory notices");
  const wf27Html = fs.readFileSync(path.join(DIST, "welfare/2027-livelihood-housing/index.html"), "utf8");
  assert(/<h1>2027[\s\u00a0]+생계급여 계산/.test(wf27Html) && wf27Html.includes("<title>2027 생계급여 계산"), "/welfare/2027-livelihood-housing/ title and h1 must start with 2027 생계급여 계산");
  assert(wf27Html.includes("res-wf27-quick-tbody") && wf27Html.includes("2,217,563원"), "/welfare/2027-livelihood-housing/ must show inline 2027 threshold quick table in result card");
  assert(wf27Html.includes("313,660원") && wf27Html.includes("875,533원") && wf27Html.includes("1,313,300원") && wf27Html.includes("381,000원"), "/welfare/2027-livelihood-housing/ must render Seoul 1-person 110만·월세 45만 example");
  assert(wf27Html.includes("https://www.bokjiro.go.kr/ssis-teu/twatbz/mkclAsis/mkclPage.do") && wf27Html.includes("재산 환산"), "/welfare/2027-livelihood-housing/ missing Bokjiro link and asset exclusion notice");

  // 해외주식 연말 손익통산 절세 블록 검증
  const stockHtml = fs.readFileSync(path.join(DIST, "stock-tax/index.html"), "utf8");
  assert(stockHtml.includes("<title>해외주식 양도소득세 계산기 2026 · 250만 공제·연말 손익통산 절세</title>"), "/stock-tax/ title must include 연말 손익통산");
  assert(stockHtml.includes('id="year-end-loss-harvesting"'), "/stock-tax/ missing year-end loss harvesting block");
  assert(stockHtml.includes("7,500,000원") && stockHtml.includes("1,650,000원") && stockHtml.includes("1,100,000원"), "/stock-tax/ missing default loss harvesting numbers");
  assert(stockHtml.includes("결제일이 올해") && stockHtml.includes("증권사 공지"), "/stock-tax/ missing settlement date notice");
  assert(
    stockHtml.includes('href="#year-end-loss-harvesting"') && stockHtml.includes("연말 손실 매도로 세금 줄이기 계산"),
    "/stock-tax/ missing year-end loss harvesting jump link"
  );
  assert(
    stockHtml.replace(/&nbsp;|\u00a0/g, " ").includes("12월 29일(화)장") &&
      stockHtml.replace(/&nbsp;|\u00a0/g, " ").includes("12월 30일(수)") &&
      stockHtml.replace(/&nbsp;|\u00a0/g, " ").includes("12월 31일(목)") &&
      stockHtml.replace(/&nbsp;|\u00a0/g, " ").includes("오전 9시 50분") &&
      stockHtml.includes("https://corp.tossinvest.com/ko/post?category=52&amp;id=26914&amp;type=notice"),
    "/stock-tax/ missing 2026 US stock last sell date or Toss Invest source link"
  );
  const stockSubHtml = fs.readFileSync(path.join(DIST, "stock-tax/1000-manwon/index.html"), "utf8");
  assert(!stockSubHtml.includes('href="#year-end-loss-harvesting"'), "/stock-tax/1000-manwon/ must not include broken #year-end-loss-harvesting anchor");
  assert(stockHtml.includes("세무 판단"), "/stock-tax/ missing non-tax-advice notice");
  const stockLd = JSON.parse(stockHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const stockFaqLd = stockLd.find((n) => n["@type"] === "FAQPage");
  assert(stockFaqLd && stockFaqLd.mainEntity.some((q) => q.name.includes("손실 종목")), "/stock-tax/ FAQPage JSON-LD missing year-end loss harvesting FAQ");

  // 모바일 상단 메뉴 간소화 · 전체 드로어 · 홈 검색/분야 탭 검증
  assert(homeHtml.includes('id="menu-toggle-btn"') && homeHtml.includes('id="site-drawer"'), "Home missing full-menu drawer controls");
  assert(homeHtml.includes('class="mobile-quick-nav"'), "Home missing mobile quick nav strip");
  assert(homeHtml.includes('id="home-calc-search"') && homeHtml.includes('class="home-cat-tabs"'), "Home missing calculator search or category tabs");
  const drawerLinks = homeHtml.match(/class="drawer-link/g) || [];
  assert(drawerLinks.length === 20, `Expected 20 calculator links in drawer, got ${drawerLinks.length}`);
  const mobileQuickLinks = homeHtml.match(/class="mobile-quick-pill/g) || [];
  assert(mobileQuickLinks.length >= 4 && mobileQuickLinks.length <= 5, `Expected 4-5 mobile quick nav items, got ${mobileQuickLinks.length}`);
  assert(yeIndexHtml.includes('id="site-drawer"') && yeIndexHtml.includes('class="mobile-quick-nav"'), "Subpages must include drawer and mobile quick nav");

  const rss = fs.readFileSync(path.join(DIST, "rss.xml"), "utf8");
  assert(rss.includes("<rss version=\"2.0\""), "Invalid rss.xml header");
  assert(rss.includes(`<link>${BASE_URL}/</link>`), "rss.xml missing channel link");

  const robots = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
  assert(robots.includes(`Sitemap: ${BASE_URL}/sitemap.xml`), "robots.txt sitemap mismatch");
  assert(robots.includes("#DaumWebMasterTool:"), "robots.txt Daum webmaster verify line missing");

  console.log(
    `Verified ${htmlFiles.length} HTML pages, ${checkedLinks} internal links, JSON-LD, sitemap.xml, rss.xml, and robots.txt — 0 issues!`
  );
}

verify();
