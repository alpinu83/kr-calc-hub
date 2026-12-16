(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    const base = require("./calculators");
    const ext = factory(base);
    Object.assign(base, ext);
    module.exports = ext;
  } else {
    const base = root.SemNoteCalc || {};
    const ext = factory(base);
    Object.assign(base, ext);
    root.SemNoteCalc = base;
  }
})(typeof self !== "undefined" ? self : this, function (Base) {
  "use strict";

  function clampNonNeg(n) {
    const v = Number(n);
    return Number.isFinite(v) && v > 0 ? v : 0;
  }

  function floor10(n) {
    return Math.floor(Math.max(0, n) / 10) * 10;
  }

  function round10(n) {
    return Math.round(Math.max(0, n) / 10) * 10;
  }

  /* 공통: 2026년 종합소득세 8단계 누진세율표 (소득세법 제55조) */
  const INCOME_TAX_BRACKETS = [
    { limit: 14000000, rate: 0.06, quick: 0 },
    { limit: 50000000, rate: 0.15, quick: 1260000 },
    { limit: 88000000, rate: 0.24, quick: 5760000 },
    { limit: 150000000, rate: 0.35, quick: 15440000 },
    { limit: 300000000, rate: 0.38, quick: 19940000 },
    { limit: 500000000, rate: 0.4, quick: 25940000 },
    { limit: 1000000000, rate: 0.42, quick: 35940000 },
    { limit: Infinity, rate: 0.45, quick: 65940000 }
  ];

  function calcProgressiveIncomeTax(taxBase) {
    const base = clampNonNeg(taxBase);
    if (base <= 0) return { tax: 0, rate: 0.06 };
    for (const b of INCOME_TAX_BRACKETS) {
      if (base <= b.limit) {
        return { tax: Math.max(0, Math.floor(base * b.rate - b.quick)), rate: b.rate };
      }
    }
    return { tax: 0, rate: 0.06 };
  }

  /* 근로소득공제 (소득세법 제47조, 한도 2,000만 원) */
  function calcEarnedIncomeDeduction(gross) {
    const g = clampNonNeg(gross);
    let d = 0;
    if (g <= 5000000) d = g * 0.7;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.min(20000000, Math.floor(d));
  }

  /* 근로소득세액공제 (소득세법 제59조) */
  function calcEarnedIncomeTaxCredit(calcTax, gross) {
    const t = clampNonNeg(calcTax);
    const raw = t <= 1300000 ? t * 0.55 : 715000 + (t - 1300000) * 0.3;
    let limit = 740000;
    if (gross <= 33000000) {
      limit = 740000;
    } else if (gross <= 70000000) {
      limit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    } else if (gross <= 120000000) {
      limit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    } else {
      limit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    }
    return Math.floor(Math.min(raw, limit));
  }

  /* 자녀세액공제 (소득세법 제59조의2, 2026년 귀속: 1명 25만, 2명 55만, 3명+ 55만 + 40만/인) */
  function calcChildTaxCredit(childrenCount) {
    const c = Math.max(0, Math.floor(Number(childrenCount) || 0));
    if (c === 0) return 0;
    if (c === 1) return 250000;
    if (c === 2) return 550000;
    return 550000 + (c - 2) * 400000;
  }

  /* 10. 연말정산 환급액 계산기 (소득세법 제47·50·52·59·59의2·59의4조, 조특법 제95의2·126의2조) */
  function calcYearEndTax(params = {}) {
    const gross = clampNonNeg(params.gross);
    const dependents = Math.max(1, Math.floor(Number(params.dependents) || 1));
    const children = Math.max(0, Math.min(dependents - 1, Math.floor(Number(params.children) || 0)));
    const creditCard = clampNonNeg(params.creditCard);
    const debitCash = clampNonNeg(params.debitCash);
    const traditionalMarket = clampNonNeg(params.traditionalMarket);
    const publicTransit = clampNonNeg(params.publicTransit);
    const cultureSports = clampNonNeg(params.cultureSports);
    const pensionIrp = Math.min(9000000, clampNonNeg(params.pensionIrp));
    const monthlyRentAnnualInput = clampNonNeg(params.monthlyRentAnnual);
    const monthlyRentMonthly = clampNonNeg(params.monthlyRentMonthly);
    const hasRentMonths =
      params.monthlyRentMonths !== undefined && params.monthlyRentMonths !== null && params.monthlyRentMonths !== "";
    const monthlyRentMonths = hasRentMonths
      ? Math.min(12, Math.max(0, Math.floor(Number(params.monthlyRentMonths) || 0)))
      : 12;
    const effectiveMonthlyRentAnnual =
      monthlyRentMonthly > 0 ? monthlyRentMonthly * monthlyRentMonths : monthlyRentAnnualInput;
    const medical = clampNonNeg(params.medical); // 일반 기본공제대상자(그 밖의 가족) 의료비 (연 700만 원 한도)
    const medicalUnlimited = clampNonNeg(params.medicalUnlimited); // 본인·65세 이상·장애인·6세 이하 의료비 (한도 없음)
    const medicalInsurance = clampNonNeg(params.medicalInsurance); // 실손의료보험금 수령액 (지출에서 차감)
    const education = clampNonNeg(params.education);
    const donation = clampNonNeg(params.donation);

    // 4대보험(근로자) 연간 추정:
    // 국민연금 = 연금보험료공제(표준세액공제와 중복 가능)
    // 건강·장기요양·고용보험 = 특별소득공제(표준세액공제 13만 원과 중복 불가!)
    let nationalPensionAnnual = 0;
    let specialInsuranceAnnual = 0;
    let prepaidTax =
      params.prepaidTax !== undefined && params.prepaidTax !== null && params.prepaidTax !== ""
        ? clampNonNeg(params.prepaidTax)
        : null;

    if (gross > 0 && !params.customInsurance) {
      const sal = Base.calcSalary(gross, 0, dependents, undefined, { children });
      nationalPensionAnnual = sal.nationalPension * 12;
      specialInsuranceAnnual = (sal.healthInsurance + sal.longTermCare + sal.employmentInsurance) * 12;
      if (prepaidTax === null) {
        prepaidTax = (sal.incomeTax + sal.localIncomeTax) * 12;
      }
    } else if (params.customInsurance) {
      nationalPensionAnnual = clampNonNeg(params.nationalPensionAnnual);
      specialInsuranceAnnual = clampNonNeg(params.specialInsuranceAnnual || params.insuranceAnnual);
    }
    if (prepaidTax === null) prepaidTax = 0;
    const insuranceAnnual = nationalPensionAnnual + specialInsuranceAnnual;

    // 1) 근로소득금액
    const earnedDeduction = calcEarnedIncomeDeduction(gross);
    const earnedIncome = Math.max(0, gross - earnedDeduction);

    // 2) 공통 소득공제: 인적공제 + 국민연금 + 신용/체크카드(2026 자녀 추가한도 + 전통시장·대중교통·문화체육 추가한도 반영)
    const personalDeduction = dependents * 1500000;
    const minCardThreshold = gross * 0.25;
    // 문화체육(도서·공연·박물관·미술관·영화관·수영장·체력단련장) 30% 및 추가한도는 총급여 7,000만 원 이하자만 적용
    const cultureEligibleInput = gross <= 70000000 ? cultureSports : 0;
    let cardBasicDeduction = 0;
    let cardExtraDeduction = 0;
    let cardDeduction = 0;
    const totalCard = creditCard + debitCash + cultureEligibleInput + traditionalMarket + publicTransit;
    if (totalCard > minCardThreshold) {
      let remThreshold = minCardThreshold;
      const takeThreshold = (amt) => {
        const used = Math.min(amt, remThreshold);
        remThreshold = Math.max(0, remThreshold - used);
        return Math.max(0, amt - used);
      };
      const creditEligible = takeThreshold(creditCard);
      const debitEligible = takeThreshold(debitCash);
      const cultureEligible = takeThreshold(cultureEligibleInput);
      const marketEligible = takeThreshold(traditionalMarket);
      const transitEligible = takeThreshold(publicTransit);

      const rawCard =
        creditEligible * 0.15 +
        debitEligible * 0.3 +
        cultureEligible * 0.3 +
        marketEligible * 0.4 +
        transitEligible * 0.4;
      const baseCardLimit = gross <= 70000000 ? 3000000 : 2500000;
      const childBonus =
        gross <= 70000000 ? Math.min(1000000, children * 500000) : Math.min(500000, children * 250000);
      const basicLimit = baseCardLimit + childBonus;
      cardBasicDeduction = Math.floor(Math.min(rawCard, basicLimit));
      const excessOverBasic = Math.max(0, rawCard - basicLimit);
      const extraPool = marketEligible * 0.4 + transitEligible * 0.4 + cultureEligible * 0.3;
      const extraCardLimit = gross <= 70000000 ? 3000000 : 2000000;
      cardExtraDeduction =
        excessOverBasic > 0 ? Math.floor(Math.min(excessOverBasic, extraPool, extraCardLimit)) : 0;
      cardDeduction = cardBasicDeduction + cardExtraDeduction;
    }

    // 공통 세액공제 (표준세액공제와 중복 가능: 근로소득·자녀·연금계좌)
    const childTaxCredit = calcChildTaxCredit(children);
    const pensionRate = gross <= 55000000 ? 0.15 : 0.12;
    const pensionCredit = Math.floor(pensionIrp * pensionRate);

    // 특별세액공제 및 월세 세액공제 (표준세액공제 13만 원과 택일)
    let rentCredit = 0;
    if (gross > 0 && gross <= 80000000 && effectiveMonthlyRentAnnual > 0) {
      const rentBase = Math.min(10000000, effectiveMonthlyRentAnnual);
      rentCredit = Math.floor(rentBase * (gross <= 55000000 ? 0.17 : 0.15));
    }
    // 의료비 세액공제: 실손의료보험금 차감 후 총급여 3% 초과분의 15%
    // 그 밖의 가족(일반 기본공제대상자) 의료비는 연 700만 원 한도, 본인·65세 이상·장애인·6세 이하 의료비는 한도 없음
    const medicalThreshold = gross * 0.03;
    const insOnGeneral = Math.min(medical, medicalInsurance);
    const netGeneralMedical = Math.max(0, medical - insOnGeneral);
    const remMedIns = Math.max(0, medicalInsurance - insOnGeneral);
    const netUnlimitedMedical = Math.max(0, medicalUnlimited - remMedIns);
    const generalMedExcess = Math.max(0, netGeneralMedical - medicalThreshold);
    const remMedThreshold = Math.max(0, medicalThreshold - netGeneralMedical);
    const generalMedEligible = Math.min(generalMedExcess, 7000000);
    const unlimitedMedEligible = Math.max(0, netUnlimitedMedical - remMedThreshold);
    const medicalEligible = generalMedEligible + unlimitedMedEligible;
    const medicalCredit = Math.floor(medicalEligible * 0.15);
    const educationCredit = Math.floor(education * 0.15);
    // 소득세법 제59조의4 제4항: 일반(지정)기부금 공제대상 한도 = 근로소득금액의 30% (1,000만 이하 15%, 초과 30%)
    const donationLimit = Math.floor(earnedIncome * 0.3);
    const eligibleDonation = Math.min(donation, donationLimit);
    const donationCredit =
      eligibleDonation <= 10000000
        ? Math.floor(eligibleDonation * 0.15)
        : Math.floor(1500000 + (eligibleDonation - 10000000) * 0.3);
    const specialTaxCredits = rentCredit + medicalCredit + educationCredit + donationCredit;

    // Track A: 특별소득공제(건강·장기요양·고용보험) + 특별세액공제 + 월세 세액공제
    const totalIncomeDedA = personalDeduction + nationalPensionAnnual + specialInsuranceAnnual + cardDeduction;
    const taxBaseA = Math.max(0, earnedIncome - totalIncomeDedA);
    const calcA = calcProgressiveIncomeTax(taxBaseA);
    const earnedCreditA = calcEarnedIncomeTaxCredit(calcA.tax, gross);
    const totalTaxCreditA = earnedCreditA + childTaxCredit + pensionCredit + specialTaxCredits;
    const detIncomeA = floor10(Math.max(0, calcA.tax - totalTaxCreditA));

    // Track B: 표준세액공제 13만 원 선택 (특별소득공제·특별세액공제·월세 제외, 소득세법 제59조의4 제9항)
    const totalIncomeDedB = personalDeduction + nationalPensionAnnual + cardDeduction;
    const taxBaseB = Math.max(0, earnedIncome - totalIncomeDedB);
    const calcB = calcProgressiveIncomeTax(taxBaseB);
    const earnedCreditB = calcEarnedIncomeTaxCredit(calcB.tax, gross);
    const standardCredit = gross > 0 ? 130000 : 0;
    const totalTaxCreditB = earnedCreditB + childTaxCredit + pensionCredit + standardCredit;
    const detIncomeB = floor10(Math.max(0, calcB.tax - totalTaxCreditB));

    // 납세자에게 유리한(결정세액이 적은) 방식 자동 선택
    const useStandard = detIncomeB < detIncomeA;
    const totalIncomeDeduction = useStandard ? totalIncomeDedB : totalIncomeDedA;
    const taxBase = useStandard ? taxBaseB : taxBaseA;
    const marginalRate = useStandard ? calcB.rate : calcA.rate;
    const calculatedTax = useStandard ? calcB.tax : calcA.tax;
    const earnedTaxCredit = useStandard ? earnedCreditB : earnedCreditA;
    const totalTaxCredit = useStandard ? totalTaxCreditB : totalTaxCreditA;
    const determinedIncomeTax = useStandard ? detIncomeB : detIncomeA;
    const determinedLocalTax = floor10(determinedIncomeTax * 0.1);
    const determinedTotalTax = determinedIncomeTax + determinedLocalTax;
    const refundAmount = Math.round(prepaidTax - determinedTotalTax);

    return {
      gross,
      earnedDeduction,
      earnedIncome,
      personalDeduction,
      nationalPensionAnnual,
      specialInsuranceAnnual,
      insuranceAnnual,
      cardBasicDeduction,
      cardExtraDeduction,
      cardDeduction,
      effectiveMonthlyRentAnnual,
      medicalEligible,
      netMedicalTotal: netGeneralMedical + netUnlimitedMedical,
      totalIncomeDeduction,
      taxBase,
      marginalRate,
      calculatedTax,
      earnedTaxCredit,
      childTaxCredit,
      pensionCredit,
      rentCredit: useStandard ? 0 : rentCredit,
      medicalCredit: useStandard ? 0 : medicalCredit,
      educationCredit: useStandard ? 0 : educationCredit,
      donationCredit: useStandard ? 0 : donationCredit,
      usedStandardCredit: useStandard,
      specialOrStandard: useStandard ? standardCredit : specialTaxCredits,
      totalTaxCredit,
      determinedIncomeTax,
      determinedLocalTax,
      determinedTotalTax,
      prepaidTax,
      refundAmount
    };
  }

  /* 11. 맞벌이 부부 연말정산 절세 계산기 (세법상 부양가족 귀속 원칙 반영) */
  function calcCoupleTax(params = {}) {
    const hGross = clampNonNeg(params.husbandGross);
    const wGross = clampNonNeg(params.wifeGross);
    const otherDeps = Math.max(0, Math.min(6, Math.floor(Number(params.otherDeps) || 0)));
    const children = Math.max(0, Math.min(5, Math.floor(Number(params.children) || 0)));
    const sharedMedical = clampNonNeg(params.sharedMedical); // 부부 본인 의료비 (교차 공제 가능)
    const sharedEducation = clampNonNeg(params.sharedEducation); // 자녀·부양가족 교육비 (기본공제자만 공제)
    const sharedCard = clampNonNeg(params.sharedCard); // 부부 생활비 카드 (결제 명의 선택)

    const hasDependents = otherDeps + children > 0;

    function evalSplit(hOther, hChild, medTo, eduTo, cardTo) {
      const wOther = otherDeps - hOther;
      const wChild = children - hChild;
      const hRes = calcYearEndTax({
        gross: hGross,
        dependents: 1 + hOther + hChild,
        children: hChild,
        medical: medTo === "H" ? sharedMedical : 0,
        education: eduTo === "H" ? sharedEducation : 0,
        debitCash: cardTo === "H" ? sharedCard : 0
      });
      const wRes = calcYearEndTax({
        gross: wGross,
        dependents: 1 + wOther + wChild,
        children: wChild,
        medical: medTo === "W" ? sharedMedical : 0,
        education: eduTo === "W" ? sharedEducation : 0,
        debitCash: cardTo === "W" ? sharedCard : 0
      });
      return {
        hOther,
        wOther,
        hChild,
        wChild,
        medTo,
        eduTo,
        cardTo,
        husbandTax: hRes.determinedTotalTax,
        wifeTax: wRes.determinedTotalTax,
        totalTax: hRes.determinedTotalTax + wRes.determinedTotalTax
      };
    }

    let best = null;
    let worst = null;
    const medChoices = sharedMedical > 0 ? ["H", "W"] : ["H"];
    const cardChoices = sharedCard > 0 ? ["H", "W"] : ["H"];

    for (let ho = 0; ho <= otherDeps; ho++) {
      for (let hc = 0; hc <= children; hc++) {
        const hDeps = ho + hc;
        const wDeps = otherDeps - ho + (children - hc);

        // 세법상 부양가족 교육비는 해당 부양가족 기본공제를 받는 배우자만 공제 가능
        let eduChoices;
        if (sharedEducation <= 0) {
          eduChoices = ["H"];
        } else if (!hasDependents) {
          eduChoices = ["H", "W"];
        } else if (hDeps > 0 && wDeps === 0) {
          eduChoices = ["H"];
        } else if (wDeps > 0 && hDeps === 0) {
          eduChoices = ["W"];
        } else {
          eduChoices = ["H", "W"];
        }

        for (const m of medChoices) {
          for (const e of eduChoices) {
            for (const c of cardChoices) {
              const cur = evalSplit(ho, hc, m, e, c);
              if (!best || cur.totalTax < best.totalTax) best = cur;
              if (!worst || cur.totalTax > worst.totalTax) worst = cur;
            }
          }
        }
      }
    }

    const allHusband = evalSplit(otherDeps, children, "H", "H", "H");
    const allWife = evalSplit(0, 0, "W", "W", "W");

    return {
      husbandGross: hGross,
      wifeGross: wGross,
      totalDependents: otherDeps + children,
      best,
      worst,
      allHusband,
      allWife,
      maxSavings: worst && best ? Math.max(0, worst.totalTax - best.totalTax) : 0,
      savingsVsHusband: best ? Math.max(0, allHusband.totalTax - best.totalTax) : 0,
      savingsVsWife: best ? Math.max(0, allWife.totalTax - best.totalTax) : 0
    };
  }

  /* 12. 사업소득금액 · 종합소득세 계산기 (2026년 기준) */
  function calcBusinessIncomeTax(params = {}) {
    const revenue = clampNonNeg(params.revenue);
    const expenseMode = params.expenseMode || "simple"; // simple | actual
    const expenseRate = Math.min(95, Math.max(0, Number(params.expenseRate) || 0)) / 100;
    const excessExpenseRate =
      params.excessExpenseRate !== undefined && params.excessExpenseRate !== null && params.excessExpenseRate !== ""
        ? Math.min(95, Math.max(0, Number(params.excessExpenseRate))) / 100
        : null;
    const actualExpenses = clampNonNeg(params.actualExpenses);
    const dependents = Math.max(1, Math.floor(Number(params.dependents) || 1));
    const yellowUmbrellaInput = clampNonNeg(params.yellowUmbrella);
    const pensionIrp = Math.min(9000000, clampNonNeg(params.pensionIrp));

    let prepaidTax;
    if (params.autoPrepaid33) {
      const preInc = floor10(revenue * 0.03);
      prepaidTax = preInc + floor10(preInc * 0.1);
    } else {
      prepaidTax = clampNonNeg(params.prepaidTax);
    }

    let recognizedExpenses;
    if (expenseMode === "actual") {
      recognizedExpenses = Math.min(revenue, actualExpenses);
    } else if (excessExpenseRate !== null && revenue > 40000000) {
      // 인적용역 등 4,000만 원 초과율 적용 시
      recognizedExpenses = Math.round(40000000 * expenseRate + (revenue - 40000000) * excessExpenseRate);
    } else {
      recognizedExpenses = Math.round(revenue * expenseRate);
    }
    const businessIncome = Math.max(0, revenue - recognizedExpenses);

    // 2026 노란우산공제 소득공제 한도 (4천 이하 600만 / 6천 이하 500만 / 1억 이하 400만 / 초과 200만)
    let yellowLimit = 6000000;
    if (businessIncome <= 40000000) yellowLimit = 6000000;
    else if (businessIncome <= 60000000) yellowLimit = 5000000;
    else if (businessIncome <= 100000000) yellowLimit = 4000000;
    else yellowLimit = 2000000;
    const yellowDeduction = Math.min(yellowUmbrellaInput, yellowLimit);

    const personalDeduction = dependents * 1500000;
    const totalDeduction = personalDeduction + yellowDeduction;
    const taxBase = Math.max(0, businessIncome - totalDeduction);

    const { tax: calculatedTax, rate: marginalRate } = calcProgressiveIncomeTax(taxBase);
    const pensionRate = businessIncome <= 45000000 ? 0.15 : 0.12;
    const pensionCredit = Math.floor(pensionIrp * pensionRate);
    const standardCredit = businessIncome > 0 ? 70000 : 0; // 일반 사업자 표준세액공제 7만 원
    const totalTaxCredit = pensionCredit + standardCredit;

    const determinedIncomeTax = floor10(Math.max(0, calculatedTax - totalTaxCredit));
    const determinedLocalTax = floor10(determinedIncomeTax * 0.1);
    const totalTax = determinedIncomeTax + determinedLocalTax;
    const balanceDue = Math.round(totalTax - prepaidTax); // 양수면 추가납부, 음수면 환급

    return {
      revenue,
      expenseMode,
      recognizedExpenses,
      businessIncome,
      personalDeduction,
      yellowLimit,
      yellowDeduction,
      taxBase,
      marginalRate,
      calculatedTax,
      pensionCredit,
      standardCredit,
      determinedIncomeTax,
      determinedLocalTax,
      totalTax,
      prepaidTax,
      balanceDue
    };
  }

  /* 13. 상속세 계산기 (상속세 및 증여세법 제18·19·20·21·22·24·26·69조, 2026년 기준) */
  function calcInheritanceTax(params = {}) {
    const grossEstate = clampNonNeg(params.grossEstate);
    const debt = clampNonNeg(params.debt);
    const funeral = Math.min(15000000, Math.max(5000000, clampNonNeg(params.funeral || 5000000)));
    const priorGifts = clampNonNeg(params.priorGifts);
    const hasSpouse = Boolean(params.hasSpouse);
    const children = Math.max(0, Math.floor(Number(params.children) || 0));
    const netFinancial = clampNonNeg(params.netFinancial);
    const voluntary = params.voluntary !== false;

    const taxableValue = Math.max(0, grossEstate - debt - (grossEstate > 0 ? funeral : 0) + priorGifts);
    const isSpouseOnly = hasSpouse && children === 0;

    // 상증세법 제21조 제1항 단서: 배우자 단독상속 시 일괄공제(5억) 불가 → 기초공제 2억만 적용
    const itemDeduction = 200000000 + children * 50000000;
    const lumpSumOrItem = taxableValue > 0 ? (isSpouseOnly ? 200000000 : Math.max(500000000, itemDeduction)) : 0;

    // 배우자 상속공제 (상증세법 제19조): 배우자 생존 시 최소 5억 ~ 법정상속분 한도 내 최대 30억
    let spouseDeduction = 0;
    if (hasSpouse && taxableValue > 0) {
      const spouseActual = clampNonNeg(params.spouseActual);
      const legalShareRatio = children > 0 ? 1.5 / (1.5 + children) : 1;
      const legalCap = Math.min(3000000000, Math.floor(taxableValue * legalShareRatio));
      if (spouseActual > 0) {
        spouseDeduction = Math.max(500000000, Math.min(spouseActual, legalCap, 3000000000));
      } else {
        spouseDeduction = 500000000;
      }
    }

    // 금융재산 상속공제 (상증세법 제22조: 2,000만 이하 전액 / 1억 이하 2,000만 / 1억 초과 20%, 최대 2억)
    let financialDeduction = 0;
    if (netFinancial > 0) {
      if (netFinancial <= 20000000) financialDeduction = netFinancial;
      else if (netFinancial <= 100000000) financialDeduction = 20000000;
      else financialDeduction = Math.min(200000000, Math.floor(netFinancial * 0.2));
    }

    // 상증세법 제24조 (공제 적용의 한도): 과세가액 5억 초과 시 가산된 사전증여재산 과표 상당액은 공제 한도에서 차감
    const deductionCap = taxableValue > 500000000 ? Math.max(0, taxableValue - priorGifts) : taxableValue;
    const totalDeduction = Math.min(deductionCap, lumpSumOrItem + spouseDeduction + financialDeduction);
    const taxBase = Math.max(0, taxableValue - totalDeduction);

    // 5단계 누진세율 (10~50%)
    const brackets = [
      { limit: 100000000, rate: 0.1, quick: 0 },
      { limit: 500000000, rate: 0.2, quick: 10000000 },
      { limit: 1000000000, rate: 0.3, quick: 60000000 },
      { limit: 3000000000, rate: 0.4, quick: 160000000 },
      { limit: Infinity, rate: 0.5, quick: 460000000 }
    ];
    let calculatedTax = 0;
    let marginalRate = 0.1;
    if (taxBase > 0) {
      for (const b of brackets) {
        if (taxBase <= b.limit) {
          calculatedTax = Math.floor(taxBase * b.rate - b.quick);
          marginalRate = b.rate;
          break;
        }
      }
    }

    const voluntaryCredit = voluntary ? Math.floor(calculatedTax * 0.03) : 0;
    const finalTax = floor10(Math.max(0, calculatedTax - voluntaryCredit));

    return {
      grossEstate,
      taxableValue,
      isSpouseOnly,
      lumpSumOrItem,
      spouseDeduction,
      financialDeduction,
      deductionCap,
      totalDeduction,
      taxBase,
      marginalRate,
      calculatedTax,
      voluntaryCredit,
      finalTax,
      effectiveRate: taxableValue > 0 ? finalTax / taxableValue : 0
    };
  }

  /* 14. 부동산 양도소득세 계산기 (소득세법 제89·95·103·104조, 2026년 5월 10일 다주택 중과 복귀 반영) */
  function calcPropertyTransferTax(params = {}) {
    const buyPrice = clampNonNeg(params.buyPrice);
    const sellPrice = clampNonNeg(params.sellPrice);
    const expenses = clampNonNeg(params.expenses);
    const holdYears = Math.max(0, Number(params.holdYears) || 0);
    const resideYears = Math.max(0, Math.min(holdYears, Number(params.resideYears) || 0));
    const needReside2Years = Boolean(params.needReside2Years); // 취득 당시 조정대상지역(2년 거주 요건)

    // heavyMode: "none" | "two"(+20%p) | "three"(+30%p) — 기존 isMultiHeavy 호환
    let heavyMode = params.heavyMode || (params.isMultiHeavy ? "two" : "none");
    if (!["none", "two", "three"].includes(heavyMode)) heavyMode = "none";
    const isMultiHeavy = heavyMode !== "none";
    const isOneHome = !isMultiHeavy && Boolean(params.isOneHome);

    const totalGain = Math.max(0, sellPrice - buyPrice - expenses);
    if (totalGain <= 0) {
      return {
        totalGain: 0,
        taxableGain: 0,
        exemptGain: 0,
        ltDeductionRate: 0,
        ltDeduction: 0,
        basicDeduction: 0,
        taxBase: 0,
        transferTax: 0,
        localTax: 0,
        totalTax: 0,
        effectiveRate: 0,
        note: "양도차익이 없어 납부할 양도소득세가 없습니다."
      };
    }

    // 1세대 1주택 비과세 요건: 2년 이상 보유 (취득 시 조정대상지역이면 2년 이상 거주 포함)
    const oneHomeExemptEligible = isOneHome && holdYears >= 2 && (!needReside2Years || resideYears >= 2);
    let taxableGain = totalGain;
    let exemptGain = 0;
    if (oneHomeExemptEligible) {
      if (sellPrice <= 1200000000) {
        taxableGain = 0;
        exemptGain = totalGain;
      } else {
        taxableGain = Math.floor((totalGain * (sellPrice - 1200000000)) / sellPrice);
        exemptGain = totalGain - taxableGain;
      }
    }

    // 장기보유특별공제 (소득세법 제95조: 3년 이상 보유, 다주택 중과 시 배제)
    let ltDeductionRate = 0;
    if (!isMultiHeavy && holdYears >= 3 && taxableGain > 0) {
      if (isOneHome && resideYears >= 2) {
        // 1세대 1주택 표2: 보유 연 4%(최대 40%) + 거주 연 4%(최대 40%) = 최대 80%
        const holdRate = Math.min(0.4, Math.floor(holdYears) * 0.04);
        const resideRate = Math.min(0.4, Math.floor(resideYears) * 0.04);
        ltDeductionRate = Math.min(0.8, holdRate + resideRate);
      } else {
        // 일반 표1: 연 2%, 15년 이상 최대 30%
        ltDeductionRate = Math.min(0.3, Math.floor(holdYears) * 0.02);
      }
    }

    const ltDeduction = Math.floor(taxableGain * ltDeductionRate);
    const incomeAfterLt = Math.max(0, taxableGain - ltDeduction);
    const basicDeduction = incomeAfterLt > 0 ? Math.min(2500000, incomeAfterLt) : 0;
    const taxBase = Math.max(0, incomeAfterLt - basicDeduction);

    let transferTaxRaw = 0;
    let note = "";
    if (taxBase > 0) {
      const baseCalc = calcProgressiveIncomeTax(taxBase);
      const heavyAdd = heavyMode === "two" ? 0.2 : heavyMode === "three" ? 0.3 : 0;
      const heavyTax = heavyAdd > 0 ? Math.floor(baseCalc.tax + taxBase * heavyAdd) : 0;

      if (holdYears < 1) {
        const shortTax = Math.floor(taxBase * 0.7);
        if (heavyTax > shortTax) {
          transferTaxRaw = heavyTax;
          note = `단기 양도(70%)와 다주택 중과(+${Math.round(heavyAdd * 100)}%p) 중복 적용: 소득세법 제104조 제5항에 따라 더 큰 중과세액 적용`;
        } else {
          transferTaxRaw = shortTax;
          note = "주택 1년 미만 단기 양도(70% 단일세율) 적용";
        }
      } else if (holdYears < 2) {
        const shortTax = Math.floor(taxBase * 0.6);
        if (heavyTax > shortTax) {
          transferTaxRaw = heavyTax;
          note = `단기 양도(60%)와 다주택 중과(+${Math.round(heavyAdd * 100)}%p) 중복 적용: 소득세법 제104조 제5항에 따라 더 큰 중과세액 적용`;
        } else {
          transferTaxRaw = shortTax;
          note = "주택 1년 이상~2년 미만 단기 양도(60% 단일세율) 적용";
        }
      } else {
        if (heavyMode === "two") {
          transferTaxRaw = heavyTax;
          note = "조정대상지역 2주택 중과(기본세율 +20%p, 장기보유특별공제 배제 · 2026.5.10 이후 복귀)";
        } else if (heavyMode === "three") {
          transferTaxRaw = heavyTax;
          note = "조정대상지역 3주택 이상 중과(기본세율 +30%p, 장기보유특별공제 배제 · 2026.5.10 이후 복귀)";
        } else {
          transferTaxRaw = baseCalc.tax;
          if (isOneHome && needReside2Years && resideYears < 2) {
            note = "취득 당시 조정대상지역 2년 실거주 요건 미충족으로 12억 비과세가 배제되었습니다.";
          }
        }
      }
    } else if (exemptGain > 0 && taxableGain === 0) {
      note = "1세대 1주택 비과세 요건(양도가 12억 원 이하) 충족으로 양도소득세 0원";
    }

    const transferTax = floor10(transferTaxRaw);
    const localTax = floor10(transferTax * 0.1);
    const totalTax = transferTax + localTax;

    return {
      totalGain,
      taxableGain,
      exemptGain,
      ltDeductionRate,
      ltDeduction,
      basicDeduction,
      taxBase,
      transferTax,
      localTax,
      totalTax,
      effectiveRate: totalGain > 0 ? totalTax / totalGain : 0,
      note
    };
  }

  /* 15. 부가가치세(VAT) 계산기 (부가가치세법 제46·63·69조) */
  function calcVat(params = {}) {
    const mode = params.mode || "simple"; // simple | general | simplified
    if (mode === "simple") {
      const amount = clampNonNeg(params.amount);
      const isInclusive = Boolean(params.isInclusive);
      const supply = isInclusive ? Math.round(amount / 1.1) : amount;
      const vat = isInclusive ? amount - supply : Math.round(amount * 0.1);
      const total = supply + vat;
      return { mode, supply, vat, total, payableVat: vat, exempt: false, overSimplifiedLimit: false };
    }

    const sales = clampNonNeg(params.sales);
    const purchases = clampNonNeg(params.purchases);
    const cardSales = clampNonNeg(params.cardSales);

    if (mode === "general") {
      const salesVat = Math.floor(sales * 0.1);
      const purchaseVat = Math.floor(purchases * 0.1);
      const netBeforeCard = salesVat - purchaseVat;
      // 부가가치세법 제46조: 신용카드 발행세액공제(1.3%, 연 1,000만 한도)는 납부세액 한도 내 공제(환급 불가)
      const rawCardCredit = Math.min(10000000, Math.floor(cardSales * 0.013));
      const cardCredit = netBeforeCard > 0 ? Math.min(netBeforeCard, rawCardCredit) : 0;
      const payableVat =
        netBeforeCard >= 0 ? floor10(netBeforeCard - cardCredit) : -floor10(Math.abs(netBeforeCard));
      return {
        mode,
        sales,
        purchases,
        salesVat,
        purchaseVat,
        cardCredit,
        payableVat,
        exempt: false,
        overSimplifiedLimit: false
      };
    }

    // 간이과세자 (연 공급대가 1억 400만 원 미만 적용, 4,800만 원 미만 납부의무 면제, 환급 불가)
    const vatValueRate = Math.min(0.4, Math.max(0.15, Number(params.vatValueRate) || 0.3));
    const exempt = sales < 48000000;
    const overSimplifiedLimit = sales >= 104000000;
    const salesVat = Math.floor(sales * vatValueRate * 0.1);
    const purchaseCredit = Math.floor(purchases * 0.005); // 적격증빙 매입액(공급대가) × 0.5%
    const afterPurchase = Math.max(0, salesVat - purchaseCredit);
    const rawCardCredit = Math.min(10000000, Math.floor(cardSales * 0.013));
    const cardCredit = Math.min(afterPurchase, rawCardCredit);
    const rawPayable = Math.max(0, afterPurchase - cardCredit);
    const payableVat = exempt ? 0 : floor10(rawPayable);

    return {
      mode,
      sales,
      purchases,
      vatValueRate,
      salesVat,
      purchaseVat: purchaseCredit,
      cardCredit,
      payableVat,
      exempt,
      overSimplifiedLimit
    };
  }

  /* 16. 금융소득종합과세 계산기 (소득세법 제17조③·제56조·제62조 — 10% 배당 그로스업·배당세액공제·비교과세) */
  function calcFinancialTax(params = {}) {
    const interest = clampNonNeg(params.interest);
    const dividend = clampNonNeg(params.dividend);
    const otherIncome = clampNonNeg(params.otherIncome);
    const domesticDividend = params.domesticDividend !== false; // 국내 법인 배당 10% 그로스업 적용 기본값 true
    const totalFinancial = interest + dividend;

    // 원천징수 15.4% (국세 14% + 지방세 1.4%)
    const withheldNational = Math.floor(totalFinancial * 0.14);
    const withheldLocal = Math.floor(withheldNational * 0.1);
    const withheldTotal = withheldNational + withheldLocal;

    const isComprehensive = totalFinancial > 20000000;
    const excessFinancial = Math.max(0, totalFinancial - 20000000);
    const personalBasic = 1500000;

    // 타 종합소득 단독 산출세액
    const otherBase = Math.max(0, otherIncome - personalBasic);
    const otherOnlyTax = calcProgressiveIncomeTax(otherBase).tax;

    // 배당가산액(Gross-up 10%): 2,000만 원 기준은 이자소득 먼저 채우고 초과분 중 국내 배당소득에 10% 가산
    const grossUpDividend = isComprehensive && domesticDividend ? Math.min(dividend, excessFinancial) : 0;
    const grossUpAmount = Math.floor(grossUpDividend * 0.1);

    let combinedCalcTax = withheldNational + otherOnlyTax;
    let dividendTaxCredit = 0;

    if (isComprehensive) {
      // 소득세법 제62조 비교과세:
      // Option A = 2,000만 × 14% + (타소득과표 + 초과금융소득 + 배당가산액) 누진세액
      // Option B = 금융소득전액 × 14% + 타소득 단독 누진세액
      const optionA = 20000000 * 0.14 + calcProgressiveIncomeTax(otherBase + excessFinancial + grossUpAmount).tax;
      const optionB = totalFinancial * 0.14 + otherOnlyTax;
      combinedCalcTax = Math.max(optionA, optionB);

      // 소득세법 제56조 배당세액공제 한도 = min(배당가산액, 종합과세 산출세액 - 분리과세 비교세액)
      dividendTaxCredit = Math.min(grossUpAmount, Math.max(0, combinedCalcTax - optionB));
    }

    const combinedAfterCredit = Math.max(0, combinedCalcTax - dividendTaxCredit);
    const financialPartNational = Math.max(withheldNational, combinedAfterCredit - otherOnlyTax);
    const additionalNational = floor10(Math.max(0, financialPartNational - withheldNational));
    const additionalLocal = floor10(additionalNational * 0.1);
    const additionalTotal = additionalNational + additionalLocal;
    const totalFinancialTax = withheldTotal + additionalTotal;

    return {
      interest,
      dividend,
      domesticDividend,
      totalFinancial,
      excessFinancial,
      grossUpAmount,
      dividendTaxCredit,
      isComprehensive,
      withheldTotal,
      additionalNational,
      additionalLocal,
      additionalTotal,
      totalFinancialTax,
      afterTaxFinancial: Math.max(0, totalFinancial - totalFinancialTax),
      healthInsuranceWarning: totalFinancial > 20000000
    };
  }

  /* 17. 자동차세 & 자동차 취득세 계산기 (지방세법 제12·127·150·151조, 지특법 제66·67조, 2026년 기준) */
  function calcCarTax(params = {}) {
    const rawType = params.carType || "passenger"; // passenger | compact | ev | van11 (legacy alias: van7)
    const carType = rawType === "van7" ? "van11" : rawType;
    const cc = clampNonNeg(params.cc);
    const carAge = Math.max(1, Math.min(20, Math.floor(Number(params.carAge) || 1)));
    const prepayMonth = Number(params.prepayMonth) || 0; // 0(미적용), 1, 3, 6, 9
    const carPrice = clampNonNeg(params.carPrice);
    const isUsedCar = Boolean(params.isUsedCar); // 신차는 부가세 제외 공급가액 과세, 중고차는 매매가 그대로

    // 1) 연간 자동차세 (비영업용 승용차만 지방교육세 30% 부과; 11인승 이상 승합차는 65,000원 정액·교육세 비과세)
    let baseTax = 0;
    let ageDiscountRate = 0;
    let hasLocalEdu = true;

    if (carType === "ev") {
      baseTax = 100000; // 전기차 정액 10만 원 (+ 교육세 3만 = 13만 원, 차령 경감 없음)
    } else if (carType === "van11") {
      baseTax = 65000; // 11인승 이상 비영업용 승합차(소형일반버스) 정액 65,000원
      hasLocalEdu = false; // 지방세법 제150조: 승합차는 지방교육세 부과 대상 아님
    } else {
      const effCc = carType === "compact" ? Math.min(1000, cc || 998) : cc;
      if (effCc <= 1000) baseTax = effCc * 80;
      else if (effCc <= 1600) baseTax = effCc * 140;
      else baseTax = effCc * 200;

      // 3년 차부터 연 5% 경감, 12년 이상 최대 50%
      if (carAge >= 3) {
        ageDiscountRate = Math.min(0.5, (carAge - 2) * 0.05);
      }
    }

    const discountedBase = floor10(baseTax * (1 - ageDiscountRate));
    const localEduTax = hasLocalEdu ? floor10(discountedBase * 0.3) : 0;
    const annualCarTax = discountedBase + localEduTax;

    // 연납 공제 (지방세법 시행령 제125조 이자율 5%, 평년 기준): 1월 연세액×334/365×5%(약 4.58%), 3월 ×275/365×5%(약 3.77%), 6월 제2기분×5%(2.5%), 9월 제2기분×92/184×5%(1.25%)
    // 지방세법 제128조①·③: 연세액 10만 원 이하 차량은 6월에 연세액 전액 일시부과되므로 6월·9월 연납 불가(1월·3월만 가능)
    const prepayUnavailable = annualCarTax > 0 && annualCarTax <= 100000 && (prepayMonth === 6 || prepayMonth === 9);
    const prepayRates = { 0: 0, 1: (334 / 365) * 0.05, 3: (275 / 365) * 0.05, 6: (6 / 12) * 0.05, 9: (3 / 12) * 0.05 };
    const prepayRate = prepayUnavailable ? 0 : prepayRates[prepayMonth] || 0;
    const prepayDiscount = floor10(annualCarTax * prepayRate);
    const finalCarTax = annualCarTax - prepayDiscount;

    // 2) 자동차 취득세 (신차: 부가세 제외 공급가액 = 차량가 ÷ 1.1 / 중고차: 매매가)
    // 승용 7%, 경차 4%(최대 75만 감면), 전기차 7%(최대 140만 감면), 11인승 이상 승합 5%
    let acqRate = 0.07;
    let acqReliefCap = 0;
    if (carType === "compact") {
      acqRate = 0.04;
      acqReliefCap = 750000;
    } else if (carType === "ev") {
      acqRate = 0.07;
      acqReliefCap = 1400000;
    } else if (carType === "van11") {
      acqRate = 0.05;
    }
    const acqTaxBase = isUsedCar ? carPrice : Math.round(carPrice / 1.1);
    const rawAcqTax = floor10(acqTaxBase * acqRate);
    const acqRelief = Math.min(rawAcqTax, acqReliefCap);
    const finalAcqTax = Math.max(0, rawAcqTax - acqRelief);

    return {
      carType,
      cc,
      carAge,
      isUsedCar,
      ageDiscountRate,
      discountedBase,
      localEduTax,
      annualCarTax,
      prepayMonth,
      prepayRate,
      prepayUnavailable,
      prepayDiscount,
      finalCarTax,
      carPrice,
      acqTaxBase,
      acqRate,
      rawAcqTax,
      acqRelief,
      finalAcqTax
    };
  }

  /* 18. 기타소득세(8.8%) 계산기 (소득세법 제21·84·129조) */
  function calcOtherIncomeTax(params = {}) {
    const gross = clampNonNeg(params.gross);
    const expenseRatePct = Number(params.expenseRatePct !== undefined ? params.expenseRatePct : 60);
    const expenseRate = Math.min(80, Math.max(0, expenseRatePct)) / 100;

    const expenseAmount = Math.round(gross * expenseRate);
    const otherIncome = Math.max(0, gross - expenseAmount);

    // 과세최저한: 건별 기타소득금액 5만 원 이하 비과세 (소득세법 제84조)
    const taxFreeMin = otherIncome <= 50000;
    const incomeTax = taxFreeMin ? 0 : floor10(otherIncome * 0.2);
    const localTax = taxFreeMin ? 0 : floor10(incomeTax * 0.1);
    const totalTax = incomeTax + localTax;
    const net = Math.max(0, gross - totalTax);

    return {
      gross,
      expenseRate,
      expenseAmount,
      otherIncome,
      taxFreeMin,
      incomeTax,
      localTax,
      totalTax,
      net,
      effectiveRate: gross > 0 ? totalTax / gross : 0,
      separateTaxEligible: otherIncome <= 3000000
    };
  }

  /* 19. 보유세(재산세 · 종합부동산세) 계산기 (지방세법 제111·111의2조, 종부세법 제8·9조, 시행령 제4조의3) */
  function calcHoldingTax(params = {}) {
    const officialPrice = clampNonNeg(params.officialPrice);
    const isOneHome = Boolean(params.isOneHome);
    const isThreePlus = !isOneHome && Boolean(params.isThreePlus);
    const ownerAge = Math.max(0, Math.floor(Number(params.ownerAge) || 40));
    const holdYears = Math.max(0, Math.floor(Number(params.holdYears) || 3));

    // 1) 재산세 공정시장가액비율 (2026: 1주택 3억이하 43%, 3~6억 44%, 6억초과 45% / 일반 60%)
    let propRatio = 0.6;
    if (isOneHome) {
      if (officialPrice <= 300000000) propRatio = 0.43;
      else if (officialPrice <= 600000000) propRatio = 0.44;
      else propRatio = 0.45;
    }
    const propBase = Math.floor(officialPrice * propRatio);

    // 재산세율 (1주택 공시가격 9억 이하 특례세율 0.05~0.35% / 일반 0.1~0.4%)
    const useSpecialRate = isOneHome && officialPrice <= 900000000;
    function calcPropBracket(base, special) {
      const b = clampNonNeg(base);
      if (special) {
        if (b <= 60000000) return b * 0.0005;
        if (b <= 150000000) return 30000 + (b - 60000000) * 0.001;
        if (b <= 300000000) return 120000 + (b - 150000000) * 0.002;
        return 420000 + (b - 300000000) * 0.0035;
      }
      if (b <= 60000000) return b * 0.001;
      if (b <= 150000000) return 60000 + (b - 60000000) * 0.0015;
      if (b <= 300000000) return 195000 + (b - 150000000) * 0.0025;
      return 570000 + (b - 300000000) * 0.004;
    }

    const propertyTax = floor10(calcPropBracket(propBase, useSpecialRate));
    const urbanTax = floor10(propBase * 0.0014); // 도시지역분 0.14%
    const propEduTax = floor10(propertyTax * 0.2); // 지방교육세 20%
    const totalPropertyTax = propertyTax + urbanTax + propEduTax;

    // 2) 종합부동산세 (2026: 1주택 12억 / 일반 9억, 공정시장가액비율 60%)
    const jongbuDeduction = isOneHome ? 1200000000 : 900000000;
    const jongbuRatio = 0.6;
    const jongbuExcess = Math.max(0, officialPrice - jongbuDeduction);
    const jongbuBase = Math.floor(jongbuExcess * jongbuRatio);

    let jongbuRaw = 0;
    if (jongbuBase > 0) {
      const brackets = isThreePlus
        ? [
            { limit: 300000000, rate: 0.005, quick: 0 },
            { limit: 600000000, rate: 0.007, quick: 600000 },
            { limit: 1200000000, rate: 0.01, quick: 2400000 },
            { limit: 2500000000, rate: 0.02, quick: 14400000 },
            { limit: 5000000000, rate: 0.03, quick: 39400000 },
            { limit: 9400000000, rate: 0.04, quick: 89400000 },
            { limit: Infinity, rate: 0.05, quick: 183400000 }
          ]
        : [
            { limit: 300000000, rate: 0.005, quick: 0 },
            { limit: 600000000, rate: 0.007, quick: 600000 },
            { limit: 1200000000, rate: 0.01, quick: 2400000 },
            { limit: 2500000000, rate: 0.013, quick: 6000000 },
            { limit: 5000000000, rate: 0.015, quick: 11000000 },
            { limit: 9400000000, rate: 0.02, quick: 36000000 },
            { limit: Infinity, rate: 0.027, quick: 101800000 }
          ];
      for (const b of brackets) {
        if (jongbuBase <= b.limit) {
          jongbuRaw = Math.max(0, Math.floor(jongbuBase * b.rate - b.quick));
          break;
        }
      }
    }

    // 종부세법 시행령 제4조의3 & 시행규칙 제5조:
    // 공제할 재산세액 = 주택분 재산세 본세 × (종부세 과세표준 × 재산세 공정시장가액비율 × 0.4%) ÷ 총표준세율 재산세액
    const stdPropTaxTotal = calcPropBracket(propBase, false);
    const overlapPropDed =
      jongbuBase > 0 && stdPropTaxTotal > 0
        ? Math.floor(propertyTax * ((jongbuBase * propRatio * 0.004) / stdPropTaxTotal))
        : 0;
    const jongbuAfterOverlap = Math.max(0, jongbuRaw - overlapPropDed);

    // 1세대 1주택 고령자·장기보유 세액공제 (합산 최대 80%)
    let creditRate = 0;
    if (isOneHome && jongbuAfterOverlap > 0) {
      let ageRate = 0;
      if (ownerAge >= 70) ageRate = 0.4;
      else if (ownerAge >= 65) ageRate = 0.3;
      else if (ownerAge >= 60) ageRate = 0.2;

      let holdRate = 0;
      if (holdYears >= 15) holdRate = 0.5;
      else if (holdYears >= 10) holdRate = 0.4;
      else if (holdYears >= 5) holdRate = 0.2;

      creditRate = Math.min(0.8, ageRate + holdRate);
    }

    const jongbuTax = floor10(jongbuAfterOverlap * (1 - creditRate));
    const jongbuRuralTax = floor10(jongbuTax * 0.2); // 농어촌특별세 20%
    const totalJongbuTax = jongbuTax + jongbuRuralTax;
    const totalHoldingTax = totalPropertyTax + totalJongbuTax;

    return {
      officialPrice,
      propRatio,
      propBase,
      propertyTax,
      urbanTax,
      propEduTax,
      totalPropertyTax,
      jongbuDeduction,
      jongbuBase,
      overlapPropDed,
      creditRate,
      jongbuTax,
      jongbuRuralTax,
      totalJongbuTax,
      totalHoldingTax
    };
  }

  /* 20. 근로장려금(EITC) · 자녀장려금 계산기 (조세특례제한법 제100조의3·5·29·30, 2026년 기준) */
  function calcEitc(params = {}) {
    const requestedHousehold = params.household || "single"; // single | singleEarner | dualEarner
    const income = clampNonNeg(params.income);
    const children = Math.max(0, Math.floor(Number(params.children) || 0));
    const assets = clampNonNeg(params.assets);

    const assetEligible = assets < 240000000;
    const assetHalfPenalty = assets >= 170000000 && assets < 240000000;

    // 조특법 제100조의3: 맞벌이 가구는 신청자·배우자 각각 300만 원 이상(합산 최소 600만 원 이상)이어야 인정, 미만 시 홑벌이 분류
    const reclassifiedToSingleEarner = requestedHousehold === "dualEarner" && income > 0 && income < 6000000;
    const household = reclassifiedToSingleEarner ? "singleEarner" : requestedHousehold;

    // 2026년 근로장려금 구간 (단독 2,200 / 홑벌이 3,200 / 맞벌이 4,400만 원 미만)
    const config =
      {
        single: { up: 4000000, flat: 9000000, maxInc: 22000000, maxPay: 1650000 },
        singleEarner: { up: 7000000, flat: 14000000, maxInc: 32000000, maxPay: 2850000 },
        dualEarner: { up: 8000000, flat: 17000000, maxInc: 44000000, maxPay: 3300000 }
      }[household] || { up: 4000000, flat: 9000000, maxInc: 22000000, maxPay: 1650000 };

    let eitcRaw = 0;
    let belowMinThreshold = false;
    if (assetEligible && income > 0 && income < config.maxInc) {
      if (income < config.up) {
        eitcRaw = (income / config.up) * config.maxPay;
      } else if (income < config.flat) {
        eitcRaw = config.maxPay;
      } else {
        eitcRaw = config.maxPay * ((config.maxInc - income) / (config.maxInc - config.flat));
      }
      eitcRaw = Math.max(0, round10(eitcRaw));
      // 조특법 제100조의5 제1항 단서: 산정된 근로장려금이 1만 5천 원 미만이면 없는 것으로 봄(부지급)
      if (eitcRaw > 0 && eitcRaw < 15000) {
        eitcRaw = 0;
        belowMinThreshold = true;
      }
    }

    // 자녀장려금 (조특법 제100조의29: 18세 미만 자녀, 홑벌이/맞벌이 7,000만 원 미만, 1인당 50~100만 원)
    let ctcRaw = 0;
    if (assetEligible && household !== "single" && children > 0 && income > 0 && income < 70000000) {
      const flatEnd = household === "dualEarner" ? 25000000 : 21000000;
      let perChild = 1000000;
      if (income >= flatEnd) {
        perChild = 1000000 - ((income - flatEnd) / (70000000 - flatEnd)) * 500000;
      }
      perChild = Math.max(500000, Math.min(1000000, round10(perChild)));
      ctcRaw = perChild * children;
    }

    const factor = assetHalfPenalty ? 0.5 : 1;
    let eitc = round10(eitcRaw * factor);
    if (eitc > 0 && eitc < 15000) {
      eitc = 0;
      belowMinThreshold = true;
    }
    const ctc = round10(ctcRaw * factor);
    const totalBenefit = eitc + ctc;

    const notes = [];
    if (!assetEligible) {
      notes.push("가구 재산 합계 2억 4,000만 원 이상으로 지급 대상에서 제외됩니다.");
    } else {
      if (reclassifiedToSingleEarner) {
        notes.push("부부 합산 소득이 600만 원 미만(각 300만 원 요건 미달)이라 법령상 홑벌이가구 기준으로 산정되었습니다.");
      }
      if (belowMinThreshold) {
        notes.push("산정된 근로장려금이 1만 5,000원 미만이어서 조세특례제한법 제100조의5에 따라 지급되지 않습니다.");
      }
      if (assetHalfPenalty && totalBenefit > 0) {
        notes.push("가구 재산 1억 7,000만~2억 4,000만 원 미만 구간으로 산정액의 50%가 감액되었습니다.");
      }
      if (ctc > 0) {
        notes.push("연말정산·종소세에서 자녀세액공제를 받은 경우 해당 금액만큼 자녀장려금에서 차감됩니다(중복 불가).");
      }
      if (totalBenefit === 0 && !belowMinThreshold) {
        notes.push("입력하신 소득 또는 가구 유형이 2026년 장려금 지급 기준에 해당하지 않습니다.");
      }
    }

    return {
      household,
      reclassifiedToSingleEarner,
      income,
      children,
      assets,
      assetEligible,
      assetHalfPenalty,
      maxIncomeLimit: config.maxInc,
      eitc,
      ctc,
      totalBenefit,
      statusNote: notes.join(" ")
    };
  }

  /* 21. 중도퇴사자 · 중도입사자 · 이직 연말정산 계산기 (2026년 귀속, 소득세법 제73·137·137조의2) */
  function calcMidYearTax(params = {}) {
    const rawType = params.type || "leaver"; // leaver | joiner | switcher
    const type = ["leaver", "joiner", "switcher"].includes(rawType) ? rawType : "leaver";
    const dependents = Math.max(1, Math.floor(Number(params.dependents) || 1));
    const children = Math.max(0, Math.min(dependents - 1, Math.floor(Number(params.children) || 0)));

    const prevGross = type === "switcher" ? clampNonNeg(params.prevGross) : 0;
    const prevMonths = type === "switcher" ? Math.max(1, Math.min(11, Math.round(Number(params.prevMonths) || 6))) : 0;
    const currGross = clampNonNeg(params.currGross !== undefined ? params.currGross : params.gross);
    const currMonthsRaw = params.currMonths !== undefined ? params.currMonths : params.workMonths;
    const currMonths = Math.max(1, Math.min(12, Math.round(Number(currMonthsRaw) || 6)));

    const totalGross = type === "switcher" ? prevGross + currGross : currGross;
    const totalMonths = type === "switcher" ? Math.min(12, prevMonths + currMonths) : currMonths;

    const creditCard = clampNonNeg(params.creditCard);
    const debitCash = clampNonNeg(params.debitCash);
    const pensionIrp = Math.min(9000000, clampNonNeg(params.pensionIrp));
    const monthlyRentAnnual = clampNonNeg(params.monthlyRentAnnual);
    const medical = clampNonNeg(params.medical);
    const education = clampNonNeg(params.education);
    const donation = clampNonNeg(params.donation);

    function estimateJobPayroll(jobGross, months) {
      if (jobGross <= 0 || months <= 0) {
        return { np: 0, specialIns: 0, monthlyWithheld: 0, basicExitTax: 0, exitRefund: 0 };
      }
      const monthly = jobGross / months;
      const sal = Base.calcSalary(monthly * 12, 0, dependents, undefined, { children });
      const np = sal.nationalPension * months;
      const specialIns = (sal.healthInsurance + sal.longTermCare + sal.employmentInsurance) * months;
      const monthlyWithheld = (sal.incomeTax + sal.localIncomeTax) * months;
      // 퇴사 시 회사가 기본공제·4대보험·표준세액공제만 반영해 정산하는 결정세액
      const exitBasic = calcYearEndTax({
        gross: jobGross,
        dependents,
        children,
        customInsurance: true,
        nationalPensionAnnual: np,
        specialInsuranceAnnual: specialIns,
        prepaidTax: monthlyWithheld
      });
      return {
        np,
        specialIns,
        monthlyWithheld,
        basicExitTax: exitBasic.determinedTotalTax,
        exitRefund: exitBasic.refundAmount
      };
    }

    const prevPayroll = type === "switcher" ? estimateJobPayroll(prevGross, prevMonths) : null;
    const currPayroll = estimateJobPayroll(currGross, currMonths);

    let nationalPensionAnnual = 0;
    let specialInsuranceAnnual = 0;
    if (params.customInsurance) {
      nationalPensionAnnual = clampNonNeg(params.nationalPensionAnnual);
      specialInsuranceAnnual = clampNonNeg(params.specialInsuranceAnnual);
    } else {
      nationalPensionAnnual = (prevPayroll ? prevPayroll.np : 0) + currPayroll.np;
      specialInsuranceAnnual = (prevPayroll ? prevPayroll.specialIns : 0) + currPayroll.specialIns;
    }

    const parseOptTax = (v) => (v !== undefined && v !== null && v !== "" ? clampNonNeg(v) : null);
    const prevPrepaidInput = parseOptTax(params.prevPrepaid);
    const currPrepaidInput = parseOptTax(params.currPrepaid !== undefined ? params.currPrepaid : params.prepaidTax);

    let prevPrepaidUsed = 0;
    let currPrepaidUsed = 0;
    let monthlyWithheldEstimate = currPayroll.monthlyWithheld;
    let exitSettledTax = currPayroll.basicExitTax;

    if (type === "leaver") {
      currPrepaidUsed = currPrepaidInput !== null ? currPrepaidInput : exitSettledTax;
    } else if (type === "joiner") {
      currPrepaidUsed = currPrepaidInput !== null ? currPrepaidInput : monthlyWithheldEstimate;
    } else {
      prevPrepaidUsed = prevPrepaidInput !== null ? prevPrepaidInput : prevPayroll.basicExitTax;
      currPrepaidUsed = currPrepaidInput !== null ? currPrepaidInput : currPayroll.monthlyWithheld;
      monthlyWithheldEstimate = prevPayroll.monthlyWithheld + currPayroll.monthlyWithheld;
    }

    const prepaidTax = prevPrepaidUsed + currPrepaidUsed;

    const finalRes = calcYearEndTax({
      gross: totalGross,
      dependents,
      children,
      creditCard,
      debitCash,
      pensionIrp,
      monthlyRentAnnual,
      medical,
      education,
      donation,
      customInsurance: true,
      nationalPensionAnnual,
      specialInsuranceAnnual,
      prepaidTax
    });

    // 중도퇴사자: 퇴사 전 매달 원천징수된 총액 기준 누적 환급 추정 (1차 퇴사정산 + 5월 추가환급)
    const fullRefundVsMonthly = Math.round(monthlyWithheldEstimate - finalRes.determinedTotalTax);

    // 이직자: 전 직장을 합산하지 않고 현 직장만 단독 정산했을 때와 합산 시 세액 차이
    let mergeExtraTax = 0;
    if (type === "switcher" && prevGross > 0 && currGross > 0) {
      const currOnly = calcYearEndTax({
        gross: currGross,
        dependents,
        children,
        creditCard,
        debitCash,
        pensionIrp,
        monthlyRentAnnual,
        medical,
        education,
        donation,
        customInsurance: true,
        nationalPensionAnnual: params.customInsurance ? Math.round(nationalPensionAnnual * (currGross / totalGross)) : currPayroll.np,
        specialInsuranceAnnual: params.customInsurance ? Math.round(specialInsuranceAnnual * (currGross / totalGross)) : currPayroll.specialIns,
        prepaidTax: currPrepaidUsed
      });
      mergeExtraTax = Math.max(0, finalRes.determinedTotalTax - (prevPrepaidUsed + currOnly.determinedTotalTax));
    }

    return Object.assign({}, finalRes, {
      type,
      totalGross,
      prevGross,
      currGross,
      prevMonths,
      currMonths,
      totalMonths,
      prevPrepaidUsed,
      currPrepaidUsed,
      monthlyWithheldEstimate,
      exitSettledTax,
      fullRefundVsMonthly,
      mergeExtraTax
    });
  }

  /* 22. 맞벌이 부부 항목별 몰아주기 비교 계산기 (카드 명의자·의료비 3% 문턱·교육비 기본공제자 귀속) */
  function calcCoupleAllocation(params = {}) {
    const hGross = clampNonNeg(params.husbandGross);
    const wGross = clampNonNeg(params.wifeGross);
    const children = Math.max(0, Math.min(5, Math.floor(Number(params.children) || 0)));
    const otherDeps = Math.max(0, Math.min(6, Math.floor(Number(params.otherDeps) || 0)));
    const sharedMedical = clampNonNeg(params.sharedMedical);
    const sharedEducation = clampNonNeg(params.sharedEducation);
    const sharedCreditCard = clampNonNeg(params.sharedCreditCard);
    const sharedDebitCard = clampNonNeg(params.sharedDebitCard);
    const husbandOwnCredit = clampNonNeg(params.husbandOwnCredit);
    const wifeOwnCredit = clampNonNeg(params.wifeOwnCredit);
    const sharedDonation = clampNonNeg(params.sharedDonation);

    const hasDependents = children + otherDeps > 0;
    const hasCard = sharedCreditCard + sharedDebitCard > 0;

    function evalOne(gross, deps, kids, opts) {
      return calcYearEndTax({
        gross,
        dependents: deps,
        children: kids,
        creditCard: opts.creditCard || 0,
        debitCash: opts.debitCash || 0,
        medical: opts.medical || 0,
        education: opts.education || 0,
        donation: opts.donation || 0
      });
    }

    // 각자 기본 상태(공유 항목 0, 기존 본인 카드만 반영)
    const hBase = evalOne(hGross, 1, 0, { creditCard: husbandOwnCredit });
    const wBase = evalOne(wGross, 1, 0, { creditCard: wifeOwnCredit });

    // 항목별 단독 비교 (남편에게 몰아줄 때 vs 아내에게 몰아줄 때 세금 절감액)
    const hWithCard = evalOne(hGross, 1, 0, { creditCard: husbandOwnCredit + sharedCreditCard, debitCash: sharedDebitCard });
    const wWithCard = evalOne(wGross, 1, 0, { creditCard: wifeOwnCredit + sharedCreditCard, debitCash: sharedDebitCard });
    const cardSaveH = Math.max(0, hBase.determinedTotalTax - hWithCard.determinedTotalTax);
    const cardSaveW = Math.max(0, wBase.determinedTotalTax - wWithCard.determinedTotalTax);
    const cardDedGainH = Math.max(0, hWithCard.cardDeduction - hBase.cardDeduction);
    const cardDedGainW = Math.max(0, wWithCard.cardDeduction - wBase.cardDeduction);

    const hWithMed = evalOne(hGross, 1, 0, { creditCard: husbandOwnCredit, medical: sharedMedical });
    const wWithMed = evalOne(wGross, 1, 0, { creditCard: wifeOwnCredit, medical: sharedMedical });
    const medSaveH = Math.max(0, hBase.determinedTotalTax - hWithMed.determinedTotalTax);
    const medSaveW = Math.max(0, wBase.determinedTotalTax - wWithMed.determinedTotalTax);

    const hWithDep = evalOne(hGross, 1 + otherDeps + children, children, { creditCard: husbandOwnCredit });
    const wWithDep = evalOne(wGross, 1 + otherDeps + children, children, { creditCard: wifeOwnCredit });
    const hWithDepEdu = evalOne(hGross, 1 + otherDeps + children, children, { creditCard: husbandOwnCredit, education: sharedEducation });
    const wWithDepEdu = evalOne(wGross, 1 + otherDeps + children, children, { creditCard: wifeOwnCredit, education: sharedEducation });
    const eduSaveH = Math.max(0, hWithDep.determinedTotalTax - hWithDepEdu.determinedTotalTax);
    const eduSaveW = Math.max(0, wWithDep.determinedTotalTax - wWithDepEdu.determinedTotalTax);

    function evalSplit(hOther, hChild, medTo, eduTo, cardTo, donTo) {
      const wOther = otherDeps - hOther;
      const wChild = children - hChild;
      const hRes = evalOne(hGross, 1 + hOther + hChild, hChild, {
        creditCard: husbandOwnCredit + (cardTo === "H" ? sharedCreditCard : 0),
        debitCash: cardTo === "H" ? sharedDebitCard : 0,
        medical: medTo === "H" ? sharedMedical : 0,
        education: eduTo === "H" ? sharedEducation : 0,
        donation: donTo === "H" ? sharedDonation : 0
      });
      const wRes = evalOne(wGross, 1 + wOther + wChild, wChild, {
        creditCard: wifeOwnCredit + (cardTo === "W" ? sharedCreditCard : 0),
        debitCash: cardTo === "W" ? sharedDebitCard : 0,
        medical: medTo === "W" ? sharedMedical : 0,
        education: eduTo === "W" ? sharedEducation : 0,
        donation: donTo === "W" ? sharedDonation : 0
      });
      return {
        hOther,
        wOther,
        hChild,
        wChild,
        medTo,
        eduTo,
        cardTo,
        donTo,
        husbandTax: hRes.determinedTotalTax,
        wifeTax: wRes.determinedTotalTax,
        totalTax: hRes.determinedTotalTax + wRes.determinedTotalTax,
        hCardDeduction: hRes.cardDeduction,
        wCardDeduction: wRes.cardDeduction
      };
    }

    let best = null;
    let worst = null;
    const medChoices = sharedMedical > 0 ? ["H", "W"] : ["H"];
    const cardChoices = hasCard ? ["H", "W"] : ["H"];
    const donChoices = sharedDonation > 0 ? ["H", "W"] : ["H"];

    for (let ho = 0; ho <= otherDeps; ho++) {
      for (let hc = 0; hc <= children; hc++) {
        const hDeps = ho + hc;
        const wDeps = otherDeps - ho + (children - hc);
        let eduChoices;
        if (sharedEducation <= 0) {
          eduChoices = ["H"];
        } else if (!hasDependents) {
          eduChoices = ["H", "W"];
        } else if (hDeps > 0 && wDeps === 0) {
          eduChoices = ["H"];
        } else if (wDeps > 0 && hDeps === 0) {
          eduChoices = ["W"];
        } else {
          eduChoices = ["H", "W"];
        }

        for (const m of medChoices) {
          for (const e of eduChoices) {
            for (const c of cardChoices) {
              for (const d of donChoices) {
                const cur = evalSplit(ho, hc, m, e, c, d);
                if (!best || cur.totalTax < best.totalTax) best = cur;
                if (!worst || cur.totalTax > worst.totalTax) worst = cur;
              }
            }
          }
        }
      }
    }

    const allHusband = evalSplit(otherDeps, children, "H", "H", "H", "H");
    const allWife = evalSplit(0, 0, "W", "W", "W", "W");

    const pickWinner = (hVal, wVal) => (hVal > wVal ? "H" : wVal > hVal ? "W" : "TIE");

    return {
      husbandGross: hGross,
      wifeGross: wGross,
      hBaseRate: hBase.marginalRate,
      wBaseRate: wBase.marginalRate,
      thresholds: {
        hCardThreshold: Math.floor(hGross * 0.25),
        wCardThreshold: Math.floor(wGross * 0.25),
        hMedThreshold: Math.floor(hGross * 0.03),
        wMedThreshold: Math.floor(wGross * 0.03)
      },
      items: {
        card: {
          enabled: hasCard,
          hDedGain: cardDedGainH,
          wDedGain: cardDedGainW,
          hSave: cardSaveH,
          wSave: cardSaveW,
          winner: hasCard ? pickWinner(cardSaveH, cardSaveW) : "NONE"
        },
        medical: {
          enabled: sharedMedical > 0,
          hEligible: Math.max(0, sharedMedical - Math.floor(hGross * 0.03)),
          wEligible: Math.max(0, sharedMedical - Math.floor(wGross * 0.03)),
          hSave: medSaveH,
          wSave: medSaveW,
          winner: sharedMedical > 0 ? pickWinner(medSaveH, medSaveW) : "NONE"
        },
        education: {
          enabled: sharedEducation > 0,
          hSave: eduSaveH,
          wSave: eduSaveW,
          winner: sharedEducation > 0 ? pickWinner(eduSaveH, eduSaveW) : "NONE",
          boundToDependent: hasDependents
        }
      },
      best,
      worst,
      allHusband,
      allWife,
      maxSavings: worst && best ? Math.max(0, worst.totalTax - best.totalTax) : 0,
      savingsVsHusband: best ? Math.max(0, allHusband.totalTax - best.totalTax) : 0,
      savingsVsWife: best ? Math.max(0, allWife.totalTax - best.totalTax) : 0
    };
  }

  /* 23. 퇴직소득세 · 세후 퇴직금 계산기 (소득세법 제48·55·129조, 2026년 IRP 21년차 50% 감면 포함) */
  function calcRetirementTax(params = {}) {
    const gross = clampNonNeg(params.gross);
    const yearsInput = clampNonNeg(params.serviceYears);
    const monthsInput = Math.max(0, Math.min(11, Math.floor(Number(params.serviceMonths) || 0)));
    const rawPayout = params.payoutType || "lumpSum"; // lumpSum | irp10 | irp11 | irp21
    const payoutType = ["lumpSum", "irp10", "irp11", "irp21"].includes(rawPayout) ? rawPayout : "lumpSum";

    // 소득세법 제48조 제2항: 근속연수 1년 미만 기간은 1년으로 올림
    let wholeYears = 0;
    if (gross > 0) {
      if (monthsInput > 0) {
        wholeYears = Math.max(1, Math.ceil((Math.floor(yearsInput) * 12 + monthsInput) / 12));
      } else {
        wholeYears = Math.max(1, Math.ceil(yearsInput));
      }
    }

    if (gross <= 0 || wholeYears <= 0) {
      return {
        gross: 0,
        wholeYears: 0,
        serviceDeduction: 0,
        afterService: 0,
        convertedIncome: 0,
        convertedDeduction: 0,
        convertedTaxBase: 0,
        convertedMarginalRate: 0.06,
        convertedTax: 0,
        retirementIncomeTax: 0,
        localIncomeTax: 0,
        totalTax: 0,
        netLumpSum: 0,
        effectiveRate: 0,
        irpRequired: false,
        irp10: { totalTax: 0, net: 0, savings: 0 },
        irp11: { totalTax: 0, net: 0, savings: 0 },
        irp21: { totalTax: 0, net: 0, savings: 0 },
        payoutType,
        selectedTax: 0,
        selectedNet: 0,
        selectedSavings: 0
      };
    }

    // 1) 근속연수공제 (소득세법 제48조①1호)
    let rawServiceDed = 0;
    if (wholeYears <= 5) rawServiceDed = 1000000 * wholeYears;
    else if (wholeYears <= 10) rawServiceDed = 5000000 + 2000000 * (wholeYears - 5);
    else if (wholeYears <= 20) rawServiceDed = 15000000 + 2500000 * (wholeYears - 10);
    else rawServiceDed = 40000000 + 3000000 * (wholeYears - 20);

    const serviceDeduction = Math.min(gross, rawServiceDed);
    const afterService = Math.max(0, gross - rawServiceDed);

    // 2) 환산급여 = (퇴직급여 - 근속연수공제) × 12 ÷ 근속연수
    const convertedIncome = Math.floor((afterService * 12) / wholeYears);

    // 3) 환산급여공제 (소득세법 제48조①2호)
    let convertedDeduction = 0;
    if (convertedIncome <= 8000000) {
      convertedDeduction = convertedIncome;
    } else if (convertedIncome <= 70000000) {
      convertedDeduction = Math.floor(8000000 + (convertedIncome - 8000000) * 0.6);
    } else if (convertedIncome <= 100000000) {
      convertedDeduction = Math.floor(45200000 + (convertedIncome - 70000000) * 0.55);
    } else if (convertedIncome <= 300000000) {
      convertedDeduction = Math.floor(61700000 + (convertedIncome - 100000000) * 0.45);
    } else {
      convertedDeduction = Math.floor(151700000 + (convertedIncome - 300000000) * 0.35);
    }

    // 4) 퇴직소득 과세표준 및 환산산출세액 (기본세율 6~45%)
    const convertedTaxBase = Math.max(0, convertedIncome - convertedDeduction);
    const { tax: convertedTax, rate: convertedMarginalRate } = calcProgressiveIncomeTax(convertedTaxBase);

    // 5) 퇴직소득 산출세액(국세) 및 지방소득세(10%)
    const retirementIncomeTax = floor10((convertedTax * wholeYears) / 12);
    const localIncomeTax = floor10(retirementIncomeTax * 0.1);
    const totalTax = retirementIncomeTax + localIncomeTax;
    const netLumpSum = Math.max(0, gross - totalTax);
    const effectiveRate = gross > 0 ? totalTax / gross : 0;

    // 6) IRP 연금 수령 시 감면 비교 (10년 이하 30% / 11~20년차 40% / 21년차+ 50% — 2026 세법)
    function calcIrp(payRatio) {
      const nat = floor10(retirementIncomeTax * payRatio);
      const loc = floor10(nat * 0.1);
      const tax = nat + loc;
      return {
        totalTax: tax,
        net: Math.max(0, gross - tax),
        savings: Math.max(0, totalTax - tax)
      };
    }

    const irp10 = calcIrp(0.7);
    const irp11 = calcIrp(0.6);
    const irp21 = calcIrp(0.5);

    const selectedMap = {
      lumpSum: { totalTax, net: netLumpSum, savings: 0 },
      irp10,
      irp11,
      irp21
    };
    const sel = selectedMap[payoutType];

    return {
      gross,
      wholeYears,
      serviceDeduction,
      afterService,
      convertedIncome,
      convertedDeduction,
      convertedTaxBase,
      convertedMarginalRate,
      convertedTax,
      retirementIncomeTax,
      localIncomeTax,
      totalTax,
      netLumpSum,
      effectiveRate,
      irpRequired: gross > 3000000,
      irp10,
      irp11,
      irp21,
      payoutType,
      selectedTax: sel.totalTax,
      selectedNet: sel.net,
      selectedSavings: sel.savings
    };
  }

  /* 24. 2027 국민연금 보험료 계산기 (2026 9.5% vs 2027 10.0%, 국민연금법 부칙 제4조, 기준소득월액 41만~659만 원) */
  function calcPension2027(params = {}) {
    const memberType = params.memberType === "local" ? "local" : "workplace";
    const monthlyIncome = clampNonNeg(params.monthlyIncome);
    const minBase = 410000;
    const maxBase = 6590000;

    if (monthlyIncome <= 0) {
      const zeroYear = {
        employeeRate: memberType === "workplace" ? 0.0475 : 0.095,
        employerRate: memberType === "workplace" ? 0.0475 : 0,
        totalRate: 0.095,
        employee: 0,
        employer: 0,
        total: 0,
        employeeAnnual12: 0,
        employerAnnual12: 0,
        totalAnnual12: 0
      };
      const zeroYear27 = Object.assign({}, zeroYear, {
        employeeRate: memberType === "workplace" ? 0.05 : 0.1,
        employerRate: memberType === "workplace" ? 0.05 : 0,
        totalRate: 0.1
      });
      return {
        memberType,
        monthlyIncome: 0,
        roundedIncome: 0,
        baseIncome: 0,
        minBase,
        maxBase,
        capped: "none",
        y2026: zeroYear,
        y2027: zeroYear27,
        diff: {
          employeeMonthly: 0,
          employerMonthly: 0,
          totalMonthly: 0,
          employeeAnnual12: 0,
          employerAnnual12: 0,
          totalAnnual12: 0,
          rateIncreasePct: (10 - 9.5) / 9.5
        }
      };
    }

    // 국민연금법 시행령 제5조: 기준소득월액 천 원 미만 절사 후 하한(410,000)~상한(6,590,000) 적용
    const roundedIncome = Math.floor(monthlyIncome / 1000) * 1000;
    const baseIncome = Math.max(minBase, Math.min(maxBase, roundedIncome));
    const capped = roundedIncome < minBase ? "min" : roundedIncome > maxBase ? "max" : "none";

    // 정수 bp(1/10000) 연산으로 부동소수점 오차 방지, 10원 미만 절사
    const calcByBps = (base, bps) => Math.floor(Math.floor((base * bps) / 10000) / 10) * 10;

    let y2026;
    let y2027;
    if (memberType === "workplace") {
      const emp26 = calcByBps(baseIncome, 475);
      const er26 = calcByBps(baseIncome, 475);
      const tot26 = emp26 + er26;
      y2026 = {
        employeeRate: 0.0475,
        employerRate: 0.0475,
        totalRate: 0.095,
        employee: emp26,
        employer: er26,
        total: tot26,
        employeeAnnual12: emp26 * 12,
        employerAnnual12: er26 * 12,
        totalAnnual12: tot26 * 12
      };

      const emp27 = calcByBps(baseIncome, 500);
      const er27 = calcByBps(baseIncome, 500);
      const tot27 = emp27 + er27;
      y2027 = {
        employeeRate: 0.05,
        employerRate: 0.05,
        totalRate: 0.1,
        employee: emp27,
        employer: er27,
        total: tot27,
        employeeAnnual12: emp27 * 12,
        employerAnnual12: er27 * 12,
        totalAnnual12: tot27 * 12
      };
    } else {
      const emp26 = calcByBps(baseIncome, 950);
      y2026 = {
        employeeRate: 0.095,
        employerRate: 0,
        totalRate: 0.095,
        employee: emp26,
        employer: 0,
        total: emp26,
        employeeAnnual12: emp26 * 12,
        employerAnnual12: 0,
        totalAnnual12: emp26 * 12
      };

      const emp27 = calcByBps(baseIncome, 1000);
      y2027 = {
        employeeRate: 0.1,
        employerRate: 0,
        totalRate: 0.1,
        employee: emp27,
        employer: 0,
        total: emp27,
        employeeAnnual12: emp27 * 12,
        employerAnnual12: 0,
        totalAnnual12: emp27 * 12
      };
    }

    return {
      memberType,
      monthlyIncome,
      roundedIncome,
      baseIncome,
      minBase,
      maxBase,
      capped,
      y2026,
      y2027,
      diff: {
        employeeMonthly: y2027.employee - y2026.employee,
        employerMonthly: y2027.employer - y2026.employer,
        totalMonthly: y2027.total - y2026.total,
        employeeAnnual12: y2027.employeeAnnual12 - y2026.employeeAnnual12,
        employerAnnual12: y2027.employerAnnual12 - y2026.employerAnnual12,
        totalAnnual12: y2027.totalAnnual12 - y2026.totalAnnual12,
        rateIncreasePct: (10 - 9.5) / 9.5
      }
    };
  }

  /* 25. 2027 생계·주거급여 모의계산 (보건복지부고시 제2026-157호, 국토교통부고시 제2026-455호, 주거급여 실시에 관한 고시 제7조) */
  const WELFARE_2027_TABLE = {
    1: { median: 2736042, livelihood: 875533, housing: 1313300, standardRent: { 1: 381000, 2: 313000, 3: 259000, 4: 234000 } },
    2: { median: 4480645, livelihood: 1433806, housing: 2150710, standardRent: { 1: 431000, 2: 352000, 3: 291000, 4: 265000 } },
    3: { median: 5718091, livelihood: 1829789, housing: 2744684, standardRent: { 1: 514000, 2: 422000, 3: 347000, 4: 318000 } },
    4: { median: 6929885, livelihood: 2217563, housing: 3326345, standardRent: { 1: 596000, 2: 488000, 3: 403000, 4: 369000 } },
    5: { median: 8063019, livelihood: 2580166, housing: 3870249, standardRent: { 1: 618000, 2: 505000, 3: 418000, 4: 382000 } },
    6: { median: 9129201, livelihood: 2921344, housing: 4382016, standardRent: { 1: 731000, 2: 599000, 3: 492000, 4: 452000 } },
    7: { median: 10152665, livelihood: 3248853, housing: 4873279, standardRent: { 1: 731000, 2: 599000, 3: 492000, 4: 452000 } }
  };

  const WELFARE_2027_GRADE_LABELS = {
    1: "1급지 (서울)",
    2: "2급지 (경기·인천)",
    3: "3급지 (광역시·세종·수도권 외 특례시)",
    4: "4급지 (그 외 지역)"
  };

  function calcWelfare2027(params = {}) {
    const householdSize = Math.max(1, Math.min(7, Math.round(Number(params.householdSize) || 1)));
    const parsedGrade = Math.round(Number(params.regionGrade) || 1);
    const regionGrade = parsedGrade >= 1 && parsedGrade <= 4 ? parsedGrade : 1;
    const recognizedIncome = Math.round(clampNonNeg(params.recognizedIncome));
    const actualRent = Math.round(clampNonNeg(params.actualRent));

    const row = WELFARE_2027_TABLE[householdSize];
    const medianIncome = row.median;
    const livelihoodThreshold = row.livelihood;
    const housingThreshold = row.housing;
    const standardRent = row.standardRent[regionGrade];
    const medianRatio = medianIncome > 0 ? recognizedIncome / medianIncome : 0;

    // 1) 선정기준 비교 (생계: 중위 32%, 주거: 중위 48%)
    const livelihoodEligible = recognizedIncome <= livelihoodThreshold;
    const housingEligible = recognizedIncome <= housingThreshold;

    // 2) 예상 생계급여 = 생계급여 선정기준액 - 소득인정액 (0 미만이면 0)
    const livelihoodBenefit = livelihoodEligible ? Math.max(0, livelihoodThreshold - recognizedIncome) : 0;

    // 3) 예상 임차급여 (국토교통부 「주거급여 실시에 관한 고시」 제7조)
    //    - 기준임대료와 실제 월세 중 작은 값이 상한
    //    - 소득인정액이 생계급여 선정기준을 넘으면 초과 금액의 30%를 자기부담분으로 차감 (제7조 제1항 제2호)
    //    - 1원 단위로 산정하되 1원 단위에서 올림하여 10원 단위로 지급 (제7조 제4항)
    //    - 수급 대상이나 산정액이 1만 원 미만이면 1만 원 지급 (제7조 제5항), 실제임차료가 기준임대료 5배 초과 시 1만 원 (제7조 제1항 제3호)
    const rentCap = Math.min(standardRent, actualRent);
    const excessIncome = Math.max(0, recognizedIncome - livelihoodThreshold);
    const selfBurden10x = housingEligible && actualRent > 0 && excessIncome > 0 ? excessIncome * 3 : 0;
    const selfBurden = Math.floor(selfBurden10x / 10);

    let housingBenefit = 0;
    let rawHousingBeforeFloor = 0;
    let housingRuleNote = "ineligible";

    if (!housingEligible) {
      housingBenefit = 0;
      housingRuleNote = "ineligible";
    } else if (actualRent <= 0) {
      housingBenefit = 0;
      housingRuleNote = "no_rent";
    } else if (actualRent > standardRent * 5) {
      rawHousingBeforeFloor = 10000;
      housingBenefit = 10000;
      housingRuleNote = "over_5x_rent";
    } else {
      const raw10x = rentCap * 10 - selfBurden10x;
      const raw1Won = Math.floor(raw10x / 10);
      rawHousingBeforeFloor = Math.max(0, raw1Won);
      if (raw1Won < 10000) {
        housingBenefit = 10000;
        housingRuleNote = "min_floor";
      } else {
        housingBenefit = Math.ceil(raw1Won / 10) * 10;
        housingRuleNote = excessIncome > 0 ? "deducted" : "full";
      }
    }

    const totalBenefit = livelihoodBenefit + housingBenefit;

    return {
      householdSize,
      regionGrade,
      regionLabel: WELFARE_2027_GRADE_LABELS[regionGrade],
      recognizedIncome,
      actualRent,
      medianIncome,
      medianRatio,
      livelihoodThreshold,
      housingThreshold,
      standardRent,
      livelihoodEligible,
      housingEligible,
      livelihoodBenefit,
      rentCap,
      excessIncome,
      selfBurden,
      rawHousingBeforeFloor,
      housingBenefit,
      housingRuleNote,
      totalBenefit
    };
  }

  return {
    calcProgressiveIncomeTax,
    calcYearEndTax,
    calcCoupleTax,
    calcBusinessIncomeTax,
    calcInheritanceTax,
    calcPropertyTransferTax,
    calcVat,
    calcFinancialTax,
    calcCarTax,
    calcOtherIncomeTax,
    calcHoldingTax,
    calcEitc,
    calcMidYearTax,
    calcCoupleAllocation,
    calcRetirementTax,
    calcPension2027,
    calcWelfare2027,
    WELFARE_2027_TABLE
  };
});
