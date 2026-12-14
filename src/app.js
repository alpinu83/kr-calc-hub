(function () {
  "use strict";

  const Calc = window.SemNoteCalc;
  if (!Calc) return;

  function $(id) {
    return document.getElementById(id);
  }

  function num(id, fallback) {
    const el = $(id);
    if (!el) return fallback === undefined ? 0 : fallback;
    const v = Number(el.value);
    return Number.isFinite(v) && el.value !== "" ? v : fallback === undefined ? 0 : fallback;
  }

  function checked(id) {
    const el = $(id);
    return el ? el.checked : false;
  }

  function val(id, fallback) {
    const el = $(id);
    return el ? el.value : fallback;
  }

  function negWon(value) {
    return (value > 0 ? "-" : "") + Calc.formatWon(value);
  }

  function showToast(message) {
    let el = $("semnote-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "semnote-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  // 한 글자 단어·숫자 단위가 줄 끝에 홀로 남지 않도록 줄바꿈 없는 공백으로 연결
  function bindWords(text) {
    return String(text)
      .replace(/([0-9][0-9,.]*(?:만|억|천)?) (원|명|년|개월|일|시간|주|세|건|%)/g, "$1\u00A0$2")
      .replace(/(?<=^|[\s(·,\u00A0])([가-힣]) (?=[가-힣0-9(A-Za-z])/g, "$1\u00A0")
      .replace(/ ([×÷=+−]) /g, "\u00A0$1\u00A0")
      .replace(/ · /g, "\u00A0· ");
  }

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = bindWords(text);
  }

  function setNote(id, text) {
    const el = $(id);
    if (!el) return;
    el.textContent = bindWords(text || "");
    el.hidden = !text;
  }

  function setBar(netId, deductId, netRatio) {
    const clamped = Math.max(0, Math.min(100, netRatio * 100));
    const netEl = $(netId);
    const dedEl = $(deductId);
    if (netEl) netEl.style.width = clamped.toFixed(1) + "%";
    if (dedEl) dedEl.style.width = (100 - clamped).toFixed(1) + "%";
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => fallbackCopy(text)
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  function restoreParams(fields) {
    if (!window.location.search || !fields || !fields.length) return false;
    const params = new URLSearchParams(window.location.search);
    let restored = false;
    fields.forEach((f) => {
      if (!params.has(f.param)) return;
      const raw = params.get(f.param);
      const el = $(f.id);
      if (!el) return;
      if (f.type === "checkbox") {
        el.checked = raw === "1" || raw === "true";
      } else {
        el.value = raw;
      }
      restored = true;
      const details = el.closest("details");
      if (details) details.open = true;
    });
    return restored;
  }

  function buildShareUrl(fields, extraParams) {
    const url = new URL(window.location.origin + window.location.pathname);
    (fields || []).forEach((f) => {
      const el = $(f.id);
      if (!el) return;
      if (f.type === "checkbox") {
        if (el.checked) url.searchParams.set(f.param, "1");
      } else if (el.value !== "") {
        url.searchParams.set(f.param, el.value);
      }
    });
    if (extraParams) {
      Object.keys(extraParams).forEach((k) => {
        const v = extraParams[k];
        if (v !== undefined && v !== null && v !== "") {
          url.searchParams.set(k, String(v));
        }
      });
    }
    return url.toString();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function downloadReceiptImage(triggerBtn, filename) {
    const receipt = triggerBtn && triggerBtn.closest(".receipt");
    if (!receipt) {
      showToast("이미지 저장을 지원하지 않는 영역입니다.");
      return;
    }
    try {
      const sheetTitle = (receipt.querySelector(".sheet-title")?.textContent || "계산 결과").trim();
      const resLabel = (receipt.querySelector(".result-label")?.textContent || "").trim();
      const resMain = (receipt.querySelector(".result-main")?.textContent || "").trim();
      const resSub = (receipt.querySelector(".result-sub")?.textContent || "").trim();
      const rows = [];
      receipt.querySelectorAll(".breakdown-table tr").forEach((tr) => {
        if (tr.hidden) return;
        const th = tr.querySelector("th");
        const td = tr.querySelector("td");
        if (!th || !td) return;
        rows.push({
          label: th.textContent.replace(/\u00A0/g, " ").trim(),
          value: td.textContent.replace(/\u00A0/g, " ").trim(),
          isTotal: tr.classList.contains("total-row")
        });
      });

      const scale = 2;
      const width = 560;
      const pad = 28;
      const rowH = 38;
      const headerH = 62;
      const summaryH = resSub ? 116 : 92;
      const footerH = 44;
      const height = pad * 2 + headerH + summaryH + 18 + rows.length * rowH + footerH;

      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-canvas");
      ctx.scale(scale, scale);

      const font = '"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

      // Canvas background
      ctx.fillStyle = "#f6f8fb";
      ctx.fillRect(0, 0, width, height);

      // Card container
      const cardX = 16;
      const cardY = 16;
      const cardW = width - 32;
      const cardH = height - 32;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();

      // Header: Brand + Title
      let y = cardY + 26;
      ctx.fillStyle = "#2563eb";
      ctx.font = "700 12px " + font;
      ctx.textAlign = "left";
      ctx.fillText("세금계산기 · 2026 법령 기준", cardX + 24, y);

      ctx.fillStyle = "#64748b";
      ctx.font = "500 11.5px " + font;
      ctx.textAlign = "right";
      ctx.fillText(window.location.host || "korea-tax-cal.com", cardX + cardW - 24, y);

      y += 24;
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 17px " + font;
      ctx.textAlign = "left";
      ctx.fillText(sheetTitle.replace(/\u00A0/g, " "), cardX + 24, y);

      // Summary box
      y += 16;
      const boxX = cardX + 24;
      const boxW = cardW - 48;
      drawRoundedRect(ctx, boxX, y, boxW, summaryH, 12);
      ctx.fillStyle = "#eff6ff";
      ctx.fill();
      ctx.strokeStyle = "#bfdbfe";
      ctx.stroke();

      ctx.fillStyle = "#475569";
      ctx.font = "600 12.5px " + font;
      ctx.textAlign = "left";
      ctx.fillText(resLabel.replace(/\u00A0/g, " "), boxX + 18, y + 26);

      ctx.fillStyle = "#1d4ed8";
      ctx.font = "800 28px " + font;
      ctx.fillText(resMain.replace(/\u00A0/g, " "), boxX + 18, y + 66);

      if (resSub) {
        ctx.fillStyle = "#475569";
        ctx.font = "500 12px " + font;
        const cleanSub = resSub.replace(/\u00A0/g, " ");
        ctx.fillText(cleanSub.length > 52 ? cleanSub.slice(0, 51) + "…" : cleanSub, boxX + 18, y + 96);
      }

      // Breakdown rows
      y += summaryH + 18;
      rows.forEach((row, idx) => {
        if (idx > 0) {
          ctx.beginPath();
          ctx.moveTo(boxX, y);
          ctx.lineTo(boxX + boxW, y);
          ctx.strokeStyle = row.isTotal ? "#cbd5e1" : "#f1f5f9";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        const midY = y + 24;
        ctx.textAlign = "left";
        ctx.font = (row.isTotal ? "700 " : "500 ") + "13.5px " + font;
        ctx.fillStyle = row.isTotal ? "#dc2626" : "#475569";
        ctx.fillText(row.label, boxX + 2, midY);

        ctx.textAlign = "right";
        ctx.font = (row.isTotal ? "800 " : "700 ") + "13.5px " + font;
        ctx.fillStyle = row.isTotal ? "#dc2626" : "#0f172a";
        ctx.fillText(row.value, boxX + boxW - 2, midY);
        y += rowH;
      });

      // Footer note
      ctx.textAlign = "center";
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 11px " + font;
      ctx.fillText("본 결과는 참고용 추정치이며 실제 신고는 홈택스·위택스 기준을 따릅니다.", width / 2, cardY + cardH - 16);

      const link = document.createElement("a");
      link.download = filename || "세금계산기-결과.png";
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("계산 결과 이미지를 저장했습니다.");
    } catch {
      showToast("이미지 저장 중 오류가 발생했습니다.");
    }
  }

  function openShareModal({ title, summary, url, triggerBtn, filename }) {
    let backdrop = $("semnote-share-backdrop");
    if (backdrop) backdrop.remove();

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    const encUrl = encodeURIComponent(url);
    const encTitle = encodeURIComponent(title);
    const encText = encodeURIComponent(summary);

    backdrop = document.createElement("div");
    backdrop.id = "semnote-share-backdrop";
    backdrop.className = "share-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "계산 결과 공유하기");

    const modal = document.createElement("div");
    modal.className = "share-modal";

    const header = document.createElement("div");
    header.className = "share-modal-head";
    const h3 = document.createElement("h3");
    h3.textContent = "계산 결과 공유하기";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "share-close-btn";
    closeBtn.setAttribute("aria-label", "닫기");
    closeBtn.textContent = "×";
    header.appendChild(h3);
    header.appendChild(closeBtn);

    const preview = document.createElement("div");
    preview.className = "share-preview";
    preview.textContent = summary;

    const urlRow = document.createElement("div");
    urlRow.className = "share-url-row";
    const urlInput = document.createElement("input");
    urlInput.type = "text";
    urlInput.readOnly = true;
    urlInput.value = url;
    urlInput.className = "share-url-input";
    urlInput.setAttribute("aria-label", "공유 링크");
    const urlCopyBtn = document.createElement("button");
    urlCopyBtn.type = "button";
    urlCopyBtn.className = "share-url-copy";
    urlCopyBtn.textContent = "링크 복사";
    urlRow.appendChild(urlInput);
    urlRow.appendChild(urlCopyBtn);

    const grid = document.createElement("div");
    grid.className = "share-btn-grid";

    function addActionBtn(label, cls, onClick) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "share-opt-btn " + cls;
      b.textContent = label;
      b.addEventListener("click", onClick);
      grid.appendChild(b);
    }

    function addExternalLink(label, cls, href) {
      const a = document.createElement("a");
      a.className = "share-opt-btn " + cls;
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;
      grid.appendChild(a);
    }

    addActionBtn("요약 + 링크 복사", "opt-primary", () => {
      copyText(summary + "\n" + url).then((ok) => {
        showToast(ok ? "요약과 공유 링크를 복사했습니다. 카톡·메신저에 붙여넣으세요!" : "복사에 실패했습니다.");
      });
    });

    addActionBtn("결과 이미지(PNG) 저장", "opt-img", () => {
      downloadReceiptImage(triggerBtn, filename);
    });

    addExternalLink(
      "네이버 블로그·카페",
      "opt-naver",
      "https://share.naver.com/web/shareView?url=" + encUrl + "&title=" + encTitle
    );

    addExternalLink(
      "밴드 (BAND)",
      "opt-band",
      "https://band.us/plugin/share?body=" + encodeURIComponent(summary + "\n" + url) + "&route=" + encodeURIComponent(window.location.host || "korea-tax-cal.com")
    );

    addExternalLink(
      "X (트위터)",
      "opt-x",
      "https://twitter.com/intent/tweet?text=" + encText + "&url=" + encUrl
    );

    if (isMobile && navigator.share) {
      addActionBtn("앱으로 공유 (카톡 등)", "opt-native", () => {
        navigator.share({ title, text: summary, url }).catch(() => {});
      });
    }

    modal.appendChild(header);
    modal.appendChild(preview);
    modal.appendChild(urlRow);
    modal.appendChild(grid);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    function close() {
      backdrop.remove();
      document.removeEventListener("keydown", onEsc);
    }
    function onEsc(e) {
      if (e.key === "Escape") close();
    }

    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    document.addEventListener("keydown", onEsc);

    urlInput.addEventListener("focus", () => urlInput.select());
    urlCopyBtn.addEventListener("click", () => {
      copyText(url).then((ok) => showToast(ok ? "공유 링크를 복사했습니다." : "복사에 실패했습니다."));
    });
  }

  function bindShareActions(prefix, opts) {
    const copyBtn = $("copy-" + prefix + "-btn");
    const linkBtn = $("link-" + prefix + "-btn");
    const imgBtn = $("img-" + prefix + "-btn");
    const shareBtn = $("share-" + prefix + "-btn");

    function getUrl() {
      const extra = typeof opts.getExtraParams === "function" ? opts.getExtraParams() : undefined;
      return buildShareUrl(opts.fields, extra);
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        const text = opts.getSummary();
        copyText(text).then((ok) =>
          showToast(ok ? "계산 결과를 복사했습니다." : "복사를 지원하지 않는 브라우저입니다.")
        );
      });
    }

    if (linkBtn) {
      linkBtn.addEventListener("click", () => {
        const url = getUrl();
        copyText(url).then((ok) =>
          showToast(ok ? "입력값이 담긴 공유 링크를 복사했습니다." : "링크 복사를 지원하지 않는 브라우저입니다.")
        );
      });
    }

    if (imgBtn) {
      imgBtn.addEventListener("click", () => {
        downloadReceiptImage(imgBtn, opts.filename);
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        openShareModal({
          title: opts.title || document.title,
          summary: opts.getSummary(),
          url: getUrl(),
          triggerBtn: shareBtn,
          filename: opts.filename
        });
      });
    }
  }

  function bindPresets(containerSelector, targetInputId, onUpdate) {
    document.querySelectorAll(containerSelector + " [data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = $(targetInputId);
        if (!input) return;
        input.value = btn.getAttribute("data-preset");
        onUpdate();
      });
    });
  }

  function bindInputs(ids, update) {
    ids.forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", update);
      el.addEventListener("change", update);
    });
  }

  window.SemNoteUI = {
    $,
    num,
    checked,
    val,
    negWon,
    showToast,
    setText,
    setNote,
    setBar,
    restoreParams,
    bindInputs,
    bindPresets,
    bindShareActions
  };

  // 1. Salary Calculator
  function initSalary() {
    if (!$("salary-annual")) return;
    const fields = [
      { param: "annual", id: "salary-annual" },
      { param: "nontax", id: "salary-nontax" },
      { param: "deps", id: "salary-deps" },
      { param: "children", id: "salary-children" },
      { param: "ratio", id: "salary-ratio" }
    ];

    function compute() {
      return Calc.calcSalary(num("salary-annual") * 10000, num("salary-nontax") * 10000, num("salary-deps", 1), undefined, {
        children: num("salary-children"),
        withholdingRatio: num("salary-ratio", 1)
      });
    }

    function syncChildren() {
      const deps = num("salary-deps", 1);
      const childEl = $("salary-children");
      if (!childEl) return;
      Array.from(childEl.options).forEach((o) => {
        o.disabled = Number(o.value) > deps - 1;
      });
      if (Number(childEl.value) > deps - 1) childEl.value = String(Math.max(0, deps - 1));
    }

    function update() {
      syncChildren();
      const res = compute();
      setText("res-monthly-net", Calc.formatWon(res.monthlyNet));
      setText(
        "res-salary-sub",
        "월 실수령 × 12 = 연 " + Calc.formatWon(res.annualNet) + " · 공제율 " + Calc.formatPercent(res.effectiveDeductionRate, 1)
      );
      setText("res-monthly-gross", Calc.formatWon(res.monthlyGross));
      setText("res-pension", Calc.formatWon(res.nationalPension));
      setText("res-health", Calc.formatWon(res.healthInsurance));
      setText("res-care", Calc.formatWon(res.longTermCare));
      setText("res-employment", Calc.formatWon(res.employmentInsurance));
      setText("res-income-tax", Calc.formatWon(res.incomeTax));
      setText("res-local-tax", Calc.formatWon(res.localIncomeTax));
      setText("res-total-deduction", negWon(res.totalDeduction));
      setNote(
        "res-salary-note",
        res.childDeduction > 0
          ? "간이세액표 " + Calc.formatWon(res.tableTax) + "에서 8~20세 자녀 공제 " + Calc.formatWon(res.childDeduction) + " 차감" +
              (res.withholdingRatio !== 1 ? " 후 " + Math.round(res.withholdingRatio * 100) + "% 적용" : "")
          : res.withholdingRatio !== 1
          ? "간이세액표 " + Calc.formatWon(res.tableTax) + "의 " + Math.round(res.withholdingRatio * 100) + "% 원천징수"
          : ""
      );

      const netRatio = res.monthlyGross > 0 ? res.monthlyNet / res.monthlyGross : 1;
      setBar("bar-net", "bar-deduct", netRatio);
      setText("legend-net", "실수령 " + (netRatio * 100).toFixed(1) + "%");
      setText("legend-deduct", "공제 " + ((1 - netRatio) * 100).toFixed(1) + "%");
    }

    restoreParams(fields);
    bindInputs(["salary-annual", "salary-nontax", "salary-deps", "salary-children", "salary-ratio"], update);
    bindPresets("#salary-presets", "salary-annual", update);
    bindShareActions("salary", {
      title: "세금계산기 · 연봉 실수령액 계산 결과",
      filename: "세금계산기-연봉실수령액.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 연봉 실수령액] 연봉 ${val("salary-annual")}만 원 → 월 실수령액 ${Calc.formatWon(res.monthlyNet)} (월 공제액 ${Calc.formatWon(res.totalDeduction)})`;
      }
    });
    update();
  }

  // 2. Freelancer 3.3% Calculator
  function initFreelancer() {
    const amountEl = $("free-amount");
    if (!amountEl) return;
    const fields = [{ param: "amount", id: "free-amount" }];
    let mode = "grossToNet";

    function setModeUI(nextMode) {
      mode = nextMode === "netToGross" ? "netToGross" : "grossToNet";
      document.querySelectorAll("[data-free-mode]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-free-mode") === mode);
      });
    }

    function update() {
      const res = Calc.calcFreelancer(num("free-amount") * 10000, mode);
      if (mode === "grossToNet") {
        setText("res-free-label", "예상 실수령액 (3.3% 공제 후)");
        setText("res-free-main", Calc.formatWon(res.net));
        setText("res-free-sub", "계약 금액 " + Calc.formatWon(res.gross) + " 기준");
      } else {
        setText("res-free-label", "필요 계약 금액 (세전 역산)");
        setText("res-free-main", Calc.formatWon(res.gross));
        setText("res-free-sub", "실수령 목표 " + Calc.formatWon(num("free-amount") * 10000) + " 기준");
      }
      setText("res-free-gross", Calc.formatWon(res.gross));
      setText("res-free-income", Calc.formatWon(res.incomeTax));
      setText("res-free-local", Calc.formatWon(res.localTax));
      setText("res-free-total-tax", negWon(res.totalTax));
      setText("res-free-net", Calc.formatWon(res.net));
      const netRatio = res.gross > 0 ? res.net / res.gross : 1;
      setBar("bar-free-net", "bar-free-deduct", netRatio);
    }

    restoreParams(fields);
    if (window.location.search) {
      const m = new URLSearchParams(window.location.search).get("mode");
      if (m) setModeUI(m);
    }

    document.querySelectorAll("[data-free-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setModeUI(btn.getAttribute("data-free-mode"));
        update();
      });
    });

    amountEl.addEventListener("input", update);
    bindPresets("#free-presets", "free-amount", update);
    bindShareActions("free", {
      title: "세금계산기 · 프리랜서 3.3% 계산 결과",
      filename: "세금계산기-프리랜서3.3.png",
      fields,
      getExtraParams: () => ({ mode }),
      getSummary: () => {
        const res = Calc.calcFreelancer(num("free-amount") * 10000, mode);
        return `[세금계산기 3.3% 계산] 세전 ${Calc.formatWon(res.gross)} / 세금 ${Calc.formatWon(res.totalTax)} / 실수령 ${Calc.formatWon(res.net)}`;
      }
    });
    update();
  }

  // 3. Overseas Stock Capital Gains Tax
  function initStockTax() {
    if (!$("stock-profit")) return;
    const fields = [
      { param: "profit", id: "stock-profit" },
      { param: "loss", id: "stock-loss" },
      { param: "riaGain", id: "stock-ria-gain" },
      { param: "riaPeriod", id: "stock-ria-period" },
      { param: "riaProceeds", id: "stock-ria-proceeds" },
      { param: "riaNetBuy", id: "stock-ria-netbuy" }
    ];

    function compute() {
      return Calc.calcOverseasStockTax(num("stock-profit") * 10000, num("stock-loss") * 10000, undefined, {
        riaGain: num("stock-ria-gain") * 10000,
        riaPeriod: val("stock-ria-period", ""),
        riaProceeds: num("stock-ria-proceeds") * 10000,
        riaNetBuy: num("stock-ria-netbuy") * 10000
      });
    }

    function update() {
      const res = compute();
      setText("res-stock-tax", Calc.formatWon(res.totalTax));
      setText(
        "res-stock-sub",
        "세후 순수익 " + Calc.formatWon(res.afterTaxProfit) + " · 실효세율 " + Calc.formatPercent(res.effectiveRate, 1)
      );
      setText("res-stock-net-profit", Calc.formatWon(res.netProfit));
      setText("res-stock-ria", negWon(res.riaDeduction) + (res.riaRate > 0 ? " (" + Math.round(res.riaRate * 1000) / 10 + "%)" : ""));
      setText("res-stock-deduction", negWon(res.deductionApplied));
      setText("res-stock-base", Calc.formatWon(res.taxableBase));
      setText("res-stock-cap-tax", Calc.formatWon(res.capitalGainsTax));
      setText("res-stock-local-tax", Calc.formatWon(res.localTax));
      setText("res-stock-after", Calc.formatWon(res.afterTaxProfit));
    }

    restoreParams(fields);
    bindInputs(["stock-profit", "stock-loss", "stock-ria-gain", "stock-ria-period", "stock-ria-proceeds", "stock-ria-netbuy"], update);
    bindPresets("#stock-presets", "stock-profit", update);
    bindShareActions("stock", {
      title: "세금계산기 · 해외주식 양도소득세 계산 결과",
      filename: "세금계산기-해외주식양도세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 해외주식 양도세] 순수익 ${Calc.formatWon(res.netProfit)} → 예상 양도세 ${Calc.formatWon(res.totalTax)} (세후 ${Calc.formatWon(res.afterTaxProfit)})`;
      }
    });
    update();
  }

  // 3-2. Overseas Stock Year-End Loss Harvesting
  function initStockLossHarvesting() {
    if (!$("stock-lh-profit")) return;

    function update() {
      const res = Calc.calcOverseasStockLossHarvesting(
        num("stock-lh-profit") * 10000,
        num("stock-lh-loss") * 10000
      );

      if (res.neededLoss === 0) {
        setText("res-stock-lh-label", "기본공제(250만 원) 이내 · 추가 절세 불필요");
        setText("res-stock-lh-saving", Calc.formatWon(0));
        setText("res-stock-lh-sub", "올해 실현 이익이 기본공제 250만 원 이하로 예상 양도세가 0원입니다.");
      } else if (res.isLossShort) {
        setText("res-stock-lh-label", "현재 평가손실로 가능한 최대 절세액");
        setText("res-stock-lh-saving", Calc.formatWon(res.actualTaxSaving));
        setText(
          "res-stock-lh-sub",
          "필요 손실 " + Calc.formatWon(res.neededLoss) + " 중 " + Calc.formatWon(res.realizableLoss) + " 실현 기준 · 남은 예상 세금 " + Calc.formatWon(res.taxAfter)
        );
      } else {
        setText("res-stock-lh-label", "필요 손실 실현 시 줄어드는 세금 (22%)");
        setText("res-stock-lh-saving", Calc.formatWon(res.fullTaxSaving));
        setText(
          "res-stock-lh-sub",
          "손실 " + Calc.formatWon(res.neededLoss) + " 실현 시 예상 양도세 0원 (전액 절감)"
        );
      }

      setText("res-stock-lh-excess", Calc.formatWon(res.excessProfit));
      setText("res-stock-lh-needed", Calc.formatWon(res.neededLoss));
      setText("res-stock-lh-full-saving", Calc.formatWon(res.fullTaxSaving));
      setText("res-stock-lh-max-saving", Calc.formatWon(res.actualTaxSaving));
      setText("res-stock-lh-remaining-tax", Calc.formatWon(res.taxAfter));

      if (res.neededLoss === 0) {
        setNote(
          "res-stock-lh-status",
          "올해 실현 이익이 기본공제 250만 원 이하이므로 납부할 양도세가 없어 손실 종목을 추가로 매도할 필요가 없습니다."
        );
      } else if (res.isLossShort) {
        setNote(
          "res-stock-lh-status",
          "보유 평가손실(" + Calc.formatWon(res.unrealizedLoss) + ")이 필요 손실(" + Calc.formatWon(res.neededLoss) + ")보다 " + Calc.formatWon(res.lossShortfall) + " 부족합니다. 보유 손실을 모두 실현하면 최대 " + Calc.formatWon(res.actualTaxSaving) + "을 줄일 수 있고, 남은 예상 양도세는 " + Calc.formatWon(res.taxAfter) + "입니다."
        );
      } else {
        setNote(
          "res-stock-lh-status",
          "보유 평가손실(" + Calc.formatWon(res.unrealizedLoss) + ")이 충분합니다. " + Calc.formatWon(res.neededLoss) + "만큼만 손실을 실현해도 이익이 250만 원 이하로 내려가 세금 " + Calc.formatWon(res.fullTaxSaving) + "을 모두 줄일 수 있습니다."
        );
      }
    }

    bindInputs(["stock-lh-profit", "stock-lh-loss"], update);
    bindPresets("#stock-lh-profit-presets", "stock-lh-profit", update);
    bindPresets("#stock-lh-loss-presets", "stock-lh-loss", update);
    update();
  }

  // 4. Real Estate Acquisition Tax
  function initRealEstate() {
    if (!$("re-price")) return;
    const REGIME = { standard: "표준세율", heavy8: "다주택 중과 8%", heavy12: "다주택 중과 12%" };
    const RELIEF = { first: "생애최초 감면", firstSmall: "생애최초 감면(소형·인구감소지역)", birth: "출산·양육 감면" };
    const fields = [
      { param: "price", id: "re-price" },
      { param: "houses", id: "re-houses" },
      { param: "over85", id: "re-over85", type: "checkbox" },
      { param: "adjusted", id: "re-adjusted", type: "checkbox" },
      { param: "temp2", id: "re-temp2", type: "checkbox" },
      { param: "relief", id: "re-relief" }
    ];

    function compute() {
      return Calc.calcAcquisitionTax(num("re-price") * 100000000, num("re-houses", 1), checked("re-over85"), undefined, {
        adjusted: checked("re-adjusted"),
        temporary2: checked("re-temp2"),
        relief: val("re-relief", "none")
      });
    }

    function update() {
      const res = compute();
      setText("res-re-total", Calc.formatWon(res.totalTax));
      setText(
        "res-re-sub",
        REGIME[res.regime] + " · 총 실효세율 " + Calc.formatPercent(res.totalRate, 2) + " (취득세율 " + Calc.formatPercent(res.acquisitionRate, 2) + ")"
      );
      setText("res-re-price", Calc.formatWon(res.price));
      setText("res-re-acq-before", Calc.formatWon(res.acquisitionTaxBeforeRelief));
      setText("res-re-relief", negWon(res.reliefAmount));
      setText("res-re-acq", Calc.formatWon(res.acquisitionTax));
      setText("res-re-edu", Calc.formatWon(res.localEducationTax));
      setText("res-re-rural", Calc.formatWon(res.ruralSpecialTax));
      setText("res-re-sum", Calc.formatWon(res.totalTax));
      let note = "";
      if (res.reliefRequested !== "none" && res.relief === "none") {
        note = "감면 요건(취득가 12억 원 이하·취득 후 1주택) 미충족으로 감면을 적용하지 않았습니다.";
      } else if (res.relief !== "none") {
        note = RELIEF[res.relief] + " 적용" + (res.reliefRuralTax > 0 ? " · 감면세액의 20% 농어촌특별세 포함" : "");
      }
      setNote("res-re-note", note);
    }

    restoreParams(fields);
    bindInputs(["re-price", "re-houses", "re-over85", "re-adjusted", "re-temp2", "re-relief"], update);
    bindPresets("#re-presets", "re-price", update);
    bindShareActions("re", {
      title: "세금계산기 · 주택 취등록세 계산 결과",
      filename: "세금계산기-주택취등록세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 주택 취득세] 매매가 ${val("re-price")}억 원 (${res.houses >= 4 ? "4주택 이상" : res.houses + "주택"}, ${REGIME[res.regime]}) → 총 납부세액 ${Calc.formatWon(res.totalTax)}`;
      }
    });
    update();
  }

  // 5. Jeonse to Wolse Converter
  function initJeonse() {
    if (!$("jw-jeonse")) return;
    const fields = [
      { param: "jeonse", id: "jw-jeonse" },
      { param: "deposit", id: "jw-deposit" },
      { param: "rate", id: "jw-rate" }
    ];

    function compute() {
      const rateEl = $("jw-rate");
      const rate = rateEl && rateEl.value !== "" ? Number(rateEl.value) : undefined;
      return Calc.calcJeonseToWolse(num("jw-jeonse") * 10000, num("jw-deposit") * 10000, rate);
    }

    function update() {
      const res = compute();
      setText("res-jw-monthly", Calc.formatWon(res.monthlyRent));
      setText("res-jw-sub", "연간 월세 합계 " + Calc.formatWon(res.yearlyRent) + " · 전환율 " + res.conversionRate.toFixed(1) + "%");
      setText("res-jw-diff", Calc.formatWon(res.diffDeposit));
      setText("res-jw-yearly", Calc.formatWon(res.yearlyRent));
      setText("res-jw-cap", res.legalCapRate.toFixed(1) + "% → 월 " + Calc.formatWon(res.capMonthlyRent));
      setNote(
        "res-jw-note",
        res.exceedsCap
          ? "입력 전환율이 법정 상한(" + res.legalCapRate.toFixed(1) + "%)을 넘습니다. 계약 기간 중·갱신 시 전환이라면 월 " + Calc.formatWon(res.capMonthlyRent) + "을 넘는 차임은 무효입니다."
          : ""
      );
    }

    restoreParams(fields);
    bindInputs(["jw-jeonse", "jw-deposit", "jw-rate"], update);
    bindPresets("#jw-rate-presets", "jw-rate", update);
    bindShareActions("jw", {
      title: "세금계산기 · 전월세 전환율 계산 결과",
      filename: "세금계산기-전월세전환율.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 전월세 전환] 전세 ${val("jw-jeonse")}만 원 → 보증금 ${val("jw-deposit")}만 원 / 월세 ${Calc.formatWon(res.monthlyRent)} (전환율 ${res.conversionRate}%, 법정 상한 ${res.legalCapRate}%)`;
      }
    });
    update();
  }

  // 6. Severance Calculator
  function initSeverance() {
    if (!$("sev-monthly")) return;
    const fields = [
      { param: "monthly", id: "sev-monthly" },
      { param: "years", id: "sev-years" },
      { param: "bonus", id: "sev-bonus" },
      { param: "leave", id: "sev-leave" },
      { param: "days", id: "sev-days" },
      { param: "irpExempt", id: "sev-irp-exempt", type: "checkbox" }
    ];

    function compute() {
      return Calc.calcSeverance(num("sev-monthly") * 10000, num("sev-years"), {
        annualBonus: num("sev-bonus") * 10000,
        annualLeavePay: num("sev-leave") * 10000,
        threeMonthDays: num("sev-days", 91),
        irpExempt: checked("sev-irp-exempt")
      });
    }

    function update() {
      const res = compute();
      if (!res.eligible) {
        setText("res-sev-label", "법정 퇴직금");
        setText("res-sev-main", "지급 대상 아님 (1년 미만)");
        setText("res-sev-sub", "계속근로기간 1년 이상·4주 평균 주 15시간 이상이어야 법정 퇴직금이 발생합니다.");
      } else if (res.irpRequired) {
        setText("res-sev-label", "IRP 입금액 (세전 전액, 퇴직소득세 과세이연)");
        setText("res-sev-main", Calc.formatWon(res.gross));
        setText("res-sev-sub", "IRP에서 일시금 인출 시 세금 " + Calc.formatWon(res.totalTax) + " · 연금 수령(10년 이내) 시 약 " + Calc.formatWon(res.pensionTaxEstimate));
      } else {
        setText("res-sev-label", "예상 퇴직금 실수령액 (일시금)");
        setText("res-sev-main", Calc.formatWon(res.net));
        setText("res-sev-sub", "세전 퇴직금 " + Calc.formatWon(res.gross) + " · 퇴직세 합계 " + Calc.formatWon(res.totalTax));
      }
      setText("res-sev-daily", Calc.formatWon(res.dailyAverageWage) + " (" + res.threeMonthDays + "일 기준)");
      setText("res-sev-gross", Calc.formatWon(res.gross));
      setText("res-sev-ded", negWon(res.serviceDeduction));
      setText("res-sev-inc", Calc.formatWon(res.retirementIncomeTax));
      setText("res-sev-loc", Calc.formatWon(res.localTax));
      setText("res-sev-tax", negWon(res.totalTax));
      setText("res-sev-net", Calc.formatWon(res.net));
    }

    restoreParams(fields);
    bindInputs(["sev-monthly", "sev-years", "sev-bonus", "sev-leave", "sev-days", "sev-irp-exempt"], update);
    bindPresets("#sev-presets", "sev-monthly", update);
    bindShareActions("sev", {
      title: "세금계산기 · 퇴직금 계산 결과",
      filename: "세금계산기-퇴직금.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 퇴직금] 월급 ${val("sev-monthly")}만 원 · ${val("sev-years")}년 근속 → 세전 ${Calc.formatWon(res.gross)} / 퇴직소득세 등 ${Calc.formatWon(res.totalTax)}`;
      }
    });
    update();
  }

  // 7. Unemployment Benefit Calculator
  function initUnemployment() {
    if (!$("unemp-monthly")) return;
    const fields = [
      { param: "monthly", id: "unemp-monthly" },
      { param: "years", id: "unemp-years" },
      { param: "age50", id: "unemp-age50", type: "checkbox" },
      { param: "hours", id: "unemp-hours" }
    ];

    function compute() {
      return Calc.calcUnemployment(num("unemp-monthly") * 10000, checked("unemp-age50"), num("unemp-years", 1), undefined, {
        dailyHours: num("unemp-hours", 8)
      });
    }

    function update() {
      const res = compute();
      if (!res.eligible) {
        setText("res-unemp-total", "수급 요건 미충족");
        setText("res-unemp-sub", "이직 전 18개월 중 피보험단위기간 180일 이상이 필요합니다.");
      } else {
        setText("res-unemp-total", Calc.formatWon(res.totalBenefit));
        setText("res-unemp-sub", "1일 " + Calc.formatWon(res.dailyBenefit) + " × " + res.benefitDays + "일 (월 약 " + Calc.formatWon(res.monthlyBenefit) + ")");
      }
      setText("res-unemp-avg", Calc.formatWon(res.dailyAverageWage));
      setText("res-unemp-limits", Calc.formatWon(res.lowerLimit) + " ~ " + Calc.formatWon(res.upperLimit));
      setText("res-unemp-daily", Calc.formatWon(res.dailyBenefit));
      setText("res-unemp-days", res.benefitDays + "일");
      setText("res-unemp-monthly", Calc.formatWon(res.monthlyBenefit));
    }

    restoreParams(fields);
    bindInputs(["unemp-monthly", "unemp-years", "unemp-age50", "unemp-hours"], update);
    bindPresets("#unemp-presets", "unemp-monthly", update);
    bindShareActions("unemp", {
      title: "세금계산기 · 실업급여 계산 결과",
      filename: "세금계산기-실업급여.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 실업급여] 1일 ${Calc.formatWon(res.dailyBenefit)} × ${res.benefitDays}일 = 총 ${Calc.formatWon(res.totalBenefit)}`;
      }
    });
    update();
  }

  // 8. Weekly Holiday Pay Calculator
  function initWeeklyHoliday() {
    if (!$("wh-wage")) return;
    const fields = [
      { param: "wage", id: "wh-wage" },
      { param: "hours", id: "wh-hours" },
      { param: "fivePlus", id: "wh-fiveplus", type: "checkbox" }
    ];

    function compute() {
      return Calc.calcWeeklyHoliday(num("wh-wage"), num("wh-hours"), undefined, { fivePlus: checked("wh-fiveplus") });
    }

    function update() {
      const res = compute();
      setText("res-wh-pay", res.eligible ? Calc.formatWon(res.holidayPay) : "0원 (주 15시간 미만)");
      setText("res-wh-sub", "주급(주휴 포함) " + Calc.formatWon(res.totalWeeklyPay) + " · 월 환산 약 " + Calc.formatWon(res.estimatedMonthlyPay));
      setText("res-wh-base", Calc.formatWon(res.regularPay));
      setText("res-wh-ot", Calc.formatWon(res.overtimePay) + (res.overtimeHours > 0 ? " (" + res.overtimeHours + "시간)" : ""));
      setText("res-wh-hours", res.holidayHours.toFixed(1) + "시간");
      setText("res-wh-total", Calc.formatWon(res.totalWeeklyPay));
      setText("res-wh-monthly", Calc.formatWon(res.estimatedMonthlyPay) + " (" + res.monthlyPaidHours + "시간)");
      const notes = [];
      if (res.belowMinimumWage) notes.push("입력 시급이 2026년 최저임금(10,320원)보다 낮습니다.");
      if (res.overLegalLimit) notes.push("주 52시간(소정 40 + 연장 12)을 초과하는 근로는 법정 한도 위반입니다.");
      setNote("res-wh-note", notes.join(" "));
    }

    restoreParams(fields);
    bindInputs(["wh-wage", "wh-hours", "wh-fiveplus"], update);
    bindPresets("#wh-wage-presets", "wh-wage", update);
    bindPresets("#wh-hours-presets", "wh-hours", update);
    bindShareActions("wh", {
      title: "세금계산기 · 주휴수당 계산 결과",
      filename: "세금계산기-주휴수당.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 주휴수당] 시급 ${val("wh-wage")}원 · 주 ${val("wh-hours")}시간 → 주휴수당 ${Calc.formatWon(res.holidayPay)} / 주급 ${Calc.formatWon(res.totalWeeklyPay)}`;
      }
    });
    update();
  }

  // 9. Gift Tax Calculator
  function initGiftTax() {
    if (!$("gift-amount")) return;
    const fields = [
      { param: "amount", id: "gift-amount" },
      { param: "relation", id: "gift-relation" },
      { param: "marriage", id: "gift-marriage", type: "checkbox" },
      { param: "marriageUsed", id: "gift-marriage-used" },
      { param: "usedDed", id: "gift-used-ded" },
      { param: "priorTax", id: "gift-prior-tax" }
    ];

    function compute() {
      return Calc.calcGiftTax(num("gift-amount") * 10000, val("gift-relation", "adultChild"), undefined, {
        marriageBirth: checked("gift-marriage") ? 100000000 - num("gift-marriage-used") * 10000 : 0,
        usedDeduction: num("gift-used-ded") * 10000,
        priorTax: num("gift-prior-tax") * 10000
      });
    }

    function update() {
      const rel = val("gift-relation", "adultChild");
      const mbRow = $("gift-marriage-field");
      if (mbRow) mbRow.hidden = !["adultChild", "minorChild", "adultGrandchild", "minorGrandchild"].includes(rel);
      const mbUsedWrap = $("gift-marriage-used-wrap");
      if (mbUsedWrap) mbUsedWrap.hidden = !checked("gift-marriage");
      const res = compute();
      setText("res-gift-final", Calc.formatWon(res.finalTax));
      setText("res-gift-sub", "신고세액공제 3% 적용 · 실효세율 " + Calc.formatPercent(res.effectiveRate, 1));
      setText("res-gift-gross", Calc.formatWon(res.gift));
      setText("res-gift-ded", negWon(res.deductionApplied - res.marriageBirthDeduction));
      setText("res-gift-mb", negWon(res.marriageBirthDeduction));
      setText("res-gift-base", Calc.formatWon(res.taxBase));
      setText("res-gift-calc", Calc.formatWon(res.calculatedTax));
      setText("res-gift-surcharge", Calc.formatWon(res.generationSkipSurcharge));
      setText("res-gift-prior", negWon(res.priorTaxCredit));
      setText("res-gift-credit", negWon(res.voluntaryCredit));
    }

    restoreParams(fields);
    bindInputs(["gift-amount", "gift-relation", "gift-marriage", "gift-marriage-used", "gift-used-ded", "gift-prior-tax"], update);
    bindPresets("#gift-presets", "gift-amount", update);
    bindShareActions("gift", {
      title: "세금계산기 · 증여세 계산 결과",
      filename: "세금계산기-증여세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 증여세] 증여액 ${val("gift-amount")}만 원 → 예상 납부세액 ${Calc.formatWon(res.finalTax)}`;
      }
    });
    update();
  }

  // 10. Global Mobile/Desktop Navigation Drawer & Home Category/Search Hub
  function normalizeQuery(str) {
    return String(str || "").toLowerCase().replace(/\s+/g, "");
  }

  function initNavigationDrawer() {
    const toggleBtn = $("menu-toggle-btn");
    const drawer = $("site-drawer");
    const closeBtn = $("drawer-close-btn");
    const searchInput = $("drawer-calc-search");
    const emptyMsg = $("drawer-search-empty");
    if (!toggleBtn || !drawer) return;

    const groups = Array.from(drawer.querySelectorAll("[data-drawer-group]"));

    function filterDrawer(query) {
      const q = normalizeQuery(query);
      let visibleTotal = 0;
      groups.forEach((group) => {
        const links = Array.from(group.querySelectorAll(".drawer-link"));
        let groupVisible = 0;
        links.forEach((link) => {
          const haystack = normalizeQuery(link.textContent + " " + (link.getAttribute("data-keywords") || ""));
          const show = !q || haystack.includes(q);
          link.hidden = !show;
          if (show) groupVisible++;
        });
        group.hidden = groupVisible === 0;
        visibleTotal += groupVisible;
      });
      if (emptyMsg) emptyMsg.hidden = visibleTotal > 0;
    }

    function openDrawer() {
      drawer.hidden = false;
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("drawer-open");
      if (closeBtn) closeBtn.focus();
    }

    function closeDrawer(restoreFocus) {
      if (drawer.hidden) return;
      drawer.hidden = true;
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("drawer-open");
      if (searchInput && searchInput.value) {
        searchInput.value = "";
        filterDrawer("");
      }
      if (restoreFocus !== false) toggleBtn.focus();
    }

    toggleBtn.addEventListener("click", function () {
      if (drawer.hidden) openDrawer();
      else closeDrawer(false);
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closeDrawer(true);
      });
    }

    drawer.addEventListener("click", function (e) {
      if (e.target === drawer) closeDrawer(true);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !drawer.hidden) closeDrawer(true);
    });

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        filterDrawer(searchInput.value);
      });
    }
  }

  function initHomeHub() {
    const tabButtons = Array.from(document.querySelectorAll("[data-cat-tab]"));
    const groups = Array.from(document.querySelectorAll("[data-cat-group]"));
    const searchInput = $("home-calc-search");
    const clearBtn = $("home-calc-clear");
    const emptyBox = $("home-search-empty");
    const resetBtn = $("home-search-reset");
    if (!tabButtons.length && !searchInput) return;

    let activeCat = "all";

    function applyFilter() {
      const q = normalizeQuery(searchInput ? searchInput.value : "");
      if (clearBtn) clearBtn.hidden = !q;

      let totalVisible = 0;
      groups.forEach((group) => {
        const groupId = group.getAttribute("data-cat-group");
        // 검색어가 있으면 선택한 탭과 무관하게 20종 전체에서 찾아 보여줌
        const catMatch = q ? true : activeCat === "all" || activeCat === groupId;
        const cards = Array.from(group.querySelectorAll(".dir-card"));
        let groupVisible = 0;

        cards.forEach((card) => {
          const haystack = normalizeQuery(card.textContent + " " + (card.getAttribute("data-keywords") || ""));
          const show = catMatch && (!q || haystack.includes(q));
          card.hidden = !show;
          if (show) groupVisible++;
        });

        group.hidden = groupVisible === 0;
        totalVisible += groupVisible;
      });

      if (emptyBox) emptyBox.hidden = totalVisible > 0;
    }

    tabButtons.forEach((btn) => {
      btn.addEventListener("click", function () {
        activeCat = btn.getAttribute("data-cat-tab") || "all";
        tabButtons.forEach((b) => {
          const isCurrent = b === btn;
          b.classList.toggle("active", isCurrent);
          b.setAttribute("aria-selected", isCurrent ? "true" : "false");
        });
        if (searchInput && searchInput.value) {
          searchInput.value = "";
        }
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", applyFilter);
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener("click", function () {
        searchInput.value = "";
        applyFilter();
        searchInput.focus();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        activeCat = "all";
        if (searchInput) searchInput.value = "";
        tabButtons.forEach((b) => {
          const isAll = b.getAttribute("data-cat-tab") === "all";
          b.classList.toggle("active", isAll);
          b.setAttribute("aria-selected", isAll ? "true" : "false");
        });
        applyFilter();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNavigationDrawer();
    initHomeHub();
    initSalary();
    initFreelancer();
    initStockTax();
    initStockLossHarvesting();
    initRealEstate();
    initJeonse();
    initSeverance();
    initUnemployment();
    initWeeklyHoliday();
    initGiftTax();
  });
})();
