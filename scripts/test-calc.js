#!/usr/bin/env node
"use strict";

/*
 * 9종 계산기 단위 테스트 — 기대값은 법령 원문·공식 고시 기준으로 검산한 값
 * (2026-11-23 대조: 소득세법 시행령 별표2, 지방세법 제11조·제13조의2, 지방세특례제한법 제36조의3·5,
 *  상속세 및 증여세법 제53조·제53조의2·제55조·제57조, 조세특례제한법 제91조의26, 고용보험법 시행령 제68조)
 */
const assert = require("assert");
const Calc = require("../src/calculators");

function eq(actual, expected, label) {
  assert.strictEqual(actual, expected, `${label}: expected ${expected}, got ${actual}`);
}

function runTests() {
  // 1. 연봉 — 간이세액표 원표 값과 일치해야 함 (비과세 0원)
  const table = {
    2000000: [19520, 14750, 6600, 3220],
    3000000: [74350, 56850, 31940, 26690],
    4000000: [195960, 167950, 109590, 91670],
    5000000: [335470, 306710, 237850, 219100],
    8000000: [959500, 909890, 768550, 738550]
  };
  for (const [monthly, values] of Object.entries(table)) {
    values.forEach((v, i) => eq(Calc.calcSalary(Number(monthly) * 12, 0, i + 1).incomeTax, v, `간이세액표 ${monthly}/${i + 1}명`));
  }
  eq(Calc.lookupWageTax(10000000, 1), 1507400, "간이세액표 1,000만 원");
  eq(Calc.lookupWageTax(4000000, 11), 23070, "간이세액표 400만 원 11명");
  // 자녀 공제(2026.3~): 400만 원·4명·자녀 2명 = 91,670 - 45,830
  eq(Calc.calcSalary(48000000, 0, 4, null, { children: 2 }).incomeTax, 45840, "자녀 2명 공제");
  eq(Calc.calcSalary(48000000, 0, 1, null, { withholdingRatio: 0.8 }).incomeTax, 156760, "원천징수 80%");
  // 연봉 5,000만 원·식대 20만 원: 소득세+지방세 209,680원
  const s5000 = Calc.calcSalary(50000000, 200000, 1);
  eq(s5000.incomeTax + s5000.localIncomeTax, 209680, "연봉 5천 세금");
  eq(s5000.nationalPension, 188380, "연봉 5천 국민연금(기준소득월액 천원 미만 절사)");
  const sHigh = Calc.calcSalary(150000000, 200000, 1);
  eq(sHigh.nationalPension, Math.floor((6590000 * 0.0475) / 10) * 10, "국민연금 상한");
  eq(Calc.calcSalary(0, 200000, 1).monthlyNet, 0, "연봉 0");

  // 2. 프리랜서 3.3%
  const f100 = Calc.calcFreelancer(1000000, "grossToNet");
  eq(f100.incomeTax, 30000, "3% 소득세");
  eq(f100.localTax, 3000, "지방소득세");
  eq(f100.net, 967000, "실수령");
  eq(Calc.calcFreelancer(967000, "netToGross").gross, 1000000, "역산");

  // 3. 해외주식
  eq(Calc.calcOverseasStockTax(2500000, 0).totalTax, 0, "250만 이하");
  const st = Calc.calcOverseasStockTax(10000000, 2000000);
  eq(st.taxableBase, 5500000, "과세표준");
  eq(st.totalTax, 1210000, "22%");
  // RIA: 차익 2,000만 원, 6~7월 결제(80%) → (2,000 - 1,600 - 250) × 22% = 33만 원 (금감원 예시)
  eq(Calc.calcOverseasStockTax(20000000, 0, null, { riaGain: 20000000, riaPeriod: "jul" }).totalTax, 330000, "RIA 80%");
  eq(Calc.calcOverseasStockTax(20000000, 0, null, { riaGain: 20000000, riaPeriod: "dec" }).totalTax, 1650000, "RIA 50%");

  // 3-2. 해외주식 연말 손익통산(손실 종목 매도) 절세 계산 (4케이스)
  // (1) 평가손실 부족: 이익 1,000만 · 평가손실 500만 → 필요 손실 750만 중 500만 실현, 최대 절세 110만 원(잔여 세금 55만 원)
  const lhShort = Calc.calcOverseasStockLossHarvesting(10000000, 5000000);
  eq(lhShort.excessProfit, 7500000, "연말 손익통산 1,000만·500만 공제 초과 이익 750만");
  eq(lhShort.neededLoss, 7500000, "연말 손익통산 1,000만·500만 필요 손실 750만");
  eq(lhShort.fullTaxSaving, 1650000, "연말 손익통산 필요 손실 전액 실현 시 절세 165만");
  eq(lhShort.realizableLoss, 5000000, "연말 손익통산 실현 가능 손실 500만");
  eq(lhShort.actualTaxSaving, 1100000, "연말 손익통산 평가손실 부족 시 최대 절세 110만");
  eq(lhShort.taxAfter, 550000, "연말 손익통산 후 잔여 세금 55만");
  eq(lhShort.lossShortfall, 2500000, "연말 손익통산 부족 손실 250만");
  eq(lhShort.isLossShort, true, "연말 손익통산 손실 부족 플래그");

  // (2) 평가손실 충분: 이익 1,000만 · 평가손실 1,000만 → 필요 손실 750만만 실현, 절세 165만 원(세금 0원)
  const lhFull = Calc.calcOverseasStockLossHarvesting(10000000, 10000000);
  eq(lhFull.neededLoss, 7500000, "연말 손익통산 충분 케이스 필요 손실 750만");
  eq(lhFull.realizableLoss, 7500000, "연말 손익통산 충분 케이스 실현 손실은 필요분 750만까지만");
  eq(lhFull.actualTaxSaving, 1650000, "연말 손익통산 충분 케이스 절세 165만 전액");
  eq(lhFull.taxAfter, 0, "연말 손익통산 충분 케이스 잔여 세금 0원");
  eq(lhFull.isLossShort, false, "연말 손익통산 충분 케이스 부족 아님");

  // (3) 기본공제 이하: 이익 200만 · 평가손실 500만 → 공제 초과 0원, 필요 손실 0원, 절세 0원
  const lhExempt = Calc.calcOverseasStockLossHarvesting(2000000, 5000000);
  eq(lhExempt.excessProfit, 0, "기본공제 이하 초과 이익 0원");
  eq(lhExempt.neededLoss, 0, "기본공제 이하 필요 손실 0원");
  eq(lhExempt.fullTaxSaving, 0, "기본공제 이하 전액 절세 0원");
  eq(lhExempt.actualTaxSaving, 0, "기본공제 이하 최대 절세 0원");
  eq(lhExempt.isLossShort, false, "기본공제 이하 부족 아님");

  // (4) 평가손실 0원: 이익 500만 · 평가손실 0원 → 필요 손실 250만, 전액 절세 55만, 가능 절세 0원
  const lhZeroLoss = Calc.calcOverseasStockLossHarvesting(5000000, 0);
  eq(lhZeroLoss.neededLoss, 2500000, "손실 0원 케이스 필요 손실 250만");
  eq(lhZeroLoss.fullTaxSaving, 550000, "손실 0원 케이스 전액 절세 55만");
  eq(lhZeroLoss.actualTaxSaving, 0, "손실 0원 케이스 가능 절세 0원");
  eq(lhZeroLoss.taxAfter, 550000, "손실 0원 케이스 잔여 세금 55만");
  eq(lhZeroLoss.isLossShort, true, "손실 0원 케이스 부족 플래그");

  // 4. 주택 취득세
  eq(Calc.calcAcquisitionTax(500000000, 1, false).totalTax, 5500000, "5억 1주택");
  eq(Calc.calcAcquisitionTax(1000000000, 1, true).totalTax, 35000000, "10억 85㎡ 초과");
  eq(Calc.calcAcquisitionTax(700000000, 1, false).acquisitionRate, 0.0167, "7억 세율 1.67%");
  eq(Calc.calcAcquisitionTax(600000000, 2, false, null, { adjusted: false }).totalTax, 6600000, "비조정 2주택 = 표준세율");
  eq(Calc.calcAcquisitionTax(600000000, 2, false, null, { adjusted: true }).totalTax, 50400000, "조정 2주택 8.4%");
  eq(Calc.calcAcquisitionTax(600000000, 2, false, null, { adjusted: true, temporary2: true }).totalTax, 6600000, "일시적 2주택");
  eq(Calc.calcAcquisitionTax(1000000000, 3, true, null, { adjusted: true }).totalTax, 134000000, "조정 3주택 85㎡ 초과 13.4%");
  eq(Calc.calcAcquisitionTax(1000000000, 3, true, null, { adjusted: false }).totalTax, 90000000, "비조정 3주택 85㎡ 초과 9.0%");
  const first5 = Calc.calcAcquisitionTax(500000000, 1, false, null, { relief: "first" });
  eq(first5.acquisitionTax, 3000000, "생애최초 200만");
  eq(first5.localEducationTax, 300000, "생애최초 지방교육세 비례 감면(30만)");
  const birth5 = Calc.calcAcquisitionTax(500000000, 1, false, null, { relief: "birth" });
  eq(birth5.acquisitionTax, 0, "출산 500만");
  eq(birth5.localEducationTax, 0, "출산 전액 감면 시 지방교육세 0원");
  eq(Calc.calcAcquisitionTax(1300000000, 1, false, null, { relief: "first" }).reliefAmount, 0, "12억 초과 감면 불가");

  // 5. 전월세 — 상한 = 기준금리 3.00% + 2%p
  const jw = Calc.calcJeonseToWolse(300000000, 100000000, 6.0);
  eq(jw.monthlyRent, 1000000, "6% 월세");
  eq(jw.legalCapRate, 5, "법정 상한");
  eq(jw.exceedsCap, true, "상한 초과 표시");
  eq(Calc.calcJeonseToWolse(300000000, 100000000).conversionRate, 5, "기본값 = 상한");

  // 6. 퇴직금 — 1일 평균임금(91일) × 30 × 재직일수/365
  const sev = Calc.calcSeverance(3500000, 3);
  eq(sev.gross, 10384615, "350만·3년 퇴직금");
  eq(sev.irpRequired, true, "IRP 이전 대상");
  const sevBonus = Calc.calcSeverance(3500000, 3, { annualBonus: 4000000, threeMonthDays: 92 });
  assert(sevBonus.gross > sev.gross, "상여금 반영");
  eq(Calc.calcSeverance(4000000, 0.5).eligible, false, "1년 미만");
  eq(Calc.calcSeverance(4000000, 0.5).gross, 0, "1년 미만 0원");
  eq(Calc.calcSeverance(800000, 3, { irpExempt: false }).irpRequired, false, "300만 원 이하 IRP 예외");

  // 7. 실업급여
  const unemp = Calc.calcUnemployment(4000000, false, 4);
  eq(unemp.dailyBenefit, 68100, "상한");
  eq(unemp.benefitDays, 180, "3~5년 180일");
  eq(Calc.calcUnemployment(2200000, false, 1).dailyBenefit, 66048, "8시간 하한");
  eq(Calc.calcUnemployment(1000000, false, 3, null, { dailyHours: 4 }).dailyBenefit, 33024, "4시간 하한");
  eq(Calc.calcUnemployment(3000000, false, 0).eligible, false, "180일 미만");

  // 8. 주휴수당
  const wh40 = Calc.calcWeeklyHoliday(10320, 40);
  eq(wh40.holidayPay, 82560, "주휴수당 40시간");
  eq(wh40.monthlyPaidHours, 209, "월 209시간");
  eq(wh40.estimatedMonthlyPay, 2156880, "최저임금 월 환산 고시액");
  eq(Calc.calcWeeklyHoliday(10320, 10).holidayPay, 0, "15시간 미만");
  eq(Calc.calcWeeklyHoliday(10320, 50).overtimePay, 154800, "연장 10시간 × 1.5");

  // 9. 증여세
  const gift = Calc.calcGiftTax(100000000, "adultChild");
  eq(gift.finalTax, 4850000, "성년 자녀 1억");
  eq(Calc.calcGiftTax(200000000, "adultChild", null, { marriageBirth: 100000000 }).finalTax, 4850000, "혼인공제 1억 추가");
  eq(Calc.calcGiftTax(50400000, "adultChild").finalTax, 0, "과세표준 50만 원 미만");
  eq(Calc.calcGiftTax(100000000, "adultGrandchild").finalTax, 6305000, "세대생략 30% 할증");
  eq(Calc.calcGiftTax(200000000, "adultChild", null, { priorTax: 5000000 }).finalTax, 14550000, "기납부세액공제");

  require("../src/calculators-ext");

  // 10. 연말정산 환급액 (표준세액공제 13만 vs 특별소득·세액공제 중복 금지 검증)
  const ye = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 1,
    children: 0,
    creditCard: 10000000,
    debitCash: 8000000,
    pensionIrp: 6000000,
    monthlyRentAnnual: 6000000
  });
  eq(ye.pensionCredit, 900000, "연금저축 600만 × 15% (총급여 5,500만 이하)");
  eq(ye.rentCredit, 1020000, "월세 600만 × 17% (총급여 5,500만 이하)");
  eq(ye.usedStandardCredit, false, "건강·고용보험 및 월세 공제 시 표준세액공제 13만 중복 불가");
  assert(ye.cardDeduction > 0, "카드 소득공제 발생");
  assert(ye.refundAmount > 0, "공제 반영 시 환급 발생");
  const yePlain = Calc.calcYearEndTax({ gross: 50000000, dependents: 1 });
  eq(yePlain.usedStandardCredit, false, "총급여 5,000만은 건강·고용보험 특별소득공제가 표준 13만보다 유리(중복 없음)");
  eq(Calc.calcYearEndTax({ gross: 60000000, dependents: 3, children: 2 }).childTaxCredit, 550000, "2026 자녀 2명 55만");
  // 2026 확정 세법 검증: 교육비(초1·2 예체능·대학생) 15%, 신용카드 자녀당 +50만 한도, 월세 현행 1,000만 한도 유지(2027 예정 1,400만 미반영)
  eq(Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 1, education: 3000000 }).educationCredit, 450000, "초1·2 예체능 학원비 300만 × 15% = 45만");
  eq(Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 0, education: 9000000 }).educationCredit, 1350000, "대학생 교육비 900만 × 15% = 135만");
  eq(Calc.calcYearEndTax({ gross: 50000000, dependents: 1, monthlyRentAnnual: 14000000 }).rentCredit, 1700000, "2026 월세 공제는 1,000만 한도 유지 (1,400만 상향안 미반영)");
  eq(Calc.calcYearEndTax({ gross: 70000000, dependents: 1, monthlyRentAnnual: 14000000 }).rentCredit, 1500000, "2026 총급여 7,000만 월세 1,000만 한도 × 15% = 150만");
  eq(
    Calc.calcYearEndTax({ gross: 50000000, dependents: 3, children: 2, creditCard: 12500000, debitCash: 15000000 }).cardDeduction,
    4000000,
    "2026 총급여 7,000만 이하 자녀 2명 카드 공제한도 400만(300만 + 50만×2)"
  );

  // 10-2. 연말정산 하위 페이지 전용 칸 검증 (기존 11칸 회귀 + 카드 3케이스 + 의료비 실손 차감 2케이스 + 월세 개월 수 2케이스)
  const yeCompatBase = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 2,
    children: 1,
    creditCard: 12000000,
    debitCash: 6000000,
    pensionIrp: 3000000,
    monthlyRentAnnual: 6000000,
    medical: 3000000,
    education: 2000000,
    donation: 500000
  });
  const yeCompatZeroNew = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 2,
    children: 1,
    creditCard: 12000000,
    debitCash: 6000000,
    traditionalMarket: 0,
    publicTransit: 0,
    cultureSports: 0,
    pensionIrp: 3000000,
    monthlyRentAnnual: 6000000,
    monthlyRentMonthly: 0,
    monthlyRentMonths: 12,
    medical: 3000000,
    medicalUnlimited: 0,
    medicalInsurance: 0,
    education: 2000000,
    donation: 500000
  });
  eq(yeCompatZeroNew.determinedTotalTax, yeCompatBase.determinedTotalTax, "새 전용 칸 비움/0이면 기존 11칸 결정세액과 동일");
  eq(yeCompatZeroNew.refundAmount, yeCompatBase.refundAmount, "새 전용 칸 비움/0이면 기존 11칸 환급액과 동일");

  // 카드 추가한도 케이스 1: 국세청 계산사례1 (총급여 6,800만, 신용 3,000만 + 체크 700만 + 문화체육 100만 + 전통시장 300만 + 대중교통 200만 → 기본 300만 + 추가 230만 = 530만)
  const yeCard1 = Calc.calcYearEndTax({
    gross: 68000000,
    dependents: 1,
    children: 0,
    creditCard: 30000000,
    debitCash: 7000000,
    cultureSports: 1000000,
    traditionalMarket: 3000000,
    publicTransit: 2000000
  });
  eq(yeCard1.cardBasicDeduction, 3000000, "카드1: 총급여 7,000만 이하 기본한도 300만");
  eq(yeCard1.cardExtraDeduction, 2300000, "카드1: 문화체육 30만 + 전통시장 120만 + 대중교통 80만 = 추가공제 230만");
  eq(yeCard1.cardDeduction, 5300000, "카드1: 총 카드 소득공제 530만 (국세청 사례1)");

  // 카드 추가한도 케이스 2: 총급여 7,000만 이하 추가한도 300만 원 상한 캡
  const yeCard2 = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 1,
    children: 0,
    creditCard: 12500000,
    debitCash: 10000000,
    traditionalMarket: 5000000,
    publicTransit: 4000000,
    cultureSports: 2000000
  });
  eq(yeCard2.cardBasicDeduction, 3000000, "카드2: 기본한도 300만");
  eq(yeCard2.cardExtraDeduction, 3000000, "카드2: 추가한도 300만 원 상한 캡");
  eq(yeCard2.cardDeduction, 6000000, "카드2: 기본 300만 + 추가 300만 = 600만");

  // 카드 추가한도 케이스 3: 국세청 계산사례2 (총급여 9,000만 초과 — 문화체육 별도 공제 제외 + 추가한도 200만 원 상한)
  const yeCard3 = Calc.calcYearEndTax({
    gross: 90000000,
    dependents: 1,
    children: 0,
    creditCard: 29000000,
    debitCash: 20000000,
    traditionalMarket: 4000000,
    publicTransit: 2000000,
    cultureSports: 3000000
  });
  eq(yeCard3.cardBasicDeduction, 2500000, "카드3: 총급여 7,000만 초과 기본한도 250만");
  eq(yeCard3.cardExtraDeduction, 2000000, "카드3: 총급여 7,000만 초과 문화체육 제외·전통시장+대중교통 추가한도 200만 캡");
  eq(yeCard3.cardDeduction, 4500000, "카드3: 총 카드 소득공제 450만 (국세청 사례2)");

  // 의료비 실손 차감 + 본인/가족 분리 케이스 1: 국세청 계산사례2·3 (총급여 4,000만, 본인 등 1,000만 + 일반 가족 100만, 실손 0 vs 200만)
  const yeMedNoIns = Calc.calcYearEndTax({
    gross: 40000000,
    dependents: 2,
    medicalUnlimited: 10000000,
    medical: 1000000,
    medicalInsurance: 0
  });
  eq(yeMedNoIns.medicalCredit, 1470000, "의료비1-기준: 실손 없을 때 (1,100만 - 120만) × 15% = 147만 (국세청 사례2)");
  const yeMedIns1 = Calc.calcYearEndTax({
    gross: 40000000,
    dependents: 2,
    medicalUnlimited: 10000000,
    medical: 1000000,
    medicalInsurance: 2000000
  });
  eq(yeMedIns1.medicalCredit, 1170000, "의료비1-실손차감: 실손 200만 차감 후 (900만 - 120만) × 15% = 117만 (국세청 사례3)");

  // 의료비 실손 차감 + 한도 분리 케이스 2: 실손이 지출 이상이면 0원 & 일반 가족 700만 한도 vs 본인 등 한도 없음 분리
  const yeMedInsOver = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 2,
    medical: 3000000,
    medicalUnlimited: 1000000,
    medicalInsurance: 4500000
  });
  eq(yeMedInsOver.netMedicalTotal, 0, "의료비2-실손초과: 실손보험금이 지출을 초과하면 차감 후 의료비 0원");
  eq(yeMedInsOver.medicalCredit, 0, "의료비2-실손초과: 세액공제 0원");
  const yeMedSplitCap = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 2,
    medical: 10000000,
    medicalUnlimited: 3000000,
    medicalInsurance: 0
  });
  eq(yeMedSplitCap.medicalCredit, 1500000, "의료비2-분리한도: 일반가족 700만 캡 + 본인등 300만 전액 = 1,000만 × 15% = 150만");

  // 월세 개월 수 케이스 1: 월 60만 원 × 8개월 = 연 480만 원 (총급여 5,000만 → 17% = 81.6만)
  const yeRentMonths1 = Calc.calcYearEndTax({
    gross: 50000000,
    dependents: 1,
    monthlyRentMonthly: 600000,
    monthlyRentMonths: 8
  });
  eq(yeRentMonths1.effectiveMonthlyRentAnnual, 4800000, "월세1: 60만 × 8개월 = 480만");
  eq(yeRentMonths1.rentCredit, 816000, "월세1: 480만 × 17% = 816,000원");

  // 월세 개월 수 케이스 2: 월 100만 원 × 12개월 = 연 1,200만 원 → 2026 연 1,000만 한도 캡 (총급여 7,000만 → 15% = 150만)
  const yeRentMonths2 = Calc.calcYearEndTax({
    gross: 70000000,
    dependents: 1,
    monthlyRentMonthly: 1000000,
    monthlyRentMonths: 12
  });
  eq(yeRentMonths2.effectiveMonthlyRentAnnual, 12000000, "월세2: 100만 × 12개월 = 1,200만");
  eq(yeRentMonths2.rentCredit, 1500000, "월세2: 2026 연 1,000만 한도 × 15% = 150만");

  // 11. 맞벌이 절세 (부양가족 교육비 귀속 원칙 검증)
  const cp = Calc.calcCoupleTax({
    husbandGross: 80000000,
    wifeGross: 40000000,
    children: 1,
    otherDeps: 0,
    sharedMedical: 3000000,
    sharedEducation: 2000000,
    sharedCard: 15000000
  });
  assert(cp.best.totalTax <= cp.allHusband.totalTax && cp.best.totalTax <= cp.allWife.totalTax, "최적 배분이 몰아주기보다 작거나 같음");
  eq(cp.best.hChild === 1 ? cp.best.eduTo : cp.best.eduTo, cp.best.hChild === 1 ? "H" : "W", "자녀 교육비는 기본공제 배우자에게만 귀속");

  // 12. 사업소득금액 · 종합소득세
  const biz = Calc.calcBusinessIncomeTax({
    revenue: 50000000,
    expenseMode: "simple",
    expenseRate: 64.1,
    dependents: 1,
    yellowUmbrella: 6000000,
    autoPrepaid33: true
  });
  eq(biz.businessIncome, 17950000, "매출 5천만 × (1-64.1%)");
  eq(biz.yellowLimit, 6000000, "2026 사업소득 4천만 이하 노란우산 600만 한도");
  eq(biz.prepaidTax, 1650000, "3.3% 기납부");

  // 13. 상속세 (배우자 단독상속 일괄공제 불가 + 제24조 사전증여 공제한도 검증)
  eq(Calc.calcInheritanceTax({ grossEstate: 1000000000, hasSpouse: true, children: 2 }).finalTax, 0, "배우자 생존 10억 비과세");
  const inhSpouseOnly = Calc.calcInheritanceTax({ grossEstate: 1000000000, hasSpouse: true, children: 0 });
  eq(inhSpouseOnly.isSpouseOnly, true, "배우자 단독상속 판별");
  eq(inhSpouseOnly.lumpSumOrItem, 200000000, "배우자 단독상속 시 일괄 5억 불가 → 기초공제 2억");
  const inhPrior = Calc.calcInheritanceTax({ grossEstate: 600000000, priorGifts: 400000000, hasSpouse: true, children: 2 });
  assert(inhPrior.taxBase > 0, "상증세법 제24조: 사전증여재산은 상속공제 종합한도에서 차감");
  eq(Calc.calcInheritanceTax({ grossEstate: 2000000000, hasSpouse: false, children: 2, netFinancial: 1000000000 }).financialDeduction, 200000000, "금융재산공제 최대 2억");

  // 14. 부동산 양도소득세 (2년 거주 요건 + 2/3주택 중과)
  eq(Calc.calcPropertyTransferTax({ buyPrice: 600000000, sellPrice: 1200000000, holdYears: 3, resideYears: 2, isOneHome: true }).totalTax, 0, "1주택 12억 비과세");
  const trNeedReside = Calc.calcPropertyTransferTax({ buyPrice: 600000000, sellPrice: 1200000000, holdYears: 3, resideYears: 0, isOneHome: true, needReside2Years: true });
  assert(trNeedReside.totalTax > 0, "조정대상지역 2년 거주 미충족 시 비과세 배제");
  const tr15 = Calc.calcPropertyTransferTax({ buyPrice: 800000000, sellPrice: 1500000000, expenses: 20000000, holdYears: 10, resideYears: 10, isOneHome: true });
  eq(tr15.ltDeductionRate, 0.8, "1주택 10년 보유·거주 장특공제 80%");
  const trHeavy2 = Calc.calcPropertyTransferTax({ buyPrice: 500000000, sellPrice: 800000000, holdYears: 5, heavyMode: "two" });
  const trHeavy3 = Calc.calcPropertyTransferTax({ buyPrice: 500000000, sellPrice: 800000000, holdYears: 5, heavyMode: "three" });
  assert(trHeavy3.totalTax > trHeavy2.totalTax && trHeavy2.ltDeduction === 0, "3주택(+30%p) > 2주택(+20%p) 및 장특공제 배제");

  // 15. 부가가치세(VAT) (신용카드 발행공제 환급 불가 검증)
  const vatSimple = Calc.calcVat({ mode: "simple", amount: 11000000, isInclusive: true });
  eq(vatSimple.supply, 10000000, "부가세 포함 역산 공급가액");
  eq(vatSimple.vat, 1000000, "부가세 포함 역산 VAT");
  const vatNoRefundCard = Calc.calcVat({ mode: "general", sales: 10000000, purchases: 9500000, cardSales: 10000000 });
  eq(vatNoRefundCard.payableVat, 0, "일반과세자 신용카드 발행공제는 납부세액 한도 내 공제(환급 불가)");
  eq(Calc.calcVat({ mode: "simplified", sales: 40000000, vatValueRate: 0.3 }).payableVat, 0, "간이과세 4,800만 미만 납부면제");
  eq(Calc.calcVat({ mode: "simplified", sales: 110000000, vatValueRate: 0.3 }).overSimplifiedLimit, true, "간이과세 1억 400만 초과 전환 경고");

  // 16. 금융소득종합과세 (국내 배당 10% 그로스업 & 배당세액공제 검증)
  eq(Calc.calcFinancialTax({ interest: 10000000, dividend: 10000000, otherIncome: 50000000 }).additionalTotal, 0, "2,000만 이하 추가세액 0원");
  const finDom = Calc.calcFinancialTax({ interest: 0, dividend: 50000000, otherIncome: 50000000, domesticDividend: true });
  const finFor = Calc.calcFinancialTax({ interest: 0, dividend: 50000000, otherIncome: 50000000, domesticDividend: false });
  eq(finDom.grossUpAmount, 3000000, "국내배당 2,000만 초과분 3,000만 × 10% 그로스업");
  eq(finDom.dividendTaxCredit, 3000000, "배당세액공제 300만 적용");
  assert(finDom.additionalTotal < finFor.additionalTotal, "국내배당 그로스업·배당세액공제 시 해외배당보다 추가세액 감소");

  // 17. 자동차세 · 자동차 취득세 (11인승 승합차 교육세 면제 + 신차 부가세 제외 공급가액)
  const ev = Calc.calcCarTax({ carType: "ev", carAge: 1, prepayMonth: 0, carPrice: 55000000 });
  eq(ev.annualCarTax, 130000, "전기차 자동차세 연 13만 원");
  eq(ev.acqTaxBase, 50000000, "신차 취득세 과표 = 공급가액(부가세 제외)");
  eq(ev.acqRelief, 1400000, "2026 전기차 취득세 감면 140만 원");
  const van11 = Calc.calcCarTax({ carType: "van11", carAge: 1, prepayMonth: 0, carPrice: 44000000 });
  eq(van11.annualCarTax, 65000, "11인승 승합차 자동차세 65,000원 (지방교육세 0원 면제)");
  eq(van11.localEduTax, 0, "승합차 지방교육세 비과세");
  const car33 = Calc.calcCarTax({ carType: "passenger", cc: 2000, carAge: 1, prepayMonth: 1, carPrice: 33000000, isUsedCar: false });
  eq(car33.annualCarTax, 520000, "2,000cc 신차 자동차세 52만 원");
  eq(car33.finalAcqTax, 2100000, "3,300만 신차 취득세 = 공급가 3,000만 × 7% = 210만");

  // 18. 기타소득세(8.8%)
  eq(Calc.calcOtherIncomeTax({ gross: 1000000, expenseRatePct: 60 }).totalTax, 88000, "100만 원 강연료 8.8%");
  eq(Calc.calcOtherIncomeTax({ gross: 125000, expenseRatePct: 60 }).totalTax, 0, "과세최저한 5만 원 이하 비과세");

  // 19. 보유세(재산세 · 종부세) (시행령 제4조의3 공제할 재산세액 법정 산식 검증)
  const hold10 = Calc.calcHoldingTax({ officialPrice: 1000000000, isOneHome: true });
  eq(hold10.totalJongbuTax, 0, "1주택 공시가 12억 이하 종부세 0원");
  eq(hold10.propRatio, 0.45, "2026 1주택 6억 초과 재산세 공정시장가액비율 45%");
  const hold20 = Calc.calcHoldingTax({ officialPrice: 2000000000, isOneHome: true, ownerAge: 70, holdYears: 15 });
  eq(hold20.overlapPropDed, 864000, "시행령 제4조의3: 20억 1주택 공제할 재산세액 = 4.8억 × 45% × 0.4% = 864,000원");
  eq(hold20.creditRate, 0.8, "고령자+장기보유 최대 80% 공제");
  assert(hold20.totalJongbuTax > 0, "공시가 20억 종부세 발생");

  // 20. 근로장려금 · 자녀장려금 (맞벌이 600만 미만 홑벌이 재분류 + 1만 5천 원 미만 부지급 검증)
  eq(Calc.calcEitc({ household: "single", income: 6000000, assets: 100000000 }).eitc, 1650000, "단독 최대 165만 원");
  eq(Calc.calcEitc({ household: "dualEarner", income: 12000000, children: 2, assets: 100000000 }).totalBenefit, 5300000, "맞벌이 330만 + 자녀 2명 200만");
  eq(Calc.calcEitc({ household: "dualEarner", income: 5000000, children: 0, assets: 100000000 }).reclassifiedToSingleEarner, true, "맞벌이 600만 미만 홑벌이 분류");
  eq(Calc.calcEitc({ household: "dualEarner", income: 40000000, children: 0, assets: 100000000 }).eitc > 0, true, "2026 맞벌이 4,400만 미만 수급");
  eq(Calc.calcEitc({ household: "single", income: 21950000, assets: 100000000 }).eitc, 0, "조특법 제100조의5: 산정액 1만 5천 원 미만 부지급");
  eq(Calc.calcEitc({ household: "single", income: 6000000, assets: 250000000 }).totalBenefit, 0, "재산 2.4억 이상 제외");

  // 21. 2차 전수 법령 감사 추가 검증 (건보 상·하한, 기부금 30% 한도, 양도세 단기+중과 중복, 자동차세 10만 이하 6·9월 연납 불가)
  const salUltraHigh = Calc.calcSalary(2400000000, 0, 1); // 월 2억 → 2026 건보 상한 4,591,740원
  eq(salUltraHigh.healthInsurance, 4591740, "2026 건강보험료 본인 부담 상한 4,591,740원 적용");
  const salVeryLow = Calc.calcSalary(2400000, 0, 1); // 월 20만 → 2026 건보 하한 10,080원
  eq(salVeryLow.healthInsurance, 10080, "2026 건강보험료 본인 부담 하한 10,080원 적용");

  const yeDonCap = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, donation: 30000000 });
  const yeDonAtCap = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, donation: Math.floor(yeDonCap.earnedIncome * 0.3) });
  eq(yeDonCap.donationCredit, yeDonAtCap.donationCredit, "소득세법 제59조의4④: 일반기부금 근로소득금액 30% 한도 적용");

  const trOverlap = Calc.calcPropertyTransferTax({
    buyPrice: 500000000,
    sellPrice: 2000000000,
    expenses: 0,
    holdYears: 1.5,
    resideYears: 0,
    isOneHome: false,
    heavyMode: "three"
  });
  // taxBase = 14.975억 → 단기 60% = 8.985억 vs 기본세율+30%p = (14.975억×45%-6,594만) + 4.4925억 = 10.57185억 → 큰 금액 적용
  assert(trOverlap.transferTax > Math.floor(trOverlap.taxBase * 0.6), "소득세법 제104조⑤: 단기(60%)와 다주택 중과(+30%p) 중복 시 큰 세액 적용");

  const van11Jun = Calc.calcCarTax({ carType: "van11", carAge: 1, prepayMonth: 6, carPrice: 42000000 });
  eq(van11Jun.prepayUnavailable, true, "지방세법 제128조: 연세액 10만 원 이하 차량은 6월 연납 불가");
  eq(van11Jun.prepayDiscount, 0, "연세액 10만 원 이하 6월 연납 할인 0원");
  const van11Jan = Calc.calcCarTax({ carType: "van11", carAge: 1, prepayMonth: 1, carPrice: 42000000 });
  eq(van11Jan.prepayUnavailable, false, "연세액 10만 원 이하 1월 연납은 정상 적용");
  assert(van11Jan.prepayDiscount > 0, "연세액 10만 원 이하 1월 연납 할인 정상 적용");

  // 22. 중도퇴사자 · 중도입사자 · 이직 연말정산 손계산 대조 테스트 (4건)
  // (1) 중도퇴사자: 6개월 2,400만 · 카드 600만+체크 400만 · 연금 200만 · 기납부 50만
  // 손계산: 근로소득공제 885만 → 근로소득금액 1,515만 → 카드공제 120만 → 소득공제 494만 → 과표 1,021만(6%)
  // 산출세액 612,600원 - (근로소득세액공제 336,930 + 연금 300,000) → 결정세액 0원 → 5월 환급 +500,000원
  const myLeaver = Calc.calcMidYearTax({
    type: "leaver",
    currGross: 24000000,
    currMonths: 6,
    currPrepaid: 500000,
    dependents: 1,
    creditCard: 6000000,
    debitCash: 4000000,
    pensionIrp: 2000000,
    customInsurance: true,
    nationalPensionAnnual: 1140000,
    specialInsuranceAnnual: 1100000
  });
  eq(myLeaver.earnedDeduction, 8850000, "중도퇴사 2,400만 근로소득공제 손계산");
  eq(myLeaver.cardDeduction, 1200000, "중도퇴사 카드공제 400만×30% = 120만 손계산");
  eq(myLeaver.determinedTotalTax, 0, "중도퇴사 결정세액 0원 손계산");
  eq(myLeaver.refundAmount, 500000, "중도퇴사 5월 추가환급 +50만 손계산");

  // (2) 중도입사자: 7월 입사 6개월 3,000만 · 공제 없음 · 기납부 2,214,060원
  // 손계산: Track B(표준세액공제 13만) 과표 1,732.5만 → 산출 1,338,750 - 근로 726,625 - 표준 130,000 = 482,120원
  // 지방세 48,210원 → 합계 530,330원 → 환급 2,214,060 - 530,330 = 1,683,730원
  const myJoiner = Calc.calcMidYearTax({
    type: "joiner",
    currGross: 30000000,
    currMonths: 6,
    currPrepaid: 2214060,
    dependents: 1,
    customInsurance: true,
    nationalPensionAnnual: 1425000,
    specialInsuranceAnnual: 1490000
  });
  eq(myJoiner.usedStandardCredit, true, "중도입사 3,000만 표준세액공제 13만 유리 선택");
  eq(myJoiner.determinedTotalTax, 530330, "중도입사 결정세액(지방세 포함) 530,330원 손계산");
  eq(myJoiner.refundAmount, 1683730, "중도입사 환급 1,683,730원 손계산");

  // (3) 연도 중 이직자(전 직장 합산): 전 3,000만(기납부 50만) + 현 4,000만(기납부 300만) = 7,000만, 신용카드 2,000만
  // 손계산: 근로소득공제 1,325만 → 소득금액 5,675만 → 카드공제 37.5만 → 과표 4,837.5만(15%)
  // 산출 5,996,250 - 근로공제 660,000 = 5,336,250 + 지방세 533,620 = 5,869,870 → 추가납부 -2,369,870원
  const mySwitcher = Calc.calcMidYearTax({
    type: "switcher",
    prevGross: 30000000,
    prevMonths: 6,
    prevPrepaid: 500000,
    currGross: 40000000,
    currMonths: 6,
    currPrepaid: 3000000,
    dependents: 1,
    creditCard: 20000000,
    customInsurance: true,
    nationalPensionAnnual: 3100000,
    specialInsuranceAnnual: 3400000
  });
  eq(mySwitcher.totalGross, 70000000, "이직자 전·현 직장 합산 총급여 7,000만");
  eq(mySwitcher.cardDeduction, 375000, "이직자 카드공제 (2,000만-1,750만)×15% = 375,000원");
  eq(mySwitcher.determinedTotalTax, 5869870, "이직자 합산 결정세액 5,869,870원 손계산");
  eq(mySwitcher.refundAmount, -2369870, "이직자 추가납부 2,369,870원 손계산");
  assert(mySwitcher.mergeExtraTax > 0, "이직자 합산으로 세율구간 상승 추가세액 발생");

  // (4) 중도퇴사자 자동 추정 모드 (기납부 미입력 시 퇴사 기본정산 대비 5월 추가 환급 계산)
  const myAuto = Calc.calcMidYearTax({
    type: "leaver",
    currGross: 30000000,
    currMonths: 6,
    dependents: 1,
    creditCard: 7500000,
    debitCash: 5000000,
    pensionIrp: 3000000
  });
  assert(myAuto.exitSettledTax > 0 && myAuto.refundAmount > 0, "중도퇴사 자동 추정 시 퇴사 기본정산 대비 5월 추가 환급 양수");
  assert(myAuto.fullRefundVsMonthly >= myAuto.refundAmount, "매달 원천징수 대비 누적 환급 >= 5월 추가 환급");

  // 23. 맞벌이 부부 항목별 몰아주기 비교 손계산 대조 테스트 (3건)
  // (1) 의료비 3% 문턱 비교: 남편 8,000만(3%=240만) vs 아내 4,000만(3%=120만), 의료비 200만
  const caMed = Calc.calcCoupleAllocation({
    husbandGross: 80000000,
    wifeGross: 40000000,
    children: 1,
    otherDeps: 0,
    sharedMedical: 2000000,
    sharedEducation: 0,
    sharedCreditCard: 0,
    sharedDebitCard: 0
  });
  eq(caMed.thresholds.hMedThreshold, 2400000, "남편 8,000만 의료비 3% 문턱 = 240만");
  eq(caMed.thresholds.wMedThreshold, 1200000, "아내 4,000만 의료비 3% 문턱 = 120만");
  eq(caMed.items.medical.hEligible, 0, "남편 의료비 200만은 240만 문턱 미달로 공제대상 0원");
  eq(caMed.items.medical.wEligible, 800000, "아내 의료비 200만 - 120만 = 80만 공제대상");
  eq(caMed.items.medical.winner, "W", "의료비는 문턱이 낮은 아내 몰아주기 유리");
  eq(caMed.best.medTo, "W", "최적 조합에서 의료비는 아내 배정");
  eq(caMed.best.hChild, 1, "자녀 기본공제는 세율 구간이 높은 남편 배정");

  // (2) 카드 25% 문턱 비교: 남편 7,000만(25%=1,750만) vs 아내 3,000만(25%=750만), 체크카드 1,200만
  const caCard = Calc.calcCoupleAllocation({
    husbandGross: 70000000,
    wifeGross: 30000000,
    children: 0,
    otherDeps: 0,
    sharedMedical: 0,
    sharedEducation: 0,
    sharedCreditCard: 0,
    sharedDebitCard: 12000000
  });
  eq(caCard.thresholds.hCardThreshold, 17500000, "남편 7,000만 카드 25% 문턱 = 1,750만");
  eq(caCard.thresholds.wCardThreshold, 7500000, "아내 3,000만 카드 25% 문턱 = 750만");
  eq(caCard.items.card.hDedGain, 0, "남편 카드 1,200만은 문턱 미달로 공제 0원");
  eq(caCard.items.card.wDedGain, 1350000, "아내 체크카드 초과 450만 × 30% = 135만 공제");
  eq(caCard.items.card.winner, "W", "생활비 카드는 문턱 넘는 아내 명의 유리");

  // (3) 자녀 교육비 기본공제자 귀속 법령 검증: 자녀 1명 + 교육비 300만 → 기본공제자와 교육비 배우자 반드시 일치
  const caEdu = Calc.calcCoupleAllocation({
    husbandGross: 90000000,
    wifeGross: 40000000,
    children: 1,
    otherDeps: 0,
    sharedMedical: 0,
    sharedEducation: 3000000,
    sharedCreditCard: 0,
    sharedDebitCard: 0
  });
  eq(caEdu.best.eduTo, caEdu.best.hChild === 1 ? "H" : "W", "자녀 교육비는 기본공제 배우자에게만 귀속");
  assert(caEdu.best.totalTax <= caEdu.allHusband.totalTax && caEdu.best.totalTax <= caEdu.allWife.totalTax, "최적 배분 세액 <= 몰아주기 세액");

  // 24. 퇴직소득세 · 세후 퇴직금 손계산 대조 테스트 (4건, 2026 세법 소득세법 제48·55·129조)
  // (1) 세전 3,000만 원 · 근속 5년: 근속공제 500만 → 환산급여 6,000만 → 환산공제 3,920만 → 과표 2,080만(15%)
  // 환산산출세액 186만 → 국세 775,000원 + 지방세 77,500원 = 852,500원 → 세후 29,147,500원
  const rt1 = Calc.calcRetirementTax({ gross: 30000000, serviceYears: 5, payoutType: "lumpSum" });
  eq(rt1.serviceDeduction, 5000000, "퇴직금 3천·5년 근속연수공제 500만");
  eq(rt1.convertedIncome, 60000000, "퇴직금 3천·5년 환산급여 6,000만");
  eq(rt1.convertedDeduction, 39200000, "퇴직금 3천·5년 환산급여공제 3,920만");
  eq(rt1.convertedTaxBase, 20800000, "퇴직금 3천·5년 과세표준 2,080만");
  eq(rt1.retirementIncomeTax, 775000, "퇴직금 3천·5년 국세 775,000원");
  eq(rt1.localIncomeTax, 77500, "퇴직금 3천·5년 지방세 77,500원");
  eq(rt1.totalTax, 852500, "퇴직금 3천·5년 세금 합계 852,500원");
  eq(rt1.netLumpSum, 29147500, "퇴직금 3천·5년 일시금 세후 29,147,500원");
  // IRP 21년차 50% 감면: 국세 floor10(775,000*0.5)=387,500 + 지방 38,750 = 426,250원
  eq(rt1.irp21.totalTax, 426250, "2026 IRP 연금 21년차 50% 감면 세금 426,250원");

  // (2) 세전 1억 원 · 근속 10년: 근속공제 1,500만 → 환산급여 1.02억 → 환산공제 6,260만 → 과표 3,940만(15%)
  // 환산산출세액 465만 → 국세 3,875,000원 + 지방세 387,500원 = 4,262,500원 → 세후 95,737,500원
  const rt2 = Calc.calcRetirementTax({ gross: 100000000, serviceYears: 10, payoutType: "lumpSum" });
  eq(rt2.serviceDeduction, 15000000, "퇴직금 1억·10년 근속공제 1,500만");
  eq(rt2.convertedIncome, 102000000, "퇴직금 1억·10년 환산급여 1억 200만");
  eq(rt2.convertedDeduction, 62600000, "퇴직금 1억·10년 환산공제 6,260만");
  eq(rt2.totalTax, 4262500, "퇴직금 1억·10년 세금 합계 4,262,500원");
  eq(rt2.netLumpSum, 95737500, "퇴직금 1억·10년 세후 95,737,500원");

  // (3) 세전 1,000만 원 · 근속 3년 2개월(올림 4년): 근속공제 400만 → 환산급여 1,800만 → 환산공제 1,400만 → 과표 400만(6%)
  // 환산산출세액 24만 → 국세 80,000원 + 지방세 8,000원 = 88,000원 → 세후 9,912,000원
  const rt3 = Calc.calcRetirementTax({ gross: 10000000, serviceYears: 3, serviceMonths: 2, payoutType: "lumpSum" });
  eq(rt3.wholeYears, 4, "3년 2개월은 소득세법 제48조②에 따라 4년으로 올림");
  eq(rt3.totalTax, 88000, "퇴직금 1천·3년2개월 세금 합계 88,000원");
  eq(rt3.netLumpSum, 9912000, "퇴직금 1천·3년2개월 세후 9,912,000원");

  // (4) 세전 2억 원 · 근속 20년: 근속공제 4,000만 → 환산급여 9,600만 → 환산공제 5,950만 → 과표 3,650만(15%)
  // 환산산출세액 421.5만 → 국세 7,025,000원 + 지방세 702,500원 = 7,727,500원 → 세후 192,272,500원
  const rt4 = Calc.calcRetirementTax({ gross: 200000000, serviceYears: 20, payoutType: "irp10" });
  eq(rt4.totalTax, 7727500, "퇴직금 2억·20년 일시금 세금 7,727,500원");
  eq(rt4.netLumpSum, 192272500, "퇴직금 2억·20년 일시금 세후 192,272,500원");
  // IRP 10년 이하 30% 감면: 국세 floor10(7,025,000*0.7)=4,917,500 + 지방 491,750 = 5,409,250원
  eq(rt4.selectedTax, 5409250, "퇴직금 2억·20년 IRP 10년 이하 감면 세금 5,409,250원");

  // 25. 2027 국민연금 보험료 계산기 손계산 대조 테스트 (국민연금법 부칙 제4조, 하한 41만·상한 659만 원)
  // (1) 검산 예: 월 300만 원 사업장 본인 2026 142,500원 → 2027 150,000원 (월 +7,500원, 12개월 환산 +90,000원)
  const p300w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 3000000 });
  eq(p300w.baseIncome, 3000000, "월 300만 기준소득월액 3,000,000원");
  eq(p300w.y2026.employee, 142500, "월 300만 사업장 2026 본인 142,500원");
  eq(p300w.y2026.employer, 142500, "월 300만 사업장 2026 회사 142,500원");
  eq(p300w.y2026.total, 285000, "월 300만 사업장 2026 전체 285,000원");
  eq(p300w.y2027.employee, 150000, "월 300만 사업장 2027 본인 150,000원");
  eq(p300w.y2027.employer, 150000, "월 300만 사업장 2027 회사 150,000원");
  eq(p300w.y2027.total, 300000, "월 300만 사업장 2027 전체 300,000원");
  eq(p300w.diff.employeeMonthly, 7500, "월 300만 사업장 본인 월 차액 +7,500원");
  eq(p300w.diff.employeeAnnual12, 90000, "월 300만 사업장 본인 12개월 환산 차액 +90,000원");

  // (2) 예시 1: 월 250만 원 (사업장·지역)
  const p250w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 2500000 });
  eq(p250w.y2026.employee, 118750, "월 250만 사업장 2026 본인 118,750원");
  eq(p250w.y2027.employee, 125000, "월 250만 사업장 2027 본인 125,000원");
  eq(p250w.diff.employeeMonthly, 6250, "월 250만 사업장 본인 월 차액 +6,250원");
  eq(p250w.y2026.total, 237500, "월 250만 사업장 2026 전체 237,500원");
  eq(p250w.y2027.total, 250000, "월 250만 사업장 2027 전체 250,000원");
  const p250l = Calc.calcPension2027({ memberType: "local", monthlyIncome: 2500000 });
  eq(p250l.y2026.employee, 237500, "월 250만 지역 2026 본인 237,500원");
  eq(p250l.y2027.employee, 250000, "월 250만 지역 2027 본인 250,000원");
  eq(p250l.y2027.employer, 0, "월 250만 지역 회사 부담 0원");
  eq(p250l.diff.employeeMonthly, 12500, "월 250만 지역 월 차액 +12,500원");

  // (3) 예시 2: 월 400만 원 (사업장·지역)
  const p400w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 4000000 });
  eq(p400w.y2026.employee, 190000, "월 400만 사업장 2026 본인 190,000원");
  eq(p400w.y2027.employee, 200000, "월 400만 사업장 2027 본인 200,000원");
  eq(p400w.diff.employeeMonthly, 10000, "월 400만 사업장 본인 월 차액 +10,000원");
  eq(p400w.diff.employeeAnnual12, 120000, "월 400만 사업장 본인 12개월 환산 +120,000원");
  const p400l = Calc.calcPension2027({ memberType: "local", monthlyIncome: 4000000 });
  eq(p400l.y2026.employee, 380000, "월 400만 지역 2026 본인 380,000원");
  eq(p400l.y2027.employee, 400000, "월 400만 지역 2027 본인 400,000원");
  eq(p400l.diff.employeeMonthly, 20000, "월 400만 지역 월 차액 +20,000원");

  // (4) 예시 3: 월 637만 원 (2026.7~2027.6 상한 659만 원 이하이므로 637만 그대로 적용, 10원 미만 절사)
  // 6,370,000 * 4.75% = 302,575 -> 302,570원; 6,370,000 * 5% = 318,500원; 차액 +15,930원
  const p637w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 6370000 });
  eq(p637w.baseIncome, 6370000, "월 637만 기준소득월액 6,370,000원 (상한 659만 이하)");
  eq(p637w.capped, "none", "월 637만은 상한 미적용");
  eq(p637w.y2026.employee, 302570, "월 637만 사업장 2026 본인 302,570원 (10원 미만 절사)");
  eq(p637w.y2026.total, 605140, "월 637만 사업장 2026 전체 605,140원");
  eq(p637w.y2027.employee, 318500, "월 637만 사업장 2027 본인 318,500원");
  eq(p637w.y2027.total, 637000, "월 637만 사업장 2027 전체 637,000원");
  eq(p637w.diff.employeeMonthly, 15930, "월 637만 사업장 본인 월 차액 +15,930원");
  const p637l = Calc.calcPension2027({ memberType: "local", monthlyIncome: 6370000 });
  eq(p637l.y2026.employee, 605150, "월 637만 지역 2026 본인 605,150원");
  eq(p637l.y2027.employee, 637000, "월 637만 지역 2027 본인 637,000원");
  eq(p637l.diff.employeeMonthly, 31850, "월 637만 지역 월 차액 +31,850원");

  // (5) 상한(659만)·하한(41만)·천 원 미만 절사·0원 가드
  const p700w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 7000000 });
  eq(p700w.baseIncome, 6590000, "월 700만 상한 6,590,000원 적용");
  eq(p700w.capped, "max", "월 700만 상한 플래그");
  eq(p700w.y2026.employee, 313020, "상한 659만 사업장 2026 본인 313,020원");
  eq(p700w.y2027.employee, 329500, "상한 659만 사업장 2027 본인 329,500원");
  eq(p700w.diff.employeeMonthly, 16480, "상한 659만 사업장 본인 월 차액 +16,480원");

  const p30w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 300000 });
  eq(p30w.baseIncome, 410000, "월 30만 하한 410,000원 적용");
  eq(p30w.capped, "min", "월 30만 하한 플래그");
  eq(p30w.y2026.employee, 19470, "하한 41만 사업장 2026 본인 19,470원");
  eq(p30w.y2027.employee, 20500, "하한 41만 사업장 2027 본인 20,500원");

  const pTrunc = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 3000900 });
  eq(pTrunc.baseIncome, 3000000, "기준소득월액 천 원 미만 절사");

  const pZero = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 0 });
  eq(pZero.y2027.employee, 0, "소득 0원 시 보험료 0원");

  // 26. 2027 생계·주거급여 모의계산기 손계산 대조 테스트 (보건복지부고시 제2026-157호, 국토교통부고시 제2026-455호, 주거급여 실시에 관한 고시 제7조)
  // (1) 예시 1 (패킷 지정): 서울(1급지) 1인, 소득인정액 110만, 월세 45만
  //     생계선 875,533원 초과 → 생계 0원
  //     주거선 1,313,300원 이하 → 기준임대료 381,000 - (1,100,000 - 875,533) * 30% = 381,000 - 67,340.1 = 313,659.9 → 10원 단위 올림 313,660원
  const w1 = Calc.calcWelfare2027({ householdSize: 1, recognizedIncome: 1100000, regionGrade: 1, actualRent: 450000 });
  eq(w1.medianIncome, 2736042, "1인 기준중위소득 2,736,042원");
  eq(w1.livelihoodThreshold, 875533, "1인 생계급여 선정기준 875,533원");
  eq(w1.housingThreshold, 1313300, "1인 주거급여 선정기준 1,313,300원");
  eq(w1.standardRent, 381000, "1급지 1인 기준임대료 381,000원");
  eq(w1.livelihoodEligible, false, "예시 1 생계급여 기준 초과");
  eq(w1.housingEligible, true, "예시 1 주거급여 기준 이하");
  eq(w1.livelihoodBenefit, 0, "예시 1 예상 생계급여 0원");
  eq(w1.rentCap, 381000, "예시 1 임차급여 상한 381,000원");
  eq(w1.selfBurden, 67340, "예시 1 자기부담분 67,340원");
  eq(w1.housingBenefit, 313660, "예시 1 예상 임차급여 313,660원");
  eq(w1.totalBenefit, 313660, "예시 1 예상 합계 313,660원");

  // (2) 예시 2 (생계·주거 모두 수급, 자기부담분 0): 경기·인천(2급지) 2인, 소득인정액 90만, 월세 40만
  //     생계선 1,433,806원 이하 → 생계 1,433,806 - 900,000 = 533,806원
  //     기준임대료 352,000원 < 월세 400,000원, 자기부담분 0원 → 임차 352,000원, 합계 885,806원
  const w2 = Calc.calcWelfare2027({ householdSize: 2, recognizedIncome: 900000, regionGrade: 2, actualRent: 400000 });
  eq(w2.livelihoodEligible, true, "예시 2 생계급여 기준 이하");
  eq(w2.housingEligible, true, "예시 2 주거급여 기준 이하");
  eq(w2.livelihoodBenefit, 533806, "예시 2 예상 생계급여 533,806원");
  eq(w2.selfBurden, 0, "예시 2 자기부담분 0원");
  eq(w2.housingBenefit, 352000, "예시 2 예상 임차급여 352,000원");
  eq(w2.totalBenefit, 885806, "예시 2 예상 합계 885,806원");

  // (3) 예시 3 (실제 월세 < 기준임대료 + 자기부담분 30%): 광역시(3급지) 4인, 소득인정액 260만, 월세 35만
  //     생계선 2,217,563원 초과 → 생계 0원, 주거선 3,326,345원 이하
  //     기준임대료 403,000원 vs 실제 월세 350,000원 → 상한 350,000원
  //     자기부담분 (2,600,000 - 2,217,563) * 30% = 382,437 * 0.3 = 114,731.1 → 350,000 - 114,731.1 = 235,268.9 → 10원 올림 235,270원
  const w3 = Calc.calcWelfare2027({ householdSize: 4, recognizedIncome: 2600000, regionGrade: 3, actualRent: 350000 });
  eq(w3.livelihoodBenefit, 0, "예시 3 예상 생계급여 0원");
  eq(w3.rentCap, 350000, "예시 3 실제 월세가 기준임대료보다 작아 상한 350,000원");
  eq(w3.selfBurden, 114731, "예시 3 자기부담분 114,731원");
  eq(w3.housingBenefit, 235270, "예시 3 예상 임차급여 235,270원");
  eq(w3.totalBenefit, 235270, "예시 3 예상 합계 235,270원");

  // (4) 경계값: 4급지 3인 주거선 초과, 7인 가구 = 6인 기준임대료 동일, 최저지급액 1만 원, 실제 월세 0원
  const w4 = Calc.calcWelfare2027({ householdSize: 3, recognizedIncome: 3000000, regionGrade: 4, actualRent: 300000 });
  eq(w4.housingEligible, false, "4급지 3인 300만 주거급여 기준 초과");
  eq(w4.totalBenefit, 0, "주거급여 기준 초과 시 합계 0원");

  const w7 = Calc.calcWelfare2027({ householdSize: 7, recognizedIncome: 2000000, regionGrade: 1, actualRent: 800000 });
  eq(w7.livelihoodThreshold, 3248853, "7인 생계급여 선정기준 3,248,853원");
  eq(w7.housingThreshold, 4873279, "7인 주거급여 선정기준 4,873,279원");
  eq(w7.standardRent, 731000, "7인 기준임대료 = 6인 기준(1급지 731,000원)");
  eq(w7.livelihoodBenefit, 1248853, "7인 200만 예상 생계급여 1,248,853원");
  eq(w7.housingBenefit, 731000, "7인 200만 예상 임차급여 731,000원");

  const wMin = Calc.calcWelfare2027({ householdSize: 1, recognizedIncome: 1300000, regionGrade: 1, actualRent: 100000 });
  eq(wMin.housingRuleNote, "min_floor", "산정액 1만 원 미만 시 최저지급액 플래그");
  eq(wMin.housingBenefit, 10000, "고시 제7조 제5항 최저지급액 10,000원");

  const wNoRent = Calc.calcWelfare2027({ householdSize: 1, recognizedIncome: 500000, regionGrade: 1, actualRent: 0 });
  eq(wNoRent.livelihoodBenefit, 375533, "월세 0원 생계급여 375,533원");
  eq(wNoRent.housingBenefit, 0, "월세 0원 임차급여 0원");

  console.log("All 25 calculator unit tests + statutory edge-case guards passed! (2026/2027 verified)");
}

runTests();
