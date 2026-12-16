(function () {
  "use strict";

  const Calc = window.SemNoteCalc;
  const UI = window.SemNoteUI;
  if (!Calc || !UI) return;

  const { $, num, checked, val, negWon, setText, setNote, restoreParams, bindInputs, bindPresets, bindShareActions } = UI;

  // 10. 연말정산 환급액 계산기
  function initYearEndTax() {
    const ddayEl = $("ye-dday");
    if (ddayEl) {
      const deadStr = ddayEl.getAttribute("data-deadline") || "2026-12-31";
      const kstToday = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      const diff = Math.round((Date.parse(deadStr + "T00:00:00Z") - Date.parse(kstToday + "T00:00:00Z")) / 86400000);
      if (diff > 0) ddayEl.textContent = "2026 공제 마감 D-" + diff + " (12/31)";
      else if (diff === 0) ddayEl.textContent = "2026 공제 마감 D-Day (오늘 12/31)";
      else ddayEl.textContent = "2026 귀속 연말정산 간소화·신고 기간";
    }
    if (!$("ye-gross")) return;
    const fields = [
      { param: "gross", id: "ye-gross" },
      { param: "prepaid", id: "ye-prepaid" },
      { param: "deps", id: "ye-deps" },
      { param: "children", id: "ye-children" },
      { param: "credit", id: "ye-credit" },
      { param: "debit", id: "ye-debit" },
      { param: "market", id: "ye-market" },
      { param: "transit", id: "ye-transit" },
      { param: "culture", id: "ye-culture" },
      { param: "pension", id: "ye-pension" },
      { param: "rent", id: "ye-rent" },
      { param: "rentM", id: "ye-rent-monthly" },
      { param: "rentMo", id: "ye-rent-months" },
      { param: "medUnlim", id: "ye-medical-unlimited" },
      { param: "medical", id: "ye-medical" },
      { param: "medIns", id: "ye-medical-insurance" },
      { param: "education", id: "ye-education" },
      { param: "donation", id: "ye-donation" }
    ];

    function compute() {
      const prepaidEl = $("ye-prepaid");
      const prepaidRaw = prepaidEl && prepaidEl.value !== "" ? num("ye-prepaid") * 10000 : null;
      return Calc.calcYearEndTax({
        gross: num("ye-gross") * 10000,
        prepaidTax: prepaidRaw,
        dependents: num("ye-deps", 1),
        children: num("ye-children"),
        creditCard: num("ye-credit") * 10000,
        debitCash: num("ye-debit") * 10000,
        traditionalMarket: num("ye-market") * 10000,
        publicTransit: num("ye-transit") * 10000,
        cultureSports: num("ye-culture") * 10000,
        pensionIrp: num("ye-pension") * 10000,
        monthlyRentAnnual: num("ye-rent") * 10000,
        monthlyRentMonthly: num("ye-rent-monthly") * 10000,
        monthlyRentMonths: num("ye-rent-months", 12),
        medical: num("ye-medical") * 10000,
        medicalUnlimited: num("ye-medical-unlimited") * 10000,
        medicalInsurance: num("ye-medical-insurance") * 10000,
        education: num("ye-education") * 10000,
        donation: num("ye-donation") * 10000
      });
    }

    function update() {
      const res = compute();
      const isRefund = res.refundAmount >= 0;
      setText("res-ye-label", isRefund ? "예상 연말정산 환급액" : "예상 추가 납부세액");
      setText("res-ye-main", (isRefund ? "+" : "-") + Calc.formatWon(Math.abs(res.refundAmount)));
      setText(
        "res-ye-sub",
        "결정세액 " + Calc.formatWon(res.determinedTotalTax) + "(지방소득세 포함) · 기납부세액 " + Calc.formatWon(res.prepaidTax) + "(지방소득세 포함)"
      );
      setText("res-ye-earned", Calc.formatWon(res.earnedIncome));
      setText(
        "res-ye-card",
        res.cardExtraDeduction > 0
          ? negWon(res.cardDeduction) + " (기본 " + Calc.formatWon(res.cardBasicDeduction) + " + 추가 " + Calc.formatWon(res.cardExtraDeduction) + ")"
          : negWon(res.cardDeduction)
      );
      setText("res-ye-card-extra", negWon(res.cardExtraDeduction));
      setText("res-ye-rent-credit", negWon(res.rentCredit));
      setText("res-ye-medical-credit", negWon(res.medicalCredit));
      setText("res-ye-base", Calc.formatWon(res.taxBase) + " (" + Math.round(res.marginalRate * 100) + "% 구간)");
      setText("res-ye-calc", Calc.formatWon(res.calculatedTax));
      setText("res-ye-credit", negWon(res.totalTaxCredit));
      setText("res-ye-det", Calc.formatWon(res.determinedTotalTax));
      setText("res-ye-det-income", Calc.formatWon(res.determinedIncomeTax));
      setText("res-ye-det-local", Calc.formatWon(res.determinedLocalTax));
      setText("res-ye-prepaid", Calc.formatWon(res.prepaidTax));
      setNote(
        "res-ye-note",
        isRefund
          ? "기납부세액보다 결정세액이 적어 약 " + Calc.formatWon(res.refundAmount) + " 환급이 예상됩니다."
          : "기납부세액보다 결정세액이 많아 약 " + Calc.formatWon(Math.abs(res.refundAmount)) + " 추가 납부가 예상됩니다."
      );

      // 전용 입력 칸 실시간 안내 문구
      if ($("ye-card-hint")) {
        setText(
          "ye-card-hint",
          res.gross > 70000000
            ? "총급여 7,000만 원 초과자는 전통시장·대중교통 40% 추가한도 최대 200만 원 적용 (문화체육 별도 30%·추가한도 제외, 일반 카드 칸에 합산)"
            : "기본 한도(300만~400만 원) 초과 시 전통시장·대중교통 40% + 문화체육 30% 합산 최대 300만 원 추가 공제"
        );
      }
      if ($("ye-medical-hint")) {
        const medThreshold = Math.floor(res.gross * 0.03);
        setText(
          "ye-medical-hint",
          "총급여 3% 문턱 " +
            Calc.formatWon(medThreshold) +
            " · 실손 차감 후 의료비 " +
            Calc.formatWon(res.netMedicalTotal) +
            " · 공제대상 " +
            Calc.formatWon(res.medicalEligible)
        );
      }
      if ($("ye-rent-hint")) {
        const rateLabel = res.gross <= 55000000 ? "17%" : "15%";
        if (res.gross > 80000000) {
          setText("ye-rent-hint", "총급여 8,000만 원 초과자는 월세 세액공제 대상에서 제외됩니다.");
        } else if (num("ye-rent-monthly") > 0) {
          const mo = Math.min(12, Math.max(0, Math.floor(num("ye-rent-months", 12))));
          setText(
            "ye-rent-hint",
            "월 " +
              Calc.formatWon(num("ye-rent-monthly") * 10000) +
              " × " +
              mo +
              "개월 = 연 " +
              Calc.formatWon(res.effectiveMonthlyRentAnnual) +
              " 적용 (연 1,000만 원 한도 · " +
              rateLabel +
              ")"
          );
        } else if (num("ye-rent") > 0) {
          setText(
            "ye-rent-hint",
            "연간 총액 " + Calc.formatWon(res.effectiveMonthlyRentAnnual) + " 적용 (연 1,000만 원 한도 · " + rateLabel + ")"
          );
        } else {
          setText(
            "ye-rent-hint",
            "월세 월액×낸 개월 수 또는 연간 총액 중 하나만 입력하세요 (2026 연 1,000만 원 한도 · " + rateLabel + ")."
          );
        }
      }
    }

    // 월세 월액×개월 수 vs 연간 총액 상호 배타 처리 (둘 중 하나 입력)
    const rentAnnualEl = $("ye-rent");
    const rentMonthlyEl = $("ye-rent-monthly");
    const rentMonthsEl = $("ye-rent-months");
    if (rentAnnualEl && rentMonthlyEl) {
      const clearAnnualIfMonthly = () => {
        if (num("ye-rent-monthly") > 0) rentAnnualEl.value = "0";
      };
      const clearMonthlyIfAnnual = () => {
        if (num("ye-rent") > 0) rentMonthlyEl.value = "0";
      };
      rentMonthlyEl.addEventListener("input", clearAnnualIfMonthly);
      rentMonthlyEl.addEventListener("change", clearAnnualIfMonthly);
      if (rentMonthsEl) {
        rentMonthsEl.addEventListener("input", clearAnnualIfMonthly);
        rentMonthsEl.addEventListener("change", clearAnnualIfMonthly);
      }
      rentAnnualEl.addEventListener("input", clearMonthlyIfAnnual);
      rentAnnualEl.addEventListener("change", clearMonthlyIfAnnual);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#ye-presets", "ye-gross", update);
    bindShareActions("ye", {
      title: "세금계산기 · 연말정산 환급액 계산 결과",
      filename: "세금계산기-연말정산.png",
      fields,
      getSummary: () => {
        const res = compute();
        const tag = res.refundAmount >= 0 ? "환급 " + Calc.formatWon(res.refundAmount) : "추가납부 " + Calc.formatWon(Math.abs(res.refundAmount));
        return `[세금계산기 연말정산] 총급여 ${val("ye-gross")}만 원 → 예상 ${tag} (결정세액 ${Calc.formatWon(res.determinedTotalTax)})`;
      }
    });
    update();
  }

  // 11. 맞벌이 부부 연말정산 절세 계산기
  function initCoupleTax() {
    if (!$("cp-husband")) return;
    const fields = [
      { param: "h", id: "cp-husband" },
      { param: "w", id: "cp-wife" },
      { param: "children", id: "cp-children" },
      { param: "otherDeps", id: "cp-other-deps" },
      { param: "med", id: "cp-medical" },
      { param: "edu", id: "cp-education" },
      { param: "card", id: "cp-card" }
    ];

    function compute() {
      return Calc.calcCoupleTax({
        husbandGross: num("cp-husband") * 10000,
        wifeGross: num("cp-wife") * 10000,
        children: num("cp-children"),
        otherDeps: num("cp-other-deps"),
        sharedMedical: num("cp-medical") * 10000,
        sharedEducation: num("cp-education") * 10000,
        sharedCard: num("cp-card") * 10000
      });
    }

    function update() {
      const res = compute();
      const b = res.best;
      setText("res-cp-main", Calc.formatWon(b.totalTax));
      setText(
        "res-cp-sub",
        res.maxSavings > 0
          ? "최적 배분 시 최악 조합 대비 연 " + Calc.formatWon(res.maxSavings) + " 절세!"
          : "부부 합산 결정세액 (지방소득세 포함)"
      );
      setText("res-cp-dep-split", "남편 " + (b.hChild + b.hOther) + "명 (자녀 " + b.hChild + ") · 아내 " + (b.wChild + b.wOther) + "명 (자녀 " + b.wChild + ")");
      setText("res-cp-med-split", num("cp-medical") > 0 ? (b.medTo === "H" ? "남편 몰아주기 유리" : "아내 몰아주기 유리") : "입력 없음");
      setText("res-cp-edu-split", num("cp-education") > 0 ? (b.eduTo === "H" ? "남편 몰아주기 유리" : "아내 몰아주기 유리") : "입력 없음");
      setText("res-cp-card-split", num("cp-card") > 0 ? (b.cardTo === "H" ? "남편 카드 사용 유리" : "아내 카드 사용 유리") : "입력 없음");
      setText("res-cp-best-each", "남편 " + Calc.formatWon(b.husbandTax) + " + 아내 " + Calc.formatWon(b.wifeTax));
      setText("res-cp-all-h", Calc.formatWon(res.allHusband.totalTax));
      setText("res-cp-all-w", Calc.formatWon(res.allWife.totalTax));
      setText("res-cp-savings", Calc.formatWon(res.maxSavings));
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindShareActions("cp", {
      title: "세금계산기 · 맞벌이 부부 절세 계산 결과",
      filename: "세금계산기-맞벌이절세.png",
      fields,
      getSummary: () => {
        const res = compute();
        const b = res.best;
        return `[세금계산기 맞벌이 절세] 남편 ${val("cp-husband")}만 · 아내 ${val("cp-wife")}만 → 최적 합산세액 ${Calc.formatWon(b.totalTax)} (최대 ${Calc.formatWon(res.maxSavings)} 절세)`;
      }
    });
    update();
  }

  // 12. 사업소득금액 · 종합소득세 계산기
  function initBusinessTax() {
    if (!$("biz-revenue")) return;
    const fields = [
      { param: "rev", id: "biz-revenue" },
      { param: "mode", id: "biz-mode" },
      { param: "rate", id: "biz-rate" },
      { param: "exp", id: "biz-actual-exp" },
      { param: "deps", id: "biz-deps" },
      { param: "yellow", id: "biz-yellow" },
      { param: "pension", id: "biz-pension" },
      { param: "auto33", id: "biz-auto33", type: "checkbox" },
      { param: "prepaid", id: "biz-prepaid" }
    ];

    function compute() {
      return Calc.calcBusinessIncomeTax({
        revenue: num("biz-revenue") * 10000,
        expenseMode: val("biz-mode", "simple"),
        expenseRate: num("biz-rate", 64.1),
        actualExpenses: num("biz-actual-exp") * 10000,
        dependents: num("biz-deps", 1),
        yellowUmbrella: num("biz-yellow") * 10000,
        pensionIrp: num("biz-pension") * 10000,
        autoPrepaid33: checked("biz-auto33"),
        prepaidTax: num("biz-prepaid") * 10000
      });
    }

    function update() {
      const mode = val("biz-mode", "simple");
      const rateField = $("biz-rate-field");
      const expField = $("biz-exp-field");
      const prepaidField = $("biz-prepaid-field");
      if (rateField) rateField.hidden = mode === "actual";
      if (expField) expField.hidden = mode !== "actual";
      if (prepaidField) prepaidField.hidden = checked("biz-auto33");

      const res = compute();
      const isRefund = res.balanceDue < 0;
      setText("res-biz-label", isRefund ? "5월 종합소득세 예상 환급액" : "5월 종합소득세 예상 납부액");
      setText("res-biz-main", (isRefund ? "+" : "") + Calc.formatWon(Math.abs(res.balanceDue)));
      setText("res-biz-sub", "사업소득금액 " + Calc.formatWon(res.businessIncome) + " · 결정세액 " + Calc.formatWon(res.totalTax));
      setText("res-biz-exp", negWon(res.recognizedExpenses));
      setText("res-biz-income", Calc.formatWon(res.businessIncome));
      setText("res-biz-yellow", negWon(res.yellowDeduction) + " (한도 " + Calc.formatWon(res.yellowLimit) + ")");
      setText("res-biz-base", Calc.formatWon(res.taxBase) + " (" + Math.round(res.marginalRate * 100) + "% 구간)");
      setText("res-biz-total", Calc.formatWon(res.totalTax));
      setText("res-biz-prepaid", negWon(res.prepaidTax));
      setText("res-biz-due", (isRefund ? "환급 " : "납부 ") + Calc.formatWon(Math.abs(res.balanceDue)));
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#biz-presets", "biz-revenue", update);
    bindPresets("#biz-rate-presets", "biz-rate", update);
    bindShareActions("biz", {
      title: "세금계산기 · 사업소득금액 · 종합소득세 계산 결과",
      filename: "세금계산기-종합소득세.png",
      fields,
      getSummary: () => {
        const res = compute();
        const tag = res.balanceDue < 0 ? "환급 " + Calc.formatWon(Math.abs(res.balanceDue)) : "추가납부 " + Calc.formatWon(res.balanceDue);
        return `[세금계산기 종합소득세] 연 매출 ${val("biz-revenue")}만 원 → 사업소득금액 ${Calc.formatWon(res.businessIncome)} / 5월 ${tag}`;
      }
    });
    update();
  }

  // 13. 상속세 계산기
  function initInheritanceTax() {
    if (!$("inh-estate")) return;
    const fields = [
      { param: "estate", id: "inh-estate" },
      { param: "debt", id: "inh-debt" },
      { param: "prior", id: "inh-prior" },
      { param: "spouse", id: "inh-spouse", type: "checkbox" },
      { param: "spouseActual", id: "inh-spouse-actual" },
      { param: "children", id: "inh-children" },
      { param: "fin", id: "inh-financial" }
    ];

    function compute() {
      return Calc.calcInheritanceTax({
        grossEstate: num("inh-estate") * 100000000,
        debt: num("inh-debt") * 100000000,
        priorGifts: num("inh-prior") * 100000000,
        hasSpouse: checked("inh-spouse"),
        spouseActual: num("inh-spouse-actual") * 100000000,
        children: num("inh-children", 2),
        netFinancial: num("inh-financial") * 100000000,
        voluntary: true
      });
    }

    function update() {
      const spField = $("inh-spouse-actual-field");
      if (spField) spField.hidden = !checked("inh-spouse");
      const res = compute();
      setText("res-inh-main", Calc.formatWon(res.finalTax));
      setText("res-inh-sub", "자진신고 3% 공제 적용 · 실효세율 " + Calc.formatPercent(res.effectiveRate, 1));
      setText("res-inh-val", Calc.formatWon(res.taxableValue));
      setText(
        "res-inh-lump",
        negWon(res.lumpSumOrItem) + (res.isSpouseOnly ? " (단독상속 기초공제)" : "")
      );
      setText("res-inh-spouse", negWon(res.spouseDeduction));
      setText("res-inh-fin", negWon(res.financialDeduction));
      setText("res-inh-base", Calc.formatWon(res.taxBase));
      setText("res-inh-calc", Calc.formatWon(res.calculatedTax));
      setText("res-inh-credit", negWon(res.voluntaryCredit));
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#inh-presets", "inh-estate", update);
    bindShareActions("inh", {
      title: "세금계산기 · 상속세 계산 결과",
      filename: "세금계산기-상속세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 상속세] 상속재산 ${val("inh-estate")}억 원 → 예상 납부세액 ${Calc.formatWon(res.finalTax)} (공제 합계 ${Calc.formatWon(res.totalDeduction)})`;
      }
    });
    update();
  }

  // 14. 부동산 양도소득세 계산기
  function initTransferTax() {
    if (!$("tr-buy")) return;
    const fields = [
      { param: "buy", id: "tr-buy" },
      { param: "sell", id: "tr-sell" },
      { param: "exp", id: "tr-exp" },
      { param: "hold", id: "tr-hold" },
      { param: "reside", id: "tr-reside" },
      { param: "oneHome", id: "tr-onehome", type: "checkbox" },
      { param: "needReside", id: "tr-need-reside", type: "checkbox" },
      { param: "heavy", id: "tr-heavy" }
    ];

    function compute() {
      const heavyMode = val("tr-heavy", "none");
      return Calc.calcPropertyTransferTax({
        buyPrice: num("tr-buy") * 100000000,
        sellPrice: num("tr-sell") * 100000000,
        expenses: num("tr-exp") * 10000,
        holdYears: num("tr-hold", 5),
        resideYears: num("tr-reside", 3),
        isOneHome: heavyMode === "none" && checked("tr-onehome"),
        needReside2Years: checked("tr-need-reside"),
        heavyMode
      });
    }

    function update() {
      const heavyMode = val("tr-heavy", "none");
      const oneHomeEl = $("tr-onehome");
      if (heavyMode !== "none" && oneHomeEl && oneHomeEl.checked) {
        oneHomeEl.checked = false;
      }
      const res = compute();
      setText("res-tr-main", Calc.formatWon(res.totalTax));
      setText("res-tr-sub", "양도차익 " + Calc.formatWon(res.totalGain) + " · 실효세율 " + Calc.formatPercent(res.effectiveRate, 1));
      setText("res-tr-gain", Calc.formatWon(res.totalGain));
      setText("res-tr-exempt", negWon(res.exemptGain));
      setText("res-tr-lt", negWon(res.ltDeduction) + " (" + Math.round(res.ltDeductionRate * 100) + "%)");
      setText("res-tr-basic", negWon(res.basicDeduction));
      setText("res-tr-base", Calc.formatWon(res.taxBase));
      setText("res-tr-tax", Calc.formatWon(res.transferTax));
      setText("res-tr-local", Calc.formatWon(res.localTax));
      setNote("res-tr-note", res.note);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#tr-presets", "tr-sell", update);
    bindShareActions("tr", {
      title: "세금계산기 · 부동산 양도소득세 계산 결과",
      filename: "세금계산기-부동산양도세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 부동산 양도세] 취득 ${val("tr-buy")}억 → 양도 ${val("tr-sell")}억 → 총 양도세 ${Calc.formatWon(res.totalTax)}`;
      }
    });
    update();
  }

  // 15. 부가가치세(VAT) 계산기
  function initVat() {
    if (!$("vat-mode")) return;
    const fields = [
      { param: "mode", id: "vat-mode" },
      { param: "amount", id: "vat-amount" },
      { param: "inc", id: "vat-inclusive", type: "checkbox" },
      { param: "sales", id: "vat-sales" },
      { param: "purchases", id: "vat-purchases" },
      { param: "card", id: "vat-card" },
      { param: "vrate", id: "vat-value-rate" }
    ];

    function compute() {
      return Calc.calcVat({
        mode: val("vat-mode", "simple"),
        amount: num("vat-amount") * 10000,
        isInclusive: checked("vat-inclusive"),
        sales: num("vat-sales") * 10000,
        purchases: num("vat-purchases") * 10000,
        cardSales: num("vat-card") * 10000,
        vatValueRate: num("vat-value-rate", 30) / 100
      });
    }

    function update() {
      const mode = val("vat-mode", "simple");
      const simpleBox = $("vat-simple-box");
      const bizBox = $("vat-biz-box");
      const vrateBox = $("vat-vrate-field");
      if (simpleBox) simpleBox.hidden = mode !== "simple";
      if (bizBox) bizBox.hidden = mode === "simple";
      if (vrateBox) vrateBox.hidden = mode !== "simplified";

      const res = compute();
      if (mode === "simple") {
        setText("res-vat-label", "부가가치세 (10%)");
        setText("res-vat-main", Calc.formatWon(res.vat));
        setText("res-vat-sub", "공급가액 " + Calc.formatWon(res.supply) + " · 합계금액 " + Calc.formatWon(res.total));
        setText("res-vat-row1-k", "공급가액");
        setText("res-vat-row1-v", Calc.formatWon(res.supply));
        setText("res-vat-row2-k", "부가가치세 (10%)");
        setText("res-vat-row2-v", Calc.formatWon(res.vat));
        setText("res-vat-row3-k", "신용카드 발행공제");
        setText("res-vat-row3-v", "-");
        setText("res-vat-row4-k", "합계금액 (공급대가)");
        setText("res-vat-row4-v", Calc.formatWon(res.total));
        setNote("res-vat-note", "");
      } else {
        const isRefund = res.payableVat < 0;
        setText("res-vat-label", isRefund ? "부가가치세 예상 환급액" : "예상 납부 부가가치세");
        setText("res-vat-main", (isRefund ? "+" : "") + Calc.formatWon(Math.abs(res.payableVat)));
        setText("res-vat-sub", mode === "simplified" ? "간이과세자 (부가가치율 " + Math.round(res.vatValueRate * 100) + "%)" : "일반과세자 기준");
        setText("res-vat-row1-k", "매출세액");
        setText("res-vat-row1-v", Calc.formatWon(res.salesVat));
        setText("res-vat-row2-k", mode === "simplified" ? "매입세액공제 (0.5%)" : "매입세액 (10%)");
        setText("res-vat-row2-v", negWon(res.purchaseVat));
        setText("res-vat-row3-k", "신용카드 발행공제 (1.3%)");
        setText("res-vat-row3-v", negWon(res.cardCredit));
        setText("res-vat-row4-k", isRefund ? "최종 예상 환급액" : "최종 예상 납부세액");
        setText("res-vat-row4-v", Calc.formatWon(Math.abs(res.payableVat)));
        const vatNote = res.exempt
          ? "간이과세자 연 공급대가 4,800만 원 미만으로 납부의무가 면제됩니다(신고는 필수, 세금계산서 발급분 제외)."
          : res.overSimplifiedLimit
          ? "연 공급대가 1억 400만 원 이상은 다음 해 7월 1일부터 일반과세자로 전환됩니다."
          : "";
        setNote("res-vat-note", vatNote);
      }
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#vat-presets", "vat-amount", update);
    bindShareActions("vat", {
      title: "세금계산기 · 부가가치세(VAT) 계산 결과",
      filename: "세금계산기-부가가치세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return res.mode === "simple"
          ? `[세금계산기 부가세] 공급가액 ${Calc.formatWon(res.supply)} + 부가세 ${Calc.formatWon(res.vat)} = 합계 ${Calc.formatWon(res.total)}`
          : `[세금계산기 부가세] 예상 납부세액 ${Calc.formatWon(res.payableVat)}`;
      }
    });
    update();
  }

  // 16. 금융소득종합과세 계산기
  function initFinancialTax() {
    if (!$("fin-interest")) return;
    const fields = [
      { param: "int", id: "fin-interest" },
      { param: "div", id: "fin-dividend" },
      { param: "dom", id: "fin-domestic", type: "checkbox" },
      { param: "other", id: "fin-other" }
    ];

    function compute() {
      return Calc.calcFinancialTax({
        interest: num("fin-interest") * 10000,
        dividend: num("fin-dividend") * 10000,
        domesticDividend: $("fin-domestic") ? checked("fin-domestic") : true,
        otherIncome: num("fin-other") * 10000
      });
    }

    function update() {
      const res = compute();
      setText("res-fin-main", Calc.formatWon(res.additionalTotal));
      setText(
        "res-fin-sub",
        res.isComprehensive
          ? "금융소득 " + Calc.formatWon(res.totalFinancial) + (res.dividendTaxCredit > 0 ? " · 배당세액공제 " + Calc.formatWon(res.dividendTaxCredit) + " 반영" : " → 종합과세 대상")
          : "연 2,000만 원 이하 분리과세 종결 (추가 납부 0원)"
      );
      setText("res-fin-total", Calc.formatWon(res.totalFinancial));
      setText("res-fin-excess", Calc.formatWon(res.excessFinancial));
      setText("res-fin-withheld", Calc.formatWon(res.withheldTotal));
      setText("res-fin-add-nat", Calc.formatWon(res.additionalNational));
      setText("res-fin-add-loc", Calc.formatWon(res.additionalLocal));
      setText("res-fin-all-tax", Calc.formatWon(res.totalFinancialTax));
      setText("res-fin-after", Calc.formatWon(res.afterTaxFinancial));
      setNote(
        "res-fin-note",
        res.healthInsuranceWarning
          ? "이자·배당 합계가 연 2,000만 원을 초과해 5월 종합소득세 신고 대상이며, 건강보험 피부양자 탈락 및 소득월액보험료 부과 대상이 될 수 있습니다."
          : ""
      );
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#fin-presets", "fin-dividend", update);
    bindShareActions("fin", {
      title: "세금계산기 · 금융소득종합과세 계산 결과",
      filename: "세금계산기-금융소득종합과세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 금융소득종합과세] 금융소득 ${Calc.formatWon(res.totalFinancial)} → 원천징수 ${Calc.formatWon(res.withheldTotal)} + 추가세액 ${Calc.formatWon(res.additionalTotal)}`;
      }
    });
    update();
  }

  // 17. 자동차세 & 자동차 취득세 계산기
  function initCarTax() {
    if (!$("car-type")) return;
    const fields = [
      { param: "type", id: "car-type" },
      { param: "cc", id: "car-cc" },
      { param: "age", id: "car-age" },
      { param: "prepay", id: "car-prepay" },
      { param: "price", id: "car-price" },
      { param: "used", id: "car-used", type: "checkbox" }
    ];

    function compute() {
      return Calc.calcCarTax({
        carType: val("car-type", "passenger"),
        cc: num("car-cc", 1998),
        carAge: num("car-age", 1),
        prepayMonth: num("car-prepay", 1),
        carPrice: num("car-price", 3500) * 10000,
        isUsedCar: checked("car-used")
      });
    }

    function update() {
      const t = val("car-type", "passenger");
      const ccField = $("car-cc-field");
      if (ccField) ccField.hidden = t === "ev" || t === "van11" || t === "van7";
      const res = compute();
      setText("res-car-main", Calc.formatWon(res.finalCarTax));
      setText(
        "res-car-sub",
        res.prepayUnavailable
          ? "연세액 10만 원 이하는 6월 일시부과 대상으로 6·9월 연납 불가 (1·3월 연납만 가능) · 취득세 " + Calc.formatWon(res.finalAcqTax)
          : res.prepayDiscount > 0
          ? "연납 할인 " + Calc.formatWon(res.prepayDiscount) + " 적용 · 차량 취득세 " + Calc.formatWon(res.finalAcqTax)
          : (res.carType === "van11" ? "연간 승합차 정액 자동차세 (교육세 면제)" : "연간 자동차세 (교육세 포함)") + " · 차량 취득세 " + Calc.formatWon(res.finalAcqTax)
      );
      setText("res-car-base", Calc.formatWon(res.discountedBase) + (res.ageDiscountRate > 0 ? " (차령 -" + Math.round(res.ageDiscountRate * 100) + "%)" : ""));
      setText("res-car-edu", res.carType === "van11" ? "0원 (승합차 면제)" : Calc.formatWon(res.localEduTax));
      setText("res-car-annual", Calc.formatWon(res.annualCarTax));
      setText("res-car-prepay", res.prepayUnavailable ? "0원 (6·9월 연납 불가)" : negWon(res.prepayDiscount));
      setText(
        "res-car-acq-raw",
        Calc.formatWon(res.rawAcqTax) + " (" + Math.round(res.acqRate * 100) + "%" + (res.isUsedCar ? "" : " · 공급가 기준") + ")"
      );
      setText("res-car-acq-relief", negWon(res.acqRelief));
      setText("res-car-acq-final", Calc.formatWon(res.finalAcqTax));
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#car-cc-presets", "car-cc", update);
    bindShareActions("car", {
      title: "세금계산기 · 자동차세 · 취득세 계산 결과",
      filename: "세금계산기-자동차세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 자동차세] 연간 자동차세 ${Calc.formatWon(res.finalCarTax)} / 차량 취득세 ${Calc.formatWon(res.finalAcqTax)}`;
      }
    });
    update();
  }

  // 18. 기타소득세(8.8%) 계산기
  function initOtherIncome() {
    if (!$("oth-gross")) return;
    const fields = [
      { param: "gross", id: "oth-gross" },
      { param: "rate", id: "oth-exp-rate" }
    ];

    function compute() {
      return Calc.calcOtherIncomeTax({
        gross: num("oth-gross") * 10000,
        expenseRatePct: num("oth-exp-rate", 60)
      });
    }

    function update() {
      const res = compute();
      setText("res-oth-main", Calc.formatWon(res.net));
      setText("res-oth-sub", "원천징수 " + Calc.formatWon(res.totalTax) + " (실효세율 " + Calc.formatPercent(res.effectiveRate, 1) + ")");
      setText("res-oth-gross", Calc.formatWon(res.gross));
      setText("res-oth-exp", negWon(res.expenseAmount) + " (" + Math.round(res.expenseRate * 100) + "%)");
      setText("res-oth-income", Calc.formatWon(res.otherIncome));
      setText("res-oth-inc-tax", Calc.formatWon(res.incomeTax));
      setText("res-oth-loc-tax", Calc.formatWon(res.localTax));
      setText("res-oth-total-tax", negWon(res.totalTax));
      setNote(
        "res-oth-note",
        res.taxFreeMin
          ? "건별 기타소득금액이 5만 원 이하(과세최저한)로 세금이 0원입니다."
          : res.separateTaxEligible
          ? "연간 기타소득금액 합계가 300만 원 이하라면 5월 종합소득세에 합산하지 않고 분리과세를 선택할 수 있습니다."
          : "연간 기타소득금액이 300만 원을 초과해 다음 해 5월 종합소득세 합산 신고 대상입니다."
      );
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#oth-presets", "oth-gross", update);
    bindShareActions("oth", {
      title: "세금계산기 · 기타소득세(8.8%) 계산 결과",
      filename: "세금계산기-기타소득세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 기타소득세] 지급액 ${Calc.formatWon(res.gross)} → 세금 ${Calc.formatWon(res.totalTax)} / 실수령 ${Calc.formatWon(res.net)}`;
      }
    });
    update();
  }

  // 19. 보유세(재산세 · 종부세) 계산기
  function initHoldingTax() {
    if (!$("hold-price")) return;
    const fields = [
      { param: "price", id: "hold-price" },
      { param: "oneHome", id: "hold-onehome", type: "checkbox" },
      { param: "threePlus", id: "hold-threeplus", type: "checkbox" },
      { param: "age", id: "hold-age" },
      { param: "years", id: "hold-years" }
    ];

    function compute() {
      return Calc.calcHoldingTax({
        officialPrice: num("hold-price") * 100000000,
        isOneHome: checked("hold-onehome"),
        isThreePlus: checked("hold-threeplus"),
        ownerAge: num("hold-age", 45),
        holdYears: num("hold-years", 5)
      });
    }

    function update() {
      const threeField = $("hold-three-field");
      if (threeField) threeField.hidden = checked("hold-onehome");
      const res = compute();
      setText("res-hold-main", Calc.formatWon(res.totalHoldingTax));
      setText("res-hold-sub", "재산세 등 " + Calc.formatWon(res.totalPropertyTax) + " + 종부세 등 " + Calc.formatWon(res.totalJongbuTax));
      setText("res-hold-prop-base", Calc.formatWon(res.propBase) + " (공정시장 " + Math.round(res.propRatio * 100) + "%)");
      setText("res-hold-prop", Calc.formatWon(res.propertyTax));
      setText("res-hold-urban", Calc.formatWon(res.urbanTax + res.propEduTax));
      setText("res-hold-jb-base", Calc.formatWon(res.jongbuBase) + " (공제 " + Math.round(res.jongbuDeduction / 100000000) + "억)");
      setText("res-hold-jb-credit", res.creditRate > 0 ? Math.round(res.creditRate * 100) + "% 적용" : "해당 없음");
      setText("res-hold-jb", Calc.formatWon(res.totalJongbuTax));
      setText("res-hold-total", Calc.formatWon(res.totalHoldingTax));
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#hold-presets", "hold-price", update);
    bindShareActions("hold", {
      title: "세금계산기 · 보유세(재산세·종부세) 계산 결과",
      filename: "세금계산기-보유세.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 보유세] 공시가격 ${val("hold-price")}억 원 → 연간 총 보유세 ${Calc.formatWon(res.totalHoldingTax)} (재산세 ${Calc.formatWon(res.totalPropertyTax)} + 종부세 ${Calc.formatWon(res.totalJongbuTax)})`;
      }
    });
    update();
  }

  // 20. 근로장려금 · 자녀장려금 계산기
  function initEitc() {
    if (!$("eitc-household")) return;
    const fields = [
      { param: "hh", id: "eitc-household" },
      { param: "inc", id: "eitc-income" },
      { param: "children", id: "eitc-children" },
      { param: "assets", id: "eitc-assets" }
    ];

    function compute() {
      return Calc.calcEitc({
        household: val("eitc-household", "single"),
        income: num("eitc-income") * 10000,
        children: num("eitc-children", 0),
        assets: num("eitc-assets", 1) * 100000000
      });
    }

    function update() {
      const hh = val("eitc-household", "single");
      const childField = $("eitc-child-field");
      if (childField) childField.hidden = hh === "single";
      const res = compute();
      setText("res-eitc-main", Calc.formatWon(res.totalBenefit));
      setText("res-eitc-sub", "근로장려금 " + Calc.formatWon(res.eitc) + " + 자녀장려금 " + Calc.formatWon(res.ctc));
      setText("res-eitc-limit", Calc.formatWon(res.maxIncomeLimit) + " 미만");
      setText("res-eitc-work", Calc.formatWon(res.eitc));
      setText("res-eitc-child", Calc.formatWon(res.ctc));
      setText("res-eitc-asset", res.assetEligible ? (res.assetHalfPenalty ? "충족 (50% 감액 구간)" : "충족 (100% 지급)") : "초과 (지급 제외)");
      setNote("res-eitc-note", res.statusNote);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#eitc-presets", "eitc-income", update);
    bindShareActions("eitc", {
      title: "세금계산기 · 근로·자녀장려금 계산 결과",
      filename: "세금계산기-근로장려금.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 근로·자녀장려금] 총 예상 수령액 ${Calc.formatWon(res.totalBenefit)} (근로 ${Calc.formatWon(res.eitc)} + 자녀 ${Calc.formatWon(res.ctc)})`;
      }
    });
    update();
  }

  // 21. 중도퇴사자 · 중도입사자 · 이직 연말정산 계산기
  function initMidYearTax() {
    if (!$("my-type")) return;
    const fields = [
      { param: "type", id: "my-type" },
      { param: "prevGross", id: "my-prev-gross" },
      { param: "prevMonths", id: "my-prev-months" },
      { param: "prevPrepaid", id: "my-prev-prepaid" },
      { param: "currGross", id: "my-curr-gross" },
      { param: "currMonths", id: "my-curr-months" },
      { param: "currPrepaid", id: "my-curr-prepaid" },
      { param: "deps", id: "my-deps" },
      { param: "children", id: "my-children" },
      { param: "credit", id: "my-credit" },
      { param: "debit", id: "my-debit" },
      { param: "pension", id: "my-pension" },
      { param: "rent", id: "my-rent" },
      { param: "medical", id: "my-medical" },
      { param: "education", id: "my-education" }
    ];

    function parseOptManwon(id) {
      const el = $(id);
      if (!el || el.value === "") return null;
      return num(id) * 10000;
    }

    function compute() {
      return Calc.calcMidYearTax({
        type: val("my-type", "leaver"),
        prevGross: num("my-prev-gross") * 10000,
        prevMonths: num("my-prev-months", 6),
        prevPrepaid: parseOptManwon("my-prev-prepaid"),
        currGross: num("my-curr-gross") * 10000,
        currMonths: num("my-curr-months", 6),
        currPrepaid: parseOptManwon("my-curr-prepaid"),
        dependents: num("my-deps", 1),
        children: num("my-children", 0),
        creditCard: num("my-credit") * 10000,
        debitCash: num("my-debit") * 10000,
        pensionIrp: num("my-pension") * 10000,
        monthlyRentAnnual: num("my-rent") * 10000,
        medical: num("my-medical") * 10000,
        education: num("my-education") * 10000
      });
    }

    function update() {
      const t = val("my-type", "leaver");
      const prevBox = $("my-prev-box");
      if (prevBox) prevBox.hidden = t !== "switcher";

      const currGrossLabel = $("my-curr-gross-label");
      const currMonthsLabel = $("my-curr-months-label");
      const currPrepaidLabel = $("my-curr-prepaid-label");
      if (currGrossLabel) {
        currGrossLabel.textContent =
          t === "leaver"
            ? "퇴사 직장 총급여 (비과세 제외)"
            : t === "joiner"
            ? "입사 직장 총급여 (비과세 제외)"
            : "현 직장 총급여 (비과세 제외)";
      }
      if (currMonthsLabel) {
        currMonthsLabel.textContent =
          t === "leaver" ? "퇴사 전 근무 개월" : t === "joiner" ? "입사 후 근무 개월" : "현 직장 근무 개월";
      }
      if (currPrepaidLabel) {
        currPrepaidLabel.textContent =
          t === "leaver"
            ? "퇴사 시 결정세액 (비워두면 퇴사 기본정산 추정)"
            : "현 직장 기납부세액 (비워두면 간이세액표 자동 추정)";
      }

      const res = compute();
      const isRefund = res.refundAmount >= 0;
      const modeLabel =
        t === "leaver"
          ? isRefund
            ? "5월 종합소득세 예상 추가 환급액"
            : "5월 종합소득세 예상 추가 납부액"
          : t === "switcher"
          ? isRefund
            ? "전·현 직장 합산 예상 환급액"
            : "전·현 직장 합산 예상 추가 납부액"
          : isRefund
          ? "중도입사 예상 연말정산 환급액"
          : "중도입사 예상 추가 납부액";

      setText("res-my-label", modeLabel);
      setText("res-my-main", (isRefund ? "+" : "-") + Calc.formatWon(Math.abs(res.refundAmount)));
      setText(
        "res-my-sub",
        "합산 총급여 " + Calc.formatWon(res.totalGross) + " · 최종 결정세액 " + Calc.formatWon(res.determinedTotalTax)
      );
      setText("res-my-gross", Calc.formatWon(res.totalGross));
      setText("res-my-earned", Calc.formatWon(res.earnedIncome));
      setText("res-my-card", negWon(res.cardDeduction));
      setText("res-my-base", Calc.formatWon(res.taxBase) + " (" + Math.round(res.marginalRate * 100) + "% 구간)");
      setText("res-my-credit", negWon(res.totalTaxCredit));
      setText("res-my-det", Calc.formatWon(res.determinedTotalTax));
      setText("res-my-prepaid", Calc.formatWon(res.prepaidTax));

      const extraRow = $("res-my-extra-row");
      const extraKey = $("res-my-extra-key");
      const extraVal = $("res-my-extra-val");
      if (extraRow && extraKey && extraVal) {
        if (t === "leaver") {
          extraRow.hidden = false;
          extraKey.textContent = "매달 원천징수 추정 대비 누적 환급";
          extraVal.textContent =
            (res.fullRefundVsMonthly >= 0 ? "+" : "-") + Calc.formatWon(Math.abs(res.fullRefundVsMonthly));
        } else if (t === "switcher") {
          extraRow.hidden = false;
          extraKey.textContent = "전 직장 합산으로 늘어난 세액";
          extraVal.textContent = Calc.formatWon(res.mergeExtraTax);
        } else {
          extraRow.hidden = true;
        }
      }

      let note = "";
      if (t === "leaver") {
        note =
          "퇴사할 때 회사는 기본공제만 넣고 정산합니다. 근무 기간에 쓴 카드·의료비·월세와 연간 연금저축을 다음 해 5월 종합소득세 신고에 넣으면 위 예상치만큼 더 돌려받을 수 있습니다.";
      } else if (t === "joiner") {
        note =
          "입사 전 무직 기간에 쓴 카드·의료비·교육비·월세는 공제 대상이 아닙니다. 근로 제공 기간에 쓴 금액만 입력하세요(연금저축·기부금은 연간 전액 가능).";
      } else {
        note =
          "전 직장 퇴사 때 기본공제로 미리 돌려받은 세금이 있어, 전·현 직장 급여를 합치면 세율 구간이 올라 추가 납부가 나오는 경우가 흔합니다. 전 직장 원천징수영수증을 현 직장에 꼭 제출하세요.";
      }
      setNote("res-my-note", note);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#my-curr-presets", "my-curr-gross", update);
    const modeBtns = document.querySelectorAll("#my-mode-tabs .chip-btn[data-mode]");
    modeBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        const sel = $("my-type");
        if (!sel) return;
        sel.value = btn.getAttribute("data-mode");
        modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
        update();
      });
    });
    const syncTabs = () => {
      const cur = val("my-type", "leaver");
      modeBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-mode") === cur));
    };
    const typeSel = $("my-type");
    if (typeSel) typeSel.addEventListener("change", syncTabs);
    syncTabs();

    bindShareActions("my", {
      title: "세금계산기 · 중도퇴사·중도입사·이직 연말정산 예상",
      filename: "세금계산기-중도퇴사-연말정산.png",
      fields,
      getSummary: () => {
        const res = compute();
        const tag =
          res.refundAmount >= 0
            ? "환급 +" + Calc.formatWon(res.refundAmount)
            : "추가납부 -" + Calc.formatWon(Math.abs(res.refundAmount));
        return `[세금계산기 중도퇴사·입사] 총급여 ${Calc.formatWon(res.totalGross)} → 예상 ${tag} (결정세액 ${Calc.formatWon(res.determinedTotalTax)})`;
      }
    });
    update();
  }

  // 22. 맞벌이 부부 항목별 몰아주기 비교 계산기
  function initCoupleAllocation() {
    if (!$("ca-husband")) return;
    const fields = [
      { param: "h", id: "ca-husband" },
      { param: "w", id: "ca-wife" },
      { param: "children", id: "ca-children" },
      { param: "otherDeps", id: "ca-other-deps" },
      { param: "med", id: "ca-medical" },
      { param: "edu", id: "ca-education" },
      { param: "credit", id: "ca-credit" },
      { param: "debit", id: "ca-debit" },
      { param: "hOwn", id: "ca-h-own" },
      { param: "wOwn", id: "ca-w-own" }
    ];

    function compute() {
      return Calc.calcCoupleAllocation({
        husbandGross: num("ca-husband") * 10000,
        wifeGross: num("ca-wife") * 10000,
        children: num("ca-children"),
        otherDeps: num("ca-other-deps"),
        sharedMedical: num("ca-medical") * 10000,
        sharedEducation: num("ca-education") * 10000,
        sharedCreditCard: num("ca-credit") * 10000,
        sharedDebitCard: num("ca-debit") * 10000,
        husbandOwnCredit: num("ca-h-own") * 10000,
        wifeOwnCredit: num("ca-w-own") * 10000
      });
    }

    function winnerText(w, hSave, wSave) {
      if (w === "NONE") return "입력 없음";
      if (w === "TIE") return "차이 없음 (동일)";
      const diff = Math.abs(hSave - wSave);
      return (w === "H" ? "남편 유리" : "아내 유리") + (diff > 0 ? " (+" + Calc.formatWon(diff) + ")" : "");
    }

    function update() {
      const res = compute();
      const b = res.best;
      setText("res-ca-main", Calc.formatWon(b.totalTax));
      setText(
        "res-ca-sub",
        res.maxSavings > 0
          ? "최악 조합 대비 연 " + Calc.formatWon(res.maxSavings) + " 절세 (예상치)"
          : "부부 합산 결정세액 예상치 (지방소득세 포함)"
      );
      setText(
        "res-ca-deps",
        "남편 " + (b.hChild + b.hOther) + "명 · 아내 " + (b.wChild + b.wOther) + "명"
      );
      setText("res-ca-card", winnerText(res.items.card.winner, res.items.card.hSave, res.items.card.wSave));
      setText("res-ca-med", winnerText(res.items.medical.winner, res.items.medical.hSave, res.items.medical.wSave));
      setText(
        "res-ca-edu",
        res.items.education.enabled
          ? (b.eduTo === "H" ? "남편 귀속" : "아내 귀속") + (res.items.education.boundToDependent ? " (기본공제자)" : "")
          : "입력 없음"
      );
      setText("res-ca-each", "남편 " + Calc.formatWon(b.husbandTax) + " + 아내 " + Calc.formatWon(b.wifeTax));
      setText("res-ca-all-h", Calc.formatWon(res.allHusband.totalTax));
      setText("res-ca-all-w", Calc.formatWon(res.allWife.totalTax));
      setText("res-ca-savings", Calc.formatWon(res.maxSavings));

      // 항목별 비교표 실시간 갱신
      setText("ca-tbl-card-th-h", Calc.formatWon(res.thresholds.hCardThreshold));
      setText("ca-tbl-card-th-w", Calc.formatWon(res.thresholds.wCardThreshold));
      setText("ca-tbl-card-save-h", Calc.formatWon(res.items.card.hSave));
      setText("ca-tbl-card-save-w", Calc.formatWon(res.items.card.wSave));
      setText("ca-tbl-med-th-h", Calc.formatWon(res.thresholds.hMedThreshold));
      setText("ca-tbl-med-th-w", Calc.formatWon(res.thresholds.wMedThreshold));
      setText("ca-tbl-med-save-h", Calc.formatWon(res.items.medical.hSave));
      setText("ca-tbl-med-save-w", Calc.formatWon(res.items.medical.wSave));
      setText("ca-tbl-edu-save-h", Calc.formatWon(res.items.education.hSave));
      setText("ca-tbl-edu-save-w", Calc.formatWon(res.items.education.wSave));
      setText("ca-tbl-rate-h", Math.round(res.hBaseRate * 100) + "% 구간");
      setText("ca-tbl-rate-w", Math.round(res.wBaseRate * 100) + "% 구간");

      setNote(
        "res-ca-note",
        "신용·체크카드는 이미 결제한 금액을 부부끼리 합산하거나 넘길 수 없습니다. 생활비 카드 결과는 앞으로 결제할 카드 명의자를 고를 때 참고하세요."
      );
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindShareActions("ca", {
      title: "세금계산기 · 맞벌이 항목별 몰아주기 비교",
      filename: "세금계산기-맞벌이-몰아주기.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 맞벌이 몰아주기] 남편 ${val("ca-husband")}만 · 아내 ${val("ca-wife")}만 → 최적 합산세액 ${Calc.formatWon(res.best.totalTax)} (최대 ${Calc.formatWon(res.maxSavings)} 절세)`;
      }
    });
    update();
  }

  // 23. 퇴직소득세 · 세후 퇴직금 계산기
  function initRetirementTax() {
    if (!$("rt-gross")) return;
    const fields = [
      { param: "gross", id: "rt-gross" },
      { param: "years", id: "rt-years" },
      { param: "months", id: "rt-months" },
      { param: "payout", id: "rt-payout" }
    ];

    function compute() {
      return Calc.calcRetirementTax({
        gross: num("rt-gross") * 10000,
        serviceYears: num("rt-years", 5),
        serviceMonths: num("rt-months", 0),
        payoutType: val("rt-payout", "lumpSum")
      });
    }

    function update() {
      const res = compute();
      const labelMap = {
        lumpSum: "예상 세후 퇴직금 (일시금 수령)",
        irp10: "예상 세후 퇴직금 (IRP 연금 10년 이하 · 30% 감면)",
        irp11: "예상 세후 퇴직금 (IRP 연금 11~20년차 · 40% 감면)",
        irp21: "예상 세후 퇴직금 (IRP 연금 21년차+ · 50% 감면)"
      };
      setText("res-rt-label", labelMap[res.payoutType] || labelMap.lumpSum);
      setText("res-rt-main", Calc.formatWon(res.selectedNet));
      setText(
        "res-rt-sub",
        "퇴직소득세 등 " +
          Calc.formatWon(res.selectedTax) +
          " · 실효세율 " +
          Calc.formatPercent(res.gross > 0 ? res.selectedTax / res.gross : 0, 2) +
          (res.selectedSavings > 0 ? " (일시금 대비 " + Calc.formatWon(res.selectedSavings) + " 절세)" : "")
      );
      setText("res-rt-years", res.wholeYears + "년 (1년 미만 올림)");
      setText("res-rt-sded", negWon(res.serviceDeduction));
      setText("res-rt-conv", Calc.formatWon(res.convertedIncome));
      setText("res-rt-cded", negWon(res.convertedDeduction));
      setText("res-rt-base", Calc.formatWon(res.convertedTaxBase) + " (" + Math.round(res.convertedMarginalRate * 100) + "%)");
      setText("res-rt-nat", Calc.formatWon(res.retirementIncomeTax));
      setText("res-rt-loc", Calc.formatWon(res.localIncomeTax));
      setText("res-rt-totaltax", negWon(res.totalTax));
      setText("res-rt-net", Calc.formatWon(res.netLumpSum));
      setText("res-rt-irp10", Calc.formatWon(res.irp10.net) + " (세금 " + Calc.formatWon(res.irp10.totalTax) + ")");
      setText("res-rt-irp21", Calc.formatWon(res.irp21.net) + " (세금 " + Calc.formatWon(res.irp21.totalTax) + ")");

      setNote(
        "res-rt-note",
        res.irpRequired
          ? "퇴직금이 300만 원을 넘고 만 55세 미만이면 세전 금액이 IRP 계좌로 먼저 입금됩니다. 바로 해지해 일시금으로 찾으면 위 일시금 세금이 빠지고, 55세 이후 연금으로 나누어 받으면 세금이 30~50% 줄어듭니다."
          : "퇴직금이 300만 원 이하이면 IRP 의무 이전 예외 대상이라 일반 계좌로 일시금 수령이 가능합니다."
      );
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#rt-presets", "rt-gross", update);
    bindShareActions("rt", {
      title: "세금계산기 · 퇴직소득세 · 세후 퇴직금 계산 결과",
      filename: "세금계산기-세후퇴직금.png",
      fields,
      getSummary: () => {
        const res = compute();
        return `[세금계산기 세후 퇴직금] 세전 ${val("rt-gross")}만 원 (${res.wholeYears}년) → 세금 ${Calc.formatWon(res.selectedTax)} / 세후 ${Calc.formatWon(res.selectedNet)}`;
      }
    });
    update();
  }

  /* 15. 2027 국민연금 보험료 계산기 (/pension/2027-contribution/) */
  function initPension2027() {
    if (!$("p27-income")) return;
    const fields = [
      { param: "type", id: "p27-type" },
      { param: "income", id: "p27-income" }
    ];

    function fmtPlus(n) {
      const v = Math.round(Number(n) || 0);
      return (v >= 0 ? "+" : "-") + Calc.formatWon(Math.abs(v));
    }

    function compute() {
      return Calc.calcPension2027({
        memberType: val("p27-type", "workplace"),
        monthlyIncome: Math.round(num("p27-income") * 10000)
      });
    }

    function update() {
      const res = compute();
      const isWork = res.memberType === "workplace";
      const rate26 = isWork ? "4.75%" : "9.5%";
      const rate27 = isWork ? "5.00%" : "10.0%";

      setText(
        "res-p27-label",
        isWork ? "2027년 월 본인 부담 국민연금 (사업장 5.00%)" : "2027년 월 본인 부담 국민연금 (지역·임의 10.0%)"
      );
      setText("res-p27-main", Calc.formatWon(res.y2027.employee));
      setText(
        "res-p27-sub",
        "2026년 " +
          Calc.formatWon(res.y2026.employee) +
          " 대비 월 " +
          fmtPlus(res.diff.employeeMonthly) +
          " · 12개월 환산 " +
          fmtPlus(res.diff.employeeAnnual12)
      );

      let baseLabel = Calc.formatWon(res.baseIncome);
      if (res.capped === "max") baseLabel += " (상한 659만 원 적용)";
      else if (res.capped === "min") baseLabel += " (하한 41만 원 적용)";
      setText("res-p27-base", baseLabel);

      setText("res-p27-emp26-th", "2026년 본인 월 부담 (" + rate26 + ")");
      setText("res-p27-emp26", Calc.formatWon(res.y2026.employee));
      setText("res-p27-emp27-th", "2027년 본인 월 부담 (" + rate27 + ")");
      setText("res-p27-emp27", Calc.formatWon(res.y2027.employee));
      setText("res-p27-emp-diff", fmtPlus(res.diff.employeeMonthly) + " (+5.26%)");

      const erRow = $("res-p27-er-row");
      if (erRow) erRow.hidden = !isWork;
      setText(
        "res-p27-er",
        Calc.formatWon(res.y2026.employer) +
          " → " +
          Calc.formatWon(res.y2027.employer) +
          " (" +
          fmtPlus(res.diff.employerMonthly) +
          ")"
      );
      setText(
        "res-p27-tot",
        Calc.formatWon(res.y2026.total) +
          " → " +
          Calc.formatWon(res.y2027.total) +
          " (" +
          fmtPlus(res.diff.totalMonthly) +
          ")"
      );
      setText(
        "res-p27-ann",
        Calc.formatWon(res.y2026.employeeAnnual12) +
          " → " +
          Calc.formatWon(res.y2027.employeeAnnual12) +
          " (" +
          fmtPlus(res.diff.employeeAnnual12) +
          ")"
      );

      let noteMsg =
        "2026년 7월~2027년 6월 기준소득월액(하한 41만 원·상한 659만 원) 기준 예상치입니다. 2027년 7월 이후 상·하한은 고시 전이라 미확정이며 현재 값으로 계산했습니다.";
      if (res.capped === "max") {
        noteMsg =
          "입력 월급이 상한액(659만 원)을 넘어 기준소득월액 6,590,000원으로 계산했습니다. 2027년 7월 상한이 새로 고시되면 하반기 보험료가 달라질 수 있습니다.";
      } else if (res.capped === "min") {
        noteMsg =
          "입력 월급이 하한액(41만 원)보다 작아 기준소득월액 410,000원으로 계산했습니다. 2027년 7월 하한이 새로 고시되면 하반기 보험료가 달라질 수 있습니다.";
      }
      setNote("res-p27-note", noteMsg);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#p27-presets", "p27-income", update);
    bindShareActions("p27", {
      title: "세금계산기 · 2027 국민연금 보험료 계산 결과",
      filename: "세금계산기-2027국민연금.png",
      fields,
      getSummary: () => {
        const res = compute();
        const kind = res.memberType === "workplace" ? "사업장 본인" : "지역·임의";
        return `[세금계산기 2027 국민연금] ${kind} 월 ${val("p27-income")}만 원 → 2026 ${Calc.formatWon(res.y2026.employee)} → 2027 ${Calc.formatWon(res.y2027.employee)} (월 ${fmtPlus(res.diff.employeeMonthly)})`;
      }
    });
    update();
  }

  /* 16. 2027 생계·주거급여 모의계산기 (/welfare/2027-livelihood-housing/) */
  function initWelfare2027() {
    if (!$("wf27-income")) return;
    const fields = [
      { param: "size", id: "wf27-size" },
      { param: "income", id: "wf27-income" },
      { param: "grade", id: "wf27-grade" },
      { param: "rent", id: "wf27-rent" }
    ];

    function compute() {
      return Calc.calcWelfare2027({
        householdSize: Math.round(num("wf27-size", 1)),
        recognizedIncome: Math.round(num("wf27-income") * 10000),
        regionGrade: Math.round(num("wf27-grade", 1)),
        actualRent: Math.round(num("wf27-rent") * 10000)
      });
    }

    function update() {
      const res = compute();
      const ratioStr = Calc.formatPercent(res.medianRatio, 1);

      setText("res-wf27-label", "예상 월 급여 합계 (" + res.householdSize + "인 · " + res.regionLabel + ")");
      setText("res-wf27-main", Calc.formatWon(res.totalBenefit));
      setText(
        "res-wf27-sub",
        "생계급여 " +
          Calc.formatWon(res.livelihoodBenefit) +
          " · 임차급여 " +
          Calc.formatWon(res.housingBenefit) +
          " (중위소득의 " +
          ratioStr +
          ")"
      );

      setText("res-wf27-median-th", "2027 기준중위소득 (" + res.householdSize + "인)");
      setText("res-wf27-median", Calc.formatWon(res.medianIncome) + " (소득인정액 " + ratioStr + ")");

      setText(
        "res-wf27-live-line",
        Calc.formatWon(res.livelihoodThreshold) +
          (res.livelihoodEligible ? " · 기준 이하(대상 가능)" : " · 기준 초과")
      );
      setText(
        "res-wf27-house-line",
        Calc.formatWon(res.housingThreshold) +
          (res.housingEligible ? " · 기준 이하(대상 가능)" : " · 기준 초과")
      );
      setText("res-wf27-live", Calc.formatWon(res.livelihoodBenefit));

      const rentCapText =
        res.actualRent > 0
          ? Calc.formatWon(res.rentCap) +
            " (기준임대료 " +
            Calc.formatWon(res.standardRent) +
            " · 월세 " +
            Calc.formatWon(res.actualRent) +
            ")"
          : "0원 (실제 월세 미입력 · 기준임대료 " + Calc.formatWon(res.standardRent) + ")";
      setText("res-wf27-cap", rentCapText);

      let burdenText = "0원";
      if (!res.housingEligible) {
        burdenText = "미대상 (주거급여 선정선 초과)";
      } else if (res.actualRent <= 0) {
        burdenText = "0원 (임차 월세 없음)";
      } else if (res.excessIncome > 0) {
        burdenText =
          "− " +
          Calc.formatWon(res.selfBurden) +
          " ((" +
          res.recognizedIncome.toLocaleString("ko-KR") +
          "−" +
          res.livelihoodThreshold.toLocaleString("ko-KR") +
          ")×30%)";
      } else {
        burdenText = "0원 (생계급여 선정기준 이하)";
      }
      setText("res-wf27-burden", burdenText);

      setText("res-wf27-house", Calc.formatWon(res.housingBenefit));
      setText("res-wf27-total", Calc.formatWon(res.totalBenefit));

      setText("res-wf27-quick-rent-th", "기준임대료 (" + res.regionGrade + "급지)");
      const quickTbody = $("res-wf27-quick-tbody");
      if (quickTbody && Calc.WELFARE_2027_TABLE) {
        quickTbody.querySelectorAll("tr[data-wf-size]").forEach((tr) => {
          const sz = Number(tr.getAttribute("data-wf-size"));
          tr.classList.toggle("is-current", sz === res.householdSize);
          const rentCell = tr.querySelector("td[data-wf-rent]");
          if (rentCell && Calc.WELFARE_2027_TABLE[sz]) {
            rentCell.textContent = Calc.formatWon(Calc.WELFARE_2027_TABLE[sz].standardRent[res.regionGrade]);
          }
        });
      }

      let noteMsg = "";
      if (!res.housingEligible) {
        noteMsg =
          "월 소득인정액이 2027년 주거급여 선정기준(" +
          Calc.formatWon(res.housingThreshold) +
          ")을 넘어 생계·주거급여 모두 기준 초과입니다. 실제 소득인정액은 공제·재산 환산에 따라 달라질 수 있습니다.";
      } else if (res.livelihoodEligible && res.actualRent > 0) {
        noteMsg =
          "생계급여와 주거급여 선정기준을 모두 충족합니다. 소득인정액이 생계급여 기준 이하라 임차급여 자기부담분은 없으며, " +
          (res.housingRuleNote === "over_5x_rent"
            ? "실제 월세가 기준임대료의 5배를 넘어 고시 제7조에 따라 최저지급액 1만 원으로 계산한 예상치입니다."
            : res.housingRuleNote === "min_floor"
              ? "산정액이 1만 원 미만이라 고시 제7조에 따라 최저지급액 1만 원으로 계산한 예상치입니다."
              : "기준임대료와 실제 월세 중 작은 값 전액으로 계산한 예상치입니다.");
      } else if (res.livelihoodEligible && res.actualRent <= 0) {
        noteMsg =
          "생계급여 선정기준 이하입니다. 실제 월세를 0원으로 넣어 임차급여는 0원이며, 자가 가구라면 집 수리비(수선유지급여) 대상 여부를 주민센터에서 확인할 수 있습니다.";
      } else if (res.actualRent <= 0) {
        noteMsg =
          "주거급여 선정기준 이하입니다. 실제 월세를 입력하면 1~4급지 기준임대료와 자기부담분 30% 규칙을 반영한 예상 임차급여가 계산됩니다.";
      } else if (res.housingRuleNote === "over_5x_rent") {
        noteMsg =
          "주거급여 선정기준 이하이지만 실제 월세가 기준임대료의 5배를 넘어, 「주거급여 실시에 관한 고시」 제7조 제1항 제3호에 따라 최저지급액 10,000원으로 계산한 예상치입니다.";
      } else if (res.housingRuleNote === "min_floor") {
        noteMsg =
          "주거급여 선정기준 이하이나 초과 소득 30% 자기부담분을 뺀 금액이 1만 원 미만이라, 「주거급여 실시에 관한 고시」 제7조 제5항에 따라 최저지급액 10,000원으로 계산한 예상치입니다.";
      } else {
        noteMsg =
          "생계급여 기준(" +
          Calc.formatWon(res.livelihoodThreshold) +
          ")은 넘지만 주거급여 기준(" +
          Calc.formatWon(res.housingThreshold) +
          ") 이하입니다. 임차급여 상한(" +
          Calc.formatWon(res.rentCap) +
          ")에서 초과 소득의 30%인 자기부담분을 뺀 예상치입니다.";
      }
      setNote("res-wf27-note", noteMsg);
    }

    restoreParams(fields);
    bindInputs(fields.map((f) => f.id), update);
    bindPresets("#wf27-income-presets", "wf27-income", update);
    bindPresets("#wf27-rent-presets", "wf27-rent", update);
    bindShareActions("wf27", {
      title: "세금계산기 · 2027 생계·주거급여 모의계산 결과",
      filename: "세금계산기-2027생계주거급여.png",
      fields,
      getSummary: () => {
        const res = compute();
        return (
          "[세금계산기 2027 생계·주거급여] " +
          res.householdSize +
          "인 " +
          res.regionLabel +
          " · 소득인정액 " +
          val("wf27-income") +
          "만 · 월세 " +
          val("wf27-rent") +
          "만 → 생계 " +
          Calc.formatWon(res.livelihoodBenefit) +
          " + 임차 " +
          Calc.formatWon(res.housingBenefit) +
          " = 월 " +
          Calc.formatWon(res.totalBenefit)
        );
      }
    });
    update();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initYearEndTax();
    initCoupleTax();
    initBusinessTax();
    initInheritanceTax();
    initTransferTax();
    initVat();
    initFinancialTax();
    initCarTax();
    initOtherIncome();
    initHoldingTax();
    initEitc();
    initMidYearTax();
    initCoupleAllocation();
    initRetirementTax();
    initPension2027();
    initWelfare2027();
  });
})();
