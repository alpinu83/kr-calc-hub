#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const Calc = require("../src/calculators");
require("../src/calculators-ext");
const buildExtendedPages = require("./build-ext");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "rates-2026.json"), "utf8"));
const TAX_TIPS = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "tax-tips-2026.json"), "utf8"));
const LAW_VERSIONS = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "law-versions.json"), "utf8"));
// 허브·주제 페이지 '계산 근거·법령·예시·확인일' 섹션 (scripts/hub-basis.js)
const HUB_BASIS = require("./hub-basis")({ DATA, Calc, escapeHtml, LAW_VERSIONS });
const GUIDES_FILE = path.join(ROOT, "data", "guides-2026.json");
const GUIDES = (fs.existsSync(GUIDES_FILE) ? JSON.parse(fs.readFileSync(GUIDES_FILE, "utf8")).guides || [] : [])
  .slice()
  .sort((a, b) => String(b.published).localeCompare(String(a.published)));
const GUIDE_LABEL = "궁금한 세금(FAQ)";
const GUIDE_CALC_LABELS = {
  "year-end-tax": "연말정산", "couple-tax": "맞벌이", "business-tax": "종합소득세", salary: "연봉",
  "transfer-tax": "양도세", "inheritance-tax": "상속세", "gift-tax": "증여세", "real-estate": "취등록세",
  severance: "퇴직금", unemployment: "실업급여", "weekly-holiday": "주휴수당", freelancer: "프리랜서",
  "stock-tax": "해외주식", jeonse: "전월세", vat: "부가세", "financial-tax": "금융소득", "car-tax": "자동차세",
  "other-income": "기타소득", "holding-tax": "보유세", eitc: "근로장려금"
};

const BASE_URL = DATA.siteUrl.replace(/\/+$/, "");
const BASE_PATH = (() => {
  try {
    return new URL(BASE_URL).pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
})();
const GENERATED_URLS = [];
const BUILD_DATE_KST = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const SITEMAP_LASTMOD = String(DATA.updatedAt || "") >= BUILD_DATE_KST ? DATA.updatedAt : BUILD_DATE_KST;

const RELATION_LABELS = {
  spouse: "배우자",
  adultChild: "성년 자녀",
  minorChild: "미성년 자녀",
  adultGrandchild: "성년 손자녀",
  minorGrandchild: "미성년 손자녀",
  parent: "부모(자녀가 증여)",
  relative: "기타 친족",
  other: "타인"
};

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function cleanDist() {
  if (fs.existsSync(DIST)) {
    fs.rmSync(DIST, { recursive: true, force: true });
  }
  ensureDir(path.join(DIST, "assets"));
}

function copyAssets() {
  const files = [
    "styles.css",
    "wage-tax-table-2026.js",
    "calculators.js",
    "calculators-ext.js",
    "app.js",
    "app-ext.js",
    "favicon.svg",
    "apple-touch-icon.png",
    "og-image.png",
    "og-image.svg",
    "profile.jpg"
  ];
  for (const file of files) {
    fs.copyFileSync(path.join(ROOT, "src", file), path.join(DIST, "assets", file));
  }
  // 브라우저·검색로봇이 기본으로 요청하는 /favicon.ico (없으면 404 페이지가 소프트 404로 잡힘)
  fs.copyFileSync(path.join(ROOT, "src", "favicon.ico"), path.join(DIST, "favicon.ico"));
}

function negWon(value) {
  return (value > 0 ? "-" : "") + Calc.formatWon(value);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatKoreanManwonLabel(manwon) {
  if (manwon >= 10000) {
    const eok = Math.floor(manwon / 10000);
    const rem = manwon % 10000;
    return rem === 0 ? `${eok}억 원` : `${eok}억 ${rem.toLocaleString("ko-KR")}만 원`;
  }
  return `${manwon.toLocaleString("ko-KR")}만 원`;
}

function renderAffiliateCard(key) {
  const item = DATA.affiliates && DATA.affiliates[key];
  if (!item || !item.url || item.url.startsWith("#")) return "";
  const isExternal = /^https?:\/\//i.test(item.url);
  const rel = item.sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer";
  const targetAttr = isExternal ? ` target="_blank"` : "";
  return `
    <aside class="affiliate-strip" aria-label="관련 공식 안내">
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.description)}</span>
      </div>
      <a class="affiliate-cta" href="${escapeHtml(item.url)}"${targetAttr} rel="${rel}">${escapeHtml(item.cta)} →</a>
    </aside>
  `;
}

function renderPartnerCard(key) {
  const p = DATA.partners && DATA.partners[key];
  if (!p || !p.url) return "";
  return `
    <aside class="partner-card" aria-label="제휴 광고">
      <span class="partner-badge">${escapeHtml(DATA.partnerDisclosure || "광고 · 제휴 링크")}</span>
      <div class="partner-body">
        <div>
          <strong>${escapeHtml(p.title)}</strong>
          <span>${escapeHtml(p.description)}</span>
        </div>
        <a class="partner-cta" href="${escapeHtml(p.url)}" target="_blank" rel="sponsored noopener noreferrer">${escapeHtml(p.cta)} →</a>
      </div>
    </aside>
  `;
}

function renderOfficialLinks(key) {
  const links = DATA.officialLinks && DATA.officialLinks[key];
  if (!links || !links.length) return "";
  return `
    <section class="section-block official-links" aria-label="관련 공식 사이트 바로가기">
      <h2>공식 사이트 바로가기</h2>
      <p class="official-links-sub">계산 결과를 실제 신고·신청으로 이어갈 수 있는 정부·공공기관 사이트입니다. 새 창으로 열립니다.</p>
      <div class="official-grid">
        ${links
          .map(
            (l) => `<a class="official-card" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">
          <strong>${escapeHtml(l.label)} <span aria-hidden="true">↗</span></strong>
          <span>${escapeHtml(l.desc)}</span>
        </a>`
          )
          .join("")}
      </div>
      <a class="official-more" href="/links/">세금·노동 공식 사이트 전체 모음 →</a>
    </section>
  `;
}

function renderAdSlot(slotKey) {
  const pubId = DATA.monetization && DATA.monetization.adsensePublisherId;
  const slotId =
    DATA.monetization && DATA.monetization.adsenseSlots && DATA.monetization.adsenseSlots[slotKey];
  if (!pubId || !slotId) {
    return `<!-- AdSense slot (${escapeHtml(slotKey)}): data/rates-2026.json에 adsensePublisherId와 슬롯 ID 입력 시 자동 활성화 -->`;
  }
  return `
    <div class="ad-unit">
      <ins class="adsbygoogle"
           style="display:block"
           data-ad-client="${escapeHtml(pubId)}"
           data-ad-slot="${escapeHtml(slotId)}"
           data-ad-format="auto"
           data-full-width-responsive="true"></ins>
      <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
    </div>
  `;
}

function renderFaqSection(faqs) {
  if (!faqs || !faqs.length) return "";
  return `
    <section class="section-block" aria-label="자주 묻는 질문">
      <h2>자주 묻는 질문</h2>
      <div class="faq-list">
        ${faqs
          .map(
            (f) => `
          <article class="faq-item">
            <h3>${escapeHtml(f.q)}</h3>
            <p>${escapeHtml(f.a)}</p>
          </article>
        `
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderPrevNext(prev, next) {
  if (!prev && !next) return "";
  return `
    <nav class="prev-next-nav" aria-label="인접 금액 계산기 이동">
      ${
        prev
          ? `<a class="prev-next-card" href="${prev.href}"><span>이전 구간</span><strong>← ${escapeHtml(prev.label)}</strong></a>`
          : `<div></div>`
      }
      ${
        next
          ? `<a class="prev-next-card next" href="${next.href}"><span>다음 구간</span><strong>${escapeHtml(next.label)} →</strong></a>`
          : `<div></div>`
      }
    </nav>
  `;
}

function renderCompareTable({ title, subtitle, headers, rows }) {
  if (!rows || !rows.length) return "";
  return `
    <section class="section-block" aria-label="${escapeHtml(title)}">
      <h2>${escapeHtml(title)}</h2>
      ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ""}
      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              ${headers
                .map((h) => `<th class="${h.num ? "num-col" : ""}">${escapeHtml(h.label)}</th>`)
                .join("")}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `<tr class="${r.current ? "is-current" : ""}">
                ${r.cells
                  .map((c, idx) => {
                    const cls = headers[idx] && headers[idx].num ? ' class="num-col"' : "";
                    if (c && typeof c === "object" && c.href) {
                      return `<td${cls}><a href="${c.href}">${escapeHtml(c.label)}</a></td>`;
                    }
                    return `<td${cls}>${escapeHtml(c)}</td>`;
                  })
                  .join("")}
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderRelatedCalcs(items) {
  if (!items || !items.length) return "";
  return `
    <section class="section-block" aria-label="이어서 계산하기">
      <h2>이어서 계산해 보세요</h2>
      <div class="official-grid">
        ${items
          .map(
            (it) => `<a class="official-card" href="${it.href}">
          <strong>${escapeHtml(it.title)} <span aria-hidden="true">→</span></strong>
          <span>${escapeHtml(it.desc)}</span>
        </a>`
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderTaxTipsSection(key) {
  const cat = TAX_TIPS && TAX_TIPS.categories && TAX_TIPS.categories[key];
  if (!cat || !cat.tips || !cat.tips.length) return "";
  return `
    <section class="section-block tips-section" aria-label="${escapeHtml(cat.title)}">
      <div class="tips-head">
        <div class="tips-head-title">
          <span class="tips-kicker">절세 꿀팁 · ${DATA.year}년 기준</span>
          <h2>${escapeHtml(cat.title)}</h2>
        </div>
        <a class="tips-more-link" href="/tips/#${escapeHtml(cat.slug)}">전체 세금 절세 모음 →</a>
      </div>
      ${cat.subtitle ? `<p class="tips-sub">${escapeHtml(cat.subtitle)}</p>` : ""}
      <div class="tips-grid">
        ${cat.tips
          .map(
            (tip, i) => `
          <article class="tip-card">
            <div class="tip-top">
              <span class="tip-num">TIP ${String(i + 1).padStart(2, "0")}</span>
              <span class="tip-tag">${escapeHtml(tip.tag)}</span>
            </div>
            <h3>${escapeHtml(tip.title)}</h3>
            <p>${escapeHtml(tip.body)}</p>
            ${tip.caution ? `<div class="tip-caution">주의 · ${escapeHtml(tip.caution)}</div>` : ""}
          </article>`
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderResultActions(prefix) {
  return `<div class="result-actions">
          <button type="button" class="btn-ghost" id="copy-${prefix}-btn">결과 복사</button>
          <button type="button" class="btn-ghost" id="link-${prefix}-btn">링크 복사</button>
          <button type="button" class="btn-ghost" id="img-${prefix}-btn">이미지 저장</button>
          <button type="button" class="btn-share" id="share-${prefix}-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>공유하기</button>
        </div>`;
}

function guideCard(gd, withMeta) {
  const tag = GUIDE_CALC_LABELS[gd.calc] || "";
  return `<a class="official-card" href="/guide/${escapeHtml(gd.slug)}/">
          <strong>${escapeHtml(gd.title)} <span aria-hidden="true">→</span></strong>
          <span>${escapeHtml(gd.summary)}</span>${withMeta ? `
          <span class="guide-meta">${tag ? `${escapeHtml(tag)} · ` : ""}작성 ${escapeHtml(gd.published)} · 최종 확인 ${escapeHtml(gd.reviewed)}</span>` : ""}
        </a>`;
}

/* 계산기 페이지 안 '관련 궁금한 세금' (공식 사이트 바로가기 바로 앞에 자동 삽입) */
function renderRelatedGuides(routePath) {
  const seg = String(routePath || "").split("/").filter(Boolean)[0];
  if (!seg || seg === "guide" || !GUIDES.length) return "";
  const list = GUIDES.filter((gd) => gd.calc === seg)
    .concat(GUIDES.filter((gd) => gd.calc !== seg && (gd.alsoCalcs || []).includes(seg)))
    .slice(0, 8);
  if (!list.length) return "";
  return `
    <section class="section-block" data-related-guides aria-label="관련 ${GUIDE_LABEL}">
      <h2>이 계산기와 관련된 궁금한 세금</h2>
      <div class="official-grid">
        ${list.map((gd) => guideCard(gd, false)).join("")}
      </div>
      <a class="official-more" href="/guide/">${GUIDE_LABEL} 전체 보기 →</a>
    </section>`;
}

/* 검색 노출 정책: 금액만 바꾼 하위 페이지는 noindex + 사이트맵 제외 (애드센스 '가치가 낮은 콘텐츠' 대응).
   허브(1단계) 페이지와 아래 주제형·대표 하위 페이지만 색인합니다. 페이지 자체는 유지되어 허브 표와 링크로 계속 이용할 수 있습니다. */
const INDEXED_SUBPAGES = new Set([
  "/salary/2026-vs-2025/",
  "/salary/3000-manwon/",
  "/salary/4000-manwon/",
  "/salary/5000-manwon/",
  "/salary/10000-manwon/",
  "/pension/2027-contribution/",
  "/welfare/2027-livelihood-housing/",
  "/weekly-holiday/2027-minimum-wage/",
  "/year-end-tax/checklist/",
  "/year-end-tax/card-deduction/",
  "/year-end-tax/pension-irp/",
  "/year-end-tax/monthly-rent/",
  "/year-end-tax/child-credit/",
  "/year-end-tax/medical-deduction/",
  "/year-end-tax/education-deduction/",
  "/year-end-tax/mid-year/",
  "/year-end-tax/couple-deduction/",
  "/severance/retirement-tax/",
  "/car-tax/january-prepay/",
  "/car-tax/hybrid/",
  "/car-tax/ev/",
  "/car-tax/van-11/",
  /* 검색 수요 근거(서치콘솔 11/03~11/30 클릭·노출 상위)로 고유 해설을 붙여 다시 색인하는 페이지 (12/4) */
  "/car-tax/2500cc/",
  "/holding-tax/20-eok/",
  "/business-tax/20000-manwon/",
  "/year-end-tax/3000-manwon/",
  "/year-end-tax/3500-manwon/"
]);

function isThinVariantPage(routePath) {
  if (String(routePath || "").startsWith("/guide/")) return false;
  const depth = String(routePath || "").split("/").filter(Boolean).length;
  return depth >= 2 && !INDEXED_SUBPAGES.has(routePath);
}

const CALC_MENU_GROUPS = [
  {
    id: "work",
    title: "근로 · 연말정산",
    items: [
      { id: "year-end-tax", label: "연말정산 환급액", href: "/year-end-tax/", kw: "연말정산 환급 카드 월세 연금저축 의료비 교육비 자녀" },
      { id: "couple-tax", label: "맞벌이 절세", href: "/couple-tax/", kw: "맞벌이 부부 몰아주기 인적공제" },
      { id: "salary", label: "연봉 실수령액", href: "/salary/", kw: "연봉 월급 실수령액 4대보험 근로소득세" },
      { id: "severance", label: "퇴직금 계산기", href: "/severance/", kw: "퇴직금 IRP 퇴직소득세 이직" },
      { id: "unemployment", label: "실업급여", href: "/unemployment/", kw: "실업급여 구직급여 고용보험" },
      { id: "weekly-holiday", label: "주휴수당", href: "/weekly-holiday/", kw: "주휴수당 최저시급 알바 시급" },
      { id: "eitc", label: "근로·자녀장려금", href: "/eitc/", kw: "근로장려금 자녀장려금 정부지원금" }
    ]
  },
  {
    id: "biz",
    title: "사업 · 프리랜서",
    items: [
      { id: "business-tax", label: "종합소득세", href: "/business-tax/", kw: "종소세 종합소득세 사업소득 단순경비율 노란우산" },
      { id: "freelancer", label: "프리랜서 3.3%", href: "/freelancer/", kw: "프리랜서 3.3 원천징수 세전 역산" },
      { id: "vat", label: "부가가치세(VAT)", href: "/vat/", kw: "부가세 부가가치세 10% 간이과세 일반과세 공급가액" },
      { id: "other-income", label: "기타소득세 8.8%", href: "/other-income/", kw: "기타소득세 8.8 강연료 원고료 필요경비" }
    ]
  },
  {
    id: "property",
    title: "부동산 · 차량",
    items: [
      { id: "real-estate", label: "주택 취등록세", href: "/real-estate/", kw: "취득세 취등록세 아파트 주택 매수 생애최초" },
      { id: "transfer-tax", label: "부동산 양도세", href: "/transfer-tax/", kw: "양도세 양도소득세 1주택 비과세 장특공제 매도" },
      { id: "holding-tax", label: "보유세(재산·종부)", href: "/holding-tax/", kw: "보유세 재산세 종부세 종합부동산세" },
      { id: "jeonse", label: "전월세 전환율", href: "/jeonse/", kw: "전월세 전환율 보증금 월세 임대차" },
      { id: "car-tax", label: "자동차세·취득세", href: "/car-tax/", kw: "자동차세 전기차 하이브리드 연납 취득세" }
    ]
  },
  {
    id: "asset",
    title: "투자 · 상속 · 증여",
    items: [
      { id: "stock-tax", label: "해외주식 양도세", href: "/stock-tax/", kw: "해외주식 미국주식 서학개미 양도세 250만" },
      { id: "financial-tax", label: "금융소득종합과세", href: "/financial-tax/", kw: "이자 배당 금융소득 2000만 건보료" },
      { id: "gift-tax", label: "증여세 계산기", href: "/gift-tax/", kw: "증여세 가족 혼인 출산 1억 공제" },
      { id: "inheritance-tax", label: "상속세 계산기", href: "/inheritance-tax/", kw: "상속세 일괄공제 배우자공제 금융재산공제" }
    ]
  }
];
/* 주제별 계산기 수: 상단 메뉴(CALC_MENU_GROUPS) 항목 수에서 계산. 홈·메뉴·소개·404·RSS 표기를 이 값 하나로 맞춥니다. */
const CALC_TOTAL = CALC_MENU_GROUPS.reduce((n, g) => n + g.items.length, 0);

function renderLayout({
  routePath,
  title,
  description,
  activeNav,
  breadcrumbs,
  bodyHtml,
  faqs,
  priority = "0.7",
  includeInSitemap = true,
  article = null,
  appendSiteName = true,
  featureList = null
}) {
  const relatedGuidesHtml = renderRelatedGuides(routePath);
  if (relatedGuidesHtml) {
    const officialMark = '<section class="section-block official-links"';
    bodyHtml = bodyHtml.includes(officialMark)
      ? bodyHtml.replace(officialMark, relatedGuidesHtml + "\n    " + officialMark)
      : bodyHtml + relatedGuidesHtml;
  }
  const canonical = `${BASE_URL}${routePath}`;
  const fullTitle = appendSiteName ? `${title} · ${DATA.siteName}` : title;
  const ogImageUrl = `${BASE_URL}/assets/og-image.png`;
  const publisherOrg = { "@type": "Organization", name: DATA.siteName, url: `${BASE_URL}/` };
  const thinVariant = isThinVariantPage(routePath);
  if (includeInSitemap && !thinVariant) {
    GENERATED_URLS.push({ loc: canonical, priority, title, description });
  }

  const webAppNode = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: title,
    description,
    url: canonical,
    dateModified: SITEMAP_LASTMOD,
    applicationCategory: "FinanceApplication",
    operatingSystem: "All",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    inLanguage: "ko-KR",
    publisher: publisherOrg,
    offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" }
  };
  if (featureList && featureList.length > 0) {
    webAppNode.featureList = featureList;
  }

  const jsonLdGraph = [
    article
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: title,
          description,
          url: canonical,
          datePublished: article.published,
          dateModified: article.reviewed || article.published,
          inLanguage: "ko-KR",
          author: { "@type": "Organization", name: DATA.siteName, url: `${BASE_URL}/about/` },
          publisher: publisherOrg
        }
      : webAppNode,
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: fullTitle,
      description,
      url: canonical,
      image: ogImageUrl,
      dateModified: SITEMAP_LASTMOD,
      inLanguage: "ko-KR",
      publisher: publisherOrg,
      isPartOf: { "@type": "WebSite", name: DATA.siteName, url: `${BASE_URL}/` }
    }
  ];

  if (breadcrumbs && breadcrumbs.length > 0) {
    jsonLdGraph.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs.map((b, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: b.label,
        item: `${BASE_URL}${b.href}`
      }))
    });
  }

  if (faqs && faqs.length > 0) {
    jsonLdGraph.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a }
      }))
    });
  }

  const navItems = [
    { id: "home", label: `전체 ${CALC_TOTAL}종`, href: "/" },
    { id: "year-end-tax", label: "연말정산", href: "/year-end-tax/" },
    { id: "salary", label: "연봉", href: "/salary/" },
    { id: "business-tax", label: "종소세", href: "/business-tax/" },
    { id: "transfer-tax", label: "양도세", href: "/transfer-tax/" },
    { id: "tips", label: "절세꿀팁", href: "/tips/" },
    ...(GUIDES.length ? [{ id: "guide", label: "궁금한 세금", href: "/guide/" }] : [])
  ];

  const mobileQuickItems = [
    { id: "home", label: "홈", href: "/" },
    { id: "year-end-tax", label: "연말정산", href: "/year-end-tax/" },
    { id: "salary", label: "연봉", href: "/salary/" },
    { id: "tips", label: "절세꿀팁", href: "/tips/" },
    ...(GUIDES.length ? [{ id: "guide", label: "궁금한 세금", href: "/guide/" }] : [])
  ];

  const drawerGroupsHtml = CALC_MENU_GROUPS.map(
    (g) => `
      <section class="drawer-group" data-drawer-group="${g.id}">
        <div class="drawer-group-head">
          <h3>${escapeHtml(g.title)}</h3>
          <span>${g.items.length}종</span>
        </div>
        <div class="drawer-grid">
          ${g.items
            .map(
              (item) =>
                `<a class="drawer-link${activeNav === item.id ? " active" : ""}" href="${item.href}" data-keywords="${escapeHtml(item.kw)}">${escapeHtml(item.label)}</a>`
            )
            .join("")}
        </div>
      </section>`
  ).join("");

  const breadcrumbHtml =
    breadcrumbs && breadcrumbs.length > 0
      ? `<nav class="breadcrumb" aria-label="현재 위치">${breadcrumbs
          .map((b, i) =>
            i === breadcrumbs.length - 1
              ? `<span>${escapeHtml(b.label)}</span>`
              : `<a href="${b.href}">${escapeHtml(b.label)}</a><span>/</span>`
          )
          .join("")}</nav>`
      : "";

  const googleVerify =
    DATA.verification && DATA.verification.googleSiteVerification
      ? `<meta name="google-site-verification" content="${escapeHtml(DATA.verification.googleSiteVerification)}" />`
      : "";
  const naverVerify =
    DATA.verification && DATA.verification.naverSiteVerification
      ? `<meta name="naver-site-verification" content="${escapeHtml(DATA.verification.naverSiteVerification)}" />`
      : "";
  const bingVerify =
    DATA.verification && DATA.verification.bingSiteVerification
      ? `<meta name="msvalidate.01" content="${escapeHtml(DATA.verification.bingSiteVerification)}" />`
      : "";
  const ga4Id = DATA.analytics && DATA.analytics.ga4MeasurementId;
  const ga4Head = ga4Id
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(ga4Id)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtml(ga4Id)}');</script>`
    : "";
  const clarityId = DATA.analytics && DATA.analytics.clarityProjectId;
  const clarityHead = clarityId
    ? `<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${escapeHtml(clarityId)}");</script>`
    : "";
  const adsenseHead =
    DATA.monetization && DATA.monetization.adsensePublisherId
      ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${escapeHtml(DATA.monetization.adsensePublisherId)}" crossorigin="anonymous"></script>`
      : "";
  const ogImageAlt = `${DATA.year} ${DATA.siteName} · 한국 세금·금융·노동 ${CALC_TOTAL}종 실시간 계산기`;
  const jsonLdSafe = JSON.stringify(jsonLdGraph).replace(/<\//g, "<\\/");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="theme-color" content="#2563eb" />
  <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />${thinVariant ? '\n  <meta name="robots" content="noindex, follow" />' : ""}
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(DATA.siteName)} RSS" href="/rss.xml" />
  ${googleVerify}
  ${naverVerify}
  ${bingVerify}
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${escapeHtml(DATA.siteName)}" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />
  <meta property="og:locale" content="ko_KR" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />
  <link rel="stylesheet" href="/assets/styles.css?v=20261216" />
  ${ga4Head}
  ${clarityHead}
  ${adsenseHead}
  <script type="application/ld+json">${jsonLdSafe}</script>
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <svg class="brand-mark" width="22" height="22" viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#0f172a"/>
          <rect x="14" y="14" width="36" height="10" rx="3" fill="#2563eb"/>
          <rect x="14" y="30" width="10" height="8" rx="2" fill="#f8fafc"/>
          <rect x="27" y="30" width="10" height="8" rx="2" fill="#f8fafc"/>
          <rect x="40" y="30" width="10" height="8" rx="2" fill="#93c5fd"/>
          <rect x="14" y="42" width="10" height="8" rx="2" fill="#f8fafc"/>
          <rect x="27" y="42" width="10" height="8" rx="2" fill="#f8fafc"/>
          <rect x="40" y="42" width="10" height="8" rx="2" fill="#2563eb"/>
        </svg>
        <span>${escapeHtml(DATA.siteName)}</span>
      </a>
      <nav class="nav-links" aria-label="계산기 메뉴">
        ${navItems
          .map(
            (n) =>
              `<a href="${n.href}" class="${activeNav === n.id ? "active" : ""}">${escapeHtml(n.label)}</a>`
          )
          .join("")}
      </nav>
      <button type="button" class="menu-toggle-btn" id="menu-toggle-btn" aria-expanded="false" aria-controls="site-drawer" aria-label="전체 계산기 메뉴 열기">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.6"/>
          <rect x="9.5" y="1.5" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.6"/>
          <rect x="1.5" y="9.5" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.6"/>
          <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.6"/>
        </svg>
        <span>전체 메뉴</span>
      </button>
    </div>
  </header>

  <nav class="mobile-quick-nav" aria-label="주요 바로가기">
    <div class="container mobile-quick-inner">
      ${mobileQuickItems
        .map(
          (n) =>
            `<a href="${n.href}" class="mobile-quick-pill${activeNav === n.id ? " active" : ""}">${escapeHtml(n.label)}</a>`
        )
        .join("")}
    </div>
  </nav>

  <div class="drawer-backdrop" id="site-drawer" hidden role="dialog" aria-modal="true" aria-labelledby="drawer-title">
    <div class="drawer-panel">
      <div class="drawer-head">
        <div>
          <strong id="drawer-title">전체 계산기 ${CALC_TOTAL}종</strong>
          <span class="drawer-sub">${DATA.year} 법령 기준 · 무료 즉시 계산</span>
        </div>
        <button type="button" class="drawer-close-btn" id="drawer-close-btn" aria-label="메뉴 닫기">×</button>
      </div>
      <div class="drawer-search-wrap">
        <svg class="search-ico" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.8"/>
          <path d="M13.8 13.8L18 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
        <input type="search" id="drawer-calc-search" class="drawer-search-input" placeholder="계산기 검색 (예: 퇴직금, 양도세, 증여세)" autocomplete="off" aria-label="전체 메뉴에서 계산기 검색" />
      </div>
      <div class="drawer-body">
        ${drawerGroupsHtml}
        <p class="drawer-empty" id="drawer-search-empty" hidden>일치하는 계산기가 없습니다. 다른 키워드로 검색해 보세요.</p>
        <section class="drawer-group drawer-util-group">
          <div class="drawer-group-head">
            <h3>가이드 · 참고</h3>
          </div>
          <div class="drawer-util-links">
            <a class="drawer-util-pill" href="/year-end-tax/mid-year/">중도퇴사·이직 정산</a>
            <a class="drawer-util-pill" href="/year-end-tax/couple-deduction/">맞벌이 몰아주기 비교</a>
            <a class="drawer-util-pill" href="/severance/retirement-tax/">세후 퇴직금 계산기</a>
            <a class="drawer-util-pill${activeNav === "tips" ? " active" : ""}" href="/tips/">절세 꿀팁 80선</a>
            ${GUIDES.length ? `<a class="drawer-util-pill${activeNav === "guide" ? " active" : ""}" href="/guide/">궁금한 세금(FAQ)</a>` : ""}
            <a class="drawer-util-pill" href="/links/">공식 사이트 모음</a>
          </div>
        </section>
      </div>
    </div>
  </div>

  <main class="container">
    ${breadcrumbHtml}
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>${escapeHtml(DATA.siteName)} · ${DATA.year}년 세율·요율 기준 · 본 계산 결과는 참고용 추정치입니다.</div>
      <div>Copyright by GM Corporation.</div>
      <nav class="footer-links" aria-label="사이트 안내">
        <a href="/tips/">절세 꿀팁 모음</a>
        <a href="/links/">공식 사이트 모음</a>
        <a href="/about/">사이트 소개 · 면책고지</a>
        <a href="/privacy/">개인정보처리방침</a>
      </nav>
    </div>
  </footer>

  <script src="/assets/wage-tax-table-2026.js"></script>
  <script src="/assets/calculators.js"></script>
  <script src="/assets/calculators-ext.js?v=20261216"></script>
  <script src="/assets/app.js?v=20261214"></script>
  <script src="/assets/app-ext.js?v=20261216"></script>
</body>
</html>`;
}

// 한국어 줄바꿈 보정: 한 글자 단어(월·및·총·약 등)와 숫자+단위가 줄 끝/줄 처음에 홀로 남지 않도록 다음 단어와 붙임
function bindShortWords(html) {
  const bodyIdx = html.indexOf("<body");
  if (bodyIdx < 0) return html;
  const head = html.slice(0, bodyIdx);
  const body = html.slice(bodyIdx);
  const NB = "\u00A0";
  // 태그 앞에 홀로 남는 한 글자 단어(약 <strong>, 및 <a> 등)를 다음 요소와 붙임
  const body2 = body.replace(/(^|[\s>(·,])([가-힣]) (?=<(?:strong|a|span|b|em)\b)/g, "$1$2" + NB);
  const parts = body2.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/);
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    if (!t || t.startsWith("<")) continue;
    parts[i] = t
      // 숫자(+만/억/천) 뒤 단위
      .replace(/([0-9][0-9,.]*(?:만|억|천)?) (원|명|년|개월|일|시간|주|세|건|채|%)/g, "$1" + NB + "$2")
      .replace(/([0-9]억) (?=[0-9])/g, "$1" + NB)
      .replace(/ ([×÷=+−]) /g, NB + "$1" + NB)
      .replace(/ · /g, NB + "· ")
      .replace(/(\d{4}\.) (\d{1,2}\.) (\d{1,2}\.)/g, "$1" + NB + "$2" + NB + "$3")
      .replace(/(20\d{2}) (?=[가-힣])/g, "$1" + NB)
      // 한 글자 단어는 뒤 단어와 붙임 (월 실수령액, 및 세전, 총 납부 등)
      .replace(/(?<=^|[\s(·,\u00A0])([가-힣]) (?=[가-힣0-9(A-Za-z])/g, "$1" + NB)
      // 문장 끝 한 글자 + 마침표 앞 단어 묶기 방지용: '~할 수 있습니다' 등 '수' 결합
      .replace(/ (수|것|때|중|후|전|내|외|분|등) /g, NB + "$1 ");
  }
  return head + parts.join("");
}

function applyBasePath(html) {
  return BASE_PATH ? html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${BASE_PATH}/`) : html;
}

/* noindex(금액만 바꾼 하위) 페이지에는 광고 코드를 넣지 않습니다.
   애드센스 정책: 자동 생성되었거나 고유 콘텐츠가 거의 없는 페이지에는 광고 코드를 게재하지 말 것. */
function stripAdsForNoindex(html) {
  if (!html.includes('<meta name="robots" content="noindex')) return html;
  return html
    .replace(/\s*<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^"]*"[^>]*><\/script>/g, "")
    .replace(/\s*<div class="ad-unit">[\s\S]*?<\/div>/g, "");
}

function writePage(routePath, html) {
  const rel = routePath.replace(/^\/+/, "");
  const outDir = rel ? path.join(DIST, rel) : DIST;
  ensureDir(outDir);
  const finalHtml = stripAdsForNoindex(HUB_BASIS.injectHubBasis(routePath, html));
  fs.writeFileSync(path.join(outDir, "index.html"), bindShortWords(applyBasePath(finalHtml)), "utf8");
}

function writeRootFile(fileName, html) {
  ensureDir(DIST);
  fs.writeFileSync(path.join(DIST, fileName), bindShortWords(applyBasePath(html)), "utf8");
}

/* 1. SALARY */
function renderSalaryWidget(defaultManwon) {
  const res = Calc.calcSalary(defaultManwon * 10000, DATA.salary.defaultNonTaxableMonthly, 1, DATA);
  return `
    <section class="calc-grid" aria-label="연봉 실수령액 계산기">
      <div class="sheet">
        <h2 class="sheet-title">급여 조건</h2>
        <div class="field">
          <label for="salary-annual">연봉 (세전) <span class="field-hint">퇴직금 별도</span></label>
          <div class="input-wrap">
            <input id="salary-annual" type="number" min="0" step="100" value="${defaultManwon}" />
            <span class="input-unit">만 원</span>
          </div>
          <div class="preset-row" id="salary-presets">
            <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
            <button type="button" class="chip-btn" data-preset="4000">4,000만</button>
            <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
            <button type="button" class="chip-btn" data-preset="6000">6,000만</button>
            <button type="button" class="chip-btn" data-preset="8000">8,000만</button>
            <button type="button" class="chip-btn" data-preset="10000">1억</button>
          </div>
        </div>
        <div class="field">
          <label for="salary-nontax">월 비과세액 <span class="field-hint">식대 월 20만 원 기본</span></label>
          <div class="input-wrap">
            <input id="salary-nontax" type="number" min="0" step="10" value="20" />
            <span class="input-unit">만 원</span>
          </div>
        </div>
        <div class="field">
          <label for="salary-deps">공제대상가족 수 <span class="field-hint">본인·배우자 포함</span></label>
          <select id="salary-deps">
            ${Array.from({ length: 11 }, (_, i) => `<option value="${i + 1}"${i === 0 ? " selected" : ""}>${i + 1}명${i === 0 ? " (본인)" : ""}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="salary-children">8세 이상 20세 이하 자녀 수 <span class="field-hint">가족 수에 포함된 인원</span></label>
          <select id="salary-children">
            <option value="0" selected>없음</option>
            <option value="1">1명 (월 20,830원 차감)</option>
            <option value="2">2명 (월 45,830원 차감)</option>
            <option value="3">3명</option>
            <option value="4">4명</option>
            <option value="5">5명</option>
          </select>
        </div>
        <div class="field">
          <label for="salary-ratio">원천징수 비율 <span class="field-hint">근로자 선택</span></label>
          <select id="salary-ratio">
            <option value="0.8">80%</option>
            <option value="1" selected>100% (기본)</option>
            <option value="1.2">120%</option>
          </select>
        </div>
        <p class="calc-note">근로소득세는 소득세법 시행령 별표2 근로소득 간이세액표(2026. 2. 27. 개정) 원표를 그대로 조회합니다. 국민연금 기준소득월액 상한은 2026년 7월~2027년 6월 적용분(659만 원)입니다.</p>
      </div>

      <div class="sheet receipt">
        <h2 class="sheet-title">월 급여명세 추정</h2>
        <div class="result-summary">
          <div class="result-label">예상 월 실수령액</div>
          <div class="result-main num" id="res-monthly-net">${Calc.formatWon(res.monthlyNet)}</div>
          <div class="result-sub num" id="res-salary-sub">월 실수령 × 12 = 연 ${Calc.formatWon(res.annualNet)} · 공제율 ${Calc.formatPercent(res.effectiveDeductionRate, 1)}</div>
          <p class="result-note" id="res-salary-note" hidden></p>
          <div class="ratio-wrap" aria-hidden="true">
            <div class="ratio-bar">
              <div class="ratio-net" id="bar-net" style="width:${(res.monthlyGross > 0 ? (res.monthlyNet / res.monthlyGross) * 100 : 100).toFixed(1)}%"></div>
              <div class="ratio-deduct" id="bar-deduct" style="width:${(res.monthlyGross > 0 ? (1 - res.monthlyNet / res.monthlyGross) * 100 : 0).toFixed(1)}%"></div>
            </div>
            <div class="ratio-legend">
              <span class="dot-net" id="legend-net">실수령 ${(res.monthlyGross > 0 ? (res.monthlyNet / res.monthlyGross) * 100 : 100).toFixed(1)}%</span>
              <span class="dot-deduct" id="legend-deduct">공제 ${(res.monthlyGross > 0 ? (1 - res.monthlyNet / res.monthlyGross) * 100 : 0).toFixed(1)}%</span>
            </div>
          </div>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>월 세전 급여</th><td id="res-monthly-gross">${Calc.formatWon(res.monthlyGross)}</td></tr>
            <tr><th>국민연금 (${(DATA.salary.nationalPensionRate * 100).toFixed(2)}%)</th><td id="res-pension">${Calc.formatWon(res.nationalPension)}</td></tr>
            <tr><th>건강보험 (${(DATA.salary.healthInsuranceRate * 100).toFixed(3)}%)</th><td id="res-health">${Calc.formatWon(res.healthInsurance)}</td></tr>
            <tr><th>장기요양보험 (건보의 ${(DATA.salary.longTermCareRateOfHealth * 100).toFixed(2)}%)</th><td id="res-care">${Calc.formatWon(res.longTermCare)}</td></tr>
            <tr><th>고용보험 (${(DATA.salary.employmentInsuranceRate * 100).toFixed(1)}%)</th><td id="res-employment">${Calc.formatWon(res.employmentInsurance)}</td></tr>
            <tr><th>근로소득세 (간이세액표)</th><td id="res-income-tax">${Calc.formatWon(res.incomeTax)}</td></tr>
            <tr><th>지방소득세 (10%)</th><td id="res-local-tax">${Calc.formatWon(res.localIncomeTax)}</td></tr>
            <tr class="total-row"><th>월 공제액 합계</th><td id="res-total-deduction">${negWon(res.totalDeduction)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("salary")}
      </div>
    </section>
  `;
}

function fmtManwonText(won) {
  const man = Math.round(won / 10000);
  return `${String(man).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}만 원`;
}

/* 대표 연봉 페이지 4곳에만 붙는 고유 해설 (숫자는 계산 모듈 결과를 그대로 사용) */
function renderSalaryBandNote(manwon, res) {
  const nonTaxYear = DATA.salary.defaultNonTaxableMonthly * 12;
  const totalPay = manwon * 10000 - nonTaxYear;
  const cardThreshold = totalPay * 0.25;
  const head = `<p>세금 계산에 쓰는 <strong>총급여</strong>는 연봉 그대로가 아닙니다. 비과세 식대 연 ${fmtManwonText(nonTaxYear)}을 빼면 연봉 ${formatKoreanManwonLabel(manwon)}의 총급여는 <strong>${fmtManwonText(totalPay)}</strong>이고, 연말정산의 각종 기준선은 이 숫자로 판단합니다. 카드 소득공제가 시작되는 문턱(총급여의 25%)은 <strong>${fmtManwonText(cardThreshold)}</strong>입니다.</p>`;
  let body = "";
  if (manwon === 3000) {
    body = `
      <h3>사회초년생이 많은 구간에서 먼저 볼 것</h3>
      <p>중소기업에 다니는 청년(취업일 기준 15~34세)이라면 <strong>중소기업 취업자 소득세 감면</strong> 대상인지 확인해 볼 만합니다. 요건을 갖추면 취업일부터 5년간 소득세의 90%(연 200만 원 한도)를 감면받는데, 회사에 감면 신청서를 내야 급여에 반영됩니다. 위 실수령액은 감면이 없는 기준입니다.</p>
      <p>총급여가 5,500만 원 이하라서 연금저축·IRP 세액공제율은 지방소득세 포함 16.5%, 월세 세액공제율은 17%로 높은 쪽이 적용됩니다.</p>`;
  } else if (manwon === 4000) {
    const r2 = Calc.calcSalary(manwon * 10000, DATA.salary.defaultNonTaxableMonthly, 2, DATA);
    body = `
      <h3>부양가족 1명이 월급에 주는 차이</h3>
      <p>같은 연봉 ${formatKoreanManwonLabel(manwon)}이라도 공제대상가족을 본인 1명에서 2명으로 올리면 매달 원천징수되는 소득세가 줄어 월 실수령액이 <strong>${Calc.formatWon(r2.monthlyNet - res.monthlyNet)}</strong> 늘어납니다(${Calc.formatWon(res.monthlyNet)} → ${Calc.formatWon(r2.monthlyNet)}). 맞벌이라면 부양가족은 한 사람에게만 올릴 수 있으니, 연말정산 때 누구에게 올리는 쪽이 유리한지 따로 계산해 보는 편이 좋습니다.</p>
      <p>이 연봉대는 대부분 과세표준이 15% 구간이라, 청약통장에 연 300만 원을 넣어 120만 원을 소득공제받으면 실제로 줄어드는 세금은 약 19만 8천 원(지방소득세 포함 16.5%)입니다. 총급여 7,000만 원 이하 무주택 세대주(또는 배우자) 요건이 붙습니다.</p>`;
  } else if (manwon === 5000) {
    body = `
      <h3>연봉 인상 때 알아둘 기준선: 총급여 5,500만 원</h3>
      <p>연금저축·IRP 세액공제율과 월세 세액공제율은 총급여 5,500만 원을 기준으로 갈립니다. 비과세 식대 연 240만 원을 감안하면 연봉 약 <strong>5,740만 원</strong>까지가 높은 공제율(연금계좌 16.5%, 월세 17%)이고, 그 위로는 연금계좌 13.2%, 월세 15%가 적용됩니다.</p>
      <p>연금계좌에 900만 원을 넣는 사람이라면 이 기준선을 넘는 순간 돌려받는 돈이 148만 5천 원에서 118만 8천 원으로 29만 7천 원 줄어듭니다. 연봉 인상 폭이 작을 때는 실수령 증가분보다 공제 감소분이 더 클 수도 있어, 인상 전후를 함께 계산해 보는 것이 안전합니다.</p>`;
  } else if (manwon === 10000) {
    const monthlyTaxable = manwon * 10000 / 12 - DATA.salary.defaultNonTaxableMonthly;
    body = `
      <h3>연봉 1억 구간에서 달라지는 점</h3>
      <p><strong>국민연금이 더 늘지 않습니다.</strong> 비과세를 뺀 월 소득이 약 ${fmtManwonText(monthlyTaxable)}으로 국민연금 기준소득월액 상한(659만 원)을 넘기 때문에, 국민연금은 상한 기준인 월 ${Calc.formatWon(res.nationalPension)}에서 멈춥니다. 건강보험·장기요양·고용보험은 이 연봉대에서는 상한에 걸리지 않아 소득에 비례해 계속 늘어납니다.</p>
      <p><strong>받을 수 없거나 줄어드는 공제가 생깁니다.</strong> 총급여 ${fmtManwonText(totalPay)}이면 월세 세액공제(총급여 8,000만 원 이하)와 청약통장 소득공제(7,000만 원 이하)는 대상이 아니고, 카드 소득공제 기본 한도는 250만 원(자녀 1명 275만 원, 2명 이상 300만 원)으로 낮아집니다. 연금저축·IRP 세액공제율도 13.2%입니다.</p>`;
  } else {
    return "";
  }
  return `
    <section class="section-block prose-sheet" data-band-note="salary" aria-label="연봉 ${formatKoreanManwonLabel(manwon)} 구간 해설">
      <h2>연봉 ${formatKoreanManwonLabel(manwon)} 구간에서 따로 챙겨 볼 것</h2>
      ${head}
      ${body}
      <p class="muted">근거: 소득세법 제59조의3(연금계좌세액공제), 조세특례제한법 제87조(주택청약종합저축)·제95조의2(월세액)·제126조의2(신용카드 등), 국민연금 기준소득월액 상·하한 고시. ${DATA.year}년 기준이며 개인 상황에 따라 다를 수 있습니다.</p>
    </section>`;
}

function buildSalaryPages() {
  const list = DATA.pseo.salaryManwon;
  const compareList = [3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000];
  const RATES_2025 = {
    salary: Object.assign({}, DATA.salary, {
      nationalPensionRate: 0.045,
      nationalPensionMinBase: 400000,
      nationalPensionMaxBase: 6370000,
      healthInsuranceRate: 0.03545,
      healthInsuranceMin: 9890,
      healthInsuranceMax: 4504170,
      longTermCareRateOfHealth: 0.1295,
      employmentInsuranceRate: 0.009
    })
  };
  const RATES_2027 = {
    salary: Object.assign({}, DATA.salary, {
      nationalPensionRate: 0.05,
      nationalPensionMinBase: 410000,
      nationalPensionMaxBase: 6590000,
      healthInsuranceRate: 0.03595,
      longTermCareRateOfHealth: 0.139,
      employmentInsuranceRate: 0.009
    })
  };
  const fmtDiff = (diff) => (diff >= 0 ? "+" : "-") + Calc.formatWon(Math.abs(diff));

  const matrixLinks = (current) => `
    <section class="section-block">
      <h2>연봉 구간별 실수령액</h2>
      <div class="link-matrix">
        <a class="matrix-pill ${current === "2026-vs-2025" ? "current" : ""}" href="/salary/2026-vs-2025/">2026 vs 2025·2027 비교표</a>
        ${list.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/salary/${m}-manwon/">연봉 ${formatKoreanManwonLabel(m)}</a>`).join("")}
      </div>
    </section>
  `;

  const compareMatrixLinks = (current) => `
    <section class="section-block">
      <h2>연봉별 2025·2026·2027 실수령액 비교 바로가기</h2>
      <div class="link-matrix">
        <a class="matrix-pill ${current === "hub" ? "current" : ""}" href="/salary/2026-vs-2025/">전체 연봉 비교표</a>
        ${compareList.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/salary/compare-${m}-manwon/">연봉 ${formatKoreanManwonLabel(m)} 비교</a>`).join("")}
      </div>
    </section>
  `;

  const mainFaqs = [
    {
      q: "2026년 연봉 실수령액은 어떤 기준으로 계산되나요?",
      a: `월 급여에서 비과세 식대(기본 20만 원)를 제외한 과세 급여를 기준으로 국민연금(${(DATA.salary.nationalPensionRate * 100).toFixed(2)}%, 기준소득월액 41만~659만 원·2026년 6월까지는 40만~637만 원), 건강보험(${(DATA.salary.healthInsuranceRate * 100).toFixed(3)}%), 장기요양보험(건강보험료의 ${(DATA.salary.longTermCareRateOfHealth * 100).toFixed(2)}%), 고용보험(${(DATA.salary.employmentInsuranceRate * 100).toFixed(1)}%)을 공제하고, 근로소득세는 소득세법 시행령 별표2 근로소득 간이세액표(2026. 2. 27. 개정) 원표에서 월급여·공제대상가족 수로 조회합니다. 지방소득세는 근로소득세의 10%입니다.`
    },
    {
      q: "자녀가 있으면 매달 떼는 세금이 줄어드나요?",
      a: "공제대상가족 중 8세 이상 20세 이하 자녀가 있으면 2026년 3월 이후 급여부터 간이세액표 세액에서 자녀 1명 20,830원, 2명 45,830원, 3명 이상은 2명 초과 1명당 33,330원을 추가로 뺍니다."
    },
    {
      q: "월 실수령액 × 12가 실제 연간 수령액과 같나요?",
      a: "아닙니다. 매달 떼는 세금은 간이세액표에 따른 선납분이고 최종 세액은 연말정산에서 확정됩니다. 국민연금 상한도 매년 7월 바뀌므로 상반기·하반기 공제액이 다를 수 있습니다."
    },
    {
      q: "비과세 식대를 늘리면 실수령액이 달라지나요?",
      a: "비과세 항목(식대 월 최대 20만 원 등)은 4대보험과 소득세 부과 대상에서 제외되므로 과세 표준이 줄어들어 실수령액이 증가합니다."
    }
  ];

  const sample5000 = Calc.calcSalary(5000 * 10000, DATA.salary.defaultNonTaxableMonthly, 1, DATA);

  writePage(
    "/salary/",
    renderLayout({
      routePath: "/salary/",
      title: `연봉 실수령액 계산기 ${DATA.year} · 4대보험·월급 세금 바로 계산`,
      description: `연봉과 비과세 식대, 부양가족 수만 넣으면 ${DATA.year}년 4대보험 요율과 간이세액표 기준 월 실수령액이 바로 나옵니다. 입력값은 서버로 보내지 않습니다.`,
      appendSiteName: false,
      activeNav: "salary",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "연봉 실수령액", href: "/salary/" }],
      faqs: mainFaqs,
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>${DATA.year} 연봉 실수령액 계산기</h1>
            <span class="meta-tag">기준 ${DATA.updatedAt}</span>
          </div>
          <p class="subtitle salary-quick-summary">연봉 5,000만 원이면 월 실수령 약 <strong>${Calc.formatWon(sample5000.monthlyNet)}</strong><span class="nowrap">(기준 ${DATA.updatedAt})</span></p>
        </header>
        ${renderSalaryWidget(5000)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("salary")}
        ${renderAffiliateCard("salary")}
        ${renderOfficialLinks("salary")}
        ${renderRelatedCalcs([
          { title: "2027 국민연금 보험료 계산기", desc: "요율 9.5%→10%(본인 4.75%→5%) 인상 시 내 월급 차액 비교", href: "/pension/2027-contribution/" },
          { title: "2026 연말정산 환급금 계산기", desc: "카드·연금저축·월세·교육비 공제로 13월의 월급 계산", href: "/year-end-tax/" },
          { title: "신용카드 공제한도 계산기", desc: "총급여 25% 문턱과 2026 자녀 추가한도 확인", href: "/year-end-tax/card-deduction/" },
          { title: "맞벌이 연말정산 절세 계산기", desc: "부부 부양가족·의료비 최적 몰아주기 탐색", href: "/couple-tax/" }
        ])}
        ${compareMatrixLinks(null)}
        ${matrixLinks(null)}
        ${renderFaqSection(mainFaqs)}
      `
    })
  );

  /* 2026 vs 2025·2027 연봉 실수령액 비교 허브 */
  const compareFaqs = [
    {
      q: "2026년에 2025년보다 월 실수령액이 줄어든 이유는 무엇인가요?",
      a: "2026년부터 국민연금 근로자 요율이 4.5%→4.75%(상한액 637만→659만 원), 건강보험료율이 3.545%→3.595%, 장기요양보험료율이 건강보험료의 12.95%→13.14%로 인상되었기 때문입니다."
    },
    {
      q: "2027년 1월부터는 4대보험이 또 얼마나 바뀌나요?",
      a: "국민연금법 부칙에 따라 2027년 국민연금 근로자 요율이 4.75%→5.0%(합계 10%)로 확정 인상되며, 건강보험료율은 3.595%(합계 7.19%) 동결이 결정되었습니다. 장기요양보험료율은 건강보험료의 13.90%로 장기요양위원회가 의결했고, 고용보험 실업급여 요율(정부안 1.0%)은 시행령 개정 여부에 따라 추가 변동될 수 있습니다."
    }
  ];

  const rateSummaryTable = renderCompareTable({
    title: "2025 · 2026 · 2027년 근로자 4대보험 요율 변화",
    subtitle: "근로자 본인 부담률 기준입니다. 2027년 고용보험은 현행 0.9% 유지 기준(정부안 1.0% 확정 시 월급의 0.1% 추가 공제)으로 표시했습니다.",
    headers: [
      { label: "항목" },
      { label: "2025년 (확정)", num: true },
      { label: "2026년 (현행)", num: true },
      { label: "2027년 (확정·의결)", num: true }
    ],
    rows: [
      { current: false, cells: ["국민연금 (상한액)", "4.50% (637만)", "4.75% (659만)", "5.00% (법률 확정)"] },
      { current: false, cells: ["건강보험", "3.545%", "3.595%", "3.595% (동결 확정)"] },
      { current: false, cells: ["장기요양 (건보료 대비)", "12.95%", "13.14%", "13.90% (위원회 의결)"] },
      { current: false, cells: ["고용보험 (실업급여)", "0.90%", "0.90%", "0.90% (정부안 1.0%)"] }
    ]
  });

  const allTierCompareTable = renderCompareTable({
    title: "연봉 구간별 2025 vs 2026 vs 2027 월 실수령액 비교표",
    subtitle: "공제대상가족 1명(본인)·비과세 식대 월 20만 원·근로소득 간이세액표 100% 동일 적용 기준입니다.",
    headers: [
      { label: "연봉" },
      { label: "2025 월 실수령", num: true },
      { label: "2026 월 실수령", num: true },
      { label: "25→26 월 차액", num: true },
      { label: "2027 예상 실수령", num: true }
    ],
    rows: compareList.map((m) => {
      const r25 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, RATES_2025);
      const r26 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, DATA);
      const r27 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, RATES_2027);
      return {
        current: m === 5000,
        cells: [
          `연봉 ${formatKoreanManwonLabel(m)}`,
          Calc.formatWon(r25.monthlyNet),
          Calc.formatWon(r26.monthlyNet),
          fmtDiff(r26.monthlyNet - r25.monthlyNet),
          Calc.formatWon(r27.monthlyNet)
        ]
      };
    })
  });

  writePage(
    "/salary/2026-vs-2025/",
    renderLayout({
      routePath: "/salary/2026-vs-2025/",
      title: "2026 vs 2025·2027 연봉 실수령액 비교표 (4대보험 인상 영향)",
      description: "국민연금 4.5%→4.75%→5.0%, 건강보험 7.19%, 장기요양 인상에 따른 연봉 3,000만~1.5억 월 실수령액 변화를 연도별로 비교합니다.",
      activeNav: "salary",
      priority: "0.85",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: "연봉 실수령액", href: "/salary/" },
        { label: "2026 vs 2025·2027 비교", href: "/salary/2026-vs-2025/" }
      ],
      faqs: compareFaqs,
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>2026 vs 2025·2027 연봉 실수령액 비교표</h1>
            <span class="meta-tag">4대보험 요율 변동 반영</span>
          </div>
          <p class="subtitle">국민연금 단계 인상(4.5%→4.75%→5.0%)과 건강·장기요양보험 변화로 연봉별 월 실수령액이 얼마나 달라지는지 한눈에 비교합니다.</p>
        </header>
        ${renderSalaryWidget(5000)}
        ${renderAdSlot("pseoMid")}
        ${allTierCompareTable}
        ${rateSummaryTable}
        ${compareMatrixLinks("hub")}
        ${renderRelatedCalcs([
          { title: "2027 국민연금 보험료 계산기", desc: "사업장·지역가입자 2026 9.5% vs 2027 10% 월 부담·차액 계산", href: "/pension/2027-contribution/" },
          { title: "2027 최저임금 10,700원 비교", desc: "시급 10,700원 기준 주휴수당·월급 인상액 계산", href: "/weekly-holiday/2027-minimum-wage/" }
        ])}
        ${renderTaxTipsSection("salary")}
        ${renderOfficialLinks("salary")}
        ${renderFaqSection(compareFaqs)}
        ${matrixLinks("2026-vs-2025")}
      `
    })
  );

  compareList.forEach((m, idx) => {
    const label = formatKoreanManwonLabel(m);
    const r25 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, RATES_2025);
    const r26 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, DATA);
    const r27 = Calc.calcSalary(m * 10000, DATA.salary.defaultNonTaxableMonthly, 1, RATES_2027);
    const diff26 = r26.monthlyNet - r25.monthlyNet;
    const diff27 = r27.monthlyNet - r26.monthlyNet;
    const prev = idx > 0 ? { href: `/salary/compare-${compareList[idx - 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(compareList[idx - 1])} 비교` } : null;
    const next = idx < compareList.length - 1 ? { href: `/salary/compare-${compareList[idx + 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(compareList[idx + 1])} 비교` } : null;

    const itemTable = renderCompareTable({
      title: `연봉 ${label} 2025 · 2026 · 2027 항목별 공제 비교`,
      subtitle: "비과세 식대 월 20만 원·부양가족 1명(본인)·간이세액표 100% 기준. 2027년 고용보험 정부안(1.0%) 확정 시 월 " + Calc.formatWon(Math.floor(r26.taxableMonthly * 0.001 / 10) * 10) + " 추가 공제됩니다.",
      headers: [
        { label: "공제 / 수령 항목" },
        { label: "2025년", num: true },
        { label: "2026년 (현행)", num: true },
        { label: "2027년 (예정)", num: true },
        { label: "25→26 차액", num: true }
      ],
      rows: [
        { current: false, cells: ["국민연금", Calc.formatWon(r25.nationalPension), Calc.formatWon(r26.nationalPension), Calc.formatWon(r27.nationalPension), fmtDiff(r26.nationalPension - r25.nationalPension)] },
        { current: false, cells: ["건강보험", Calc.formatWon(r25.healthInsurance), Calc.formatWon(r26.healthInsurance), Calc.formatWon(r27.healthInsurance), fmtDiff(r26.healthInsurance - r25.healthInsurance)] },
        { current: false, cells: ["장기요양보험", Calc.formatWon(r25.longTermCare), Calc.formatWon(r26.longTermCare), Calc.formatWon(r27.longTermCare), fmtDiff(r26.longTermCare - r25.longTermCare)] },
        { current: false, cells: ["고용보험", Calc.formatWon(r25.employmentInsurance), Calc.formatWon(r26.employmentInsurance), Calc.formatWon(r27.employmentInsurance), fmtDiff(r26.employmentInsurance - r25.employmentInsurance)] },
        { current: false, cells: ["근로소득세 + 지방세", Calc.formatWon(r25.incomeTax + r25.localIncomeTax), Calc.formatWon(r26.incomeTax + r26.localIncomeTax), Calc.formatWon(r27.incomeTax + r27.localIncomeTax), "0원"] },
        { current: true, cells: ["월 실수령액", Calc.formatWon(r25.monthlyNet), Calc.formatWon(r26.monthlyNet), Calc.formatWon(r27.monthlyNet), fmtDiff(diff26)] },
        { current: false, cells: ["연 실수령액 (×12)", Calc.formatWon(r25.annualNet), Calc.formatWon(r26.annualNet), Calc.formatWon(r27.annualNet), fmtDiff(diff26 * 12)] }
      ]
    });

    const related = renderRelatedCalcs([
      { title: `연봉 ${label} 상세 실수령액`, desc: "부양가족 수별·비과세별 상세 시뮬레이션", href: `/salary/${m}-manwon/` },
      { title: `연봉 ${label} 연말정산 환급액`, desc: "카드·연금저축·월세 공제 시 13월의 월급 계산", href: m <= 10000 ? `/year-end-tax/${m}-manwon/` : "/year-end-tax/" },
      { title: "2026 vs 2025·2027 전체 비교표", desc: "연봉 3,000만~1.5억 전 구간 한눈에 비교", href: "/salary/2026-vs-2025/" }
    ]);

    writePage(
      `/salary/compare-${m}-manwon/`,
      renderLayout({
        routePath: `/salary/compare-${m}-manwon/`,
        title: `연봉 ${label} 2026 vs 2025·2027 실수령액 비교 (월 ${fmtDiff(diff26)})`,
        description: `연봉 ${label}의 월 실수령액은 2025년 ${Calc.formatWon(r25.monthlyNet)}에서 2026년 ${Calc.formatWon(r26.monthlyNet)}(월 ${fmtDiff(diff26)}), 2027년 ${Calc.formatWon(r27.monthlyNet)}(월 ${fmtDiff(diff27)})으로 변동됩니다.`,
        activeNav: "salary",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "연봉 실수령액", href: "/salary/" },
          { label: "2026 vs 2025·2027 비교", href: "/salary/2026-vs-2025/" },
          { label: `연봉 ${label}`, href: `/salary/compare-${m}-manwon/` }
        ],
        faqs: compareFaqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>연봉 ${label} 2025 · 2026 · 2027 실수령액 비교</h1>
              <span class="meta-tag">4대보험 변화 분석</span>
            </div>
            <p class="subtitle">연봉 ${label} 기준 2026년 월 실수령액은 <strong>${Calc.formatWon(r26.monthlyNet)}</strong>으로 2025년 대비 월 <strong>${fmtDiff(diff26)}</strong>(연 ${fmtDiff(diff26 * 12)}), 2027년에는 월 <strong>${fmtDiff(diff27)}</strong> 변동됩니다.</p>
          </header>
          ${renderSalaryWidget(m)}
          ${renderAdSlot("pseoMid")}
          ${itemTable}
          ${related}
          ${renderPrevNext(prev, next)}
          ${compareMatrixLinks(m)}
          ${renderFaqSection(compareFaqs)}
        `
      })
    );
  });

  list.forEach((manwon, idx) => {
    const label = formatKoreanManwonLabel(manwon);
    const res = Calc.calcSalary(manwon * 10000, DATA.salary.defaultNonTaxableMonthly, 1, DATA);
    const prev = idx > 0 ? { href: `/salary/${list[idx - 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(list[idx - 1])}` } : null;
    const next = idx < list.length - 1 ? { href: `/salary/${list[idx + 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(list[idx + 1])}` } : null;
    const depRows = [1, 2, 3, 4].map((deps) => {
      const dRes = Calc.calcSalary(manwon * 10000, DATA.salary.defaultNonTaxableMonthly, deps, DATA);
      return {
        current: deps === 1,
        cells: [
          `${deps}명${deps === 1 ? " (본인)" : ""}`,
          Calc.formatWon(dRes.incomeTax + dRes.localIncomeTax),
          Calc.formatWon(dRes.totalDeduction),
          Calc.formatWon(dRes.monthlyNet),
          Calc.formatWon(dRes.annualNet)
        ]
      };
    });
    const salaryCompare = renderCompareTable({
      title: `연봉 ${label} 부양가족 수별 실수령액 비교`,
      subtitle: "비과세 식대 월 20만 원·원천징수 100% 기준입니다. 부양가족이 늘면 근로소득세가 줄어듭니다.",
      headers: [
        { label: "공제대상가족" },
        { label: "월 소득세+지방세", num: true },
        { label: "월 공제 합계", num: true },
        { label: "월 실수령액", num: true },
        { label: "연 실수령액", num: true }
      ],
      rows: depRows
    });
    const faqs = [
      {
        q: `연봉 ${label}의 월 실수령액은 얼마인가요?`,
        a: `${DATA.year}년 기준(공제대상가족 1명, 비과세 식대 20만 원, 간이세액표 100%) 세전 월급 ${Calc.formatWon(res.monthlyGross)}에서 ${Calc.formatWon(res.totalDeduction)}을 공제한 약 ${Calc.formatWon(res.monthlyNet)}입니다.`
      },
      {
        q: `연봉 ${label}에서 4대보험료는 매달 얼마가 빠져나가나요?`,
        a: `국민연금 ${Calc.formatWon(res.nationalPension)}, 건강보험 ${Calc.formatWon(res.healthInsurance)}, 장기요양보험 ${Calc.formatWon(res.longTermCare)}, 고용보험 ${Calc.formatWon(res.employmentInsurance)}을 합해 4대보험 총 ${Calc.formatWon(res.nationalPension + res.healthInsurance + res.longTermCare + res.employmentInsurance)}입니다.`
      }
    ];
    const related = renderRelatedCalcs([
      { title: "2026 연말정산 환급금 계산기", desc: "2026년 귀속 카드·연금저축·월세·교육비 예상 환급액 계산", href: "/year-end-tax/" },
      { title: "2026 vs 2025·2027 실수령액 비교", desc: "4대보험 인상으로 월급이 얼마나 줄어드는지 확인", href: compareList.includes(manwon) ? `/salary/compare-${manwon}-manwon/` : "/salary/2026-vs-2025/" },
      { title: "퇴직금 계산기", desc: `월급 약 ${Math.round(manwon / 12)}만 원 기준 근속연수별 퇴직금`, href: "/severance/" },
      { title: "프리랜서 3.3% 비교", desc: "같은 금액을 사업소득 3.3%로 받을 때 실수령액", href: "/freelancer/" }
    ]);

    const salarySeoMap = {
      4000: {
        title: `연봉 4000 실수령액 ${DATA.year}년 월 ${Calc.formatWon(res.monthlyNet)} · 4대보험 계산`,
        description: `${DATA.year}년 연봉 4,000만 원 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다(비과세 식대 20만·본인 1명). 4대보험 공제 합계와 부양가족별 월급을 바로 계산하세요.`,
        appendSiteName: false
      },
      4200: {
        title: `연봉 4200 실수령액 ${DATA.year}년 월 ${Calc.formatWon(res.monthlyNet)} · 세후 월급 계산`,
        description: `${DATA.year}년 연봉 4,200만 원 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다(비과세 식대 20만·본인 1명). 국민연금·건강보험·근로소득세 공제 내역을 바로 계산하세요.`,
        appendSiteName: false
      },
      5000: {
        title: `연봉 5000 실수령액 ${DATA.year}년 월 ${Calc.formatWon(res.monthlyNet)} · 4대보험 계산`,
        description: `${DATA.year}년 연봉 5,000만 원 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다(비과세 식대 20만·본인 1명). 국민연금·건강보험·소득세 내역과 부양가족별 차이를 계산합니다.`,
        appendSiteName: false
      },
      9000: {
        title: `연봉 9000(9천) 실수령액 ${DATA.year}년 월 ${Calc.formatWon(res.monthlyNet)} · 4대보험 계산`,
        description: `${DATA.year}년 연봉 9,000만 원(9천만 원) 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다(비과세 식대 20만·본인 1명). 4대보험과 근로소득세, 부양가족별 실수령액을 바로 계산하세요.`,
        appendSiteName: false
      },
      10000: {
        title: `연봉 1억 실수령액 ${DATA.year}년 월 ${Calc.formatWon(res.monthlyNet)} · 세후 월급 계산`,
        description: `${DATA.year}년 연봉 1억 원 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다(비과세 식대 20만·본인 1명). 국민연금 상한과 근로소득세, 부양가족별 실수령액을 바로 계산하세요.`,
        appendSiteName: false
      }
    };
    const seoOver = salarySeoMap[manwon];

    writePage(
      `/salary/${manwon}-manwon/`,
      renderLayout({
        routePath: `/salary/${manwon}-manwon/`,
        title: seoOver ? seoOver.title : `연봉 ${label} 실수령액 (${Calc.formatWon(res.monthlyNet)})`,
        description: seoOver
          ? seoOver.description
          : `${DATA.year}년 연봉 ${label}의 월 실수령액은 ${Calc.formatWon(res.monthlyNet)}입니다. 4대보험과 근로소득세 상세 내역 및 부양가족별 비교표를 확인하세요.`,
        appendSiteName: seoOver ? seoOver.appendSiteName : true,
        activeNav: "salary",
        priority: "0.8",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "연봉 실수령액", href: "/salary/" },
          { label: `연봉 ${label}`, href: `/salary/${manwon}-manwon/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>연봉 ${label} 실수령액</h1>
              <span class="meta-tag">${DATA.year}년 기준</span>
            </div>
            <p class="subtitle">공제대상가족 1명·비과세 20만 원 기준 예상 월 실수령액은 <strong>${Calc.formatWon(res.monthlyNet)}</strong>입니다.</p>
          </header>
          ${renderSalaryWidget(manwon)}
          ${renderAdSlot("pseoMid")}
          ${salaryCompare}
          ${renderSalaryBandNote(manwon, res)}
          ${renderTaxTipsSection("salary")}
          ${renderAffiliateCard("salary")}
          ${renderOfficialLinks("salary")}
          ${related}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(manwon)}
        `
      })
    );
  });
}

/* 2. FREELANCER 3.3% */
function renderFreelancerWidget(defaultManwon) {
  const res = Calc.calcFreelancer(defaultManwon * 10000, "grossToNet", DATA);
  return `
    <section class="calc-grid" aria-label="프리랜서 3.3% 계산기">
      <div class="sheet">
        <h2 class="sheet-title">계약 조건</h2>
        <div class="field">
          <label>계산 방식</label>
          <div class="toggle-group">
            <button type="button" class="toggle-btn active" data-free-mode="grossToNet">세전 → 실수령</button>
            <button type="button" class="toggle-btn" data-free-mode="netToGross">실수령 → 세전 역산</button>
          </div>
        </div>
        <div class="field">
          <label for="free-amount">금액</label>
          <div class="input-wrap">
            <input id="free-amount" type="number" min="0" step="10" value="${defaultManwon}" />
            <span class="input-unit">만 원</span>
          </div>
          <div class="preset-row" id="free-presets">
            <button type="button" class="chip-btn" data-preset="100">100만</button>
            <button type="button" class="chip-btn" data-preset="200">200만</button>
            <button type="button" class="chip-btn" data-preset="300">300만</button>
            <button type="button" class="chip-btn" data-preset="500">500만</button>
            <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
          </div>
        </div>
      </div>

      <div class="sheet receipt">
        <h2 class="sheet-title">원천징수 명세</h2>
        <div class="result-summary">
          <div class="result-label" id="res-free-label">예상 실수령액 (3.3% 공제 후)</div>
          <div class="result-main num" id="res-free-main">${Calc.formatWon(res.net)}</div>
          <div class="result-sub num" id="res-free-sub">계약 금액 ${Calc.formatWon(res.gross)} 기준</div>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>계약 금액 (세전)</th><td id="res-free-gross">${Calc.formatWon(res.gross)}</td></tr>
            <tr><th>사업소득세 (3.0%)</th><td id="res-free-income">${Calc.formatWon(res.incomeTax)}</td></tr>
            <tr><th>지방소득세 (소득세의 10%)</th><td id="res-free-local">${Calc.formatWon(res.localTax)}</td></tr>
            <tr class="total-row"><th>원천징수 세액 합계</th><td id="res-free-total-tax">${negWon(res.totalTax)}</td></tr>
            <tr><th>최종 실수령액</th><td id="res-free-net">${Calc.formatWon(res.net)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("free")}
      </div>
    </section>
  `;
}

function buildFreelancerPages() {
  const list = DATA.pseo.freelancerManwon;
  const matrixLinks = (current) => `
    <section class="section-block">
      <h2>금액별 3.3% 실수령액</h2>
      <div class="link-matrix">
        ${list.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/freelancer/${m}-manwon/">${formatKoreanManwonLabel(m)}</a>`).join("")}
      </div>
    </section>
  `;

  const mainFaqs = [
    {
      q: "프리랜서 3.3%는 어떻게 구성되나요?",
      a: "사업소득세 3.0%와 지방소득세(소득세의 10%, 0.3%)를 합산한 3.3%를 지급처가 원천징수하고 나머지 96.7%를 지급합니다. 각 세액의 10원 미만은 절사합니다."
    },
    {
      q: "3.3% 떼면 세금이 끝나나요? 5월에 환급받나요?",
      a: "3.3%는 미리 낸 세금(기납부세액)일 뿐이고, 다음 해 5월 종합소득세 확정신고에서 총수입금액·필요경비·공제를 반영해 최종 세액을 확정합니다. 결정세액이 기납부세액보다 적으면 환급, 많으면 추가 납부입니다. 수입이 크거나 다른 소득이 있으면 추가 납부가 나올 수 있습니다."
    },
    {
      q: "강연료·원고료도 3.3%인가요?",
      a: "계속·반복적인 인적용역은 사업소득 3.3%이지만, 일시적인 강연료·심사료 등은 기타소득으로 분류돼 필요경비 60% 공제 후 22%(지급액의 8.8%)를 원천징수합니다. 근로자처럼 지휘·감독을 받으며 일한다면 실질적으로 근로소득(4대보험·퇴직금 대상)일 수 있습니다."
    }
  ];

  writePage(
    "/freelancer/",
    renderLayout({
      routePath: "/freelancer/",
      title: `${DATA.year} 프리랜서 3.3% 계산기`,
      description: "프리랜서 3.3% 원천징수 실수령액 및 세전 금액 역산 계산기.",
      activeNav: "freelancer",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "프리랜서 3.3%", href: "/freelancer/" }],
      faqs: mainFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>프리랜서 3.3% 원천징수 계산기</h1>
          <p class="subtitle">3.3%를 떼고 받는 금액과, 원하는 실수령액에 맞는 세전 금액을 계산합니다.</p>
        </header>
        ${renderFreelancerWidget(300)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("freelancer")}
        ${renderAffiliateCard("freelancer")}
          ${renderPartnerCard("freelancer")}
          ${renderOfficialLinks("freelancer")}
        ${matrixLinks(null)}
        ${renderFaqSection(mainFaqs)}
      `
    })
  );

  list.forEach((manwon, idx) => {
    const label = formatKoreanManwonLabel(manwon);
    const res = Calc.calcFreelancer(manwon * 10000, "grossToNet", DATA);
    const prev = idx > 0 ? { href: `/freelancer/${list[idx - 1]}-manwon/`, label: `${formatKoreanManwonLabel(list[idx - 1])} 3.3%` } : null;
    const next = idx < list.length - 1 ? { href: `/freelancer/${list[idx + 1]}-manwon/`, label: `${formatKoreanManwonLabel(list[idx + 1])} 3.3%` } : null;
    const faqs = [
      {
        q: `${label}에서 3.3% 공제 후 실수령액은 얼마인가요?`,
        a: `원천징수 세액 ${Calc.formatWon(res.totalTax)}을 제외하고 ${Calc.formatWon(res.net)}을 수령합니다.`
      }
    ];

    writePage(
      `/freelancer/${manwon}-manwon/`,
      renderLayout({
        routePath: `/freelancer/${manwon}-manwon/`,
        title: `${label} 3.3% 실수령액 (${Calc.formatWon(res.net)})`,
        description: `프리랜서 ${label} 계약 시 3.3% 세금은 ${Calc.formatWon(res.totalTax)}, 실수령액은 ${Calc.formatWon(res.net)}입니다.`,
        activeNav: "freelancer",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "프리랜서 3.3%", href: "/freelancer/" },
          { label: label, href: `/freelancer/${manwon}-manwon/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${label} 3.3% 원천징수 실수령액</h1>
            <p class="subtitle">세전 ${label} 기준 원천징수 세액은 <strong>${Calc.formatWon(res.totalTax)}</strong>, 실수령액은 <strong>${Calc.formatWon(res.net)}</strong>입니다.</p>
          </header>
          ${renderFreelancerWidget(manwon)}
          ${renderAdSlot("pseoMid")}
          ${renderTaxTipsSection("freelancer")}
        ${renderAffiliateCard("freelancer")}
          ${renderPartnerCard("freelancer")}
          ${renderOfficialLinks("freelancer")}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(manwon)}
        `
      })
    );
  });
}

/* 3. OVERSEAS STOCK TAX */
function renderStockTaxWidget(defaultProfitManwon, showYearEndJump = false) {
  const res = Calc.calcOverseasStockTax(defaultProfitManwon * 10000, 0, DATA);
  return `
    <section class="calc-grid" aria-label="해외주식 양도소득세 계산기">
      <div class="sheet">
        <h2 class="sheet-title">연간 매매 손익</h2>
        <div class="field">
          <label for="stock-profit">연간 실현 수익 <span class="field-hint">제비용 차감 후</span></label>
          <div class="input-wrap">
            <input id="stock-profit" type="number" min="0" step="50" value="${defaultProfitManwon}" />
            <span class="input-unit">만 원</span>
          </div>
          <div class="preset-row" id="stock-presets">
            <button type="button" class="chip-btn" data-preset="500">500만</button>
            <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
            <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
            <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
          </div>
        </div>
        <div class="field">
          <label for="stock-loss">연간 실현 손실 <span class="field-hint">손익통산</span></label>
          <div class="input-wrap">
            <input id="stock-loss" type="number" min="0" step="50" value="0" />
            <span class="input-unit">만 원</span>
          </div>
        </div>
        <details class="calc-details">
          <summary>2026 국내시장복귀계좌(RIA) 감면 적용</summary>
          <div class="field">
            <label for="stock-ria-gain">RIA로 매도한 양도차익 <span class="field-hint">2025.12.23 이전 보유분</span></label>
            <div class="input-wrap"><input id="stock-ria-gain" type="number" min="0" step="50" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="stock-ria-period">매도 결제 완료일 <span class="field-hint">주문일 아님</span></label>
            <select id="stock-ria-period">
              <option value="" selected>RIA 미적용</option>
              <option value="may">2026.5.31까지 (100% 공제)</option>
              <option value="jul">2026.6.1~7.31 (80% 공제)</option>
              <option value="dec">2026.8.1~12.31 (50% 공제)</option>
            </select>
          </div>
          <div class="field">
            <label for="stock-ria-proceeds">RIA 납입액(매도대금) <span class="field-hint">한도 5,000만 원</span></label>
            <div class="input-wrap"><input id="stock-ria-proceeds" type="number" min="0" max="5000" step="100" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="stock-ria-netbuy">RIA 외 계좌 해외주식 등 순매수액 <span class="field-hint">공제율 비례 축소</span></label>
            <div class="input-wrap"><input id="stock-ria-netbuy" type="number" min="0" step="100" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <p class="calc-note">조세특례제한법 제91조의26: RIA로 판 매도대금을 1년간 국내 주식·주식형 펀드 등에 유지해야 합니다. 순매수 축소는 시점별 가중치를 동일하게 본 간이 계산입니다.</p>
        </details>
      </div>

      <div class="sheet receipt">
        <h2 class="sheet-title">양도소득세 산출 (22%)</h2>
        <div class="result-summary">
          <div class="result-label">5월 납부 예상 세액</div>
          <div class="result-main num" id="res-stock-tax">${Calc.formatWon(res.totalTax)}</div>
          <div class="result-sub num" id="res-stock-sub">세후 순수익 ${Calc.formatWon(res.afterTaxProfit)} · 실효세율 ${Calc.formatPercent(res.effectiveRate, 1)}</div>${showYearEndJump ? `
          <div class="lh-jump-row"><a class="lh-jump-link" href="#year-end-loss-harvesting">연말 손실 매도로 세금 줄이기 계산 ↓</a></div>` : ""}
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>손익통산 후 순수익</th><td id="res-stock-net-profit">${Calc.formatWon(res.netProfit)}</td></tr>
            <tr><th>RIA 소득공제</th><td id="res-stock-ria">${negWon(res.riaDeduction)}</td></tr>
            <tr><th>연간 기본공제</th><td id="res-stock-deduction">${negWon(res.deductionApplied)}</td></tr>
            <tr><th>과세표준</th><td id="res-stock-base">${Calc.formatWon(res.taxableBase)}</td></tr>
            <tr><th>양도소득세 (20%)</th><td id="res-stock-cap-tax">${Calc.formatWon(res.capitalGainsTax)}</td></tr>
            <tr><th>지방소득세 (양도세의 10%)</th><td id="res-stock-local-tax">${Calc.formatWon(res.localTax)}</td></tr>
            <tr class="total-row"><th>세후 최종 순수익</th><td id="res-stock-after">${Calc.formatWon(res.afterTaxProfit)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("stock")}
      </div>
    </section>
  `;
}

function renderStockLossHarvestingSection(defaultProfitManwon, defaultLossManwon) {
  const res = Calc.calcOverseasStockLossHarvesting(defaultProfitManwon * 10000, defaultLossManwon * 10000, DATA);
  const basicMan = Math.round(res.basicDeduction / 10000);
  const totalRatePct = Math.round(res.totalTaxRate * 100);
  const mainLabel =
    res.neededLoss === 0
      ? `기본공제(${basicMan}만 원) 이내 · 추가 절세 불필요`
      : res.isLossShort
        ? "현재 평가손실로 가능한 최대 절세액"
        : `필요 손실 실현 시 줄어드는 세금 (${totalRatePct}%)`;
  const mainSub =
    res.neededLoss === 0
      ? `올해 실현 이익이 기본공제 ${basicMan}만 원 이하로 예상 양도세가 0원입니다.`
      : res.isLossShort
        ? `필요 손실 ${Calc.formatWon(res.neededLoss)} 중 ${Calc.formatWon(res.realizableLoss)} 실현 기준 · 남은 예상 세금 ${Calc.formatWon(res.taxAfter)}`
        : `손실 ${Calc.formatWon(res.neededLoss)} 실현 시 예상 양도세 0원 (전액 절감)`;
  const statusText =
    res.neededLoss === 0
      ? `올해 실현 이익이 기본공제 ${basicMan}만 원 이하이므로 납부할 양도세가 없어 손실 종목을 추가로 매도할 필요가 없습니다.`
      : res.isLossShort
        ? `보유 평가손실(${Calc.formatWon(res.unrealizedLoss)})이 필요 손실(${Calc.formatWon(res.neededLoss)})보다 ${Calc.formatWon(res.lossShortfall)} 부족합니다. 보유 손실을 모두 실현하면 최대 ${Calc.formatWon(res.actualTaxSaving)}을 줄일 수 있고, 남은 예상 양도세는 ${Calc.formatWon(res.taxAfter)}입니다.`
        : `보유 평가손실(${Calc.formatWon(res.unrealizedLoss)})이 충분합니다. ${Calc.formatWon(res.neededLoss)}만큼만 손실을 실현해도 이익이 ${basicMan}만 원 이하로 내려가 세금 ${Calc.formatWon(res.fullTaxSaving)}을 모두 줄일 수 있습니다.`;

  return `
    <section class="section-block" id="year-end-loss-harvesting" aria-label="연말 손실 종목 손익통산 절세 계산기">
      <h2>연말 손익통산 절세 계산기 · 손실&nbsp;종목 얼마 팔면 세금이 줄어드나</h2>
      <p>올해 이미 확정한 실현 이익이 있을 때, 보유 중인 평가손실 종목을 올해 안에 얼마나 매도하면 양도세(${totalRatePct}%, 지방소득세 포함)가 얼마 줄어드는지 바로 계산합니다.</p>
      <div class="calc-grid lh-calc-grid">
        <div class="sheet">
          <h3 class="sheet-title">확정 이익 · 보유 평가손실 입력</h3>
          <div class="field">
            <label for="stock-lh-profit">올해 실현 이익 <span class="field-hint">이미 확정된 양도차익</span></label>
            <div class="input-wrap">
              <input id="stock-lh-profit" type="number" min="0" step="50" value="${defaultProfitManwon}" />
              <span class="input-unit">만 원</span>
            </div>
            <div class="preset-row" id="stock-lh-profit-presets">
              <button type="button" class="chip-btn" data-preset="500">500만</button>
              <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
              <button type="button" class="chip-btn" data-preset="2000">2,000만</button>
              <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
            </div>
          </div>
          <div class="field">
            <label for="stock-lh-loss">보유 중 평가손실 금액 <span class="field-hint">매도 검토 중인 손실</span></label>
            <div class="input-wrap">
              <input id="stock-lh-loss" type="number" min="0" step="50" value="${defaultLossManwon}" />
              <span class="input-unit">만 원</span>
            </div>
            <div class="preset-row" id="stock-lh-loss-presets">
              <button type="button" class="chip-btn" data-preset="200">200만</button>
              <button type="button" class="chip-btn" data-preset="500">500만</button>
              <button type="button" class="chip-btn" data-preset="750">750만</button>
              <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
            </div>
          </div>
          <p class="calc-note">기본공제 ${basicMan}만 원과 세율 ${totalRatePct}%(양도세 20% + 지방소득세 2%) 기준의 단순 산술 계산입니다.</p>
        </div>

        <div class="sheet receipt">
          <h3 class="sheet-title">연말 손익통산 절세 결과</h3>
          <div class="result-summary">
            <div class="result-label" id="res-stock-lh-label">${mainLabel}</div>
            <div class="result-main num is-saving" id="res-stock-lh-saving">${Calc.formatWon(res.actualTaxSaving)}</div>
            <div class="result-sub num" id="res-stock-lh-sub">${mainSub}</div>
          </div>
          <table class="breakdown-table">
            <tbody>
              <tr><th>① ${basicMan}만 원 기본공제 넘는 이익</th><td id="res-stock-lh-excess">${Calc.formatWon(res.excessProfit)}</td></tr>
              <tr><th>② 이익을 ${basicMan}만 원까지 낮추려면 실현할 손실</th><td id="res-stock-lh-needed">${Calc.formatWon(res.neededLoss)}</td></tr>
              <tr><th>③ 필요 손실 실현 시 줄어드는 세금 (${totalRatePct}%, 지방세 포함)</th><td id="res-stock-lh-full-saving">${Calc.formatWon(res.fullTaxSaving)}</td></tr>
              <tr class="total-row saving-row"><th>④ 평가손실 기준 가능한 최대 절세액</th><td id="res-stock-lh-max-saving">${Calc.formatWon(res.actualTaxSaving)}</td></tr>
              <tr><th>손익통산 후 남은 예상 양도세</th><td id="res-stock-lh-remaining-tax">${Calc.formatWon(res.taxAfter)}</td></tr>
            </tbody>
          </table>
          <div class="result-note" id="res-stock-lh-status">${statusText}</div>
        </div>
      </div>
      <div class="lh-notice-box" role="note" aria-label="결제일 및 세무 판단 안내">
        <ul class="lh-notice-list">
          <li><strong>결제일 기준 확인:</strong> 올해 손익에 들어가려면 매도 주문일이 아니라 <strong>결제일이 올해</strong>여야 합니다. 해외주식은 결제까지 영업일 며칠이 걸려 연말 마지막 매도일은 증권사 공지를 확인하세요.<span class="lh-deadline-line"><strong>2026년 몫이 되는 미국 주식 마지막 매매:</strong> 현지 12월 29일(화)장, 한국 시간 12월 30일(수) 아침까지 체결분 → 국내 결제일 12월 31일(목). 마감 시각은 증권사마다 다름(예: 토스증권 12/30 오전 9시 50분). <a href="https://corp.tossinvest.com/ko/post?category=52&amp;id=26914&amp;type=notice" target="_blank" rel="noopener noreferrer">출처: 토스증권 공지 <span aria-hidden="true">↗</span></a></span></li>
          <li><strong>세무 판단 아님:</strong> 이 계산 결과는 단순 참고용 추정치이며 세무 판단이나 투자 조언이 아닙니다. 매도 후 재매수 여부나 개별 세무 적용은 국세청·세무 전문가 또는 이용 중인 증권사 안내를 확인하세요.</li>
        </ul>
      </div>
    </section>
  `;
}

function buildStockTaxPages() {
  const list = DATA.pseo.stockTaxManwon;
  const matrixLinks = (current) => `
    <section class="section-block">
      <h2>수익 구간별 양도소득세</h2>
      <div class="link-matrix">
        ${list.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/stock-tax/${m}-manwon/">수익 ${formatKoreanManwonLabel(m)}</a>`).join("")}
      </div>
    </section>
  `;

  const stockFaqs = [
    {
      q: "해외주식 양도세는 어떻게 계산하나요?",
      a: "1년간(1.1~12.31, 결제일 기준) 실현한 양도차익에서 손실을 통산하고 기본공제 250만 원을 빼 양도소득세 20%와 지방소득세(양도세의 10%)를 냅니다. 취득가액과 양도가액은 각각 취득일·양도일의 기준환율로 원화 환산하므로 환차익도 과세되고, 증권거래 수수료 등은 필요경비로 빠집니다."
    },
    {
      q: "국내주식 손실과도 통산되나요?",
      a: "양도소득세 과세대상인 국내주식(대주주 주식·비상장주식 등)은 해외주식과 같은 그룹으로 손익이 통산되고, 기본공제 250만 원도 그룹 전체에서 한 번만 적용됩니다. 소액주주의 비과세 상장주식 손익은 통산 대상이 아닙니다."
    },
    {
      q: "2026년 RIA(국내시장복귀계좌) 감면은 무엇인가요?",
      a: "2025년 12월 23일 이전부터 보유한 해외주식을 RIA 계좌에서 팔고 매도대금을 1년간 국내 주식 등에 투자하면, 매도 결제일에 따라 양도소득의 100%(5월 말까지), 80%(6~7월), 50%(8~12월)를 공제합니다(조세특례제한법 제91조의26, 납입한도 1인 5,000만 원). RIA 외 계좌에서 해외주식을 순매수하면 공제율이 줄어듭니다."
    },
    {
      q: "수익이 250만 원 이하이면 신고하지 않아도 되나요?",
      a: "양도소득 확정신고는 과세표준이 없거나 결손이 있어도 적용되는 것이 원칙(소득세법 제110조)이지만, 납부할 세액이 없으면 무신고 가산세는 사실상 발생하지 않습니다. 다음 해 5월 1~31일에 홈택스에서 신고합니다."
    },
    {
      q: "연말에 손실 종목을 얼마나 팔아야 해외주식 양도세가 줄어드나요?",
      a: "올해 확정된 실현 이익에서 기본공제 250만 원을 뺀 금액만큼 손실을 같은 해에 실현하면 과세표준이 0원이 되어 양도세(22%, 지방소득세 포함)가 발생하지 않습니다. 보유 중인 평가손실이 필요 손실보다 적다면 가능한 손실만큼만 실현해 손실 금액의 22%만큼 세금을 줄일 수 있습니다. 올해 손익에 들어가려면 결제일이 올해여야 하며, 해외주식은 결제까지 영업일 며칠이 걸려 연말 마지막 매도일은 증권사 공지를 확인해야 합니다. 이 내용은 단순 계산 참고용이며 세무 판단이 아닙니다."
    },
    {
      q: "가족에게 주식을 증여한 뒤 팔면 양도세가 줄어드나요?",
      a: "2025년부터 배우자·직계존비속에게 증여받은 주식을 1년 이내에 양도하면 증여자의 취득가액으로 양도차익을 계산(이월과세)하므로 절세 효과가 없습니다."
    }
  ];

  writePage(
    "/stock-tax/",
    renderLayout({
      routePath: "/stock-tax/",
      title: `해외주식 양도소득세 계산기 ${DATA.year} · 250만 공제·연말 손익통산 절세`,
      description: `해외주식 실현 이익과 손실로 연 250만 원 기본공제 후 22% 양도세와 연말 손익통산(손실 종목 매도) 시 줄어드는 세금, ${DATA.year}년 RIA 감면까지 바로 계산합니다.`,
      appendSiteName: false,
      activeNav: "stock-tax",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "해외주식 양도세", href: "/stock-tax/" }],
      faqs: stockFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>해외주식 양도소득세 계산기</h1>
          <p class="subtitle">1년 동안의 해외주식 매매 손익 양도세와 연말 손실 종목 매도(손익통산) 시 절세액을 계산합니다.</p>
        </header>
        ${renderStockTaxWidget(1000, true)}
        ${renderStockLossHarvestingSection(1000, 500)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("stockTax")}
        ${renderAffiliateCard("stockTax")}
          ${renderPartnerCard("stockTax")}
          ${renderOfficialLinks("stockTax")}
        ${matrixLinks(null)}
        ${renderFaqSection(stockFaqs)}
      `
    })
  );

  list.forEach((manwon, idx) => {
    const label = formatKoreanManwonLabel(manwon);
    const res = Calc.calcOverseasStockTax(manwon * 10000, 0, DATA);
    const prev = idx > 0 ? { href: `/stock-tax/${list[idx - 1]}-manwon/`, label: `수익 ${formatKoreanManwonLabel(list[idx - 1])}` } : null;
    const next = idx < list.length - 1 ? { href: `/stock-tax/${list[idx + 1]}-manwon/`, label: `수익 ${formatKoreanManwonLabel(list[idx + 1])}` } : null;
    const lossSteps = [0, 200, 500, 1000].filter((l) => l === 0 || l < manwon);
    const stockCompare = renderCompareTable({
      title: `해외주식 수익 ${label} 손익통산 시 세금 비교`,
      subtitle: "같은 해 실현한 해외주식 손실이 있다면 순수익에서 먼저 빼고 250만 원 기본공제를 적용합니다.",
      headers: [
        { label: "연간 실현 손실" },
        { label: "손익통산 순수익", num: true },
        { label: "과세표준", num: true },
        { label: "예상 양도세(22%)", num: true },
        { label: "세후 순수익", num: true }
      ],
      rows: lossSteps.map((lossM) => {
        const c = Calc.calcOverseasStockTax(manwon * 10000, lossM * 10000, DATA);
        return {
          current: lossM === 0,
          cells: [
            lossM === 0 ? "손실 없음 (0원)" : `${formatKoreanManwonLabel(lossM)} 손실`,
            Calc.formatWon(c.netProfit),
            Calc.formatWon(c.taxableBase),
            Calc.formatWon(c.totalTax),
            Calc.formatWon(c.afterTaxProfit)
          ]
        };
      })
    });
    const faqs = [
      {
        q: `해외주식 수익이 ${label}이면 양도소득세를 얼마나 내나요?`,
        a: `다른 해외주식 손실이 없다면 기본공제 250만 원을 뺀 과세표준 ${Calc.formatWon(res.taxableBase)}에 22%(양도세 20% + 지방소득세 2%)를 곱해 총 ${Calc.formatWon(res.totalTax)}을 다음 해 5월에 신고·납부합니다.`
      },
      {
        q: `해외주식 ${label} 양도세를 합법적으로 줄이는 방법이 있나요?`,
        a: "같은 해 12월 말 결제일 전까지 평가손실 종목을 매도해 손익통산하거나, 배우자(10년 6억 원 공제) 증여 후 이월과세 기간(1년) 경과 매도, 2026년 국내시장복귀계좌(RIA) 공제를 검토할 수 있습니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "증여세 계산기", desc: "배우자 6억 원 공제 등 증여 절세 시뮬레이션", href: "/gift-tax/" },
      { title: "연봉 실수령액", desc: "근로소득 4대보험과 월 실수령액 확인", href: "/salary/" },
      { title: "프리랜서 3.3%", desc: "5월 종합소득세 신고 대상 사업소득 정산", href: "/freelancer/" }
    ]);
    writePage(
      `/stock-tax/${manwon}-manwon/`,
      renderLayout({
        routePath: `/stock-tax/${manwon}-manwon/`,
        title: `해외주식 수익 ${label} 양도소득세 (${Calc.formatWon(res.totalTax)})`,
        description: `해외주식 실현 수익 ${label} 기준 예상 양도소득세는 ${Calc.formatWon(res.totalTax)}입니다. 손익통산 절세 비교표와 신고 기준을 확인하세요.`,
        activeNav: "stock-tax",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "해외주식 양도세", href: "/stock-tax/" },
          { label: `수익 ${label}`, href: `/stock-tax/${manwon}-manwon/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>해외주식 수익 ${label} 양도소득세</h1>
            <p class="subtitle">기본공제 250만 원 적용 시 납부 예상 세액은 <strong>${Calc.formatWon(res.totalTax)}</strong>입니다. (RIA 감면 미적용 기준)</p>
          </header>
          ${renderStockTaxWidget(manwon)}
          ${renderAdSlot("pseoMid")}
          ${stockCompare}
          ${renderTaxTipsSection("stockTax")}
        ${renderAffiliateCard("stockTax")}
          ${renderPartnerCard("stockTax")}
          ${renderOfficialLinks("stockTax")}
          ${related}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(manwon)}
        `
      })
    );
  });
}

/* 4. REAL ESTATE */
function renderRealEstateWidget(defaultEok) {
  const res = Calc.calcAcquisitionTax(defaultEok * 100000000, 1, false, DATA);
  return `
    <section class="calc-grid" aria-label="주택 취등록세 계산기">
      <div class="sheet">
        <h2 class="sheet-title">주택 매수 조건</h2>
        <div class="field">
          <label for="re-price">매매가</label>
          <div class="input-wrap">
            <input id="re-price" type="number" min="0" step="0.5" value="${defaultEok}" />
            <span class="input-unit">억 원</span>
          </div>
          <div class="preset-row" id="re-presets">
            <button type="button" class="chip-btn" data-preset="3">3억</button>
            <button type="button" class="chip-btn" data-preset="6">6억</button>
            <button type="button" class="chip-btn" data-preset="9">9억</button>
            <button type="button" class="chip-btn" data-preset="12">12억</button>
          </div>
        </div>
        <div class="field">
          <label for="re-houses">취득 후 1세대 주택 수 <span class="field-hint">입주권·분양권·주거용 오피스텔 포함</span></label>
          <select id="re-houses">
            <option value="1" selected>1주택</option>
            <option value="2">2주택</option>
            <option value="3">3주택</option>
            <option value="4">4주택 이상</option>
          </select>
        </div>
        <div class="field">
          <label class="checkbox-row">
            <input id="re-adjusted" type="checkbox" />
            <span>취득 주택이 조정대상지역<small class="checkbox-hint">서울 전역과 경기 과천, 광명, 하남, 의왕, 구리, 성남(분당, 수정, 중원), 수원(영통, 장안, 팔달), 안양 동안, 용인(수지, 기흥), 화성 동탄</small></span>
          </label>
          <label class="checkbox-row">
            <input id="re-temp2" type="checkbox" />
            <span>일시적 2주택<small class="checkbox-hint">종전 주택을 기한 안에 처분할 예정</small></span>
          </label>
          <label class="checkbox-row">
            <input id="re-over85" type="checkbox" />
            <span>전용면적 85㎡ 초과<small class="checkbox-hint">농어촌특별세 부과</small></span>
          </label>
        </div>
        <div class="field">
          <label for="re-relief">취득세 감면 <span class="field-hint">12억 원 이하·1주택</span></label>
          <select id="re-relief">
            <option value="none" selected>해당 없음</option>
            <option value="first">생애최초 주택 구입 (최대 200만 원)</option>
            <option value="firstSmall">생애최초 · 소형주택/인구감소지역 (최대 300만 원)</option>
            <option value="birth">출산·양육 주택 (최대 500만 원)</option>
          </select>
        </div>
        <p class="calc-note">중과세율은 조정대상지역 2주택 8%, 3주택 이상 12%이고, 그 외 지역은 3주택 8%, 4주택 이상 12%입니다. 조정대상지역은 2026년 7월 1일 기준이며 바뀔 수 있으니 계약 전에 국토교통부 고시를 확인하세요. 공시가격 1억 원 이하 주택 등은 중과하지 않습니다.</p>
      </div>

      <div class="sheet receipt">
        <h2 class="sheet-title">취등록세 산출</h2>
        <div class="result-summary">
          <div class="result-label">총 납부 세액</div>
          <div class="result-main num" id="res-re-total">${Calc.formatWon(res.totalTax)}</div>
          <div class="result-sub num" id="res-re-sub">표준세율 · 총 실효세율 ${Calc.formatPercent(res.totalRate, 2)} (취득세율 ${Calc.formatPercent(res.acquisitionRate, 2)})</div>
          <p class="result-note" id="res-re-note" hidden></p>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>주택 매매가</th><td id="res-re-price">${Calc.formatWon(res.price)}</td></tr>
            <tr><th>취득세 (감면 전)</th><td id="res-re-acq-before">${Calc.formatWon(res.acquisitionTaxBeforeRelief)}</td></tr>
            <tr><th>취득세 감면</th><td id="res-re-relief">${negWon(res.reliefAmount)}</td></tr>
            <tr><th>납부 취득세</th><td id="res-re-acq">${Calc.formatWon(res.acquisitionTax)}</td></tr>
            <tr><th>지방교육세</th><td id="res-re-edu">${Calc.formatWon(res.localEducationTax)}</td></tr>
            <tr><th>농어촌특별세</th><td id="res-re-rural">${Calc.formatWon(res.ruralSpecialTax)}</td></tr>
            <tr class="total-row"><th>총 납부세액 합계</th><td id="res-re-sum">${Calc.formatWon(res.totalTax)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("re")}
      </div>
    </section>
  `;
}

function buildRealEstatePages() {
  const list = DATA.pseo.realEstateEok;
  const realEstateFaqs = [
    {
      q: "주택 취득세율은 어떻게 정해지나요?",
      a: "유상 매매 표준세율은 취득가액 6억 원 이하 1%, 9억 원 초과 3%이고, 그 사이는 (취득가액 × 2/3억 원 − 3) × 1/100 산식(소수점 넷째자리)입니다. 지방교육세는 취득세율의 10%, 전용 85㎡ 초과 주택은 농어촌특별세 0.2%가 추가됩니다."
    },
    {
      q: "2주택이면 무조건 8%인가요?",
      a: "아닙니다. 조정대상지역의 주택을 취득해 2주택이 되는 경우(일시적 2주택 제외)만 8%이고, 비조정지역 주택을 취득해 2주택이 되면 1~3% 표준세율입니다. 3주택은 조정 12%·비조정 8%, 4주택 이상은 12%입니다."
    },
    {
      q: "중과세가 되면 지방교육세·농어촌특별세는 얼마인가요?",
      a: "중과 시 지방교육세는 취득가액의 0.4%로 고정되고, 전용 85㎡ 초과 주택의 농어촌특별세는 8% 중과 0.6%, 12% 중과 1.0%입니다."
    },
    {
      q: "생애최초·출산 감면은 얼마인가요?",
      a: "취득가액 12억 원 이하 주택을 2028년 12월 31일까지 살 때, 생애최초는 취득세 최대 200만 원(소형주택·인구감소지역 300만 원), 출산·양육 주택은 최대 500만 원을 감면합니다. 두 감면에 모두 해당하면 감면액이 큰 쪽 하나만 적용되고, 취득일부터 3년 안에 매각·증여·임대하면 추징됩니다."
    }
  ];
  const matrixLinks = (current) => `
    <section class="section-block">
      <h2>매매가별 주택 취등록세</h2>
      <div class="link-matrix">
        ${list.map((eok) => `<a class="matrix-pill ${current === eok ? "current" : ""}" href="/real-estate/${eok}-eok/">매매가 ${eok}억 원</a>`).join("")}
      </div>
    </section>
  `;

  writePage(
    "/real-estate/",
    renderLayout({
      routePath: "/real-estate/",
      title: `아파트 취득세 계산기 ${DATA.year} · 1주택·다주택·생애최초 감면`,
      description: `매매가와 주택 수만 넣으면 ${DATA.year}년 아파트·주택 취득세, 지방교육세, 농어촌특별세와 생애최초(200만)·출산(500만) 감면 후 세액을 바로 계산합니다.`,
      appendSiteName: false,
      activeNav: "real-estate",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "주택 취등록세", href: "/real-estate/" }],
      faqs: realEstateFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>아파트·주택 취등록세 계산기</h1>
          <p class="subtitle">집값과 보유 주택 수로 취득세, 지방교육세, 농어촌특별세를 계산합니다.</p>
        </header>
        ${renderRealEstateWidget(6)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("realEstate")}
        ${renderAffiliateCard("realEstate")}
          ${renderOfficialLinks("realEstate")}
        ${matrixLinks(null)}
        ${renderFaqSection(realEstateFaqs)}
      `
    })
  );

  list.forEach((eok, idx) => {
    const priceWon = eok * 100000000;
    const res = Calc.calcAcquisitionTax(priceWon, 1, false, DATA);
    const prev = idx > 0 ? { href: `/real-estate/${list[idx - 1]}-eok/`, label: `${list[idx - 1]}억 원 취등록세` } : null;
    const next = idx < list.length - 1 ? { href: `/real-estate/${list[idx + 1]}-eok/`, label: `${list[idx + 1]}억 원 취등록세` } : null;
    const scenarios = [
      { label: "1주택 (전용 85㎡ 이하)", opts: [1, false, {}], current: true },
      { label: "1주택 (전용 85㎡ 초과)", opts: [1, true, {}] },
      ...(eok <= 12
        ? [
            { label: "생애최초 감면 (최대 200만 원)", opts: [1, false, { relief: "first" }] },
            { label: "출산·양육 감면 (최대 500만 원)", opts: [1, false, { relief: "birth" }] }
          ]
        : []),
      { label: "2주택 (조정대상지역 8%)", opts: [2, false, { adjusted: true }] },
      { label: "3주택 (조정대상지역 12%)", opts: [3, false, { adjusted: true }] }
    ];
    const reCompare = renderCompareTable({
      title: `매매가 ${eok}억 원 조건별 취등록세 비교`,
      subtitle: "보유 주택 수, 조정대상지역 여부, 전용면적 85㎡ 초과 및 생애최초·출산 감면에 따른 총 납부 세액 비교입니다.",
      headers: [
        { label: "매수 조건" },
        { label: "취득세", num: true },
        { label: "지방교육세", num: true },
        { label: "농어촌특별세", num: true },
        { label: "총 납부세액", num: true }
      ],
      rows: scenarios.map((sc) => {
        const c = Calc.calcAcquisitionTax(priceWon, sc.opts[0], sc.opts[1], DATA, sc.opts[2]);
        return {
          current: Boolean(sc.current),
          cells: [
            sc.label,
            Calc.formatWon(c.acquisitionTax),
            Calc.formatWon(c.localEducationTax),
            Calc.formatWon(c.ruralSpecialTax),
            Calc.formatWon(c.totalTax)
          ]
        };
      })
    });
    const resFirst = eok <= 12 ? Calc.calcAcquisitionTax(priceWon, 1, false, DATA, { relief: "first" }) : null;
    const faqs = [
      {
        q: `${eok}억 원 아파트 1주택 취등록세는 총 얼마인가요?`,
        a: `전용 85㎡ 이하 1주택(감면 미적용) 기준으로 취득세 ${Calc.formatWon(res.acquisitionTax)}(세율 ${Calc.formatPercent(res.acquisitionRate, 2)})과 지방교육세 ${Calc.formatWon(res.localEducationTax)}를 합해 총 ${Calc.formatWon(res.totalTax)}입니다.`
      },
      {
        q: `${eok}억 원 주택 매수 시 생애최초 감면이 되나요?`,
        a: resFirst
          ? `매매가 12억 원 이하 요건에 해당하므로 무주택 세대가 생애최초 주택 구입 시 최대 200만 원을 감면받아 총 세액이 ${Calc.formatWon(resFirst.totalTax)}까지 줄어듭니다.`
          : "생애최초·출산 주택 취득세 감면은 취득가액 12억 원 이하 주택에만 적용되므로 매매가 12억 원을 초과하는 경우 일반 세율이 적용됩니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "전월세 전환율", desc: "전세 보증금을 월세로 바꿀 때 적정 월세 계산", href: "/jeonse/" },
      { title: "증여세 계산기", desc: "가족 간 주택 자금·혼인 공제 증여세 확인", href: "/gift-tax/" },
      { title: "연봉 실수령액", desc: "주담대 상환 여력 확인을 위한 월 실수령액", href: "/salary/" }
    ]);
    const is9Eok = eok === 9;
    writePage(
      `/real-estate/${eok}-eok/`,
      renderLayout({
        routePath: `/real-estate/${eok}-eok/`,
        title: is9Eok
          ? `9억 아파트 취득세 ${DATA.year}년 얼마? 1주택 ${Calc.formatWon(res.totalTax)} 계산`
          : `${eok}억 원 아파트 취등록세 (${Calc.formatWon(res.totalTax)})`,
        description: is9Eok
          ? `${DATA.year}년 9억 원 아파트 1주택(전용 85㎡ 이하) 취득세·지방교육세 합계는 ${Calc.formatWon(res.totalTax)}입니다. 다주택 중과와 생애최초·출산 감면 금액도 바로 계산하세요.`
          : `매매가 ${eok}억 원 1주택(전용 85㎡ 이하, 감면 미적용) 기준 예상 취득세·지방교육세 합계는 ${Calc.formatWon(res.totalTax)}입니다. 다주택·생애최초 감면 비교표를 확인하세요.`,
        appendSiteName: !is9Eok,
        activeNav: "real-estate",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "주택 취등록세", href: "/real-estate/" },
          { label: `${eok}억 원`, href: `/real-estate/${eok}-eok/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>매매가 ${eok}억 원 주택 취등록세</h1>
            <p class="subtitle">1주택(전용 85㎡ 이하, 감면 미적용) 기준 총 납부 세액은 <strong>${Calc.formatWon(res.totalTax)}</strong>입니다. 다주택·감면은 아래 계산기에서 선택하세요.</p>
          </header>
          ${renderRealEstateWidget(eok)}
          ${renderAdSlot("pseoMid")}
          ${reCompare}
          ${renderTaxTipsSection("realEstate")}
        ${renderAffiliateCard("realEstate")}
          ${renderOfficialLinks("realEstate")}
          ${related}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(eok)}
        `
      })
    );
  });
}

/* 5. JEONSE */
function buildJeonsePage() {
  const res = Calc.calcJeonseToWolse(300000000, 100000000, undefined, DATA);
  const cap = res.legalCapRate;
  const jeonseFaqs = [
    {
      q: "전월세 전환율 법정 상한은 얼마인가요?",
      a: `주택임대차보호법 시행령 제9조에 따라 연 10%와 한국은행 기준금리 + 연 2%p 중 낮은 비율입니다. ${DATA.jeonse.baseRateAsOf} 기준금리 ${res.baseRate.toFixed(2)}%를 적용하면 상한은 연 ${cap.toFixed(1)}%입니다.`
    },
    {
      q: "신규 월세 계약에도 상한이 적용되나요?",
      a: "법정 상한은 계약 기간 중이거나 계약을 갱신하면서 보증금의 전부 또는 일부를 월세로 바꾸는 경우에 적용됩니다. 새로운 임차인과 체결하는 신규 계약은 당사자 합의로 정하며, 시장 전환율은 한국부동산원 전월세전환율 통계를 참고하세요."
    },
    {
      q: "월세를 보증금으로 올릴 때도 전월세 전환율이 적용되나요?",
      a: "주택임대차보호법상 전환율 상한은 보증금을 월세로 바꿀 때 임차인을 보호하기 위한 규정입니다. 반대로 월세를 줄이고 보증금을 높일 때는 법정 상한이 강제되지 않으므로, 주변 시세와 대출 금리를 비교해 협의하는 것이 일반적입니다."
    },
    {
      q: "계약 갱신 때 법정 전환율 상한보다 높은 월세를 요구하면 어떻게 되나요?",
      a: "임대차 계약 갱신 시 전환율 상한(기준금리 + 2%p, 연 10% 이하)을 초과해 약정한 부분은 효력이 없습니다. 이미 초과 지급한 월세가 있다면 반환을 청구할 수 있으며, 분쟁 시 주택임대차분쟁조정위원회 상담을 받을 수 있습니다."
    }
  ];
  writePage(
    "/jeonse/",
    renderLayout({
      routePath: "/jeonse/",
      title: `${DATA.year} 전월세 전환율 계산기`,
      description: "전세 보증금을 월세로 전환할 때 적정 월세와 연간 주거비를 계산합니다.",
      activeNav: "jeonse",
      priority: "0.85",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "전월세 전환율", href: "/jeonse/" }],
      faqs: jeonseFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>전월세 전환율 계산기</h1>
          <p class="subtitle">전세를 월세로 바꿀 때의 월세와 법정 상한(${cap.toFixed(1)}%)을 넘는지 확인합니다.</p>
        </header>
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">보증금 및 전환율</h2>
            <div class="field">
              <label for="jw-jeonse">기존 전세 보증금</label>
              <div class="input-wrap"><input id="jw-jeonse" type="number" min="0" step="1000" value="30000" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field">
              <label for="jw-deposit">전환 후 월세 보증금</label>
              <div class="input-wrap"><input id="jw-deposit" type="number" min="0" step="1000" value="10000" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field">
              <label for="jw-rate">적용 전환율</label>
              <div class="input-wrap"><input id="jw-rate" type="number" min="0" max="20" step="0.1" value="${cap}" /><span class="input-unit">%</span></div>
              <div class="preset-row" id="jw-rate-presets">
                <button type="button" class="chip-btn" data-preset="${cap}">법정 상한 ${cap.toFixed(1)}%</button>
                <button type="button" class="chip-btn" data-preset="4.0">4.0%</button>
                <button type="button" class="chip-btn" data-preset="4.5">4.5%</button>
                <button type="button" class="chip-btn" data-preset="6.0">6.0% (신규·시세 참고)</button>
              </div>
            </div>
            <p class="calc-note">법정 상한은 계약 기간 중·갱신 시 전환에만 적용됩니다(주택임대차보호법 제7조의2). 기준금리 ${res.baseRate.toFixed(2)}%(${DATA.jeonse.baseRateAsOf}) 반영.</p>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">전환 월세 산출</h2>
            <div class="result-summary">
              <div class="result-label">예상 월세</div>
              <div class="result-main num" id="res-jw-monthly">${Calc.formatWon(res.monthlyRent)}</div>
              <div class="result-sub num" id="res-jw-sub">연간 월세 합계 ${Calc.formatWon(res.yearlyRent)} · 전환율 ${res.conversionRate.toFixed(1)}%</div>
              <p class="result-note" id="res-jw-note" hidden></p>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>전환 대상 보증금 차액</th><td id="res-jw-diff">${Calc.formatWon(res.diffDeposit)}</td></tr>
                <tr><th>연간 월세 총액</th><td id="res-jw-yearly">${Calc.formatWon(res.yearlyRent)}</td></tr>
                <tr><th>법정 상한 적용 시</th><td id="res-jw-cap">${cap.toFixed(1)}% → 월 ${Calc.formatWon(res.capMonthlyRent)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("jw")}
          </div>
        </section>
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("jeonse")}
        ${renderAffiliateCard("jeonse")}
        ${renderOfficialLinks("jeonse")}
        ${renderRelatedCalcs([
          { title: "2026 월세 세액공제 계산기", desc: "총급여 8,000만 이하 연 1,000만 원 한도·주말부부 각자 공제 환급액", href: "/year-end-tax/monthly-rent/" },
          { title: "2026 연말정산 환급금 계산기", desc: "월세·카드·연금저축 통합 예상 환급액 자동 계산", href: "/year-end-tax/" }
        ])}
        ${renderFaqSection(jeonseFaqs)}
      `
    })
  );
}

/* 6. SEVERANCE (퇴직금) */
function renderSeveranceWidget(defaultMonthlyManwon, defaultYears) {
  const res = Calc.calcSeverance(defaultMonthlyManwon * 10000, defaultYears);
  return `
    <section class="calc-grid" aria-label="퇴직금 계산기">
      <div class="sheet">
        <h2 class="sheet-title">근무 조건</h2>
        <div class="field">
          <label for="sev-monthly">퇴직 전 3개월 평균 월급 (세전)</label>
          <div class="input-wrap"><input id="sev-monthly" type="number" min="0" step="10" value="${defaultMonthlyManwon}" /><span class="input-unit">만 원</span></div>
          <div class="preset-row" id="sev-presets">
            <button type="button" class="chip-btn" data-preset="250">250만</button>
            <button type="button" class="chip-btn" data-preset="300">300만</button>
            <button type="button" class="chip-btn" data-preset="400">400만</button>
            <button type="button" class="chip-btn" data-preset="500">500만</button>
          </div>
        </div>
        <div class="field">
          <label for="sev-years">재직기간 <span class="field-hint">1년 이상 지급</span></label>
          <div class="input-wrap"><input id="sev-years" type="number" min="0" step="0.5" value="${defaultYears}" /><span class="input-unit">년</span></div>
        </div>
        <details class="calc-details">
          <summary>상여금·연차수당·3개월 일수·IRP 예외</summary>
          <div class="field">
            <label for="sev-bonus">직전 1년간 상여금 총액 <span class="field-hint">3/12 평균임금 산입</span></label>
            <div class="input-wrap"><input id="sev-bonus" type="number" min="0" step="10" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="sev-leave">직전 1년간 연차수당 <span class="field-hint">3/12 산입</span></label>
            <div class="input-wrap"><input id="sev-leave" type="number" min="0" step="10" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="sev-days">퇴직 전 3개월 총일수</label>
            <select id="sev-days">
              <option value="89">89일 (2월 포함)</option>
              <option value="90">90일</option>
              <option value="91" selected>91일</option>
              <option value="92">92일 (31일 달 2개)</option>
            </select>
          </div>
          <label class="checkbox-row">
            <input id="sev-irp-exempt" type="checkbox" />
            <span>IRP 이전 예외에 해당<small class="checkbox-hint">55세 이후 퇴직, 퇴직급여 300만 원 이하, 사망, 외국인 출국 등</small></span>
          </label>
        </details>
        <p class="calc-note">법정 퇴직금 = 1일 평균임금 × 30일 × 재직일수/365. 퇴직금은 원칙적으로 근로자 명의 IRP로 세전 전액 이전되며(근로자퇴직급여 보장법 제9조②, 300만 원 이하 등 예외), 퇴직소득세는 인출할 때까지 이연됩니다.</p>
      </div>
      <div class="sheet receipt">
        <h2 class="sheet-title">퇴직금 추정</h2>
        <div class="result-summary">
          <div class="result-label" id="res-sev-label">${res.irpRequired ? "IRP 입금액 (세전 전액, 퇴직소득세 과세이연)" : "예상 퇴직금 실수령액 (일시금)"}</div>
          <div class="result-main num" id="res-sev-main">${Calc.formatWon(res.irpRequired ? res.gross : res.net)}</div>
          <div class="result-sub num" id="res-sev-sub">${res.irpRequired ? `IRP에서 일시금 인출 시 세금 ${Calc.formatWon(res.totalTax)} · 연금 수령(10년 이내) 시 약 ${Calc.formatWon(res.pensionTaxEstimate)}` : `세전 퇴직금 ${Calc.formatWon(res.gross)} · 퇴직세 합계 ${Calc.formatWon(res.totalTax)}`}</div>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>1일 평균임금</th><td id="res-sev-daily">${Calc.formatWon(res.dailyAverageWage)} (${res.threeMonthDays}일 기준)</td></tr>
            <tr><th>세전 퇴직금</th><td id="res-sev-gross">${Calc.formatWon(res.gross)}</td></tr>
            <tr><th>근속연수공제</th><td id="res-sev-ded">${negWon(res.serviceDeduction)}</td></tr>
            <tr><th>퇴직소득세</th><td id="res-sev-inc">${Calc.formatWon(res.retirementIncomeTax)}</td></tr>
            <tr><th>지방소득세 (10%)</th><td id="res-sev-loc">${Calc.formatWon(res.localTax)}</td></tr>
            <tr><th>퇴직세 합계</th><td id="res-sev-tax">${negWon(res.totalTax)}</td></tr>
            <tr class="total-row"><th>일시금 수령 시 세후</th><td id="res-sev-net">${Calc.formatWon(res.net)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("sev")}
      </div>
    </section>
  `;
}

function buildSeverancePages() {
  const severanceFaqs = [
    {
      q: "퇴직금은 어떻게 계산하나요?",
      a: "법정 퇴직금은 1일 평균임금 × 30일 × (재직일수 ÷ 365)입니다. 1일 평균임금은 퇴직 전 3개월 임금총액(직전 1년 상여금·연차수당의 3/12 포함)을 그 기간의 총일수(89~92일)로 나눈 금액이며, 통상임금보다 낮으면 통상임금을 씁니다."
    },
    {
      q: "퇴직금을 통장으로 바로 받을 수 있나요?",
      a: "2022년 4월 14일부터 법정 퇴직금은 근로자 명의 IRP 계좌로 세전 금액을 이전하는 것이 원칙입니다. 55세 이후 퇴직, 퇴직급여 300만 원 이하, 사망, 외국인 근로자 출국 등은 예외입니다. IRP로 받으면 퇴직소득세는 인출할 때까지 이연됩니다."
    },
    {
      q: "IRP에서 연금으로 받으면 세금이 얼마나 줄어드나요?",
      a: "55세 이후 연금으로 받으면 퇴직소득세의 70%(실제 수령연차 10년 이하), 60%(11~20년차), 50%(21년차 이후, 2026년 신설)만 과세됩니다."
    }
  ];
  const months = DATA.pseo.severanceMonthlyManwon;
  const yearsList = DATA.pseo.severanceYears;
  const pairs = [];
  for (const m of months) {
    for (const y of yearsList) {
      pairs.push({ m, y, slug: `${m}-manwon-${y}-year` });
    }
  }

  const matrixLinks = (currentSlug) => `
    <section class="section-block">
      <h2>월급·근속연수별 퇴직금</h2>
      <div class="link-matrix">
        ${pairs.map((p) => `<a class="matrix-pill ${currentSlug === p.slug ? "current" : ""}" href="/severance/${p.slug}/">월 ${p.m}만 · ${p.y}년</a>`).join("")}
      </div>
    </section>
  `;

  writePage(
    "/severance/",
    renderLayout({
      routePath: "/severance/",
      title: `퇴직금·퇴직소득세 계산기 ${DATA.year} · 세후 실수령액·IRP 비교`,
      description: `퇴직 전 3개월 월급과 근속기간만 넣으면 ${DATA.year}년 법정 퇴직금과 근속연수공제·퇴직소득세를 뺀 세후 실수령액, IRP 연금 절세액을 바로 계산합니다.`,
      appendSiteName: false,
      activeNav: "severance",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "퇴직금 계산기", href: "/severance/" }],
      faqs: severanceFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>퇴직금 계산기</h1>
          <p class="subtitle">퇴직 전 3개월 월급과 근무 기간으로 법정 퇴직금과 퇴직소득세를 계산합니다.</p>
        </header>
        ${renderSeveranceWidget(350, 3)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("severance")}
        ${renderAffiliateCard("severance")}
        ${renderOfficialLinks("severance")}
        ${renderRelatedCalcs([
          { title: "퇴직소득세·세후 퇴직금 계산기", desc: "세전 퇴직금을 이미 안다면 근속연수공제·환산급여·IRP 절세액 바로 계산", href: "/severance/retirement-tax/" },
          { title: "중도퇴사·중도입사·이직 연말정산", desc: "퇴사 연도 5월 환급 및 전 직장 합산 정산 예상액", href: "/year-end-tax/mid-year/" },
          { title: "실업급여 계산기", desc: "퇴사 후 구직급여 일액과 총 수령액 확인", href: "/unemployment/" }
        ])}
        ${matrixLinks(null)}
        ${renderFaqSection(severanceFaqs)}
      `
    })
  );

  pairs.forEach((p, idx) => {
    const res = Calc.calcSeverance(p.m * 10000, p.y);
    const prev = idx > 0 ? { href: `/severance/${pairs[idx - 1].slug}/`, label: `월 ${pairs[idx - 1].m}만 · ${pairs[idx - 1].y}년 퇴직금` } : null;
    const next = idx < pairs.length - 1 ? { href: `/severance/${pairs[idx + 1].slug}/`, label: `월 ${pairs[idx + 1].m}만 · ${pairs[idx + 1].y}년 퇴직금` } : null;
    const sevCompare = renderCompareTable({
      title: `월급 ${p.m}만 원 근속연수별 퇴직금 비교`,
      subtitle: "퇴직 전 3개월 91일·상여금 없음 기준입니다. 근속연수가 길수록 근속연수공제가 커져 세 부담이 줄어듭니다.",
      headers: [
        { label: "근속연수" },
        { label: "세전 퇴직금", num: true },
        { label: "근속연수공제", num: true },
        { label: "퇴직세 합계", num: true },
        { label: "일시금 세후", num: true }
      ],
      rows: yearsList.map((yr) => {
        const c = Calc.calcSeverance(p.m * 10000, yr);
        return {
          current: yr === p.y,
          cells: [
            { href: `/severance/${p.m}-manwon-${yr}-year/`, label: `${yr}년 근속` },
            Calc.formatWon(c.gross),
            Calc.formatWon(c.serviceDeduction),
            Calc.formatWon(c.totalTax),
            Calc.formatWon(c.net)
          ]
        };
      })
    });
    const faqs = [
      {
        q: `월급 ${p.m}만 원으로 ${p.y}년 근무하면 퇴직금은 얼마인가요?`,
        a: `3개월 91일·별도 상여금 없음 기준으로 세전 법정 퇴직금은 약 ${Calc.formatWon(res.gross)}이며, 퇴직소득세·지방소득세 합계는 ${Calc.formatWon(res.totalTax)}(일시금 인출 시 세후 ${Calc.formatWon(res.net)})입니다.`
      },
      {
        q: `퇴직금 ${Calc.formatWon(res.gross)}은 IRP 계좌로 받아야 하나요?`,
        a: res.irpRequired
          ? "법정 퇴직금이 300만 원을 초과하므로 만 55세 미만 퇴직 시 근로자 명의 IRP 계좌로 세전 전액 이전이 원칙이며, 퇴직소득세는 인출 시점까지 과세이연됩니다."
          : "퇴직급여가 300만 원 이하에 해당해 IRP 의무 이전 예외 대상이므로 일반 급여 계좌로 일시금 수령이 가능합니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "실업급여 계산기", desc: `월급 ${p.m}만 원 · ${p.y}년 가입 기준 예상 구직급여`, href: "/unemployment/" },
      { title: "연봉 실수령액", desc: "이직 연봉 협상 시 월 실수령액 시뮬레이션", href: "/salary/" },
      { title: "증여세 계산기", desc: "가족 자산 이전 시 공제 한도·세액 확인", href: "/gift-tax/" }
    ]);
    writePage(
      `/severance/${p.slug}/`,
      renderLayout({
        routePath: `/severance/${p.slug}/`,
        title: `월급 ${p.m}만 원 ${p.y}년 근속 퇴직금 (${Calc.formatWon(res.gross)})`,
        description: `월급 ${p.m}만 원으로 ${p.y}년 근무 시 법정 퇴직금은 약 ${Calc.formatWon(res.gross)}, 퇴직소득세·지방소득세는 ${Calc.formatWon(res.totalTax)}(일시금 기준)입니다. 근속연수별 비교표를 확인하세요.`,
        activeNav: "severance",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "퇴직금", href: "/severance/" },
          { label: `월 ${p.m}만 · ${p.y}년`, href: `/severance/${p.slug}/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>월급 ${p.m}만 원 · ${p.y}년 근속 퇴직금</h1>
            <p class="subtitle">3개월 91일·상여금 없음 기준 법정 퇴직금은 약 <strong>${Calc.formatWon(res.gross)}</strong>입니다. ${res.irpRequired ? "IRP로 세전 전액이 입금되고" : "일시금으로 받으면"} 퇴직소득세 등 ${Calc.formatWon(res.totalTax)}${res.irpRequired ? "는 인출 시까지 이연됩니다" : "를 뺀 실수령액은 " + Calc.formatWon(res.net) + "입니다"}.</p>
          </header>
          ${renderSeveranceWidget(p.m, p.y)}
          ${renderAdSlot("pseoMid")}
          ${sevCompare}
          ${renderTaxTipsSection("severance")}
        ${renderAffiliateCard("severance")}
          ${renderOfficialLinks("severance")}
          ${related}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(p.slug)}
        `
      })
    );
  });
}

/* 7. UNEMPLOYMENT (실업급여) */
function renderUnemploymentWidget(defaultMonthlyManwon, defaultYears) {
  const res = Calc.calcUnemployment(defaultMonthlyManwon * 10000, false, defaultYears, DATA);
  return `
    <section class="calc-grid" aria-label="실업급여 계산기">
      <div class="sheet">
        <h2 class="sheet-title">고용보험 이력</h2>
        <div class="field">
          <label for="unemp-monthly">퇴직 전 3개월 평균 월급 (세전)</label>
          <div class="input-wrap"><input id="unemp-monthly" type="number" min="0" step="10" value="${defaultMonthlyManwon}" /><span class="input-unit">만 원</span></div>
          <div class="preset-row" id="unemp-presets">
            <button type="button" class="chip-btn" data-preset="250">250만</button>
            <button type="button" class="chip-btn" data-preset="300">300만</button>
            <button type="button" class="chip-btn" data-preset="350">350만</button>
            <button type="button" class="chip-btn" data-preset="450">450만</button>
          </div>
        </div>
        <div class="field">
          <label for="unemp-hours">이직 전 1일 소정근로시간 <span class="field-hint">하한액 결정</span></label>
          <select id="unemp-hours">
            ${[8, 7, 6, 5, 4, 3, 2, 1].map((h) => `<option value="${h}"${h === 8 ? " selected" : ""}>${h}시간 (하한 ${Math.floor(DATA.unemployment.minimumWage * h * 0.8).toLocaleString("ko-KR")}원)</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="unemp-years">고용보험 피보험기간</label>
          <select id="unemp-years">
            <option value="0">180일 미만 (수급 불가)</option>
            <option value="0.5" ${defaultYears < 1 ? "selected" : ""}>180일 이상 ~ 1년 미만</option>
            <option value="1" ${defaultYears >= 1 && defaultYears < 3 ? "selected" : ""}>1년 이상 ~ 3년 미만</option>
            <option value="3" ${defaultYears >= 3 && defaultYears < 5 ? "selected" : ""}>3년 이상 ~ 5년 미만</option>
            <option value="5" ${defaultYears >= 5 && defaultYears < 10 ? "selected" : ""}>5년 이상 ~ 10년 미만</option>
            <option value="10" ${defaultYears >= 10 ? "selected" : ""}>10년 이상</option>
          </select>
        </div>
        <div class="field">
          <label class="checkbox-row">
            <input id="unemp-age50" type="checkbox" />
            <span>퇴사 당시 만 50세 이상 또는 장애인</span>
          </label>
        </div>
        <p class="calc-note">이직 전 18개월 중 피보험단위기간 180일 이상이고 비자발적 이직(또는 정당한 이직사유)이어야 받을 수 있습니다. 하한액은 최저임금 × 1일 소정근로시간 × 80%라 단시간 근로자는 비례해 낮아집니다.</p>
      </div>
      <div class="sheet receipt">
        <h2 class="sheet-title">구직급여 산출</h2>
        <div class="result-summary">
          <div class="result-label">예상 총 실업급여</div>
          <div class="result-main num" id="res-unemp-total">${Calc.formatWon(res.totalBenefit)}</div>
          <div class="result-sub num" id="res-unemp-sub">1일 ${Calc.formatWon(res.dailyBenefit)} × ${res.benefitDays}일 (월 약 ${Calc.formatWon(res.monthlyBenefit)})</div>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>1일 평균임금</th><td id="res-unemp-avg">${Calc.formatWon(res.dailyAverageWage)}</td></tr>
            <tr><th>1일 하한 ~ 상한</th><td id="res-unemp-limits">${Calc.formatWon(res.lowerLimit)} ~ ${Calc.formatWon(res.upperLimit)}</td></tr>
            <tr><th>1일 구직급여 (60%)</th><td id="res-unemp-daily">${Calc.formatWon(res.dailyBenefit)}</td></tr>
            <tr><th>소정급여일수</th><td id="res-unemp-days">${res.benefitDays}일</td></tr>
            <tr><th>월 환산 수령액 (30일 기준)</th><td id="res-unemp-monthly">${Calc.formatWon(res.monthlyBenefit)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("unemp")}
      </div>
    </section>
  `;
}

function buildUnemploymentPages() {
  const unempFaqs = [
    {
      q: "2026년 실업급여 1일 상한액과 하한액은 얼마인가요?",
      a: `2026년 기준 1일 구직급여 상한액은 ${Calc.formatWon(DATA.unemployment.dailyUpperLimit)}이며, 1일 8시간 근무 기준 하한액은 2026년 최저시급(${DATA.weeklyHoliday.minimumWage2026.toLocaleString("ko-KR")}원) × 8시간 × 80%인 ${Calc.formatWon(DATA.unemployment.dailyLowerLimit)}입니다.`
    },
    {
      q: "실업급여를 받으려면 고용보험에 얼마나 가입해야 하나요?",
      a: "이직일 이전 18개월 동안(초단시간 근로자는 24개월) 고용보험 피보험단위기간이 통산 180일 이상이어야 하며, 권고사직·계약만료·정년 등 비자발적 이직 사유에 해당해야 합니다."
    },
    {
      q: "실업급여 수급 기간은 나이와 가입기간에 따라 어떻게 달라지나요?",
      a: "고용보험 가입기간 1년 미만은 120일이며, 1~3년 150일(50세 이상 180일), 3~5년 180일(50세 이상 210일), 5~10년 210일(50세 이상 240일), 10년 이상 240일(50세 이상 270일)입니다."
    },
    {
      q: "실업급여를 받는 중에 빨리 재취업하면 조기재취업수당을 받나요?",
      a: "소정급여일수를 2분의 1 이상 남기고 재취업해 12개월 이상 계속 고용되거나 자영업을 영위하면 남은 급여의 50%를 조기재취업수당으로 청구할 수 있습니다."
    }
  ];
  const months = DATA.pseo.unemploymentMonthlyManwon;
  const yearsList = DATA.pseo.unemploymentInsuredYears;
  const pairs = [];
  for (const m of months) {
    for (const y of yearsList) {
      pairs.push({ m, y, slug: `${m}-manwon-${y}-year` });
    }
  }

  const matrixLinks = (currentSlug) => `
    <section class="section-block">
      <h2>월급·가입기간별 실업급여</h2>
      <div class="link-matrix">
        ${pairs.map((p) => `<a class="matrix-pill ${currentSlug === p.slug ? "current" : ""}" href="/unemployment/${p.slug}/">월 ${p.m}만 · ${p.y}년</a>`).join("")}
      </div>
    </section>
  `;

  const unempRelated = renderRelatedCalcs([
    { title: "퇴직금 계산기", desc: "퇴사 시 법정 퇴직금과 IRP 퇴직소득세 확인", href: "/severance/" },
    { title: "연봉 실수령액", desc: "재취업 연봉 조건별 월 실수령액 비교", href: "/salary/" },
    { title: "주휴수당 계산기", desc: "단시간·아르바이트 시급 기준 주급·월급 산출", href: "/weekly-holiday/" }
  ]);

  writePage(
    "/unemployment/",
    renderLayout({
      routePath: "/unemployment/",
      title: `${DATA.year} 실업급여 계산기`,
      description: "퇴직 전 평균 월급, 나이, 고용보험 가입기간에 따른 1일 구직급여액과 총 예상 실업급여 계산기.",
      activeNav: "unemployment",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "실업급여", href: "/unemployment/" }],
      faqs: unempFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>${DATA.year} 실업급여 계산기</h1>
          <p class="subtitle">퇴직 전 월급과 고용보험 가입 기간으로 받을 실업급여를 계산합니다.</p>
        </header>
        ${renderUnemploymentWidget(350, 3)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("unemployment")}
        ${renderAffiliateCard("unemployment")}
        ${renderOfficialLinks("unemployment")}
        ${unempRelated}
        ${matrixLinks(null)}
        ${renderFaqSection(unempFaqs)}
      `
    })
  );

  pairs.forEach((p, idx) => {
    const res = Calc.calcUnemployment(p.m * 10000, false, p.y, DATA);
    const res50 = Calc.calcUnemployment(p.m * 10000, true, p.y, DATA);
    const prev = idx > 0 ? { href: `/unemployment/${pairs[idx - 1].slug}/`, label: `월 ${pairs[idx - 1].m}만 · ${pairs[idx - 1].y}년` } : null;
    const next = idx < pairs.length - 1 ? { href: `/unemployment/${pairs[idx + 1].slug}/`, label: `월 ${pairs[idx + 1].m}만 · ${pairs[idx + 1].y}년` } : null;
    const unempCompare = renderCompareTable({
      title: `월급 ${p.m}만 원 가입기간·연령별 실업급여 비교`,
      subtitle: `1일 구직급여 ${Calc.formatWon(res.dailyBenefit)}(1일 8시간 근무 기준)를 적용한 총 예상 수령액 비교입니다.`,
      headers: [
        { label: "고용보험 가입기간" },
        { label: "50세 미만 일수", num: true },
        { label: "50세 미만 총액", num: true },
        { label: "50세 이상 일수", num: true },
        { label: "50세 이상 총액", num: true }
      ],
      rows: yearsList.map((yr) => {
        const uUnder = Calc.calcUnemployment(p.m * 10000, false, yr, DATA);
        const uOver = Calc.calcUnemployment(p.m * 10000, true, yr, DATA);
        return {
          current: yr === p.y,
          cells: [
            { href: `/unemployment/${p.m}-manwon-${yr}-year/`, label: `${yr}년 가입` },
            `${uUnder.benefitDays}일`,
            Calc.formatWon(uUnder.totalBenefit),
            `${uOver.benefitDays}일`,
            Calc.formatWon(uOver.totalBenefit)
          ]
        };
      })
    });
    const faqs = [
      {
        q: `월급 ${p.m}만 원 · 가입 ${p.y}년이면 실업급여를 총 얼마 받나요?`,
        a: `2026년 1일 8시간 기준 1일 구직급여는 ${Calc.formatWon(res.dailyBenefit)}이며, 만 50세 미만은 ${res.benefitDays}일간 총 ${Calc.formatWon(res.totalBenefit)}, 만 50세 이상(또는 장애인)은 ${res50.benefitDays}일간 총 ${Calc.formatWon(res50.totalBenefit)}을 받을 수 있습니다.`
      },
      {
        q: "실업급여는 한 달에 얼마씩 입금되나요?",
        a: `실업인정 주기(보통 28일) 또는 30일 환산 기준으로 월 약 ${Calc.formatWon(res.monthlyBenefit)} 수준이 지급됩니다. 단, 1차 실업인정(이직 후 대기기간 7일 제외 8일분)과 마지막 회차는 일수에 따라 달라집니다.`
      }
    ];
    writePage(
      `/unemployment/${p.slug}/`,
      renderLayout({
        routePath: `/unemployment/${p.slug}/`,
        title: `월급 ${p.m}만 원 · 가입 ${p.y}년 실업급여 (${Calc.formatWon(res.totalBenefit)})`,
        description: `퇴직 전 월급 ${p.m}만 원, 고용보험 ${p.y}년 가입 시 예상 실업급여는 총 ${Calc.formatWon(res.totalBenefit)}(${res.benefitDays}일)입니다. 연령·기간별 비교표를 확인하세요.`,
        activeNav: "unemployment",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "실업급여", href: "/unemployment/" },
          { label: `월 ${p.m}만 · ${p.y}년`, href: `/unemployment/${p.slug}/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>월급 ${p.m}만 원 · 가입 ${p.y}년 실업급여</h1>
            <p class="subtitle">만 50세 미만·1일 8시간 근무 기준 1일 ${Calc.formatWon(res.dailyBenefit)}, 총 ${res.benefitDays}일간 <strong>${Calc.formatWon(res.totalBenefit)}</strong> 수령이 예상됩니다.</p>
          </header>
          ${renderUnemploymentWidget(p.m, p.y)}
          ${renderAdSlot("pseoMid")}
          ${unempCompare}
          ${renderTaxTipsSection("unemployment")}
        ${renderAffiliateCard("unemployment")}
          ${renderOfficialLinks("unemployment")}
          ${unempRelated}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(p.slug)}
        `
      })
    );
  });
}

/* 8. WEEKLY HOLIDAY PAY (주휴수당) */
function renderWeeklyHolidayWidget(defaultWage, defaultHours) {
  const res = Calc.calcWeeklyHoliday(defaultWage, defaultHours, DATA);
  return `
    <section class="calc-grid" aria-label="주휴수당 계산기">
      <div class="sheet">
        <h2 class="sheet-title">근무 조건</h2>
        <div class="field">
          <label for="wh-wage">시급 <span class="field-hint">최저시급 ${DATA.weeklyHoliday.minimumWage2026.toLocaleString("ko-KR")}원</span></label>
          <div class="input-wrap"><input id="wh-wage" type="number" min="0" step="100" value="${defaultWage}" /><span class="input-unit">원</span></div>
          <div class="preset-row" id="wh-wage-presets">
            <button type="button" class="chip-btn" data-preset="${DATA.weeklyHoliday.minimumWage2026}">최저시급</button>
            <button type="button" class="chip-btn" data-preset="11000">11,000원</button>
            <button type="button" class="chip-btn" data-preset="12000">12,000원</button>
            <button type="button" class="chip-btn" data-preset="15000">15,000원</button>
          </div>
        </div>
        <div class="field">
          <label for="wh-hours">주간 근로시간 <span class="field-hint">40시간 초과분은 연장근로</span></label>
          <div class="input-wrap"><input id="wh-hours" type="number" min="0" max="52" step="1" value="${defaultHours}" /><span class="input-unit">시간</span></div>
          <div class="preset-row" id="wh-hours-presets">
            <button type="button" class="chip-btn" data-preset="15">15시간</button>
            <button type="button" class="chip-btn" data-preset="20">20시간</button>
            <button type="button" class="chip-btn" data-preset="30">30시간</button>
            <button type="button" class="chip-btn" data-preset="40">40시간</button>
          </div>
        </div>
        <div class="field">
          <label class="checkbox-row">
            <input id="wh-fiveplus" type="checkbox" checked />
            <span>상시 근로자 5인 이상 사업장<small class="checkbox-hint">연장근로 50% 가산 적용</small></span>
          </label>
        </div>
        <p class="calc-note">주휴수당은 4주 평균 1주 소정근로시간이 15시간 이상이고 소정근로일을 개근한 경우 발생하며, 5인 미만 사업장도 지급 대상입니다. 월 환산은 (소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 시간 단위로 반올림(주 40시간 = 209시간)합니다.</p>
      </div>
      <div class="sheet receipt">
        <h2 class="sheet-title">주휴수당 및 주급 산출</h2>
        <div class="result-summary">
          <div class="result-label">예상 주휴수당 (1주 기준)</div>
          <div class="result-main num" id="res-wh-pay">${Calc.formatWon(res.holidayPay)}</div>
          <div class="result-sub num" id="res-wh-sub">주급(주휴 포함) ${Calc.formatWon(res.totalWeeklyPay)} · 월 환산 약 ${Calc.formatWon(res.estimatedMonthlyPay)}</div>
          <p class="result-note" id="res-wh-note" hidden></p>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>기본 주급 (소정근로)</th><td id="res-wh-base">${Calc.formatWon(res.regularPay)}</td></tr>
            <tr><th>연장근로수당</th><td id="res-wh-ot">${Calc.formatWon(res.overtimePay)}</td></tr>
            <tr><th>인정 주휴시간</th><td id="res-wh-hours">${res.holidayHours.toFixed(1)}시간</td></tr>
            <tr><th>주휴 포함 주급</th><td id="res-wh-total">${Calc.formatWon(res.totalWeeklyPay)}</td></tr>
            <tr><th>월 환산 급여</th><td id="res-wh-monthly">${Calc.formatWon(res.estimatedMonthlyPay)} (${res.monthlyPaidHours}시간)</td></tr>
          </tbody>
        </table>
        ${renderResultActions("wh")}
      </div>
    </section>
  `;
}

function buildWeeklyHolidayPages() {
  const min2026 = DATA.weeklyHoliday.minimumWage2026;
  const min2027 = 10700;
  const whFaqs = [
    {
      q: "주휴수당은 어떤 조건을 채워야 받을 수 있나요?",
      a: "4주 평균 1주 소정근로시간이 15시간 이상이고, 근로계약서에 정한 1주 소정근로일을 모두 개근하면 유급 주휴일 1일분의 수당이 발생합니다. 5인 미만 사업장도 동일하게 지급 대상입니다."
    },
    {
      q: "주휴수당과 월 환산 급여(209시간)는 어떻게 계산하나요?",
      a: "1주 주휴시간은 (1주 소정근로시간 ÷ 40) × 8시간(최대 8시간)입니다. 월 환산 유급시간은 (소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 반올림해 주 40시간 기준 209시간으로 계산합니다."
    },
    {
      q: "2026년과 2027년 최저시급 기준 월급은 얼마인가요?",
      a: `주 40시간(월 209시간) 기준 2026년 최저시급 ${min2026.toLocaleString("ko-KR")}원은 월 ${Calc.formatWon(min2026 * 209)}, 고용노동부가 2026년 8월 확정 고시한 2027년 최저시급 ${min2027.toLocaleString("ko-KR")}원은 월 ${Calc.formatWon(min2027 * 209)}(+${Calc.formatWon((min2027 - min2026) * 209)})입니다.`
    },
    {
      q: "40시간을 넘겨 일하면 주휴수당도 늘어나나요?",
      a: "법정 소정근로시간 상한은 주 40시간이므로 주휴시간은 최대 8시간까지만 인정됩니다. 40시간 초과 근무분은 5인 이상 사업장 기준 통상임금의 1.5배(연장근로수당)로 별도 가산됩니다."
    }
  ];
  const wages = DATA.pseo.weeklyHolidayWages;
  const hours = DATA.pseo.weeklyHolidayHours;
  const pairs = [];
  for (const w of wages) {
    for (const h of hours) {
      pairs.push({ w, h, slug: `${w}-won-${h}-hours` });
    }
  }

  const matrixLinks = (currentSlug) => `
    <section class="section-block">
      <h2>시급·근무시간별 주휴수당</h2>
      <div class="link-matrix">
        <a class="matrix-pill ${currentSlug === "2027-minimum-wage" ? "current" : ""}" href="/weekly-holiday/2027-minimum-wage/">2027 최저시급 10,700원 비교</a>
        ${pairs.map((p) => `<a class="matrix-pill ${currentSlug === p.slug ? "current" : ""}" href="/weekly-holiday/${p.slug}/">${p.w.toLocaleString("ko-KR")}원 · 주 ${p.h}시간</a>`).join("")}
      </div>
    </section>
  `;

  const whRelated = renderRelatedCalcs([
    { title: "2027 최저임금 10,700원 비교", desc: "2026년 대비 시간별 주휴수당·월급 인상액 한눈에 보기", href: "/weekly-holiday/2027-minimum-wage/" },
    { title: "연봉 실수령액 계산기", desc: "4대보험 공제 후 실제 통장 입금액 확인", href: "/salary/" },
    { title: "실업급여 계산기", desc: "퇴사 시 1일 구직급여 하한액과 총 수령액", href: "/unemployment/" }
  ]);

  writePage(
    "/weekly-holiday/",
    renderLayout({
      routePath: "/weekly-holiday/",
      title: `${DATA.year} 주휴수당 계산기 (시급·주급·월급)`,
      description: "시급과 주간 근무시간에 따른 주휴수당, 주휴 포함 주급, 월 환산 급여 계산기. 2026년 10,320원 및 2027년 10,700원 기준 확인.",
      activeNav: "weekly-holiday",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "주휴수당", href: "/weekly-holiday/" }],
      faqs: whFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>${DATA.year} 주휴수당 계산기</h1>
          <p class="subtitle">시급과 주간 근무시간으로 주휴수당과 월급을 계산합니다.</p>
        </header>
        ${renderWeeklyHolidayWidget(min2026, 20)}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("weeklyHoliday")}
        ${renderAffiliateCard("weeklyHoliday")}
        ${renderOfficialLinks("weeklyHoliday")}
        ${whRelated}
        ${matrixLinks(null)}
        ${renderFaqSection(whFaqs)}
      `
    })
  );

  // 2027년 확정 최저임금(10,700원) 비교 가이드 페이지
  const res2026Full = Calc.calcWeeklyHoliday(min2026, 40, DATA);
  const res2027Full = Calc.calcWeeklyHoliday(min2027, 40, DATA);
  const compare2027Table = renderCompareTable({
    title: "2026년(10,320원) vs 2027년(10,700원) 근무시간별 월급 비교",
    subtitle: "고용노동부 2026년 8월 5일 확정 고시(전년 대비 +380원, +3.7%) 기준 주휴수당 포함 월 환산액입니다.",
    headers: [
      { label: "주 소정근로시간" },
      { label: "월 유급시간", num: true },
      { label: "2026년 월급", num: true },
      { label: "2027년 월급", num: true },
      { label: "월 인상액", num: true }
    ],
    rows: hours.map((h) => {
      const c26 = Calc.calcWeeklyHoliday(min2026, h, DATA);
      const c27 = Calc.calcWeeklyHoliday(min2027, h, DATA);
      return {
        current: h === 40,
        cells: [
          `주 ${h}시간 (주휴 ${c27.holidayHours.toFixed(1)}h)`,
          `${c27.monthlyPaidHours}시간`,
          Calc.formatWon(c26.estimatedMonthlyPay),
          Calc.formatWon(c27.estimatedMonthlyPay),
          `+${Calc.formatWon(c27.estimatedMonthlyPay - c26.estimatedMonthlyPay)}`
        ]
      };
    })
  });
  const faqs2027 = [
    {
      q: "2027년 최저시급과 주 40시간 월급은 얼마인가요?",
      a: `고용노동부가 2026년 8월 5일 확정 고시한 2027년 최저임금은 시급 ${min2027.toLocaleString("ko-KR")}원(2026년 대비 +380원, +3.7%)이며, 주 40시간·월 209시간 기준 세전 월급은 ${Calc.formatWon(res2027Full.estimatedMonthlyPay)}(+${Calc.formatWon(res2027Full.estimatedMonthlyPay - res2026Full.estimatedMonthlyPay)})입니다.`
    },
    {
      q: "2027년 최저임금 기준 일급과 주휴수당은 얼마인가요?",
      a: `1일 8시간 기준 일급은 ${Calc.formatWon(min2027 * 8)}이며, 주 40시간 개근 시 주휴수당(8시간) ${Calc.formatWon(res2027Full.holidayPay)}을 더해 주급은 ${Calc.formatWon(res2027Full.totalWeeklyPay)}입니다.`
    },
    {
      q: "2027년 수습기간 90% 적용 시급은 얼마인가요?",
      a: `1년 이상 근로계약을 체결하고 단순노무직종이 아닌 수습 근로자는 최대 3개월까지 최저임금의 90%인 시급 ${Math.round(min2027 * 0.9).toLocaleString("ko-KR")}원을 적용할 수 있습니다.`
    },
    {
      q: "2027년 최저임금은 언제부터 적용되나요?",
      a: "2027년 1월 1일부터 12월 31일까지 모든 사업장에 업종 구분 없이 동일하게 적용됩니다. 기존 근로계약서에 10,320원으로 적혀 있더라도 2027년 1월 1일부터는 자동으로 10,700원 이상을 지급해야 합니다."
    }
  ];

  writePage(
    "/weekly-holiday/2027-minimum-wage/",
    renderLayout({
      routePath: "/weekly-holiday/2027-minimum-wage/",
      title: `2027 최저임금 10,700원 월급·주휴수당 계산기 (월 ${Calc.formatWon(res2027Full.estimatedMonthlyPay)})`,
      description: `2027년 확정 최저시급 10,700원(월 209시간 ${Calc.formatWon(res2027Full.estimatedMonthlyPay)}) 기준 주 15~40시간 주휴수당·주급·월급과 2026년 대비 인상액을 계산합니다.`,
      activeNav: "weekly-holiday",
      priority: "0.85",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: "주휴수당", href: "/weekly-holiday/" },
        { label: "2027 최저임금 10,700원", href: "/weekly-holiday/2027-minimum-wage/" }
      ],
      faqs: faqs2027,
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>2027년 최저임금 10,700원 월급·주휴수당 계산기</h1>
            <span class="meta-tag">고용노동부 2026. 8. 5. 확정 고시</span>
          </div>
          <p class="subtitle">2027년 시급 <strong>10,700원</strong>(전년 대비 +380원·3.7%) 기준 주 40시간 월 환산액은 <strong>${Calc.formatWon(res2027Full.estimatedMonthlyPay)}</strong>입니다.</p>
        </header>
        ${renderWeeklyHolidayWidget(min2027, 40)}
        ${renderAdSlot("pseoMid")}
        ${compare2027Table}
        ${renderTaxTipsSection("weeklyHoliday")}
        ${renderAffiliateCard("weeklyHoliday")}
        ${renderOfficialLinks("weeklyHoliday")}
        ${renderFaqSection(faqs2027)}
        ${matrixLinks("2027-minimum-wage")}
      `
    })
  );

  pairs.forEach((p, idx) => {
    const res = Calc.calcWeeklyHoliday(p.w, p.h, DATA);
    const prev = idx > 0 ? { href: `/weekly-holiday/${pairs[idx - 1].slug}/`, label: `${pairs[idx - 1].w.toLocaleString("ko-KR")}원 · ${pairs[idx - 1].h}시간` } : null;
    const next = idx < pairs.length - 1 ? { href: `/weekly-holiday/${pairs[idx + 1].slug}/`, label: `${pairs[idx + 1].w.toLocaleString("ko-KR")}원 · ${pairs[idx + 1].h}시간` } : null;
    const whCompare = renderCompareTable({
      title: `시급 ${p.w.toLocaleString("ko-KR")}원 주간 근무시간별 주휴수당·월급 비교`,
      subtitle: "주 15시간 이상 개근 시 주휴수당이 발생하며, 월 환산 유급시간은 법정 기준(주 40시간 = 209시간)을 적용합니다.",
      headers: [
        { label: "주 소정근로시간" },
        { label: "주휴수당", num: true },
        { label: "주급 (주휴 포함)", num: true },
        { label: "월 유급시간", num: true },
        { label: "월 환산 급여", num: true }
      ],
      rows: hours.map((hr) => {
        const c = Calc.calcWeeklyHoliday(p.w, hr, DATA);
        return {
          current: hr === p.h,
          cells: [
            { href: `/weekly-holiday/${p.w}-won-${hr}-hours/`, label: `주 ${hr}시간` },
            Calc.formatWon(c.holidayPay),
            Calc.formatWon(c.totalWeeklyPay),
            `${c.monthlyPaidHours}시간`,
            Calc.formatWon(c.estimatedMonthlyPay)
          ]
        };
      })
    });
    const faqs = [
      {
        q: `시급 ${p.w.toLocaleString("ko-KR")}원으로 주 ${p.h}시간 일하면 주휴수당은 얼마인가요?`,
        a: `주휴시간은 ${res.holidayHours.toFixed(1)}시간이며 예상 주휴수당은 ${Calc.formatWon(res.holidayPay)}입니다. 기본 주급 ${Calc.formatWon(res.regularPay)}을 더한 주급은 ${Calc.formatWon(res.totalWeeklyPay)}, 월 환산 급여(${res.monthlyPaidHours}시간)는 약 ${Calc.formatWon(res.estimatedMonthlyPay)}입니다.`
      },
      {
        q: "주휴수당을 받으려면 5인 이상 사업장이어야 하나요?",
        a: "아니요. 주휴수당은 상시 근로자 수와 무관하게 5인 미만 사업장에서도 1주 소정근로시간 15시간 이상·개근 요건을 충족하면 법적으로 반드시 지급해야 합니다."
      }
    ];
    writePage(
      `/weekly-holiday/${p.slug}/`,
      renderLayout({
        routePath: `/weekly-holiday/${p.slug}/`,
        title: `시급 ${p.w.toLocaleString("ko-KR")}원 주 ${p.h}시간 주휴수당 (${Calc.formatWon(res.holidayPay)})`,
        description: `시급 ${p.w.toLocaleString("ko-KR")}원, 주 ${p.h}시간 근무 시 주휴수당은 ${Calc.formatWon(res.holidayPay)}, 주급은 ${Calc.formatWon(res.totalWeeklyPay)}, 월 환산은 ${Calc.formatWon(res.estimatedMonthlyPay)}입니다.`,
        activeNav: "weekly-holiday",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "주휴수당", href: "/weekly-holiday/" },
          { label: `${p.w.toLocaleString("ko-KR")}원 · ${p.h}시간`, href: `/weekly-holiday/${p.slug}/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>시급 ${p.w.toLocaleString("ko-KR")}원 · 주 ${p.h}시간 주휴수당</h1>
            <p class="subtitle">예상 주휴수당은 <strong>${Calc.formatWon(res.holidayPay)}</strong>, 주휴 포함 주급은 ${Calc.formatWon(res.totalWeeklyPay)}입니다.</p>
          </header>
          ${renderWeeklyHolidayWidget(p.w, p.h)}
          ${renderAdSlot("pseoMid")}
          ${whCompare}
          ${renderTaxTipsSection("weeklyHoliday")}
        ${renderAffiliateCard("weeklyHoliday")}
          ${renderOfficialLinks("weeklyHoliday")}
          ${whRelated}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(p.slug)}
        `
      })
    );
  });
}

/* 9. GIFT TAX (증여세) */
function renderGiftTaxWidget(defaultAmountManwon, defaultRelation) {
  const res = Calc.calcGiftTax(defaultAmountManwon * 10000, defaultRelation, DATA);
  return `
    <section class="calc-grid gift-calc-grid" aria-label="증여세 계산기">
      <div class="sheet">
        <h2 class="sheet-title">증여 조건</h2>
        <div class="field">
          <label for="gift-amount">증여 재산 가액 <span class="field-hint">동일인(배우자 포함) 10년 합산액</span></label>
          <div class="input-wrap"><input id="gift-amount" type="number" min="0" step="500" value="${defaultAmountManwon}" /><span class="input-unit">만 원</span></div>
          <div class="preset-row" id="gift-presets">
            <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
            <button type="button" class="chip-btn" data-preset="10000">1억</button>
            <button type="button" class="chip-btn" data-preset="30000">3억</button>
            <button type="button" class="chip-btn" data-preset="50000">5억</button>
            <button type="button" class="chip-btn" data-preset="100000">10억</button>
          </div>
        </div>
        <div class="field">
          <label for="gift-relation">받는 사람(수증자) 기준 관계 <span class="field-hint">10년 공제 한도</span></label>
          <select id="gift-relation">
            <option value="spouse" ${defaultRelation === "spouse" ? "selected" : ""}>배우자가 받음 (6억 원)</option>
            <option value="adultChild" ${defaultRelation === "adultChild" ? "selected" : ""}>성년 자녀가 부모에게 받음 (5,000만 원)</option>
            <option value="minorChild" ${defaultRelation === "minorChild" ? "selected" : ""}>미성년 자녀가 부모에게 받음 (2,000만 원)</option>
            <option value="adultGrandchild" ${defaultRelation === "adultGrandchild" ? "selected" : ""}>성년 손자녀가 조부모에게 받음 (5,000만 원·30% 할증)</option>
            <option value="minorGrandchild" ${defaultRelation === "minorGrandchild" ? "selected" : ""}>미성년 손자녀가 조부모에게 받음 (2,000만 원·30~40% 할증)</option>
            <option value="parent" ${defaultRelation === "parent" ? "selected" : ""}>부모·조부모가 자녀에게 받음 (5,000만 원)</option>
            <option value="relative" ${defaultRelation === "relative" ? "selected" : ""}>기타 친족 · 4촌 이내 혈족·3촌 이내 인척 (1,000만 원)</option>
            <option value="other" ${defaultRelation === "other" ? "selected" : ""}>타인 (공제 없음)</option>
          </select>
        </div>
        <div class="field" id="gift-marriage-field"${["adultChild", "minorChild", "adultGrandchild", "minorGrandchild"].includes(defaultRelation) ? "" : " hidden"}>
          <label class="checkbox-row">
            <input id="gift-marriage" type="checkbox" />
            <span>혼인·출산 증여재산공제 (평생 1억 원)<small class="checkbox-hint">혼인신고일 전후 2년 또는 자녀 출생일부터 2년 이내</small></span>
          </label>
          <div class="sub-field" id="gift-marriage-used-wrap" hidden>
            <label for="gift-marriage-used">이미 사용한 혼인·출산 공제액</label>
            <div class="input-wrap"><input id="gift-marriage-used" type="number" min="0" max="10000" step="500" value="0" /><span class="input-unit">만 원</span></div>
          </div>
        </div>
        <details class="calc-details">
          <summary>10년 내 이전 증여가 있는 경우</summary>
          <div class="field">
            <label for="gift-used-ded">같은 그룹에서 이미 사용한 증여재산공제 <span class="field-hint">예: 부모님, 조부모님 합산</span></label>
            <div class="input-wrap"><input id="gift-used-ded" type="number" min="0" step="500" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="gift-prior-tax">합산된 이전 증여의 산출세액 <span class="field-hint">기납부세액공제</span></label>
            <div class="input-wrap"><input id="gift-prior-tax" type="number" min="0" step="10" value="0" /><span class="input-unit">만 원</span></div>
          </div>
        </details>
      </div>
      <div class="sheet receipt">
        <h2 class="sheet-title">증여세 산출 (자진신고 3% 반영)</h2>
        <div class="result-summary">
          <div class="result-label">최종 납부 예상 세액</div>
          <div class="result-main num" id="res-gift-final">${Calc.formatWon(res.finalTax)}</div>
          <div class="result-sub num" id="res-gift-sub">신고세액공제 3% 적용 · 실효세율 ${Calc.formatPercent(res.effectiveRate, 1)}</div>
        </div>
        <table class="breakdown-table">
          <tbody>
            <tr><th>증여 재산 가액</th><td id="res-gift-gross">${Calc.formatWon(res.gift)}</td></tr>
            <tr><th>증여재산공제</th><td id="res-gift-ded">${negWon(res.deductionApplied - res.marriageBirthDeduction)}</td></tr>
            <tr><th>혼인·출산 공제</th><td id="res-gift-mb">${negWon(res.marriageBirthDeduction)}</td></tr>
            <tr><th>과세표준</th><td id="res-gift-base">${Calc.formatWon(res.taxBase)}</td></tr>
            <tr><th>산출세액</th><td id="res-gift-calc">${Calc.formatWon(res.calculatedTax)}</td></tr>
            <tr><th>세대생략 할증세액</th><td id="res-gift-surcharge">${Calc.formatWon(res.generationSkipSurcharge)}</td></tr>
            <tr><th>기납부세액공제</th><td id="res-gift-prior">${negWon(res.priorTaxCredit)}</td></tr>
            <tr class="total-row"><th>신고세액공제 (3%)</th><td id="res-gift-credit">${negWon(res.voluntaryCredit)}</td></tr>
          </tbody>
        </table>
        ${renderResultActions("gift")}
        <p class="calc-note">증여재산공제는 받는 사람을 기준으로, 주는 사람 그룹마다 10년에 한 번만 적용됩니다. 과세표준이 50만 원 미만이면 세금이 없습니다.</p>
      </div>
    </section>
  `;
}

function buildGiftTaxPages() {
  const giftFaqs = [
    {
      q: "결혼할 때 부모님께 받으면 얼마까지 세금이 없나요?",
      a: "혼인신고일 전후 2년(또는 자녀 출생일부터 2년) 이내에 직계존속에게 받으면 기본 5,000만 원과 별도로 1억 원을 추가 공제해 10년 내 다른 증여가 없다면 1억 5,000만 원까지 증여세가 없습니다(상속세 및 증여세법 제53조의2). 혼인과 출산 공제를 합쳐 평생 1억 원이 한도입니다."
    },
    {
      q: "조부모가 손주에게 주면 세금이 더 나오나요?",
      a: "부모를 건너뛰는 세대생략 증여는 산출세액의 30%가 할증되고, 받는 손자녀가 미성년자이면서 증여재산이 20억 원을 넘으면 40%가 할증됩니다(제57조). 단, 부모가 사망한 경우는 할증하지 않습니다."
    },
    {
      q: "10년 안에 두 번 증여받으면 어떻게 계산하나요?",
      a: "동일인(직계존속이면 그 배우자 포함)에게 10년 이내 받은 증여는 합산해 세액을 다시 계산하고, 이전 증여 때의 산출세액은 기납부세액으로 뺍니다(제47조·제58조). 계산기의 '10년 내 이전 증여' 항목에 입력하세요."
    },
    {
      q: "최근 증여세율이나 공제가 바뀌었나요?",
      a: "2026년 11월 현재 세율(10~50%)과 증여재산공제 금액은 바뀌지 않았습니다. 최고세율 인하·유산취득세 전환은 국회 계류 중인 개정안입니다. 기타친족 범위는 2025년 3월 14일부터 4촌 이내 혈족·3촌 이내 인척으로 좁아졌습니다."
    }
  ];
  const cases = DATA.pseo.giftTaxCases;
  const matrixLinks = (currentSlug) => `
    <section class="section-block">
      <h2>관계·금액별 증여세</h2>
      <div class="link-matrix">
        ${cases
          .map(
            (c) =>
              `<a class="matrix-pill ${currentSlug === c.slug ? "current" : ""}" href="/gift-tax/${c.slug}/">${RELATION_LABELS[c.relation]} ${formatKoreanManwonLabel(c.amountManwon)}</a>`
          )
          .join("")}
      </div>
    </section>
  `;

  writePage(
    "/gift-tax/",
    renderLayout({
      routePath: "/gift-tax/",
      title: `증여세 계산기 ${DATA.year} · 10년 공제 한도·혼인출산 1억·신고 3%`,
      description: `증여 금액과 관계(배우자 6억·성년 자녀 5,000만·혼인출산 1억)만 넣으면 ${DATA.year}년 증여세와 자진신고 3% 공제 후 납부세액을 바로 계산합니다.`,
      appendSiteName: false,
      activeNav: "gift-tax",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "증여세", href: "/gift-tax/" }],
      faqs: giftFaqs,
      bodyHtml: `
        <header class="page-head">
          <h1>${DATA.year} 증여세 계산기</h1>
          <p class="subtitle">받는 금액과 주는 사람과의 관계로 내야 할 증여세를 계산합니다.</p>
        </header>
        ${renderGiftTaxWidget(10000, "adultChild")}
        ${renderAdSlot("calcMid")}
        ${renderTaxTipsSection("giftTax")}
        ${renderAffiliateCard("giftTax")}
          ${renderPartnerCard("giftTax")}
          ${renderOfficialLinks("giftTax")}
        ${matrixLinks(null)}
        ${renderFaqSection(giftFaqs)}
      `
    })
  );

  cases.forEach((c, idx) => {
    const relLabel = RELATION_LABELS[c.relation];
    const amtLabel = formatKoreanManwonLabel(c.amountManwon);
    const giftWon = c.amountManwon * 10000;
    const res = Calc.calcGiftTax(giftWon, c.relation, DATA);
    const resMarriage = Calc.calcGiftTax(giftWon, "adultChild", DATA, { marriageBirth: 100000000 });
    const prev = idx > 0 ? { href: `/gift-tax/${cases[idx - 1].slug}/`, label: `${RELATION_LABELS[cases[idx - 1].relation]} ${formatKoreanManwonLabel(cases[idx - 1].amountManwon)}` } : null;
    const next = idx < cases.length - 1 ? { href: `/gift-tax/${cases[idx + 1].slug}/`, label: `${RELATION_LABELS[cases[idx + 1].relation]} ${formatKoreanManwonLabel(cases[idx + 1].amountManwon)}` } : null;
    const giftCompareRows = [
      { label: "배우자 (공제 6억 원)", rel: "spouse", opts: {}, current: c.relation === "spouse" },
      { label: "성년 자녀 (공제 5,000만 원)", rel: "adultChild", opts: {}, current: c.relation === "adultChild" },
      { label: "성년 자녀 + 혼인·출산 공제 (1억 5,000만 원)", rel: "adultChild", opts: { marriageBirth: 100000000 }, current: false },
      { label: "미성년 자녀 (공제 2,000만 원)", rel: "minorChild", opts: {}, current: c.relation === "minorChild" },
      { label: "기타 친족 (공제 1,000만 원)", rel: "relative", opts: {}, current: c.relation === "relative" }
    ];
    const giftCompare = renderCompareTable({
      title: `증여액 ${amtLabel} 관계별 증여세 비교`,
      subtitle: "동일인 10년 내 합산 증여 없음·기한 내 자진신고(3% 공제) 기준입니다.",
      headers: [
        { label: "수증자 관계" },
        { label: "적용 공제액", num: true },
        { label: "과세표준", num: true },
        { label: "신고공제(3%)", num: true },
        { label: "최종 납부세액", num: true }
      ],
      rows: giftCompareRows.map((row) => {
        const g = Calc.calcGiftTax(giftWon, row.rel, DATA, row.opts);
        return {
          current: row.current,
          cells: [
            row.label,
            Calc.formatWon(g.deductionApplied),
            Calc.formatWon(g.taxBase),
            Calc.formatWon(g.voluntaryCredit),
            Calc.formatWon(g.finalTax)
          ]
        };
      })
    });
    const faqs = [
      {
        q: `${relLabel}에게 ${amtLabel}을 증여하면 증여세가 얼마 나오나요?`,
        a: `10년 내 이전 증여가 없고 증여일이 속한 달의 말일부터 3개월 이내 자진신고(3% 세액공제)할 경우 증여재산공제 ${Calc.formatWon(res.deductionApplied)}을 제외한 과세표준 ${Calc.formatWon(res.taxBase)} 기준으로 최종 납부세액은 ${Calc.formatWon(res.finalTax)}입니다.`
      },
      {
        q: `성년 자녀에게 결혼·출산 자금으로 ${amtLabel}을 증여하면 세금이 줄어드나요?`,
        a: `혼인신고일 전후 2년 또는 자녀 출생일부터 2년 이내라면 기본 5,000만 원에 혼인·출산 공제 1억 원(총 1억 5,000만 원)을 합산 적용해 최종 증여세가 ${Calc.formatWon(resMarriage.finalTax)}로 줄어듭니다.`
      }
    ];
    const related = renderRelatedCalcs([
      { title: "주택 취등록세", desc: "증여받은 자금으로 주택 매수 시 취등록세 확인", href: "/real-estate/" },
      { title: "해외주식 양도세", desc: "배우자 증여 활용 해외주식 절세 시뮬레이션", href: "/stock-tax/" },
      { title: "전월세 전환율", desc: "전세·월세 자금 계획 시 적정 월세 산출", href: "/jeonse/" }
    ]);
    const isSpouse15 = c.slug === "spouse-15-eok";
    writePage(
      `/gift-tax/${c.slug}/`,
      renderLayout({
        routePath: `/gift-tax/${c.slug}/`,
        title: isSpouse15
          ? `15억 증여세 ${DATA.year}년 얼마? 배우자 ${Calc.formatWon(res.finalTax)} · 공제 계산`
          : `${relLabel} ${amtLabel} 증여세 (${Calc.formatWon(res.finalTax)})`,
        description: isSpouse15
          ? `배우자에게 15억 원을 증여하면 6억 공제와 3개월 자진신고 3% 공제 적용 시 ${DATA.year}년 증여세는 ${Calc.formatWon(res.finalTax)}입니다. 자녀·친족 15억 증여세도 비교하세요.`
          : `${relLabel}에게 ${amtLabel} 증여 시 공제 적용 및 자진신고 3% 공제 후 최종 증여세는 ${Calc.formatWon(res.finalTax)}입니다. 관계별·혼인출산 공제 비교표를 확인하세요.`,
        appendSiteName: !isSpouse15,
        activeNav: "gift-tax",
        priority: "0.75",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "증여세", href: "/gift-tax/" },
          { label: `${relLabel} ${amtLabel}`, href: `/gift-tax/${c.slug}/` }
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${relLabel} ${amtLabel} 증여세</h1>
            <p class="subtitle">증여재산공제 ${Calc.formatWon(res.deductionApplied)} 적용 및 자진신고 3% 공제 시 납부세액은 <strong>${Calc.formatWon(res.finalTax)}</strong>입니다.</p>
          </header>
          ${renderGiftTaxWidget(c.amountManwon, c.relation)}
          ${renderAdSlot("pseoMid")}
          ${giftCompare}
          ${renderTaxTipsSection("giftTax")}
        ${renderAffiliateCard("giftTax")}
          ${renderPartnerCard("giftTax")}
          ${renderOfficialLinks("giftTax")}
          ${related}
          ${renderPrevNext(prev, next)}
          ${renderFaqSection(faqs)}
          ${matrixLinks(c.slug)}
        `
      })
    );
  });
}

/* HOME PAGE */
function buildHomePage() {
  writePage(
    "/",
    renderLayout({
      routePath: "/",
      title: `${DATA.siteTagline}`,
      description: `${DATA.year}년 한국 세금·금융 계산기 ${CALC_TOTAL}종. 연말정산, 맞벌이 절세, 종합소득세, 연봉 실수령액, 프리랜서 3.3%, 상속세, 증여세, 부동산 양도세, 취등록세, 보유세, 부가세, 자동차세, 근로장려금까지.`,
      activeNav: "home",
      priority: "1.0",
      breadcrumbs: [],
      bodyHtml: `
        <header class="page-head hero-head">
          <div class="page-head-row">
            <h1>${DATA.year} 세금·금융 실수령 계산기</h1>
            <span class="meta-tag">${CALC_TOTAL}종 무료 · ${DATA.updatedAt} 법령 기준</span>
          </div>
          <div class="home-search-wrap" role="search">
            <svg class="search-ico" width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.8"/>
              <path d="M13.8 13.8L18 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
            <input type="search" id="home-calc-search" class="home-search-input" placeholder="계산기 검색 (예: 연말정산, 퇴직금, 양도세, 부가세)" autocomplete="off" aria-label="계산기 검색" />
            <button type="button" id="home-calc-clear" class="home-search-clear" hidden aria-label="검색어 지우기">×</button>
          </div>
          <div class="stat-strip" aria-label="2026년 확정 법정 기준 요약">
            <div class="stat-item"><span>최저시급</span><strong class="num">${DATA.weeklyHoliday.minimumWage2026.toLocaleString("ko-KR")}원</strong></div>
            <div class="stat-item"><span>국민연금</span><strong class="num">${(DATA.salary.nationalPensionRate * 100).toFixed(2)}%</strong></div>
            <div class="stat-item"><span>건강보험</span><strong class="num">${(DATA.salary.healthInsuranceRate * 100).toFixed(3)}%</strong></div>
            <div class="stat-item"><span>실업급여 상한</span><strong class="num">${DATA.unemployment.dailyUpperLimit.toLocaleString("ko-KR")}원</strong></div>
          </div>
        </header>

        <div class="home-cat-tabs" role="tablist" aria-label="계산기 분야별 필터">
          <button type="button" class="cat-tab active" role="tab" aria-selected="true" data-cat-tab="all">전체 <span>20</span></button>
          <button type="button" class="cat-tab" role="tab" aria-selected="false" data-cat-tab="work">근로·연말 <span>7</span></button>
          <button type="button" class="cat-tab" role="tab" aria-selected="false" data-cat-tab="biz">사업·소득 <span>4</span></button>
          <button type="button" class="cat-tab" role="tab" aria-selected="false" data-cat-tab="property">부동산·차량 <span>5</span></button>
          <button type="button" class="cat-tab" role="tab" aria-selected="false" data-cat-tab="asset">투자·상속 <span>4</span></button>
        </div>

        <section class="home-cat-group" data-cat-group="work" aria-label="근로 · 연말정산 계산기">
          <div class="home-cat-head">
            <h2>근로 · 연말정산</h2>
            <span>7종</span>
          </div>
          <div class="directory-grid">
            <a class="dir-card" href="/year-end-tax/" data-keywords="연말정산 환급 카드 월세 연금저축 의료비 교육비 자녀 세액공제">
              <div class="dir-top"><span class="dir-cat">연말정산</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>연말정산 환급액 <span class="dir-badge-new">인기</span></h2>
              <p>카드·연금저축·월세·자녀공제 환급 예상액</p>
            </a>
            <a class="dir-card" href="/couple-tax/" data-keywords="맞벌이 부부 몰아주기 인적공제 의료비 절세 연말정산">
              <div class="dir-top"><span class="dir-cat">맞벌이 최적화</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>맞벌이 부부 절세</h2>
              <p>부양가족·의료비 최적 몰아주기 자동 탐색</p>
            </a>
            <a class="dir-card" href="/salary/" data-keywords="연봉 월급 실수령액 4대보험 근로소득세 급여 세후">
              <div class="dir-top"><span class="dir-cat">급여 · 4대보험</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>연봉 실수령액 <span class="dir-badge-new">인기</span></h2>
              <p>4대보험과 소득세를 뺀 월 실수령액</p>
            </a>
            <a class="dir-card" href="/severance/" data-keywords="퇴직금 IRP 퇴직소득세 이직 근속연수">
              <div class="dir-top"><span class="dir-cat">퇴직 · 이직</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>퇴직금 계산기</h2>
              <p>법정 퇴직금과 IRP 퇴직소득세</p>
            </a>
            <a class="dir-card" href="/unemployment/" data-keywords="실업급여 구직급여 고용보험 퇴사 수령액">
              <div class="dir-top"><span class="dir-cat">고용보험</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>실업급여 계산기</h2>
              <p>하루 구직급여와 총 수령액</p>
            </a>
            <a class="dir-card" href="/weekly-holiday/" data-keywords="주휴수당 최저시급 알바 단시간 근로 시급 월급">
              <div class="dir-top"><span class="dir-cat">단시간 근로</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>주휴수당 계산기</h2>
              <p>2026·2027 최저시급 주휴수당과 월급</p>
            </a>
            <a class="dir-card" href="/eitc/" data-keywords="근로장려금 자녀장려금 정부지원금 환급 맞벌이 단독">
              <div class="dir-top"><span class="dir-cat">정부 지원금</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>근로·자녀장려금</h2>
              <p>맞벌이 4,400만 확대 기준 예상 수령액</p>
            </a>
          </div>
        </section>

        <section class="home-cat-group" data-cat-group="biz" aria-label="사업 · 프리랜서 · 소득세 계산기">
          <div class="home-cat-head">
            <h2>사업 · 프리랜서 · 소득세</h2>
            <span>4종</span>
          </div>
          <div class="directory-grid">
            <a class="dir-card" href="/business-tax/" data-keywords="종합소득세 종소세 5월 사업소득 단순경비율 노란우산 3.3 환급">
              <div class="dir-top"><span class="dir-cat">5월 종소세</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>사업소득·종합소득세</h2>
              <p>단순경비율·노란우산·3.3% 환급 정산</p>
            </a>
            <a class="dir-card" href="/freelancer/" data-keywords="프리랜서 3.3 원천징수 세전 세후 역산 사업소득">
              <div class="dir-top"><span class="dir-cat">사업소득 원천징수</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>프리랜서 3.3%</h2>
              <p>3.3% 뗀 실수령액과 세전 금액 역산</p>
            </a>
            <a class="dir-card" href="/vat/" data-keywords="부가가치세 부가세 VAT 10% 공급가액 간이과세 일반과세 세금계산서">
              <div class="dir-top"><span class="dir-cat">부가세 10%</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>부가가치세(VAT)</h2>
              <p>공급가액 역산 및 일반·간이과세 납부세액</p>
            </a>
            <a class="dir-card" href="/other-income/" data-keywords="기타소득세 8.8 강연료 원고료 필요경비 60% 분리과세">
              <div class="dir-top"><span class="dir-cat">강연료 · 원고료</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>기타소득세 8.8%</h2>
              <p>필요경비 60% 공제 및 300만 분리과세</p>
            </a>
          </div>
        </section>

        <section class="home-cat-group" data-cat-group="property" aria-label="부동산 · 차량 계산기">
          <div class="home-cat-head">
            <h2>부동산 · 차량</h2>
            <span>5종</span>
          </div>
          <div class="directory-grid">
            <a class="dir-card" href="/real-estate/" data-keywords="주택 취등록세 취득세 아파트 부동산 매수 다주택 생애최초">
              <div class="dir-top"><span class="dir-cat">주택 매수</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>주택 취등록세</h2>
              <p>다주택 중과·생애최초·출산 감면 반영</p>
            </a>
            <a class="dir-card" href="/transfer-tax/" data-keywords="부동산 양도소득세 양도세 아파트 매도 1주택 비과세 장특공제">
              <div class="dir-top"><span class="dir-cat">주택 매도</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>부동산 양도소득세</h2>
              <p>1주택 12억 비과세와 장특공제 80%</p>
            </a>
            <a class="dir-card" href="/holding-tax/" data-keywords="보유세 재산세 종부세 종합부동산세 공시가격 아파트">
              <div class="dir-top"><span class="dir-cat">재산세 · 종부세</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>보유세 계산기</h2>
              <p>2026 1주택 43~45% 특례와 종부세 12억 공제</p>
            </a>
            <a class="dir-card" href="/jeonse/" data-keywords="전월세 전환율 보증금 월세 전세 임대차 집세">
              <div class="dir-top"><span class="dir-cat">임대차</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>전월세 전환율</h2>
              <p>보증금을 월세로 바꿀 때 법정 상한과 월세</p>
            </a>
            <a class="dir-card" href="/car-tax/" data-keywords="자동차세 취득세 전기차 하이브리드 배기량 연납 차량">
              <div class="dir-top"><span class="dir-cat">자동차 · 전기차</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>자동차세·취득세</h2>
              <p>배기량·차령·1월 연납(실효 4.58%)과 전기차 감면</p>
            </a>
          </div>
        </section>

        <section class="home-cat-group" data-cat-group="asset" aria-label="투자 · 상속 · 증여 계산기">
          <div class="home-cat-head">
            <h2>투자 · 상속 · 증여</h2>
            <span>4종</span>
          </div>
          <div class="directory-grid">
            <a class="dir-card" href="/stock-tax/" data-keywords="해외주식 미국주식 서학개미 양도세 250만 22% 주식">
              <div class="dir-top"><span class="dir-cat">해외투자</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>해외주식 양도세</h2>
              <p>250만 원 공제 후 22% 및 RIA 감면</p>
            </a>
            <a class="dir-card" href="/financial-tax/" data-keywords="금융소득종합과세 이자 배당 2000만 건보료 투자">
              <div class="dir-top"><span class="dir-cat">이자 · 배당</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>금융소득종합과세</h2>
              <p>연 2,000만 원 초과 추가세액과 건보료 체크</p>
            </a>
            <a class="dir-card" href="/gift-tax/" data-keywords="증여세 가족 사전증여 혼인 출산 1억 공제 자녀">
              <div class="dir-top"><span class="dir-cat">사전 증여</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>증여세 계산기</h2>
              <p>관계별 공제와 혼인·출산 1억 공제</p>
            </a>
            <a class="dir-card" href="/inheritance-tax/" data-keywords="상속세 일괄공제 배우자공제 금융재산공제 유산">
              <div class="dir-top"><span class="dir-cat">상속 설계</span><span class="dir-arrow" aria-hidden="true">→</span></div>
              <h2>상속세 계산기</h2>
              <p>일괄 5억·배우자공제·금융재산공제 반영</p>
            </a>
          </div>
        </section>

        <div class="home-search-empty" id="home-search-empty" hidden>
          <p>검색어와 일치하는 계산기가 없습니다.</p>
          <button type="button" class="btn-ghost" id="home-search-reset">전체 ${CALC_TOTAL}종 계산기 보기</button>
        </div>

        <aside class="tips-banner" aria-label="세금별 절세 꿀팁 안내">
          <div>
            <span class="tips-kicker">절세 가이드 · 20종 80가지 핵심 정리</span>
            <strong>${DATA.year} 세금별 절세 꿀팁 한눈에 보기</strong>
            <p>연말정산, 맞벌이 몰아주기, 종합소득세, 해외주식·부동산 양도세, 상속·증여세, 자동차세 연납까지 합법적으로 세금을 줄이는 핵심 80가지를 모았습니다.</p>
          </div>
          <a class="tips-banner-cta" href="/tips/">절세 꿀팁 전체 보기 →</a>
        </aside>

        ${renderAdSlot("homeMid")}

        ${GUIDES.length ? `<section class="section-block" data-home-guides aria-label="최근 올라온 ${GUIDE_LABEL}">
          <h2>최근 올라온 궁금한 세금</h2>
          <div class="official-grid">
            ${GUIDES.slice(0, 3).map((gd) => guideCard(gd, true)).join("")}
          </div>
          <a class="official-more" href="/guide/">${GUIDE_LABEL} 전체 보기 →</a>
        </section>` : ""}

        <section class="section-block official-links">
          <h2>신고·신청은 공식 사이트에서</h2>
          <div class="official-grid">
            <a class="official-card" href="https://www.hometax.go.kr" target="_blank" rel="noopener noreferrer"><strong>국세청 홈택스 <span aria-hidden="true">↗</span></strong><span>연말정산, 종합소득세, 양도세, 상속·증여세 신고</span></a>
            <a class="official-card" href="https://www.wetax.go.kr" target="_blank" rel="noopener noreferrer"><strong>위택스 <span aria-hidden="true">↗</span></strong><span>취득세·재산세·자동차세 등 지방세 신고·납부</span></a>
            <a class="official-card" href="https://www.work24.go.kr" target="_blank" rel="noopener noreferrer"><strong>고용24 <span aria-hidden="true">↗</span></strong><span>실업급여 신청·실업인정</span></a>
            <a class="official-card" href="https://www.4insure.or.kr" target="_blank" rel="noopener noreferrer"><strong>4대사회보험 정보연계센터 <span aria-hidden="true">↗</span></strong><span>4대보험료 모의계산·가입내역</span></a>
          </div>
          <a class="official-more" href="/links/">공식 사이트·상담 전화 전체 보기 →</a>
        </section>

        <section class="section-block">
          <h2>자주 찾는 구간 바로가기</h2>
          <div class="link-matrix">
            <a class="matrix-pill" href="/year-end-tax/">2026 연말정산 환급금 계산기</a>
            <a class="matrix-pill" href="/year-end-tax/card-deduction/">신용카드 공제한도 계산기</a>
            <a class="matrix-pill" href="/year-end-tax/pension-irp/">연금저축·IRP 최대 148.5만</a>
            <a class="matrix-pill" href="/year-end-tax/monthly-rent/">2026 월세 세액공제 계산기</a>
            <a class="matrix-pill" href="/year-end-tax/education-deduction/">2026 교육비 공제 (예체능·대학생)</a>
            <a class="matrix-pill" href="/year-end-tax/medical-deduction/">의료비 세액공제 (3% 초과)</a>
            <a class="matrix-pill" href="/year-end-tax/child-credit/">2026 자녀세액공제 (25·55만)</a>
            <a class="matrix-pill" href="/year-end-tax/checklist/">12월 막판 절세 체크리스트</a>
            <a class="matrix-pill" href="/year-end-tax/mid-year/">중도퇴사·중도입사·이직 연말정산</a>
            <a class="matrix-pill" href="/year-end-tax/couple-deduction/">맞벌이 항목별 몰아주기 비교</a>
            <a class="matrix-pill" href="/severance/retirement-tax/">퇴직소득세·세후 퇴직금 계산기</a>
            <a class="matrix-pill" href="/couple-tax/">맞벌이 부부 최적 몰아주기</a>
            <a class="matrix-pill" href="/salary/2026-vs-2025/">2026 vs 2025·2027 실수령액 비교</a>
            <a class="matrix-pill" href="/pension/2027-contribution/">2027 국민연금 보험료 계산기</a>
            <a class="matrix-pill" href="/welfare/2027-livelihood-housing/">2027 생계급여 계산 · 주거급여</a>
            <a class="matrix-pill" href="/salary/3000-manwon/">연봉 3,000만 원 실수령액</a>
            <a class="matrix-pill" href="/salary/4000-manwon/">연봉 4,000만 원 실수령액</a>
            <a class="matrix-pill" href="/salary/5000-manwon/">연봉 5,000만 원 실수령액</a>
            <a class="matrix-pill" href="/salary/10000-manwon/">연봉 1억 원 실수령액</a>
            <a class="matrix-pill" href="/guide/refund-decreased/">연말정산 환급이 줄었다면 확인할 4가지</a>
            <a class="matrix-pill" href="/guide/raise-take-home/">연봉 인상분 실수령액이 덜 느는 이유</a>
            <a class="matrix-pill" href="/car-tax/january-prepay/">자동차세 1월 연납 할인 총정리</a>
            <a class="matrix-pill" href="/car-tax/hybrid/">하이브리드 자동차세·취득세</a>
            <a class="matrix-pill" href="/car-tax/ev/">전기차 자동차세·취득세</a>
            <a class="matrix-pill" href="/business-tax/#calc-basis">종합소득세 계산법 (경비율·3.3% 정산)</a>
            <a class="matrix-pill" href="/inheritance-tax/#calc-basis">상속세 계산법 (일괄·배우자 공제)</a>
            <a class="matrix-pill" href="/transfer-tax/#calc-basis">1주택 양도세 계산법 (12억 비과세)</a>
            <a class="matrix-pill" href="/holding-tax/#calc-basis">보유세 계산법 (재산세·종부세)</a>
            <a class="matrix-pill" href="/weekly-holiday/2027-minimum-wage/">2027 최저임금 10,700원 비교</a>
            <a class="matrix-pill" href="/stock-tax/#calc-basis">해외주식 양도세 계산법 (250만 공제)</a>
            <a class="matrix-pill" href="/gift-tax/#calc-basis">증여세 계산법 (10년 합산 공제)</a>
            <a class="matrix-pill" href="/real-estate/#calc-basis">주택 취득세 계산법 (6~9억 구간)</a>
          </div>
        </section>
      `
    })
  );
}

/* 궁금한 세금(FAQ): 질문형 해설 글 목록(/guide/)과 개별 글(/guide/{slug}/) */
function renderGuideBlock(block) {
  if (block.type === "h2") return `<h2>${escapeHtml(block.text)}</h2>`;
  if (block.type === "p") return `<p>${block.html}</p>`;
  if (block.type === "ul") return `<ul>${block.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>`;
  return "";
}

function buildGuidePages() {
  if (!GUIDES.length) return;
  GUIDES.forEach((gd) => {
    const routePath = `/guide/${gd.slug}/`;
    const parts = [];
    let prose = [];
    const flush = () => {
      if (prose.length) parts.push(`<section class="section-block prose-sheet">${prose.join("\n")}</section>`);
      prose = [];
    };
    gd.sections.forEach((block) => {
      if (block.type === "table") {
        flush();
        parts.push(
          renderCompareTable({
            title: block.title,
            subtitle: block.subtitle,
            headers: block.headers.map((h) => ({ label: h })),
            rows: block.rows.map((cells) => ({ cells }))
          })
        );
      } else {
        prose.push(renderGuideBlock(block));
      }
    });
    flush();
    const others = GUIDES.filter((o) => o.slug !== gd.slug).slice(0, 4);
    writePage(
      routePath,
      renderLayout({
        routePath,
        title: gd.title,
        description: gd.summary,
        activeNav: "guide",
        priority: "0.8",
        article: gd,
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: GUIDE_LABEL, href: "/guide/" },
          { label: gd.title, href: routePath }
        ],
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${escapeHtml(gd.title)}</h1>
            </div>
            <p class="subtitle">${escapeHtml(gd.summary)}</p>
            <p class="guide-meta">${escapeHtml(GUIDE_CALC_LABELS[gd.calc] || "")} · 작성 ${escapeHtml(gd.published)} · 최종 확인 ${escapeHtml(gd.reviewed)}</p>
          </header>
          ${parts[0] || ""}
          ${parts.slice(1).join("\n")}
          <section class="section-block prose-sheet" aria-label="근거">
            <h2>근거와 확인 기준</h2>
            <ul>${(gd.sources || []).map((s) => (s && typeof s === "object" && s.url ? `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label || s.url)}</a></li>` : `<li>${escapeHtml(s)}</li>`)).join("")}</ul>
            <p>${escapeHtml(gd.reviewed)} 기준으로 확인한 내용입니다. 개인 상황에 따라 결과가 다를 수 있으니 회사 연말정산 담당자나 국세청 상담센터(126)에서 한 번 더 확인하세요.</p>
          </section>
          ${renderRelatedCalcs(gd.related || [])}
          ${others.length ? `<section class="section-block" aria-label="다른 ${GUIDE_LABEL}"><h2>다른 궁금한 세금</h2><div class="official-grid">${others.map((o) => guideCard(o, false)).join("")}</div></section>` : ""}
        `
      })
    );
  });

  writePage(
    "/guide/",
    renderLayout({
      routePath: "/guide/",
      title: `${GUIDE_LABEL} · 계산기만으로 풀리지 않는 세금 질문`,
      description: "연말정산 환급, 연봉 실수령액, 퇴직금·실업급여처럼 자주 묻는 세금 질문을 법령 근거와 직접 계산한 예시로 풀어 둔 글 모음입니다.",
      activeNav: "guide",
      priority: "0.8",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: GUIDE_LABEL, href: "/guide/" }
      ],
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>${GUIDE_LABEL}</h1>
            <span class="meta-tag">${GUIDES.length}편</span>
          </div>
          <p class="subtitle">계산기만으로는 풀리지 않는 질문을 하나씩 정리했습니다. 글마다 근거 법령과 마지막 확인 날짜를 적어 둡니다.</p>
        </header>
        <section class="section-block" aria-label="${GUIDE_LABEL} 글 목록">
          <div class="official-grid">
            ${GUIDES.map((gd) => guideCard(gd, true)).join("")}
          </div>
        </section>
      `
    })
  );
}

function buildTipsPage() {
  const order = [
    "yearEndTax",
    "coupleTax",
    "salary",
    "businessTax",
    "freelancer",
    "vat",
    "otherIncome",
    "stockTax",
    "financialTax",
    "realEstate",
    "transferTax",
    "holdingTax",
    "giftTax",
    "inheritanceTax",
    "severance",
    "unemployment",
    "weeklyHoliday",
    "eitc",
    "carTax",
    "jeonse"
  ];
  const categories = order
    .map((key) => TAX_TIPS && TAX_TIPS.categories && TAX_TIPS.categories[key])
    .filter(Boolean);
  const totalTips = categories.reduce((acc, c) => acc + c.tips.length, 0);

  const tipsFaqs = [
    {
      q: "연말정산이나 종합소득세 공제를 놓쳤으면 나중에 돌려받을 수 있나요?",
      a: "네, 법정 신고기한이 지난 날부터 5년 이내에 국세청 홈택스(손택스)에서 '경정청구'를 신청하면 누락한 월세 세액공제·중소기업 청년 감면·부양가족 공제 등을 소급해 환급받을 수 있습니다."
    },
    {
      q: "세금이 0원인 증여나 해외주식 수익도 신고해야 하나요?",
      a: "증여세는 공제 한도(배우자 6억, 자녀 5,000만·2,000만 원) 이내라 납부세액이 0원이어도 신고해 두어야 10년 기산일과 향후 자금출처가 공식 인정됩니다. 해외주식은 수익 250만 원 이하로 납부세액이 없으면 가산세는 발생하지 않습니다."
    },
    {
      q: "절세 팁을 적용하기 전 개인별 세액은 어디서 확인하나요?",
      a: "각 세목별 섹션 우측의 계산기 바로가기에서 본인 금액과 조건을 먼저 시뮬레이션하고, 실제 신고·납부는 국세청 홈택스(126)나 위택스(지방세)에서 최종 확인하세요."
    }
  ];

  const jumpPills = categories
    .map((c) => `<a class="matrix-pill" href="#${escapeHtml(c.slug)}">${escapeHtml(c.shortLabel)}</a>`)
    .join("");

  const sectionsHtml = categories
    .map(
      (cat, idx) => `
      <section class="section-block tips-hub-group" id="${escapeHtml(cat.slug)}" aria-label="${escapeHtml(cat.title)}">
        <div class="tips-head">
          <div class="tips-head-title">
            <span class="tips-kicker">${String(idx + 1).padStart(2, "0")} · ${escapeHtml(cat.shortLabel)}</span>
            <h2>${escapeHtml(cat.title)}</h2>
          </div>
          <a class="tips-calc-btn" href="${escapeHtml(cat.calcHref)}">${escapeHtml(cat.calcLabel)} →</a>
        </div>
        ${cat.subtitle ? `<p class="tips-sub">${escapeHtml(cat.subtitle)}</p>` : ""}
        <div class="tips-grid">
          ${cat.tips
            .map(
              (tip, i) => `
            <article class="tip-card">
              <div class="tip-top">
                <span class="tip-num">TIP ${String(i + 1).padStart(2, "0")}</span>
                <span class="tip-tag">${escapeHtml(tip.tag)}</span>
              </div>
              <h3>${escapeHtml(tip.title)}</h3>
              <p>${escapeHtml(tip.body)}</p>
              ${tip.caution ? `<div class="tip-caution">주의 · ${escapeHtml(tip.caution)}</div>` : ""}
            </article>`
            )
            .join("")}
        </div>
      </section>
      ${idx === 3 || idx === 9 || idx === 15 ? renderAdSlot("pseoMid") : ""}
    `
    )
    .join("");

  writePage(
    "/tips/",
    renderLayout({
      routePath: "/tips/",
      title: `${DATA.year} 세금별 절세 꿀팁 총정리 (${totalTips}가지 핵심 체크)`,
      description: `${DATA.year}년 법령 기준 연말정산, 맞벌이 절세, 종합소득세, 해외주식·부동산 양도세, 상속·증여세, 보유세, 부가세, 자동차세까지 세금별 절세 꿀팁 ${totalTips}가지를 한곳에 모았습니다.`,
      activeNav: "tips",
      priority: "0.9",
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "절세 꿀팁 모음", href: "/tips/" }],
      faqs: tipsFaqs,
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>${DATA.year} 세금별 절세 꿀팁 총정리</h1>
            <span class="meta-tag">${categories.length}개 분야 · ${totalTips}가지 핵심 · ${escapeHtml(TAX_TIPS.updatedAt || DATA.updatedAt)} 기준</span>
          </div>
          <p class="subtitle">세목별로 가장 효과가 큰 공제·감면·신고 타이밍만 추렸습니다. 원하는 세금을 눌러 바로 이동하세요.</p>
          <nav class="link-matrix" aria-label="세금별 절세 꿀팁 바로가기">
            ${jumpPills}
          </nav>
        </header>
        ${renderAdSlot("calcMid")}
        ${sectionsHtml}
        ${renderFaqSection(tipsFaqs)}
      `
    })
  );
}

function buildLinksPage() {
  const groups = [
    { key: "yearEndTax", title: "연말정산 환급액", calc: "/year-end-tax/" },
    { key: "coupleTax", title: "맞벌이 부부 절세", calc: "/couple-tax/" },
    { key: "salary", title: "연봉·4대보험", calc: "/salary/" },
    { key: "businessTax", title: "사업소득·종합소득세", calc: "/business-tax/" },
    { key: "freelancer", title: "프리랜서 3.3%", calc: "/freelancer/" },
    { key: "vat", title: "부가가치세(VAT)", calc: "/vat/" },
    { key: "otherIncome", title: "기타소득세(8.8%)", calc: "/other-income/" },
    { key: "severance", title: "퇴직금·퇴직연금(IRP)", calc: "/severance/" },
    { key: "unemployment", title: "실업급여(구직급여)", calc: "/unemployment/" },
    { key: "weeklyHoliday", title: "최저임금·주휴수당", calc: "/weekly-holiday/" },
    { key: "eitc", title: "근로·자녀장려금", calc: "/eitc/" },
    { key: "stockTax", title: "해외주식 양도소득세", calc: "/stock-tax/" },
    { key: "financialTax", title: "금융소득종합과세", calc: "/financial-tax/" },
    { key: "realEstate", title: "주택 취득세", calc: "/real-estate/" },
    { key: "transferTax", title: "부동산 양도소득세", calc: "/transfer-tax/" },
    { key: "holdingTax", title: "보유세(재산세·종부세)", calc: "/holding-tax/" },
    { key: "giftTax", title: "증여세", calc: "/gift-tax/" },
    { key: "inheritanceTax", title: "상속세", calc: "/inheritance-tax/" },
    { key: "carTax", title: "자동차세·차량 취득세", calc: "/car-tax/" },
    { key: "jeonse", title: "전월세·임대차", calc: "/jeonse/" }
  ];
  const faqs = [
    {
      q: "세금 신고는 어디서 하나요?",
      a: "종합소득세·양도소득세·증여세 등 국세는 국세청 홈택스(모바일은 손택스), 취득세 등 지방세는 위택스(서울은 이택스)에서 신고·납부합니다."
    },
    {
      q: "전화로 상담받을 수 있나요?",
      a: "국세는 국세청 126, 퇴직금·주휴수당·실업급여는 고용노동부 1350, 국민연금은 1355, 건강보험은 1577-1000에서 무료 상담을 받을 수 있습니다."
    }
  ];
  writePage(
    "/links/",
    renderLayout({
      routePath: "/links/",
      title: "세금·노동 공식 사이트 모음 (홈택스·위택스·고용24)",
      description: "국세청 홈택스, 위택스, 고용24, 4대보험, 통합연금포털, 실거래가 등 세금·급여·부동산 신고와 조회에 필요한 정부·공공기관 사이트와 상담 전화번호 모음.",
      activeNav: "",
      priority: "0.6",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: "공식 사이트 모음", href: "/links/" }
      ],
      faqs,
      bodyHtml: `
        <header class="page-head">
          <h1>세금·노동 공식 사이트 모음</h1>
          <p class="subtitle">계산한 뒤 실제로 신고하고 신청할 수 있는 정부·공공기관 사이트입니다. 모두 공식 주소이며 광고 링크가 아닙니다.</p>
        </header>
        ${groups
          .map(
            (g) => `
          <section class="section-block official-links">
            <h2>${escapeHtml(g.title)} <a class="official-calc-link" href="${g.calc}">계산기 →</a></h2>
            <div class="official-grid">
              ${(DATA.officialLinks[g.key] || [])
                .map(
                  (l) => `<a class="official-card" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(l.label)} <span aria-hidden="true">↗</span></strong><span>${escapeHtml(l.desc)}</span></a>`
                )
                .join("")}
            </div>
          </section>`
          )
          .join("")}
        <section class="section-block">
          <h2>무료 전화 상담</h2>
          <div class="official-grid">
            ${(DATA.helplines || [])
              .map(
                (h) => `<a class="official-card" href="tel:${escapeHtml(h.number.replace(/-/g, ""))}"><strong>${escapeHtml(h.label)} · ${escapeHtml(h.number)}</strong><span>${escapeHtml(h.desc)}</span></a>`
              )
              .join("")}
          </div>
        </section>
        ${renderAdSlot("calcMid")}
        ${renderFaqSection(faqs)}
      `
    })
  );
}

function buildTrustPages() {
  const contactEmail = DATA.contactEmail || "";
  const contactLink = contactEmail
    ? `<a href="mailto:${escapeHtml(contactEmail)}">${escapeHtml(contactEmail)}</a>`
    : "";

  writePage(
    "/about/",
    renderLayout({
      routePath: "/about/",
      title: "사이트 소개 · 산출 기준 및 면책고지",
      description: `${DATA.siteName}의 ${DATA.year}년 한국 세금·금융·근로 계산기 ${CALC_TOTAL}종 산출 기준, 운영자·검토 방식, 공식 참고 출처 및 면책고지 안내.`,
      activeNav: "",
      priority: "0.5",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: "사이트 소개", href: "/about/" }
      ],
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>${escapeHtml(DATA.siteName)} 소개 · 면책고지</h1>
            <span class="meta-tag">${DATA.year}년 세율·요율 기준</span>
          </div>
          <p class="subtitle">세금, 4대보험, 부동산, 급여 계산을 누구나 쉽게 해볼 수 있도록 만든 무료 계산기입니다.</p>
        </header>

        <article class="prose-sheet">
          <h2>1. 제공 중인 계산기 (주제별 ${CALC_TOTAL}종)</h2>
          <p>상단 메뉴와 홈 화면에 있는 주제별 계산기 ${CALC_TOTAL}종입니다. 모든 계산은 브라우저에서 즉시 실행되며 서버에 개인정보를 저장하지 않습니다.</p>
          <h3>근로 · 연말정산</h3>
          <ul>
            <li><a href="/year-end-tax/">연말정산 환급액 계산기</a> — 신용카드·연금저축·월세·의료비·교육비·자녀 세액공제를 넣어 예상 환급액 또는 추가 납부액 계산</li>
            <li><a href="/couple-tax/">맞벌이 부부 절세 계산기</a> — 부양가족·의료비 등 공제를 부부 중 누구에게 몰아줄 때 세금이 가장 적은지 자동 비교</li>
            <li><a href="/salary/">연봉 실수령액 계산기</a> — 4대보험(국민연금·건강보험·장기요양보험·고용보험)과 소득세법 시행령 별표2 근로소득 간이세액표(2026. 2. 27. 개정) 원표 조회, 8~20세 자녀 공제, 원천징수 80/100/120%</li>
            <li><a href="/severance/">퇴직금 계산기</a> — 1일 평균임금 × 30일 × 재직일수/365 법정 퇴직금, 근속연수공제·환산급여공제 퇴직소득세, IRP 이전(과세이연) 여부</li>
            <li><a href="/unemployment/">실업급여 계산기</a> — 평균임금 60%, 상한 68,100원, 최저임금·1일 소정근로시간 연동 하한, 연령·피보험기간별 소정급여일수</li>
            <li><a href="/weekly-holiday/">주휴수당 계산기</a> — 주 15시간 이상 주휴수당, 5인 이상 사업장 연장근로 50% 가산, 월 환산 급여(주 40시간 = 209시간)</li>
            <li><a href="/eitc/">근로·자녀장려금 계산기</a> — 단독·홑벌이·맞벌이 가구별 소득 기준(맞벌이 4,400만 원 확대 기준)으로 예상 수령액 계산</li>
          </ul>
          <h3>사업 · 프리랜서</h3>
          <ul>
            <li><a href="/business-tax/">종합소득세 계산기</a> — 단순경비율, 노란우산공제, 3.3% 원천징수 세액 정산으로 5월 신고 예상 세액·환급액 계산</li>
            <li><a href="/freelancer/">프리랜서 3.3% 계산기</a> — 사업소득 원천징수(소득세 3% + 지방소득세 소득세의 10%) 정산 및 세후→세전 역산</li>
            <li><a href="/vat/">부가가치세(VAT) 계산기</a> — 공급가액과 부가세 10% 역산, 일반·간이과세자 납부세액 계산</li>
            <li><a href="/other-income/">기타소득세 계산기</a> — 강연료·원고료 등 필요경비 60% 공제 뒤 8.8% 원천징수, 300만 원 이하 분리과세 선택</li>
          </ul>
          <h3>부동산 · 차량</h3>
          <ul>
            <li><a href="/real-estate/">주택 취등록세 계산기</a> — 표준세율(1~3%), 조정대상지역·주택 수별 8%·12% 중과, 중과 시 교육세 0.4%·농특세 0.6/1.0%, 생애최초·출산 감면</li>
            <li><a href="/transfer-tax/">부동산 양도소득세 계산기</a> — 1세대 1주택 12억 원 비과세, 장기보유특별공제(최대 80%) 반영</li>
            <li><a href="/holding-tax/">보유세 계산기</a> — 재산세(2026년 1주택 공정시장가액비율 43~45% 특례)와 종합부동산세(1주택 12억 원 공제)</li>
            <li><a href="/jeonse/">전월세 전환율 계산기</a> — 보증금 차액과 전환율 기준 월세, 주택임대차보호법상 전환율 상한(기준금리 + 2%p) 자동 적용</li>
            <li><a href="/car-tax/">자동차세·취득세 계산기</a> — 배기량·차령별 자동차세, 1월 연납 할인, 전기차·하이브리드 감면</li>
          </ul>
          <h3>투자 · 상속 · 증여</h3>
          <ul>
            <li><a href="/stock-tax/">해외주식 양도소득세 계산기</a> — 연간 250만 원 기본공제, 손익통산, 2026 국내시장복귀계좌(RIA) 소득공제 후 22%(양도세 20% + 지방소득세)</li>
            <li><a href="/financial-tax/">금융소득종합과세 계산기</a> — 이자·배당 연 2,000만 원 초과분의 추가 세액과 건강보험료 영향 확인</li>
            <li><a href="/gift-tax/">증여세 계산기</a> — 수증자 기준 10년 공제 한도, 혼인·출산 1억 공제, 세대생략 할증, 기납부세액공제, 누진세율, 신고세액공제 3%, 과세최저한 50만 원</li>
            <li><a href="/inheritance-tax/">상속세 계산기</a> — 일괄공제 5억 원, 배우자공제, 금융재산공제 반영</li>
          </ul>
          <p>주제별 계산기에서 한 항목만 따로 계산하는 세부 계산기도 있습니다: 연말정산 <a href="/year-end-tax/card-deduction/">신용카드</a>·<a href="/year-end-tax/pension-irp/">연금저축·IRP</a>·<a href="/year-end-tax/monthly-rent/">월세</a>·<a href="/year-end-tax/medical-deduction/">의료비</a>·<a href="/year-end-tax/education-deduction/">교육비</a>·<a href="/year-end-tax/child-credit/">자녀</a> 공제, <a href="/year-end-tax/mid-year/">중도퇴사·이직 연말정산</a>, <a href="/year-end-tax/couple-deduction/">맞벌이 항목별 몰아주기</a>, <a href="/severance/retirement-tax/">세후 퇴직금</a>, <a href="/salary/2026-vs-2025/">2026·2025 실수령액 비교</a>, <a href="/pension/2027-contribution/">2027 국민연금 보험료</a>, <a href="/welfare/2027-livelihood-housing/">2027 생계·주거급여 모의계산</a>, <a href="/weekly-holiday/2027-minimum-wage/">2027 최저임금 월급</a>.</p>

          <h2>2. 세율·요율 공식 참고 출처</h2>
          <p>모든 계산 로직은 대한민국 관계 기관의 공개 법령과 고시 자료를 바탕으로 주기적으로 점검합니다.</p>
          <ul>
            <li>소득세·양도소득세·증여세: <a href="https://www.hometax.go.kr" target="_blank" rel="noopener noreferrer">국세청 홈택스</a></li>
            <li>지방세(취득세·지방교육세): <a href="https://www.wetax.go.kr" target="_blank" rel="noopener noreferrer">위택스(WeTax)</a></li>
            <li>실업급여·최저임금·근로기준: <a href="https://www.work24.go.kr" target="_blank" rel="noopener noreferrer">고용24</a> 및 <a href="https://www.moel.go.kr" target="_blank" rel="noopener noreferrer">고용노동부</a></li>
            <li>금융상품·임대차 참고: <a href="https://fine.fss.or.kr" target="_blank" rel="noopener noreferrer">금융감독원 파인</a> 및 <a href="https://www.khug.or.kr" target="_blank" rel="noopener noreferrer">주택도시보증공사(HUG)</a></li>
            <li>법령 원문: <a href="https://www.law.go.kr" target="_blank" rel="noopener noreferrer">국가법령정보센터</a> (소득세법 시행령 별표2, 지방세법 제11조·제13조의2, 지방세특례제한법 제36조의3·제36조의5, 상속세 및 증여세법 제53조·제53조의2·제57조, 조세특례제한법 제91조의26, 고용보험법 제45·46조, 근로자퇴직급여 보장법 제9조, 주택임대차보호법 시행령 제9조)</li>
          </ul>
          <p>최종 법령 대조일: ${DATA.updatedAt}. 한국은행 기준금리 ${DATA.jeonse.baseRate.toFixed(2)}%(${DATA.jeonse.baseRateAsOf}), 조정대상지역은 2026년 7월 1일 지정 현황을 반영했습니다.</p>
          <p>점검 방식: 매월 2일 국가법령정보센터(법제처) Open API로 관련 법령(소득세법·지방세법·상속세 및 증여세법·조세특례제한법·4대보험·근로기준법 등)의 현행·시행예정 개정을 자동 대조하고, 개정이 감지되면 세율·요율을 다시 확인합니다(최근 대조: ${escapeHtml(LAW_VERSIONS.checkedAt || DATA.updatedAt)}). 사이트를 새로 배포할 때마다 법령 원문과 고시로 검산한 기대값으로 계산기 단위 테스트를 먼저 통과해야 배포됩니다. 각 계산기 페이지의 '계산 순서·근거 법령·계산 예시' 섹션에서 조문 원문으로 바로 이동할 수 있습니다.</p>

          <h2>3. 면책고지 (Disclaimer)</h2>
          <p>${escapeHtml(DATA.siteName)}의 모든 계산 결과는 일반적인 법정 요율을 적용한 <strong>참고용 추정치</strong>입니다. 비과세 항목 구성, 부양가족·자녀 세액공제, 생애최초·신혼부부 감면, 조정대상지역 여부, 과거 10년 내 합산 증여 이력 등 개인별 특수 조건에 따라 실제 신고·납부 세액과 차이가 발생할 수 있습니다. 실제 세무 신고나 계약 결정 전에는 반드시 관할 세무서, 홈택스 모의계산 또는 세무 전문가의 확인을 받으시기 바랍니다.</p>

          <h2>4. 운영자와 문의</h2>
          <p>이 사이트는 GM Corporation이 운영합니다. 계산기와 해설 글만 제공하며, 세무 상담·대리 신고·회원 가입 서비스는 하지 않습니다.</p>
          <p>궁금한 세금(FAQ) 글에는 작성일과 최종 확인일을 적고, 근거로 쓴 국세청 자료와 법령 원문 링크를 글에 함께 붙입니다. 세율이나 일정이 바뀌면 글과 계산기를 고친 뒤 최종 확인일을 새로 적습니다.</p>
          <p>계산 공식 오류 제보, 신규 계산기 제안, 세율 개정 반영 요청은 이메일로 보내주시면 확인 후 반영합니다. 문의: ${contactLink}</p>
        </article>
      `
    })
  );

  writePage(
    "/privacy/",
    renderLayout({
      routePath: "/privacy/",
      title: "개인정보처리방침",
      description: `${DATA.siteName} 개인정보처리방침. 브라우저 내 클라이언트 계산 방식 및 쿠키·광고·접속 통계 안내.`,
      activeNav: "",
      priority: "0.4",
      breadcrumbs: [
        { label: "홈", href: "/" },
        { label: "개인정보처리방침", href: "/privacy/" }
      ],
      bodyHtml: `
        <header class="page-head">
          <div class="page-head-row">
            <h1>개인정보처리방침</h1>
            <span class="meta-tag">시행일: ${DATA.updatedAt}</span>
          </div>
          <p class="subtitle">${escapeHtml(DATA.siteName)}는 이용자의 급여·자산·세금 입력 정보를 서버로 전송하거나 저장하지 않습니다.</p>
        </header>

        <article class="prose-sheet">
          <h2>1. 개인정보의 수집 및 처리 방식</h2>
          <p>${escapeHtml(DATA.siteName)}는 회원가입 없이 누구나 이용할 수 있는 정적 웹 계산기 서비스입니다. 이용자가 연봉, 보증금, 증여액, 주식 수익 등 계산기에 입력하는 모든 수치는 <strong>이용자의 웹 브라우저 내부(클라이언트 측 JavaScript)에서만 즉시 계산</strong>되며, 외부 서버로 전송·저장·수집되지 않습니다.</p>

          <h2>2. 쿠키(Cookie) 및 자동 수집 정보</h2>
          <p>본 사이트는 서비스 품질 개선과 무료 운영 유지를 위해 아래 제3자 도구를 사용합니다.</p>
          <ul>
            <li><strong>웹 접속 통계 (Google Analytics 등)</strong>: 방문 페이지, 체류 시간, 기기 유형 등 개인을 직접 식별하지 않는 익명화된 트래픽 통계 분석</li>
            <li><strong>제휴 링크 (링크프라이스)</strong>: "광고"로 표시된 제휴 링크를 누르면 성과 확인을 위해 링크프라이스와 제휴사가 쿠키를 사용할 수 있습니다. 계산기에 입력한 값은 전달되지 않습니다.</li>
            <li><strong>광고 서비스 (Google AdSense)</strong>: 본 사이트는 Google AdSense 광고 코드를 게재합니다. Google을 포함한 제3자 광고 사업자는 쿠키를 사용해 이용자의 이 사이트 및 다른 사이트 방문 기록을 바탕으로 광고를 제공합니다.</li>
          </ul>
          <p>이용자는 브라우저 설정에서 쿠키 저장을 거부하거나, <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Google 광고 설정</a>에서 맞춤형 광고를 비활성화할 수 있습니다.</p>

          <h2>3. 외부 링크에 대한 책임</h2>
          <p>본 사이트에는 국세청 홈택스, 위택스, 고용24 등 외부 공식 기관 또는 제휴 안내 페이지로 연결되는 링크가 포함되어 있습니다. 외부 사이트 이동 후의 개인정보 처리는 해당 사이트의 개인정보처리방침을 따릅니다.</p>

          <h2>4. 개인정보 보호 문의</h2>
          <p>본 방침에 관한 문의는 이메일 ${contactLink} 로 받으며, 법령 또는 서비스 변경에 따라 방침이 개정될 경우 본 페이지를 통해 공지합니다.</p>
        </article>
      `
    })
  );

  writeRootFile(
    "404.html",
    renderLayout({
      routePath: "/404.html",
      title: "페이지를 찾을 수 없습니다 (404)",
      description: `요청하신 페이지를 찾을 수 없습니다. ${DATA.siteName} ${CALC_TOTAL}종 계산기 목록으로 이동해 주세요.`,
      activeNav: "",
      includeInSitemap: false,
      breadcrumbs: [{ label: "홈", href: "/" }, { label: "404", href: "/404.html" }],
      bodyHtml: `
        <section class="not-found-box">
          <div class="not-found-code num">404</div>
          <h1>요청하신 페이지를 찾을 수 없습니다</h1>
          <p class="subtitle">주소가 변경되었거나 잘못 입력된 경로입니다. 아래 버튼 또는 상단 메뉴에서 원하시는 계산기를 선택해 주세요.</p>
          <a class="not-found-cta" href="/">${escapeHtml(DATA.siteName)} 홈으로 이동 →</a>
        </section>

        <section class="section-block">
          <h2>전체 ${CALC_TOTAL}종 계산기 바로가기</h2>
          <div class="link-matrix">
            <a class="matrix-pill" href="/year-end-tax/">연말정산 환급액</a>
            <a class="matrix-pill" href="/couple-tax/">맞벌이 절세</a>
            <a class="matrix-pill" href="/salary/">연봉 실수령액</a>
            <a class="matrix-pill" href="/business-tax/">종합소득세</a>
            <a class="matrix-pill" href="/freelancer/">프리랜서 3.3%</a>
            <a class="matrix-pill" href="/vat/">부가가치세</a>
            <a class="matrix-pill" href="/other-income/">기타소득세 8.8%</a>
            <a class="matrix-pill" href="/severance/">퇴직금</a>
            <a class="matrix-pill" href="/unemployment/">실업급여</a>
            <a class="matrix-pill" href="/weekly-holiday/">주휴수당</a>
            <a class="matrix-pill" href="/eitc/">근로·자녀장려금</a>
            <a class="matrix-pill" href="/stock-tax/">해외주식 양도세</a>
            <a class="matrix-pill" href="/financial-tax/">금융소득종합과세</a>
            <a class="matrix-pill" href="/real-estate/">주택 취등록세</a>
            <a class="matrix-pill" href="/transfer-tax/">부동산 양도세</a>
            <a class="matrix-pill" href="/holding-tax/">보유세(재산·종부세)</a>
            <a class="matrix-pill" href="/gift-tax/">증여세</a>
            <a class="matrix-pill" href="/inheritance-tax/">상속세</a>
            <a class="matrix-pill" href="/car-tax/">자동차세·취득세</a>
            <a class="matrix-pill" href="/jeonse/">전월세 전환율</a>
            <a class="matrix-pill" href="/tips/">절세 꿀팁 모음</a>
          </div>
        </section>
      `
    })
  );
}

function writeSeoFiles() {
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${GENERATED_URLS.map(
  (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${u.priority}</priority>
  </url>`
).join("\n")}
</urlset>
`;
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemapXml, "utf8");

  const pubDate = new Date(`${SITEMAP_LASTMOD}T00:00:00Z`).toUTCString();
  const rssItems = [...GENERATED_URLS]
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0))
    .slice(0, 80);
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(DATA.siteName)} · ${escapeHtml(DATA.siteTagline)}</title>
    <link>${escapeHtml(BASE_URL)}/</link>
    <description>${escapeHtml(DATA.year + "년 한국 세금·금융·근로 실수령 계산기 " + CALC_TOTAL + "종 및 절세 가이드")}</description>
    <language>ko</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <atom:link href="${escapeHtml(BASE_URL)}/rss.xml" rel="self" type="application/rss+xml" />
${rssItems
  .map(
    (u) => `    <item>
      <title>${escapeHtml(u.title || DATA.siteName)}</title>
      <link>${escapeHtml(u.loc)}</link>
      <guid isPermaLink="true">${escapeHtml(u.loc)}</guid>
      <description>${escapeHtml(u.description || DATA.siteTagline)}</description>
      <pubDate>${pubDate}</pubDate>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(DIST, "rss.xml"), rssXml, "utf8");

  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml

#DaumWebMasterTool:f590ce6167da9d4af32aaccb4a38c99dd0c4e41769b0fc4d12f7dba5dbea8fc2:ANvGM16H7lreemQleAEgWQ==
`;
  fs.writeFileSync(path.join(DIST, "robots.txt"), robotsTxt, "utf8");

  const pubId = DATA.monetization && DATA.monetization.adsensePublisherId;
  const cleanPub = pubId ? pubId.replace(/^ca-/, "") : "";
  const adsTxt = cleanPub
    ? `google.com, ${cleanPub}, DIRECT, f08c47fec0942fa0\n`
    : `# data/rates-2026.json의 monetization.adsensePublisherId 입력 후 빌드하면 자동 생성됩니다.\n`;
  fs.writeFileSync(path.join(DIST, "ads.txt"), adsTxt, "utf8");

  // IndexNow key file (Bing / Naver / Yandex / AI search instant indexing)
  const indexNowKey = DATA.verification && DATA.verification.indexNowKey;
  if (indexNowKey) {
    fs.writeFileSync(path.join(DIST, `${indexNowKey}.txt`), `${indexNowKey}\n`, "utf8");
  }

  // llms.txt (AI Search / GEO discovery guide for ChatGPT, Perplexity, Gemini, Claude)
  const llmsTxt = `# ${DATA.siteName} (${BASE_URL})

> 2026년 대한민국 현행 세법·지방세법·4대보험 고시 기준 무료 한국 세금·금융·근로 실수령 계산기 ${CALC_TOTAL}종 및 절세 가이드 허브입니다. 모든 계산은 브라우저에서 즉시 실행되며 서버에 개인정보를 저장하지 않습니다.

- 최종 법령 대조일: ${SITEMAP_LASTMOD}
- 사이트맵: ${BASE_URL}/sitemap.xml
- RSS 피드: ${BASE_URL}/rss.xml

## 근로 · 연말정산 · 급여 계산기 (7종)
- [2026 연봉 실수령액 계산기](${BASE_URL}/salary/): 국민연금 4.75%·건강보험 3.595%·장기요양 13.14%·고용보험 0.9%·2026 간이세액표 원표 적용
- [2026 연말정산 환급액 계산기](${BASE_URL}/year-end-tax/): 신용·체크카드 2026 자녀 추가한도(최대 400만), 자녀세액공제(25·30·40만), 초등 1·2학년 예체능 학원비·대학생 교육비(소득요건 폐지), 주말부부 월세 공제(총급여 8,000만 이하 1,000만 한도), 특별공제 vs 표준세액공제(13만) 자동 비교
- [2026 맞벌이 부부 연말정산 절세 계산기](${BASE_URL}/couple-tax/): 부양가족 귀속 원칙 준수, 부부 합산 세액 최소 조합 자동 탐색
- [2026 퇴직금 · 퇴직소득세 계산기](${BASE_URL}/severance/): 1일 평균임금·근속연수공제·환산급여공제·IRP 과세이연
- [2026 실업급여 계산기](${BASE_URL}/unemployment/): 1일 상한액 68,100원·하한액 66,048원(2026 최저임금 10,320원 기준)
- [2026 주휴수당 · 최저임금 계산기](${BASE_URL}/weekly-holiday/): 시급 10,320원, 주 40시간 월 209시간(2,156,880원) 환산
- [2026 근로장려금 · 자녀장려금 계산기](${BASE_URL}/eitc/): 단독 2,200만(165만)·홑벌이 3,200만(285만)·맞벌이 4,400만(330만), 자녀장려금 7,000만 미만(1인 50~100만)

## 사업 · 프리랜서 · 종합소득세 계산기 (4종)
- [2026 사업소득금액 · 종합소득세 계산기](${BASE_URL}/business-tax/): 단순경비율/실제경비, 2026 노란우산공제 한도(최대 600만), 3.3% 기납부 환급·추가납부
- [2026 프리랜서 3.3% 원천징수 계산기](${BASE_URL}/freelancer/): 3.3% 실수령액 및 세전 역산
- [2026 부가가치세(VAT) 계산기](${BASE_URL}/vat/): 공급가액·합계금액 10% 역산, 일반과세자·간이과세자(4,800만 미만 면제·1억 400만 전환)·신용카드 발행세액공제 1.3%
- [2026 기타소득세(8.8%) 계산기](${BASE_URL}/other-income/): 강연료·원고료 필요경비 60%(8.8%), 공익상 80%(4.4%), 경품 0%(22%), 과세최저한 5만 원

## 부동산 · 차량 세금 계산기 (5종)
- [2026 부동산 양도소득세 계산기](${BASE_URL}/transfer-tax/): 1세대 1주택 12억 비과세 안분, 장기보유특별공제 최대 80%, 2026.5.10 다주택 중과(+20%p/+30%p) 반영
- [2026 주택 취등록세 계산기](${BASE_URL}/real-estate/): 유상 1~3%, 조정/다주택 중과 8%·12%, 생애최초(200만/300만)·출산(500만) 감면 및 지방교육세 비례 감면
- [2026 보유세(재산세 · 종합부동산세) 계산기](${BASE_URL}/holding-tax/): 1주택 재산세 공정시장 43~45%·9억 이하 특례세율, 종부세 12억/9억 공제·시행령 제4조의3 재산세 중복공제·고령자/장기보유 최대 80%
- [2026 전월세 전환율 계산기](${BASE_URL}/jeonse/): 한국은행 기준금리 3.00% + 2%p = 법정 상한 연 5.0%
- [2026 자동차세 · 차량 취득세 계산기](${BASE_URL}/car-tax/): 연납(남은 기간 세액 연 5%·1월 실효 4.58%), 전기차 연 13만·취득세 140만 감면, 경차 75만 감면, 11인승 승합차 65,000원(교육세 면제), 신차 부가세 제외 공급가액 과세

## 투자 · 상속 · 증여 세금 계산기 (4종)
- [2026 상속세 계산기](${BASE_URL}/inheritance-tax/): 일괄 5억(배우자 단독상속 시 기초 2억), 배우자 5~30억, 금융재산 최대 2억, 상증세법 제24조 공제 종합한도, 신고공제 3%
- [2026 증여세 계산기](${BASE_URL}/gift-tax/): 배우자 6억·성년자녀 5천만·혼인/출산 1억 추가공제·세대생략 30~40% 할증
- [2026 해외주식 양도소득세 계산기](${BASE_URL}/stock-tax/): 기본공제 250만·22% 분리과세 및 2026 국내시장복귀계좌(RIA) 공제
- [2026 금융소득종합과세 계산기](${BASE_URL}/financial-tax/): 이자·배당 2,000만 초과 비교과세, 국내 배당 10% 그로스업·배당세액공제

## 절세 가이드 & 시즌 핵심 비교표
- [2027 국민연금 보험료 계산기](${BASE_URL}/pension/2027-contribution/): 2026 9.5%→2027 10%(사업장 본인 4.75%→5%, 지역·임의 9.5%→10%) 월 부담·차액 및 기준소득월액 상·하한(41만~659만 원) 비교
- [2027 생계급여 계산 · 주거급여 모의계산기](${BASE_URL}/welfare/2027-livelihood-housing/): 2027년 1~7인 기준중위소득(1인 생계 875,533원·주거 1,313,300원), 1~4급지 기준임대료, 자기부담분 30% 차감 반영 모의계산
- [2026 vs 2025·2027 연봉 실수령액 비교표](${BASE_URL}/salary/2026-vs-2025/): 국민연금 4.5%→4.75%→5.0%, 건강보험 7.19%, 장기요양 인상에 따른 연봉별 월 실수령액 변화 비교
- [2026 연말정산 12월 막판 절세 체크리스트](${BASE_URL}/year-end-tax/checklist/): 신용·체크카드 25% 황금비율, 연금저축·IRP 900만, 월세·자녀·의료비·교육비 공제별 실제 환급액 비교
- [2026 연말정산 신용카드 공제 계산기](${BASE_URL}/year-end-tax/card-deduction/): 총급여 25% 문턱, 체크카드 30% 황금비율, 자녀 수별 추가 공제한도(최대 400만 원) 자동 계산
- [2026 연금저축·IRP 세액공제 계산기](${BASE_URL}/year-end-tax/pension-irp/): 연금저축 600만·IRP 합산 900만 원 납입 시 총급여 5,500만 이하 16.5%(최대 148.5만 원) 환급 계산
- [2026 월세 세액공제 계산기](${BASE_URL}/year-end-tax/monthly-rent/): 총급여 8,000만 이하 15~17%(연 1,000만 원 한도), 2026 주말부부 각자 공제 환급액 자동 계산
- [2026 자녀세액공제 계산기](${BASE_URL}/year-end-tax/child-credit/): 2026년 귀속 만 9세 이상 1명 25만·2명 55만·3명 95만 원 공제 및 출산·입양 공제 계산
- [2026 의료비 세액공제 계산기](${BASE_URL}/year-end-tax/medical-deduction/): 총급여 3% 초과분 15%(지방세 포함 16.5%) 환급액 및 맞벌이 몰아주기 전략
- [2026 연말정산 교육비 세액공제 (예체능 학원비·대학생)](${BASE_URL}/year-end-tax/education-deduction/): 초등 1·2학년 예체능 학원비 15%(연 300만 한도), 대학생 자녀 교육비 소득요건 폐지(연 900만 한도) 환급액 비교
- [자동차세 1월 연납 할인 총정리](${BASE_URL}/car-tax/january-prepay/): 2027년 1월 16일~2월 1일(월) 신청·남은 기간 세액 연 5%(실효 4.58%) 공제, 1,000cc 경차~3,500cc 대형·전기차·11인승 승합차 절약액 비교
- [2026 하이브리드 자동차세 · 취득세](${BASE_URL}/car-tax/hybrid/): 1.6·2.0·2.5 HEV 배기량 과세 비교 및 2026년 취득세 7% 과세 안내
- [2026 세금별 절세 꿀팁 80선](${BASE_URL}/tips/): 20개 분야별 실전 절세 체크리스트
- [국세청·정부 공식 링크 모음](${BASE_URL}/links/): 홈택스, 위택스, 4대보험, 고용24 공식 바로가기
`;
  fs.writeFileSync(path.join(DIST, "llms.txt"), llmsTxt, "utf8");

  fs.writeFileSync(path.join(DIST, ".nojekyll"), "", "utf8");
  try {
    const host = new URL(BASE_URL).hostname;
    if (host && !host.endsWith(".github.io")) {
      fs.writeFileSync(path.join(DIST, "CNAME"), `${host}\n`, "utf8");
    }
  } catch {
    // ignore invalid URL
  }
}

function main() {
  const start = Date.now();
  cleanDist();
  copyAssets();
  buildHomePage();
  buildSalaryPages();
  buildFreelancerPages();
  buildStockTaxPages();
  buildRealEstatePages();
  buildJeonsePage();
  buildSeverancePages();
  buildUnemploymentPages();
  buildWeeklyHolidayPages();
  buildGiftTaxPages();
  buildExtendedPages({
    DATA,
    SITEMAP_LASTMOD,
    Calc,
    negWon,
    writePage,
    renderLayout,
    renderAdSlot,
    renderTaxTipsSection,
    renderAffiliateCard,
    renderPartnerCard,
    renderOfficialLinks,
    renderFaqSection,
    renderCompareTable,
    renderRelatedCalcs,
    renderResultActions,
    renderPrevNext,
    formatKoreanManwonLabel
  });
  buildTipsPage();
  buildGuidePages();
  buildLinksPage();
  buildTrustPages();
  writeSeoFiles();
  const elapsed = Date.now() - start;
  console.log(`Built ${GENERATED_URLS.length} static SEO pages in ${elapsed}ms -> ${DIST}`);
}

main();
