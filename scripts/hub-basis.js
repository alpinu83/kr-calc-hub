"use strict";

/*
 * 허브·주제 페이지 "계산 근거 · 근거 법령 · 계산 예시 · 확인일" 섹션
 * - 애드센스 '가치가 낮은 콘텐츠' 거절 대응(2026-12-03): 금액만 바꾼 페이지를 늘리는 대신
 *   색인 대상 허브·주제 페이지마다 계산 순서와 법령 조문, 실제 계산 예시를 붙입니다.
 * - 예시 숫자는 사이트 계산기(src/calculators*.js)를 빌드 때 그대로 호출해 만들므로
 *   요율 데이터가 바뀌면 예시도 함께 바뀝니다.
 * - 법령 대조일은 data/law-versions.json(checkedAt, 법령 감시 워크플로가 갱신)에서 읽습니다.
 * - 새 허브·주제 페이지를 만들면 SPECS에 같은 형식으로 추가하세요. 금액만 바꾼 하위 페이지에는 붙이지 않습니다.
 */

const CONTENT_REVIEWED_AT = "2026-12-10";

module.exports = function createHubBasis({ DATA, Calc, escapeHtml, LAW_VERSIONS }) {
  const won = (n) => Calc.formatWon(Math.round(n));
  const pct = (r, d = 1) => Calc.formatPercent(r, d);
  // 본문용 금액 표기: 600,000,000원 → 6억 원, 50,000,000원 → 5,000만 원 (만 원 단위로 안 떨어지면 원 단위 그대로)
  const krw = (n) => {
    const v = Math.round(Number(n) || 0);
    if (v < 10000 || v % 10000 !== 0) return won(v);
    const eok = Math.floor(v / 100000000);
    const man = Math.round((v % 100000000) / 10000);
    return `${eok ? `${eok}억` : ""}${eok && man ? " " : ""}${man ? `${man.toLocaleString("ko-KR")}만` : ""} 원`;
  };
  const laws = (LAW_VERSIONS && LAW_VERSIONS.laws) || {};
  const lawCheckedAt = (LAW_VERSIONS && LAW_VERSIONS.checkedAt) || DATA.updatedAt;

  const fmtYmd = (s) => {
    const v = String(s || "");
    return /^\d{8}$/.test(v) ? `${v.slice(0, 4)}. ${Number(v.slice(4, 6))}. ${Number(v.slice(6, 8))}.` : v;
  };

  // 국가법령정보센터 조문 바로가기 (예: https://www.law.go.kr/법령/소득세법/제55조)
  const lawUrl = (name, article) => `https://www.law.go.kr/${encodeURI(`법령/${name}${article ? `/${article}` : ""}`)}`;
  const L = (name, article, what, key) => ({ name, article, what, key });

  const S = DATA.salary || {};
  const U = DATA.unemployment || {};
  const J = DATA.jeonse || {};
  const W = DATA.weeklyHoliday || {};
  const G = DATA.giftTax || {};
  const O = DATA.overseasStock || {};

  /* 연말정산 주제 페이지 예시: 같은 조건에서 해당 공제만 넣었을 때와 뺐을 때 결정세액 차이 */
  function yearEndDiff(base, extra) {
    const without = Calc.calcYearEndTax(base);
    const withIt = Calc.calcYearEndTax(Object.assign({}, base, extra));
    return { without, withIt, saved: without.determinedTotalTax - withIt.determinedTotalTax };
  }

  const SPECS = {
    "/salary/": {
      title: "연봉 실수령액은 이렇게 계산합니다",
      steps: [
        `연봉을 12로 나눠 월 급여를 구하고, 비과세 급여(식대 월 20만 원 등)를 빼서 세금·보험료를 매길 월 과세급여를 구합니다.`,
        `4대보험 근로자 부담분을 뺍니다. 국민연금 ${pct(S.nationalPensionRate, 2)}(기준소득월액 ${krw(S.nationalPensionMinBase)}~${krw(S.nationalPensionMaxBase)} 범위, 천 원 미만 절사), 건강보험 ${pct(S.healthInsuranceRate, 3)}, 장기요양보험 = 건강보험료 × ${pct(S.longTermCareRateOfHealth, 2)}, 고용보험 ${pct(S.employmentInsuranceRate, 1)}입니다.`,
        `소득세는 공식으로 새로 계산하지 않고, 소득세법 시행령 별표2 근로소득 간이세액표에서 월 과세급여와 공제대상가족 수가 만나는 칸의 금액을 그대로 씁니다. 8~20세 자녀가 있으면 표에 정해진 금액을 더 뺍니다.`,
        `지방소득세는 소득세의 10%입니다. 월 급여에서 4대보험·소득세·지방소득세를 모두 빼면 월 실수령액입니다.`,
        `매달 떼는 소득세는 어디까지나 추정치라, 실제 1년 세금은 다음 해 2월 연말정산에서 확정됩니다(환급 또는 추가 납부).`
      ],
      laws: [
        L("소득세법", "제134조", "근로소득 원천징수 시기와 방법", "income-tax"),
        L("소득세법 시행령", "제194조", "근로소득 간이세액표(별표2) 적용", "income-tax-decree"),
        L("국민연금법", "제88조", "연금보험료의 부과·징수", "national-pension"),
        L("국민건강보험법 시행령", "제44조", "건강보험료율", "health-insurance-decree"),
        L("노인장기요양보험법", "제9조", "장기요양보험료의 산정", "ltc-insurance"),
        L("고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 시행령", "제12조", "고용보험료율", "insurance-premium-decree")
      ],
      example() {
        const r = Calc.calcSalary(50000000, S.defaultNonTaxableMonthly, 1, DATA);
        return {
          caption: `연봉 5,000만 원 · 비과세 월 ${won(S.defaultNonTaxableMonthly)} · 공제대상가족 본인 1명`,
          rows: [
            ["월 급여 (연봉 ÷ 12)", won(r.monthlyGross)],
            ["월 과세급여 (비과세 제외)", won(r.taxableMonthly)],
            ["국민연금", `− ${won(r.nationalPension)}`],
            ["건강보험", `− ${won(r.healthInsurance)}`],
            ["장기요양보험", `− ${won(r.longTermCare)}`],
            ["고용보험", `− ${won(r.employmentInsurance)}`],
            ["소득세 (간이세액표)", `− ${won(r.incomeTax)}`],
            ["지방소득세 (소득세 × 10%)", `− ${won(r.localIncomeTax)}`],
            ["월 실수령액", won(r.monthlyNet)]
          ],
          note: `공제 합계는 월 ${won(r.totalDeduction)}이고, 월 급여의 ${pct(r.effectiveDeductionRate)}에 해당합니다.`
        };
      }
    },

    "/freelancer/": {
      title: "프리랜서 3.3% 원천징수는 이렇게 계산합니다",
      steps: [
        "고용계약 없이 일하고 받는 사업소득(인적용역)은 지급하는 쪽이 지급액의 3%를 소득세로 떼어 대신 냅니다.",
        "여기에 소득세의 10%인 지방소득세(지급액의 0.3%)가 붙어 모두 3.3%가 빠집니다. 원 단위는 10원 미만을 버립니다.",
        "받을 금액(세후)에서 계약 금액(세전)을 거꾸로 구할 때는 세후 금액 ÷ 0.967로 계산합니다.",
        "3.3%는 미리 낸 세금일 뿐입니다. 다음 해 5월 종합소득세 신고 때 1년 수입에서 경비와 공제를 빼고 세금을 다시 계산해, 미리 낸 3.3%보다 적으면 돌려받고 많으면 더 냅니다."
      ],
      laws: [
        L("소득세법", "제127조", "원천징수의무", "income-tax"),
        L("소득세법", "제129조", "원천징수세율(사업소득 3%)", "income-tax"),
        L("지방세법", "제103조의13", "개인지방소득세 특별징수", "local-tax"),
        L("소득세법", "제70조", "종합소득 과세표준 확정신고", "income-tax")
      ],
      example() {
        const r = Calc.calcFreelancer(3000000, "gross", DATA);
        return {
          caption: "계약 금액 300만 원을 받는 경우",
          rows: [
            ["계약 금액 (세전)", won(r.gross)],
            ["소득세 3%", `− ${won(r.incomeTax)}`],
            ["지방소득세 0.3%", `− ${won(r.localTax)}`],
            ["실제 입금액", won(r.net)]
          ],
          note: "떼인 9만 9천 원은 다음 해 5월 종합소득세를 계산할 때 이미 낸 세금(기납부세액)으로 빠집니다."
        };
      }
    },

    "/stock-tax/": {
      title: "해외주식 양도소득세는 이렇게 계산합니다",
      steps: [
        "1월 1일부터 12월 31일까지 판 해외주식의 이익과 손실을 모두 더합니다(손익통산). 팔지 않은 평가이익은 세금이 없습니다.",
        `합산한 순이익에서 1년에 한 번 기본공제 ${krw(O.basicDeduction)}을 뺀 금액이 과세표준입니다.`,
        `과세표준 × ${pct(O.capitalGainsTaxRate, 0)}가 양도소득세이고, 지방소득세(양도세의 10%)를 더하면 실제 부담은 ${pct(O.totalTaxRate, 0)}입니다.`,
        "다음 해 5월 1일~31일에 홈택스에서 직접 신고·납부합니다. 증권사가 대신 떼지 않으므로 신고하지 않으면 가산세가 붙습니다.",
        "국내시장복귀계좌(RIA)로 옮긴 금액에 대한 공제는 조세특례제한법 요건을 충족할 때만 따로 적용됩니다."
      ],
      laws: [
        L("소득세법", "제94조", "양도소득의 범위(주식 등)", "income-tax"),
        L("소득세법", "제103조", "양도소득 기본공제(연 250만 원)", "income-tax"),
        L("소득세법", "제104조", "양도소득세의 세율", "income-tax"),
        L("소득세법", "제110조", "양도소득과세표준 확정신고", "income-tax"),
        L("조세특례제한법", "제91조의26", "국내시장복귀계좌(RIA) 과세특례", "tax-special")
      ],
      example() {
        const r = Calc.calcOverseasStockTax(15000000, 3000000, DATA);
        return {
          caption: "한 해 동안 이익 1,500만 원, 손실 300만 원이 난 경우",
          rows: [
            ["순이익 (이익 − 손실)", won(r.netProfit)],
            ["기본공제", `− ${won(r.deductionApplied)}`],
            ["과세표준", won(r.taxableBase)],
            ["양도소득세 20%", won(r.capitalGainsTax)],
            ["지방소득세 2%", won(r.localTax)],
            ["납부할 세금 합계", won(r.totalTax)]
          ],
          note: `손실 난 종목을 같은 해에 팔아 손익을 맞추면 세금이 줄어드는 이유가 여기 있습니다. 손실 300만 원이 없었다면 세금은 ${won(Calc.calcOverseasStockTax(15000000, 0, DATA).totalTax)}입니다.`
        };
      }
    },

    "/real-estate/": {
      title: "주택 취득세(취등록세)는 이렇게 계산합니다",
      steps: [
        "매매로 주택을 사면 취득가액(실거래가)에 세율을 곱합니다. 1주택 기준 표준세율은 6억 원 이하 1%, 9억 원 초과 3%입니다.",
        "6억 원 초과 9억 원 이하는 구간 안에서 세율이 계단 없이 올라갑니다: 세율(%) = 취득가액(억 원) × 2/3 − 3 (소수점 넷째 자리까지).",
        "조정대상지역 2주택(일시적 2주택 제외)·비조정 3주택은 8%, 조정 3주택 이상·비조정 4주택 이상은 12%로 중과됩니다.",
        "취득세에 지방교육세(표준세율 구간은 취득세율의 10분의 1, 중과는 0.4%)가 붙고, 전용 85㎡ 초과 주택은 농어촌특별세가 더해집니다.",
        "생애최초 구입·출산 가구 감면은 요건을 갖추면 취득세에서 한도 안에서 빼 주며, 두 감면이 겹치면 큰 것 하나만 받습니다."
      ],
      laws: [
        L("지방세법", "제11조", "부동산 취득의 세율(주택 1~3%)", "local-tax"),
        L("지방세법", "제13조의2", "주택 취득 등 중과(8%·12%)", "local-tax"),
        L("지방세법", "제151조", "지방교육세 과세표준과 세율", "local-tax"),
        L("농어촌특별세법", "제5조", "농어촌특별세 세율", "rural-special-tax"),
        L("지방세특례제한법", "제36조의3", "생애최초 주택 구입 취득세 감면", "local-tax-special"),
        L("지방세특례제한법", "제36조의5", "출산·양육 주택 취득세 감면", "local-tax-special")
      ],
      example() {
        const a = Calc.calcAcquisitionTax(600000000, 1, false, DATA);
        const b = Calc.calcAcquisitionTax(750000000, 1, false, DATA);
        return {
          caption: "무주택자가 전용 85㎡ 이하 아파트를 사는 경우 (비조정지역, 감면 없음)",
          rows: [
            ["6억 원 · 취득세율", pct(a.acquisitionRate, 2)],
            ["6억 원 · 취득세 + 지방교육세", won(a.totalTax)],
            ["7억 5천만 원 · 취득세율 (7.5 × 2/3 − 3)", pct(b.acquisitionRate, 2)],
            ["7억 5천만 원 · 취득세 + 지방교육세", won(b.totalTax)]
          ],
          note: "매매가가 6억 원을 넘으면 넘은 만큼만이 아니라 전체 금액에 높아진 세율이 적용되므로, 경계 근처에서는 세액 차이가 크게 납니다."
        };
      }
    },

    "/jeonse/": {
      title: "전세를 월세로 바꿀 때는 이렇게 계산합니다",
      steps: [
        "월세로 바꿀 금액 = 기존 전세보증금 − 바꾼 뒤 남길 보증금입니다.",
        "1년 치 월세 = 바꿀 금액 × 전환율이고, 이를 12로 나누면 월세입니다.",
        `계약 기간 중이나 계약 갱신 때 보증금 일부를 월세로 돌리는 경우 전환율은 법정 상한을 넘을 수 없습니다. 상한 = min(연 ${J.statutoryMaxRate}%, 한국은행 기준금리 + 연 ${J.spreadOverBaseRate}%p)이며, 지금 기준금리 ${Number(J.baseRate).toFixed(2)}%(${escapeHtml(J.baseRateAsOf || "")})로는 연 ${Number(J.baseRate) + Number(J.spreadOverBaseRate)}%입니다.`,
        "새로 맺는 계약에는 이 상한이 적용되지 않아 당사자가 정한 전환율을 따르므로, 계산 결과와 실제 제안 금액을 비교해 보는 용도로 쓰세요."
      ],
      laws: [
        L("주택임대차보호법", "제7조의2", "월차임 전환 시 산정률의 제한", null),
        L("주택임대차보호법 시행령", "제9조", "월차임 전환 시 산정률(기준금리 + 2%p)", "housing-lease-decree")
      ],
      example() {
        const rate = Number(J.baseRate) + Number(J.spreadOverBaseRate);
        const r = Calc.calcJeonseToWolse(300000000, 100000000, rate, DATA);
        return {
          caption: `전세 3억 원을 보증금 1억 원 + 월세로 바꾸는 경우 (전환율 연 ${rate}%)`,
          rows: [
            ["월세로 바꿀 금액", won(r.diffDeposit)],
            ["1년 치 월세 (× 전환율)", won(r.yearlyRent)],
            ["월세 (÷ 12)", won(r.monthlyRent)]
          ],
          note: "월세를 내는 무주택 근로자는 요건을 갖추면 연말정산에서 월세 세액공제를 받을 수 있습니다."
        };
      }
    },

    "/severance/": {
      title: "퇴직금과 퇴직소득세는 이렇게 계산합니다",
      steps: [
        "같은 회사에서 1년 이상, 4주 평균 주 15시간 이상 일하고 퇴직하면 법정 퇴직금을 받을 수 있습니다.",
        "1일 평균임금 = 퇴직 전 3개월 동안 받은 임금 총액 ÷ 그 3개월의 달력 일수(89~92일)입니다. 정기 상여금과 연차수당은 3개월분을 비례해 더합니다.",
        "퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)입니다.",
        "퇴직소득세는 퇴직금에서 근속연수공제를 빼고 12배·근속연수로 나눠 연봉처럼 환산(환산급여)한 뒤, 환산급여공제를 빼고 기본세율을 곱해 다시 근속연수만큼 되돌리는 방식이라 같은 금액의 근로소득보다 세금이 훨씬 적습니다.",
        "55세 전 퇴직 등 법정 예외가 아니면 퇴직금은 IRP 계좌로 세금 떼기 전 금액이 이전되고, 이때 퇴직소득세는 나중에 연금 등으로 찾을 때까지 미뤄집니다."
      ],
      laws: [
        L("근로자퇴직급여 보장법", "제8조", "퇴직금제도의 설정(계속근로 1년에 30일분)", "retirement-benefit"),
        L("근로자퇴직급여 보장법", "제9조", "퇴직금 지급과 IRP 이전", "retirement-benefit"),
        L("근로기준법", "제2조", "평균임금의 정의", "labor-standards"),
        L("소득세법", "제48조", "퇴직소득공제(근속연수공제·환산급여공제)", "income-tax"),
        L("소득세법", "제55조", "기본세율", "income-tax")
      ],
      example() {
        const r = Calc.calcSeverance(3500000, 5);
        return {
          caption: "월급 350만 원으로 5년 근무하고 퇴직하는 경우 (상여금 없음)",
          rows: [
            ["1일 평균임금", won(r.dailyAverageWage)],
            ["퇴직금 (× 30일 × 재직일수/365)", won(r.gross)],
            ["근속연수공제", won(r.serviceDeduction)],
            ["퇴직소득세 + 지방소득세", won(r.totalTax)],
            ["세후 수령액 (일시금으로 받을 때)", won(r.net)]
          ],
          note: `퇴직금 ${won(r.gross)}에 붙는 세금은 ${won(r.totalTax)}이고, 퇴직금의 약 ${pct(r.totalTax / r.gross)}입니다.`
        };
      }
    },

    "/unemployment/": {
      title: "실업급여(구직급여)는 이렇게 계산합니다",
      steps: [
        "이직일 전 18개월 동안 고용보험 피보험단위기간이 180일 이상이고, 권고사직·계약만료 등 본인 뜻이 아닌 사유로 그만둔 뒤 적극적으로 구직 중이어야 합니다.",
        `구직급여일액 = 퇴직 전 3개월 평균임금(1일분) × ${pct(U.benefitRate, 0)}입니다.`,
        `다만 하루 ${won(U.dailyUpperLimit)}을 넘을 수 없고(상한), 최저임금 ${won(U.minimumWage)} × ${pct(U.lowerLimitRate, 0)} × 1일 소정근로시간(8시간이면 ${won(U.minimumWage * U.lowerLimitRate * 8)})보다 적을 수 없습니다(하한).`,
        "받는 일수(소정급여일수)는 이직 당시 나이(50세 이상·장애인 여부)와 고용보험 가입 기간에 따라 120일~270일로 정해집니다.",
        "총액 = 구직급여일액 × 소정급여일수이며, 실업 인정일마다 나눠서 지급됩니다."
      ],
      laws: [
        L("고용보험법", "제40조", "구직급여의 수급 요건", "employment-insurance"),
        L("고용보험법", "제45조", "급여의 기초가 되는 임금일액", "employment-insurance"),
        L("고용보험법", "제46조", "구직급여일액(60%·하한)", "employment-insurance"),
        L("고용보험법", "제50조", "소정급여일수(별표 1)", "employment-insurance"),
        L("고용보험법 시행령", "제68조", "구직급여의 상한액", "employment-insurance-decree")
      ],
      example() {
        const r = Calc.calcUnemployment(3000000, false, 5, DATA);
        return {
          caption: "월급 300만 원, 49세, 고용보험 5년 가입 후 계약만료로 퇴사한 경우",
          rows: [
            ["1일 평균임금", won(r.dailyAverageWage)],
            [`평균임금 × ${pct(U.benefitRate, 0)}`, won(r.dailyAverageWage * U.benefitRate)],
            ["하한액 (1일 8시간)", won(r.lowerLimit)],
            ["실제 구직급여일액", won(r.dailyBenefit)],
            ["소정급여일수", `${r.benefitDays}일`],
            ["총 예상 수령액", won(r.totalBenefit)]
          ],
          note: "평균임금의 60%가 하한액보다 적어서 하한액이 적용된 예입니다. 월급 300만 원 안팎에서는 이런 경우가 많습니다."
        };
      }
    },

    "/weekly-holiday/": {
      title: "주휴수당은 이렇게 계산합니다",
      steps: [
        `1주 소정근로시간이 ${W.minWeeklyHours}시간 이상이고, 그 주에 정해진 근무일을 모두 나왔다면 유급 주휴일(주휴수당)이 생깁니다. 사업장 규모와 상관없이 적용됩니다.`,
        `주휴시간 = 1주 소정근로시간 ÷ ${W.maxStandardWeeklyHours} × 8시간이며, 최대 8시간입니다.`,
        "주휴수당 = 주휴시간 × 시급입니다. 시급은 최저임금보다 낮을 수 없습니다.",
        `상시 5명 이상 사업장에서는 주 ${W.maxStandardWeeklyHours}시간을 넘는 연장근로에 시급의 ${pct(W.overtimePremium - 1, 0)}를 더 줍니다(5명 미만은 가산 의무 없음).`,
        "월급으로 환산할 때는 (주 근로시간 + 주휴시간) × 한 달 평균 주수(365 ÷ 7 ÷ 12 ≈ 4.345주)를 씁니다. 주 40시간이면 월 209시간입니다."
      ],
      laws: [
        L("근로기준법", "제55조", "휴일(유급 주휴일)", "labor-standards"),
        L("근로기준법", "제18조", "단시간근로자(주 15시간 미만 적용 제외)", "labor-standards"),
        L("근로기준법", "제56조", "연장·야간·휴일 근로 가산", "labor-standards"),
        L("최저임금법", "제10조", "최저임금의 고시와 효력발생", "minimum-wage")
      ],
      example() {
        const r = Calc.calcWeeklyHoliday(W.minimumWage2026, 20, DATA);
        return {
          caption: `${DATA.year}년 최저시급 ${won(W.minimumWage2026)}으로 주 20시간(하루 4시간 × 5일) 일하는 경우`,
          rows: [
            ["주휴시간 (20 ÷ 40 × 8)", `${r.holidayHours}시간`],
            ["기본 주급 (20시간)", won(r.regularPay)],
            ["주휴수당", won(r.holidayPay)],
            ["주급 합계", won(r.totalWeeklyPay)],
            ["월 환산 급여", won(r.estimatedMonthlyPay)]
          ],
          note: `주 14시간으로 줄이면 주휴수당이 없어지므로, 근무시간이 15시간 문턱 근처라면 계약서의 '1주 소정근로시간'을 꼭 확인하세요.`
        };
      }
    },

    "/gift-tax/": {
      title: "증여세는 이렇게 계산합니다",
      steps: [
        `받은 재산에서 증여재산공제를 뺍니다. 공제는 받는 사람 기준으로 10년간 합산해 한 번만 씁니다: 배우자 ${krw(G.deductions && G.deductions.spouse)}, 성년 자녀 ${krw(G.deductions && G.deductions.adultChild)}(미성년 ${krw(G.deductions && G.deductions.minorChild)}), 부모 ${krw(G.deductions && G.deductions.parent)}, 기타 친족 ${krw(G.deductions && G.deductions.relative)}.`,
        `혼인신고 전후 2년 또는 출생·입양 후 2년 안에 부모 등에게 받은 재산은 최대 ${krw(G.marriageBirthDeductionMax)}을 더 공제받을 수 있습니다.`,
        `과세표준(50만 원 미만이면 과세하지 않음)에 10%~50% 5단계 누진세율을 곱해 산출세액을 구합니다.`,
        `조부모가 손자녀에게 바로 주면 산출세액의 ${pct(G.generationSkipSurcharge, 0)}가 할증됩니다(미성년자가 20억 원 넘게 받으면 ${pct(G.generationSkipSurchargeMinorOver2B, 0)}).`,
        `증여받은 날이 속한 달의 말일부터 3개월 안에 신고하면 산출세액의 ${pct(G.voluntaryFilingCreditRate, 0)}를 빼 줍니다(신고세액공제).`
      ],
      laws: [
        L("상속세 및 증여세법", "제53조", "증여재산 공제(10년 합산)", "gift-tax"),
        L("상속세 및 증여세법", "제53조의2", "혼인·출산 증여재산 공제", "gift-tax"),
        L("상속세 및 증여세법", "제55조", "과세표준과 과세최저한(50만 원)", "gift-tax"),
        L("상속세 및 증여세법", "제56조", "증여세 세율", "gift-tax"),
        L("상속세 및 증여세법", "제57조", "직계비속 증여 할증과세", "gift-tax"),
        L("상속세 및 증여세법", "제68조", "증여세 과세표준 신고(3개월)", "gift-tax"),
        L("상속세 및 증여세법", "제69조", "신고세액 공제(3%)", "gift-tax")
      ],
      example() {
        const r = Calc.calcGiftTax(100000000, "adultChild", DATA);
        return {
          caption: "부모가 성년 자녀에게 현금 1억 원을 처음 증여하는 경우",
          rows: [
            ["증여재산", won(r.gift)],
            ["증여재산공제 (성년 자녀)", `− ${won(r.deductionApplied)}`],
            ["과세표준", won(r.taxBase)],
            [`산출세액 (${pct(r.bracketRate, 0)} 구간)`, won(r.calculatedTax)],
            ["신고세액공제 3%", `− ${won(r.voluntaryCredit)}`],
            ["납부할 증여세", won(r.finalTax)]
          ],
          note: "같은 자녀가 10년 안에 다시 받으면 이번에 쓴 5,000만 원 공제는 다시 쓸 수 없고, 앞선 증여액과 합산해 세율 구간을 정합니다."
        };
      }
    },

    "/year-end-tax/": {
      title: "연말정산 환급액은 이렇게 계산합니다",
      steps: [
        "총급여(비과세 제외)에서 근로소득공제를 빼면 근로소득금액입니다.",
        "근로소득금액에서 인적공제(1명당 150만 원), 국민연금·건강보험·고용보험료, 신용카드 등 사용액 공제 같은 소득공제를 빼면 과세표준입니다.",
        "과세표준에 기본세율(6%~45%, 8단계)을 곱하면 산출세액입니다.",
        "산출세액에서 근로소득세액공제, 자녀세액공제, 연금계좌·월세 세액공제, 의료비·교육비·기부금 세액공제(또는 표준세액공제 13만 원)를 빼면 결정세액입니다. 여기에 지방소득세 10%가 붙습니다.",
        "결정세액(지방소득세 포함)보다 1년 동안 월급에서 미리 뗀 세금이 많으면 그 차이를 돌려받고, 적으면 2월 급여에서 더 냅니다."
      ],
      laws: [
        L("소득세법", "제47조", "근로소득공제", "income-tax"),
        L("소득세법", "제50조", "기본공제(1명당 150만 원)", "income-tax"),
        L("소득세법", "제55조", "기본세율 6~45%", "income-tax"),
        L("소득세법", "제59조", "근로소득세액공제", "income-tax"),
        L("소득세법", "제59조의4", "특별세액공제(의료비·교육비·기부금)", "income-tax"),
        L("조세특례제한법", "제126조의2", "신용카드 등 사용금액 소득공제", "tax-special"),
        L("소득세법", "제137조", "근로소득세액의 연말정산", "income-tax")
      ],
      example() {
        const r = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, creditCard: 12000000, debitCash: 6000000, pensionIrp: 3000000 });
        return {
          caption: "총급여 5,000만 원 · 본인 1명 · 신용카드 1,200만 원 · 체크카드·현금 600만 원 · 연금저축 300만 원",
          rows: [
            ["근로소득공제", `− ${won(r.earnedDeduction)}`],
            ["근로소득금액", won(r.earnedIncome)],
            ["소득공제 합계 (인적·보험료·카드)", `− ${won(r.totalIncomeDeduction)}`],
            ["과세표준", won(r.taxBase)],
            [`산출세액 (최고 ${pct(r.marginalRate, 0)} 구간)`, won(r.calculatedTax)],
            ["세액공제 합계 (근로소득·연금계좌)", `− ${won(r.totalTaxCredit)}`],
            ["결정세액 + 지방소득세", won(r.determinedTotalTax)],
            ["1년간 미리 낸 세금 (추정)", won(r.prepaidTax)],
            [r.refundAmount >= 0 ? "예상 환급액" : "예상 추가 납부액", won(Math.abs(r.refundAmount))]
          ],
          note: "미리 낸 세금은 간이세액표(본인 1명, 100%)로 추정한 값입니다. 실제 환급액은 회사가 매달 뗀 금액과 홈택스 간소화 자료로 확정됩니다."
        };
      }
    },

    "/couple-tax/": {
      title: "맞벌이 부부 공제 배분은 이렇게 계산합니다",
      steps: [
        "부부는 각자 따로 연말정산하므로, 같은 공제라도 누구 쪽에 넣느냐에 따라 두 사람 세금의 합이 달라집니다.",
        "자녀·부모 같은 부양가족의 기본공제와 자녀세액공제는 한 사람만 받을 수 있고, 교육비도 그 가족을 기본공제로 올린 사람만 공제받습니다.",
        "신용카드 공제는 카드 명의자 본인 사용분 기준이고, 총급여의 25%를 넘게 써야 시작되므로 대체로 급여가 낮은 쪽에 모을 때 문턱을 넘기 쉽습니다.",
        "의료비는 총급여의 3%를 넘는 금액부터 공제되므로 급여가 낮은 쪽이 유리한 경우가 많지만, 세율 구간이 다르면 반대가 될 수 있습니다.",
        "계산기는 부양가족·의료비·교육비·카드를 누구에게 넣을지 가능한 조합을 모두 계산해 두 사람 결정세액 합계가 가장 작은 조합을 보여 줍니다."
      ],
      laws: [
        L("소득세법", "제50조", "기본공제(부양가족 중복 불가)", "income-tax"),
        L("소득세법", "제59조의2", "자녀세액공제", "income-tax"),
        L("소득세법", "제59조의4", "의료비·교육비 세액공제", "income-tax"),
        L("조세특례제한법", "제126조의2", "신용카드 등 사용금액 소득공제", "tax-special")
      ],
      example() {
        const r = Calc.calcCoupleTax({ husbandGross: 70000000, wifeGross: 50000000, children: 1, sharedMedical: 3000000, sharedCard: 10000000 });
        return {
          caption: "남편 총급여 7,000만 원 · 아내 5,000만 원 · 자녀 1명 · 의료비 300만 원 · 생활비 카드 1,000만 원",
          rows: [
            ["가장 유리한 배분: 두 사람 세금 합계", won(r.best.totalTax)],
            ["가장 불리한 배분: 두 사람 세금 합계", won(r.worst.totalTax)],
            ["배분만 바꿔서 줄어드는 세금", won(r.maxSavings)]
          ],
          note: "부양가족 수와 의료비 규모가 커질수록 배분에 따른 차이도 커집니다."
        };
      }
    },

    "/business-tax/": {
      title: "개인사업자·프리랜서 종합소득세는 이렇게 계산합니다",
      steps: [
        "1년 매출(총수입금액)에서 필요경비를 빼면 사업소득금액입니다. 장부를 쓰면 실제 경비를, 장부가 없으면 국세청이 업종별로 정한 단순경비율·기준경비율로 경비를 추산합니다.",
        "사업소득금액에서 인적공제, 노란우산공제 등 종합소득공제를 빼면 과세표준입니다.",
        "과세표준에 기본세율(6%~45%)을 곱하면 산출세액이고, 표준세액공제(7만 원) 등을 빼면 결정세액, 여기에 지방소득세 10%가 붙습니다.",
        "1년 동안 3.3%로 미리 떼인 세금과 중간예납 세액을 빼고 남은 금액을 5월에 냅니다. 미리 낸 세금이 더 많으면 돌려받습니다."
      ],
      laws: [
        L("소득세법", "제19조", "사업소득", "income-tax"),
        L("소득세법", "제27조", "사업소득의 필요경비", "income-tax"),
        L("소득세법", "제80조", "결정과 경정(추계: 경비율)", "income-tax"),
        L("소득세법", "제55조", "기본세율", "income-tax"),
        L("조세특례제한법", "제86조의3", "소기업·소상공인 공제부금(노란우산) 소득공제", "tax-special"),
        L("소득세법", "제70조", "종합소득 과세표준 확정신고(5월)", "income-tax")
      ],
      example() {
        const r = Calc.calcBusinessIncomeTax({ revenue: 50000000, expenseMode: "simple", expenseRate: 64.1, dependents: 1, autoPrepaid33: true });
        return {
          caption: "3.3%를 떼고 받은 프리랜서 수입 5,000만 원 · 단순경비율 64.1% 가정 · 본인 1명",
          rows: [
            ["필요경비 (64.1%)", `− ${won(r.recognizedExpenses)}`],
            ["사업소득금액", won(r.businessIncome)],
            ["과세표준", won(r.taxBase)],
            [`산출세액 (최고 ${pct(r.marginalRate, 0)} 구간)`, won(r.calculatedTax)],
            ["결정세액 + 지방소득세", won(r.totalTax)],
            ["미리 낸 3.3%", `− ${won(r.prepaidTax)}`],
            [r.balanceDue >= 0 ? "5월에 더 낼 세금" : "5월에 돌려받을 세금", won(Math.abs(r.balanceDue))]
          ],
          note: "가정: 경비율은 업종 코드와 직전 연도 수입에 따라 달라집니다. 실제 경비율은 홈택스 '기준·단순경비율 조회'에서 확인하세요."
        };
      }
    },

    "/inheritance-tax/": {
      title: "상속세는 이렇게 계산합니다",
      steps: [
        "상속재산에서 채무와 장례비용(500만~1,500만 원)을 빼고, 돌아가시기 전 10년(상속인 외에게는 5년) 안에 증여한 재산을 더하면 상속세 과세가액입니다.",
        "과세가액에서 상속공제를 뺍니다. 일괄공제 5억 원(또는 기초공제 2억 원 + 인적공제 중 큰 쪽), 배우자가 있으면 배우자 상속공제 최소 5억~최대 30억 원, 금융재산 상속공제 등이며, 공제 합계에는 한도가 있습니다.",
        "과세표준에 10%~50% 5단계 누진세율을 곱하면 산출세액입니다.",
        "상속개시일이 속한 달의 말일부터 6개월 안에 신고하면 산출세액의 3%를 빼 줍니다."
      ],
      laws: [
        L("상속세 및 증여세법", "제13조", "상속세 과세가액(사전증여 합산)", "gift-tax"),
        L("상속세 및 증여세법", "제14조", "공과금·장례비용·채무 공제", "gift-tax"),
        L("상속세 및 증여세법", "제19조", "배우자 상속공제", "gift-tax"),
        L("상속세 및 증여세법", "제21조", "일괄공제(5억 원)", "gift-tax"),
        L("상속세 및 증여세법", "제22조", "금융재산 상속공제", "gift-tax"),
        L("상속세 및 증여세법", "제24조", "공제 적용의 한도", "gift-tax"),
        L("상속세 및 증여세법", "제26조", "상속세 세율", "gift-tax"),
        L("상속세 및 증여세법", "제67조", "상속세 과세표준 신고(6개월)", "gift-tax")
      ],
      example() {
        const r = Calc.calcInheritanceTax({ grossEstate: 1500000000, hasSpouse: true, children: 2 });
        return {
          caption: "상속재산 15억 원 · 배우자와 자녀 2명 · 채무 없음 · 사전증여 없음",
          rows: [
            ["과세가액 (장례비 500만 원 차감)", won(r.taxableValue)],
            ["일괄공제", `− ${won(r.lumpSumOrItem)}`],
            ["배우자 상속공제 (최소 금액 가정)", `− ${won(r.spouseDeduction)}`],
            ["과세표준", won(r.taxBase)],
            [`산출세액 (${pct(r.marginalRate, 0)} 구간)`, won(r.calculatedTax)],
            ["신고세액공제 3%", `− ${won(r.voluntaryCredit)}`],
            ["납부할 상속세", won(r.finalTax)]
          ],
          note: "가정: 배우자가 실제로 받는 몫이 5억 원 이하라고 보고 배우자 공제를 최소 금액으로 넣었습니다. 배우자가 법정상속분 안에서 더 많이 받으면 공제가 커져 세금이 줄어듭니다."
        };
      }
    },

    "/transfer-tax/": {
      title: "부동산 양도소득세는 이렇게 계산합니다",
      steps: [
        "양도차익 = 판 가격 − 산 가격 − 필요경비(취득세, 중개수수료, 자본적 지출 등)입니다.",
        "1세대 1주택(2년 이상 보유, 취득 당시 조정대상지역이면 2년 거주)은 판 가격 12억 원까지 비과세이고, 12억 원을 넘으면 (판 가격 − 12억) ÷ 판 가격 비율만큼만 과세합니다.",
        "3년 이상 보유하면 장기보유특별공제를 뺍니다. 1세대 1주택은 보유 1년당 4%와 거주 1년당 4%를 합쳐 최대 80%, 그 밖에는 1년당 2%로 최대 30%입니다(다주택 중과 시 배제).",
        "양도소득금액에서 기본공제 250만 원을 빼 과세표준을 구하고 기본세율(6%~45%)을 곱합니다. 1년 미만 보유는 70%, 2년 미만은 60%이며 다주택 중과가 적용되면 세율이 더 높아집니다.",
        "지방소득세(양도세의 10%)를 더하고, 양도일이 속한 달의 말일부터 2개월 안에 예정신고합니다."
      ],
      laws: [
        L("소득세법", "제89조", "비과세 양도소득(1세대 1주택)", "income-tax"),
        L("소득세법", "제95조", "양도소득금액과 장기보유특별공제", "income-tax"),
        L("소득세법", "제97조", "양도소득의 필요경비 계산", "income-tax"),
        L("소득세법", "제103조", "양도소득 기본공제", "income-tax"),
        L("소득세법", "제104조", "양도소득세의 세율(단기·중과)", "income-tax"),
        L("소득세법", "제105조", "양도소득과세표준 예정신고", "income-tax")
      ],
      example() {
        const r = Calc.calcPropertyTransferTax({ buyPrice: 800000000, sellPrice: 1500000000, holdYears: 5, resideYears: 5, isOneHome: true });
        return {
          caption: "8억 원에 사서 5년 보유·거주한 1세대 1주택을 15억 원에 파는 경우 (필요경비 0원 가정)",
          rows: [
            ["전체 양도차익", won(r.totalGain)],
            ["12억 원 초과분 비율만 과세", won(r.taxableGain)],
            [`장기보유특별공제 (${pct(r.ltDeductionRate, 0)})`, `− ${won(r.ltDeduction)}`],
            ["기본공제", `− ${won(r.basicDeduction)}`],
            ["과세표준", won(r.taxBase)],
            ["양도소득세", won(r.transferTax)],
            ["지방소득세", won(r.localTax)],
            ["납부할 세금 합계", won(r.totalTax)]
          ],
          note: `차익 ${won(r.totalGain)}에 대한 세금은 ${won(r.totalTax)}입니다. 12억 원까지 비과세와 장기보유특별공제의 효과가 크고, 같은 집이라도 2주택 상태에서 팔면 세금이 크게 달라집니다.`
        };
      }
    },

    "/vat/": {
      title: "부가가치세는 이렇게 계산합니다",
      steps: [
        "일반과세자: 납부세액 = 매출세액(공급가액 × 10%) − 매입세액(세금계산서·카드영수증 등으로 받은 부가세)입니다.",
        "음식점·소매업처럼 카드 매출이 있는 개인사업자는 카드·현금영수증 매출의 1.3%(연 1,000만 원 한도)를 납부세액에서 더 빼 줍니다. 이 공제로 환급이 생기지는 않습니다.",
        "간이과세자: 납부세액 = 공급대가 × 업종별 부가가치율 × 10% − 매입 공급대가의 0.5% 등 공제입니다. 연 공급대가 4,800만 원 미만이면 납부 의무가 면제됩니다.",
        "개인 일반과세자는 1월(7~12월분)과 7월(1~6월분)에, 간이과세자는 1월에 1년분을 신고합니다."
      ],
      laws: [
        L("부가가치세법", "제30조", "세율(10%)", null),
        L("부가가치세법", "제37조", "납부세액 등의 계산", null),
        L("부가가치세법", "제38조", "공제하는 매입세액", null),
        L("부가가치세법", "제46조", "신용카드 등의 사용에 따른 세액공제", null),
        L("부가가치세법", "제63조", "간이과세자의 과세표준과 세액", null),
        L("부가가치세법", "제69조", "간이과세자의 납부의무 면제", null)
      ],
      example() {
        const r = Calc.calcVat({ mode: "general", sales: 60000000, purchases: 20000000 });
        return {
          caption: "일반과세자 · 반기 매출 공급가액 6,000만 원 · 매입 공급가액 2,000만 원 · 카드 매출 없음",
          rows: [
            ["매출세액 (6,000만 × 10%)", won(r.salesVat)],
            ["매입세액 (2,000만 × 10%)", `− ${won(r.purchaseVat)}`],
            ["납부할 부가가치세", won(r.payableVat)]
          ],
          note: "매입세액은 세금계산서·신용카드 매출전표 등 적격증빙이 있어야 공제됩니다. 사업과 관련 없는 지출과 접대비 관련 매입세액은 공제되지 않습니다."
        };
      }
    },

    "/financial-tax/": {
      title: "금융소득종합과세는 이렇게 계산합니다",
      steps: [
        "이자와 배당을 받을 때 15.4%(소득세 14% + 지방소득세 1.4%)가 원천징수됩니다.",
        "1년 이자·배당 합계가 2,000만 원 이하면 원천징수로 끝납니다(분리과세).",
        "2,000만 원을 넘으면 넘은 금액을 근로·사업소득 등 다른 종합소득과 합쳐 기본세율로 다시 계산합니다. 국내 법인 배당은 10%를 더해(배당가산) 계산한 뒤 그만큼 배당세액공제를 해 줍니다.",
        "세액은 종합과세로 계산한 금액과 전액 14%로 분리과세했다고 본 금액 중 큰 쪽으로 정하고(비교과세), 이미 원천징수된 세금을 빼고 5월에 더 냅니다."
      ],
      laws: [
        L("소득세법", "제14조", "과세표준 계산(2,000만 원 이하 분리과세)", "income-tax"),
        L("소득세법", "제17조", "배당소득과 배당가산(Gross-up)", "income-tax"),
        L("소득세법", "제56조", "배당세액공제", "income-tax"),
        L("소득세법", "제62조", "이자소득 등 종합과세 시 세액 계산 특례(비교과세)", "income-tax"),
        L("소득세법", "제129조", "원천징수세율(이자·배당 14%)", "income-tax")
      ],
      example() {
        const r = Calc.calcFinancialTax({ interest: 20000000, dividend: 10000000, otherIncome: 50000000 });
        return {
          caption: "이자 2,000만 원 + 국내 배당 1,000만 원 · 다른 종합소득 과세표준 5,000만 원",
          rows: [
            ["금융소득 합계", won(r.totalFinancial)],
            ["이미 원천징수된 세금 (15.4%)", won(r.withheldTotal)],
            ["2,000만 원 초과분 (종합과세 대상)", won(r.excessFinancial)],
            ["5월에 더 낼 세금 (지방세 포함)", won(r.additionalTotal)],
            ["금융소득 관련 세금 합계", won(r.totalFinancialTax)]
          ],
          note: "추가 세금 외에도 금융소득이 2,000만 원을 넘으면 피부양자 자격이나 지역 건강보험료에 영향을 줄 수 있습니다."
        };
      }
    },

    "/car-tax/": {
      title: "자동차세와 차량 취득세는 이렇게 계산합니다",
      steps: [
        "비영업용 승용차 자동차세 = 배기량(cc) × cc당 세액입니다. cc당 세액은 1,000cc 이하 80원, 1,600cc 이하 140원, 1,600cc 초과 200원입니다.",
        "차를 산 지 3년째부터 매년 5%씩 줄어 최대 50%까지 경감됩니다. 여기에 지방교육세(자동차세의 30%)가 붙습니다.",
        "전기·수소차는 배기량 대신 연 10만 원 정액(지방교육세 별도)이고, 비영업용 11인승 이상 승합차는 연 65,000원 정액이며 지방교육세가 없습니다.",
        "1년 치를 미리 내면(연납) 남은 기간분 세액에서 공제해 줍니다. 1월에 내면 할인 폭이 가장 크고, 3월·6월·9월로 갈수록 줄어듭니다.",
        "차량 취득세는 비영업용 승용차 7%(경차 4%)이며, 신차는 부가세를 뺀 공급가액, 중고차는 매매가 기준으로 계산합니다."
      ],
      laws: [
        L("지방세법", "제127조", "자동차세 과세표준과 세율", "local-tax"),
        L("지방세법", "제128조", "자동차세 납기와 연세액 일시납부", "local-tax"),
        L("지방세법", "제12조", "부동산 외 취득의 세율(차량)", "local-tax"),
        L("지방세법", "제151조", "지방교육세 과세표준과 세율", "local-tax")
      ],
      example() {
        const r = Calc.calcCarTax({ carType: "passenger", cc: 2000, carAge: 1, prepayMonth: 1, carPrice: 30000000 });
        return {
          caption: "2,000cc 승용 신차(차량가 3,000만 원) · 첫해 · 1월 연납",
          rows: [
            ["자동차세 (2,000cc × 200원)", won(r.discountedBase)],
            ["지방교육세 (30%)", won(r.localEduTax)],
            ["연간 자동차세 합계", won(r.annualCarTax)],
            [`1월 연납 공제 (실효 ${pct(r.prepayRate, 2)})`, `− ${won(r.prepayDiscount)}`],
            ["1월 연납 시 납부액", won(r.finalCarTax)],
            ["취득세 과세표준 (3,000만 ÷ 1.1)", won(r.acqTaxBase)],
            ["차량 취득세 (7%)", won(r.finalAcqTax)]
          ],
          note: "3년째부터는 자동차세가 매년 5%씩 줄어드므로 같은 차라도 연식에 따라 연납 금액이 달라집니다."
        };
      }
    },

    "/other-income/": {
      title: "기타소득세 8.8%는 이렇게 계산합니다",
      steps: [
        "강연료, 원고료, 심사·자문료처럼 일시적으로 받는 기타소득은 지급액의 60%를 필요경비로 인정합니다(실제 경비가 더 크면 그 금액).",
        "기타소득금액 = 지급액 − 필요경비이고, 여기에 20%를 곱한 소득세와 그 10%인 지방소득세를 원천징수합니다. 지급액 기준으로 보면 8.8%입니다.",
        "한 건의 기타소득금액이 5만 원 이하(60% 경비 기준 지급액 125,000원 이하)면 세금을 떼지 않습니다(과세최저한).",
        "1년 기타소득금액이 300만 원 이하면 원천징수로 끝낼지, 다른 소득과 합쳐 5월에 종합과세할지 고를 수 있습니다."
      ],
      laws: [
        L("소득세법", "제21조", "기타소득", "income-tax"),
        L("소득세법", "제37조", "기타소득의 필요경비 계산", "income-tax"),
        L("소득세법", "제84조", "기타소득의 과세최저한(5만 원)", "income-tax"),
        L("소득세법", "제129조", "원천징수세율(기타소득 20%)", "income-tax"),
        L("소득세법", "제14조", "300만 원 이하 분리과세 선택", "income-tax")
      ],
      example() {
        const r = Calc.calcOtherIncomeTax({ gross: 1000000 });
        return {
          caption: "강연료 100만 원을 받는 경우 (필요경비 60%)",
          rows: [
            ["지급액", won(r.gross)],
            ["필요경비 60%", `− ${won(r.expenseAmount)}`],
            ["기타소득금액", won(r.otherIncome)],
            ["소득세 20%", won(r.incomeTax)],
            ["지방소득세", won(r.localTax)],
            ["실제 입금액", won(r.net)]
          ],
          note: "같은 일을 반복적으로 해서 받는 돈이면 기타소득이 아니라 사업소득(3.3%)으로 처리됩니다."
        };
      }
    },

    "/holding-tax/": {
      title: "보유세(재산세·종합부동산세)는 이렇게 계산합니다",
      steps: [
        "보유세는 매년 6월 1일에 집을 가진 사람에게 매깁니다. 재산세는 7월·9월, 종합부동산세는 12월에 냅니다.",
        "재산세 과세표준 = 공시가격 × 공정시장가액비율입니다. 1세대 1주택은 공시가격에 따라 43~45%, 그 외는 60%입니다.",
        "과세표준에 누진세율(0.1%~0.4%, 1세대 1주택 공시가격 9억 원 이하는 특례세율)을 곱하고, 도시지역분과 지방교육세(재산세의 20%)를 더합니다.",
        "종합부동산세 과세표준 = (주택 공시가격 합계 − 9억 원, 1세대 1주택은 12억 원) × 60%입니다. 세율을 곱한 뒤 같은 부분에 낸 재산세를 빼고, 1세대 1주택 고령자·장기보유 공제(합계 최대 80%)를 적용한 다음 농어촌특별세 20%를 더합니다."
      ],
      laws: [
        L("지방세법", "제110조", "재산세 과세표준(공정시장가액비율)", "local-tax"),
        L("지방세법", "제111조", "재산세 세율", "local-tax"),
        L("지방세법", "제111조의2", "1세대 1주택 세율 특례", "local-tax"),
        L("지방세법", "제112조", "재산세 도시지역분", "local-tax"),
        L("종합부동산세법", "제8조", "주택분 과세표준(9억·12억 공제)", null),
        L("종합부동산세법", "제9조", "세율과 세액(고령자·장기보유 공제)", null),
        L("농어촌특별세법", "제5조", "농어촌특별세 세율", "rural-special-tax")
      ],
      example() {
        const r = Calc.calcHoldingTax({ officialPrice: 1500000000, isOneHome: true, ownerAge: 50, holdYears: 5 });
        return {
          caption: "1세대 1주택 · 공시가격 15억 원 · 소유자 50세 · 5년 보유",
          rows: [
            [`재산세 과세표준 (× ${pct(r.propRatio, 0)})`, won(r.propBase)],
            ["재산세 + 도시지역분 + 지방교육세", won(r.totalPropertyTax)],
            ["종부세 과세표준 ((15억 − 12억) × 60%)", won(r.jongbuBase)],
            [`종부세 (장기보유 공제 ${pct(r.creditRate, 0)} 반영) + 농어촌특별세`, won(r.totalJongbuTax)],
            ["연간 보유세 합계", won(r.totalHoldingTax)]
          ],
          note: "60세 이상이면 고령자 공제가 더해져 종부세가 더 줄어듭니다. 공시가격은 매년 바뀌므로 올해 공시가격으로 다시 계산하세요."
        };
      }
    },

    "/eitc/": {
      title: "근로장려금·자녀장려금은 이렇게 계산합니다",
      steps: [
        "가구 유형을 정합니다: 배우자·부양자녀·70세 이상 부모가 없으면 단독, 있으면 홑벌이, 배우자도 연 300만 원 이상 벌면 맞벌이 가구입니다.",
        "부부 합산 총소득이 단독 2,200만 원, 홑벌이 3,200만 원, 맞벌이 4,400만 원 미만이고, 6월 1일 기준 가구원 재산 합계가 2억 4천만 원 미만이어야 합니다.",
        "총급여액 등에 따라 장려금이 늘어나는 구간, 최대액이 유지되는 구간, 줄어드는 구간으로 나눠 산식으로 계산합니다. 재산이 1억 7천만 원 이상이면 50%만 받습니다.",
        "자녀장려금은 18세 미만 부양자녀가 있고 총소득 7,000만 원 미만인 홑벌이·맞벌이 가구가 받으며, 자녀 1명당 최대 100만 원입니다.",
        "계산된 근로장려금이 1만 5천 원 미만이면 지급하지 않습니다. 정기 신청은 매년 5월입니다."
      ],
      laws: [
        L("조세특례제한법", "제100조의3", "근로장려금 신청자격", "tax-special"),
        L("조세특례제한법", "제100조의5", "근로장려금의 산정", "tax-special"),
        L("조세특례제한법", "제100조의6", "근로장려금의 신청", "tax-special"),
        L("조세특례제한법", "제100조의28", "자녀장려금 신청자격", "tax-special"),
        L("조세특례제한법", "제100조의29", "자녀장려금의 산정", "tax-special")
      ],
      example() {
        const r = Calc.calcEitc({ household: "single", income: 12000000, assets: 50000000 });
        return {
          caption: "단독 가구 · 근로소득(총급여) 1,200만 원 · 재산 5,000만 원",
          rows: [
            ["소득 기준 (단독)", `${won(r.maxIncomeLimit)} 미만`],
            ["재산 요건", r.assetEligible ? "충족 (2억 4천만 원 미만)" : "미충족"],
            ["예상 근로장려금", won(r.eitc)]
          ],
          note: "실제 지급액은 국세청이 확정한 소득·재산 자료로 정해지며, 반기 신청 시 일부를 먼저 받고 나머지를 정산합니다."
        };
      }
    },

    /* ── 연말정산 주제형 페이지 ── */
    "/year-end-tax/card-deduction/": {
      title: "신용카드 소득공제는 이렇게 계산합니다",
      steps: [
        "1년 카드·현금영수증 사용액 중 총급여의 25%까지는 공제가 없습니다. 이 문턱은 공제율이 낮은 신용카드 사용분부터 채운다고 보고 계산합니다.",
        "문턱을 넘은 금액에 결제 수단별 공제율을 곱합니다: 신용카드 15%, 체크카드·현금영수증 30%, 전통시장·대중교통 40%입니다.",
        "기본 한도는 총급여 7,000만 원 이하 300만 원, 초과 250만 원이고, 전통시장·대중교통 등은 별도 추가 한도가 있습니다.",
        "소득공제라서 줄어드는 세금은 공제액 × 본인 세율 구간(지방소득세 포함 6.6%~49.5%)입니다."
      ],
      laws: [
        L("조세특례제한법", "제126조의2", "신용카드 등 사용금액 소득공제", "tax-special")
      ],
      example() {
        const base = { gross: 50000000, dependents: 1 };
        const d = yearEndDiff(base, { creditCard: 12000000, debitCash: 6000000 });
        return {
          caption: "총급여 5,000만 원(문턱 1,250만 원) · 신용카드 1,200만 원 + 체크카드 600만 원",
          rows: [
            ["문턱을 채우는 금액", "신용카드 1,200만 원 + 체크카드 50만 원"],
            ["공제 대상 체크카드 사용분", "550만 원 × 30%"],
            ["카드 소득공제액", won(d.withIt.cardDeduction)],
            ["줄어드는 세금 (지방소득세 포함)", won(d.saved)]
          ],
          note: "같은 1,800만 원을 써도 신용카드로만 쓰면 문턱 위 550만 원에 15%만 적용돼 공제액이 절반이 됩니다."
        };
      }
    },

    "/year-end-tax/pension-irp/": {
      title: "연금저축·IRP 세액공제는 이렇게 계산합니다",
      steps: [
        "연금저축은 연 600만 원, 연금저축과 IRP를 합쳐 연 900만 원까지 납입액이 공제 대상입니다.",
        "세액공제율은 총급여 5,500만 원 이하 15%(지방소득세 포함 16.5%), 초과 12%(13.2%)입니다.",
        "세액공제라서 세율 구간과 관계없이 납입액 × 공제율만큼 결정세액이 줄어듭니다. 다만 결정세액이 0원이 되면 더 돌려받지 않습니다.",
        "공제받은 납입금과 운용수익은 55세 이후 연금으로 받을 때 연금소득세(3.3%~5.5%)로 과세되고, 중도 해지하면 16.5% 기타소득세를 냅니다."
      ],
      laws: [
        L("소득세법", "제59조의3", "연금계좌세액공제", "income-tax"),
        L("소득세법", "제129조", "원천징수세율(연금소득·기타소득)", "income-tax")
      ],
      example() {
        const base = { gross: 50000000, dependents: 1, creditCard: 12000000, debitCash: 6000000 };
        const d = yearEndDiff(base, { pensionIrp: 3000000 });
        const d9 = yearEndDiff(base, { pensionIrp: 9000000 });
        return {
          caption: "총급여 5,000만 원 · 본인 1명 · 카드 사용은 위 예시와 동일",
          rows: [
            ["300만 원 납입 · 연금계좌 세액공제", won(d.withIt.pensionCredit)],
            ["300만 원 납입 · 줄어드는 세금 (지방세 포함)", won(d.saved)],
            ["900만 원 납입 · 줄어드는 세금 (지방세 포함)", won(d9.saved)]
          ],
          note: "900만 원을 넣어도 결정세액보다 많이 돌려받을 수는 없으므로, 본인 결정세액을 먼저 확인하고 납입액을 정하는 것이 좋습니다."
        };
      }
    },

    "/year-end-tax/monthly-rent/": {
      title: "월세 세액공제는 이렇게 계산합니다",
      steps: [
        "12월 31일 기준 무주택 세대의 세대주(요건을 갖춘 세대원 포함)이고, 총급여 8,000만 원 이하(종합소득금액 7,000만 원 이하)여야 합니다.",
        "전용 85㎡ 이하이거나 기준시가 4억 원 이하인 주택(오피스텔·고시원 포함)이어야 하고, 임대차계약서 주소지에 주민등록이 되어 있어야 합니다.",
        "세액공제액 = 1년 월세 지급액(2026년 귀속 연 1,000만 원 한도) × 공제율입니다. 공제율은 총급여 5,500만 원 이하 17%, 초과 15%입니다.",
        "집주인 동의는 필요 없고, 계약서와 계좌이체 내역으로 회사 연말정산이나 5월 종합소득세 신고 때 신청할 수 있습니다."
      ],
      laws: [
        L("조세특례제한법", "제95조의2", "월세액에 대한 세액공제", "tax-special")
      ],
      example() {
        const base = { gross: 50000000, dependents: 1, creditCard: 12000000, debitCash: 6000000 };
        const d = yearEndDiff(base, { monthlyRentAnnual: 7200000 });
        return {
          caption: "총급여 5,000만 원 · 월세 60만 원 × 12개월 = 720만 원",
          rows: [
            ["공제율 (총급여 5,500만 원 이하)", "17%"],
            ["월세 세액공제액", won(d.withIt.rentCredit)],
            ["줄어드는 세금 (지방소득세 포함)", won(d.saved)]
          ],
          note: "결정세액이 공제액보다 적으면 결정세액만큼만 줄어듭니다. 2027년 귀속부터 적용될 한도 상향은 이 계산에 넣지 않았습니다."
        };
      }
    },

    "/year-end-tax/child-credit/": {
      title: "자녀세액공제는 이렇게 계산합니다",
      steps: [
        "기본공제 대상 자녀(입양자·위탁아동·손자녀 포함) 중 나이 기준을 넘는 자녀 수에 따라 세액공제를 받습니다. 아동수당 대상 확대에 맞춰 나이 기준이 2026년 귀속 9세 이상(2017년생은 제외), 2027년 10세 이상처럼 해마다 한 살씩 올라갑니다.",
        "2026년 귀속 기준 1명 25만 원, 2명 55만 원, 3명 이상은 55만 원에 2명을 넘는 1명마다 40만 원을 더합니다.",
        "그해 아이를 낳거나 입양했다면 첫째 30만 원, 둘째 50만 원, 셋째 이상 70만 원의 출산·입양 공제를 따로 받습니다.",
        "맞벌이라면 자녀 기본공제를 받는 쪽만 자녀세액공제를 받을 수 있으므로 누구에게 올릴지 미리 비교해 보세요."
      ],
      laws: [
        L("소득세법", "제59조의2", "자녀세액공제(나이 기준은 법률 제21548호 부칙 제2조)", "income-tax"),
        L("소득세법", "제50조", "기본공제(부양가족)", "income-tax")
      ],
      example() {
        const rows = [1, 2, 3].map((n) => {
          const r = Calc.calcYearEndTax({ gross: 60000000, dependents: 1 + n, children: n });
          return [`공제 대상 자녀 ${n}명 · 자녀세액공제`, won(r.childTaxCredit)];
        });
        return {
          caption: "총급여 6,000만 원 · 자녀 수별 자녀세액공제 (출산·입양 공제 제외)",
          rows,
          note: "자녀세액공제와 별도로 자녀 1명당 기본공제 150만 원(소득공제)도 함께 받습니다."
        };
      }
    },

    "/year-end-tax/medical-deduction/": {
      title: "의료비 세액공제는 이렇게 계산합니다",
      steps: [
        "1년 의료비 중 총급여의 3%를 넘는 금액부터 공제 대상입니다.",
        "공제율은 15%이고, 난임시술비는 30%, 미숙아·선천성이상아 의료비는 20%입니다.",
        "본인, 65세 이상, 장애인, 6세 이하 자녀 등을 위한 의료비는 한도가 없고, 그 밖의 부양가족 의료비는 연 700만 원까지입니다.",
        "의료비는 나이·소득 요건과 관계없이 생계를 같이하는 가족을 위해 쓴 금액을 공제받을 수 있습니다. 실손보험금으로 돌려받은 금액은 빼야 합니다."
      ],
      laws: [
        L("소득세법", "제59조의4", "특별세액공제(의료비, 제2항)", "income-tax")
      ],
      example() {
        const base = { gross: 50000000, dependents: 1, creditCard: 12000000, debitCash: 6000000 };
        const d = yearEndDiff(base, { medical: 4000000 });
        return {
          caption: "총급여 5,000만 원(문턱 150만 원) · 본인 의료비 400만 원",
          rows: [
            ["공제 대상 의료비 (400만 − 150만)", "250만 원"],
            ["의료비 세액공제 (15%)", won(d.withIt.medicalCredit)],
            ["줄어드는 세금 (지방소득세 포함)", won(d.saved)]
          ],
          note: "맞벌이라면 의료비 문턱(총급여 3%)이 낮은 쪽, 즉 급여가 적은 배우자가 공제받는 편이 유리한 경우가 많습니다."
        };
      }
    },

    "/year-end-tax/education-deduction/": {
      title: "교육비 세액공제는 이렇게 계산합니다",
      steps: [
        "교육비 세액공제율은 15%(지방소득세 포함 16.5%)입니다.",
        "본인 교육비(대학원 포함)는 한도가 없고, 취학 전 아동·초중고생은 1명당 연 300만 원, 대학생은 1명당 연 900만 원까지입니다.",
        "학원비는 취학 전 아동 학원비와, 2026년 귀속부터 추가된 초등 1·2학년(만 9세 미만) 예체능 학원비가 1명당 300만 원 한도 안에서 공제됩니다.",
        "중·고생 교복 구입비(연 50만 원)와 현장체험학습비(연 30만 원)도 같은 한도 안에 들어가고, 학자금 대출 원리금 상환액은 본인 교육비로 공제받습니다."
      ],
      laws: [
        L("소득세법", "제59조의4", "특별세액공제(교육비, 제3항)", "income-tax")
      ],
      example() {
        const base = { gross: 60000000, dependents: 3, children: 2 };
        const d = yearEndDiff(base, { education: 6000000 });
        return {
          caption: "총급여 6,000만 원 · 초등·중학생 자녀 2명 · 교육비 각 300만 원(합계 600만 원)",
          rows: [
            ["교육비 세액공제 (15%)", won(d.withIt.educationCredit)],
            ["줄어드는 세금 (지방소득세 포함)", won(d.saved)]
          ],
          note: "초등 3학년 이상 학원비 같은 일반 사교육비는 공제 대상이 아니므로, 학교 납입금·교복·체험학습비 위주로 영수증을 챙기세요."
        };
      }
    }
  };

  function renderLawItem(l) {
    const meta = l.key && laws[l.key];
    const eff = meta && meta.currentEffectiveDate ? ` · 현행 시행 ${fmtYmd(meta.currentEffectiveDate)}` : "";
    return `<li><a href="${escapeHtml(lawUrl(l.name, l.article))}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.name)} ${escapeHtml(l.article)}</a> — ${escapeHtml(l.what)}<span class="muted">${escapeHtml(eff)}</span></li>`;
  }

  function renderHubBasis(routePath) {
    const spec = SPECS[routePath];
    if (!spec) return "";
    let ex = null;
    try {
      ex = spec.example();
    } catch (err) {
      throw new Error(`hub-basis example failed for ${routePath}: ${err.message}`);
    }
    return `
    <section class="section-block prose-sheet" id="calc-basis" data-hub-basis="${escapeHtml(routePath)}" aria-label="계산 근거와 법령">
      <h2>${escapeHtml(spec.title)}</h2>
      <h3>계산 순서</h3>
      <ol>
        ${spec.steps.map((s) => `<li>${s}</li>`).join("\n        ")}
      </ol>
      ${ex ? `
      <h3>계산 예시</h3>
      <p>${escapeHtml(ex.caption)}</p>
      <div class="compare-table-wrap">
        <table class="compare-table basis-table">
          <thead><tr><th>항목</th><th class="num-col">금액</th></tr></thead>
          <tbody>
            ${ex.rows.map((r) => `<tr><td>${escapeHtml(r[0])}</td><td class="num-col">${escapeHtml(r[1])}</td></tr>`).join("\n            ")}
          </tbody>
        </table>
      </div>
      ${ex.note ? `<p>${escapeHtml(ex.note)}</p>` : ""}` : ""}
      <h3>근거 법령</h3>
      <ul>
        ${spec.laws.map(renderLawItem).join("\n        ")}
      </ul>
      <p class="muted" data-basis-dates>적용 연도 ${DATA.year}년 기준 · 법령 대조일 ${escapeHtml(lawCheckedAt)} (국가법령정보센터 현행 법령 출처) · 요율 데이터 갱신일 ${escapeHtml(DATA.updatedAt)} · 해설 검토일 ${CONTENT_REVIEWED_AT}. 위 예시는 이 페이지 계산기와 같은 계산식으로 만든 참고용 예상치이며, 실제 세액은 개인 조건에 따라 달라질 수 있습니다. 입력값은 서버로 보내지 않고 브라우저 안에서만 계산합니다.</p>
    </section>`;
  }

  // 페이지 HTML에 근거 섹션을 넣습니다. 자주 묻는 질문 바로 앞, 없으면 </main> 바로 앞.
  function injectHubBasis(routePath, html) {
    if (!SPECS[routePath] || html.includes("data-hub-basis=")) return html;
    const section = renderHubBasis(routePath);
    const faqMarker = '<section class="section-block" aria-label="자주 묻는 질문">';
    const idx = html.indexOf(faqMarker);
    if (idx >= 0) return html.slice(0, idx) + section + "\n    " + html.slice(idx);
    const mainEnd = html.indexOf("</main>");
    if (mainEnd >= 0) return html.slice(0, mainEnd) + section + "\n  " + html.slice(mainEnd);
    return html;
  }

  return { SPECS, renderHubBasis, injectHubBasis, CONTENT_REVIEWED_AT };
};
