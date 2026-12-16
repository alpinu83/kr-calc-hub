"use strict";

module.exports = function buildExtendedPages(ctx) {
  const {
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
  } = ctx;

  /* 10. 연말정산 환급액 계산기 */
  function buildYearEndTaxPages() {
    const buildDateStr = SITEMAP_LASTMOD || DATA.updatedAt || "2026-12-02";
    const calcDdayLabel = (isoDate) => {
      const baseMs = Date.parse(`${isoDate}T00:00:00Z`);
      const deadMs = Date.parse("2026-12-31T00:00:00Z");
      const diff = Math.round((deadMs - baseMs) / 86400000);
      if (diff > 0) return `2026 공제 마감 D-${diff} (12/31)`;
      if (diff === 0) return "2026 공제 마감 D-Day (오늘 12/31)";
      return "2026 귀속 연말정산 간소화·신고 기간";
    };
    const renderDdayBadge = () =>
      `<span class="meta-tag" id="ye-dday" data-deadline="2026-12-31">${calcDdayLabel(buildDateStr)}</span>`;

    function renderWidget(defaultGrossManwon, focusTopic = null) {
      const isCardPage = focusTopic === "card-deduction";
      const isMedicalPage = focusTopic === "medical-deduction";
      const isRentPage = focusTopic === "monthly-rent";
      const res = Calc.calcYearEndTax({
        gross: defaultGrossManwon * 10000,
        dependents: 1,
        creditCard: 1200 * 10000,
        debitCash: 600 * 10000,
        pensionIrp: 300 * 10000
      });
      const isRefund = res.refundAmount >= 0;
      const rentRateLabel = defaultGrossManwon <= 5500 ? "17%" : "15%";
      const medThresholdInit = Calc.formatWon(Math.floor(defaultGrossManwon * 10000 * 0.03));

      const cardExtraFieldsHtml = `
        <div class="field-row">
          <div class="field">
            <label for="ye-market">전통시장 사용액 <span class="field-hint">40%</span></label>
            <div class="input-wrap"><input id="ye-market" type="number" inputmode="numeric" min="0" step="50" value="0" aria-describedby="ye-card-hint" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="ye-transit">대중교통 사용액 <span class="field-hint">40%</span></label>
            <div class="input-wrap"><input id="ye-transit" type="number" inputmode="numeric" min="0" step="50" value="0" aria-describedby="ye-card-hint" /><span class="input-unit">만 원</span></div>
          </div>
        </div>
        <div class="field">
          <label for="ye-culture">문화체육 사용액 <span class="field-hint">도서·공연·영화·수영장·헬스장 · 30%</span></label>
          <div class="input-wrap"><input id="ye-culture" type="number" inputmode="numeric" min="0" step="50" value="0" aria-describedby="ye-card-hint" /><span class="input-unit">만 원</span></div>
        </div>
        <p class="calc-note detail-hint" id="ye-card-hint">${defaultGrossManwon > 7000 ? "총급여 7,000만 원 초과자는 전통시장·대중교통 40% 추가한도 최대 200만 원 적용 (문화체육 별도 30%·추가한도 제외, 일반 카드 칸에 합산)" : "기본 한도(300만~400만 원) 초과 시 전통시장·대중교통 40% + 문화체육 30% 합산 최대 300만 원 추가 공제"}</p>
      `;

      const medicalDetailFieldsHtml = `
        <div class="field-row">
          <div class="field">
            <label for="ye-medical-unlimited">본인·65세 이상·장애인·6세 이하 의료비 <span class="field-hint">한도 없음</span></label>
            <div class="input-wrap"><input id="ye-medical-unlimited" type="number" inputmode="numeric" min="0" step="50" value="0" aria-describedby="ye-medical-hint" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="ye-medical">그 밖의 가족 의료비 <span class="field-hint">연 700만 원 한도</span></label>
            <div class="input-wrap"><input id="ye-medical" type="number" inputmode="numeric" min="0" step="50" value="0" aria-describedby="ye-medical-hint" /><span class="input-unit">만 원</span></div>
          </div>
        </div>
        <div class="field">
          <label for="ye-medical-insurance">실손보험으로 받은 금액 <span class="field-hint">지출에서 차감</span></label>
          <div class="input-wrap"><input id="ye-medical-insurance" type="number" inputmode="numeric" min="0" step="10" value="0" aria-describedby="ye-medical-hint" /><span class="input-unit">만 원</span></div>
        </div>
        <p class="calc-note detail-hint" id="ye-medical-hint">총급여 3% 문턱 ${medThresholdInit} · 실손 차감 후 의료비 0원 · 공제대상 0원</p>
      `;

      const rentMonthlyPairHtml = `
        <div class="field-row">
          <div class="field">
            <label for="ye-rent-monthly">월세 월액 <span class="field-hint">${isRentPage ? "월세 × 개월" : "연간 총액 대신 입력"}</span></label>
            <div class="input-wrap"><input id="ye-rent-monthly" type="number" inputmode="numeric" min="0" step="5" value="0" aria-describedby="ye-rent-hint" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="ye-rent-months">낸 개월 수 <span class="field-hint">1~12개월</span></label>
            <div class="input-wrap"><input id="ye-rent-months" type="number" inputmode="numeric" min="0" max="12" step="1" value="12" aria-describedby="ye-rent-hint" /><span class="input-unit">개월</span></div>
          </div>
        </div>
      `;

      const rentAnnualFieldHtml = `
        <div class="field">
          <label for="ye-rent">연간 월세 총액 <span class="field-hint">${isRentPage ? "직접 입력 시 · 연 1,000만 한도" : "주말부부 합산 1,000만 한도"}</span></label>
          <div class="input-wrap"><input id="ye-rent" type="number" inputmode="numeric" min="0" step="60" value="0" ${isRentPage ? 'aria-describedby="ye-rent-hint"' : ""} /><span class="input-unit">만 원</span></div>
        </div>
      `;

      const rentHintHtml = `<p class="calc-note detail-hint" id="ye-rent-hint">월세 월액×낸 개월 수 또는 연간 총액 중 하나만 입력하세요 (2026 연 1,000만 원 한도 · ${rentRateLabel}).</p>`;

      const depsRowHtml = `
        <div class="field-row">
          <div class="field">
            <label for="ye-deps">인적공제 (본인 포함)</label>
            <div class="input-wrap"><input id="ye-deps" type="number" inputmode="numeric" min="1" max="11" step="1" value="1" /><span class="input-unit">명</span></div>
          </div>
          <div class="field">
            <label for="ye-children">자녀세액공제 대상</label>
            <div class="input-wrap"><input id="ye-children" type="number" inputmode="numeric" min="0" max="5" step="1" value="0" /><span class="input-unit">명</span></div>
          </div>
        </div>
      `;

      const baseCardsRowHtml = `
        <div class="field-row">
          <div class="field">
            <label for="ye-credit">신용카드 사용액</label>
            <div class="input-wrap"><input id="ye-credit" type="number" inputmode="numeric" min="0" step="100" value="1200" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="ye-debit">체크카드·현금영수증</label>
            <div class="input-wrap"><input id="ye-debit" type="number" inputmode="numeric" min="0" step="100" value="600" /><span class="input-unit">만 원</span></div>
          </div>
        </div>
      `;

      const pensionRentRowHtml = isRentPage
        ? `
          <div class="field">
            <label for="ye-pension">연금저축 + IRP 납입액</label>
            <div class="input-wrap"><input id="ye-pension" type="number" inputmode="numeric" min="0" max="900" step="50" value="300" /><span class="input-unit">만 원</span></div>
          </div>
        `
        : `
          <div class="field-row">
            <div class="field">
              <label for="ye-pension">연금저축 + IRP 납입액</label>
              <div class="input-wrap"><input id="ye-pension" type="number" inputmode="numeric" min="0" max="900" step="50" value="300" /><span class="input-unit">만 원</span></div>
            </div>
            ${rentAnnualFieldHtml}
          </div>
        `;

      const primaryBodyHtml = isCardPage
        ? `
          ${baseCardsRowHtml}
          <fieldset class="detail-focus-box" data-detail-focus="card-deduction">
            <legend>카드 추가 공제한도 전용 입력 (전통시장·대중교통·문화체육)</legend>
            ${cardExtraFieldsHtml}
          </fieldset>
          ${depsRowHtml}
          ${pensionRentRowHtml}
        `
        : isMedicalPage
          ? `
            <fieldset class="detail-focus-box" data-detail-focus="medical-deduction">
              <legend>의료비 전용 입력 (본인·가족 분리 · 실손보험 차감)</legend>
              ${medicalDetailFieldsHtml}
            </fieldset>
            ${depsRowHtml}
            ${baseCardsRowHtml}
            ${pensionRentRowHtml}
          `
          : isRentPage
            ? `
              <fieldset class="detail-focus-box" data-detail-focus="monthly-rent">
                <legend>월세 전용 입력 (월액 × 개월 수 또는 연간 총액 중 하나)</legend>
                ${rentMonthlyPairHtml}
                ${rentAnnualFieldHtml}
                ${rentHintHtml}
              </fieldset>
              ${depsRowHtml}
              ${baseCardsRowHtml}
              ${pensionRentRowHtml}
            `
            : `
              ${depsRowHtml}
              ${baseCardsRowHtml}
              ${pensionRentRowHtml}
            `;

      const detailsSummary = isCardPage
        ? "기납부세액 · 의료비(실손 차감) · 월세(월액×개월) · 교육비 · 기부금 추가 입력"
        : isMedicalPage
          ? "기납부세액 · 카드 추가한도(전통시장·대중교통·문화체육) · 월세(월액×개월) · 교육비 · 기부금 추가 입력"
          : isRentPage
            ? "기납부세액 · 카드 추가한도(전통시장·대중교통·문화체육) · 의료비(실손 차감) · 교육비 · 기부금 추가 입력"
            : "기납부세액 · 카드 추가한도 · 의료비(실손 차감) · 월세(월액×개월) · 교육비 · 기부금 추가 입력";

      const detailsInnerHtml = `
        <div class="field">
          <label for="ye-prepaid">기납부세액 (소득세+지방소득세 합계, 원천징수영수증 기준 · 비워두면 간이세액표 100% 자동 추정)</label>
          <div class="input-wrap"><input id="ye-prepaid" type="number" inputmode="numeric" min="0" step="10" value="" placeholder="자동 추정" /><span class="input-unit">만 원</span></div>
        </div>
        ${isCardPage ? "" : `<div class="detail-sub-group"><div class="detail-sub-title">카드 추가 공제한도 (전통시장·대중교통·문화체육)</div>${cardExtraFieldsHtml}</div>`}
        ${isRentPage ? "" : `<div class="detail-sub-group"><div class="detail-sub-title">월세 월액 × 낸 개월 수 (연간 총액 대신 입력)</div>${rentMonthlyPairHtml}${rentHintHtml}</div>`}
        ${isMedicalPage ? "" : `<div class="detail-sub-group"><div class="detail-sub-title">의료비 (본인·가족 분리 · 실손보험 차감)</div>${medicalDetailFieldsHtml}</div>`}
        <div class="field-row">
          <div class="field">
            <label for="ye-education">교육비 지출액 (초1·2 예체능·대학생 포함)</label>
            <div class="input-wrap"><input id="ye-education" type="number" inputmode="numeric" min="0" step="50" value="0" /><span class="input-unit">만 원</span></div>
          </div>
          <div class="field">
            <label for="ye-donation">기부금 (정치·고향사랑 외 일반 지정기부)</label>
            <div class="input-wrap"><input id="ye-donation" type="number" inputmode="numeric" min="0" step="10" value="0" /><span class="input-unit">만 원</span></div>
          </div>
        </div>
      `;

      const cardExtraReceiptRow = isCardPage
        ? `<tr><th>└ 전통시장·대중교통·문화체육 추가공제</th><td id="res-ye-card-extra">${negWon(res.cardExtraDeduction)}</td></tr>`
        : "";
      const focusCreditReceiptRow = isMedicalPage
        ? `<tr><th>└ 의료비 세액공제 (국세)</th><td id="res-ye-medical-credit">${negWon(res.medicalCredit)}</td></tr>`
        : isRentPage
          ? `<tr><th>└ 월세 세액공제 (국세)</th><td id="res-ye-rent-credit">${negWon(res.rentCredit)}</td></tr>`
          : "";

      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">급여 및 공제 입력</h2>
            <p class="calc-note">꼭 넣을 값은 연간 총급여 하나입니다. 나머지 공제 항목은 해당할 때만 입력하세요.</p>
            <div class="field">
              <label for="ye-gross">연간 총급여 (비과세 제외)</label>
              <div class="input-wrap"><input id="ye-gross" type="number" inputmode="numeric" min="0" step="100" value="${defaultGrossManwon}" /><span class="input-unit">만 원</span></div>
              <div class="preset-row" id="ye-presets">
                <button type="button" class="chip-btn" data-preset="3500">3,500만</button>
                <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
                <button type="button" class="chip-btn" data-preset="7000">7,000만</button>
                <button type="button" class="chip-btn" data-preset="10000">1억</button>
              </div>
            </div>
            ${primaryBodyHtml}
            <details class="calc-details">
              <summary>${detailsSummary}</summary>
              ${detailsInnerHtml}
            </details>
            <p class="calc-note">2026년 귀속 확정 세법 기준: 종합소득세 8단계 세율(6~45%), 자녀세액공제(만 9세 이상·2016년 이전 출생, 25·30·40만 원), 신용카드 자녀당 +50만 원 기본한도 확대 및 전통시장·대중교통(40%)·문화체육(30%, 총급여 7,000만 이하) 추가한도(300만/200만 원), 의료비 실손보험금 차감 및 본인·65세 이상·장애인·6세 이하 한도 없음(그 밖의 가족 연 700만 원), 초등 1·2학년 예체능 학원비 15%·대학생 교육비 소득요건 폐지, 주말부부 월세 각자 공제(총급여 8,000만 이하·현행 연 1,000만 한도), 표준세액공제(13만 원)는 건강보험료 등 특별소득공제·특별세액공제·월세 세액공제를 받지 않을 때만 적용되므로, 두 방식 중 결정세액이 적은 쪽을 자동 선택합니다(홈택스와 같은 방식). ※ 2026.12.2 국회 본회의를 통과한 월세 1,400만 원 상향은 2027.1.1 이후 지급 월세분부터 적용되므로 2026 계산식에는 반영하지 않았습니다.</p>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">연말정산 환급액 산출</h2>
            <div class="result-summary">
              <div class="result-label" id="res-ye-label">${isRefund ? "예상 연말정산 환급액" : "예상 추가 납부세액"}</div>
              <div class="result-main num" id="res-ye-main">${(isRefund ? "+" : "-") + Calc.formatWon(Math.abs(res.refundAmount))}</div>
              <div class="result-sub num" id="res-ye-sub">결정세액 ${Calc.formatWon(res.determinedTotalTax)}(지방소득세 포함) · 기납부세액 ${Calc.formatWon(res.prepaidTax)}(지방소득세 포함)</div>
              <p class="result-note" id="res-ye-note"></p>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>근로소득금액</th><td id="res-ye-earned">${Calc.formatWon(res.earnedIncome)}</td></tr>
                <tr><th>신용·체크카드 소득공제</th><td id="res-ye-card">${negWon(res.cardDeduction)}</td></tr>
                ${cardExtraReceiptRow}
                <tr><th>종합소득 과세표준</th><td id="res-ye-base">${Calc.formatWon(res.taxBase)} (${Math.round(res.marginalRate * 100)}% 구간)</td></tr>
                <tr><th>산출세액</th><td id="res-ye-calc">${Calc.formatWon(res.calculatedTax)}</td></tr>
                <tr><th>세액공제 합계</th><td id="res-ye-credit">${negWon(res.totalTaxCredit)}</td></tr>
                ${focusCreditReceiptRow}
                <tr><th>최종 결정세액 (지방소득세 포함)</th><td id="res-ye-det">${Calc.formatWon(res.determinedTotalTax)}</td></tr>
                <tr><th>└ 소득세</th><td id="res-ye-det-income">${Calc.formatWon(res.determinedIncomeTax)}</td></tr>
                <tr><th>└ 지방소득세 (소득세의 10%)</th><td id="res-ye-det-local">${Calc.formatWon(res.determinedLocalTax)}</td></tr>
                <tr class="total-row"><th>기납부세액 (1년 원천징수, 지방소득세 포함)</th><td id="res-ye-prepaid">${Calc.formatWon(res.prepaidTax)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("ye")}
          </div>
        </section>
      `;
    }

    const renderYearEnd2026CompareTable = () => `
      ${renderCompareTable({
        title: "2026년 귀속 연말정산 확정 세법 개정 비교표",
        subtitle: "2026년 귀속 연말정산(2027년 1~2월 신고)에 확정 적용되는 주요 개정 5건입니다. 2027년 적용 예정 입법안은 계산식에서 분리해 하단에 별도 안내합니다.",
        headers: [
          { label: "공제 항목" },
          { label: "기존 (2025 귀속)" },
          { label: "2026 귀속 확정" },
          { label: "절세·적용 포인트" }
        ],
        rows: [
          { current: false, cells: ["자녀세액공제", "만 8세 이상 (25·30·40만)", "만 9세 이상 (2016년 이전 출생, 25·30·40만)", "아동수당 9세 미만 확대에 따른 중복 조정"] },
          { current: false, cells: ["신용카드 공제한도", "기본 300만 (7천만 초과 250만)", "자녀당 +50만 (최대 400만 / 초과 +25만 최대 300만)", "총급여 25% 초과 후 체크카드 병행 유리"] },
          { current: true, cells: ["초등 1·2학년 예체능 학원비", "미취학 아동 학원비만 15% 공제", "초등 1·2학년(만 9세 미만) 예체능 학원비 15% 신설", "초·중·고 교육비 합산 연 300만 한도"] },
          { current: true, cells: ["대학생 교육비 공제", "자녀 연 소득금액 100만 이하 요건", "대학생 자녀 교육비 소득요건 폐지 (15%)", "연 900만 한도 (기본공제는 소득요건 유지)"] },
          { current: false, cells: ["주말부부 월세 공제", "세대주 1인 기준 적용", "총급여 8,000만 이하 주말부부 각자 공제 허용", "부부 합산 연 1,000만 원 한도 (15~17%)"] }
        ]
      })}
      <section class="section-block">
        <p class="calc-note"><strong>참고 안내 (2026 계산식 미반영):</strong> 2026년 12월 2일 국회 본회의를 통과한 <strong>월세 세액공제 한도 1,400만 원 상향</strong>은 <strong>2027년 1월 1일 이후 지급하는 월세분부터 적용</strong>됩니다. 본 계산기의 2026년 귀속 환급액 산출에는 현행 <strong>연 1,000만 원 한도</strong>를 그대로 적용합니다.</p>
      </section>
    `;

    const faqs = [
      {
        q: "홈택스 연말정산 미리보기와 이 계산기는 무엇이 다른가요?",
        a: "로그인이나 공동·금융인증서 없이 연봉과 카드·연금저축·월세·교육비·부양가족 공제만 입력하면 2026년 귀속 예상 환급금을 10초 안에 자동 계산합니다. 공제 금액을 바꿔 보며 12월 막판 절세 효과를 바로 비교할 수 있습니다."
      },
      {
        q: "환급금이 아니라 추가 납부가 나오는 이유는 무엇인가요?",
        a: "연말정산 환급금은 1년 동안 월급에서 미리 뗀 세금(기납부세액)에서 각종 소득·세액공제를 반영한 최종 결정세액을 뺀 금액입니다. 부양가족이 줄었거나 원천징수 비율을 80%로 설정했거나 공제 지출이 적으면 결정세액이 기납부세액보다 커져 추가 납부가 발생합니다."
      },
      {
        q: "2026년 귀속 연말정산부터 바뀐 확정 공제는 무엇인가요?",
        a: "만 9세 이상(2016년 이전 출생) 자녀세액공제(25·30·40만 원), 신용카드 자녀당 기본한도 +50만 원(최대 400만 원), 초등 1·2학년 예체능 학원비 15% 공제, 대학생 교육비 소득요건 폐지, 주말부부 월세 각자 공제(부부 합산 연 1,000만 원 한도)가 2026년 귀속에 확정 반영됩니다."
      },
      {
        q: "월세 공제 한도 1,400만 원 상향안은 이번 2026년 연말정산에 적용되나요?",
        a: "아니요. 2026년 12월 2일 국회 본회의를 통과한 1,400만 원 상향은 2027년 1월 1일 이후 지급하는 월세분부터 적용됩니다. 2026년 귀속 연말정산에는 현행 연 1,000만 원 한도가 적용됩니다."
      },
      {
        q: "기납부세액은 어디서 확인하나요?",
        a: "회사에서 받는 근로소득 원천징수영수증의 기납부세액 칸에서 확인합니다. 이 계산기의 기납부세액과 결정세액은 소득세와 지방소득세(소득세의 10%)를 합친 금액이므로, 영수증의 소득세와 지방소득세를 더해 넣으면 됩니다. 비워 두면 간이세액표(100%) 기준으로 1년 원천징수액을 추정합니다."
      },
      {
        q: "비과세 급여도 총급여에 넣어야 하나요?",
        a: "아니요. 총급여는 비과세 소득을 뺀 금액입니다. 월 20만 원 이하 식대처럼 비과세로 받은 급여는 빼고 입력하세요. 원천징수영수증의 총급여 칸 금액을 그대로 쓰면 됩니다."
      },
      {
        q: "올해 이직했다면 어떻게 계산하나요?",
        a: "같은 해 두 회사에서 받은 급여는 합산해서 정산합니다. 전 직장에서 받은 원천징수영수증을 새 회사에 내면 새 회사가 합산해 연말정산합니다. 전·현 직장 급여와 기납부세액을 나눠 넣는 계산은 중도 입사·퇴사 계산기(/year-end-tax/mid-year/)에서 할 수 있습니다."
      },
      {
        q: "회사 연말정산 결과와 금액이 다른 이유는 무엇인가요?",
        a: "주로 세 가지 때문입니다. 계산기에 넣지 않은 공제(보험료·주택자금 등)가 회사 정산에는 들어갔거나, 기납부세액을 비워 둬 간이세액표 추정치로 계산했거나, 소득세만 적힌 금액과 이 계산기의 지방소득세 포함 금액을 비교한 경우입니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "맞벌이 절세 계산기", desc: "부부 부양가족·의료비 최적 몰아주기 조합 찾기", href: "/couple-tax/" },
      { title: "연봉 실수령액 계산기", desc: "4대보험과 매달 떼는 근로소득세 확인", href: "/salary/" },
      { title: "전월세 전환율", desc: "월세 세액공제와 주거비 비교", href: "/jeonse/" },
      { title: "근로·자녀장려금 계산기", desc: "자녀세액공제와 중복 여부 및 예상 수령액 확인", href: "/eitc/" }
    ]);

    const grossPresets = [3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000];
    const indexedSalarySet = new Set([3000, 4000, 5000, 10000]);
    const topicPages = [
      {
        slug: "card-deduction",
        label: "신용카드 공제한도 (25%·자녀 추가)",
        cardTitle: "신용카드 공제 계산기",
        cardDesc: "총급여 25% 문턱·체크카드 30%·자녀 추가한도 최대 400만 원"
      },
      {
        slug: "pension-irp",
        label: "연금저축·IRP (최대 148.5만)",
        cardTitle: "연금저축·IRP 세액공제 계산기",
        cardDesc: "연 600만·합산 900만 원 납입 시 최대 148.5만 원 환급"
      },
      {
        slug: "monthly-rent",
        label: "월세 세액공제 (주말부부·1,000만)",
        cardTitle: "월세 세액공제 계산기",
        cardDesc: "총급여 8,000만 이하 15~17%·2026 주말부부 각자 공제"
      },
      {
        slug: "education-deduction",
        label: "교육비 세액공제 (예체능·대학생)",
        cardTitle: "교육비 세액공제 계산기",
        cardDesc: "초1·2 예체능 학원비 300만·대학생 소득요건 폐지 900만"
      },
      {
        slug: "medical-deduction",
        label: "의료비 세액공제 (3% 초과)",
        cardTitle: "의료비 세액공제 계산기",
        cardDesc: "총급여 3% 초과분 15%(지방세 포함 16.5%)·맞벌이 몰아주기"
      },
      {
        slug: "child-credit",
        label: "2026 자녀세액공제 (25·55·95만)",
        cardTitle: "자녀세액공제 계산기",
        cardDesc: "2026 만 9세 이상 1명 25만·2명 55만·3명 95만 원"
      },
      {
        slug: "checklist",
        label: "12월 막판 절세 체크리스트",
        cardTitle: "12월 막판 절세 체크리스트",
        cardDesc: "12월 31일 전 챙기면 환급금이 늘어나는 항목별 절세 비교"
      },
      {
        slug: "mid-year",
        label: "중도퇴사·중도입사·이직 정산",
        cardTitle: "중도퇴사자·중도입사자 연말정산",
        cardDesc: "퇴사 후 5월 환급·중도입사·이직 연도 전 직장 합산 계산"
      },
      {
        slug: "couple-deduction",
        label: "맞벌이 항목별 몰아주기 비교",
        cardTitle: "맞벌이 항목별 몰아주기 비교",
        cardDesc: "카드 명의자·의료비 3% 문턱·교육비 귀속 규칙표와 절세 비교"
      }
    ];
    const topicLabelMap = Object.fromEntries(topicPages.map((t) => [t.slug, t.label]));
    const hubTopicCards = `
      <section class="section-block" aria-label="공제 항목별 연말정산 계산기">
        <h2>공제 항목별 연말정산 계산기 바로가기</h2>
        <div class="official-grid">
          ${topicPages
            .map(
              (t) => `<a class="official-card" href="/year-end-tax/${t.slug}/">
            <strong>${t.cardTitle} <span aria-hidden="true">→</span></strong>
            <span>${t.cardDesc}</span>
          </a>`
            )
            .join("")}
        </div>
      </section>
    `;
    const topicMatrixLinks = (current) => `
      <section class="section-block" aria-label="연말정산 공제 항목별 계산기 모음">
        <h2>연말정산 허브 · 공제 항목별 계산기 바로가기</h2>
        <div class="link-matrix">
          <a class="matrix-pill ${current === "hub" ? "current" : ""}" href="/year-end-tax/">2026 연말정산 환급금 계산기 허브</a>
          ${topicPages.map((t) => `<a class="matrix-pill ${current === t.slug ? "current" : ""}" href="/year-end-tax/${t.slug}/">${t.label}</a>`).join("")}
        </div>
      </section>
    `;
    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>연봉별 연말정산 예상 환급액 바로가기</h2>
        <div class="link-matrix">
          ${grossPresets.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/year-end-tax/${m}-manwon/">연봉 ${formatKoreanManwonLabel(m)}</a>`).join("")}
        </div>
      </section>
    `;

    writePage(
      "/year-end-tax/",
      renderLayout({
        routePath: "/year-end-tax/",
        title: "연말정산 계산기 2026 | 예상 환급·추가 납부액 (로그인 없이)",
        description: "연봉과 카드·연금저축·월세·교육비만 넣으면 2026년 귀속 예상 환급금(또는 추가 납부액)을 로그인 없이 자동 계산합니다. 2026 확정 세법 반영, 2027년 1월 회사 연말정산용.",
        appendSiteName: false,
        activeNav: "year-end-tax",
        priority: "0.95",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "연말정산 계산기", href: "/year-end-tax/" }],
        featureList: [
          "2026년 귀속 연말정산 예상 환급금 자동 계산",
          "신용·체크카드 25% 문턱 및 자녀 추가 공제한도(최대 400만 원) 반영",
          "연금저축·IRP·월세(주말부부)·의료비·교육비(초1·2 예체능·대학생)·자녀세액공제 통합 산출",
          "특별소득·특별세액공제와 표준세액공제(13만 원) 중 결정세액이 적은 쪽 자동 선택"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 연말정산 환급금 계산기</h1>
              <span class="meta-tag">2026 확정 세법 기준</span>
              ${renderDdayBadge()}
            </div>
            <p class="subtitle">연봉과 카드·연금저축·월세·교육비·부양가족 공제를 입력해 2026년 귀속 예상 환급금(13월의 월급)을 로그인 없이 자동 계산합니다.</p>
            <p class="subtitle">2026년 귀속 · 2027년 1~2월 회사 연말정산용 · 법령 대조 2026-12-02 · 검토 2026-12-10</p>
          </header>
          ${renderWidget(5000)}
          ${renderAdSlot("calcMid")}
          ${hubTopicCards}
          ${renderYearEnd2026CompareTable()}
          ${renderTaxTipsSection("yearEndTax")}
          ${renderAffiliateCard("yearEndTax")}
          ${renderOfficialLinks("yearEndTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    const fmtRefVal = (r) => (r.refundAmount >= 0 ? "환급 +" : "추가납부 -") + Calc.formatWon(Math.abs(r.refundAmount));
    const fmtShortRef = (r) => {
      const man = Math.floor(Math.abs(r.refundAmount) / 10000);
      return r.refundAmount >= 0 ? `+${man.toLocaleString("ko-KR")}만 원` : `추가납부 ${man.toLocaleString("ko-KR")}만 원`;
    };

    /* 연말정산 공제 항목별 시즌 롱테일 7종 */
    const base5000 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1 });
    const cardOnly = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, creditCard: 20000000, debitCash: 0 });
    const cardMix = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, creditCard: 12500000, debitCash: 7500000 });
    const cardChild = Calc.calcYearEndTax({ gross: 50000000, dependents: 3, children: 2, creditCard: 12500000, debitCash: 12500000 });
    const pen600_50 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, pensionIrp: 6000000 });
    const pen900_50 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, pensionIrp: 9000000 });
    const pen900_70 = Calc.calcYearEndTax({ gross: 70000000, dependents: 1, pensionIrp: 9000000 });
    const rent50 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, monthlyRentAnnual: 7200000 });
    const rent50Max = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, monthlyRentAnnual: 10000000 });
    const rent70 = Calc.calcYearEndTax({ gross: 70000000, dependents: 1, monthlyRentAnnual: 10000000 });
    const child1 = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 1 });
    const child2 = Calc.calcYearEndTax({ gross: 60000000, dependents: 3, children: 2 });
    const child3 = Calc.calcYearEndTax({ gross: 60000000, dependents: 4, children: 3 });
    const medBase = Calc.calcYearEndTax({ gross: 50000000, dependents: 1 });
    const med300 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, medical: 3000000 });
    const med500 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, medical: 5000000 });
    const med800 = Calc.calcYearEndTax({ gross: 50000000, dependents: 1, medical: 8000000 });
    const eduBase = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 1 });
    const eduElem200 = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 1, education: 2000000 });
    const eduElem300 = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 1, education: 3000000 });
    const eduUniv600 = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 0, education: 6000000 });
    const eduUniv900 = Calc.calcYearEndTax({ gross: 60000000, dependents: 2, children: 0, education: 9000000 });

    const topicSpecs = [
      {
        slug: "checklist",
        title: "연말정산 12월 막판 체크리스트 2026 · 공제별 최대 환급",
        description: "12월 31일이 지나면 못 바꾸는 2026년 귀속 연말정산 공제만 모았습니다. 연금저축·IRP 납입, 체크카드 전환, 고향사랑기부금별 최대 환급금을 자동 계산하세요.",
        h1: "2026 연말정산 12월 막판 절세 체크리스트",
        sub: "12월 31일 자정까지 실행하면 바로 환급액이 늘어나는 핵심 공제와 2026년 귀속 확정 개정 사항, 연봉 5,000만 원 기준 실제 절세 효과입니다.",
        defGross: 5000,
        featureList: [
          "12월 31일 마감 전 실행 가능한 연말정산 공제별 절세액 자동 계산",
          "연금저축·IRP·체크카드·월세·의료비 추가 환급액 비교표",
          "2026년 귀속 확정 세법 개정 5대 항목 요약"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "전체 공제 항목 통합 예상 환급금 자동 계산", href: "/year-end-tax/" },
          { title: "연금저축·IRP 세액공제 계산기", desc: "12월 31일 전 추가 납입 시 최대 148.5만 원 환급", href: "/year-end-tax/pension-irp/" },
          { title: "신용카드 공제한도 계산기", desc: "총급여 25% 초과분 체크카드 전환 효과 확인", href: "/year-end-tax/card-deduction/" },
          { title: "월세 세액공제 계산기", desc: "2026 주말부부 각자 공제 및 연 1,000만 원 한도", href: "/year-end-tax/monthly-rent/" }
        ],
        extraHtml: renderYearEnd2026CompareTable(),
        table: renderCompareTable({
          title: "연봉 5,000만 원 기준 막판 공제별 추가 절세 효과",
          subtitle: "기본 공제(4대보험·인적공제) 대비 각 항목을 추가했을 때의 결정세액 감소액(지방소득세 포함)입니다.",
          headers: [
            { label: "12월 31일 전 실행 항목" },
            { label: "공제 조건·한도" },
            { label: "결정세액 절감", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["기본 공제만 적용", "4대보험·본인 인적공제", "기준", fmtRefVal(base5000)] },
            { current: false, cells: ["신용 1,250만 + 체크 750만", "총급여 25% 초과분 30% 공제", Calc.formatWon(base5000.determinedTotalTax - cardMix.determinedTotalTax), fmtRefVal(cardMix)] },
            { current: true, cells: ["연금저축·IRP 900만 납입", "총급여 5,500만 이하 16.5%", Calc.formatWon(base5000.determinedTotalTax - pen900_50.determinedTotalTax), fmtRefVal(pen900_50)] },
            { current: false, cells: ["월세 세액공제 연 1,000만", "총급여 5,500만 이하 17% (지방세 포함 18.7%)", Calc.formatWon(base5000.determinedTotalTax - rent50Max.determinedTotalTax), fmtRefVal(rent50Max)] },
            { current: false, cells: ["의료비 500만 원 지출", "총급여 3% 초과분 15% (지방세 포함 16.5%)", Calc.formatWon(base5000.determinedTotalTax - med500.determinedTotalTax), fmtRefVal(med500)] }
          ]
        }),
        faqs: [
          { q: "12월에 연금저축·IRP를 넣어도 올해 공제되나요?", a: "네, 12월 31일 금융사 마감 시간 전까지 입금이 완료되면 2026년 귀속 세액공제 대상에 포함됩니다. 다만 연말 영업시간(보통 오후 11시 전후)에 주의하세요." },
          { q: "지금부터 체크카드로 바꾸면 환급액이 얼마나 달라지나요?", a: "총급여 25%를 이미 넘겼다면 초과 사용분에 대해 신용카드는 15%, 체크카드·현금영수증은 30%가 공제되어 같은 금액을 써도 소득공제액이 2배로 늘어납니다. 예를 들어 문턱을 넘긴 뒤 1,000만 원을 더 쓰면 신용카드는 150만 원, 체크카드·현금영수증은 300만 원(총급여 7,000만 원 이하 기본 한도)이 공제됩니다." },
          { q: "고향사랑기부금 10만 원은 얼마나 돌려받나요?", a: "10만 원 이하 기부금은 전액(100%, 지방소득세 포함 10만 원) 세액공제되며, 최대 3만 원 상당의 답례품까지 받을 수 있어 결정세액이 남아 있다면 사실상 13만 원 효과가 납니다." }
        ]
      },
      {
        slug: "card-deduction",
        title: "연말정산 신용카드 공제 계산기 2026 · 카드 공제한도",
        description: "카드 사용액을 넣으면 2026년 귀속 연말정산 신용카드·체크카드 소득공제와 카드 공제한도를 자동 계산합니다. 총급여 25% 문턱과 자녀 추가한도 반영.",
        h1: "2026 연말정산 신용카드 소득공제 계산기 · 카드 공제한도",
        sub: "총급여의 25%까지는 혜택 좋은 신용카드, 25% 초과분은 공제율 2배(30%)인 체크카드·현금영수증을 쓰는 황금비율과 2026년 자녀 수별 카드 공제한도(최대 400만 원)를 자동 계산합니다.",
        defGross: 5000,
        featureList: [
          "총급여 25% 사용 문턱 및 신용카드(15%)·체크카드(30%) 소득공제 자동 계산",
          "2026년 귀속 자녀 수별 카드 추가 공제한도(최대 400만 원) 반영",
          "카드 조합별 결정세액 및 예상 환급금 비교"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "카드·연금·월세·교육비 통합 예상 환급금 계산", href: "/year-end-tax/" },
          { title: "연금저축·IRP 세액공제 계산기", desc: "카드 공제한도를 다 채웠다면 최대 148.5만 원 추가 절세", href: "/year-end-tax/pension-irp/" },
          { title: "12월 막판 절세 체크리스트", desc: "12월 31일 전 카드 전환과 막판 공제 전략", href: "/year-end-tax/checklist/" },
          { title: "맞벌이 연말정산 절세 계산기", desc: "부부 중 누구 카드로 25% 문턱을 넘길지 최적 배분", href: "/couple-tax/" }
        ],
        table: renderCompareTable({
          title: "연봉 5,000만 원 (25% 문턱 = 1,250만 원) 카드 조합별 비교",
          subtitle: "2026년부터 자녀 1인당 카드 공제한도가 총급여 7,000만 이하 +50만(최대 +100만 → 400만), 초과 +25만(최대 +50만 → 300만) 확대되었습니다.",
          headers: [
            { label: "카드 사용 조합" },
            { label: "카드 소득공제액", num: true },
            { label: "결정세액 합계", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["신용카드만 2,000만 원", Calc.formatWon(cardOnly.cardDeduction), Calc.formatWon(cardOnly.determinedTotalTax), fmtRefVal(cardOnly)] },
            { current: true, cells: ["신용 1,250만 + 체크 750만 (황금비율)", Calc.formatWon(cardMix.cardDeduction), Calc.formatWon(cardMix.determinedTotalTax), fmtRefVal(cardMix)] },
            { current: false, cells: ["자녀 2명 + 신용 1,250만 + 체크 1,250만", Calc.formatWon(cardChild.cardDeduction), Calc.formatWon(cardChild.determinedTotalTax), fmtRefVal(cardChild)] }
          ]
        }),
        faqs: [
          { q: "총급여 25%를 넘기기 전에 쓴 신용카드·체크카드도 공제되나요?", a: "아니요, 연간 카드·현금영수증 총사용액 중 총급여의 25%를 초과한 금액부터 소득공제가 시작됩니다. 25%까지는 공제율이 낮은 신용카드 사용분이 먼저 채워지므로, 25% 문턱까지는 신용카드를 쓰고 초과분부터 체크카드·현금영수증(30%)을 쓰는 것이 유리합니다." },
          { q: "2026년 자녀가 있으면 카드 공제한도가 얼마나 늘어나나요?", a: "2026년 귀속부터 총급여 7,000만 원 이하는 기본 300만 원에 자녀 1명당 50만 원(최대 100만 원)이 더해져 최대 400만 원, 7,000만 원 초과는 기본 250만 원에 자녀 1명당 25만 원(최대 50만 원)이 더해져 최대 300만 원까지 공제됩니다." },
          { q: "남은 기간 신용카드와 체크카드 중 무엇을 써야 하나요?", a: "현재 누적 사용액이 총급여의 25% 미만이라면 혜택 좋은 신용카드를, 25%를 이미 넘겼고 기본 공제한도가 남아 있다면 공제율 30%인 체크카드·현금영수증을 쓰는 편이 환급액이 더 커집니다. 맞벌이라면 연봉이 낮은 배우자 카드로 25%를 먼저 넘기는 전략도 유효합니다." }
        ]
      },
      {
        slug: "pension-irp",
        title: "연금저축 IRP 세액공제 계산기 2026 · 최대 148.5만 원",
        description: "올해 납입액을 입력하면 2026년 귀속 연금저축·IRP 세액공제 환급금과 12월까지 더 넣을 수 있는 한도(합산 900만 원)를 자동 계산합니다. 최대 148.5만 원.",
        h1: "2026 연금저축 · IRP 세액공제 계산기",
        sub: "연금저축 단독 연 600만 원, IRP 합산 최대 연 900만 원까지 세액공제되어 총급여 5,500만 원 이하는 최대 148만 5,000원(지방세 포함 16.5%)을 돌려받습니다.",
        defGross: 5000,
        featureList: [
          "연금저축 600만 원·IRP 합산 900만 원 세액공제 환급금 자동 계산",
          "총급여 5,500만 원 이하 16.5% / 초과 13.2% 공제율 자동 판별",
          "잔여 결정세액 대비 실질 환급 효과 확인"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "연금저축·IRP 포함 전체 결정세액과 예상 환급금 계산", href: "/year-end-tax/" },
          { title: "12월 막판 절세 체크리스트", desc: "12월 31일 전 IRP 추가 납입과 항목별 절세 우선순위", href: "/year-end-tax/checklist/" },
          { title: "신용카드 공제한도 계산기", desc: "카드 소득공제로 과세표준 낮추기", href: "/year-end-tax/card-deduction/" },
          { title: "월세 세액공제 계산기", desc: "연금 세액공제와 함께 챙기는 월세 최대 170만 원 공제", href: "/year-end-tax/monthly-rent/" }
        ],
        table: renderCompareTable({
          title: "총급여 · 납입액별 연금저축·IRP 환급 효과 비교",
          subtitle: "공제율은 총급여 5,500만 원(종합소득 4,500만 원) 이하 15%(지방세 포함 16.5%), 초과 12%(지방세 포함 13.2%)입니다.",
          headers: [
            { label: "구간 · 납입액" },
            { label: "공제율 (지방세 포함)", num: true },
            { label: "연금 세액공제(국세)", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["연봉 5,000만 · 연금저축 600만", "16.5%", Calc.formatWon(pen600_50.pensionCredit), fmtRefVal(pen600_50)] },
            { current: true, cells: ["연봉 5,000만 · 연금+IRP 900만", "16.5%", Calc.formatWon(pen900_50.pensionCredit), fmtRefVal(pen900_50)] },
            { current: false, cells: ["연봉 7,000만 · 연금+IRP 900만", "13.2%", Calc.formatWon(pen900_70.pensionCredit), fmtRefVal(pen900_70)] }
          ]
        }),
        faqs: [
          { q: "12월 31일에 연금저축·IRP에 넣어도 올해 공제되나요?", a: "네, 12월 31일 금융사 입금 마감 전까지 납입이 완료되면 2026년 귀속 세액공제 대상에 포함됩니다. 다만 결정세액이 이미 0원이라면 추가 환급이 발생하지 않으므로 위 계산기에서 결정세액이 남아 있는지 먼저 확인하세요." },
          { q: "연금저축만 900만 원 넣으면 전액 세액공제되나요?", a: "아니요, 연금저축 단독 세액공제 한도는 연 600만 원까지입니다. 최대 한도인 900만 원을 모두 채우려면 연금저축 600만 원 + IRP 300만 원(또는 IRP 단독 900만 원)으로 나누어 납입해야 합니다." },
          { q: "총급여 5,500만 원 기준으로 공제율이 어떻게 달라지나요?", a: "총급여 5,500만 원(종합소득금액 4,500만 원) 이하는 지방소득세 포함 16.5%(900만 원 납입 시 최대 148만 5,000원), 초과는 13.2%(최대 118만 8,000원)가 공제됩니다. 만 55세 이전 중도해지 시 16.5% 기타소득세가 부과되므로 여유 자금 범위에서 납입하세요." }
        ]
      },
      {
        slug: "monthly-rent",
        title: "월세 세액공제 계산기 2026 · 연말정산 월세 환급액",
        description: "총급여와 월세만 넣으면 2026년 귀속 연말정산 월세 세액공제(15~17%, 연 1,000만 원 한도) 환급금을 자동 계산합니다. 주말부부 각자 공제 여부도 확인.",
        h1: "2026 월세 세액공제 계산기 (주말부부 포함)",
        sub: "총급여 8,000만 원 이하 무주택 근로자는 연간 월세 최대 1,000만 원에 대해 15~17%(지방세 포함 16.5~18.7%)를 공제받으며, 2026년 귀속부터 주말부부도 각자 월세를 공제(부부 합산 연 1,000만 원 한도)받을 수 있습니다.",
        defGross: 5000,
        featureList: [
          "총급여 5,500만 이하 17%·8,000만 이하 15% 월세 세액공제 자동 계산",
          "2026년 귀속 확정 주말부부 각자 월세 공제(부부 합산 연 1,000만 원 한도) 반영",
          "2027년 지급분부터 적용되는 1,400만 원 상향과 2026 현행 기준 구분 안내"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "월세·카드·연금저축 통합 예상 환급금 자동 계산", href: "/year-end-tax/" },
          { title: "전월세 전환율 계산기", desc: "전세 보증금↔월세 전환 시 법정 상한과 월세 비교", href: "/jeonse/" },
          { title: "연금저축·IRP 세액공제 계산기", desc: "월세 공제와 중복 적용되는 연금 세액공제 환급액", href: "/year-end-tax/pension-irp/" },
          { title: "12월 막판 절세 체크리스트", desc: "12월 31일 전 챙길 연말정산 막판 환급 항목", href: "/year-end-tax/checklist/" }
        ],
        extraHtml: `
          <section class="section-block">
            <h2>2026 주말부부 월세 각자 공제 &amp; 2027 상향안 구분 안내</h2>
            <p class="calc-note"><strong>2026 확정 반영 — 주말부부 각자 공제:</strong> 근무지·학업 등으로 주소지가 다른 무주택 주말부부는 총급여 8,000만 원 이하 요건을 충족할 때 세대주와 배우자가 각자 지출한 월세를 각각 공제받을 수 있습니다(단, 부부 합산 공제 한도는 현행 연 1,000만 원).</p>
            <p class="calc-note"><strong>참고 안내 (2026 계산식 미반영):</strong> 2026년 12월 2일 국회 본회의를 통과한 <strong>월세 세액공제 한도 1,400만 원 상향</strong>은 <strong>2027년 1월 1일 이후 지급하는 월세분부터 적용</strong>됩니다. 2026년 귀속 연말정산 계산에는 현행 <strong>연 1,000만 원 한도</strong>만 적용합니다.</p>
          </section>
        `,
        table: renderCompareTable({
          title: "총급여 · 연간 월세별 세액공제 환급액 비교 (2026 현행 1,000만 원 한도)",
          subtitle: "전입신고 완료 + 국민주택규모(85㎡) 이하 또는 기준시가 4억 원 이하 주택(주거용 오피스텔·고시원 포함) 요건을 충족해야 합니다.",
          headers: [
            { label: "구간 · 연간 월세" },
            { label: "세액공제율 (국세)", num: true },
            { label: "월세 세액공제(국세)", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["연봉 5,000만 · 월 60만 (연 720만)", "17%", Calc.formatWon(rent50.rentCredit), fmtRefVal(rent50)] },
            { current: true, cells: ["연봉 5,000만 · 월 84만+ (한도 1,000만)", "17%", Calc.formatWon(rent50Max.rentCredit), fmtRefVal(rent50Max)] },
            { current: false, cells: ["연봉 7,000만 · 월 84만+ (한도 1,000만)", "15%", Calc.formatWon(rent70.rentCredit), fmtRefVal(rent70)] }
          ]
        }),
        faqs: [
          { q: "집주인 동의 없이도 월세 세액공제를 신청할 수 있나요?", a: "네, 임대인 동의는 필요 없습니다. 주민등록등본, 임대차계약서 사본, 계좌이체 영수증(이체확인증)을 제출하면 공제받을 수 있으며, 놓친 월세도 5년 이내 경정청구로 돌려받을 수 있습니다." },
          { q: "2026년부터 주말부부도 월세 세액공제를 둘 다 받을 수 있나요?", a: "네, 2026년 귀속부터 무주택 세대주와 주소지가 다른 배우자(주말부부) 모두 각각 총급여 8,000만 원 이하이고 주택 요건을 충족하면 각자 지출한 월세에 대해 공제받을 수 있습니다. 단, 부부 합산 연 1,000만 원 한도 내에서 적용됩니다." },
          { q: "월세 한도 1,400만 원 상향안은 올해(2026년)부터 적용되나요?", a: "아니요. 2026년 12월 2일 국회 본회의를 통과한 월세 한도 1,400만 원 상향은 2027년 1월 1일 이후 지급하는 월세분부터 적용되므로, 2026년 귀속 연말정산에는 현행 연 1,000만 원 한도가 적용됩니다." }
        ]
      },
      {
        slug: "child-credit",
        title: "2026 자녀세액공제 계산 · 1명 25만·2명 55만·3명 95만",
        description: "2026년 귀속 자녀세액공제는 1명 25만, 2명 55만, 3명 95만 원입니다. 만 9세 이상 나이 기준과 출산·입양 공제까지 자녀 수만 넣어 자동 계산하세요.",
        h1: "2026 자녀세액공제 계산기 (만 9세 이상)",
        sub: "2026년 귀속 자녀세액공제는 기본공제 대상 만 9세 이상 자녀 기준 1명 25만 원, 2명 55만 원, 3명 95만 원(2명 초과 1명당 40만 원 추가)입니다.",
        defGross: 6000,
        featureList: [
          "2026년 귀속 만 9세 이상(2016년 이전 출생) 자녀세액공제 자동 계산",
          "자녀 수별 기본공제(150만 원) + 세액공제(25·55·95만 원) 통합 환급액 산출",
          "아동수당·자녀장려금 중복 기준 및 출산·입양 공제 안내"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "자녀·교육비·카드 추가한도 통합 예상 환급금 계산", href: "/year-end-tax/" },
          { title: "교육비 세액공제 계산기", desc: "초등 1·2학년 예체능 학원비·대학생 등록금 15% 공제", href: "/year-end-tax/education-deduction/" },
          { title: "신용카드 공제한도 계산기", desc: "2026 자녀 1인당 카드 공제한도 +50만 원(최대 400만)", href: "/year-end-tax/card-deduction/" },
          { title: "근로·자녀장려금 계산기", desc: "자녀세액공제와 자녀장려금 중복 차감 기준 확인", href: "/eitc/" }
        ],
        table: renderCompareTable({
          title: "연봉 6,000만 원 기준 자녀 수별 세액공제 비교",
          subtitle: "자녀 기본공제(1인당 연 150만 원 소득공제)와 자녀세액공제가 함께 적용되어 결정세액이 크게 줄어듭니다.",
          headers: [
            { label: "자녀 수 (9~20세)" },
            { label: "자녀세액공제(국세)", num: true },
            { label: "결정세액 합계", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["자녀 1명 (부양가족 2명)", Calc.formatWon(child1.childTaxCredit), Calc.formatWon(child1.determinedTotalTax), fmtRefVal(child1)] },
            { current: true, cells: ["자녀 2명 (부양가족 3명)", Calc.formatWon(child2.childTaxCredit), Calc.formatWon(child2.determinedTotalTax), fmtRefVal(child2)] },
            { current: false, cells: ["자녀 3명 (부양가족 4명)", Calc.formatWon(child3.childTaxCredit), Calc.formatWon(child3.determinedTotalTax), fmtRefVal(child3)] }
          ]
        }),
        faqs: [
          { q: "2026년부터 몇 살 자녀부터 자녀세액공제를 받을 수 있나요?", a: "아동수당 지급 연령이 만 9세 미만(만 8세 이하)으로 확대됨에 따라, 2026년 귀속부터는 만 9세 이상(2016년 12월 31일 이전 출생) 기본공제 대상 자녀·손자녀에게 자녀세액공제가 적용됩니다." },
          { q: "아동수당이나 자녀장려금을 받으면 자녀세액공제를 못 받나요?", a: "만 9세 미만(2017년 이후 출생) 자녀는 아동수당 지급 대상이므로 자녀세액공제 대상에서 제외됩니다. 또한 조세특례제한법에 따라 자녀장려금과 자녀세액공제는 중복 적용되지 않아 자녀장려금 지급 시 이미 받은 자녀세액공제액만큼 차감됩니다." },
          { q: "올해 아이를 낳거나 입양하면 얼마를 더 공제받나요?", a: "해당 과세기간에 출산·입양 신고한 자녀가 있으면 연령과 무관하게 첫째 30만 원, 둘째 50만 원, 셋째 이상 70만 원의 출산·입양 세액공제를 추가로 받을 수 있습니다." }
        ]
      },
      {
        slug: "medical-deduction",
        title: "의료비 세액공제 계산기 2026 · 총급여 3% 초과분 15%",
        description: "의료비 지출액을 넣으면 2026년 귀속 총급여 3% 초과분의 15%(지방세 포함 16.5%) 세액공제 환급금을 자동 계산합니다. 맞벌이 몰아주기 전략까지 확인.",
        h1: "2026 의료비 세액공제 계산기 · 맞벌이 전략",
        sub: "의료비는 총급여의 3%를 초과한 금액부터 15%(지방세 포함 16.5%)가 공제되며, 본인·6세 이하·65세 이상·난임 의료비는 700만 원 한도 없이 전액 공제됩니다.",
        defGross: 5000,
        featureList: [
          "총급여 3% 문턱 자동 계산 및 초과분 15%(지방세 포함 16.5%) 환급액 산출",
          "실손보험 수령액 차감 기준 및 지출 구간별 절세액 비교",
          "맞벌이 부부 저소득 배우자 의료비 몰아주기 전략 안내"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "의료비·카드·연금저축 통합 예상 환급금 계산", href: "/year-end-tax/" },
          { title: "맞벌이 연말정산 절세 계산기", desc: "부부 중 누구에게 의료비를 몰아야 세금이 줄어드는지 자동 탐색", href: "/couple-tax/" },
          { title: "교육비 세액공제 계산기", desc: "의료비와 함께 챙기는 15% 특별세액공제 항목", href: "/year-end-tax/education-deduction/" },
          { title: "12월 막판 절세 체크리스트", desc: "12월 31일 전 의료비·기부금 영수증 점검 목록", href: "/year-end-tax/checklist/" }
        ],
        table: renderCompareTable({
          title: "연봉 5,000만 원 (3% 문턱 = 150만 원) 의료비 지출별 절세 효과",
          subtitle: "실손의료보험에서 보전받은 금액은 공제 대상 의료비에서 반드시 차감해야 합니다.",
          headers: [
            { label: "연간 의료비 (실손 차감 후)" },
            { label: "3% 초과 공제대상", num: true },
            { label: "결정세액 합계", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["의료비 150만 원 이하", "0원", Calc.formatWon(medBase.determinedTotalTax), fmtRefVal(medBase)] },
            { current: false, cells: ["의료비 300만 원", "150만 원", Calc.formatWon(med300.determinedTotalTax), fmtRefVal(med300)] },
            { current: true, cells: ["의료비 500만 원", "350만 원", Calc.formatWon(med500.determinedTotalTax), fmtRefVal(med500)] },
            { current: false, cells: ["의료비 800만 원", "650만 원", Calc.formatWon(med800.determinedTotalTax), fmtRefVal(med800)] }
          ]
        }),
        faqs: [
          { q: "의료비 총급여 3% 기준은 어떻게 계산하나요?", a: "비과세 급여를 제외한 연간 총급여에 3%를 곱한 금액이 공제 문턱입니다. 예를 들어 총급여가 5,000만 원이면 150만 원을 초과해 지출한 의료비부터 15%(지방소득세 포함 16.5%)를 세액공제받으며, 실손의료보험 보전금은 지출액에서 차감해야 합니다." },
          { q: "맞벌이 부부는 의료비를 누구 쪽으로 몰아주는 게 유리한가요?", a: "총급여 3% 문턱을 넘겨야 공제가 시작되므로, 일반적으로 총급여가 낮은 배우자가 결제해 공제받는 편이 유리합니다. 단, 결정세액이 0원이 되지 않는 범위에서 배분해야 하며 배우자 본인 의료비는 소득 요건과 무관하게 지출한 배우자가 공제받을 수 있습니다." },
          { q: "안경·콘택트렌즈·산후조리원 비용도 의료비 공제가 되나요?", a: "네, 시력교정용 안경·콘택트렌즈 구입비는 1인당 연 50만 원 한도, 산후조리원 비용은 총급여 요건 없이 출산 1회당 200만 원 한도로 의료비 세액공제 대상에 포함됩니다. 홈택스 간소화에서 빠질 수 있으니 영수증을 직접 챙기세요." }
        ]
      },
      {
        slug: "education-deduction",
        title: "교육비 세액공제 계산기 2026 · 초1·2 예체능 학원비 포함",
        description: "교육비를 넣으면 2026년 귀속 15%(지방세 포함 16.5%) 세액공제 환급금을 자동 계산합니다. 초등 1·2학년 예체능 학원비와 대학생 교육비 소득요건 폐지 반영.",
        h1: "2026 교육비 세액공제 계산기 (초1·2 예체능·대학생)",
        sub: "2026년 귀속부터 초등 1·2학년(만 9세 미만) 예체능 학원비 15% 공제가 신설(연 300만 원 한도)되고, 대학생 자녀 교육비(연 900만 원 한도)의 연 소득 100만 원 요건이 폐지되었습니다.",
        defGross: 6000,
        featureList: [
          "2026년 귀속 신설 초등 1·2학년 예체능 학원비 15% 세액공제 계산",
          "2026년 귀속 대학생 자녀 교육비 소득요건 폐지(연 900만 원 한도) 반영",
          "본인·초중고·대학생 한도별 결정세액 및 환급금 비교"
        ],
        relatedItems: [
          { title: "2026 연말정산 환급금 계산기", desc: "교육비·자녀·카드 공제 통합 예상 환급금 자동 계산", href: "/year-end-tax/" },
          { title: "2026 자녀세액공제 계산기", desc: "만 9세 이상 1명 25만·2명 55만·3명 95만 원 공제", href: "/year-end-tax/child-credit/" },
          { title: "의료비 세액공제 계산기", desc: "총급여 3% 초과분 15% 환급 및 맞벌이 배분 전략", href: "/year-end-tax/medical-deduction/" },
          { title: "12월 막판 절세 체크리스트", desc: "간소화 누락 교육비 영수증 및 2026 개정 비교표", href: "/year-end-tax/checklist/" }
        ],
        extraHtml: renderYearEnd2026CompareTable(),
        table: renderCompareTable({
          title: "연봉 6,000만 원 기준 2026 교육비 지출별 세액공제 비교 (15% · 지방세 포함 16.5%)",
          subtitle: "공제 한도: 본인 전액 / 대학생 1인 연 900만 원(2026 소득요건 폐지) / 취학 전·초·중·고(초1·2 예체능 학원비 포함) 1인 연 300만 원.",
          headers: [
            { label: "교육비 지출 시나리오" },
            { label: "교육비 세액공제(국세)", num: true },
            { label: "결정세액 합계", num: true },
            { label: "예상 정산 결과", num: true }
          ],
          rows: [
            { current: false, cells: ["교육비 없음 (자녀 1명 기준)", "0원", Calc.formatWon(eduBase.determinedTotalTax), fmtRefVal(eduBase)] },
            { current: false, cells: ["초등 1·2학년 예체능 학원비 200만 원", Calc.formatWon(eduElem200.educationCredit), Calc.formatWon(eduElem200.determinedTotalTax), fmtRefVal(eduElem200)] },
            { current: true, cells: ["초등 1·2학년 예체능 학원비 300만 원 (한도)", Calc.formatWon(eduElem300.educationCredit), Calc.formatWon(eduElem300.determinedTotalTax), fmtRefVal(eduElem300)] },
            { current: false, cells: ["대학생 등록금 600만 원 (소득요건 폐지)", Calc.formatWon(eduUniv600.educationCredit), Calc.formatWon(eduUniv600.determinedTotalTax), fmtRefVal(eduUniv600)] },
            { current: false, cells: ["대학생 등록금 900만 원 (연 한도)", Calc.formatWon(eduUniv900.educationCredit), Calc.formatWon(eduUniv900.determinedTotalTax), fmtRefVal(eduUniv900)] }
          ]
        }),
        faqs: [
          { q: "초등학생 학원비도 2026년부터 교육비 공제가 되나요?", a: "네, 2026년 귀속부터 만 9세 미만 초등학교 저학년(1·2학년)의 태권도·수영·피아노·미술 등 예체능 학원비·체육시설 수강료가 교육비 세액공제(15%, 지방세 포함 16.5%) 대상에 포함됩니다. 국어·영어·수학 등 일반 교과 학원비는 제외되며, 학원 영수증을 직접 챙겨야 할 수 있습니다." },
          { q: "대학생 자녀가 아르바이트를 해도 교육비 공제가 되나요?", a: "네, 2026년 귀속부터 대학생 자녀 교육비 세액공제(연 900만 원 한도, 15%)의 연간 소득금액 100만 원 이하 요건이 폐지되어 아르바이트·인턴 소득이 있는 대학생 자녀의 등록금도 공제받을 수 있습니다. 다만 인적공제(기본공제 150만 원)의 소득요건은 기존대로 유지됩니다." },
          { q: "교육비 공제 한도는 자녀 1명당 얼마인가요?", a: "본인 교육비(대학원·직업능력개발 포함)는 한도 없이 전액, 대학생 자녀는 1명당 연 900만 원, 취학 전 아동과 초·중·고등학생(초등 1·2학년 예체능 학원비·교복비 50만 원·현장체험학습비 30만 원 포함)은 1명당 연 300만 원 한도로 15%(지방소득세 포함 16.5%)가 세액공제됩니다." }
        ]
      }
    ];

    topicSpecs.forEach((tp, idx) => {
      const prev = idx > 0 ? { href: `/year-end-tax/${topicSpecs[idx - 1].slug}/`, label: topicLabelMap[topicSpecs[idx - 1].slug] } : null;
      const next = idx < topicSpecs.length - 1 ? { href: `/year-end-tax/${topicSpecs[idx + 1].slug}/`, label: topicLabelMap[topicSpecs[idx + 1].slug] } : null;
      const tpRelated = renderRelatedCalcs(tp.relatedItems);
      writePage(
        `/year-end-tax/${tp.slug}/`,
        renderLayout({
          routePath: `/year-end-tax/${tp.slug}/`,
          title: tp.title,
          description: tp.description,
          appendSiteName: false,
          activeNav: "year-end-tax",
          priority: "0.85",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "연말정산 계산기", href: "/year-end-tax/" },
            { label: topicLabelMap[tp.slug], href: `/year-end-tax/${tp.slug}/` }
          ],
          featureList: tp.featureList,
          faqs: tp.faqs,
          bodyHtml: `
            <header class="page-head">
              <div class="page-head-row">
                <h1>${tp.h1}</h1>
                <span class="meta-tag">2026 귀속 기준</span>
                ${renderDdayBadge()}
              </div>
              <p class="subtitle">${tp.sub}</p>
            </header>
            ${renderWidget(tp.defGross, tp.slug)}
            ${renderAdSlot("pseoMid")}
            ${tp.table}
            ${tp.extraHtml || ""}
            ${topicMatrixLinks(tp.slug)}
            ${renderTaxTipsSection("yearEndTax")}
            ${renderOfficialLinks("yearEndTax")}
            ${tpRelated}
            ${renderPrevNext(prev, next)}
            ${renderFaqSection(tp.faqs)}
            ${matrixLinks(null)}
          `
        })
      );
    });

    /* 검색 클릭이 나온 연봉 3,000·3,500 페이지 전용 해설: 결정세액이 0원이 되는 지점 이후엔 환급이 더 늘지 않음 */
    function renderYearEndBandNote(m, label, mid) {
      if (m !== 3000 && m !== 3500) return "";
      const p = { gross: m * 10000, dependents: 1, creditCard: 1200 * 10000, debitCash: 600 * 10000 };
      const noPension = Calc.calcYearEndTax({ ...p, pensionIrp: 0 });
      const morePension = Calc.calcYearEndTax({ ...p, pensionIrp: 600 * 10000 });
      const shifted = Calc.calcYearEndTax({ ...p, creditCard: 600 * 10000, debitCash: 1200 * 10000, pensionIrp: 300 * 10000 });
      const won = (r) => Calc.formatWon(Math.abs(r.refundAmount));
      const body = mid.determinedTotalTax === 0
        ? `<p>연봉 ${label}이면 기본 가정(카드 1,800만 원·연금저축 300만 원)에서 이미 <strong>결정세액이 0원</strong>입니다. 이때 환급은 1년 동안 월급에서 떼인 세금(${Calc.formatWon(mid.prepaidTax)})을 전부 돌려받는 것이 최대입니다.</p>
          <p>연금저축을 하나도 안 넣었다면 환급은 ${won(noPension)}이지만, 300만 원을 넣으면 ${won(mid)}으로 늘어납니다. 그런데 600만 원으로 늘려도 ${won(morePension)}으로 같습니다. 더 깎을 세금이 남아 있지 않기 때문입니다. 이 연봉대에서는 연금저축을 공제용으로 많이 넣기보다, 결정세액을 0원으로 만드는 데까지만 챙기면 충분합니다.</p>`
        : `<p>연봉 ${label}이면 기본 가정(카드 1,800만 원·연금저축 300만 원)에서 결정세액이 <strong>${Calc.formatWon(mid.determinedTotalTax)}</strong> 남고, 예상 환급은 ${won(mid)}입니다.</p>
          <p>연금저축을 300만 원 더 넣으면(총 600만 원) 결정세액이 ${Calc.formatWon(morePension.determinedTotalTax)}이 되어 환급이 <strong>${won(morePension)}</strong>으로 늘고, 같은 지출 중 신용카드 600만 원을 체크카드로 돌리면 ${won(shifted)}이 됩니다. 결정세액이 0원이 된 뒤에는 공제를 더 받아도 돌려받을 세금이 없으니, 남은 결정세액만큼만 준비하는 것이 효율적입니다.</p>`;
      return `
        <section class="section-block prose-sheet" data-band-note="year-end-tax" aria-label="연봉 ${label} 연말정산 해설">
          <h2>연봉 ${label}, 환급이 더 늘지 않는 지점</h2>
          ${body}
          <p class="muted small">계산 기준: 1인 가구, 근로소득 간이세액표 100% 원천징수 추정. 실제 기납부세액은 원천징수영수증에서 확인하세요.</p>
        </section>`;
    }

    grossPresets.forEach((m, idx) => {
      const label = formatKoreanManwonLabel(m);
      const shortGross = m === 10000 ? "1억" : String(m);
      const base = Calc.calcYearEndTax({ gross: m * 10000, dependents: 1 });
      const mid = Calc.calcYearEndTax({ gross: m * 10000, dependents: 1, creditCard: 1200 * 10000, debitCash: 600 * 10000, pensionIrp: 300 * 10000 });
      const full = Calc.calcYearEndTax({ gross: m * 10000, dependents: 1, creditCard: 1200 * 10000, debitCash: 800 * 10000, pensionIrp: 600 * 10000, monthlyRentAnnual: m <= 8000 ? 600 * 10000 : 0 });
      const fam = Calc.calcYearEndTax({ gross: m * 10000, dependents: 3, children: 2, creditCard: 1500 * 10000, debitCash: 800 * 10000, pensionIrp: 300 * 10000 });
      const prev = idx > 0 ? { href: `/year-end-tax/${grossPresets[idx - 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(grossPresets[idx - 1])}` } : null;
      const next = idx < grossPresets.length - 1 ? { href: `/year-end-tax/${grossPresets[idx + 1]}-manwon/`, label: `연봉 ${formatKoreanManwonLabel(grossPresets[idx + 1])}` } : null;
      const fmtRef = (r) => (r.refundAmount >= 0 ? "환급 +" : "추가납부 -") + Calc.formatWon(Math.abs(r.refundAmount));
      const descRefPhrase = mid.refundAmount >= 0
        ? `예상 환급금은 +${Calc.formatWon(mid.refundAmount)}`
        : `예상 추가납부액은 -${Calc.formatWon(Math.abs(mid.refundAmount))}`;
      const salaryFaqs = [
        {
          q: `연봉 ${label}이면 2026년 귀속 연말정산 환급금을 얼마나 받나요?`,
          a: `1인 가구·간이세액표 100% 원천징수 기준으로 신용카드 1,200만·체크카드 600만·연금저축 300만 원을 적용하면 최종 결정세액은 ${Calc.formatWon(mid.determinedTotalTax)}, 예상 정산 결과는 ${fmtRef(mid)}입니다. 카드·월세·연금·교육비 지출에 따라 환급액이 크게 달라집니다.`
        },
        {
          q: `연봉 ${label} 직장인이 12월에 환급금을 늘리려면 무엇을 하면 되나요?`,
          a: `총급여 25%(${formatKoreanManwonLabel(Math.round(m * 0.25))})를 넘긴 카드 사용분은 체크카드·현금영수증(30%)으로 전환하고, 12월 31일 전 연금저축·IRP 납입(최대 900만 원, ${m <= 5500 ? "16.5%" : "13.2%"} 공제)${m <= 8000 ? "과 무주택 월세 세액공제(연 1,000만 원 한도)" : ""} 및 고향사랑기부금 10만 원을 챙기면 결정세액을 크게 줄일 수 있습니다.`
        },
        {
          q: "기납부세액을 모르면 어떻게 계산하나요?",
          a: "위 계산기의 기납부세액 칸을 비워 두면 2026년 근로소득 간이세액표 100% 기준 1년 원천징수 예상액이 자동 적용됩니다. 정확한 환급액을 보려면 급여명세서의 소득세·지방소득세 합계 또는 홈택스 원천징수영수증 기납부세액을 입력해 주세요."
        }
      ];
      const hasIndexedSalaryPage = indexedSalarySet.has(m);
      const salaryRelated = renderRelatedCalcs([
        { title: "2026 연말정산 환급금 계산기", desc: "2026 확정 세법 개정 비교표와 전체 공제 항목 한눈에 보기", href: "/year-end-tax/" },
        { title: hasIndexedSalaryPage ? `연봉 ${label} 월 실수령액` : "2026 연봉 실수령액 계산기", desc: "2026 4대보험과 매달 떼는 근로소득세 상세 확인", href: hasIndexedSalaryPage ? `/salary/${m}-manwon/` : "/salary/" },
        { title: "신용카드 공제한도 계산기", desc: `연봉 ${label} 25% 문턱(${formatKoreanManwonLabel(Math.round(m * 0.25))})과 자녀 추가한도 확인`, href: "/year-end-tax/card-deduction/" },
        { title: "맞벌이 연말정산 절세 계산기", desc: "부부 부양가족·의료비 최적 몰아주기 조합 찾기", href: "/couple-tax/" }
      ]);
      const cmp = renderCompareTable({
        title: `연봉 ${label} 공제 유형별 연말정산 환급액 비교`,
        subtitle: "간이세액표 100% 원천징수 추정 기준이며, 공제 항목에 따라 최종 결정세액과 환급액이 크게 달라집니다.",
        headers: [
          { label: "공제 시나리오" },
          { label: "과세표준", num: true },
          { label: "결정세액 합계", num: true },
          { label: "예상 환급 / 납부", num: true }
        ],
        rows: [
          { current: false, cells: ["1인 기본 공제만 (4대보험·인적)", Calc.formatWon(base.taxBase), Calc.formatWon(base.determinedTotalTax), fmtRef(base)] },
          { current: true, cells: ["1인 카드 1,800만 + 연금 300만", Calc.formatWon(mid.taxBase), Calc.formatWon(mid.determinedTotalTax), fmtRef(mid)] },
          { current: false, cells: [m <= 8000 ? "1인 카드 2,000만 + 연금 600만 + 월세 600만" : "1인 카드 2,000만 + 연금 600만", Calc.formatWon(full.taxBase), Calc.formatWon(full.determinedTotalTax), fmtRef(full)] },
          { current: false, cells: ["부양가족 3명(자녀 2명) + 연금 300만", Calc.formatWon(fam.taxBase), Calc.formatWon(fam.determinedTotalTax), fmtRef(fam)] }
        ]
      });
      writePage(
        `/year-end-tax/${m}-manwon/`,
        renderLayout({
          routePath: `/year-end-tax/${m}-manwon/`,
          title: `연봉 ${shortGross} 연말정산 환급금 2026 · 예상 ${fmtShortRef(mid)}`,
          description: `연봉 ${label}이면 기본 가정에서 2026년 귀속 연말정산 ${descRefPhrase}입니다. 내 카드·연금저축·월세·교육비를 넣어 환급액을 자동 계산해 보세요.`,
          appendSiteName: false,
          activeNav: "year-end-tax",
          priority: "0.8",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "연말정산 계산기", href: "/year-end-tax/" },
            { label: `연봉 ${label}`, href: `/year-end-tax/${m}-manwon/` }
          ],
          featureList: [
            `연봉 ${label} 2026년 귀속 연말정산 예상 환급금 자동 계산`,
            "4가지 공제 시나리오별 과세표준·결정세액 비교표",
            "신용카드·연금저축·월세·의료비·교육비 실시간 반영"
          ],
          faqs: salaryFaqs,
          bodyHtml: `
            <header class="page-head">
              <div class="page-head-row">
                <h1>${DATA.year} 연봉 ${label} 연말정산 환급금 계산기</h1>
                ${renderDdayBadge()}
              </div>
              <p class="subtitle">카드 1,800만 원·연금저축 300만 원 납입 기준 결정세액은 <strong>${Calc.formatWon(mid.determinedTotalTax)}</strong>, 예상 정산액은 <strong>${fmtRef(mid)}</strong>입니다.</p>
            </header>
            ${renderWidget(m)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderYearEndBandNote(m, label, mid)}
            ${topicMatrixLinks(null)}
            ${renderTaxTipsSection("yearEndTax")}
            ${renderAffiliateCard("yearEndTax")}
            ${renderOfficialLinks("yearEndTax")}
            ${salaryRelated}
            ${renderPrevNext(prev, next)}
            ${renderFaqSection(salaryFaqs)}
            ${matrixLinks(m)}
          `
        })
      );
    });
  }

  /* 11. 맞벌이 부부 연말정산 절세 계산기 */
  function buildCoupleTaxPage() {
    const couplePresets = [
      { slug: "5000-4000", h: 5000, w: 4000 },
      { slug: "6000-4000", h: 6000, w: 4000 },
      { slug: "7000-4000", h: 7000, w: 4000 },
      { slug: "7000-5000", h: 7000, w: 5000 },
      { slug: "8000-5000", h: 8000, w: 5000 },
      { slug: "8000-6000", h: 8000, w: 6000 },
      { slug: "10000-5000", h: 10000, w: 5000 },
      { slug: "10000-7000", h: 10000, w: 7000 }
    ];

    function renderWidget(defH, defW) {
      const res = Calc.calcCoupleTax({
        husbandGross: defH * 10000,
        wifeGross: defW * 10000,
        children: 1,
        otherDeps: 1,
        sharedMedical: 300 * 10000,
        sharedEducation: 200 * 10000,
        sharedCard: 1500 * 10000
      });
      const b = res.best;
      return `
          <section class="calc-grid">
            <div class="sheet">
              <h2 class="sheet-title">부부 연봉 및 공유 공제 입력</h2>
              <div class="field-row">
                <div class="field">
                  <label for="cp-husband">남편 총급여</label>
                  <div class="input-wrap"><input id="cp-husband" type="number" min="0" step="100" value="${defH}" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="cp-wife">아내 총급여</label>
                  <div class="input-wrap"><input id="cp-wife" type="number" min="0" step="100" value="${defW}" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="cp-children">자녀 수 (세액공제 대상)</label>
                  <div class="input-wrap"><input id="cp-children" type="number" min="0" max="5" step="1" value="1" /><span class="input-unit">명</span></div>
                </div>
                <div class="field">
                  <label for="cp-other-deps">기타 부양가족 (부모님 등)</label>
                  <div class="input-wrap"><input id="cp-other-deps" type="number" min="0" max="6" step="1" value="1" /><span class="input-unit">명</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="cp-medical">부부 본인 의료비 합계 (몰아주기 가능)</label>
                  <div class="input-wrap"><input id="cp-medical" type="number" min="0" step="50" value="300" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="cp-education">자녀·부양가족 교육비 (기본공제자 귀속)</label>
                  <div class="input-wrap"><input id="cp-education" type="number" min="0" step="50" value="200" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="field">
                <label for="cp-card">생활비 카드·체크카드 지출 (한쪽 집중 가능액)</label>
                <div class="input-wrap"><input id="cp-card" type="number" min="0" step="100" value="1500" /><span class="input-unit">만 원</span></div>
              </div>
              <p class="calc-note">부양가족 교육비는 기본공제를 받는 배우자에게만 귀속되는 세법 규정을 준수하며, 모든 합법 조합 중 합산 결정세액이 최소인 조합을 찾아줍니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">맞벌이 최적 절세 조합</h2>
              <div class="result-summary">
                <div class="result-label">최적 배분 시 부부 합산 결정세액</div>
                <div class="result-main num" id="res-cp-main">${Calc.formatWon(b.totalTax)}</div>
                <div class="result-sub num" id="res-cp-sub">최적 배분 시 최악 조합 대비 연 ${Calc.formatWon(res.maxSavings)} 절세!</div>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>추천 부양가족 배분</th><td id="res-cp-dep-split">남편 ${b.hChild + b.hOther}명 · 아내 ${b.wChild + b.wOther}명</td></tr>
                  <tr><th>추천 의료비 몰아주기</th><td id="res-cp-med-split">${b.medTo === "H" ? "남편 몰아주기 유리" : "아내 몰아주기 유리"}</td></tr>
                  <tr><th>추천 교육비 몰아주기</th><td id="res-cp-edu-split">${b.eduTo === "H" ? "남편 몰아주기 유리" : "아내 몰아주기 유리"}</td></tr>
                  <tr><th>추천 생활비 카드</th><td id="res-cp-card-split">${b.cardTo === "H" ? "남편 카드 사용 유리" : "아내 카드 사용 유리"}</td></tr>
                  <tr><th>최적 조합 각자 세액</th><td id="res-cp-best-each">남편 ${Calc.formatWon(b.husbandTax)} + 아내 ${Calc.formatWon(b.wifeTax)}</td></tr>
                  <tr><th>남편에게 전부 몰아줄 때</th><td id="res-cp-all-h">${Calc.formatWon(res.allHusband.totalTax)}</td></tr>
                  <tr><th>아내에게 전부 몰아줄 때</th><td id="res-cp-all-w">${Calc.formatWon(res.allWife.totalTax)}</td></tr>
                  <tr class="total-row"><th>최대 절세 효과</th><td id="res-cp-savings">${Calc.formatWon(res.maxSavings)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("cp")}
            </div>
          </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>맞벌이 부부 연봉 조합별 절세 시뮬레이션</h2>
        <div class="link-matrix">
          ${couplePresets.map((c) => `<a class="matrix-pill ${current === c.slug ? "current" : ""}" href="/couple-tax/${c.slug}/">${formatKoreanManwonLabel(c.h)} · ${formatKoreanManwonLabel(c.w)}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "맞벌이 부부는 무조건 연봉 높은 쪽에 부양가족을 몰아주는 게 유리한가요?",
        a: "부부 연봉 차이가 크면 고소득자에게 몰아주는 것이 유리하지만, 연봉이 비슷하거나 공제 항목이 많으면 두 사람의 과세표준 누진구간(15%·24%·35%)을 함께 낮추도록 나누어 배정하는 편이 합산 세금이 더 적게 나오는 경우가 많습니다."
      },
      {
        q: "의료비는 부양가족 공제를 받지 않은 배우자가 공제받아도 되나요?",
        a: "배우자 본인의 의료비는 소득 요건과 무관하게 지출한 배우자가 공제받을 수 있습니다. 다만 자녀·부모님 등 부양가족의 의료비·교육비·보험료는 해당 가족의 기본공제를 받는 배우자만 공제 가능합니다."
      },
      {
        q: "자녀 교육비와 보험료도 따로 나눠서 공제받을 수 있나요?",
        a: "아니요. 자녀의 교육비·보장성 보험료·기부금은 해당 자녀의 기본공제(150만 원)를 받는 배우자만 공제할 수 있습니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "맞벌이 항목별 몰아주기 비교", desc: "카드 명의자·의료비 3% 문턱·교육비 규칙표와 항목별 유불리", href: "/year-end-tax/couple-deduction/" },
      { title: "2026 연말정산 환급금 계산기", desc: "개인별 상세 카드·연금·월세·교육비 공제 시뮬레이션", href: "/year-end-tax/" },
      { title: "의료비 세액공제 계산기", desc: "총급여 3% 문턱 비교 및 맞벌이 의료비 몰아주기", href: "/year-end-tax/medical-deduction/" },
      { title: "신용카드 공제한도 계산기", desc: "총급여 25% 황금비율과 2026 자녀 추가 공제한도", href: "/year-end-tax/card-deduction/" }
    ]);

    writePage(
      "/couple-tax/",
      renderLayout({
        routePath: "/couple-tax/",
        title: `${DATA.year} 맞벌이 부부 연말정산 절세 계산기 (최적 몰아주기 자동 탐색)`,
        description: "부부 각자의 연봉과 자녀·부모님 부양가족, 의료비·교육비·카드 지출을 입력하면 부부 합산 세금이 가장 적은 최적 배분 조합을 자동 계산합니다.",
        activeNav: "couple-tax",
        priority: "0.95",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "맞벌이 절세 계산기", href: "/couple-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 맞벌이 부부 연말정산 절세 계산기</h1>
              <span class="meta-tag">최적 조합 자동 탐색</span>
            </div>
            <p class="subtitle">부양가족과 의료비·교육비·카드를 누구에게 몰아줘야 부부 합산 세금이 가장 적은지 세법상 귀속 요건을 지켜 자동 비교합니다.</p>
          </header>
          ${renderWidget(7000, 4500)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("coupleTax")}
          ${renderAffiliateCard("coupleTax")}
          ${renderOfficialLinks("coupleTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    couplePresets.forEach((c, idx) => {
      const hLab = formatKoreanManwonLabel(c.h);
      const wLab = formatKoreanManwonLabel(c.w);
      const res = Calc.calcCoupleTax({ husbandGross: c.h * 10000, wifeGross: c.w * 10000, children: 1, otherDeps: 1, sharedMedical: 3000000, sharedEducation: 2000000, sharedCard: 15000000 });
      const b = res.best;
      const prev = idx > 0 ? { href: `/couple-tax/${couplePresets[idx - 1].slug}/`, label: `${formatKoreanManwonLabel(couplePresets[idx - 1].h)}·${formatKoreanManwonLabel(couplePresets[idx - 1].w)}` } : null;
      const next = idx < couplePresets.length - 1 ? { href: `/couple-tax/${couplePresets[idx + 1].slug}/`, label: `${formatKoreanManwonLabel(couplePresets[idx + 1].h)}·${formatKoreanManwonLabel(couplePresets[idx + 1].w)}` } : null;
      const cmp = renderCompareTable({
        title: `맞벌이 ${hLab} · ${wLab} 배분 전략별 합산 결정세액`,
        subtitle: "자녀 1명·기타 부양가족 1명·의료비 300만·교육비 200만·생활비 카드 1,500만 원 기준입니다.",
        headers: [
          { label: "공제 배분 방식" },
          { label: "남편 결정세액", num: true },
          { label: "아내 결정세액", num: true },
          { label: "부부 합산 세액", num: true }
        ],
        rows: [
          { current: true, cells: ["추천 최적 조합", Calc.formatWon(b.husbandTax), Calc.formatWon(b.wifeTax), Calc.formatWon(b.totalTax)] },
          { current: false, cells: ["남편에게 전부 몰아주기", Calc.formatWon(res.allHusband.husbandTax), Calc.formatWon(res.allHusband.wifeTax), Calc.formatWon(res.allHusband.totalTax)] },
          { current: false, cells: ["아내에게 전부 몰아주기", Calc.formatWon(res.allWife.husbandTax), Calc.formatWon(res.allWife.wifeTax), Calc.formatWon(res.allWife.totalTax)] }
        ]
      });
      writePage(
        `/couple-tax/${c.slug}/`,
        renderLayout({
          routePath: `/couple-tax/${c.slug}/`,
          title: `맞벌이 연봉 ${hLab} · ${wLab} 연말정산 최적 절세 (최대 ${Calc.formatWon(res.maxSavings)} 절세)`,
          description: `남편 ${hLab}·아내 ${wLab} 맞벌이 부부의 부양가족·의료비·교육비·카드 최적 배분 시 합산 결정세액은 ${Calc.formatWon(b.totalTax)}입니다.`,
          activeNav: "couple-tax",
          priority: "0.8",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "맞벌이 절세", href: "/couple-tax/" },
            { label: `${hLab} · ${wLab}`, href: `/couple-tax/${c.slug}/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>맞벌이 ${hLab} · ${wLab} 연말정산 절세</h1>
              <p class="subtitle">최적 공제 배분 시 부부 합산 세액은 <strong>${Calc.formatWon(b.totalTax)}</strong>이며, 최악 조합 대비 연 <strong>${Calc.formatWon(res.maxSavings)}</strong>을 절세합니다.</p>
            </header>
            ${renderWidget(c.h, c.w)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("coupleTax")}
            ${renderAffiliateCard("coupleTax")}
            ${renderOfficialLinks("coupleTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(c.slug)}
          `
        })
      );
    });
  }

  /* 12. 사업소득금액 · 종합소득세 계산기 */
  function buildBusinessTaxPages() {
    const revPresets = [3000, 5000, 7000, 10000, 15000, 20000];

    function renderWidget(defaultRevManwon) {
      const res = Calc.calcBusinessIncomeTax({
        revenue: defaultRevManwon * 10000,
        expenseMode: "simple",
        expenseRate: 64.1,
        dependents: 1,
        yellowUmbrella: 300 * 10000,
        pensionIrp: 0,
        autoPrepaid33: true
      });
      const isRefund = res.balanceDue < 0;
      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">매출 · 경비 · 공제 입력</h2>
            <div class="field">
              <label for="biz-revenue">연간 총수입금액 (연 매출)</label>
              <div class="input-wrap"><input id="biz-revenue" type="number" min="0" step="100" value="${defaultRevManwon}" /><span class="input-unit">만 원</span></div>
              <div class="preset-row" id="biz-presets">
                <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
                <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
                <button type="button" class="chip-btn" data-preset="10000">1억</button>
                <button type="button" class="chip-btn" data-preset="20000">2억</button>
              </div>
            </div>
            <div class="field">
              <label for="biz-mode">필요경비 계산 방식</label>
              <select id="biz-mode">
                <option value="simple" selected>추계 신고 (단순경비율 적용)</option>
                <option value="actual">장부 기장 (실제 필요경비 입력)</option>
              </select>
            </div>
            <div class="field" id="biz-rate-field">
              <label for="biz-rate">업종 단순경비율 (%)</label>
              <div class="input-wrap"><input id="biz-rate" type="number" min="0" max="95" step="0.1" value="64.1" /><span class="input-unit">%</span></div>
              <div class="preset-row" id="biz-rate-presets">
                <button type="button" class="chip-btn" data-preset="64.1">프리랜서·IT 64.1%</button>
                <button type="button" class="chip-btn" data-preset="61.7">강사·자문 61.7%</button>
                <button type="button" class="chip-btn" data-preset="86.0">도소매 86.0%</button>
                <button type="button" class="chip-btn" data-preset="89.7">음식점 89.7%</button>
              </div>
            </div>
            <div class="field" id="biz-exp-field" hidden>
              <label for="biz-actual-exp">연간 실제 필요경비</label>
              <div class="input-wrap"><input id="biz-actual-exp" type="number" min="0" step="100" value="3000" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="biz-deps">인적공제 (본인 포함)</label>
                <div class="input-wrap"><input id="biz-deps" type="number" min="1" max="10" step="1" value="1" /><span class="input-unit">명</span></div>
              </div>
              <div class="field">
                <label for="biz-yellow">노란우산공제 납입액</label>
                <div class="input-wrap"><input id="biz-yellow" type="number" min="0" max="600" step="50" value="300" /><span class="input-unit">만 원</span></div>
              </div>
            </div>
            <div class="field">
              <label for="biz-pension">연금저축 + IRP 납입액</label>
              <div class="input-wrap"><input id="biz-pension" type="number" min="0" max="900" step="50" value="0" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field">
              <label class="checkbox-row"><input id="biz-auto33" type="checkbox" checked /><span>기납부세액 3.3% 자동 반영 (프리랜서 원천징수 기준)</span></label>
            </div>
            <div class="field" id="biz-prepaid-field" hidden>
              <label for="biz-prepaid">기납부세액 (중간예납 등 직접 입력)</label>
              <div class="input-wrap"><input id="biz-prepaid" type="number" min="0" step="10" value="0" /><span class="input-unit">만 원</span></div>
            </div>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">사업소득금액 · 5월 종소세 산출</h2>
            <div class="result-summary">
              <div class="result-label" id="res-biz-label">${isRefund ? "5월 종합소득세 예상 환급액" : "5월 종합소득세 예상 납부액"}</div>
              <div class="result-main num" id="res-biz-main">${(isRefund ? "+" : "") + Calc.formatWon(Math.abs(res.balanceDue))}</div>
              <div class="result-sub num" id="res-biz-sub">사업소득금액 ${Calc.formatWon(res.businessIncome)} · 결정세액 ${Calc.formatWon(res.totalTax)}</div>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>인정 필요경비</th><td id="res-biz-exp">${negWon(res.recognizedExpenses)}</td></tr>
                <tr><th>사업소득금액 (매출 - 경비)</th><td id="res-biz-income">${Calc.formatWon(res.businessIncome)}</td></tr>
                <tr><th>노란우산 소득공제</th><td id="res-biz-yellow">${negWon(res.yellowDeduction)} (한도 ${Calc.formatWon(res.yellowLimit)})</td></tr>
                <tr><th>종합소득 과세표준</th><td id="res-biz-base">${Calc.formatWon(res.taxBase)} (${Math.round(res.marginalRate * 100)}% 구간)</td></tr>
                <tr><th>결정세액 합계 (지방세 포함)</th><td id="res-biz-total">${Calc.formatWon(res.totalTax)}</td></tr>
                <tr><th>기납부세액 (3.3% 등)</th><td id="res-biz-prepaid">${negWon(res.prepaidTax)}</td></tr>
                <tr class="total-row"><th>최종 5월 정산액</th><td id="res-biz-due">${(isRefund ? "환급 " : "납부 ") + Calc.formatWon(Math.abs(res.balanceDue))}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("biz")}
          </div>
        </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>연 매출별 사업소득금액 · 종합소득세</h2>
        <div class="link-matrix">
          ${revPresets.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/business-tax/${m}-manwon/">매출 ${formatKoreanManwonLabel(m)}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "사업소득금액과 연 매출(총수입금액)은 어떻게 다른가요?",
        a: "연 매출에서 필요경비를 뺀 순이익이 '사업소득금액'입니다. 종합소득세 세율, 노란우산공제 한도, 건강보험 피부양자 판정은 모두 매출이 아닌 사업소득금액을 기준으로 합니다."
      },
      {
        q: "프리랜서 3.3%를 떼고 받았는데 5월에 환급받나요, 더 내나요?",
        a: "결정세액이 1년간 미리 낸 3.3%(기납부세액)보다 적으면 환급, 많으면 차액을 추가 납부합니다. 연 수입이 3,000만~4,000만 원 이하이고 단순경비율 대상이면 환급되는 경우가 많습니다."
      },
      {
        q: "단순경비율은 누구나 적용할 수 있나요?",
        a: "아니요. 업종별 직전 연도 수입금액 기준(예: 인적용역 프리랜서는 직전 연도 3,600만 원 미만이고 당해 연도 7,500만 원 미만)을 충족해야 합니다. 기준을 넘으면 기준경비율이나 장부 기장으로 신고해야 합니다."
      },
      {
        q: "노란우산공제는 종합소득세에서 얼마까지 공제되나요?",
        a: "2026년 기준 사업소득금액 4,000만 원 이하는 연 600만 원, 4,000만~6,000만 원 이하는 500만 원, 6,000만~1억 원 이하는 400만 원, 1억 원 초과는 200만 원까지 소득공제됩니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "프리랜서 3.3% 계산기", desc: "건별 계약금에서 3.3% 공제 및 세전 역산", href: "/freelancer/" },
      { title: "부가가치세 계산기", desc: "일반·간이과세자 부가세 납부세액 확인", href: "/vat/" },
      { title: "기타소득세 8.8%", desc: "일시적 강연료·원고료 원천징수 비교", href: "/other-income/" }
    ]);

    writePage(
      "/business-tax/",
      renderLayout({
        routePath: "/business-tax/",
        title: `${DATA.year} 사업소득금액 · 종합소득세 계산기 (단순경비율·노란우산·3.3% 환급)`,
        description: "프리랜서와 개인사업자의 연 매출·단순경비율(또는 실제 경비)·노란우산공제·기납부 3.3%를 반영해 사업소득금액과 5월 종합소득세 납부·환급액을 계산합니다.",
        activeNav: "business-tax",
        priority: "0.95",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "사업소득·종합소득세", href: "/business-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 사업소득금액 · 종합소득세 계산기</h1>
              <span class="meta-tag">2026 노란우산 600만 반영</span>
            </div>
            <p class="subtitle">연 매출과 경비율(또는 실제 경비)로 사업소득금액과 5월 종합소득세 납부·환급액을 계산합니다.</p>
          </header>
          ${renderWidget(5000)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("businessTax")}
          ${renderAffiliateCard("businessTax")}
          ${renderPartnerCard("businessTax")}
          ${renderOfficialLinks("businessTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    /* 매출 구간별 단순경비율 적용 가능 여부 (인적용역 프리랜서 기준, 소득세법 시행령 제143조 제4항·제208조 제5항).
       7,500만 원 이상이면 신규 사업자라도 단순경비율을 쓸 수 없으므로 장부(실제 경비) 기준 결과를 함께 보여 줍니다. */
    const BIZ_SIMPLE_PREV_LIMIT = 3600; // 직전 연도 수입금액(만 원) 미만: 인적용역 경비율 기준
    const BIZ_BOOK_LIMIT = 7500; // 해당 연도 수입금액(만 원) 미만: 인적용역 기장의무 기준
    function renderBizRateNote(m, label, res) {
      const scen = [
        { lbl: "단순경비율 64.1% (참고값)", r: res, cur: m < BIZ_BOOK_LIMIT },
        { lbl: "장부 · 실제 경비 40%", r: Calc.calcBusinessIncomeTax({ revenue: m * 10000, expenseMode: "actual", actualExpenses: m * 10000 * 0.4, dependents: 1, autoPrepaid33: true }), cur: m >= BIZ_BOOK_LIMIT },
        { lbl: "장부 · 실제 경비 20%", r: Calc.calcBusinessIncomeTax({ revenue: m * 10000, expenseMode: "actual", actualExpenses: m * 10000 * 0.2, dependents: 1, autoPrepaid33: true }), cur: false }
      ];
      let verdict;
      if (m >= BIZ_BOOK_LIMIT) {
        verdict = `<p><strong>연 매출 ${label}은 ②의 ${formatKoreanManwonLabel(BIZ_BOOK_LIMIT)} 기준 이상이라, 올해 처음 시작한 사업자라도 단순경비율(64.1%)을 쓸 수 없습니다.</strong> 위 계산기의 단순경비율 결과는 비교용 참고값이고, 실제 신고는 장부(실제 경비)나 기준경비율로 해야 합니다. 직전 연도 수입도 ${formatKoreanManwonLabel(BIZ_BOOK_LIMIT)} 이상이었다면 복식부기의무자입니다.</p>
        <p>경비 증빙을 얼마나 갖췄느냐에 따라 세금이 크게 갈립니다. 실제 경비가 매출의 40%이면 결정세액은 <strong>${Calc.formatWon(scen[1].r.totalTax)}</strong>, 20%이면 <strong>${Calc.formatWon(scen[2].r.totalTax)}</strong>으로, 단순경비율 참고값(${Calc.formatWon(res.totalTax)})보다 많습니다.</p>`;
      } else if (m >= BIZ_SIMPLE_PREV_LIMIT) {
        verdict = `<p>연 매출 ${label}은 ②는 충족하지만, <strong>작년에도 ${formatKoreanManwonLabel(BIZ_SIMPLE_PREV_LIMIT)} 이상 벌었다면 ①에 걸려 단순경비율 대상이 아닙니다</strong>(기준경비율 또는 장부). 위 단순경비율 결과는 올해 처음 시작했거나 작년 수입이 ${formatKoreanManwonLabel(BIZ_SIMPLE_PREV_LIMIT)} 미만인 경우에만 맞습니다.</p>`;
      } else {
        verdict = `<p>연 매출 ${label}은 두 기준 모두 아래라 대부분 단순경비율 대상입니다. 다만 의사·변호사·세무사 같은 전문직과 현금영수증 가맹 의무를 지키지 않은 사업자는 수입과 관계없이 제외됩니다.</p>`;
      }
      const table = renderCompareTable({
        title: `연 매출 ${label} 신고 방식별 종합소득세 비교`,
        subtitle: "인적공제 1명·3.3% 기납부 기준입니다. 장부 신고는 증빙이 있는 실제 경비만 인정됩니다.",
        headers: [{ label: "신고 방식" }, { label: "사업소득금액", num: true }, { label: "결정세액 합계", num: true }, { label: "5월 정산액", num: true }],
        rows: scen.map((s) => ({ current: s.cur, cells: [s.lbl, Calc.formatWon(s.r.businessIncome), Calc.formatWon(s.r.totalTax), (s.r.balanceDue < 0 ? "환급 " : "납부 ") + Calc.formatWon(Math.abs(s.r.balanceDue))] }))
      });
      return `
        <section class="section-block prose-sheet" data-band-note="business-tax" aria-label="연 매출 ${label} 단순경비율 적용 여부">
          <h2>연 매출 ${label}, 단순경비율을 쓸 수 있을까</h2>
          <p>장부 없이 신고할 때 쓰는 단순경비율은 누구나 쓸 수 있는 것이 아닙니다. 강사·작가·디자이너 같은 인적용역 프리랜서는 ① 올해 처음 사업을 시작했거나 작년 수입이 ${formatKoreanManwonLabel(BIZ_SIMPLE_PREV_LIMIT)} 미만이고, ② 올해 수입도 ${formatKoreanManwonLabel(BIZ_BOOK_LIMIT)} 미만이어야 합니다.</p>
          ${verdict}
        </section>
        ${table}
        <p class="muted small">근거: 소득세법 시행령 제143조 제4항(단순경비율 적용대상자)·제208조 제5항(간편장부대상자), 국세청 「기장의무 판단」 안내. 인적용역(부가가치세법 시행령 제42조 제1호) 기준이며, 업종에 따라 기준 금액이 다릅니다.</p>`;
    }

    revPresets.forEach((m, idx) => {
      const label = formatKoreanManwonLabel(m);
      const res = Calc.calcBusinessIncomeTax({ revenue: m * 10000, expenseMode: "simple", expenseRate: 64.1, dependents: 1, autoPrepaid33: true });
      const overBook = m >= BIZ_BOOK_LIMIT;
      const book40 = Calc.calcBusinessIncomeTax({ revenue: m * 10000, expenseMode: "actual", actualExpenses: m * 10000 * 0.4, dependents: 1, autoPrepaid33: true });
      const bizNote = renderBizRateNote(m, label, res);
      const prev = idx > 0 ? { href: `/business-tax/${revPresets[idx - 1]}-manwon/`, label: `매출 ${formatKoreanManwonLabel(revPresets[idx - 1])}` } : null;
      const next = idx < revPresets.length - 1 ? { href: `/business-tax/${revPresets[idx + 1]}-manwon/`, label: `매출 ${formatKoreanManwonLabel(revPresets[idx + 1])}` } : null;
      const cmp = renderCompareTable({
        title: `연 매출 ${label} 경비율별 종합소득세 비교`,
        subtitle: "인적공제 1명·3.3% 기납부 기준입니다. 경비율이 높거나 실제 경비를 많이 인정받을수록 세금이 크게 줄어듭니다.",
        headers: [
          { label: "적용 경비율" },
          { label: "사업소득금액", num: true },
          { label: "결정세액 합계", num: true },
          { label: "기납부(3.3%)", num: true },
          { label: "5월 정산액", num: true }
        ],
        rows: [50, 64.1, 75, 86].map((r) => {
          const c = Calc.calcBusinessIncomeTax({ revenue: m * 10000, expenseMode: "simple", expenseRate: r, dependents: 1, autoPrepaid33: true });
          return {
            current: r === 64.1,
            cells: [
              `경비율 ${r}%`,
              Calc.formatWon(c.businessIncome),
              Calc.formatWon(c.totalTax),
              Calc.formatWon(c.prepaidTax),
              (c.balanceDue < 0 ? "환급 " : "납부 ") + Calc.formatWon(Math.abs(c.balanceDue))
            ]
          };
        })
      });
      writePage(
        `/business-tax/${m}-manwon/`,
        renderLayout({
          routePath: `/business-tax/${m}-manwon/`,
          title: overBook
            ? `연 매출 ${label} 종합소득세 · 단순경비율 안 되는 구간 (장부 기준 비교)`
            : `연 매출 ${label} 사업소득금액 · 종합소득세 (${Calc.formatWon(res.totalTax)})`,
          description: overBook
            ? `연 매출 ${label}은 단순경비율 대상이 아닙니다. 실제 경비 40% 장부 신고 기준 결정세액은 ${Calc.formatWon(book40.totalTax)}이며, 경비율·증빙에 따른 차이를 비교해 보세요.`
            : `프리랜서·개인사업자 연 매출 ${label}(경비율 64.1% 기준) 사업소득금액은 ${Calc.formatWon(res.businessIncome)}, 결정세액은 ${Calc.formatWon(res.totalTax)}입니다.`,
          activeNav: "business-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "사업소득·종합소득세", href: "/business-tax/" },
            { label: `매출 ${label}`, href: `/business-tax/${m}-manwon/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>연 매출 ${label} 사업소득금액 · 종합소득세</h1>
              <p class="subtitle">${overBook
                ? `이 매출은 단순경비율을 쓸 수 없는 구간입니다. 실제 경비 40% 장부 신고 기준 결정세액은 <strong>${Calc.formatWon(book40.totalTax)}</strong>이고, 단순경비율(64.1%) 참고값은 ${Calc.formatWon(res.totalTax)}입니다.`
                : `프리랜서 대표 단순경비율(64.1%) 적용 시 사업소득금액은 <strong>${Calc.formatWon(res.businessIncome)}</strong>, 결정세액은 <strong>${Calc.formatWon(res.totalTax)}</strong>입니다.`}</p>
            </header>
            ${renderWidget(m)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${bizNote}
            ${renderTaxTipsSection("businessTax")}
            ${renderAffiliateCard("businessTax")}
            ${renderPartnerCard("businessTax")}
            ${renderOfficialLinks("businessTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(m)}
          `
        })
      );
    });
  }

  /* 13. 상속세 계산기 */
  function buildInheritanceTaxPages() {
    const estates = [10, 15, 20, 30, 50];

    function renderWidget(defaultEok) {
      const res = Calc.calcInheritanceTax({ grossEstate: defaultEok * 100000000, hasSpouse: true, children: 2, netFinancial: 200000000, voluntary: true });
      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">상속재산 및 공제 입력</h2>
            <div class="field">
              <label for="inh-estate">총 상속재산가액 (부동산·금융 등)</label>
              <div class="input-wrap"><input id="inh-estate" type="number" min="0" step="1" value="${defaultEok}" /><span class="input-unit">억 원</span></div>
              <div class="preset-row" id="inh-presets">
                <button type="button" class="chip-btn" data-preset="10">10억</button>
                <button type="button" class="chip-btn" data-preset="15">15억</button>
                <button type="button" class="chip-btn" data-preset="20">20억</button>
                <button type="button" class="chip-btn" data-preset="30">30억</button>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="inh-debt">채무·미지급 세금</label>
                <div class="input-wrap"><input id="inh-debt" type="number" min="0" step="0.5" value="0" /><span class="input-unit">억 원</span></div>
              </div>
              <div class="field">
                <label for="inh-financial">순금융재산 (20% 공제)</label>
                <div class="input-wrap"><input id="inh-financial" type="number" min="0" step="0.5" value="2" /><span class="input-unit">억 원</span></div>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="inh-children">상속인 자녀 수</label>
                <div class="input-wrap"><input id="inh-children" type="number" min="0" max="10" step="1" value="2" /><span class="input-unit">명</span></div>
              </div>
              <div class="field">
                <label for="inh-prior">10년 내 사전증여재산</label>
                <div class="input-wrap"><input id="inh-prior" type="number" min="0" step="0.5" value="0" /><span class="input-unit">억 원</span></div>
              </div>
            </div>
            <div class="field">
              <label class="checkbox-row"><input id="inh-spouse" type="checkbox" checked /><span>배우자 생존 (최소 5억~최대 30억 원 배우자 상속공제 적용)</span></label>
            </div>
            <div class="field" id="inh-spouse-actual-field">
              <label for="inh-spouse-actual">배우자 실제 상속액 (0 입력 시 최소 5억 적용)</label>
              <div class="input-wrap"><input id="inh-spouse-actual" type="number" min="0" step="1" value="0" /><span class="input-unit">억 원</span></div>
            </div>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">상속세 산출 내역</h2>
            <div class="result-summary">
              <div class="result-label">예상 최종 납부 상속세</div>
              <div class="result-main num" id="res-inh-main">${Calc.formatWon(res.finalTax)}</div>
              <div class="result-sub num" id="res-inh-sub">자진신고 3% 공제 적용 · 실효세율 ${Calc.formatPercent(res.effectiveRate, 1)}</div>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>상속세 과세가액 (장례비 등 차감)</th><td id="res-inh-val">${Calc.formatWon(res.taxableValue)}</td></tr>
                <tr><th>일괄공제 (5억) / 기초+자녀</th><td id="res-inh-lump">${negWon(res.lumpSumOrItem)}</td></tr>
                <tr><th>배우자 상속공제</th><td id="res-inh-spouse">${negWon(res.spouseDeduction)}</td></tr>
                <tr><th>금융재산 상속공제</th><td id="res-inh-fin">${negWon(res.financialDeduction)}</td></tr>
                <tr><th>과세표준</th><td id="res-inh-base">${Calc.formatWon(res.taxBase)}</td></tr>
                <tr><th>산출세액 (10~50%)</th><td id="res-inh-calc">${Calc.formatWon(res.calculatedTax)}</td></tr>
                <tr class="total-row"><th>신고세액공제 (3%)</th><td id="res-inh-credit">${negWon(res.voluntaryCredit)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("inh")}
          </div>
        </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>상속재산 규모별 상속세 계산</h2>
        <div class="link-matrix">
          ${estates.map((e) => `<a class="matrix-pill ${current === e ? "current" : ""}" href="/inheritance-tax/${e}-eok/">상속재산 ${e}억 원</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "상속세는 얼마까지 면제(비과세)되나요?",
        a: "2026년 기준 배우자가 생존해 있으면 일괄공제 5억 원 + 배우자 공제 최소 5억 원 = 최소 10억 원까지 상속세가 0원이며, 배우자가 없으면 일괄공제 5억 원까지 비과세입니다. 순금융재산이 있으면 최대 2억 원이 추가 공제됩니다."
      },
      {
        q: "상속세 신고 기한은 언제까지인가요?",
        a: "상속개시일(사망일)이 속하는 달의 말일부터 6개월 이내에 홈택스나 세무서에 신고·납부하면 산출세액의 3%를 신고세액공제로 차감받습니다."
      },
      {
        q: "배우자 혼자 상속받으면 일괄공제 5억 원도 같이 받나요?",
        a: "아니요. 상속세 및 증여세법 제21조에 따라 배우자 단독상속 시에는 일괄공제 5억 원을 적용할 수 없고, 기초공제 2억 원과 배우자 상속공제(최소 5억~최대 30억 원)를 합산해 적용합니다."
      },
      {
        q: "돌아가시기 전 사전증여한 재산도 상속세에 합산되나요?",
        a: "네, 상속인에게 사망 전 10년 이내(상속인 외의 자에게는 5년 이내)에 증여한 재산은 상속세 과세가액에 합산됩니다. 이미 낸 증여세는 기납부세액으로 차감되지만, 과세가액 5억 원 초과 시 공제 종합한도가 줄어들 수 있습니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "증여세 계산기", desc: "10년 주기 사전 증여로 상속세 과표 줄이기", href: "/gift-tax/" },
      { title: "부동산 양도세", desc: "상속받은 주택 매도 시 취득가액과 양도세", href: "/transfer-tax/" },
      { title: "보유세 계산기", desc: "상속 주택 보유 시 재산세·종부세 확인", href: "/holding-tax/" }
    ]);

    writePage(
      "/inheritance-tax/",
      renderLayout({
        routePath: "/inheritance-tax/",
        title: `${DATA.year} 상속세 계산기 (일괄공제 5억 · 배우자공제 · 금융재산공제)`,
        description: "상속재산가액, 일괄공제 5억, 배우자 상속공제(5~30억), 금융재산공제(최대 2억), 10~50% 누진세율과 신고세액공제 3%를 반영한 2026년 상속세 계산기.",
        activeNav: "inheritance-tax",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "상속세 계산기", href: "/inheritance-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 상속세 계산기</h1>
              <span class="meta-tag">일괄·배우자·금융공제 반영</span>
            </div>
            <p class="subtitle">상속재산과 배우자·자녀·금융재산 공제를 반영해 예상 상속세를 계산합니다.</p>
          </header>
          ${renderWidget(15)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("inheritanceTax")}
          ${renderAffiliateCard("inheritanceTax")}
          ${renderPartnerCard("inheritanceTax")}
          ${renderOfficialLinks("inheritanceTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    estates.forEach((e, idx) => {
      const resSpouse = Calc.calcInheritanceTax({ grossEstate: e * 100000000, hasSpouse: true, children: 2, voluntary: true });
      const resNoSpouse = Calc.calcInheritanceTax({ grossEstate: e * 100000000, hasSpouse: false, children: 2, voluntary: true });
      const prev = idx > 0 ? { href: `/inheritance-tax/${estates[idx - 1]}-eok/`, label: `상속재산 ${estates[idx - 1]}억 원` } : null;
      const next = idx < estates.length - 1 ? { href: `/inheritance-tax/${estates[idx + 1]}-eok/`, label: `상속재산 ${estates[idx + 1]}억 원` } : null;
      const cmp = renderCompareTable({
        title: `상속재산 ${e}억 원 배우자 유무별 상속세 비교`,
        subtitle: "채무 없음·자진신고(3% 공제) 기준입니다. 배우자 생존 시 최소 5억 원 이상 추가 공제됩니다.",
        headers: [
          { label: "상속 조건" },
          { label: "공제 합계", num: true },
          { label: "과세표준", num: true },
          { label: "최종 납부세액", num: true }
        ],
        rows: [
          {
            current: true,
            cells: ["배우자 있음 (기본 10억 공제)", Calc.formatWon(resSpouse.totalDeduction), Calc.formatWon(resSpouse.taxBase), Calc.formatWon(resSpouse.finalTax)]
          },
          {
            current: false,
            cells: ["배우자 없음 (일괄 5억 공제)", Calc.formatWon(resNoSpouse.totalDeduction), Calc.formatWon(resNoSpouse.taxBase), Calc.formatWon(resNoSpouse.finalTax)]
          }
        ]
      });
      writePage(
        `/inheritance-tax/${e}-eok/`,
        renderLayout({
          routePath: `/inheritance-tax/${e}-eok/`,
          title: `상속재산 ${e}억 원 상속세 (${Calc.formatWon(resSpouse.finalTax)})`,
          description: `상속재산 ${e}억 원 기준 배우자 생존 시 예상 상속세는 ${Calc.formatWon(resSpouse.finalTax)}, 배우자 없음 시 ${Calc.formatWon(resNoSpouse.finalTax)}입니다.`,
          activeNav: "inheritance-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "상속세", href: "/inheritance-tax/" },
            { label: `${e}억 원`, href: `/inheritance-tax/${e}-eok/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>상속재산 ${e}억 원 상속세</h1>
              <p class="subtitle">배우자 생존(기본 공제 10억) 기준 예상 상속세는 <strong>${Calc.formatWon(resSpouse.finalTax)}</strong>, 배우자가 없으면 <strong>${Calc.formatWon(resNoSpouse.finalTax)}</strong>입니다.</p>
            </header>
            ${renderWidget(e)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("inheritanceTax")}
            ${renderAffiliateCard("inheritanceTax")}
            ${renderPartnerCard("inheritanceTax")}
            ${renderOfficialLinks("inheritanceTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(e)}
          `
        })
      );
    });
  }

  /* 14. 부동산 양도소득세 계산기 */
  function buildTransferTaxPages() {
    const sellCases = [
      { slug: "buy-5-sell-10", buy: 5, sell: 10 },
      { slug: "buy-6-sell-12", buy: 6, sell: 12 },
      { slug: "buy-8-sell-15", buy: 8, sell: 15 },
      { slug: "buy-10-sell-18", buy: 10, sell: 18 },
      { slug: "buy-10-sell-20", buy: 10, sell: 20 }
    ];

    function renderWidget(defaultBuy, defaultSell) {
      const res = Calc.calcPropertyTransferTax({
        buyPrice: defaultBuy * 100000000,
        sellPrice: defaultSell * 100000000,
        expenses: 2000 * 10000,
        holdYears: 5,
        resideYears: 3,
        isOneHome: true
      });
      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">매매가 · 보유기간 · 1주택 여부</h2>
            <div class="field-row">
              <div class="field">
                <label for="tr-buy">취득가액 (산 가격)</label>
                <div class="input-wrap"><input id="tr-buy" type="number" min="0" step="0.5" value="${defaultBuy}" /><span class="input-unit">억 원</span></div>
              </div>
              <div class="field">
                <label for="tr-sell">양도가액 (판 가격)</label>
                <div class="input-wrap"><input id="tr-sell" type="number" min="0" step="0.5" value="${defaultSell}" /><span class="input-unit">억 원</span></div>
              </div>
            </div>
            <div class="preset-row" id="tr-presets" style="margin-bottom:14px;">
              <button type="button" class="chip-btn" data-preset="10">양도 10억</button>
              <button type="button" class="chip-btn" data-preset="12">12억</button>
              <button type="button" class="chip-btn" data-preset="15">15억</button>
              <button type="button" class="chip-btn" data-preset="20">20억</button>
            </div>
            <div class="field">
              <label for="tr-exp">필요경비 (취득세·중개보수·샷시 등)</label>
              <div class="input-wrap"><input id="tr-exp" type="number" min="0" step="100" value="2000" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="tr-hold">보유기간</label>
                <div class="input-wrap"><input id="tr-hold" type="number" min="0" max="30" step="1" value="5" /><span class="input-unit">년</span></div>
              </div>
              <div class="field">
                <label for="tr-reside">실거주기간</label>
                <div class="input-wrap"><input id="tr-reside" type="number" min="0" max="30" step="1" value="3" /><span class="input-unit">년</span></div>
              </div>
            </div>
            <div class="field">
              <label class="checkbox-row"><input id="tr-onehome" type="checkbox" checked /><span>1세대 1주택 (12억 비과세 + 장기보유특별공제 최대 80%)</span></label>
              <label class="checkbox-row"><input id="tr-need-reside" type="checkbox" /><span>취득 당시 조정대상지역 (1주택 비과세 시 2년 실거주 필수)</span></label>
            </div>
            <div class="field">
              <label for="tr-heavy">다주택 중과 여부 (2026.5.9 중과 유예 종료)</label>
              <select id="tr-heavy">
                <option value="none" selected>일반 과세 (1주택 또는 비조정지역)</option>
                <option value="two">조정대상지역 2주택 중과 (+20%p · 장특공제 배제)</option>
                <option value="three">조정대상지역 3주택 이상 중과 (+30%p · 장특공제 배제)</option>
              </select>
            </div>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">부동산 양도소득세 산출</h2>
            <div class="result-summary">
              <div class="result-label">총 납부 양도소득세 (지방세 포함)</div>
              <div class="result-main num" id="res-tr-main">${Calc.formatWon(res.totalTax)}</div>
              <div class="result-sub num" id="res-tr-sub">양도차익 ${Calc.formatWon(res.totalGain)} · 실효세율 ${Calc.formatPercent(res.effectiveRate, 1)}</div>
              <p class="result-note" id="res-tr-note" ${res.note ? "" : "hidden"}>${res.note || ""}</p>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>전체 양도차익 (경비 차감)</th><td id="res-tr-gain">${Calc.formatWon(res.totalGain)}</td></tr>
                <tr><th>1세대 1주택 비과세분 (12억)</th><td id="res-tr-exempt">${negWon(res.exemptGain)}</td></tr>
                <tr><th>장기보유특별공제</th><td id="res-tr-lt">${negWon(res.ltDeduction)} (${Math.round(res.ltDeductionRate * 100)}%)</td></tr>
                <tr><th>양도소득 기본공제</th><td id="res-tr-basic">${negWon(res.basicDeduction)}</td></tr>
                <tr><th>과세표준</th><td id="res-tr-base">${Calc.formatWon(res.taxBase)}</td></tr>
                <tr><th>양도소득세 (국세)</th><td id="res-tr-tax">${Calc.formatWon(res.transferTax)}</td></tr>
                <tr class="total-row"><th>지방소득세 (10%)</th><td id="res-tr-local">${Calc.formatWon(res.localTax)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("tr")}
          </div>
        </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>주요 매매 구간별 부동산 양도세</h2>
        <div class="link-matrix">
          ${sellCases.map((c) => `<a class="matrix-pill ${current === c.slug ? "current" : ""}" href="/transfer-tax/${c.slug}/">${c.buy}억 → ${c.sell}억 양도세</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "1세대 1주택이면 12억 원 넘는 집을 팔 때 세금을 얼마나 내나요?",
        a: "전체 양도차익 중 12억 원 초과 비율만큼만 과세되며, 2년 이상 거주하고 3년 이상 보유했다면 보유 연 4%(최대 40%) + 거주 연 4%(최대 40%)로 최대 80% 장기보유특별공제를 받을 수 있습니다."
      },
      {
        q: "부동산 양도세 신고 기한은 언제인가요?",
        a: "잔금청산일(또는 등기접수일 중 빠른 날)이 속하는 달의 말일부터 2개월 이내에 홈택스에서 예정신고·납부해야 합니다."
      },
      {
        q: "양도소득세 필요경비로 인정되는 항목은 무엇인가요?",
        a: "집을 살 때 낸 취득세·법무사 수수료·중개보수와 발코니 확장·샷시 교체·보일러 교체 등 자본적 지출 비용이 인정됩니다. 단순 도배·장판·싱크대 교체 같은 수익적 지출은 제외되며, 세금계산서·현금영수증·카드전표 등 적격증빙이 있어야 합니다."
      },
      {
        q: "보유 기간이 2년 미만이면 양도세율이 어떻게 되나요?",
        a: "주택을 취득 후 1년 미만 보유하고 팔면 70%, 1년 이상 2년 미만 보유하고 팔면 60%의 단일세율(지방소득세 별도)이 적용됩니다. 조정대상지역 다주택 중과와 겹칠 때는 소득세법 제104조 제5항에 따라 더 큰 세액이 부과됩니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "주택 취등록세 계산기", desc: "갈아타기 새 집 매수 시 취등록세 확인", href: "/real-estate/" },
      { title: "보유세 계산기", desc: "매도 전후 재산세·종합부동산세 비교", href: "/holding-tax/" },
      { title: "증여세 계산기", desc: "양도 vs 가족 증여 세금 비교", href: "/gift-tax/" }
    ]);

    writePage(
      "/transfer-tax/",
      renderLayout({
        routePath: "/transfer-tax/",
        title: `${DATA.year} 부동산 양도소득세 계산기 (1주택 12억 비과세 · 장특공제 80%)`,
        description: "취득가·양도가·필요경비, 1세대 1주택 12억 비과세, 장기보유특별공제(최대 80%), 단기양도·누진세율을 반영한 2026년 부동산 양도소득세 계산기.",
        activeNav: "transfer-tax",
        priority: "0.95",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "부동산 양도세", href: "/transfer-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 부동산 양도소득세 계산기</h1>
              <span class="meta-tag">12억 비과세 · 장특공제 반영</span>
            </div>
            <p class="subtitle">취득가·양도가와 보유·거주기간으로 아파트·주택 매도 시 양도소득세를 계산합니다.</p>
          </header>
          ${renderWidget(8, 15)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("transferTax")}
          ${renderAffiliateCard("transferTax")}
          ${renderPartnerCard("transferTax")}
          ${renderOfficialLinks("transferTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    sellCases.forEach((c, idx) => {
      const r1 = Calc.calcPropertyTransferTax({ buyPrice: c.buy * 1e8, sellPrice: c.sell * 1e8, expenses: 20000000, holdYears: 5, resideYears: 3, isOneHome: true });
      const rGen = Calc.calcPropertyTransferTax({ buyPrice: c.buy * 1e8, sellPrice: c.sell * 1e8, expenses: 20000000, holdYears: 5, resideYears: 0, isOneHome: false });
      const prev = idx > 0 ? { href: `/transfer-tax/${sellCases[idx - 1].slug}/`, label: `${sellCases[idx - 1].buy}억 → ${sellCases[idx - 1].sell}억` } : null;
      const next = idx < sellCases.length - 1 ? { href: `/transfer-tax/${sellCases[idx + 1].slug}/`, label: `${sellCases[idx + 1].buy}억 → ${sellCases[idx + 1].sell}억` } : null;
      const cmp = renderCompareTable({
        title: `${c.buy}억 매수 → ${c.sell}억 매도 조건별 양도세 비교`,
        subtitle: "필요경비 2,000만 원·5년 보유 기준입니다.",
        headers: [
          { label: "매도 조건" },
          { label: "과세 양도차익", num: true },
          { label: "장기보유공제", num: true },
          { label: "총 양도세", num: true }
        ],
        rows: [
          { current: true, cells: ["1세대 1주택 (5년 보유·3년 거주)", Calc.formatWon(r1.taxableGain), Calc.formatWon(r1.ltDeduction), Calc.formatWon(r1.totalTax)] },
          { current: false, cells: ["일반 과세 (다주택 비과세 미적용)", Calc.formatWon(rGen.taxableGain), Calc.formatWon(rGen.ltDeduction), Calc.formatWon(rGen.totalTax)] }
        ]
      });
      writePage(
        `/transfer-tax/${c.slug}/`,
        renderLayout({
          routePath: `/transfer-tax/${c.slug}/`,
          title: `${c.buy}억 매수 ${c.sell}억 매도 부동산 양도세 (${Calc.formatWon(r1.totalTax)})`,
          description: `${c.buy}억 원에 산 주택을 ${c.sell}억 원에 매도 시 1세대 1주택(5년 보유·3년 거주) 양도세는 ${Calc.formatWon(r1.totalTax)}, 일반 과세는 ${Calc.formatWon(rGen.totalTax)}입니다.`,
          activeNav: "transfer-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "부동산 양도세", href: "/transfer-tax/" },
            { label: `${c.buy}억 → ${c.sell}억`, href: `/transfer-tax/${c.slug}/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>${c.buy}억 매수 → ${c.sell}억 매도 양도소득세</h1>
              <p class="subtitle">1세대 1주택(5년 보유·3년 거주) 기준 예상 양도세는 <strong>${Calc.formatWon(r1.totalTax)}</strong>, 일반 과세는 <strong>${Calc.formatWon(rGen.totalTax)}</strong>입니다.</p>
            </header>
            ${renderWidget(c.buy, c.sell)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("transferTax")}
            ${renderAffiliateCard("transferTax")}
            ${renderPartnerCard("transferTax")}
            ${renderOfficialLinks("transferTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(c.slug)}
          `
        })
      );
    });
  }

  /* 15. 부가가치세(VAT) 계산기 */
  function buildVatPage() {
    const vatPresets = [3000, 4800, 6000, 8000, 10000, 15000];

    function renderWidget(defMode, defSalesManwon) {
      const isSimple = defMode === "simple";
      const res = isSimple
        ? Calc.calcVat({ mode: "simple", amount: 1000 * 10000, isInclusive: false })
        : Calc.calcVat({ mode: defMode, sales: defSalesManwon * 10000, purchases: Math.round(defSalesManwon * 0.4) * 10000, vatValueRate: 0.3 });
      const defPurch = Math.round(defSalesManwon * 0.4);
      return `
          <section class="calc-grid">
            <div class="sheet">
              <h2 class="sheet-title">과세 유형 및 금액 입력</h2>
              <div class="field">
                <label for="vat-mode">계산 모드</label>
                <select id="vat-mode">
                  <option value="simple" ${defMode === "simple" ? "selected" : ""}>간편 계산 (공급가액 ↔ 합계금액 10%)</option>
                  <option value="general" ${defMode === "general" ? "selected" : ""}>일반과세자 납부세액 (매출 - 매입)</option>
                  <option value="simplified" ${defMode === "simplified" ? "selected" : ""}>간이과세자 납부세액 (업종별 부가가치율)</option>
                </select>
              </div>
              <div id="vat-simple-box" ${isSimple ? "" : "hidden"}>
                <div class="field">
                  <label for="vat-amount">거래 금액</label>
                  <div class="input-wrap"><input id="vat-amount" type="number" min="0" step="10" value="1000" /><span class="input-unit">만 원</span></div>
                  <div class="preset-row" id="vat-presets">
                    <button type="button" class="chip-btn" data-preset="100">100만</button>
                    <button type="button" class="chip-btn" data-preset="500">500만</button>
                    <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
                    <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
                  </div>
                </div>
                <div class="field">
                  <label class="checkbox-row"><input id="vat-inclusive" type="checkbox" /><span>입력 금액이 부가세 포함(합계금액)입니다 (역산 계산)</span></label>
                </div>
              </div>
              <div id="vat-biz-box" ${isSimple ? "hidden" : ""}>
                <div class="field-row">
                  <div class="field">
                    <label for="vat-sales">매출액 (일반: 공급가액 / 간이: 포함)</label>
                    <div class="input-wrap"><input id="vat-sales" type="number" min="0" step="100" value="${defSalesManwon}" /><span class="input-unit">만 원</span></div>
                  </div>
                  <div class="field">
                    <label for="vat-purchases">매입액 (적격증빙 매입)</label>
                    <div class="input-wrap"><input id="vat-purchases" type="number" min="0" step="100" value="${defPurch}" /><span class="input-unit">만 원</span></div>
                  </div>
                </div>
                <div class="field" id="vat-vrate-field" ${defMode === "simplified" ? "" : "hidden"}>
                  <label for="vat-value-rate">간이과세 업종별 부가가치율</label>
                  <select id="vat-value-rate">
                    <option value="15">소매업 · 음식점(일부) — 15%</option>
                    <option value="20">제조 · 농림어업 · 숙박 — 20%</option>
                    <option value="30" selected>음식점 · 건설 · 운수 · 통신 — 30%</option>
                    <option value="40">전문서비스 · 부동산임대 — 40%</option>
                  </select>
                </div>
                <div class="field">
                  <label for="vat-card">카드·현금영수증 매출 (1.3% 발행공제)</label>
                  <div class="input-wrap"><input id="vat-card" type="number" min="0" step="100" value="0" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">부가가치세 산출 내역</h2>
              <div class="result-summary">
                <div class="result-label" id="res-vat-label">${isSimple ? "부가가치세 (10%)" : "예상 납부 부가가치세"}</div>
                <div class="result-main num" id="res-vat-main">${Calc.formatWon(isSimple ? res.vat : res.payableVat)}</div>
                <div class="result-sub num" id="res-vat-sub">${isSimple ? `공급가액 ${Calc.formatWon(res.supply)} · 합계금액 ${Calc.formatWon(res.total)}` : `매출세액 ${Calc.formatWon(res.salesVat)}`}</div>
                <p class="result-note" id="res-vat-note" hidden></p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th id="res-vat-row1-k">${isSimple ? "공급가액" : "매출세액"}</th><td id="res-vat-row1-v">${Calc.formatWon(isSimple ? res.supply : res.salesVat)}</td></tr>
                  <tr><th id="res-vat-row2-k">${isSimple ? "부가가치세 (10%)" : "매입세액"}</th><td id="res-vat-row2-v">${isSimple ? Calc.formatWon(res.vat) : negWon(res.purchaseVat)}</td></tr>
                  <tr><th id="res-vat-row3-k">신용카드 발행공제</th><td id="res-vat-row3-v">${isSimple ? "-" : negWon(res.cardCredit)}</td></tr>
                  <tr class="total-row"><th id="res-vat-row4-k">${isSimple ? "합계금액 (공급대가)" : "최종 예상 납부세액"}</th><td id="res-vat-row4-v">${Calc.formatWon(isSimple ? res.total : res.payableVat)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("vat")}
            </div>
          </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>연 매출별 일반 · 간이과세자 부가가치세 비교</h2>
        <div class="link-matrix">
          ${vatPresets.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/vat/${m}-manwon/">매출 ${formatKoreanManwonLabel(m)}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "부가세 포함(공급대가) 금액에서 공급가액과 부가세를 어떻게 나누나요?",
        a: "합계금액을 1.1로 나누면 공급가액, 나머지 10%가 부가가치세입니다. 예를 들어 110만 원(부가세 포함)이면 공급가액 100만 원, 부가세 10만 원입니다."
      },
      {
        q: "간이과세자는 부가가치세를 어떻게 계산하나요?",
        a: "간이과세자는 부가세 포함 매출액(공급대가)에 업종별 부가가치율(15~40%)과 10%를 곱해 매출세액을 구하며, 연간 공급대가가 4,800만 원 미만이면 납부의무가 면제됩니다."
      },
      {
        q: "일반과세자와 간이과세자의 부가가치세 신고 시기는 언제인가요?",
        a: "개인 일반과세자는 1년에 두 번(1월 1~25일에 직전 하반기분, 7월 1~25일에 상반기분) 확정신고를 합니다. 간이과세자는 1년에 한 번, 다음 해 1월 1~25일에 전년도 전체 매출·매입을 신고합니다."
      },
      {
        q: "신용카드 매출전표 발행세액공제는 환급도 되나요?",
        a: "아니요. 부가가치세법 제46조에 따라 신용카드·현금영수증 발행세액공제(발행액의 1.3%, 연 1,000만 원 한도)는 납부할 부가가치세액을 한도로만 공제되며, 공제액이 납부세액을 넘더라도 환급되지 않습니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "종합소득세 계산기", desc: "개인사업자 연 매출 기준 5월 종소세 계산", href: "/business-tax/" },
      { title: "프리랜서 3.3%", desc: "면세 인적용역 3.3% 원천징수 계산", href: "/freelancer/" }
    ]);

    writePage(
      "/vat/",
      renderLayout({
        routePath: "/vat/",
        title: `${DATA.year} 부가가치세(VAT) 계산기 (공급가액 역산 · 일반/간이과세자)`,
        description: "세금계산서 공급가액·합계금액 부가세 10% 역산부터 일반과세자·간이과세자(4,800만 원 면제) 예상 납부세액까지 계산합니다.",
        activeNav: "vat",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "부가가치세 계산기", href: "/vat/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${DATA.year} 부가가치세(VAT) 계산기</h1>
            <p class="subtitle">공급가액·합계금액 10% 간편 계산과 일반·간이과세자 납부세액을 계산합니다.</p>
          </header>
          ${renderWidget("simple", 6000)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("vat")}
          ${renderAffiliateCard("vat")}
          ${renderOfficialLinks("vat")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    vatPresets.forEach((m, idx) => {
      const label = formatKoreanManwonLabel(m);
      const purch = Math.round(m * 0.4) * 10000;
      const rGen = Calc.calcVat({ mode: "general", sales: m * 10000, purchases: purch });
      const rSim15 = Calc.calcVat({ mode: "simplified", sales: m * 10000, purchases: purch, vatValueRate: 0.15 });
      const rSim30 = Calc.calcVat({ mode: "simplified", sales: m * 10000, purchases: purch, vatValueRate: 0.3 });
      const rSim40 = Calc.calcVat({ mode: "simplified", sales: m * 10000, purchases: purch, vatValueRate: 0.4 });
      const prev = idx > 0 ? { href: `/vat/${vatPresets[idx - 1]}-manwon/`, label: `매출 ${formatKoreanManwonLabel(vatPresets[idx - 1])}` } : null;
      const next = idx < vatPresets.length - 1 ? { href: `/vat/${vatPresets[idx + 1]}-manwon/`, label: `매출 ${formatKoreanManwonLabel(vatPresets[idx + 1])}` } : null;
      const cmp = renderCompareTable({
        title: `연 매출 ${label} 일반과세자 vs 간이과세자 부가세 비교`,
        subtitle: "매입 비율 40%(적격증빙 수취) 가정 기준입니다. 간이과세자는 연 4,800만 원 미만 납부 면제, 1억 400만 원 이상은 다음 해 7월 일반 전환됩니다.",
        headers: [
          { label: "과세 유형 / 업종" },
          { label: "매출세액", num: true },
          { label: "매입 공제", num: true },
          { label: "예상 납부 부가세", num: true }
        ],
        rows: [
          { current: m >= 10400, cells: ["일반과세자 (10%)", Calc.formatWon(rGen.salesVat), negWon(rGen.purchaseVat), Calc.formatWon(rGen.payableVat)] },
          { current: false, cells: ["간이과세 · 소매업 (15%)", Calc.formatWon(rSim15.salesVat), negWon(rSim15.purchaseVat), Calc.formatWon(rSim15.payableVat)] },
          { current: m < 10400, cells: ["간이과세 · 음식점/운수 (30%)", Calc.formatWon(rSim30.salesVat), negWon(rSim30.purchaseVat), Calc.formatWon(rSim30.payableVat)] },
          { current: false, cells: ["간이과세 · 서비스/임대 (40%)", Calc.formatWon(rSim40.salesVat), negWon(rSim40.purchaseVat), Calc.formatWon(rSim40.payableVat)] }
        ]
      });
      writePage(
        `/vat/${m}-manwon/`,
        renderLayout({
          routePath: `/vat/${m}-manwon/`,
          title: `연 매출 ${label} 부가가치세 계산 (일반 ${Calc.formatWon(rGen.payableVat)} · 간이 ${Calc.formatWon(rSim30.payableVat)})`,
          description: `연 매출 ${label} 개인사업자(매입 40% 기준)의 일반과세자(${Calc.formatWon(rGen.payableVat)})와 간이과세자(${Calc.formatWon(rSim30.payableVat)}) 부가가치세를 비교합니다.`,
          activeNav: "vat",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "부가가치세", href: "/vat/" },
            { label: `매출 ${label}`, href: `/vat/${m}-manwon/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>연 매출 ${label} 부가가치세 (일반 vs 간이)</h1>
              <p class="subtitle">매입 비율 40% 가정 시 일반과세자 예상 부가세는 <strong>${Calc.formatWon(rGen.payableVat)}</strong>, 간이과세자(음식점 30%)는 <strong>${Calc.formatWon(rSim30.payableVat)}</strong>입니다.</p>
            </header>
            ${renderWidget(m < 10400 ? "simplified" : "general", m)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("vat")}
            ${renderAffiliateCard("vat")}
            ${renderOfficialLinks("vat")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(m)}
          `
        })
      );
    });
  }

  /* 16. 금융소득종합과세 계산기 */
  function buildFinancialTaxPage() {
    const finPresets = [2500, 3000, 4000, 5000, 10000];

    function renderWidget(defInt, defDiv) {
      const res = Calc.calcFinancialTax({ interest: defInt * 10000, dividend: defDiv * 10000, otherIncome: 5000 * 10000, domesticDividend: true });
      return `
          <section class="calc-grid">
            <div class="sheet">
              <h2 class="sheet-title">이자 · 배당 · 타 소득 입력</h2>
              <div class="field-row">
                <div class="field">
                  <label for="fin-interest">연간 이자소득 (세전)</label>
                  <div class="input-wrap"><input id="fin-interest" type="number" min="0" step="100" value="${defInt}" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="fin-dividend">연간 배당소득 (세전)</label>
                  <div class="input-wrap"><input id="fin-dividend" type="number" min="0" step="100" value="${defDiv}" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="preset-row" id="fin-presets" style="margin-bottom:14px;">
                <button type="button" class="chip-btn" data-preset="1000">배당 1,000만</button>
                <button type="button" class="chip-btn" data-preset="2000">2,000만</button>
                <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
                <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
              </div>
              <div class="field">
                <label class="checkbox-row"><input id="fin-domestic" type="checkbox" checked /><span>국내 법인 배당소득 (10% 그로스업·배당세액공제 적용 · 해외배당은 체크 해제)</span></label>
              </div>
              <div class="field">
                <label for="fin-other">다른 종합소득금액 (근로·사업소득 과세표준 기준)</label>
                <div class="input-wrap"><input id="fin-other" type="number" min="0" step="500" value="5000" /><span class="input-unit">만 원</span></div>
              </div>
              <p class="calc-note">소득세법 제17조(10% 배당가산)·제56조(배당세액공제)·제62조(비교과세) 산식으로 5월 추가 세액을 산출합니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">금융소득종합과세 산출</h2>
              <div class="result-summary">
                <div class="result-label">5월 추가 납부 예상 세액 (지방세 포함)</div>
                <div class="result-main num" id="res-fin-main">${Calc.formatWon(res.additionalTotal)}</div>
                <div class="result-sub num" id="res-fin-sub">금융소득 ${Calc.formatWon(res.totalFinancial)} → 종합과세 대상</div>
                <p class="result-note" id="res-fin-note" ${res.healthInsuranceWarning ? "" : "hidden"}>연 금융소득 2,000만 원 초과로 건보료 피부양자 탈락 유의</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>연간 금융소득 합계</th><td id="res-fin-total">${Calc.formatWon(res.totalFinancial)}</td></tr>
                  <tr><th>2,000만 원 초과 종합합산액</th><td id="res-fin-excess">${Calc.formatWon(res.excessFinancial)}</td></tr>
                  <tr><th>기납부 원천징수 (15.4%)</th><td id="res-fin-withheld">${Calc.formatWon(res.withheldTotal)}</td></tr>
                  <tr><th>종합과세 추가 국세</th><td id="res-fin-add-nat">${Calc.formatWon(res.additionalNational)}</td></tr>
                  <tr><th>종합과세 추가 지방소득세</th><td id="res-fin-add-loc">${Calc.formatWon(res.additionalLocal)}</td></tr>
                  <tr><th>금융소득 총 세금 합계</th><td id="res-fin-all-tax">${Calc.formatWon(res.totalFinancialTax)}</td></tr>
                  <tr class="total-row"><th>세후 순 금융소득</th><td id="res-fin-after">${Calc.formatWon(res.afterTaxFinancial)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("fin")}
            </div>
          </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>이자 · 배당 규모별 금융소득종합과세 비교</h2>
        <div class="link-matrix">
          ${finPresets.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/financial-tax/${m}-manwon/">금융소득 ${formatKoreanManwonLabel(m)}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "금융소득종합과세 기준 2,000만 원은 세전인가요, 세후인가요?",
        a: "원천징수(15.4%)를 떼기 전 '세전' 연간 이자소득과 배당소득의 합계 기준입니다. 비과세 계좌(ISA 비과세 한도, 비과세 종합저축 등)와 연금계좌 수익은 제외됩니다."
      },
      {
        q: "연 2,000만 원을 넘으면 전체 금액에 높은 세율이 붙나요?",
        a: "아닙니다. 2,000만 원까지는 15.4% 분리과세를 유지하고, 2,000만 원을 초과한 금액만 다른 종합소득(근로·사업소득 등)과 합산해 누진세율(6~45%)을 적용합니다."
      },
      {
        q: "국내 주식 배당과 해외 주식 배당은 세금 계산이 다른가요?",
        a: "네, 국내 법인 배당은 법인세가 이미 부과된 점을 고려해 2,000만 원 초과분에 10%를 가산(그로스업)한 뒤 같은 금액만큼 배당세액공제를 적용합니다. 반면 해외 주식 배당과 이자소득은 그로스업과 배당세액공제가 적용되지 않습니다."
      },
      {
        q: "금융소득이 2,000만 원을 넘으면 건강보험료도 오르나요?",
        a: "직장가입자 피부양자는 연간 합산소득이 2,000만 원을 초과하면 피부양자 자격을 잃고 지역가입자로 전환됩니다. 직장가입자 본인도 보수 외 종합소득이 연 2,000만 원을 넘으면 초과분에 대해 소득월액보험료가 추가 부과됩니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "해외주식 양도세", desc: "해외주식 매매차익(연 250만 공제·분리과세 22%)", href: "/stock-tax/" },
      { title: "증여세 계산기", desc: "배우자 6억 증여로 금융소득 분산 설계", href: "/gift-tax/" }
    ]);

    writePage(
      "/financial-tax/",
      renderLayout({
        routePath: "/financial-tax/",
        title: `금융소득종합과세 계산기 ${DATA.year} · 2,000만 원 초과 추가세액`,
        description: `이자·배당 합계가 연 2,000만 원을 넘을 때 15.4% 원천징수 외에 5월 종합소득세로 더 내는 금액과 건보료 영향 여부를 ${DATA.year}년 기준으로 계산합니다.`,
        appendSiteName: false,
        activeNav: "financial-tax",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "금융소득종합과세", href: "/financial-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${DATA.year} 금융소득종합과세 계산기</h1>
            <p class="subtitle">연간 이자·배당 합계 2,000만 원 초과 시 5월 추가 납부세액과 건보료 유의사항을 계산합니다.</p>
          </header>
          ${renderWidget(1000, 2000)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("financialTax")}
          ${renderAffiliateCard("financialTax")}
          ${renderOfficialLinks("financialTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    finPresets.forEach((m, idx) => {
      const label = formatKoreanManwonLabel(m);
      const r50Dom = Calc.calcFinancialTax({ interest: 0, dividend: m * 10000, otherIncome: 5000 * 10000, domesticDividend: true });
      const r50For = Calc.calcFinancialTax({ interest: 0, dividend: m * 10000, otherIncome: 5000 * 10000, domesticDividend: false });
      const prev = idx > 0 ? { href: `/financial-tax/${finPresets[idx - 1]}-manwon/`, label: `금융소득 ${formatKoreanManwonLabel(finPresets[idx - 1])}` } : null;
      const next = idx < finPresets.length - 1 ? { href: `/financial-tax/${finPresets[idx + 1]}-manwon/`, label: `금융소득 ${formatKoreanManwonLabel(finPresets[idx + 1])}` } : null;
      const cmp = renderCompareTable({
        title: `연 금융소득 ${label} 타 종합소득별 5월 추가 세액 비교`,
        subtitle: "국내 법인 배당(10% 그로스업 적용)과 해외배당·이자(그로스업 미적용)의 5월 추가 납부세액을 비교합니다.",
        headers: [
          { label: "다른 종합소득 과표" },
          { label: "기납부 (15.4%)", num: true },
          { label: "국내배당 추가세액", num: true },
          { label: "해외배당·이자 추가세액", num: true }
        ],
        rows: [0, 3000, 5000, 10000].map((oth) => {
          const d = Calc.calcFinancialTax({ interest: 0, dividend: m * 10000, otherIncome: oth * 10000, domesticDividend: true });
          const f = Calc.calcFinancialTax({ interest: 0, dividend: m * 10000, otherIncome: oth * 10000, domesticDividend: false });
          return {
            current: oth === 5000,
            cells: [oth === 0 ? "타 소득 없음 (은퇴자)" : `타 소득 ${formatKoreanManwonLabel(oth)}`, Calc.formatWon(d.withheldTotal), Calc.formatWon(d.additionalTotal), Calc.formatWon(f.additionalTotal)]
          };
        })
      });
      writePage(
        `/financial-tax/${m}-manwon/`,
        renderLayout({
          routePath: `/financial-tax/${m}-manwon/`,
          title: `이자·배당 ${label} 금융소득종합과세 추가세액 (${Calc.formatWon(r50Dom.additionalTotal)}~${Calc.formatWon(r50For.additionalTotal)})`,
          description: `연간 이자·배당소득 ${label}(타 소득 5,000만 기준) 5월 종합소득세 추가 납부액과 10% 배당세액공제 효과를 계산합니다.`,
          activeNav: "financial-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "금융소득종합과세", href: "/financial-tax/" },
            { label: `금융소득 ${label}`, href: `/financial-tax/${m}-manwon/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>연 금융소득 ${label} 종합과세 추가세액</h1>
              <p class="subtitle">타 소득 5,000만 원 기준 기납부 15.4% 외 5월 추가 세액은 국내배당 <strong>${Calc.formatWon(r50Dom.additionalTotal)}</strong>, 해외배당·이자 <strong>${Calc.formatWon(r50For.additionalTotal)}</strong>입니다.</p>
            </header>
            ${renderWidget(0, m)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("financialTax")}
            ${renderAffiliateCard("financialTax")}
            ${renderOfficialLinks("financialTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(m)}
          `
        })
      );
    });
  }

  /* 17. 자동차세 & 자동차 취득세 계산기 */
  function buildCarTaxPages() {
    const carPresets = [
      { slug: "1000cc", label: "경차 1,000cc", examples: "모닝 · 레이 · 캐스퍼", type: "compact", cc: 998, price: 1800 },
      { slug: "1500cc", label: "소형 SUV 1,500cc", examples: "셀토스 · 트랙스 · 코나", type: "passenger", cc: 1498, price: 2600 },
      { slug: "1600cc", label: "준중형·HEV 1,600cc", examples: "아반떼 · 스포티지 · 쏘렌토 HEV", type: "passenger", cc: 1598, price: 3200 },
      { slug: "2000cc", label: "중형 2,000cc", examples: "쏘나타 · K5 · 투싼", type: "passenger", cc: 1998, price: 3800 },
      { slug: "2200cc", label: "디젤·RV 2,200cc", examples: "카니발 · 싼타페 · 팰리세이드 디젤", type: "passenger", cc: 2199, price: 4500 },
      { slug: "2500cc", label: "준대형 2,500cc", examples: "그랜저 · K8 · GV70", type: "passenger", cc: 2497, price: 4800 },
      { slug: "3000cc", label: "대형 3,000cc", examples: "GV80 · G80 · 모하비", type: "passenger", cc: 2996, price: 6500 },
      { slug: "3500cc", label: "프리미엄 3,500cc", examples: "카니발 3.5 · 그랜저 3.5 · G90", type: "passenger", cc: 3470, price: 7000 },
      { slug: "ev", label: "전기차 (EV)", examples: "아이오닉 · EV6 · 테슬라 모델Y", type: "ev", cc: 0, price: 5000 },
      { slug: "van-11", label: "11인승 승합차", examples: "스타리아 · 카니발 11인승", type: "van11", cc: 0, price: 4200 }
    ];

    function renderWidget(defType, defCc, defPrice) {
      const res = Calc.calcCarTax({ carType: defType, cc: defCc, carAge: 1, prepayMonth: 1, carPrice: defPrice * 10000 });
      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">차량 정보 및 연납 설정</h2>
            <div class="field">
              <label for="car-type">차량 구분</label>
              <select id="car-type">
                <option value="passenger" ${defType === "passenger" ? "selected" : ""}>비영업용 승용차 (세단·SUV·하이브리드·7~9인승)</option>
                <option value="compact" ${defType === "compact" ? "selected" : ""}>경차 (1,000cc 이하 · 취득세 4% 75만 감면)</option>
                <option value="ev" ${defType === "ev" ? "selected" : ""}>전기차 (자동차세 연 13만 · 취득세 140만 감면)</option>
                <option value="van11" ${defType === "van11" ? "selected" : ""}>11인승 이상 승합차 (연 65,000원 · 교육세 면제 · 취득세 5%)</option>
              </select>
            </div>
            <div class="field" id="car-cc-field" ${defType === "ev" || defType === "van11" ? "hidden" : ""}>
              <label for="car-cc">배기량 (cc)</label>
              <div class="input-wrap"><input id="car-cc" type="number" min="0" step="100" value="${defCc}" /><span class="input-unit">cc</span></div>
              <div class="preset-row" id="car-cc-presets">
                <button type="button" class="chip-btn" data-preset="998">998cc</button>
                <button type="button" class="chip-btn" data-preset="1598">1,598cc</button>
                <button type="button" class="chip-btn" data-preset="1998">1,998cc</button>
                <button type="button" class="chip-btn" data-preset="2497">2,497cc</button>
                <button type="button" class="chip-btn" data-preset="3470">3,470cc</button>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="car-age">차량 연식 (차령)</label>
                <div class="input-wrap"><input id="car-age" type="number" min="1" max="20" step="1" value="1" /><span class="input-unit">년 차</span></div>
              </div>
              <div class="field">
                <label for="car-prepay">자동차세 연납 신청</label>
                <select id="car-prepay">
                  <option value="1" selected>1월 연납 (실효 4.58% 할인)</option>
                  <option value="3">3월 연납 (실효 3.77% 할인)</option>
                  <option value="6">6월 연납 (실효 2.50% 할인)</option>
                  <option value="9">9월 연납 (실효 1.25% 할인)</option>
                  <option value="0">연납 미적용 (6·12월 분납)</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="car-price">차량 가격 (취득세 계산용 · 신차는 부가세 포함 출고가 입력)</label>
              <div class="input-wrap"><input id="car-price" type="number" min="0" step="100" value="${defPrice}" /><span class="input-unit">만 원</span></div>
            </div>
            <div class="field">
              <label class="checkbox-row"><input id="car-used" type="checkbox" /><span>중고차 구매 (미체크 시 신차: 부가세 10% 제외 공급가액으로 취득세 계산)</span></label>
            </div>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">자동차세 · 차량 취득세 산출</h2>
            <div class="result-summary">
              <div class="result-label">연간 납부 자동차세 (연납 반영)</div>
              <div class="result-main num" id="res-car-main">${Calc.formatWon(res.finalCarTax)}</div>
              <div class="result-sub num" id="res-car-sub">연납 할인 ${Calc.formatWon(res.prepayDiscount)} 적용 · 차량 취득세 ${Calc.formatWon(res.finalAcqTax)}</div>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>자동차세 본세</th><td id="res-car-base">${Calc.formatWon(res.discountedBase)}</td></tr>
                <tr><th>${defType === "van11" ? "지방교육세 (승합차 면제)" : "지방교육세 (30%)"}</th><td id="res-car-edu">${Calc.formatWon(res.localEduTax)}</td></tr>
                <tr><th>연간 자동차세 (할인 전)</th><td id="res-car-annual">${Calc.formatWon(res.annualCarTax)}</td></tr>
                <tr><th>연납 공제 (남은 기간 연 5%)</th><td id="res-car-prepay">${negWon(res.prepayDiscount)}</td></tr>
                <tr><th>차량 취득세 (감면 전)</th><td id="res-car-acq-raw">${Calc.formatWon(res.rawAcqTax)}</td></tr>
                <tr><th>경차·전기차 취득세 감면</th><td id="res-car-acq-relief">${negWon(res.acqRelief)}</td></tr>
                <tr class="total-row"><th>최종 차량 취득세</th><td id="res-car-acq-final">${Calc.formatWon(res.finalAcqTax)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("car")}
          </div>
        </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>배기량 · 차종별 자동차세 · 1월 연납 바로가기</h2>
        <div class="link-matrix">
          <a class="matrix-pill ${current === "january-prepay" ? "current" : ""}" href="/car-tax/january-prepay/">1월 연납 할인 총정리</a>
          <a class="matrix-pill ${current === "hybrid" ? "current" : ""}" href="/car-tax/hybrid/">하이브리드 자동차세</a>
          ${carPresets.map((c) => `<a class="matrix-pill ${current === c.slug ? "current" : ""}" href="/car-tax/${c.slug}/">${c.label}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "자동차세 1월 연납 신청 기간과 할인율은 얼마인가요?",
        a: "2027년 1월 연납은 2027년 1월 16일부터 2월 1일(월)까지입니다(1월 31일이 일요일이라 하루 늘어남, 위택스 공고로 최종 확인). 위택스·이택스(서울)에서 신청하며, 남은 기간 세액(2~12월분, 334일)에 연 5%가 공제되어 연세액 대비 실효 약 4.58%가 줄어듭니다."
      },
      {
        q: "전기차 자동차세와 취득세 감면 한도는 얼마인가요?",
        a: "전기차는 배기량이 없어 크기에 상관없이 본세 10만 원 + 지방교육세 3만 원 = 연 13만 원 고정이며, 2026년 기준 차량 취득세(7%)에서 최대 140만 원까지 감면됩니다."
      },
      {
        q: "연납한 차량을 연도 중에 팔거나 폐차하면 환급받나요?",
        a: "네, 1월에 연납한 뒤 차량을 매도·폐차하면 소유권 이전일 또는 말소등록일 이후 잔여 일수만큼 일할 계산해 자동 환급(또는 위택스 환급 신청)됩니다."
      }
    ];

    writePage(
      "/car-tax/",
      renderLayout({
        routePath: "/car-tax/",
        title: `자동차세 계산기 ${DATA.year} · 배기량·차령·1월 연납 할인 계산`,
        description: `배기량(cc)과 연식만 넣으면 ${DATA.year}년 연간 자동차세, 1월 연납 할인(실효 4.58%), 전기차 13만 원 정액과 차량 취득세까지 바로 계산합니다.`,
        appendSiteName: false,
        activeNav: "car-tax",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "자동차세·취득세", href: "/car-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${DATA.year} 자동차세 · 차량 취득세 계산기</h1>
            <p class="subtitle">배기량·연식별 연간 자동차세(1월 연납 할인 포함)와 신차·중고차 취득세를 계산합니다.</p>
          </header>
          ${renderWidget("passenger", 1998, 3800)}
          ${renderAdSlot("calcMid")}
          ${matrixLinks(null)}
          ${renderTaxTipsSection("carTax")}
          ${renderAffiliateCard("carTax")}
          ${renderOfficialLinks("carTax")}
          ${renderFaqSection(faqs)}
        `
      })
    );

    /* 시즌 핵심 허브 1: 자동차세 1월 연납 할인 총정리 */
    const prepayAllTable = renderCompareTable({
      title: "배기량 · 차종별 자동차세 1월 연납 절약액 비교표 (신차 1년 차 기준)",
      subtitle: "1월 연납(실효 4.58%)이 3월(3.77%)·6월(2.50%)·9월(1.25%)보다 할인 폭이 가장 큽니다. 차령이 3년 이상이면 경감 후 금액에서 추가 할인됩니다.",
      headers: [
        { label: "차종 · 배기량" },
        { label: "연간 자동차세", num: true },
        { label: "1월 연납 할인액", num: true },
        { label: "1월 연납 최종액", num: true }
      ],
      rows: carPresets.map((c) => {
        const x = Calc.calcCarTax({ carType: c.type, cc: c.cc, carAge: 1, prepayMonth: 1, carPrice: c.price * 10000 });
        return {
          current: c.slug === "2000cc",
          cells: [`${c.label} (${c.examples})`, Calc.formatWon(x.annualCarTax), Calc.formatWon(x.prepayDiscount), Calc.formatWon(x.finalCarTax)]
        };
      })
    });

    const prepayMonthGuide = renderCompareTable({
      title: "연납 신청 시기별 공제 기간과 실효 할인율 (중형 2,000cc 신차 기준)",
      subtitle: "연납 공제율 5%는 신청한 달의 다음 달부터 12월까지 잔여 기간 세액에 적용됩니다.",
      headers: [
        { label: "신청 시기" },
        { label: "공제 대상 기간" },
        { label: "실효 할인율", num: true },
        { label: "2,000cc 할인액", num: true },
        { label: "최종 납부액", num: true }
      ],
      rows: [
        { month: 1, label: "1월 연납 (2027년 1.16~2.1(월))", period: "2~12월 (11개월)", eff: "약 4.58%", cur: true },
        { month: 3, label: "3월 연납 (3.16~3.31)", period: "4~12월 (9개월)", eff: "약 3.77%", cur: false },
        { month: 6, label: "6월 연납 (6.16~6.30)", period: "7~12월 (6개월)", eff: "약 2.50%", cur: false },
        { month: 9, label: "9월 연납 (9.16~9.30)", period: "10~12월 (3개월)", eff: "약 1.25%", cur: false },
        { month: 0, label: "연납 미적용 (6·12월 분납)", period: "없음", eff: "0%", cur: false }
      ].map((row) => {
        const x = Calc.calcCarTax({ carType: "passenger", cc: 1998, carAge: 1, prepayMonth: row.month, carPrice: 3800 * 10000 });
        return {
          current: row.cur,
          cells: [row.label, row.period, row.eff, Calc.formatWon(x.prepayDiscount), Calc.formatWon(x.finalCarTax)]
        };
      })
    });

    const prepayFaqs = [
      {
        q: "작년에 자동차세 연납을 했는데 올해도 다시 신청해야 하나요?",
        a: "기존에 연납한 차량은 별도 재신청 없이 1월 중순에 할인된 연납 고지서가 자동 발송됩니다. 다만 신차를 새로 구매했거나 차량을 교체했다면 위택스·이택스에서 신규 연납 신청을 해야 합니다."
      },
      {
        q: "자동차세 1월 연납은 자동이체가 되나요?",
        a: "아니요, 연납은 납세자가 신고·납부하는 방식이라 정기분 자동이체가 적용되지 않습니다. 2027년 1월 연납 기한인 1월 16일부터 2월 1일(월)까지(1월 31일이 일요일이라 하루 늘어남, 위택스 공고로 최종 확인) 안에 위택스·이택스·신용카드·간편결제로 직접 내야 하며, 미납 시 가산세 없이 6월·12월 정기분 고지서가 정상 발송됩니다."
      }
    ];

    writePage(
      "/car-tax/january-prepay/",
      renderLayout({
        routePath: "/car-tax/january-prepay/",
        title: "자동차세 1월 연납 할인 계산기 (배기량별 절약액·신청 기간 총정리)",
        description: "2027년 1월 16일부터 2월 1일(월)까지 자동차세 연납(남은 기간 세액 연 5%·실효 4.58%) 시 1,000cc 경차부터 3,500cc 대형·전기차까지 배기량별 절약액과 납부액을 한눈에 비교합니다.",
        activeNav: "car-tax",
        priority: "0.85",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "자동차세·취득세", href: "/car-tax/" },
          { label: "1월 연납 할인 총정리", href: "/car-tax/january-prepay/" }
        ],
        faqs: prepayFaqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>자동차세 1월 연납 할인 계산기</h1>
              <span class="meta-tag">2027년 1.16~2.1(월) · 실효 4.58%</span>
            </div>
            <p class="subtitle">2027년 1월 16일부터 2월 1일(월)까지(1월 31일이 일요일이라 하루 늘어남, 위택스 공고로 최종 확인) 1년 치 자동차세를 미리 내면 남은 기간 세액(2~12월분)에 연 5%(연세액 대비 약 4.58%)를 공제받습니다. 내 차 배기량별 절약액을 바로 확인하세요.</p>
          </header>
          ${renderWidget("passenger", 1998, 3800)}
          ${renderAdSlot("pseoMid")}
          ${prepayAllTable}
          ${prepayMonthGuide}
          ${matrixLinks("january-prepay")}
          ${renderTaxTipsSection("carTax")}
          ${renderOfficialLinks("carTax")}
          ${renderFaqSection(prepayFaqs)}
        `
      })
    );

    /* 시즌 핵심 허브 2: 하이브리드 자동차세 · 취득세 */
    const hybridRows = [
      { label: "1.6 하이브리드 (쏘렌토·싼타페·그랜저·스포티지·아반떼 HEV)", type: "passenger", cc: 1598, price: 4200, cur: true },
      { label: "2.0 하이브리드 (쏘나타·K5·코나·니로 외 HEV)", type: "passenger", cc: 1999, price: 3800, cur: false },
      { label: "2.5 하이브리드 (팰리세이드·수입 대형 HEV)", type: "passenger", cc: 2497, price: 5800, cur: false },
      { label: "동급 가솔린 2.5 (비교용)", type: "passenger", cc: 2497, price: 4500, cur: false },
      { label: "전기차 EV (비교용 · 배기량 무관 정액)", type: "ev", cc: 0, price: 5000, cur: false }
    ].map((h) => {
      const x = Calc.calcCarTax({ carType: h.type, cc: h.cc, carAge: 1, prepayMonth: 1, carPrice: h.price * 10000 });
      return {
        current: h.cur,
        cells: [h.label, Calc.formatWon(x.annualCarTax), Calc.formatWon(x.finalCarTax), Calc.formatWon(x.finalAcqTax)]
      };
    });

    const hybridTable = renderCompareTable({
      title: "하이브리드(HEV) 배기량별 자동차세 · 취득세 vs 전기차 비교",
      subtitle: "하이브리드는 전기차 정액(13만 원)이 아니라 엔진 배기량 기준으로 과세되며, 하이브리드 취득세 감면(40만 원)은 2024년 말 종료되어 일반 승용차와 동일하게 7%가 부과됩니다.",
      headers: [
        { label: "차량 구분" },
        { label: "연간 자동차세", num: true },
        { label: "1월 연납 최종액", num: true },
        { label: "신차 취득세 (예시가)", num: true }
      ],
      rows: hybridRows
    });

    const hybridFaqs = [
      {
        q: "하이브리드 자동차세는 전기차처럼 연 13만 원인가요?",
        a: "아니요. 전기차·수소차만 배기량이 없어 연 13만 원 정액이며, 하이브리드는 내연기관 엔진이 탑재되어 배기량(cc) 기준으로 부과됩니다. 다만 쏘렌토·싼타페·그랜저 하이브리드처럼 1.6 터보(1,598cc) 엔진을 쓰는 모델은 연 약 29만 원(1월 연납 약 27.7만 원)으로 동급 2.5 가솔린(약 64.9만 원)보다 절반 이하로 저렴합니다."
      },
      {
        q: "2026년 하이브리드 신차 구매 시 취득세 40만 원 감면이 되나요?",
        a: "아니요, 하이브리드 취득세 감면(최대 40만 원)은 2024년 12월 31일로 일몰 종료되었습니다. 2026년 하이브리드 차량은 일반 비영업용 승용차와 동일하게 부가세 제외 공급가액의 7%가 부과되며, 개별소비세 감면(최대 70만 원, 교육세·부가세 연동 약 100만 원)만 2026년 말 반출분까지 유지됩니다."
      }
    ];

    const hev16 = Calc.calcCarTax({ carType: "passenger", cc: 1598, carAge: 1, prepayMonth: 1, carPrice: 4200 * 10000 });
    writePage(
      "/car-tax/hybrid/",
      renderLayout({
        routePath: "/car-tax/hybrid/",
        title: "2026 하이브리드 자동차세 · 취득세 계산기 (1.6·2.0·2.5 HEV 비교)",
        description: `쏘렌토·싼타페·그랜저 1.6 하이브리드(1,598cc) 연 ${Calc.formatWon(hev16.annualCarTax)}(1월 연납 ${Calc.formatWon(hev16.finalCarTax)}) 및 2.0·2.5 HEV 자동차세와 2026 취득세를 계산합니다.`,
        activeNav: "car-tax",
        priority: "0.85",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "자동차세·취득세", href: "/car-tax/" },
          { label: "하이브리드 자동차세", href: "/car-tax/hybrid/" }
        ],
        faqs: hybridFaqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2026 하이브리드 자동차세 · 취득세 계산기</h1>
              <span class="meta-tag">1.6·2.0·2.5 HEV 배기량 기준</span>
            </div>
            <p class="subtitle">하이브리드는 엔진 배기량 기준으로 자동차세가 부과됩니다. 1,598cc 하이브리드 신차는 연 <strong>${Calc.formatWon(hev16.annualCarTax)}</strong>(1월 연납 <strong>${Calc.formatWon(hev16.finalCarTax)}</strong>)입니다.</p>
          </header>
          ${renderWidget("passenger", 1598, 4200)}
          ${renderAdSlot("pseoMid")}
          ${hybridTable}
          ${matrixLinks("hybrid")}
          ${renderTaxTipsSection("carTax")}
          ${renderOfficialLinks("carTax")}
          ${renderFaqSection(hybridFaqs)}
        `
      })
    );

    /* 검색 수요가 확인된 2,500cc 페이지 전용 해설 (숫자는 계산 모듈 결과) */
    function renderCar2500Note(c) {
      const at = (cc, age = 1) => Calc.calcCarTax({ carType: "passenger", cc, carAge: age, prepayMonth: 1, carPrice: c.price * 10000 });
      const me = at(c.cc);
      const c2000 = at(1998);
      const c3000 = at(2996);
      const perCc = Math.round(me.annualCarTax / 1.3 / c.cc);
      const a8 = at(c.cc, 8);
      const a12 = at(c.cc, 12);
      return `
        <section class="section-block prose-sheet" data-band-note="car-tax" aria-label="2,500cc 자동차세 해설">
          <h2>2,500cc 자동차세, 2,000cc·3,000cc와 얼마나 다를까</h2>
          <p>비영업용 승용차는 1,600cc를 넘으면 배기량 1cc마다 같은 세율(cc당 ${perCc}원, 지방교육세 30% 별도)이 붙어 배기량에 정비례합니다. 그래서 ${c.label}(${c.cc.toLocaleString("ko-KR")}cc)의 신차 기준 연 자동차세 <strong>${Calc.formatWon(me.annualCarTax)}</strong>은 2,000cc급(${Calc.formatWon(c2000.annualCarTax)})보다 <strong>${Calc.formatWon(me.annualCarTax - c2000.annualCarTax)}</strong> 많고, 3,000cc급(${Calc.formatWon(c3000.annualCarTax)})보다 ${Calc.formatWon(c3000.annualCarTax - me.annualCarTax)} 적습니다. 차 값은 세액에 영향을 주지 않습니다.</p>
          <p>오래 탈수록 줄어듭니다. 3년 차부터 해마다 5%씩 경감되어 8년 차에는 ${Calc.formatWon(a8.annualCarTax)}, 12년 차 이상이면 절반인 ${Calc.formatWon(a12.annualCarTax)}입니다. 중고차를 살 때는 최초 등록일 기준 차령으로 계산합니다.</p>
          <p>6월·12월에 나눠 내는 대신 1월에 1년 치를 한 번에 내면(연납) 신차 기준 <strong>${Calc.formatWon(me.prepayDiscount)}</strong>을 덜 냅니다. 위택스나 관할 지자체에서 신청할 수 있습니다.</p>
          <p class="muted small">근거: 지방세법 제127조(자동차세 세율), 제151조(지방교육세), 위 계산기 결과. ${DATA.year}년 기준이며 연납 할인율은 해마다 달라질 수 있습니다.</p>
        </section>`;
    }

    carPresets.forEach((c, idx) => {
      const r1 = Calc.calcCarTax({ carType: c.type, cc: c.cc, carAge: 1, prepayMonth: 1, carPrice: c.price * 10000 });
      const prev = idx > 0 ? { href: `/car-tax/${carPresets[idx - 1].slug}/`, label: carPresets[idx - 1].label } : null;
      const next = idx < carPresets.length - 1 ? { href: `/car-tax/${carPresets[idx + 1].slug}/`, label: carPresets[idx + 1].label } : null;
      const ageRows = [1, 3, 5, 8, 12].map((age) => {
        const x = Calc.calcCarTax({ carType: c.type, cc: c.cc, carAge: age, prepayMonth: 1, carPrice: c.price * 10000 });
        return {
          current: age === 1,
          cells: [`${age}년 차${age >= 12 ? " 이상" : ""}`, `${Math.round(x.ageDiscountRate * 100)}%`, Calc.formatWon(x.annualCarTax), Calc.formatWon(x.finalCarTax)]
        };
      });
      const cmp = renderCompareTable({
        title: `${c.label} 연식(차령)별 자동차세 비교`,
        subtitle: c.type === "van11"
          ? "11인승 이상 승합차는 정액 65,000원(지방교육세 면제, 차령 경감 미적용)이며, 1월 연납 시 약 4.58%가 할인됩니다."
          : "지방교육세 30% 포함 금액이며, 1월 연납 시 약 4.58%가 추가 할인됩니다.",
        headers: [
          { label: "차령" },
          { label: "차령 경감", num: true },
          { label: "연간 자동차세", num: true },
          { label: "1월 연납 최종액", num: true }
        ],
        rows: ageRows
      });
      const prepayCmp = renderCompareTable({
        title: `${c.label} 연납 시기별(1월·3월·6월·9월) 할인액 비교`,
        subtitle: "신차 1년 차 기준이며, 1월 연납 신청 시 연간 절약액이 가장 큽니다.",
        headers: [
          { label: "납부 방식" },
          { label: "할인액", num: true },
          { label: "최종 납부액", num: true }
        ],
        rows: [
          { m: 1, lbl: "1월 연납 (실효 4.58%)", cur: true },
          { m: 3, lbl: "3월 연납 (실효 3.77%)", cur: false },
          { m: 6, lbl: "6월 연납 (실효 2.50%)", cur: false },
          { m: 9, lbl: "9월 연납 (실효 1.25%)", cur: false },
          { m: 0, lbl: "연납 미적용 (6·12월 분납)", cur: false }
        ].map((p) => {
          const x = Calc.calcCarTax({ carType: c.type, cc: c.cc, carAge: 1, prepayMonth: p.m, carPrice: c.price * 10000 });
          return {
            current: p.cur,
            cells: [p.lbl, x.prepayUnavailable ? "6월 일시부과 (연납 불가)" : Calc.formatWon(x.prepayDiscount), Calc.formatWon(x.finalCarTax)]
          };
        })
      });
      const carSeoMap = {
        "2500cc": {
          title: `2500cc 자동차세 ${DATA.year}년 얼마? 연납 할인 포함 계산`,
          description: `2500cc 승용차(${c.examples}) ${DATA.year}년 자동차세는 신차 연 ${Calc.formatWon(r1.annualCarTax)}, 1월 연납 할인 적용 시 ${Calc.formatWon(r1.finalCarTax)}입니다. 차령 경감과 연납 시기별 금액을 바로 계산하세요.`,
          appendSiteName: false
        },
        ev: {
          title: `전기차 자동차세 기준 ${DATA.year}년 얼마? 연 13만 원·1월 연납 계산`,
          description: `전기차(${c.examples})는 배기량과 무관하게 연 ${Calc.formatWon(r1.annualCarTax)}(지방교육세 포함), 1월 연납 시 ${Calc.formatWon(r1.finalCarTax)}입니다. ${DATA.year}년 전기차 취득세 140만 원 감면까지 계산합니다.`,
          appendSiteName: false
        },
        "2000cc": {
          title: `2000cc 자동차세 ${DATA.year}년 얼마? 연 ${Calc.formatWon(r1.annualCarTax)} · 1월 연납`,
          description: `2000cc 승용차(${c.examples}) ${DATA.year}년 신차 자동차세는 연 ${Calc.formatWon(r1.annualCarTax)}, 1월 연납 시 ${Calc.formatWon(r1.finalCarTax)}입니다. 차령별 경감과 연납 할인을 계산합니다.`,
          appendSiteName: false
        }
      };
      const carSeo = carSeoMap[c.slug];

      writePage(
        `/car-tax/${c.slug}/`,
        renderLayout({
          routePath: `/car-tax/${c.slug}/`,
          title: carSeo ? carSeo.title : `${c.label} 자동차세 · 1월 연납 (연 ${Calc.formatWon(r1.annualCarTax)})`,
          description: carSeo
            ? carSeo.description
            : `${c.label}(${c.examples}) 신차 기준 연간 자동차세는 ${Calc.formatWon(r1.annualCarTax)}, 1월 연납 시 ${Calc.formatWon(r1.finalCarTax)}입니다.`,
          appendSiteName: carSeo ? carSeo.appendSiteName : true,
          activeNav: "car-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "자동차세", href: "/car-tax/" },
            { label: c.label, href: `/car-tax/${c.slug}/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <div class="page-head-row">
                <h1>${c.label} 자동차세 · 취득세</h1>
                <span class="meta-tag">${c.examples}</span>
              </div>
              <p class="subtitle">신차 기준 연간 자동차세는 <strong>${Calc.formatWon(r1.annualCarTax)}</strong>, 1월 연납 시 <strong>${Calc.formatWon(r1.finalCarTax)}</strong>(할인 ${Calc.formatWon(r1.prepayDiscount)})입니다.</p>
            </header>
            ${renderWidget(c.type, c.cc, c.price)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${prepayCmp}
            ${c.slug === "2500cc" ? renderCar2500Note(c) : ""}
            ${renderTaxTipsSection("carTax")}
            ${renderAffiliateCard("carTax")}
            ${renderOfficialLinks("carTax")}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(c.slug)}
          `
        })
      );
    });
  }

  /* 18. 기타소득세(8.8%) 계산기 */
  function buildOtherIncomePage() {
    const othPresets = [50, 100, 300, 500];

    function renderWidget(defGrossManwon) {
      const res = Calc.calcOtherIncomeTax({ gross: defGrossManwon * 10000, expenseRatePct: 60 });
      return `
          <section class="calc-grid">
            <div class="sheet">
              <h2 class="sheet-title">지급액 및 소득 유형</h2>
              <div class="field">
                <label for="oth-gross">지급 금액 (세전)</label>
                <div class="input-wrap"><input id="oth-gross" type="number" min="0" step="10" value="${defGrossManwon}" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="oth-presets">
                  <button type="button" class="chip-btn" data-preset="30">30만</button>
                  <button type="button" class="chip-btn" data-preset="100">100만</button>
                  <button type="button" class="chip-btn" data-preset="300">300만</button>
                  <button type="button" class="chip-btn" data-preset="500">500만</button>
                </div>
              </div>
              <div class="field">
                <label for="oth-exp-rate">소득 유형 (필요경비율)</label>
                <select id="oth-exp-rate">
                  <option value="60" selected>강연료 · 원고료 · 자문료 · 심사료 (경비 60% → 8.8%)</option>
                  <option value="80">공익·학술상 · 다수 경쟁 상금 (경비 80% → 4.4%)</option>
                  <option value="0">경품 · 이벤트 당첨 · 위약금 (경비 0% → 22%)</option>
                </select>
              </div>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">기타소득세 산출 내역</h2>
              <div class="result-summary">
                <div class="result-label">예상 실수령액</div>
                <div class="result-main num" id="res-oth-main">${Calc.formatWon(res.net)}</div>
                <div class="result-sub num" id="res-oth-sub">원천징수 ${Calc.formatWon(res.totalTax)} (실효세율 ${Calc.formatPercent(res.effectiveRate, 1)})</div>
                <p class="result-note" id="res-oth-note"></p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>세전 지급액</th><td id="res-oth-gross">${Calc.formatWon(res.gross)}</td></tr>
                  <tr><th>필요경비 공제</th><td id="res-oth-exp">${negWon(res.expenseAmount)} (60%)</td></tr>
                  <tr><th>기타소득금액 (과표)</th><td id="res-oth-income">${Calc.formatWon(res.otherIncome)}</td></tr>
                  <tr><th>기타소득세 (20%)</th><td id="res-oth-inc-tax">${Calc.formatWon(res.incomeTax)}</td></tr>
                  <tr><th>지방소득세 (2%)</th><td id="res-oth-loc-tax">${Calc.formatWon(res.localTax)}</td></tr>
                  <tr class="total-row"><th>원천징수 세액 합계</th><td id="res-oth-total-tax">${negWon(res.totalTax)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("oth")}
            </div>
          </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>지급 금액별 기타소득세 (8.8% · 4.4% · 22%) 비교</h2>
        <div class="link-matrix">
          ${othPresets.map((m) => `<a class="matrix-pill ${current === m ? "current" : ""}" href="/other-income/${m}-manwon/">지급액 ${formatKoreanManwonLabel(m)}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "강연료·원고료에서 왜 8.8%를 떼나요?",
        a: "일시적 인적용역 기타소득은 지급액의 60%를 필요경비로 인정하고 나머지 40%에 22%(소득세 20% + 지방소득세 2%)를 매기므로 전체 지급액의 8.8%가 원천징수됩니다."
      },
      {
        q: "기타소득이 얼마 이하이면 세금을 안 내나요?",
        a: "건별 기타소득금액(필요경비 차감 후)이 5만 원 이하이면 과세최저한으로 세금이 0원입니다. 필요경비 60% 기준 지급액 12만 5,000원 이하가 비과세입니다."
      },
      {
        q: "기타소득이 있으면 5월에 종합소득세 신고를 꼭 해야 하나요?",
        a: "1년간 기타소득금액(필요경비를 뺀 금액) 합계가 300만 원 이하이면 8.8% 원천징수로 끝내는 분리과세와 5월 종합소득세 합산 중 유리한 쪽을 선택할 수 있습니다. 300만 원을 초과하면 반드시 5월에 합산 신고해야 합니다."
      },
      {
        q: "프리랜서 3.3%와 기타소득 8.8%는 어떤 기준으로 구분되나요?",
        a: "독립된 자격으로 같은 일을 계속·반복해서 받는 소득은 사업소득(3.3%), 직장인이나 학생 등이 일시적·우발적으로 강연·원고·자문을 하고 받는 소득은 기타소득(8.8%)으로 원천징수합니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "프리랜서 3.3% 계산기", desc: "계속·반복적 사업소득(3.3%)과 실수령 비교", href: "/freelancer/" },
      { title: "종합소득세 계산기", desc: "연 300만 원 초과 시 5월 합산 세액 확인", href: "/business-tax/" }
    ]);

    writePage(
      "/other-income/",
      renderLayout({
        routePath: "/other-income/",
        title: `${DATA.year} 기타소득세(8.8%) 계산기 (강연료 · 원고료 · 상금 실수령액)`,
        description: "일시적 강연료·원고료·자문료(8.8%), 공익상(4.4%), 경품·상금(22%)의 원천징수 세액과 실수령액, 300만 원 분리과세 여부를 계산합니다.",
        activeNav: "other-income",
        priority: "0.85",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "기타소득세 8.8%", href: "/other-income/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${DATA.year} 기타소득세(8.8%) 계산기</h1>
            <p class="subtitle">강연료·원고료·심사료·상금의 필요경비 공제 후 원천징수 세액과 실수령액을 계산합니다.</p>
          </header>
          ${renderWidget(100)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("otherIncome")}
          ${renderAffiliateCard("otherIncome")}
          ${renderOfficialLinks("otherIncome")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    othPresets.forEach((m, idx) => {
      const label = formatKoreanManwonLabel(m);
      const r60 = Calc.calcOtherIncomeTax({ gross: m * 10000, expenseRatePct: 60 });
      const r80 = Calc.calcOtherIncomeTax({ gross: m * 10000, expenseRatePct: 80 });
      const r0 = Calc.calcOtherIncomeTax({ gross: m * 10000, expenseRatePct: 0 });
      const prev = idx > 0 ? { href: `/other-income/${othPresets[idx - 1]}-manwon/`, label: `지급액 ${formatKoreanManwonLabel(othPresets[idx - 1])}` } : null;
      const next = idx < othPresets.length - 1 ? { href: `/other-income/${othPresets[idx + 1]}-manwon/`, label: `지급액 ${formatKoreanManwonLabel(othPresets[idx + 1])}` } : null;
      const cmp = renderCompareTable({
        title: `기타소득 ${label} 유형별 원천징수 · 실수령액 비교`,
        subtitle: "소득 유형에 따른 필요경비율(60% · 80% · 0%) 차이로 실효세율이 8.8% · 4.4% · 22%로 달라집니다.",
        headers: [
          { label: "소득 유형" },
          { label: "기타소득금액", num: true },
          { label: "원천징수 세액", num: true },
          { label: "실수령액", num: true }
        ],
        rows: [
          { current: true, cells: ["강연료·원고료·자문료 (경비 60% → 8.8%)", Calc.formatWon(r60.otherIncome), Calc.formatWon(r60.totalTax), Calc.formatWon(r60.net)] },
          { current: false, cells: ["공익·학술상·경쟁 상금 (경비 80% → 4.4%)", Calc.formatWon(r80.otherIncome), Calc.formatWon(r80.totalTax), Calc.formatWon(r80.net)] },
          { current: false, cells: ["경품·이벤트·위약금 (경비 0% → 22%)", Calc.formatWon(r0.otherIncome), Calc.formatWon(r0.totalTax), Calc.formatWon(r0.net)] }
        ]
      });
      writePage(
        `/other-income/${m}-manwon/`,
        renderLayout({
          routePath: `/other-income/${m}-manwon/`,
          title: `기타소득 ${label} 세금(8.8%) · 실수령액 (${Calc.formatWon(r60.net)})`,
          description: `강연료·원고료 ${label} 지급 시 8.8% 원천징수 세액은 ${Calc.formatWon(r60.totalTax)}, 실수령액은 ${Calc.formatWon(r60.net)}입니다.`,
          activeNav: "other-income",
          priority: "0.7",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "기타소득세 8.8%", href: "/other-income/" },
            { label: `지급액 ${label}`, href: `/other-income/${m}-manwon/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>기타소득 ${label} 세금 · 실수령액</h1>
              <p class="subtitle">강연료·원고료(8.8%) 기준 세금은 <strong>${Calc.formatWon(r60.totalTax)}</strong>, 실수령액은 <strong>${Calc.formatWon(r60.net)}</strong>입니다.</p>
            </header>
            ${renderWidget(m)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("otherIncome")}
            ${renderAffiliateCard("otherIncome")}
            ${renderOfficialLinks("otherIncome")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(m)}
          `
        })
      );
    });
  }

  /* 19. 보유세(재산세 · 종합부동산세) 계산기 */
  function buildHoldingTaxPages() {
    const prices = [6, 9, 12, 15, 20, 30];

    function renderWidget(defEok) {
      const res = Calc.calcHoldingTax({ officialPrice: defEok * 100000000, isOneHome: true, ownerAge: 45, holdYears: 5 });
      return `
        <section class="calc-grid">
          <div class="sheet">
            <h2 class="sheet-title">주택 공시가격 및 보유 조건</h2>
            <div class="field">
              <label for="hold-price">주택 공시가격 합계 (시세 아님)</label>
              <div class="input-wrap"><input id="hold-price" type="number" min="0" step="1" value="${defEok}" /><span class="input-unit">억 원</span></div>
              <div class="preset-row" id="hold-presets">
                <button type="button" class="chip-btn" data-preset="6">6억</button>
                <button type="button" class="chip-btn" data-preset="9">9억</button>
                <button type="button" class="chip-btn" data-preset="12">12억</button>
                <button type="button" class="chip-btn" data-preset="15">15억</button>
                <button type="button" class="chip-btn" data-preset="20">20억</button>
              </div>
            </div>
            <div class="field">
              <label class="checkbox-row"><input id="hold-onehome" type="checkbox" checked /><span>1세대 1주택 단독명의 (종부세 12억 공제 · 재산세 43~45% 특례)</span></label>
              <div id="hold-three-field" hidden>
                <label class="checkbox-row"><input id="hold-threeplus" type="checkbox" /><span>3주택 이상 보유 (종부세 중과세율 적용)</span></label>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="hold-age">소유자 연령 (만 60세+ 공제)</label>
                <div class="input-wrap"><input id="hold-age" type="number" min="20" max="100" step="1" value="45" /><span class="input-unit">세</span></div>
              </div>
              <div class="field">
                <label for="hold-years">주택 보유기간 (5년+ 공제)</label>
                <div class="input-wrap"><input id="hold-years" type="number" min="0" max="40" step="1" value="5" /><span class="input-unit">년</span></div>
              </div>
            </div>
            <p class="calc-note">2026년 1주택 재산세 공정시장가액비율(43~45%), 종부세 기본공제(1주택 12억 / 일반 9억, 공정시장 60%) 기준 추정치입니다.</p>
          </div>
          <div class="sheet receipt">
            <h2 class="sheet-title">연간 보유세 (재산세 + 종부세)</h2>
            <div class="result-summary">
              <div class="result-label">예상 연간 총 보유세</div>
              <div class="result-main num" id="res-hold-main">${Calc.formatWon(res.totalHoldingTax)}</div>
              <div class="result-sub num" id="res-hold-sub">재산세 등 ${Calc.formatWon(res.totalPropertyTax)} + 종부세 등 ${Calc.formatWon(res.totalJongbuTax)}</div>
            </div>
            <table class="breakdown-table">
              <tbody>
                <tr><th>재산세 과세표준</th><td id="res-hold-prop-base">${Calc.formatWon(res.propBase)}</td></tr>
                <tr><th>재산세 본세</th><td id="res-hold-prop">${Calc.formatWon(res.propertyTax)}</td></tr>
                <tr><th>도시지역분 + 지방교육세</th><td id="res-hold-urban">${Calc.formatWon(res.urbanTax + res.propEduTax)}</td></tr>
                <tr><th>종부세 과세표준</th><td id="res-hold-jb-base">${Calc.formatWon(res.jongbuBase)}</td></tr>
                <tr><th>고령자·장기보유 세액공제</th><td id="res-hold-jb-credit">${res.creditRate > 0 ? Math.round(res.creditRate * 100) + "% 적용" : "해당 없음"}</td></tr>
                <tr><th>종합부동산세 + 농특세</th><td id="res-hold-jb">${Calc.formatWon(res.totalJongbuTax)}</td></tr>
                <tr class="total-row"><th>연간 총 보유세 합계</th><td id="res-hold-total">${Calc.formatWon(res.totalHoldingTax)}</td></tr>
              </tbody>
            </table>
            ${renderResultActions("hold")}
          </div>
        </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>공시가격별 보유세 계산</h2>
        <div class="link-matrix">
          ${prices.map((p) => `<a class="matrix-pill ${current === p ? "current" : ""}" href="/holding-tax/${p}-eok/">공시가 ${p}억 원</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "종합부동산세는 공시가격이 얼마를 넘어야 나오나요?",
        a: "2026년 기준 1세대 1주택 단독명의는 공시가격 12억 원 초과, 다주택자 또는 일반 개인은 공시가격 합계 9억 원 초과(부부 공동명의는 각 9억씩 18억 초과)부터 종부세가 부과됩니다."
      },
      {
        q: "재산세와 종부세는 언제 납부하나요?",
        a: "매년 6월 1일 소유자를 기준으로 재산세는 7월과 9월에 절반씩 나누어 내고, 종합부동산세는 12월 1일~15일에 납부합니다."
      },
      {
        q: "1세대 1주택 종부세 고령자·장기보유 공제는 최대 몇 %인가요?",
        a: "만 60세 이상(20~40%) 고령자 공제와 5년 이상 보유(20~50%) 장기보유 공제를 합산해 최대 80%까지 종부세 산출세액에서 깎아 줍니다. 단, 1세대 1주택 단독명의(또는 특례 신청 부부 공동명의)에만 적용됩니다."
      },
      {
        q: "부부 공동명의와 단독명의 중 종부세는 어느 쪽이 유리한가요?",
        a: "부부 공동명의는 각자 9억 원씩 총 18억 원까지 공제받을 수 있어 고령자·장기보유 공제가 적은 젊은 부부에게 유리한 경우가 많습니다. 반대로 나이가 60세 이상이고 오래 보유했다면 단독명의(또는 공동명의 1주택 특례 선택)의 최대 80% 세액공제가 더 유리할 수 있습니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "주택 취등록세", desc: "주택 매수 시 취등록세 계산", href: "/real-estate/" },
      { title: "부동산 양도세", desc: "주택 매도 시 양도소득세 계산", href: "/transfer-tax/" }
    ]);

    writePage(
      "/holding-tax/",
      renderLayout({
        routePath: "/holding-tax/",
        title: `${DATA.year} 보유세 계산기 (재산세 · 종합부동산세 1주택 12억 공제)`,
        description: "주택 공시가격으로 2026년 재산세(1주택 43~45% 공정시장가액비율)와 종합부동산세(12억/9억 공제·고령자·장기보유 공제)를 계산합니다.",
        activeNav: "holding-tax",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "보유세(재산세·종부세)", href: "/holding-tax/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <h1>${DATA.year} 보유세 (재산세 · 종부세) 계산기</h1>
            <p class="subtitle">주택 공시가격과 1주택·연령·보유기간으로 7·9월 재산세와 12월 종부세를 계산합니다.</p>
          </header>
          ${renderWidget(15)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("holdingTax")}
          ${renderAffiliateCard("holdingTax")}
          ${renderOfficialLinks("holdingTax")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    /* 검색 수요가 확인된 공시가 20억 페이지 전용 해설: 1주택 고령자·장기보유 세액공제 효과 */
    function renderHolding20Note(p) {
      const cases = [[45, 5], [60, 5], [45, 15], [65, 10], [70, 15]].map(([age, years]) => ({ age, years, r: Calc.calcHoldingTax({ officialPrice: p * 1e8, isOneHome: true, ownerAge: age, holdYears: years }) }));
      const base = cases[0].r;
      const best = cases[cases.length - 1].r;
      const table = renderCompareTable({
        title: `공시가격 ${p}억 원 1주택, 나이·보유 기간별 보유세`,
        subtitle: "재산세는 나이·보유 기간과 관계없이 같고, 종부세만 세액공제(최대 80%)로 줄어듭니다.",
        headers: [{ label: "소유자 나이 · 보유 기간" }, { label: "종부세 세액공제", num: true }, { label: "종부세 등", num: true }, { label: "연간 총 보유세", num: true }],
        rows: cases.map((x, i) => ({ current: i === 0, cells: [`${x.age}세 · ${x.years}년 보유`, `${Math.round(x.r.creditRate * 100)}%`, Calc.formatWon(x.r.totalJongbuTax), Calc.formatWon(x.r.totalHoldingTax)] }))
      });
      return `
        <section class="section-block prose-sheet" data-band-note="holding-tax" aria-label="공시가격 ${p}억 원 1주택 세액공제 해설">
          <h2>같은 ${p}억 집이라도 종부세가 ${Math.round(base.totalJongbuTax / Math.max(1, best.totalJongbuTax))}배 차이 나는 이유</h2>
          <p>1세대 1주택자는 종부세를 계산할 때 공시가격에서 12억 원을 먼저 빼고, 남은 세액에서 <strong>고령자 공제(60세 이상)</strong>와 <strong>장기보유 공제(5년 이상)</strong>를 합쳐 최대 80%까지 깎아 줍니다. 재산세(연 ${Calc.formatWon(base.totalPropertyTax)})는 그대로입니다.</p>
          <p>그래서 45세·5년 보유자의 종부세는 ${Calc.formatWon(base.totalJongbuTax)}이지만, 70세·15년 보유자는 ${Calc.formatWon(best.totalJongbuTax)}만 냅니다. 부모님 집이나 오래 산 집의 보유세를 볼 때는 나이와 취득일을 꼭 넣어 계산해야 합니다. 두 공제는 1세대 1주택일 때만 적용되고, 다주택이면 받을 수 없습니다.</p>
        </section>
        ${table}
        <p class="muted small">근거: 종합부동산세법 제8조(과세표준, 1세대 1주택 12억 원 공제)·제9조(고령자·장기보유 세액공제, 합계 80% 한도). 계산은 위 계산기와 같은 ${DATA.year}년 공정시장가액비율 기준입니다.</p>`;
    }

    prices.forEach((p, idx) => {
      const r1 = Calc.calcHoldingTax({ officialPrice: p * 1e8, isOneHome: true, ownerAge: 45, holdYears: 5 });
      const rMulti = Calc.calcHoldingTax({ officialPrice: p * 1e8, isOneHome: false, isThreePlus: false });
      const prev = idx > 0 ? { href: `/holding-tax/${prices[idx - 1]}-eok/`, label: `공시가 ${prices[idx - 1]}억 원` } : null;
      const next = idx < prices.length - 1 ? { href: `/holding-tax/${prices[idx + 1]}-eok/`, label: `공시가 ${prices[idx + 1]}억 원` } : null;
      const cmp = renderCompareTable({
        title: `공시가격 ${p}억 원 1주택 vs 다주택 보유세 비교`,
        subtitle: "2026년 1주택 재산세 특례(43~45%)와 종부세 12억·9억 기본공제 기준입니다.",
        headers: [
          { label: "보유 조건" },
          { label: "재산세 등", num: true },
          { label: "종부세 등", num: true },
          { label: "연간 총 보유세", num: true }
        ],
        rows: [
          { current: true, cells: ["1세대 1주택 (5년 보유)", Calc.formatWon(r1.totalPropertyTax), Calc.formatWon(r1.totalJongbuTax), Calc.formatWon(r1.totalHoldingTax)] },
          { current: false, cells: ["일반 2주택 (공제 9억)", Calc.formatWon(rMulti.totalPropertyTax), Calc.formatWon(rMulti.totalJongbuTax), Calc.formatWon(rMulti.totalHoldingTax)] }
        ]
      });
      const holdSeoMap = {
        20: {
          title: `공시가격 20억 보유세 ${DATA.year}년 얼마? 연 ${Calc.formatWon(r1.totalHoldingTax)} 계산`,
          description: `${DATA.year}년 공시가격 20억 원 1세대 1주택(5년 보유) 보유세는 연 ${Calc.formatWon(r1.totalHoldingTax)}(재산세 ${Calc.formatWon(r1.totalPropertyTax)} + 종부세 ${Calc.formatWon(r1.totalJongbuTax)})입니다. 고령자·장기보유 공제까지 계산하세요.`,
          appendSiteName: false
        },
        12: {
          title: `공시가격 12억 보유세 ${DATA.year}년 얼마? 1주택 종부세 0원 계산`,
          description: `${DATA.year}년 공시가격 12억 원 1세대 1주택 보유세는 재산세 ${Calc.formatWon(r1.totalPropertyTax)}이며 종부세는 0원입니다. 다주택 보유세와 비교해 바로 계산하세요.`,
          appendSiteName: false
        }
      };
      const holdSeo = holdSeoMap[p];
      writePage(
        `/holding-tax/${p}-eok/`,
        renderLayout({
          routePath: `/holding-tax/${p}-eok/`,
          title: holdSeo ? holdSeo.title : `공시가격 ${p}억 원 보유세 (재산세·종부세 ${Calc.formatWon(r1.totalHoldingTax)})`,
          description: holdSeo
            ? holdSeo.description
            : `공시가격 ${p}억 원 1세대 1주택(5년 보유) 기준 예상 보유세는 연 ${Calc.formatWon(r1.totalHoldingTax)}(재산세 ${Calc.formatWon(r1.totalPropertyTax)} + 종부세 ${Calc.formatWon(r1.totalJongbuTax)})입니다.`,
          appendSiteName: holdSeo ? holdSeo.appendSiteName : true,
          activeNav: "holding-tax",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "보유세", href: "/holding-tax/" },
            { label: `공시가 ${p}억 원`, href: `/holding-tax/${p}-eok/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>공시가격 ${p}억 원 보유세 (재산세·종부세)</h1>
              <p class="subtitle">1세대 1주택(5년 보유) 기준 연간 예상 보유세는 <strong>${Calc.formatWon(r1.totalHoldingTax)}</strong>입니다.</p>
            </header>
            ${renderWidget(p)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${p === 20 ? renderHolding20Note(p) : ""}
            ${renderTaxTipsSection("holdingTax")}
            ${renderAffiliateCard("holdingTax")}
            ${renderOfficialLinks("holdingTax")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(p)}
          `
        })
      );
    });
  }

  /* 20. 근로장려금 · 자녀장려금 계산기 */
  function buildEitcPage() {
    const eitcPresets = [
      { slug: "single-800", hh: "single", label: "단독가구 연 800만 원", inc: 800, children: 0 },
      { slug: "single-1500", hh: "single", label: "단독가구 연 1,500만 원", inc: 1500, children: 0 },
      { slug: "single-2000", hh: "single", label: "단독가구 연 2,000만 원", inc: 2000, children: 0 },
      { slug: "single-earner-1200", hh: "singleEarner", label: "홑벌이가구 연 1,200만 원", inc: 1200, children: 1 },
      { slug: "single-earner-2000", hh: "singleEarner", label: "홑벌이가구 연 2,000만 원", inc: 2000, children: 1 },
      { slug: "single-earner-2800", hh: "singleEarner", label: "홑벌이가구 연 2,800만 원", inc: 2800, children: 2 },
      { slug: "dual-1500", hh: "dualEarner", label: "맞벌이가구 연 1,500만 원", inc: 1500, children: 1 },
      { slug: "dual-2500", hh: "dualEarner", label: "맞벌이가구 연 2,500만 원", inc: 2500, children: 1 },
      { slug: "dual-3800", hh: "dualEarner", label: "맞벌이가구 연 3,800만 원", inc: 3800, children: 2 }
    ];

    function renderWidget(defHh, defInc, defChildren) {
      const res = Calc.calcEitc({ household: defHh, income: defInc * 10000, children: defChildren, assets: 1 * 100000000 });
      return `
          <section class="calc-grid">
            <div class="sheet">
              <h2 class="sheet-title">가구 · 소득 · 재산 입력</h2>
              <div class="field">
                <label for="eitc-household">가구 유형</label>
                <select id="eitc-household">
                  <option value="single" ${defHh === "single" ? "selected" : ""}>단독가구 (배우자·부양자녀 없음 · 2,200만 미만)</option>
                  <option value="singleEarner" ${defHh === "singleEarner" ? "selected" : ""}>홑벌이가구 (외벌이·부양가족 있음 · 3,200만 미만)</option>
                  <option value="dualEarner" ${defHh === "dualEarner" ? "selected" : ""}>맞벌이가구 (부부 각 300만 이상 · 4,400만 미만)</option>
                </select>
              </div>
              <div class="field">
                <label for="eitc-income">연간 부부합산 총소득</label>
                <div class="input-wrap"><input id="eitc-income" type="number" min="0" step="100" value="${defInc}" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="eitc-presets">
                  <button type="button" class="chip-btn" data-preset="800">800만</button>
                  <button type="button" class="chip-btn" data-preset="1500">1,500만</button>
                  <button type="button" class="chip-btn" data-preset="2500">2,500만</button>
                  <button type="button" class="chip-btn" data-preset="3800">3,800만</button>
                </div>
              </div>
              <div class="field-row">
                <div class="field" id="eitc-child-field" ${defHh === "single" ? "hidden" : ""}>
                  <label for="eitc-children">18세 미만 부양자녀 수</label>
                  <div class="input-wrap"><input id="eitc-children" type="number" min="0" max="10" step="1" value="${defChildren}" /><span class="input-unit">명</span></div>
                </div>
                <div class="field">
                  <label for="eitc-assets">가구 재산 합계 (부채 미차감)</label>
                  <div class="input-wrap"><input id="eitc-assets" type="number" min="0" step="0.1" value="1" /><span class="input-unit">억 원</span></div>
                </div>
              </div>
              <p class="calc-note">재산 합계가 1억 7,000만 원 이상~2억 4,000만 원 미만이면 산정액의 50%가 감액되며, 2억 4,000만 원 이상은 제외됩니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">예상 장려금 산출</h2>
              <div class="result-summary">
                <div class="result-label">예상 근로·자녀장려금 합계</div>
                <div class="result-main num" id="res-eitc-main">${Calc.formatWon(res.totalBenefit)}</div>
                <div class="result-sub num" id="res-eitc-sub">근로장려금 ${Calc.formatWon(res.eitc)} + 자녀장려금 ${Calc.formatWon(res.ctc)}</div>
                <p class="result-note" id="res-eitc-note" ${res.statusNote ? "" : "hidden"}>${res.statusNote || ""}</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>근로장려금 소득 상한</th><td id="res-eitc-limit">${Calc.formatWon(res.maxIncomeLimit)} 미만</td></tr>
                  <tr><th>재산 요건 (2.4억 미만)</th><td id="res-eitc-asset">충족 (100% 지급)</td></tr>
                  <tr><th>예상 근로장려금</th><td id="res-eitc-work">${Calc.formatWon(res.eitc)}</td></tr>
                  <tr class="total-row"><th>예상 자녀장려금</th><td id="res-eitc-child">${Calc.formatWon(res.ctc)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("eitc")}
            </div>
          </section>
      `;
    }

    const matrixLinks = (current) => `
      <section class="section-block">
        <h2>가구 유형 · 소득별 2026 근로장려금 바로가기</h2>
        <div class="link-matrix">
          ${eitcPresets.map((p) => `<a class="matrix-pill ${current === p.slug ? "current" : ""}" href="/eitc/${p.slug}/">${p.label}</a>`).join("")}
        </div>
      </section>
    `;

    const faqs = [
      {
        q: "2026년 근로장려금 소득 기준과 최대 지급액은 얼마인가요?",
        a: "단독가구 연 2,200만 원 미만(최대 165만 원), 홑벌이가구 3,200만 원 미만(최대 285만 원), 맞벌이가구 4,400만 원 미만(최대 330만 원)이며, 가구 재산 합계가 2억 4,000만 원 미만이어야 합니다."
      },
      {
        q: "자녀장려금은 근로장려금과 중복해서 받을 수 있나요?",
        a: "네, 18세 미만 부양자녀가 있고 부부합산 소득이 7,000만 원 미만·재산 2억 4,000만 원 미만이면 근로장려금과 별도로 자녀 1인당 50만~100만 원을 함께 받을 수 있습니다(단, 연말정산 자녀세액공제와 중복 불가)."
      },
      {
        q: "근로장려금 재산 요건에 전세보증금과 대출(부채)도 포함되나요?",
        a: "6월 1일 기준 가구원 전체의 주택·토지·전세금·금융재산·자동차 등을 합산해 2억 4,000만 원 미만이어야 하며, 주택담보대출이나 신용대출 같은 부채는 빼지 않습니다. 합계가 1억 7,000만 원 이상이면 산정액의 50%만 지급됩니다."
      },
      {
        q: "근로장려금 정기 신청과 반기 신청은 언제 하나요?",
        a: "정기 신청은 매년 5월 1일~31일(지급은 8~9월경)이며, 근로소득만 있는 가구는 9월(상반기분)과 다음 해 3월(하반기분)에 반기 신청을 선택해 나누어 받을 수 있습니다."
      }
    ];
    const related = renderRelatedCalcs([
      { title: "2027 생계급여 계산 · 주거급여 모의계산", desc: "1~7인 기준중위소득(1인 생계 875,533원·주거 1,313,300원)과 1~4급지 기준임대료 계산", href: "/welfare/2027-livelihood-housing/" },
      { title: "2026 연말정산 환급금 계산기", desc: "2026년 귀속 근로소득세 예상 환급금 자동 계산", href: "/year-end-tax/" },
      { title: "2026 자녀세액공제 계산기", desc: "자녀장려금과 중복 여부 및 25·55·95만 원 공제 확인", href: "/year-end-tax/child-credit/" },
      { title: "주휴수당 계산기", desc: "2026 최저시급 10,320원 기준 월급 환산", href: "/weekly-holiday/" }
    ]);

    writePage(
      "/eitc/",
      renderLayout({
        routePath: "/eitc/",
        title: `근로장려금 계산기 ${DATA.year} · 자격·금액 얼마? 최대 330만 원`,
        description: `가구 유형과 연 소득·재산만 넣으면 ${DATA.year}년 근로장려금(단독 165만·홑벌이 285만·맞벌이 330만)과 자녀장려금 수령 가능 금액을 바로 계산합니다.`,
        appendSiteName: false,
        activeNav: "eitc",
        priority: "0.9",
        breadcrumbs: [{ label: "홈", href: "/" }, { label: "근로·자녀장려금", href: "/eitc/" }],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>${DATA.year} 근로장려금 · 자녀장려금 계산기</h1>
              <span class="meta-tag">맞벌이 4,400만 확대 반영</span>
            </div>
            <p class="subtitle">가구 유형과 연 소득·재산 기준으로 예상 근로장려금과 자녀장려금을 바로 확인합니다.</p>
          </header>
          ${renderWidget("single", 1200, 0)}
          ${renderAdSlot("calcMid")}
          ${renderTaxTipsSection("eitc")}
          ${renderAffiliateCard("eitc")}
          ${renderOfficialLinks("eitc")}
          ${related}
          ${matrixLinks(null)}
          ${renderFaqSection(faqs)}
        `
      })
    );

    eitcPresets.forEach((p, idx) => {
      const r100 = Calc.calcEitc({ household: p.hh, income: p.inc * 10000, children: p.children, assets: 100000000 });
      const r50 = Calc.calcEitc({ household: p.hh, income: p.inc * 10000, children: p.children, assets: 200000000 });
      const r0Child = Calc.calcEitc({ household: p.hh, income: p.inc * 10000, children: 0, assets: 100000000 });
      const prev = idx > 0 ? { href: `/eitc/${eitcPresets[idx - 1].slug}/`, label: eitcPresets[idx - 1].label } : null;
      const next = idx < eitcPresets.length - 1 ? { href: `/eitc/${eitcPresets[idx + 1].slug}/`, label: eitcPresets[idx + 1].label } : null;
      const cmp = renderCompareTable({
        title: `${p.label} 재산 · 자녀 수별 예상 장려금 비교`,
        subtitle: "가구 재산 1.7억 원 미만은 100% 지급, 1.7억~2.4억 원 미만은 50% 감액됩니다.",
        headers: [
          { label: "조건" },
          { label: "근로장려금", num: true },
          { label: "자녀장려금", num: true },
          { label: "총 예상 수령액", num: true }
        ],
        rows: [
          { current: true, cells: [`재산 1.7억 미만 (자녀 ${p.children}명)`, Calc.formatWon(r100.eitc), Calc.formatWon(r100.ctc), Calc.formatWon(r100.totalBenefit)] },
          { current: false, cells: [`재산 1.7억~2.4억 (50% 감액, 자녀 ${p.children}명)`, Calc.formatWon(r50.eitc), Calc.formatWon(r50.ctc), Calc.formatWon(r50.totalBenefit)] },
          ...(p.children > 0 ? [{ current: false, cells: ["재산 1.7억 미만 (자녀 0명)", Calc.formatWon(r0Child.eitc), "0원", Calc.formatWon(r0Child.totalBenefit)] }] : [])
        ]
      });
      writePage(
        `/eitc/${p.slug}/`,
        renderLayout({
          routePath: `/eitc/${p.slug}/`,
          title: `${DATA.year} ${p.label} 근로장려금 · 자녀장려금 (${Calc.formatWon(r100.totalBenefit)})`,
          description: `2026년 ${p.label}(자녀 ${p.children}명·재산 1.7억 미만) 기준 예상 근로장려금은 ${Calc.formatWon(r100.eitc)}, 총 수령액은 ${Calc.formatWon(r100.totalBenefit)}입니다.`,
          activeNav: "eitc",
          priority: "0.75",
          breadcrumbs: [
            { label: "홈", href: "/" },
            { label: "근로·자녀장려금", href: "/eitc/" },
            { label: p.label, href: `/eitc/${p.slug}/` }
          ],
          faqs,
          bodyHtml: `
            <header class="page-head">
              <h1>${DATA.year} ${p.label} 근로 · 자녀장려금</h1>
              <p class="subtitle">재산 1억 7,000만 원 미만 기준 예상 근로장려금은 <strong>${Calc.formatWon(r100.eitc)}</strong>${r100.ctc > 0 ? `, 자녀장려금 포함 총 <strong>${Calc.formatWon(r100.totalBenefit)}</strong>` : ""}입니다.</p>
            </header>
            ${renderWidget(p.hh, p.inc, p.children)}
            ${renderAdSlot("pseoMid")}
            ${cmp}
            ${renderTaxTipsSection("eitc")}
            ${renderAffiliateCard("eitc")}
            ${renderOfficialLinks("eitc")}
            ${related}
            ${renderPrevNext(prev, next)}
            ${matrixLinks(p.slug)}
          `
        })
      );
    });
  }

  /* 21. 중도퇴사자 · 중도입사자 · 이직 연말정산 계산기 (/year-end-tax/mid-year/) */
  function buildMidYearTaxPage() {
    const defRes = Calc.calcMidYearTax({
      type: "leaver",
      currGross: 2400 * 10000,
      currMonths: 6,
      dependents: 1,
      children: 0,
      creditCard: 600 * 10000,
      debitCash: 400 * 10000,
      pensionIrp: 200 * 10000
    });
    const isDefRefund = defRes.refundAmount >= 0;

    const scenLeaver = Calc.calcMidYearTax({
      type: "leaver",
      currGross: 24000000,
      currMonths: 6,
      dependents: 1,
      creditCard: 6000000,
      debitCash: 4000000,
      pensionIrp: 2000000
    });
    const scenJoiner = Calc.calcMidYearTax({
      type: "joiner",
      currGross: 30000000,
      currMonths: 6,
      dependents: 1,
      creditCard: 7000000,
      debitCash: 3000000
    });
    const scenSwitcher = Calc.calcMidYearTax({
      type: "switcher",
      prevGross: 30000000,
      prevMonths: 6,
      currGross: 40000000,
      currMonths: 6,
      dependents: 1,
      creditCard: 15000000,
      debitCash: 6000000,
      pensionIrp: 3000000
    });
    const fmtRef = (r) => (r.refundAmount >= 0 ? "환급 +" : "추가납부 -") + Calc.formatWon(Math.abs(r.refundAmount));

    const ruleTable = renderCompareTable({
      title: "중도퇴사·중도입사 시 공제 가능 기간 구분표 (2026 귀속)",
      subtitle: "근무하지 않은 달에 쓴 돈은 항목에 따라 공제 여부가 갈립니다. 영수증을 챙기기 전에 먼저 구분하세요.",
      headers: [
        { label: "공제 항목" },
        { label: "무직 기간 지출 공제" },
        { label: "적용 기준 (2026)" }
      ],
      rows: [
        { current: false, cells: ["신용카드·체크카드·현금영수증", "불가 (근무기간만)", "회사에 재직한 달에 결제한 금액만 합산, 문턱은 연간 총급여의 25%"] },
        { current: false, cells: ["의료비·교육비·보장성 보험료·월세", "불가 (근무기간만)", "근로 제공 기간 중 지출분만 대상(의료비 3% 문턱은 연간 총급여 기준)"] },
        { current: true, cells: ["근로소득공제·인적공제(150만)", "연간 전액 적용", "일한 개월 수로 나누지 않고 1년 기준 그대로 공제"] },
        { current: true, cells: ["국민연금·연금저축·IRP·기부금", "가능 (연간 전액)", "퇴사 후 지역가입자 국민연금·연말 연금저축 납입분도 공제 대상"] }
      ]
    });

    const scenarioTable = renderCompareTable({
      title: "상황별 중도퇴사·중도입사·이직 예상 정산 비교 (본인 1명 기준)",
      subtitle: "4대보험과 기납부세액은 2026년 간이세액표와 퇴사 시 기본정산 기준으로 추정한 예상치입니다.",
      headers: [
        { label: "상황 · 급여 조건" },
        { label: "합산 총급여", num: true },
        { label: "최종 결정세액", num: true },
        { label: "예상 정산 결과", num: true }
      ],
      rows: [
        { current: true, cells: ["중도퇴사 (6개월 · 카드 1,000만 · 연금 200만)", Calc.formatWon(scenLeaver.totalGross), Calc.formatWon(scenLeaver.determinedTotalTax), "5월 " + fmtRef(scenLeaver)] },
        { current: false, cells: ["중도입사 (6개월 · 카드 1,000만)", Calc.formatWon(scenJoiner.totalGross), Calc.formatWon(scenJoiner.determinedTotalTax), fmtRef(scenJoiner)] },
        { current: false, cells: ["연도 중 이직 (전 3,000만 + 현 4,000만 · 연금 300만)", Calc.formatWon(scenSwitcher.totalGross), Calc.formatWon(scenSwitcher.determinedTotalTax), fmtRef(scenSwitcher)] }
      ]
    });

    const faqs = [
      {
        q: "중도퇴사 후 재취업을 못 했는데 연말정산 환급은 언제, 어떻게 받나요?",
        a: "퇴사할 때 회사가 본인 기본공제와 4대보험만 넣어 1차 정산을 끝냅니다. 근무 기간에 쓴 신용카드·의료비·교육비·월세와 연간 연금저축 납입액은 다음 해 5월 1일~31일 홈택스 종합소득세 신고에서 직접 입력해 추가로 돌려받을 수 있습니다. 이미 퇴사 시 결정세액이 0원이 되었다면 더 돌려받을 세금은 없습니다."
      },
      {
        q: "중도입사자는 입사 전 무직 기간에 쓴 카드값과 병원비도 공제되나요?",
        a: "아니요. 신용카드·체크카드·현금영수증, 의료비, 교육비, 보장성 보험료, 월세 세액공제는 회사에 재직한 근로 제공 기간 중 지출한 금액만 공제됩니다. 홈택스 연말정산 간소화 화면에서 근무한 월만 체크해 PDF를 내려받으면 됩니다. 다만 국민연금, 연금저축·IRP, 기부금은 근무 기간과 무관하게 1년 치 전액 공제됩니다."
      },
      {
        q: "같은 해에 이직했는데 전 직장 원천징수영수증을 안 내면 어떻게 되나요?",
        a: "현 직장 연말정산에서 전 직장 급여를 합산하지 못하면 다음 해 5월 종합소득세 신고 기간에 두 직장 근로소득을 직접 합산해 신고해야 합니다. 5월 신고까지 빠뜨리면 과소신고 가산세(10%)와 납부지연 가산세가 붙습니다."
      },
      {
        q: "이직한 해에 연말정산에서 추가 납부가 많이 나오는 이유는 무엇인가요?",
        a: "전 직장에서 퇴사할 때 그 직장 급여만으로 기본공제를 적용해 세금을 돌려주는 경우가 많습니다. 이후 현 직장 급여와 합산하면 연간 과세표준이 높아져 누진세율 구간(6%→15%→24%)이 올라가고, 미리 낸 세금보다 최종 결정세액이 커져 차액을 더 내게 됩니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "2026 연말정산 환급금 계산기", desc: "1년 계속 근무 직장인의 공제 항목별 예상 환급액", href: "/year-end-tax/" },
      { title: "퇴직소득세·세후 퇴직금 계산기", desc: "세전 퇴직금에서 근속연수공제·환산급여 세금 차감 후 실수령액", href: "/severance/retirement-tax/" },
      { title: "맞벌이 항목별 몰아주기 비교", desc: "부부 카드 명의자·의료비 3% 문턱·교육비 귀속 비교", href: "/year-end-tax/couple-deduction/" },
      { title: "실업급여 계산기", desc: "퇴사 후 비자발적 이직 시 구직급여 일액과 총액", href: "/unemployment/" }
    ]);

    writePage(
      "/year-end-tax/mid-year/",
      renderLayout({
        routePath: "/year-end-tax/mid-year/",
        title: "중도퇴사자·중도입사자 연말정산 계산기 2026 · 이직 전 직장 합산",
        description: "중도퇴사자 5월 환급액, 중도입사자 예상 환급금, 연도 중 이직자의 전 직장 합산 세액까지 2026년 귀속 세법으로 계산합니다. 입력값은 서버로 보내지 않습니다.",
        appendSiteName: false,
        activeNav: "year-end-tax",
        priority: "0.9",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "연말정산 계산기", href: "/year-end-tax/" },
          { label: "중도퇴사·중도입사·이직", href: "/year-end-tax/mid-year/" }
        ],
        featureList: [
          "중도퇴사자 5월 종합소득세 추가 환급 예상액 계산",
          "중도입사자 근로기간 지출분 기준 예상 환급금 계산",
          "연도 중 이직자 전 직장 + 현 직장 합산 결정세액 및 추가납부 비교"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2026 중도퇴사자 · 중도입사자 연말정산 계산기</h1>
              <span class="meta-tag">2026 귀속 · 이직 전 직장 합산 포함</span>
            </div>
            <p class="subtitle">연도 중 퇴사해 5월 신고를 앞뒀거나, 중도입사·이직으로 전 직장 급여를 합산해야 할 때 예상 환급액과 추가 납부액을 계산합니다.</p>
          </header>

          <section class="calc-grid" aria-label="중도퇴사·중도입사·이직 연말정산 계산기">
            <div class="sheet">
              <h2 class="sheet-title">근무 형태 및 급여 입력</h2>
              <div class="mode-tabs" id="my-mode-tabs" role="group" aria-label="근무 형태 선택">
                <button type="button" class="chip-btn active" data-mode="leaver">중도퇴사자 (미취업)</button>
                <button type="button" class="chip-btn" data-mode="joiner">중도입사자 (신규·재취업)</button>
                <button type="button" class="chip-btn" data-mode="switcher">연도 중 이직 (전 직장 합산)</button>
              </div>
              <div class="field">
                <label for="my-type">정산 유형</label>
                <select id="my-type">
                  <option value="leaver" selected>중도퇴사자 (퇴사 후 연말까지 미취업 · 5월 종소세 환급)</option>
                  <option value="joiner">중도입사자 (연도 중 입사 · 현 직장 연말정산)</option>
                  <option value="switcher">연도 중 이직자 (전 직장 + 현 직장 합산 연말정산)</option>
                </select>
              </div>
              <div id="my-prev-box" hidden>
                <div class="field-row">
                  <div class="field">
                    <label for="my-prev-gross">전 직장 총급여 (비과세 제외)</label>
                    <div class="input-wrap"><input id="my-prev-gross" type="number" min="0" step="100" value="3000" /><span class="input-unit">만 원</span></div>
                  </div>
                  <div class="field">
                    <label for="my-prev-months">전 직장 근무 개월</label>
                    <div class="input-wrap"><input id="my-prev-months" type="number" min="1" max="11" step="1" value="6" /><span class="input-unit">개월</span></div>
                  </div>
                </div>
                <div class="field">
                  <label for="my-prev-prepaid">전 직장 결정세액 (비워두면 퇴사 기본정산 추정)</label>
                  <div class="input-wrap"><input id="my-prev-prepaid" type="number" min="0" step="10" value="" placeholder="자동 추정" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="my-curr-gross" id="my-curr-gross-label">퇴사 직장 총급여 (비과세 제외)</label>
                  <div class="input-wrap"><input id="my-curr-gross" type="number" min="0" step="100" value="2400" /><span class="input-unit">만 원</span></div>
                  <div class="preset-row" id="my-curr-presets">
                    <button type="button" class="chip-btn" data-preset="1800">1,800만</button>
                    <button type="button" class="chip-btn" data-preset="2400">2,400만</button>
                    <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
                    <button type="button" class="chip-btn" data-preset="4000">4,000만</button>
                  </div>
                </div>
                <div class="field">
                  <label for="my-curr-months" id="my-curr-months-label">퇴사 전 근무 개월</label>
                  <div class="input-wrap"><input id="my-curr-months" type="number" min="1" max="12" step="1" value="6" /><span class="input-unit">개월</span></div>
                </div>
              </div>
              <div class="field">
                <label for="my-curr-prepaid" id="my-curr-prepaid-label">퇴사 시 결정세액 (비워두면 퇴사 기본정산 추정)</label>
                <div class="input-wrap"><input id="my-curr-prepaid" type="number" min="0" step="10" value="" placeholder="자동 추정" /><span class="input-unit">만 원</span></div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="my-deps">인적공제 (본인 포함)</label>
                  <div class="input-wrap"><input id="my-deps" type="number" min="1" max="11" step="1" value="1" /><span class="input-unit">명</span></div>
                </div>
                <div class="field">
                  <label for="my-children">자녀세액공제 (만 9세+)</label>
                  <div class="input-wrap"><input id="my-children" type="number" min="0" max="5" step="1" value="0" /><span class="input-unit">명</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="my-credit">근무기간 신용카드</label>
                  <div class="input-wrap"><input id="my-credit" type="number" min="0" step="100" value="600" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="my-debit">근무기간 체크·현금영수증</label>
                  <div class="input-wrap"><input id="my-debit" type="number" min="0" step="100" value="400" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <details class="calc-details">
                <summary>연금저축·IRP · 근무기간 월세 · 의료비 · 교육비 추가 입력</summary>
                <div class="field-row">
                  <div class="field">
                    <label for="my-pension">연간 연금저축·IRP (근무기간 무관)</label>
                    <div class="input-wrap"><input id="my-pension" type="number" min="0" max="900" step="50" value="200" /><span class="input-unit">만 원</span></div>
                  </div>
                  <div class="field">
                    <label for="my-rent">근무기간 월세 (연 1,000만 한도)</label>
                    <div class="input-wrap"><input id="my-rent" type="number" min="0" step="50" value="0" /><span class="input-unit">만 원</span></div>
                  </div>
                </div>
                <div class="field-row">
                  <div class="field">
                    <label for="my-medical">근무기간 의료비</label>
                    <div class="input-wrap"><input id="my-medical" type="number" min="0" step="50" value="0" /><span class="input-unit">만 원</span></div>
                  </div>
                  <div class="field">
                    <label for="my-education">근무기간 교육비</label>
                    <div class="input-wrap"><input id="my-education" type="number" min="0" step="50" value="0" /><span class="input-unit">만 원</span></div>
                  </div>
                </div>
              </details>
              <p class="calc-note">2026년 귀속 소득세법 기준 예상치입니다. 입력값은 브라우저 안에서만 계산하며 서버로 보내지 않습니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">중도퇴사·입사 정산 예상치</h2>
              <div class="result-summary">
                <div class="result-label" id="res-my-label">${isDefRefund ? "5월 종합소득세 예상 추가 환급액" : "5월 종합소득세 예상 추가 납부액"}</div>
                <div class="result-main num" id="res-my-main">${(isDefRefund ? "+" : "-") + Calc.formatWon(Math.abs(defRes.refundAmount))}</div>
                <div class="result-sub num" id="res-my-sub">합산 총급여 ${Calc.formatWon(defRes.totalGross)} · 최종 결정세액 ${Calc.formatWon(defRes.determinedTotalTax)}</div>
                <p class="result-note" id="res-my-note">퇴사할 때 회사는 기본공제만 넣고 정산합니다. 근무 기간에 쓴 카드·의료비·월세와 연간 연금저축을 다음 해 5월 종합소득세 신고에 넣으면 위 예상치만큼 더 돌려받을 수 있습니다.</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>합산 연간 총급여</th><td id="res-my-gross">${Calc.formatWon(defRes.totalGross)}</td></tr>
                  <tr><th>근로소득금액</th><td id="res-my-earned">${Calc.formatWon(defRes.earnedIncome)}</td></tr>
                  <tr><th>카드 소득공제</th><td id="res-my-card">${negWon(defRes.cardDeduction)}</td></tr>
                  <tr><th>과세표준</th><td id="res-my-base">${Calc.formatWon(defRes.taxBase)} (${Math.round(defRes.marginalRate * 100)}% 구간)</td></tr>
                  <tr><th>세액공제 합계</th><td id="res-my-credit">${negWon(defRes.totalTaxCredit)}</td></tr>
                  <tr><th>최종 결정세액 (지방세 포함)</th><td id="res-my-det">${Calc.formatWon(defRes.determinedTotalTax)}</td></tr>
                  <tr class="total-row"><th>기납부세액 (기준 세액)</th><td id="res-my-prepaid">${Calc.formatWon(defRes.prepaidTax)}</td></tr>
                  <tr id="res-my-extra-row"><th id="res-my-extra-key">매달 원천징수 추정 대비 누적 환급</th><td id="res-my-extra-val">${(defRes.fullRefundVsMonthly >= 0 ? "+" : "-") + Calc.formatWon(Math.abs(defRes.fullRefundVsMonthly))}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("my")}
            </div>
          </section>

          ${ruleTable}
          ${scenarioTable}
          ${renderOfficialLinks("yearEndTax")}
          ${related}
          ${renderFaqSection(faqs)}
        `
      })
    );
  }

  /* 22. 맞벌이 부부 항목별 몰아주기 비교 계산기 (/year-end-tax/couple-deduction/) */
  function buildCoupleDeductionPage() {
    const defRes = Calc.calcCoupleAllocation({
      husbandGross: 8000 * 10000,
      wifeGross: 4000 * 10000,
      children: 1,
      otherDeps: 0,
      sharedMedical: 250 * 10000,
      sharedEducation: 300 * 10000,
      sharedCreditCard: 600 * 10000,
      sharedDebitCard: 800 * 10000
    });
    const b = defRes.best;
    const fmtWin = (w, hS, wS) => {
      if (w === "NONE") return "입력 없음";
      if (w === "TIE") return "차이 없음 (동일)";
      const d = Math.abs(hS - wS);
      return (w === "H" ? "남편 유리" : "아내 유리") + (d > 0 ? " (+" + Calc.formatWon(d) + ")" : "");
    };

    const rulesTableHtml = `
      <section class="section-block" aria-label="맞벌이 항목별 몰아주기 세법 규칙표">
        <h2>맞벌이 부부 항목별 몰아주기 규칙표 (2026 귀속)</h2>
        <p>무조건 연봉이 높은 쪽이나 낮은 쪽으로 다 넘길 수는 없습니다. 세법에서 합산·이전을 허용하는 항목과 금지하는 항목이 다릅니다.</p>
        <div class="compare-table-wrap">
          <table class="compare-table rule-table">
            <thead>
              <tr>
                <th>공제 항목</th>
                <th>몰아주기·합산 가능 여부</th>
                <th>핵심 기준 (2026 세법)</th>
                <th>유리한 배우자 원칙</th>
              </tr>
            </thead>
            <tbody>
              <tr class="is-current">
                <td>신용·체크카드</td>
                <td>합산 불가 · 카드 명의자 본인만</td>
                <td>본인 총급여 25% 초과분부터 공제(자녀당 한도 +50만). 가족카드도 결제자 명의 기준</td>
                <td>앞으로 쓸 생활비 카드는 25% 문턱이 낮은 쪽이나 한계세율이 높은 쪽을 비교해 선택</td>
              </tr>
              <tr>
                <td>의료비</td>
                <td>배우자 의료비 교차 가능 (부양가족은 기본공제자)</td>
                <td>본인 총급여 3% 초과분의 15%(지방소득세 포함 16.5%)</td>
                <td>3% 문턱이 낮은 저소득 배우자 쪽이 공제 대상 금액이 커져 유리한 경우가 많음</td>
              </tr>
              <tr>
                <td>교육비</td>
                <td>기본공제자만 가능 (교차 불가)</td>
                <td>초중고 300만(초1·2 예체능 포함)·대학생 900만 한도 × 15%</td>
                <td>해당 자녀·가족의 기본공제(150만)를 올린 배우자만 공제 가능</td>
              </tr>
              <tr>
                <td>부양가족·자녀</td>
                <td>중복 불가 · 부부 중 1명 선택</td>
                <td>기본공제 1명당 150만 원 + 자녀세액공제(2026 만 9세+ 25·55·95만)</td>
                <td>과세표준 세율 구간이 높은 쪽이 유리(단, 두 사람 세율 구간이 비슷하면 분할 유리)</td>
              </tr>
              <tr>
                <td>보장성 보험료</td>
                <td>기본공제자만 가능</td>
                <td>피보험자가 기본공제 대상일 때 연 100만 한도 × 12%</td>
                <td>계약자·피보험자 요건을 맞추고 기본공제를 받는 배우자가 공제</td>
              </tr>
              <tr>
                <td>기부금</td>
                <td>본인·기본공제자 지출분만</td>
                <td>일반 지정기부 1,000만 이하 15%, 초과 30%(근로소득금액 30% 한도)</td>
                <td>기본공제를 올린 배우자 귀속(고향사랑기부금은 기부자 본인만)</td>
              </tr>
              <tr>
                <td>월세 세액공제</td>
                <td>2026 주말부부 각자 가능</td>
                <td>무주택·총급여 8,000만 이하, 부부 합산 연 1,000만 원 한도(15~17%)</td>
                <td>총급여 5,500만 이하(17%) 배우자 우선 활용</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    `;

    const samplePairs = [
      { label: "남편 6,000만 · 아내 4,000만", h: 60000000, w: 40000000 },
      { label: "남편 8,000만 · 아내 4,000만", h: 80000000, w: 40000000 },
      { label: "남편 1억 · 아내 5,000만", h: 100000000, w: 50000000 },
      { label: "남편 7,000만 · 아내 6,000만", h: 70000000, w: 60000000 }
    ];
    const sampleCompare = renderCompareTable({
      title: "맞벌이 연봉 조합별 몰아주기 절세 비교 (예상치)",
      subtitle: "자녀 1명 · 의료비 250만 · 자녀 교육비 300만 · 생활비 카드 1,400만(신용 600만+체크 800만) 기준입니다.",
      headers: [
        { label: "부부 연봉 조합" },
        { label: "남편 전부 몰기", num: true },
        { label: "아내 전부 몰기", num: true },
        { label: "항목별 최적 배분", num: true },
        { label: "최악 대비 절세", num: true }
      ],
      rows: samplePairs.map((p, idx) => {
        const r = Calc.calcCoupleAllocation({
          husbandGross: p.h,
          wifeGross: p.w,
          children: 1,
          otherDeps: 0,
          sharedMedical: 2500000,
          sharedEducation: 3000000,
          sharedCreditCard: 6000000,
          sharedDebitCard: 8000000
        });
        return {
          current: idx === 1,
          cells: [
            p.label,
            Calc.formatWon(r.allHusband.totalTax),
            Calc.formatWon(r.allWife.totalTax),
            Calc.formatWon(r.best.totalTax),
            Calc.formatWon(r.maxSavings)
          ]
        };
      })
    });

    const faqs = [
      {
        q: "맞벌이 부부는 신용카드 사용액을 합산해서 한 사람에게 몰아줄 수 있나요?",
        a: "아니요. 신용카드·체크카드·현금영수증은 부부 합산이 불가능하며, 반드시 결제한 카드 명의자 본인의 연말정산에만 반영됩니다. 가족카드를 발급받아도 대금 결제자(명의자) 실적으로 잡힙니다. 따라서 연말정산 때 옮길 수 없고, 연초나 하반기부터 누구 명의 카드로 생활비를 결제할지 미리 정해야 합니다."
      },
      {
        q: "의료비는 무조건 연봉이 낮은 배우자에게 몰아주는 것이 유리한가요?",
        a: "총급여 3% 문턱이 낮은 쪽이 공제 대상 금액이 커져서 대부분 유리합니다. 예를 들어 남편 연봉이 8,000만 원(3% 문턱 240만 원), 아내가 4,000만 원(문턱 120만 원)이면 의료비 250만 원은 남편에게는 10만 원만 공제 대상이지만 아내에게는 130만 원이 공제 대상이 됩니다. 다만 저소득 배우자의 결정세액이 이미 0원에 가까우면 세액을 더 깎을 수 없으므로 위 계산기로 결정세액 잔여분까지 같이 확인해야 합니다."
      },
      {
        q: "자녀 기본공제는 남편이 받고, 자녀 교육비만 아내가 공제받을 수 있나요?",
        a: "불가능합니다. 자녀의 교육비·보장성 보험료·기부금은 그 자녀의 기본공제(150만 원)를 올린 배우자만 공제받을 수 있습니다. 자녀가 둘 이상이면 첫째는 남편, 둘째는 아내 식으로 자녀 단위로 나누어 각자 맡은 자녀의 교육비를 공제하는 것은 가능합니다."
      },
      {
        q: "맞벌이 부부인데 배우자 본인의 의료비를 내가 대신 결제해도 공제되나요?",
        a: "네, 의료비는 소득 요건과 나이 요건이 없어 배우자를 위해 본인이 직접 지출한 의료비는 공제받을 수 있습니다. 단, 부부가 같은 의료비 영수증을 중복으로 올리면 가산세 대상이 되므로 반드시 한 사람만 공제받아야 합니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "맞벌이 부부 연말정산 절세 계산기", desc: "부부 연봉 조합별 프리셋과 전체 절세 시뮬레이션", href: "/couple-tax/" },
      { title: "신용카드 공제한도 계산기", desc: "총급여 25% 문턱과 2026 자녀 추가한도 최대 400만 원", href: "/year-end-tax/card-deduction/" },
      { title: "의료비 세액공제 계산기", desc: "총급여 3% 초과분 15% 환급액 상세 확인", href: "/year-end-tax/medical-deduction/" },
      { title: "중도퇴사·중도입사·이직 연말정산", desc: "부부 중 한 명이 이직·퇴사했을 때 합산 정산 계산", href: "/year-end-tax/mid-year/" }
    ]);

    writePage(
      "/year-end-tax/couple-deduction/",
      renderLayout({
        routePath: "/year-end-tax/couple-deduction/",
        title: "맞벌이 부부 몰아주기 계산기 2026 · 카드·의료비·교육비 비교",
        description: "남편과 아내 총급여, 카드·의료비·교육비·부양가족을 넣으면 2026년 귀속 항목별 유리한 몰아주기 조합과 절세액을 비교합니다. 카드 명의자·의료비 3% 문턱 규칙표 포함.",
        appendSiteName: false,
        activeNav: "couple-tax",
        priority: "0.9",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "연말정산 계산기", href: "/year-end-tax/" },
          { label: "맞벌이 항목별 몰아주기 비교", href: "/year-end-tax/couple-deduction/" }
        ],
        featureList: [
          "카드 25% 문턱·의료비 3% 문턱·교육비 기본공제자 귀속 항목별 비교",
          "맞벌이 부부 항목별 몰아주기 가능 여부 세법 규칙표 제공",
          "남편 몰아주기 vs 아내 몰아주기 vs 항목별 최적 배분 합산 세액 비교"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2026 맞벌이 부부 항목별 몰아주기 비교 계산기</h1>
              <span class="meta-tag">2026 귀속 · 항목별 규칙표 포함</span>
            </div>
            <p class="subtitle">카드값, 의료비, 교육비, 부양가족을 남편과 아내 중 누구 쪽에 두는 게 덜 내는지 2026년 세법 귀속 원칙에 맞춰 항목별로 비교합니다.</p>
          </header>

          <section class="calc-grid" aria-label="맞벌이 항목별 몰아주기 계산기">
            <div class="sheet">
              <h2 class="sheet-title">부부 급여 및 항목별 지출 입력</h2>
              <div class="field-row">
                <div class="field">
                  <label for="ca-husband">남편 총급여 (비과세 제외)</label>
                  <div class="input-wrap"><input id="ca-husband" type="number" min="0" step="100" value="8000" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="ca-wife">아내 총급여 (비과세 제외)</label>
                  <div class="input-wrap"><input id="ca-wife" type="number" min="0" step="100" value="4000" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="ca-children">자녀 수 (2026 만 9세+)</label>
                  <div class="input-wrap"><input id="ca-children" type="number" min="0" max="5" step="1" value="1" /><span class="input-unit">명</span></div>
                </div>
                <div class="field">
                  <label for="ca-other-deps">기타 부양가족 (부모님 등)</label>
                  <div class="input-wrap"><input id="ca-other-deps" type="number" min="0" max="6" step="1" value="0" /><span class="input-unit">명</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="ca-medical">의료비 지출액 (총급여 3% 문턱 비교)</label>
                  <div class="input-wrap"><input id="ca-medical" type="number" min="0" step="50" value="250" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="ca-education">자녀·부양가족 교육비 (기본공제자 귀속)</label>
                  <div class="input-wrap"><input id="ca-education" type="number" min="0" step="50" value="300" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="ca-credit">생활비 신용카드 (결제 명의 선택분)</label>
                  <div class="input-wrap"><input id="ca-credit" type="number" min="0" step="100" value="600" /><span class="input-unit">만 원</span></div>
                </div>
                <div class="field">
                  <label for="ca-debit">생활비 체크·현금영수증 (결제 명의 선택분)</label>
                  <div class="input-wrap"><input id="ca-debit" type="number" min="0" step="100" value="800" /><span class="input-unit">만 원</span></div>
                </div>
              </div>
              <details class="calc-details">
                <summary>이미 각자 쓴 본인 명의 카드 사용액 추가 입력 (합산 불가)</summary>
                <div class="field-row">
                  <div class="field">
                    <label for="ca-h-own">남편 기존 본인 카드 사용액</label>
                    <div class="input-wrap"><input id="ca-h-own" type="number" min="0" step="100" value="0" /><span class="input-unit">만 원</span></div>
                  </div>
                  <div class="field">
                    <label for="ca-w-own">아내 기존 본인 카드 사용액</label>
                    <div class="input-wrap"><input id="ca-w-own" type="number" min="0" step="100" value="0" /><span class="input-unit">만 원</span></div>
                  </div>
                </div>
              </details>
              <p class="calc-note">2026년 귀속 세법 기준 예상치입니다. 입력값은 브라우저 안에서만 계산하며 서버로 보내지 않습니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">항목별 최적 몰아주기 결과</h2>
              <div class="result-summary">
                <div class="result-label">최적 배분 시 부부 합산 결정세액 (예상치)</div>
                <div class="result-main num" id="res-ca-main">${Calc.formatWon(b.totalTax)}</div>
                <div class="result-sub num" id="res-ca-sub">최악 조합 대비 연 ${Calc.formatWon(defRes.maxSavings)} 절세 (예상치)</div>
                <p class="result-note" id="res-ca-note">신용·체크카드는 이미 결제한 금액을 부부끼리 합산하거나 넘길 수 없습니다. 생활비 카드 결과는 앞으로 결제할 카드 명의자를 고를 때 참고하세요.</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>부양가족 배분</th><td id="res-ca-deps" class="wrap-cell">남편 ${b.hChild + b.hOther}명 · 아내 ${b.wChild + b.wOther}명</td></tr>
                  <tr><th>생활비 카드 명의</th><td id="res-ca-card" class="wrap-cell">${fmtWin(defRes.items.card.winner, defRes.items.card.hSave, defRes.items.card.wSave)}</td></tr>
                  <tr><th>의료비 몰아주기</th><td id="res-ca-med" class="wrap-cell">${fmtWin(defRes.items.medical.winner, defRes.items.medical.hSave, defRes.items.medical.wSave)}</td></tr>
                  <tr><th>교육비 귀속</th><td id="res-ca-edu" class="wrap-cell">${b.eduTo === "H" ? "남편 귀속" : "아내 귀속"} (기본공제자)</td></tr>
                  <tr><th>최적 시 각자 세액</th><td id="res-ca-each" class="wrap-cell">남편 ${Calc.formatWon(b.husbandTax)} + 아내 ${Calc.formatWon(b.wifeTax)}</td></tr>
                  <tr><th>남편에게 전부 몰 때</th><td id="res-ca-all-h">${Calc.formatWon(defRes.allHusband.totalTax)}</td></tr>
                  <tr><th>아내에게 전부 몰 때</th><td id="res-ca-all-w">${Calc.formatWon(defRes.allWife.totalTax)}</td></tr>
                  <tr class="total-row"><th>최악 조합 대비 절세</th><td id="res-ca-savings">${Calc.formatWon(defRes.maxSavings)}</td></tr>
                </tbody>
              </table>
              ${renderResultActions("ca")}
            </div>
          </section>

          <section class="section-block" aria-label="입력값 기준 남편 vs 아내 항목별 비교">
            <h2>입력값 기준 남편 vs 아내 항목별 유불리 비교</h2>
            <p>위에서 입력한 급여와 지출액을 기준으로, 각 항목을 남편 쪽과 아내 쪽에 넣었을 때의 문턱과 단독 절세액(지방소득세 포함)입니다.</p>
            <div class="compare-table-wrap">
              <table class="compare-table compact-table">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th class="num-col">남편 기준</th>
                    <th class="num-col">아내 기준</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>기본 한계세율 구간</td>
                    <td class="num-col" id="ca-tbl-rate-h">${Math.round(defRes.hBaseRate * 100)}% 구간</td>
                    <td class="num-col" id="ca-tbl-rate-w">${Math.round(defRes.wBaseRate * 100)}% 구간</td>
                  </tr>
                  <tr>
                    <td>카드 25% 공제 문턱</td>
                    <td class="num-col" id="ca-tbl-card-th-h">${Calc.formatWon(defRes.thresholds.hCardThreshold)}</td>
                    <td class="num-col" id="ca-tbl-card-th-w">${Calc.formatWon(defRes.thresholds.wCardThreshold)}</td>
                  </tr>
                  <tr>
                    <td>생활비 카드 단독 절세액</td>
                    <td class="num-col" id="ca-tbl-card-save-h">${Calc.formatWon(defRes.items.card.hSave)}</td>
                    <td class="num-col" id="ca-tbl-card-save-w">${Calc.formatWon(defRes.items.card.wSave)}</td>
                  </tr>
                  <tr>
                    <td>의료비 3% 공제 문턱</td>
                    <td class="num-col" id="ca-tbl-med-th-h">${Calc.formatWon(defRes.thresholds.hMedThreshold)}</td>
                    <td class="num-col" id="ca-tbl-med-th-w">${Calc.formatWon(defRes.thresholds.wMedThreshold)}</td>
                  </tr>
                  <tr>
                    <td>의료비 단독 절세액</td>
                    <td class="num-col" id="ca-tbl-med-save-h">${Calc.formatWon(defRes.items.medical.hSave)}</td>
                    <td class="num-col" id="ca-tbl-med-save-w">${Calc.formatWon(defRes.items.medical.wSave)}</td>
                  </tr>
                  <tr>
                    <td>교육비 단독 절세액 (기본공제 포함)</td>
                    <td class="num-col" id="ca-tbl-edu-save-h">${Calc.formatWon(defRes.items.education.hSave)}</td>
                    <td class="num-col" id="ca-tbl-edu-save-w">${Calc.formatWon(defRes.items.education.wSave)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          ${rulesTableHtml}
          ${sampleCompare}
          ${renderOfficialLinks("coupleTax")}
          ${related}
          ${renderFaqSection(faqs)}
        `
      })
    );
  }

  /* 23. 퇴직소득세 · 세후 퇴직금 계산기 (/severance/retirement-tax/) */
  function buildRetirementTaxPage() {
    const defRes = Calc.calcRetirementTax({ gross: 3000 * 10000, serviceYears: 5, serviceMonths: 0, payoutType: "lumpSum" });

    const matrixCases = [
      { grossMan: 1000, years: 3, label: "1,000만 원 · 3년" },
      { grossMan: 3000, years: 5, label: "3,000만 원 · 5년" },
      { grossMan: 5000, years: 7, label: "5,000만 원 · 7년" },
      { grossMan: 10000, years: 10, label: "1억 원 · 10년" },
      { grossMan: 15000, years: 15, label: "1억 5,000만 원 · 15년" },
      { grossMan: 20000, years: 20, label: "2억 원 · 20년" }
    ];
    const compareTable = renderCompareTable({
      title: "세전 퇴직금 · 근속연수별 퇴직소득세 및 세후 퇴직금 (2026 세법)",
      subtitle: "퇴직소득세와 지방소득세(10%)를 합친 일시금 세후 예상액과, 만 55세 이후 IRP 연금(10년 이하 30% 감면) 수령 시 세후액입니다.",
      headers: [
        { label: "세전 퇴직금 · 근속" },
        { label: "근속연수공제", num: true },
        { label: "일시금 세금 합계", num: true },
        { label: "일시금 세후액", num: true },
        { label: "IRP 연금 세후(30%↓)", num: true }
      ],
      rows: matrixCases.map((c, idx) => {
        const r = Calc.calcRetirementTax({ gross: c.grossMan * 10000, serviceYears: c.years, payoutType: "lumpSum" });
        return {
          current: idx === 1,
          cells: [
            c.label,
            Calc.formatWon(r.serviceDeduction),
            Calc.formatWon(r.totalTax),
            Calc.formatWon(r.netLumpSum),
            Calc.formatWon(r.irp10.net)
          ]
        };
      })
    });

    const bracketTable = renderCompareTable({
      title: "2026년 퇴직소득 근속연수공제 · 환산급여공제 기준표",
      subtitle: "근속연수는 1년 미만 남은 기간을 1년으로 올립니다(소득세법 제48조).",
      headers: [
        { label: "구분" },
        { label: "구간" },
        { label: "공제 산식" }
      ],
      rows: [
        { current: false, cells: ["근속연수공제", "5년 이하", "100만 원 × 근속연수"] },
        { current: false, cells: ["근속연수공제", "6년 ~ 10년", "500만 원 + 200만 원 × (근속연수 − 5)"] },
        { current: false, cells: ["근속연수공제", "11년 ~ 20년", "1,500만 원 + 250만 원 × (근속연수 − 10)"] },
        { current: false, cells: ["근속연수공제", "21년 이상", "4,000만 원 + 300만 원 × (근속연수 − 20)"] },
        { current: false, cells: ["환산급여공제", "800만 원 이하", "환산급여 전액 (100%)"] },
        { current: false, cells: ["환산급여공제", "800만 ~ 7,000만 원", "800만 원 + 초과액 × 60%"] },
        { current: false, cells: ["환산급여공제", "7,000만 ~ 1억 원", "4,520만 원 + 초과액 × 55%"] },
        { current: false, cells: ["환산급여공제", "1억 ~ 3억 원", "6,170만 원 + 초과액 × 45%"] },
        { current: false, cells: ["환산급여공제", "3억 원 초과", "1억 5,170만 원 + 초과액 × 35%"] }
      ]
    });

    const faqs = [
      {
        q: "고용노동부나 네이버 퇴직금 계산기 금액과 여기 세후 퇴직금이 왜 다른가요?",
        a: "고용노동부와 포털 위젯은 세금을 떼기 전 법정 퇴직금(세전)만 계산해 줍니다. 실제로 퇴직금을 일시금으로 찾으면 근속연수공제와 환산급여공제를 거쳐 퇴직소득세와 지방소득세(10%)가 빠집니다. 이 페이지는 세전 퇴직금에서 세금을 뺀 세후 예상 수령액을 바로 보여 줍니다."
      },
      {
        q: "근속연수가 3년 2개월이면 퇴직소득세 계산할 때 몇 년으로 치나요?",
        a: "4년으로 계산합니다. 소득세법 제48조 제2항에 따라 퇴직소득 근속연수는 1년 미만의 기간이 있으면 무조건 1년으로 올립니다. 근속연수가 1년 늘어나면 근속연수공제가 커지고 환산급여가 낮아져 세금이 줄어듭니다."
      },
      {
        q: "IRP로 받으면 퇴직소득세를 아예 안 내는 건가요?",
        a: "퇴직금을 IRP로 옮길 때는 세금을 떼지 않고 세전 전액이 들어갑니다(과세이연). 다만 나중에 돈을 찾을 때 세금을 냅니다. 중도 해지해 일시금으로 찾으면 원래 퇴직소득세 100%를 내고, 만 55세 이후 연금으로 나누어 받으면 실제 수령 연차에 따라 30%(10년 이하), 40%(11~20년차), 50%(21년차 이후, 2026년 신설)를 감면받습니다."
      },
      {
        q: "퇴직금을 300만 원 이하로 받거나 만 55세 이후에 퇴직해도 IRP로 받아야 하나요?",
        a: "아니요. 퇴직급여가 300만 원 이하이거나 만 55세 이후 퇴직하는 경우 등은 IRP 의무 이전 예외에 해당해 일반 급여 계좌로 바로 일시금 수령할 수 있습니다. 이때 회사가 퇴직소득세와 지방소득세를 떼고 세후 금액을 입금합니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "법정 퇴직금 계산기 (월급 기준)", desc: "세전 퇴직금을 아직 모른다면 퇴직 전 3개월 월급으로 먼저 계산", href: "/severance/" },
      { title: "중도퇴사·중도입사·이직 연말정산", desc: "퇴사 연도 근로소득 정산과 5월 추가 환급액 확인", href: "/year-end-tax/mid-year/" },
      { title: "실업급여 계산기", desc: "퇴사 후 구직급여 일액과 총 예상 수령액", href: "/unemployment/" },
      { title: "연금저축·IRP 세액공제 계산기", desc: "IRP 추가 납입 시 연말정산 최대 148.5만 원 환급", href: "/year-end-tax/pension-irp/" }
    ]);

    writePage(
      "/severance/retirement-tax/",
      renderLayout({
        routePath: "/severance/retirement-tax/",
        title: "퇴직소득세·세후 퇴직금 계산기 2026 · 환산급여·근속연수공제",
        description: "세전 퇴직금과 근속연수만 넣으면 2026년 세법 기준 근속연수공제·환산급여·퇴직소득세와 세후 실수령액, IRP 연금 수령 시 30~50% 절세액까지 계산합니다.",
        appendSiteName: false,
        activeNav: "severance",
        priority: "0.9",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "퇴직금 계산기", href: "/severance/" },
          { label: "퇴직소득세·세후 퇴직금", href: "/severance/retirement-tax/" }
        ],
        featureList: [
          "세전 퇴직금 기준 2026년 퇴직소득세(국세+지방소득세) 및 세후 실수령액 산출",
          "근속연수공제·환산급여·환산급여공제·과세표준 단계별 계산 내역 표시",
          "일시금 vs IRP 연금 수령(10년 이하 30%·11~20년 40%·21년차+ 50% 감면) 비교"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2026 퇴직소득세 · 세후 퇴직금 계산기</h1>
              <span class="meta-tag">2026 세법 · 환산급여·근속연수공제</span>
            </div>
            <p class="subtitle">고용노동부나 회사에서 확인한 세전 퇴직금과 근속연수를 넣으면 퇴직소득세를 뺀 세후 예상 실수령액과 IRP 연금 절세액을 계산합니다.</p>
          </header>

          <section class="calc-grid" aria-label="퇴직소득세·세후 퇴직금 계산기">
            <div class="sheet">
              <h2 class="sheet-title">세전 퇴직금 및 근속기간 입력</h2>
              <div class="field">
                <label for="rt-gross">세전 퇴직금 (퇴직급여 총액)</label>
                <div class="input-wrap"><input id="rt-gross" type="number" min="0" step="100" value="3000" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="rt-presets">
                  <button type="button" class="chip-btn" data-preset="1000">1,000만</button>
                  <button type="button" class="chip-btn" data-preset="3000">3,000만</button>
                  <button type="button" class="chip-btn" data-preset="5000">5,000만</button>
                  <button type="button" class="chip-btn" data-preset="10000">1억</button>
                  <button type="button" class="chip-btn" data-preset="20000">2억</button>
                </div>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="rt-years">근속기간 (년)</label>
                  <div class="input-wrap"><input id="rt-years" type="number" min="0" max="50" step="1" value="5" /><span class="input-unit">년</span></div>
                </div>
                <div class="field">
                  <label for="rt-months">추가 개월 <span class="field-hint">1개월 이상 시 1년 올림</span></label>
                  <div class="input-wrap"><input id="rt-months" type="number" min="0" max="11" step="1" value="0" /><span class="input-unit">개월</span></div>
                </div>
              </div>
              <div class="field">
                <label for="rt-payout">수령 방식 비교</label>
                <select id="rt-payout">
                  <option value="lumpSum" selected>일시금 수령 (퇴직소득세 100% 과세)</option>
                  <option value="irp10">IRP 연금 수령 · 10년 이하 (퇴직소득세 30% 감면)</option>
                  <option value="irp11">IRP 연금 수령 · 11~20년차 (퇴직소득세 40% 감면)</option>
                  <option value="irp21">IRP 연금 수령 · 21년차 이후 (퇴직소득세 50% 감면 · 2026 신설)</option>
                </select>
              </div>
              <p class="calc-note">세전 퇴직금을 모른다면 먼저 <a href="/severance/">월급 기준 퇴직금 계산기</a>에서 세전 금액을 확인하세요. 2026년 세법 기준 예상치이며 입력값은 서버로 보내지 않습니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">세후 퇴직금 · 퇴직소득세 내역</h2>
              <div class="result-summary">
                <div class="result-label" id="res-rt-label">예상 세후 퇴직금 (일시금 수령)</div>
                <div class="result-main num" id="res-rt-main">${Calc.formatWon(defRes.netLumpSum)}</div>
                <div class="result-sub num" id="res-rt-sub">퇴직소득세 등 ${Calc.formatWon(defRes.totalTax)} · 실효세율 ${Calc.formatPercent(defRes.effectiveRate, 2)}</div>
                <p class="result-note" id="res-rt-note">퇴직금이 300만 원을 넘고 만 55세 미만이면 세전 금액이 IRP 계좌로 먼저 입금됩니다. 바로 해지해 일시금으로 찾으면 위 일시금 세금이 빠지고, 55세 이후 연금으로 나누어 받으면 세금이 30~50% 줄어듭니다.</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>적용 근속연수</th><td id="res-rt-years">${defRes.wholeYears}년 (1년 미만 올림)</td></tr>
                  <tr><th>① 근속연수공제</th><td id="res-rt-sded">${negWon(defRes.serviceDeduction)}</td></tr>
                  <tr><th>② 환산급여 (×12÷근속)</th><td id="res-rt-conv">${Calc.formatWon(defRes.convertedIncome)}</td></tr>
                  <tr><th>③ 환산급여공제</th><td id="res-rt-cded">${negWon(defRes.convertedDeduction)}</td></tr>
                  <tr><th>④ 환산 과세표준</th><td id="res-rt-base">${Calc.formatWon(defRes.convertedTaxBase)} (${Math.round(defRes.convertedMarginalRate * 100)}%)</td></tr>
                  <tr><th>퇴직소득세 (국세)</th><td id="res-rt-nat">${Calc.formatWon(defRes.retirementIncomeTax)}</td></tr>
                  <tr><th>지방소득세 (10%)</th><td id="res-rt-loc">${Calc.formatWon(defRes.localIncomeTax)}</td></tr>
                  <tr><th>일시금 세금 합계</th><td id="res-rt-totaltax">${negWon(defRes.totalTax)}</td></tr>
                  <tr class="total-row"><th>일시금 세후 예상액</th><td id="res-rt-net">${Calc.formatWon(defRes.netLumpSum)}</td></tr>
                  <tr><th>IRP 연금 10년 이하 (30%↓)</th><td id="res-rt-irp10" class="wrap-cell">${Calc.formatWon(defRes.irp10.net)} (세금 ${Calc.formatWon(defRes.irp10.totalTax)})</td></tr>
                  <tr><th>IRP 연금 21년차+ (50%↓)</th><td id="res-rt-irp21" class="wrap-cell">${Calc.formatWon(defRes.irp21.net)} (세금 ${Calc.formatWon(defRes.irp21.totalTax)})</td></tr>
                </tbody>
              </table>
              ${renderResultActions("rt")}
            </div>
          </section>

          ${compareTable}
          ${bracketTable}
          ${renderOfficialLinks("severance")}
          ${related}
          ${renderFaqSection(faqs)}
        `
      })
    );
  }

  /* 24. 2027 국민연금 보험료 계산기 (/pension/2027-contribution/) */
  function buildPension2027Page() {
    const defRes = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: 300 * 10000 });
    const fmtPlus = (n) => (n >= 0 ? "+" : "-") + Calc.formatWon(Math.abs(n));

    const salarySamples = [
      { man: 41, label: "41만 원 (하한)" },
      { man: 250, label: "250만 원" },
      { man: 300, label: "300만 원" },
      { man: 400, label: "400만 원" },
      { man: 500, label: "500만 원" },
      { man: 637, label: "637만 원" },
      { man: 659, label: "659만 원 (상한)" },
      { man: 700, label: "700만 원 (상한 적용)" }
    ];

    const compareTable = renderCompareTable({
      title: "월급별 2026 vs 2027 국민연금 월 부담 비교표",
      subtitle: "기준소득월액 하한 41만 원·상한 659만 원(2026.7~2027.6, 복지부 고시 제2026-31호) 기준입니다. 2027년 7월 이후 상·하한은 고시 전이라 미확정이며 현재 값으로 계산했습니다.",
      headers: [
        { label: "기준소득월액 (월급)" },
        { label: "사업장 본인 2026 (4.75%)", num: true },
        { label: "사업장 본인 2027 (5.00%)", num: true },
        { label: "사업장 본인 월 차액", num: true },
        { label: "지역·임의 2027 (10.0%)", num: true }
      ],
      rows: salarySamples.map((s) => {
        const w = Calc.calcPension2027({ memberType: "workplace", monthlyIncome: s.man * 10000 });
        const l = Calc.calcPension2027({ memberType: "local", monthlyIncome: s.man * 10000 });
        return {
          current: s.man === 300,
          cells: [
            s.label,
            Calc.formatWon(w.y2026.employee),
            Calc.formatWon(w.y2027.employee),
            fmtPlus(w.diff.employeeMonthly),
            `${Calc.formatWon(l.y2027.employee)} (${fmtPlus(l.diff.employeeMonthly)})`
          ]
        };
      })
    });

    const rateTable = renderCompareTable({
      title: "2026 vs 2027 국민연금 보험료율과 기준소득월액 상·하한",
      subtitle: "국민연금법 부칙 제4조에 따라 2026년부터 보험료율이 매년 0.5%p씩 오릅니다. 2027년 7월 상·하한은 고시 전이라 미확정입니다.",
      headers: [
        { label: "항목" },
        { label: "2026년", num: true },
        { label: "2027년", num: true },
        { label: "변화" }
      ],
      rows: [
        { current: false, cells: ["전체 보험료율", "9.50%", "10.00%", "+0.50%p (요율 +5.26%)"] },
        { current: true, cells: ["사업장 근로자 본인", "4.75%", "5.00%", "+0.25%p"] },
        { current: false, cells: ["사업장 사용자(회사)", "4.75%", "5.00%", "+0.25%p"] },
        { current: false, cells: ["지역·임의가입자 본인", "9.50%", "10.00%", "+0.50%p"] },
        { current: false, cells: ["기준소득월액 하한", "410,000원", "410,000원 (2027.6까지)", "2027.7 이후 미확정"] },
        { current: false, cells: ["기준소득월액 상한", "6,590,000원", "6,590,000원 (2027.6까지)", "2027.7 이후 미확정"] }
      ]
    });

    const faqs = [
      {
        q: "2027년 국민연금 보험료 요율은 얼마나 오르나요?",
        a: "국민연금법 부칙 제4조에 따라 전체 요율이 2026년 9.5%에서 2027년 10.0%로 0.5%p(인상률 약 5.26%) 오릅니다. 사업장가입자는 근로자와 회사가 절반씩 나눠 내므로 본인 부담률이 4.75%에서 5.00%로, 지역·임의가입자는 본인 전액 부담이라 9.5%에서 10.0%로 바뀝니다."
      },
      {
        q: "기준소득월액 하한 41만 원·상한 659만 원은 언제까지 적용되나요?",
        a: "보건복지부 고시 제2026-31호에 따라 2026년 7월 1일부터 2027년 6월 30일까지 적용됩니다. 2027년 7월부터 적용될 새 상·하한은 아직 고시 전이라 미확정이며, 이 계산기는 현재 공단 공식 값(41만~659만 원)으로 계산합니다."
      },
      {
        q: "계산기의 '12개월 환산' 금액이 실제 연간 납부액과 다른 이유는 무엇인가요?",
        a: "12개월 환산은 같은 기준소득월액이 1년 내내 유지된다고 보고 월 보험료에 12를 곱한 값입니다. 실제로는 매년 7월에 기준소득월액 상·하한이 바뀌고 전년도 신고 소득도 새로 반영되기 때문에 상반기와 하반기 월 보험료가 달라질 수 있습니다."
      },
      {
        q: "월급이 659만 원을 넘으면 국민연금이 계속 올라가나요?",
        a: "아니요. 기준소득월액 상한(659만 원)이 있어 월급이 700만 원이든 1,000만 원이든 659만 원 기준으로만 계산합니다. 2027년 상한 기준 본인 부담은 사업장 월 329,500원(2026년 313,020원 대비 +16,480원), 지역·임의가입자 월 659,000원(2026년 626,050원 대비 +32,950원)이 최대입니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "2026 vs 2025·2027 연봉 실수령액 비교", desc: "국민연금·건강보험·장기요양 변동까지 합친 연봉별 월 실수령액", href: "/salary/2026-vs-2025/" },
      { title: "2026 연봉 실수령액 계산기", desc: "4대보험과 근로소득세를 뺀 실제 월 통장 입금액", href: "/salary/" },
      { title: "연금저축·IRP 세액공제 계산기", desc: "연말정산에서 최대 148.5만 원 돌려받는 사적연금 공제", href: "/year-end-tax/pension-irp/" },
      { title: "종합소득세 계산기", desc: "지역가입자 프리랜서·개인사업자의 소득금액과 세금", href: "/business-tax/" }
    ]);

    writePage(
      "/pension/2027-contribution/",
      renderLayout({
        routePath: "/pension/2027-contribution/",
        title: "2027 국민연금 보험료 계산기 · 요율 2026 9.5%→2027 10% 월급 차액",
        description: "2027 국민연금 보험료 요율이 2026년 9.5%에서 2027년 10%(사업장 본인 4.75%→5%)로 오르면 내 월급에서 얼마 더 빠지는지 바로 계산합니다. 사업장·지역가입자 2026 vs 2027 월 부담·차액과 상·하한(41만~659만 원) 반영.",
        appendSiteName: false,
        activeNav: "salary",
        priority: "0.9",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "연봉·4대보험", href: "/salary/" },
          { label: "2027 국민연금 보험료", href: "/pension/2027-contribution/" }
        ],
        featureList: [
          "2026년 9.5%(본인 4.75%) vs 2027년 10.0%(본인 5.00%) 월 보험료 및 차액 즉시 비교",
          "사업장가입자(본인·회사·전체 분리) 및 지역·임의가입자(전액 본인 부담) 선택 지원",
          "보건복지부 고시 제2026-31호 기준소득월액 하한 41만·상한 659만 원 자동 반영"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2027 국민연금 보험료 계산기 · 요율 2026 9.5% → 2027 10%</h1>
              <span class="meta-tag">국민연금법 부칙 제4조 · 상한 659만</span>
            </div>
            <p class="subtitle">국민연금 요율이 2026년 9.5%(사업장 본인 4.75%)에서 2027년 10%(본인 5%)로 오릅니다. 내 월급을 넣으면 2026년과 2027년 월 부담과 차액이 바로 나옵니다.</p>
          </header>

          <section class="calc-grid" aria-label="2027 국민연금 보험료 계산기">
            <div class="sheet">
              <h2 class="sheet-title">가입 유형과 기준소득월액 입력</h2>
              <div class="field">
                <label for="p27-type">가입 유형</label>
                <select id="p27-type">
                  <option value="workplace" selected>사업장가입자 (직장인 · 본인·회사 절반씩)</option>
                  <option value="local">지역·임의가입자 (개인사업자·프리랜서 · 본인 전액)</option>
                </select>
              </div>
              <div class="field">
                <label for="p27-income">기준소득월액 (세전 월급 · 비과세 제외)</label>
                <div class="input-wrap"><input id="p27-income" type="number" min="0" step="10" value="300" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="p27-presets">
                  <button type="button" class="chip-btn" data-preset="250">250만</button>
                  <button type="button" class="chip-btn" data-preset="300">300만</button>
                  <button type="button" class="chip-btn" data-preset="400">400만</button>
                  <button type="button" class="chip-btn" data-preset="500">500만</button>
                  <button type="button" class="chip-btn" data-preset="637">637만</button>
                  <button type="button" class="chip-btn" data-preset="659">659만(상한)</button>
                </div>
              </div>
              <p class="calc-note">기준소득월액 하한 410,000원·상한 6,590,000원(2026.7~2027.6, 복지부 고시 제2026-31호)을 적용합니다. 2027년 7월 이후 상·하한은 고시 전이라 <strong>미확정이며 현재 값으로 계산</strong>했습니다. 입력값은 서버로 보내지 않습니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">2026 vs 2027 국민연금 보험료 비교</h2>
              <div class="result-summary">
                <div class="result-label" id="res-p27-label">2027년 월 본인 부담 국민연금 (사업장 5.00%)</div>
                <div class="result-main num" id="res-p27-main">${Calc.formatWon(defRes.y2027.employee)}</div>
                <div class="result-sub num" id="res-p27-sub">2026년 ${Calc.formatWon(defRes.y2026.employee)} 대비 월 ${fmtPlus(defRes.diff.employeeMonthly)} · 12개월 환산 ${fmtPlus(defRes.diff.employeeAnnual12)}</div>
                <p class="result-note" id="res-p27-note">2026년 7월~2027년 6월 기준소득월액(하한 41만 원·상한 659만 원) 기준 예상치입니다. 2027년 7월 이후 상·하한은 고시 전이라 미확정이며 현재 값으로 계산했습니다.</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th>적용 기준소득월액</th><td id="res-p27-base">${Calc.formatWon(defRes.baseIncome)}</td></tr>
                  <tr><th id="res-p27-emp26-th">2026년 본인 월 부담 (4.75%)</th><td id="res-p27-emp26">${Calc.formatWon(defRes.y2026.employee)}</td></tr>
                  <tr><th id="res-p27-emp27-th">2027년 본인 월 부담 (5.00%)</th><td id="res-p27-emp27">${Calc.formatWon(defRes.y2027.employee)}</td></tr>
                  <tr class="total-row"><th>본인 월 차액 (2026→2027)</th><td id="res-p27-emp-diff">${fmtPlus(defRes.diff.employeeMonthly)} (+5.26%)</td></tr>
                  <tr id="res-p27-er-row"><th>회사 월 부담 (2026→2027)</th><td id="res-p27-er" class="wrap-cell">${Calc.formatWon(defRes.y2026.employer)} → ${Calc.formatWon(defRes.y2027.employer)} (${fmtPlus(defRes.diff.employerMonthly)})</td></tr>
                  <tr><th>전체 월 보험료 (2026→2027)</th><td id="res-p27-tot" class="wrap-cell">${Calc.formatWon(defRes.y2026.total)} → ${Calc.formatWon(defRes.y2027.total)} (${fmtPlus(defRes.diff.totalMonthly)})</td></tr>
                  <tr><th>12개월 환산 본인 부담*</th><td id="res-p27-ann" class="wrap-cell">${Calc.formatWon(defRes.y2026.employeeAnnual12)} → ${Calc.formatWon(defRes.y2027.employeeAnnual12)} (${fmtPlus(defRes.diff.employeeAnnual12)})</td></tr>
                </tbody>
              </table>
              <p class="calc-note">* 12개월 환산은 월 보험료 × 12 단순 계산이며, 매년 7월 기준소득월액 상·하한과 신고 소득 변경 때문에 <strong>실제 연간 납부액과 다릅니다</strong>.</p>
              ${renderResultActions("p27")}
            </div>
          </section>

          ${compareTable}
          ${rateTable}
          ${renderOfficialLinks("pension2027")}
          ${related}
          ${renderFaqSection(faqs)}
        `
      })
    );
  }

  /* 25. 2027 생계·주거급여 모의계산기 (/welfare/2027-livelihood-housing/) */
  function buildWelfare2027Page() {
    const defRes = Calc.calcWelfare2027({
      householdSize: 1,
      recognizedIncome: 110 * 10000,
      regionGrade: 1,
      actualRent: 45 * 10000
    });
    const tableData = Calc.WELFARE_2027_TABLE;
    const sizes = [1, 2, 3, 4, 5, 6, 7];

    const thresholdTable = renderCompareTable({
      title: "2027년 가구원수별 기준중위소득 · 생계(32%) · 주거(48%) 선정기준",
      subtitle: "단위는 원/월입니다. 보건복지부고시 제2026-157호와 국토교통부고시 제2026-455호(2027.1.1 시행) 공식 금액입니다. 생계급여 선정기준액은 소득인정액이 0원일 때의 최대 급여액과 같습니다.",
      headers: [
        { label: "가구원 수" },
        { label: "기준중위소득", num: true },
        { label: "생계급여 (32%)", num: true },
        { label: "주거급여 (48%)", num: true }
      ],
      rows: sizes.map((n) => ({
        current: n === 1,
        cells: [
          `${n}인 가구`,
          Calc.formatWon(tableData[n].median),
          Calc.formatWon(tableData[n].livelihood),
          Calc.formatWon(tableData[n].housing)
        ]
      }))
    });

    const standardRentTable = renderCompareTable({
      title: "2027년 급지·가구원수별 임차급여 기준임대료",
      subtitle: "단위는 원/월입니다. 1급지 서울, 2급지 경기·인천, 3급지 광역시·세종·수도권 외 특례시, 4급지 그 외 지역입니다. 국토교통부 고시에 따라 7인 가구는 6인 기준임대료를 그대로 씁니다.",
      headers: [
        { label: "가구원 수" },
        { label: "1급지 (서울)", num: true },
        { label: "2급지 (경기·인천)", num: true },
        { label: "3급지 (광역시·세종 등)", num: true },
        { label: "4급지 (그 외 지역)", num: true }
      ],
      rows: sizes.map((n) => ({
        current: n === 1,
        cells: [
          n === 7 ? "7인 가구 (6인 기준)" : `${n}인 가구`,
          Calc.formatWon(tableData[n].standardRent[1]),
          Calc.formatWon(tableData[n].standardRent[2]),
          Calc.formatWon(tableData[n].standardRent[3]),
          Calc.formatWon(tableData[n].standardRent[4])
        ]
      }))
    });

    const faqs = [
      {
        q: "소득인정액이 생계급여 기준을 넘으면 주거급여는 얼마가 줄어드나요?",
        a: "국토교통부 「주거급여 실시에 관한 고시」 제7조에 따라 소득인정액이 생계급여 선정기준(중위 32%)을 넘으면, 넘는 금액의 30%를 자기부담분으로 뺍니다. 예를 들어 서울 1인 가구의 소득인정액이 110만 원이고 월세가 45만 원이면, 기준임대료 381,000원에서 (1,100,000 − 875,533) × 30%를 뺀 뒤 10원 단위로 올려 313,660원이 나옵니다. 지급 대상인데 산정액이 1만 원 미만이면 최소 1만 원을 지급합니다."
      },
      {
        q: "내 월 소득인정액을 모르면 이 계산기로 바로 알 수 있나요?",
        a: "소득인정액은 월 소득에서 공제를 뺀 금액(소득평가액)에 집·예금·자동차 같은 재산을 월 소득으로 바꾼 값(재산의 소득환산액)을 더해 정합니다. 이 계산기는 이미 알고 있는 소득인정액만 넣도록 만들어 재산 환산은 계산하지 않습니다. 재산이 있거나 소득인정액을 아직 모른다면 복지로 모의계산이나 거주지 주민센터에서 확인해야 정확합니다."
      },
      {
        q: "실제 월세가 기준임대료보다 적거나 보증금이 있으면 어떻게 보나요?",
        a: "임차급여 상한은 지역 기준임대료와 실제임차료 중 작은 값으로 잡습니다. 월세가 기준임대료보다 적으면 실제 월세까지만 기준으로 삼고, 반대로 월세가 더 비싸면 기준임대료까지만 인정합니다. 전·월세 보증금이 있으면 연 4%를 12로 나눈 월 환산액이 실제임차료에 더해질 수 있어 실제 심사 금액과 조금 달라질 수 있습니다."
      },
      {
        q: "7인 가구 기준임대료가 6인 가구와 같은 이유는 무엇인가요?",
        a: "국토교통부고시 제2026-455호 기준임대료 표가 1~6인 가구 단위로 정해져 있고, 7인 이상 가구는 6인 가구 기준임대료를 그대로 적용한다는 주석이 붙어 있기 때문입니다. 다만 기준중위소득과 생계(32%)·주거(48%) 선정기준액은 7인 가구 별도 금액이 따로 적용됩니다."
      }
    ];

    const related = renderRelatedCalcs([
      { title: "2026 근로·자녀장려금 계산기", desc: "가구 유형·소득·재산 기준에 따른 연간 장려금 확인", href: "/eitc/" },
      { title: "2026 월세 세액공제 계산기", desc: "무주택 직장인 연말정산 월세 환급액(15~17%) 계산", href: "/year-end-tax/monthly-rent/" },
      { title: "전월세 전환율 계산기", desc: "보증금과 월세 전환 시 법정 상한(연 5.0%) 확인", href: "/jeonse/" },
      { title: "2027 국민연금 보험료 계산기", desc: "요율 9.5%→10% 인상 시 내 월급 차액 비교", href: "/pension/2027-contribution/" }
    ]);

    writePage(
      "/welfare/2027-livelihood-housing/",
      renderLayout({
        routePath: "/welfare/2027-livelihood-housing/",
        title: "2027 생계급여 계산 · 주거급여 모의계산기 · 기준중위소득·기준임대료 반영",
        description: "2027 생계급여 계산과 주거급여 모의계산을 한 번에 확인합니다. 2027년 1~7인 기준중위소득(1인 생계 875,533원·주거 1,313,300원), 1~4급지 기준임대료, 자기부담분 30% 규칙을 반영했습니다.",
        appendSiteName: false,
        activeNav: "eitc",
        priority: "0.9",
        breadcrumbs: [
          { label: "홈", href: "/" },
          { label: "근로·지원금", href: "/eitc/" },
          { label: "2027 생계급여 계산 · 주거급여", href: "/welfare/2027-livelihood-housing/" }
        ],
        featureList: [
          "2027년 1~7인 가구 기준중위소득과 생계(32%)·주거(48%) 선정선 즉시 비교",
          "예상 생계급여(선정기준액 − 소득인정액)와 1~4급지 기준임대료 기반 임차급여 동시 계산",
          "국토부 「주거급여 실시에 관한 고시」 제7조 자기부담분 30% 차감·10원 단위 올림 반영"
        ],
        faqs,
        bodyHtml: `
          <header class="page-head">
            <div class="page-head-row">
              <h1>2027 생계급여 계산 · 주거급여 모의계산기</h1>
              <span class="meta-tag">복지부고시 2026-157 · 국토부고시 2026-455</span>
            </div>
            <p class="subtitle">가구원 수와 알고 있는 월 소득인정액, 거주 급지, 실제 월세를 넣으면 2027년 생계급여(1인 875,533원)·주거급여(1인 1,313,300원) 선정선과 예상 월 급여가 바로 나옵니다.</p>
          </header>

          <section class="calc-grid" aria-label="2027 생계·주거급여 모의계산기">
            <div class="sheet">
              <h2 class="sheet-title">가구 · 소득인정액 · 월세 입력</h2>
              <div class="field">
                <label for="wf27-size">가구원 수</label>
                <select id="wf27-size">
                  <option value="1" selected>1인 가구 (생계 875,533원 · 주거 1,313,300원)</option>
                  <option value="2">2인 가구 (생계 1,433,806원 · 주거 2,150,710원)</option>
                  <option value="3">3인 가구 (생계 1,829,789원 · 주거 2,744,684원)</option>
                  <option value="4">4인 가구 (생계 2,217,563원 · 주거 3,326,345원)</option>
                  <option value="5">5인 가구 (생계 2,580,166원 · 주거 3,870,249원)</option>
                  <option value="6">6인 가구 (생계 2,921,344원 · 주거 4,382,016원)</option>
                  <option value="7">7인 가구 (생계 3,248,853원 · 주거 4,873,279원)</option>
                </select>
              </div>
              <div class="field">
                <label for="wf27-income">월 소득인정액 (이미 알고 있는 값)</label>
                <div class="input-wrap"><input id="wf27-income" type="number" min="0" step="1" value="110" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="wf27-income-presets">
                  <button type="button" class="chip-btn" data-preset="0">0만</button>
                  <button type="button" class="chip-btn" data-preset="60">60만</button>
                  <button type="button" class="chip-btn" data-preset="110">110만</button>
                  <button type="button" class="chip-btn" data-preset="150">150만</button>
                  <button type="button" class="chip-btn" data-preset="220">220만</button>
                  <button type="button" class="chip-btn" data-preset="300">300만</button>
                </div>
              </div>
              <div class="field">
                <label for="wf27-grade">거주 급지 (임차급여 기준임대료)</label>
                <select id="wf27-grade">
                  <option value="1" selected>1급지 · 서울</option>
                  <option value="2">2급지 · 경기·인천</option>
                  <option value="3">3급지 · 광역시·세종·수도권 외 특례시</option>
                  <option value="4">4급지 · 그 외 지역</option>
                </select>
              </div>
              <div class="field">
                <label for="wf27-rent">실제 월세 (자가·무료임차면 0)</label>
                <div class="input-wrap"><input id="wf27-rent" type="number" min="0" step="1" value="45" /><span class="input-unit">만 원</span></div>
                <div class="preset-row" id="wf27-rent-presets">
                  <button type="button" class="chip-btn" data-preset="0">0만(자가)</button>
                  <button type="button" class="chip-btn" data-preset="25">25만</button>
                  <button type="button" class="chip-btn" data-preset="35">35만</button>
                  <button type="button" class="chip-btn" data-preset="45">45만</button>
                  <button type="button" class="chip-btn" data-preset="60">60만</button>
                </div>
              </div>
              <p class="calc-note">재산 환산이나 근로소득 공제는 별도로 계산하지 않고, 입력한 월 소득인정액 그대로 2027년 공식 기준표와 대조합니다. 입력값은 서버로 보내지 않습니다.</p>
            </div>
            <div class="sheet receipt">
              <h2 class="sheet-title">2027 예상 생계·임차급여 결과</h2>
              <div class="result-summary">
                <div class="result-label" id="res-wf27-label">예상 월 급여 합계 (1인 · 1급지 서울)</div>
                <div class="result-main num" id="res-wf27-main">${Calc.formatWon(defRes.totalBenefit)}</div>
                <div class="result-sub num" id="res-wf27-sub">생계급여 ${Calc.formatWon(defRes.livelihoodBenefit)} · 임차급여 ${Calc.formatWon(defRes.housingBenefit)} (중위소득의 ${Calc.formatPercent(defRes.medianRatio, 1)})</div>
                <p class="result-note" id="res-wf27-note">생계급여 기준(875,533원)은 넘지만 주거급여 기준(1,313,300원) 이하입니다. 기준임대료(381,000원)에서 초과 소득의 30%인 자기부담분을 뺀 예상치입니다.</p>
              </div>
              <table class="breakdown-table">
                <tbody>
                  <tr><th id="res-wf27-median-th">2027 기준중위소득 (1인)</th><td id="res-wf27-median" class="wrap-cell">${Calc.formatWon(defRes.medianIncome)} (소득인정액 ${Calc.formatPercent(defRes.medianRatio, 1)})</td></tr>
                  <tr><th>생계급여 선정기준 (32%)</th><td id="res-wf27-live-line" class="wrap-cell">${Calc.formatWon(defRes.livelihoodThreshold)} · 기준 초과</td></tr>
                  <tr><th>주거급여 선정기준 (48%)</th><td id="res-wf27-house-line" class="wrap-cell">${Calc.formatWon(defRes.housingThreshold)} · 기준 이하(대상 가능)</td></tr>
                  <tr><th>예상 월 생계급여</th><td id="res-wf27-live">${Calc.formatWon(defRes.livelihoodBenefit)}</td></tr>
                  <tr><th>임차급여 상한 (기준임대료·월세 중 작은 값)</th><td id="res-wf27-cap" class="wrap-cell">${Calc.formatWon(defRes.rentCap)} (기준임대료 ${Calc.formatWon(defRes.standardRent)} · 월세 ${Calc.formatWon(defRes.actualRent)})</td></tr>
                  <tr><th>임차급여 자기부담분 (초과분 30%)</th><td id="res-wf27-burden" class="wrap-cell">− ${Calc.formatWon(defRes.selfBurden)} ((1,100,000−875,533)×30%)</td></tr>
                  <tr><th>예상 월 임차급여 (주거급여)</th><td id="res-wf27-house">${Calc.formatWon(defRes.housingBenefit)}</td></tr>
                  <tr class="total-row"><th>예상 월 급여 합계</th><td id="res-wf27-total">${Calc.formatWon(defRes.totalBenefit)}</td></tr>
                </tbody>
              </table>
              <div class="compare-table-wrap" style="margin-top:14px;">
                <table class="compare-table compact-table" aria-label="2027 가구별 생계·주거급여 선정기준 요약표">
                  <thead>
                    <tr>
                      <th>2027 가구</th>
                      <th class="num-col">생계 (32%)</th>
                      <th class="num-col">주거 (48%)</th>
                      <th class="num-col" id="res-wf27-quick-rent-th">기준임대료 (1급지)</th>
                    </tr>
                  </thead>
                  <tbody id="res-wf27-quick-tbody">
                    ${[1, 2, 3, 4]
                      .map(
                        (n) =>
                          `<tr data-wf-size="${n}"${n === 1 ? ' class="is-current"' : ""}><td>${n}인</td><td class="num-col">${Calc.formatWon(tableData[n].livelihood)}</td><td class="num-col">${Calc.formatWon(tableData[n].housing)}</td><td class="num-col" data-wf-rent="${n}">${Calc.formatWon(tableData[n].standardRent[1])}</td></tr>`
                      )
                      .join("\n                    ")}
                  </tbody>
                </table>
              </div>
              <p class="calc-note">재산 환산은 계산하지 않습니다. <strong>재산이 있으면 <a href="https://www.bokjiro.go.kr/ssis-teu/twatbz/mkclAsis/mkclPage.do" target="_blank" rel="noopener noreferrer">복지로 모의계산</a> · 주민센터 확인</strong>이 필요합니다. 실제 지급액은 부양의무자·보증금 환산액·가구 특성에 따라 달라질 수 있는 예상치입니다(5~7인 기준표는 아래 참고).</p>
              ${renderResultActions("wf27")}
            </div>
          </section>

          ${thresholdTable}
          ${standardRentTable}
          ${renderOfficialLinks("welfare2027")}
          ${related}
          ${renderFaqSection(faqs)}
        `
      })
    );
  }

  buildYearEndTaxPages();
  buildCoupleTaxPage();
  buildBusinessTaxPages();
  buildInheritanceTaxPages();
  buildTransferTaxPages();
  buildVatPage();
  buildFinancialTaxPage();
  buildCarTaxPages();
  buildOtherIncomePage();
  buildHoldingTaxPages();
  buildEitcPage();
  buildMidYearTaxPage();
  buildCoupleDeductionPage();
  buildRetirementTaxPage();
  buildPension2027Page();
  buildWelfare2027Page();
};
