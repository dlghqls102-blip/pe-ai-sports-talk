/**
 * PE AI — SPORTS TALK 자체 제작 SVG 스포츠 경기장 규격 · 전술 · 체육교과 시각화 모듈
 * 외부 이미지나 네트워크 요청 없이 선명하게 확대되는 교육용 벡터 그래픽 제공
 */

export function renderCourtSVG(type = 'soccer_pitch') {
  switch (type) {
    case 'soccer_pitch':
      return `
      <svg viewBox="0 0 420 270" class="diagram-svg" role="img" aria-label="축구 경기장 규격 및 주요 구역 도식">
        <rect x="10" y="10" width="400" height="250" rx="6" fill="#15803d" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="10" x2="210" y2="260" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="135" r="36" fill="none" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="135" r="3" fill="#ffffff"/>
        <!-- 좌측 페널티/골 에어리어 -->
        <rect x="10" y="62" width="64" height="146" fill="none" stroke="#ffffff" stroke-width="2"/>
        <rect x="10" y="98" width="22" height="74" fill="none" stroke="#ffffff" stroke-width="2"/>
        <circle cx="54" cy="135" r="2.8" fill="#fde047"/>
        <path d="M74 108 A36 36 0 0 1 74 162" fill="none" stroke="#ffffff" stroke-width="2"/>
        <!-- 우측 페널티/골 에어리어 -->
        <rect x="346" y="62" width="64" height="146" fill="none" stroke="#ffffff" stroke-width="2"/>
        <rect x="388" y="98" width="22" height="74" fill="none" stroke="#ffffff" stroke-width="2"/>
        <circle cx="366" cy="135" r="2.8" fill="#fde047"/>
        <path d="M346 108 A36 36 0 0 0 346 162" fill="none" stroke="#ffffff" stroke-width="2"/>
        <!-- 치수 주석 -->
        <text x="210" y="26" text-anchor="middle" fill="#dcfce7" font-size="11" font-weight="700">권장 길이 105m × 너비 68m</text>
        <text x="54" y="153" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="700">PK 11m</text>
        <!-- 4-3-3 기본 대형 마커 -->
        <g fill="#38bdf8" stroke="#0f172a" stroke-width="1.5">
          <circle cx="24" cy="135" r="7" fill="#facc15"/>
          <circle cx="88" cy="52" r="7"/><circle cx="82" cy="106" r="7"/><circle cx="82" cy="164" r="7"/><circle cx="88" cy="218" r="7"/>
          <circle cx="165" cy="78" r="7"/><circle cx="152" cy="135" r="7"/><circle cx="165" cy="192" r="7"/>
          <circle cx="265" cy="60" r="7" fill="#fb7185"/><circle cx="280" cy="135" r="7" fill="#fb7185"/><circle cx="265" cy="210" r="7" fill="#fb7185"/>
        </g>
        <text x="210" y="252" text-anchor="middle" fill="#ffffff" font-size="10">노랑: GK / 하늘: 4백·3미드필더 / 분홍: 3톱 공격진 (4-3-3 기본 대형)</text>
      </svg>`;

    case 'futsal_court':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="풋살 코트 및 1-2-1 다이아몬드 전술">
        <rect x="20" y="15" width="380" height="215" rx="6" fill="#0f766e" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="15" x2="210" y2="230" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="122.5" r="30" fill="none" stroke="#ffffff" stroke-width="2"/>
        <path d="M20 72 A50 50 0 0 1 70 122.5 A50 50 0 0 1 20 173" fill="none" stroke="#ffffff" stroke-width="2"/>
        <path d="M400 72 A50 50 0 0 0 350 122.5 A50 50 0 0 0 400 173" fill="none" stroke="#ffffff" stroke-width="2"/>
        <circle cx="115" cy="122.5" r="3.5" fill="#fde047"/>
        <circle cx="305" cy="122.5" r="3.5" fill="#fde047"/>
        <text x="115" y="140" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="700">10m 제2PK</text>
        <text x="210" y="33" text-anchor="middle" fill="#ccfbf1" font-size="11" font-weight="700">풋살 코트 (40m×20m) · 오프사이드 없음 · 4초 킥인</text>
        <!-- 1-2-1 다이아몬드 -->
        <polygon points="95,122.5 175,65 265,122.5 175,180" fill="rgba(250,204,21,0.18)" stroke="#fde047" stroke-dasharray="4 3" stroke-width="1.8"/>
        <circle cx="36" cy="122.5" r="8" fill="#facc15"/><text x="36" y="126" text-anchor="middle" font-size="8" font-weight="700">GK</text>
        <circle cx="95" cy="122.5" r="8" fill="#38bdf8"/><text x="95" y="108" text-anchor="middle" fill="#fff" font-size="9">픽소</text>
        <circle cx="175" cy="65" r="8" fill="#38bdf8"/><text x="175" y="51" text-anchor="middle" fill="#fff" font-size="9">알라</text>
        <circle cx="175" cy="180" r="8" fill="#38bdf8"/><text x="175" y="198" text-anchor="middle" fill="#fff" font-size="9">알라</text>
        <circle cx="265" cy="122.5" r="8" fill="#fb7185"/><text x="265" y="108" text-anchor="middle" fill="#fff" font-size="9">피보</text>
      </svg>`;

    case 'basketball_court':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="농구 코트 규격 및 3초 제한구역·3점 라인">
        <rect x="20" y="15" width="380" height="215" rx="4" fill="#c2410c" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="15" x2="210" y2="230" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="122.5" r="26" fill="#ea580c" stroke="#ffffff" stroke-width="2"/>
        <!-- 페인트존 (3초 구역) -->
        <rect x="20" y="85" width="76" height="75" fill="#9a3412" stroke="#fde047" stroke-width="2"/>
        <rect x="324" y="85" width="76" height="75" fill="#9a3412" stroke="#fde047" stroke-width="2"/>
        <circle cx="96" cy="122.5" r="24" fill="none" stroke="#ffffff" stroke-width="1.8"/>
        <circle cx="324" cy="122.5" r="24" fill="none" stroke="#ffffff" stroke-width="1.8"/>
        <!-- 3점 라인 -->
        <path d="M20 35 L58 35 A92 92 0 0 1 58 210 L20 210" fill="none" stroke="#ffffff" stroke-width="2.2"/>
        <path d="M400 35 L362 35 A92 92 0 0 0 362 210 L400 210" fill="none" stroke="#ffffff" stroke-width="2.2"/>
        <text x="210" y="32" text-anchor="middle" fill="#ffedd5" font-size="11" font-weight="700">FIBA 농구 코트 (28m × 15m · 림 높이 3.05m)</text>
        <text x="58" y="126" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="700">3초 구역</text>
        <text x="132" y="65" fill="#ffffff" font-size="10" font-weight="700">3점 라인 (6.75m)</text>
        <!-- 우측 2-3 지역방어 표시 -->
        <g fill="#38bdf8" stroke="#0f172a" stroke-width="1.5">
          <circle cx="315" cy="90" r="7.5"/><circle cx="315" cy="155" r="7.5"/>
          <circle cx="358" cy="72" r="7.5"/><circle cx="365" cy="122.5" r="7.5"/><circle cx="358" cy="173" r="7.5"/>
        </g>
        <text x="330" y="222" text-anchor="middle" fill="#e0f2fe" font-size="9.5" font-weight="700">우측: 2-3 지역방어 대형</text>
      </svg>`;

    case 'volleyball_court':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="배구 코트 규격 및 시계방향 6인 로테이션">
        <rect x="35" y="25" width="350" height="195" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="20" x2="210" y2="225" stroke="#fde047" stroke-width="4"/>
        <line x1="152" y1="25" x2="152" y2="220" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 3"/>
        <line x1="268" y1="25" x2="268" y2="220" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 3"/>
        <text x="210" y="16" text-anchor="middle" fill="#1e293b" class="svg-caption-top" font-size="11" font-weight="700">배구 코트 18m × 9m (어택라인 3m · 시계방향 로테이션)</text>
        <!-- 우측 코트 시계방향 로테이션 -->
        <g font-size="10" font-weight="700" text-anchor="middle">
          <circle cx="242" cy="180" r="13" fill="#f97316"/><text x="242" y="184" fill="#fff">4 전좌</text>
          <circle cx="242" cy="122" r="13" fill="#f97316"/><text x="242" y="126" fill="#fff">3 전중</text>
          <circle cx="242" cy="65" r="13" fill="#f97316"/><text x="242" y="69" fill="#fff">2 전우</text>
          <circle cx="335" cy="65" r="13" fill="#10b981"/><text x="335" y="69" fill="#fff">1 서브</text>
          <circle cx="335" cy="122" r="13" fill="#10b981"/><text x="335" y="126" fill="#fff">6 후중</text>
          <circle cx="335" cy="180" r="13" fill="#10b981"/><text x="335" y="184" fill="#fff">5 후좌</text>
        </g>
        <!-- 시계방향 화살표 -->
        <path d="M335 82 L335 104 M335 140 L335 162 M318 180 L260 180 M242 162 L242 140 M242 104 L242 82 M260 65 L318 65" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
        <text x="100" y="118" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">라인 걸침 = IN</text>
        <text x="100" y="138" text-anchor="middle" fill="#dbeafe" font-size="10">블로킹 제외 최대 3터치</text>
      </svg>`;

    case 'badminton_court':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="배드민턴 단식·복식 서비스 코트 비교">
        <rect x="25" y="20" width="370" height="205" fill="#047857" stroke="#ffffff" stroke-width="2.5"/>
        <!-- 복식 서브 구역 하이라이트 (우측 상단: 짧고 넓게) -->
        <rect x="255" y="20" width="116" height="102.5" fill="rgba(250,204,21,0.32)"/>
        <!-- 단식 서브 구역 하이라이트 (좌측 하단: 길고 좁게) -->
        <rect x="25" y="122.5" width="140" height="84.5" fill="rgba(56,189,248,0.35)"/>
        <!-- 내부 라인들 -->
        <line x1="25" y1="38" x2="395" y2="38" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="25" y1="207" x2="395" y2="207" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="49" y1="20" x2="49" y2="225" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="371" y1="20" x2="371" y2="225" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="165" y1="20" x2="165" y2="225" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="255" y1="20" x2="255" y2="225" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="25" y1="122.5" x2="165" y2="122.5" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="255" y1="122.5" x2="395" y2="122.5" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="210" y1="16" x2="210" y2="229" stroke="#fde047" stroke-width="3.5"/>
        <text x="95" y="168" text-anchor="middle" fill="#e0f2fe" font-size="10.5" font-weight="700">단식: 길고 좁게</text>
        <text x="313" y="74" text-anchor="middle" fill="#fef08a" font-size="10.5" font-weight="700">복식 서브: 짧고 넓게</text>
        <text x="210" y="242" text-anchor="middle" fill="#334155" class="svg-caption-bottom" font-size="10.5" font-weight="700">짝수(0·2·4점)=오른쪽 서브 / 홀수(1·3·5점)=왼쪽 대각선 서브</text>
      </svg>`;

    case 'pickleball_court':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="피클볼 코트 및 논발리존(키친) 규격">
        <rect x="30" y="22" width="360" height="196" fill="#1d4ed8" stroke="#ffffff" stroke-width="2.5"/>
        <!-- 키친(논발리존) 강조 -->
        <rect x="152" y="22" width="116" height="196" fill="#f97316" opacity="0.88" stroke="#ffffff" stroke-width="2"/>
        <line x1="210" y1="16" x2="210" y2="224" stroke="#ffffff" stroke-width="4"/>
        <line x1="30" y1="120" x2="152" y2="120" stroke="#ffffff" stroke-width="2"/>
        <line x1="268" y1="120" x2="390" y2="120" stroke="#ffffff" stroke-width="2"/>
        <text x="181" y="116" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">키친</text>
        <text x="181" y="132" text-anchor="middle" fill="#ffedd5" font-size="9">2.13m</text>
        <text x="239" y="116" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">논발리존</text>
        <text x="239" y="132" text-anchor="middle" fill="#ffedd5" font-size="9">발리 금지</text>
        <text x="91" y="75" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">좌측 서비스 코트</text>
        <text x="329" y="172" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">대각선 서브</text>
        <text x="210" y="240" text-anchor="middle" fill="#334155" class="svg-caption-bottom" font-size="10.5" font-weight="700">13.41m × 6.10m · 투 바운드 룰(2·3구 바운드 후 4구부터 발리 가능)</text>
      </svg>`;

    case 'tchoukball_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="츄크볼 양방향 바운드 네트 및 3m 출입금지구역">
        <rect x="25" y="20" width="370" height="195" fill="#0d9488" stroke="#ffffff" stroke-width="2.5"/>
        <path d="M25 62 A55 55 0 0 1 80 117.5 A55 55 0 0 1 25 173 Z" fill="rgba(244,63,94,0.45)" stroke="#ffffff" stroke-width="2"/>
        <path d="M395 62 A55 55 0 0 0 340 117.5 A55 55 0 0 0 395 173 Z" fill="rgba(244,63,94,0.45)" stroke="#ffffff" stroke-width="2"/>
        <rect x="19" y="98" width="8" height="39" fill="#fde047"/>
        <rect x="393" y="98" width="8" height="39" fill="#fde047"/>
        <polyline points="120,70 25,117.5 145,165" fill="none" stroke="#fde047" stroke-width="2.5" stroke-dasharray="5 3"/>
        <circle cx="120" cy="70" r="8" fill="#38bdf8"/>
        <circle cx="145" cy="165" r="8" fill="#ffffff"/>
        <text x="53" y="121" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">3m 금지</text>
        <text x="367" y="121" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">3m 금지</text>
        <text x="210" y="112" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">비접촉 · 패스 가로채기 금지!</text>
        <text x="210" y="132" text-anchor="middle" fill="#ccfbf1" font-size="10.5">양쪽 리바운드 네트 모두 공격 가능 (3초 · 3보 · 3패스)</text>
      </svg>`;

    case 'kinball_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="킨볼 3팀 12명 동시 경기 및 4인 전원 접촉 규칙">
        <rect x="65" y="15" width="290" height="205" rx="6" fill="#334155" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="210" cy="118" r="28" fill="#d946ef" stroke="#ffffff" stroke-width="2"/>
        <text x="210" y="122" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">1.22m 공</text>
        <!-- 공격 4명 전원 접촉 -->
        <circle cx="182" cy="95" r="7" fill="#f472b6"/><circle cx="238" cy="95" r="7" fill="#f472b6"/>
        <circle cx="182" cy="142" r="7" fill="#f472b6"/><circle cx="238" cy="142" r="7" fill="#f472b6"/>
        <!-- 그레이 팀 / 블랙 팀 수비 -->
        <circle cx="98" cy="48" r="7" fill="#cbd5e1"/><circle cx="322" cy="48" r="7" fill="#cbd5e1"/>
        <circle cx="98" cy="188" r="7" fill="#0f172a" stroke="#fff"/><circle cx="322" cy="188" r="7" fill="#0f172a" stroke="#fff"/>
        <text x="210" y="40" text-anchor="middle" fill="#fde047" font-size="11.5" font-weight="700">"옴니킨 + 수비 팀 색상!" (4인 전원 접촉 필수)</text>
        <text x="210" y="236" text-anchor="middle" fill="#334155" class="svg-caption-bottom" font-size="10.5" font-weight="700">핑크·그레이·블랙 3팀 동시 출전 — 수비 실패 시 나머지 두 팀 동시 +1점!</text>
      </svg>`;

    case 'baseball_diamond':
      return `
      <svg viewBox="0 0 420 250" class="diagram-svg" role="img" aria-label="야구 및 티볼 내·외야 다이아몬드와 더블 베이스">
        <rect x="20" y="12" width="380" height="225" rx="8" fill="#15803d"/>
        <path d="M210 212 L88 92 A172 172 0 0 1 332 92 Z" fill="#ca8a04" opacity="0.88"/>
        <polygon points="210,198 272,136 210,74 148,136" fill="#15803d" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="136" r="10" fill="#ca8a04" stroke="#ffffff" stroke-width="1.5"/>
        <!-- 베이스 및 1루 더블 베이스 -->
        <rect x="205" y="194" width="10" height="10" fill="#ffffff"/>
        <rect x="267" y="131" width="9" height="9" fill="#ffffff"/>
        <rect x="276" y="131" width="9" height="9" fill="#f97316"/>
        <rect x="205" y="69" width="10" height="10" fill="#ffffff"/>
        <rect x="143" y="131" width="10" height="10" fill="#ffffff"/>
        <text x="322" y="140" fill="#fef08a" font-size="9.5" font-weight="700">1루 더블베이스(티볼)</text>
        <text x="210" y="34" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">중견수(CF) · 좌익수(LF) · 우익수(RF)</text>
        <text x="168" y="102" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">유격수(SS)</text>
        <text x="252" y="102" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">2루수(2B)</text>
        <text x="210" y="229" text-anchor="middle" fill="#dcfce7" font-size="10">야구: 9명·3S삼진·4B볼넷 / 티볼: 배팅티 타격·도루 및 슬라이딩 금지</text>
      </svg>`;

    case 'handball_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="핸드볼 6m 골 에어리어 및 9m 프리드로 라인">
        <rect x="20" y="18" width="380" height="205" fill="#0284c7" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="18" x2="210" y2="223" stroke="#ffffff" stroke-width="2"/>
        <path d="M20 58 A62 62 0 0 1 82 120.5 A62 62 0 0 1 20 183 Z" fill="#f97316" stroke="#ffffff" stroke-width="2"/>
        <path d="M20 38 A85 85 0 0 1 108 120.5 A85 85 0 0 1 20 203" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-dasharray="5 4"/>
        <line x1="94" y1="115" x2="94" y2="126" stroke="#fde047" stroke-width="3"/>
        <text x="50" y="124" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">6m 구역</text>
        <text x="122" y="124" fill="#fde047" font-size="9.5" font-weight="700">7m 스로</text>
        <text x="265" y="108" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">핸드볼 40m × 20m (7인제)</text>
        <text x="265" y="130" text-anchor="middle" fill="#e0f2fe" font-size="10">3걸음 · 3초 보유 · 6m 밖 도약 공중 점프슛 허용!</text>
      </svg>`;

    case 'netball_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="넷볼 3등분 구역 및 포지션 활동 범위">
        <rect x="25" y="20" width="370" height="200" fill="#7c3aed" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="148" y1="20" x2="148" y2="220" stroke="#ffffff" stroke-width="2.2"/>
        <line x1="272" y1="20" x2="272" y2="220" stroke="#ffffff" stroke-width="2.2"/>
        <path d="M25 68 A52 52 0 0 1 77 120 A52 52 0 0 1 25 172" fill="rgba(250,204,21,0.3)" stroke="#ffffff" stroke-width="2"/>
        <path d="M395 68 A52 52 0 0 0 343 120 A52 52 0 0 0 395 172" fill="rgba(250,204,21,0.3)" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="120" r="14" fill="none" stroke="#ffffff" stroke-width="2"/>
        <text x="86" y="44" text-anchor="middle" fill="#ede9fe" font-size="10.5" font-weight="700">골 서드</text>
        <text x="210" y="44" text-anchor="middle" fill="#ede9fe" font-size="10.5" font-weight="700">센터 서드</text>
        <text x="334" y="44" text-anchor="middle" fill="#ede9fe" font-size="10.5" font-weight="700">골 서드</text>
        <text x="52" y="124" text-anchor="middle" fill="#fef08a" font-size="9.5" font-weight="700">GS·GA 슛</text>
        <text x="210" y="198" text-anchor="middle" fill="#ffffff" font-size="10">드리블 금지 · 백보드 없음 · 90cm 거리 수비</text>
      </svg>`;

    case 'archery_target':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="양궁 5색 10점 동심원 표적지">
        <rect x="20" y="12" width="380" height="220" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
        <circle cx="145" cy="122" r="92" fill="#ffffff" stroke="#334155" stroke-width="2"/>
        <circle cx="145" cy="122" r="74" fill="#1e293b"/>
        <circle cx="145" cy="122" r="56" fill="#0284c7"/>
        <circle cx="145" cy="122" r="38" fill="#ef4444"/>
        <circle cx="145" cy="122" r="20" fill="#facc15" stroke="#ca8a04"/>
        <circle cx="145" cy="122" r="7" fill="#fde047" stroke="#854d0e"/>
        <text x="260" y="58" fill="#0f172a" font-size="12" font-weight="700">양궁 표적지 (올림픽 70m)</text>
        <text x="260" y="84" fill="#a16207" font-size="11" font-weight="700">● 노랑(골드): 10점(X10) · 9점</text>
        <text x="260" y="106" fill="#dc2626" font-size="11" font-weight="700">● 빨강: 8점 · 7점</text>
        <text x="260" y="128" fill="#0284c7" font-size="11" font-weight="700">● 파랑: 6점 · 5점</text>
        <text x="260" y="150" fill="#1e293b" font-size="11" font-weight="700">● 검정: 4점 · 3점 / 흰색: 2·1점</text>
        <text x="260" y="182" fill="#047857" font-size="10.5" font-weight="700">★ 경계선 걸침 = 상위 점수 인정!</text>
      </svg>`;

    case 'curling_sheet':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="컬링 하우스 및 득점 판정 원리">
        <rect x="20" y="20" width="380" height="200" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
        <line x1="95" y1="20" x2="95" y2="220" stroke="#dc2626" stroke-width="3"/>
        <text x="95" y="38" text-anchor="middle" fill="#dc2626" font-size="9.5" font-weight="700">호그라인</text>
        <circle cx="290" cy="120" r="72" fill="#2563eb"/>
        <circle cx="290" cy="120" r="50" fill="#ffffff"/>
        <circle cx="290" cy="120" r="28" fill="#ef4444"/>
        <circle cx="290" cy="120" r="9" fill="#ffffff"/>
        <!-- 스톤 예시: 빨강 2개 안쪽, 노랑 1개 바깥 -->
        <circle cx="282" cy="112" r="9" fill="#facc15" stroke="#1e293b" stroke-width="2"/>
        <circle cx="305" cy="132" r="9" fill="#facc15" stroke="#1e293b" stroke-width="2"/>
        <circle cx="250" cy="95" r="9" fill="#10b981" stroke="#1e293b" stroke-width="2"/>
        <text x="150" y="95" fill="#0f172a" font-size="11" font-weight="700">컬링 하우스 &amp; 버튼</text>
        <text x="145" y="118" fill="#0f172a" font-size="9.8">정중앙 버튼에 가장 가까운</text>
        <text x="145" y="135" fill="#0f172a" font-size="9.8">노랑 스톤 2개가 초록보다</text>
        <text x="145" y="152" fill="#0369a1" font-size="10.5" font-weight="700">안쪽 → 노랑 팀 2점 획득!</text>
      </svg>`;

    case 'athletics_track':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="육상 400m 트랙 및 30m 이어달리기 배턴존">
        <rect x="20" y="15" width="380" height="215" rx="8" fill="#166534"/>
        <rect x="48" y="38" width="324" height="168" rx="84" fill="#15803d" stroke="#ea580c" stroke-width="24"/>
        <rect x="48" y="38" width="324" height="168" rx="84" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="4 3"/>
        <!-- 배턴 테이크오버 존 표시 -->
        <line x1="155" y1="194" x2="245" y2="194" stroke="#fde047" stroke-width="5"/>
        <text x="210" y="115" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">공인 육상 트랙 1바퀴 = 400m</text>
        <text x="210" y="136" text-anchor="middle" fill="#dcfce7" font-size="10.5">결승선 판정: 몸통(토르소) 기준!</text>
        <text x="200" y="182" text-anchor="middle" fill="#fde047" font-size="10" font-weight="700">이어달리기 배턴 테이크오버 존 (30m)</text>
      </svg>`;

    case 'swimming_pool':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="수영 50m 경영 풀 및 15m 잠영 제한선">
        <rect x="25" y="22" width="370" height="196" rx="6" fill="#0284c7" stroke="#0f172a" stroke-width="2"/>
        <line x1="25" y1="71" x2="395" y2="71" stroke="#fde047" stroke-width="2" stroke-dasharray="6 3"/>
        <line x1="25" y1="120" x2="395" y2="120" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 3"/>
        <line x1="25" y1="169" x2="395" y2="169" stroke="#fde047" stroke-width="2" stroke-dasharray="6 3"/>
        <line x1="136" y1="22" x2="136" y2="218" stroke="#fb7185" stroke-width="2.5"/>
        <text x="136" y="42" text-anchor="middle" fill="#ffe4e6" font-size="10" font-weight="700">15m 잠영 한계선</text>
        <text x="268" y="98" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">개인혼영: 접 → 배 → 평 → 자</text>
        <text x="268" y="148" text-anchor="middle" fill="#fef08a" font-size="11" font-weight="700">단체 혼계영: 배 → 평 → 접 → 자</text>
        <text x="210" y="206" text-anchor="middle" fill="#e0f2fe" font-size="10">평영·접영 턴/골인 시 반드시 두 손 동시 터치!</text>
      </svg>`;

    case 'floorball_rink':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="플로어볼 40m×20m 보드 링크 및 페이스오프 도식">
        <rect x="24" y="20" width="372" height="200" rx="28" fill="#0369a1" stroke="#f8fafc" stroke-width="4"/>
        <line x1="210" y1="20" x2="210" y2="220" stroke="#ffffff" stroke-width="2"/>
        <circle cx="210" cy="120" r="24" fill="none" stroke="#ffffff" stroke-width="2"/>
        <!-- 양쪽 골 크리즈 -->
        <rect x="46" y="92" width="28" height="56" fill="rgba(251,113,133,0.4)" stroke="#ffffff" stroke-width="1.8"/>
        <rect x="346" y="92" width="28" height="56" fill="rgba(251,113,133,0.4)" stroke="#ffffff" stroke-width="1.8"/>
        <!-- 페이스오프 도트 6곳 -->
        <g fill="#fde047">
          <circle cx="210" cy="120" r="3.5"/>
          <circle cx="88" cy="55" r="3"/><circle cx="88" cy="185" r="3"/>
          <circle cx="332" cy="55" r="3"/><circle cx="332" cy="185" r="3"/>
        </g>
        <text x="210" y="42" text-anchor="middle" fill="#e0f2fe" font-size="11" font-weight="700">플로어볼 링크 40m × 20m (높이 50cm 라운드 보드)</text>
        <text x="210" y="204" text-anchor="middle" fill="#fef08a" font-size="10" font-weight="700">하이 스틱(허리 위 스윙) 금지 · 골리는 스틱 없이 방어!</text>
      </svg>`;

    case 'ultimate_field':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="플라잉디스크 얼티밋 경기장 및 엔드존 규격">
        <rect x="20" y="22" width="380" height="196" rx="4" fill="#15803d" stroke="#ffffff" stroke-width="2.5"/>
        <rect x="20" y="22" width="68" height="196" fill="#047857" stroke="#ffffff" stroke-width="2"/>
        <rect x="332" y="22" width="68" height="196" fill="#047857" stroke="#ffffff" stroke-width="2"/>
        <text x="54" y="122" text-anchor="middle" fill="#fef08a" font-size="10.5" font-weight="700">엔드존 18m</text>
        <text x="366" y="122" text-anchor="middle" fill="#fef08a" font-size="10.5" font-weight="700">엔드존 18m</text>
        <text x="210" y="44" text-anchor="middle" fill="#dcfce7" font-size="11" font-weight="700">중앙 필드 64m (전체 100m × 37m)</text>
        <!-- 버티컬 스택 -->
        <g fill="#38bdf8" stroke="#ffffff" stroke-width="1.5">
          <circle cx="140" cy="120" r="7" fill="#facc15"/>
          <circle cx="195" cy="120" r="6.5"/><circle cx="222" cy="120" r="6.5"/><circle cx="249" cy="120" r="6.5"/><circle cx="276" cy="120" r="6.5"/>
        </g>
        <path d="M222 120 L255 72 M249 120 L282 168" stroke="#fde047" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="210" y="202" text-anchor="middle" fill="#ffffff" font-size="10">자율 심판(SOTG) · 스톨 카운트 10초 내 패스 · 엔드존 캐치 득점</text>
      </svg>`;

    case 'jokgu_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="족구 코트 규격 및 4포지션 배치">
        <rect x="45" y="25" width="330" height="190" fill="#b45309" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="210" y1="18" x2="210" y2="222" stroke="#fde047" stroke-width="4"/>
        <!-- 4포지션 -->
        <circle cx="255" cy="82" r="12" fill="#ef4444"/><text x="255" y="86" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">공격</text>
        <circle cx="245" cy="148" r="12" fill="#38bdf8"/><text x="245" y="152" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">세터</text>
        <circle cx="330" cy="78" r="12" fill="#10b981"/><text x="330" y="82" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">좌수비</text>
        <circle cx="330" cy="162" r="12" fill="#10b981"/><text x="330" y="166" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">우수비</text>
        <text x="125" y="108" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">족구 15m × 6.5m</text>
        <text x="125" y="128" text-anchor="middle" fill="#fef3c7" font-size="10">네트 1.05m · 최대 3바운드·3터치</text>
        <text x="125" y="146" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="700">무릎 아래 다리 &amp; 머리만 허용!</text>
      </svg>`;

    case 'tabletennis_table':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="탁구대 규격 및 복식 대각선 서브 경로">
        <rect x="55" y="32" width="310" height="176" fill="#1e3a8a" stroke="#ffffff" stroke-width="3"/>
        <line x1="55" y1="120" x2="365" y2="120" stroke="#ffffff" stroke-width="1.8" stroke-dasharray="5 3"/>
        <line x1="210" y1="24" x2="210" y2="216" stroke="#fde047" stroke-width="4"/>
        <!-- 복식 대각선 서브 화살표 -->
        <path d="M95 168 L155 152 L285 74" fill="none" stroke="#34d399" stroke-width="3" stroke-dasharray="5 3"/>
        <circle cx="155" cy="152" r="5" fill="#fde047"/>
        <circle cx="285" cy="74" r="5" fill="#fde047"/>
        <text x="210" y="54" text-anchor="middle" fill="#dbeafe" font-size="10.5" font-weight="700">탁구대 2.74m × 1.525m (높이 76cm · 네트 15.25cm)</text>
        <text x="210" y="196" text-anchor="middle" fill="#fef08a" font-size="10" font-weight="700">복식 서브: 우측 → 대각선 우측 (내 코트 1바운드 후 상대 코트 1바운드)</text>
      </svg>`;

    case 'tennis_court':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="테니스 코트 단식·복식 라인 및 서비스 박스">
        <rect x="30" y="22" width="360" height="196" fill="#1d4ed8" stroke="#ffffff" stroke-width="2.5"/>
        <line x1="30" y1="46" x2="390" y2="46" stroke="#ffffff" stroke-width="2"/>
        <line x1="30" y1="194" x2="390" y2="194" stroke="#ffffff" stroke-width="2"/>
        <line x1="118" y1="46" x2="118" y2="194" stroke="#ffffff" stroke-width="2"/>
        <line x1="302" y1="46" x2="302" y2="194" stroke="#ffffff" stroke-width="2"/>
        <line x1="118" y1="120" x2="302" y2="120" stroke="#ffffff" stroke-width="2"/>
        <line x1="210" y1="18" x2="210" y2="222" stroke="#fde047" stroke-width="3.5"/>
        <text x="210" y="38" text-anchor="middle" fill="#dbeafe" font-size="10" font-weight="700">복식 사이드라인 (너비 10.97m) / 안쪽 단식 (8.23m)</text>
        <text x="164" y="88" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">서비스 박스</text>
        <text x="256" y="158" text-anchor="middle" fill="#fef08a" font-size="10" font-weight="700">0(러브)→15→30→40</text>
      </svg>`;

    case 'combat_mat':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="태권도·유도 8m×8m 안전 경기 매트">
        <rect x="75" y="15" width="270" height="210" rx="8" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
        <polygon points="165,35 255,35 310,85 310,155 255,205 165,205 110,155 110,85" fill="#2563eb" stroke="#fde047" stroke-width="2.5"/>
        <line x1="185" y1="120" x2="200" y2="120" stroke="#ef4444" stroke-width="4"/>
        <line x1="220" y1="120" x2="235" y2="120" stroke="#ffffff" stroke-width="4"/>
        <text x="210" y="95" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">태권도 8m 팔각 매트 / 유도 안전 매트</text>
        <text x="210" y="152" text-anchor="middle" fill="#fef08a" font-size="10">태권도: 몸통주먹1·몸통발2·머리발3·회전4~5점</text>
        <text x="210" y="170" text-anchor="middle" fill="#dbeafe" font-size="10">유도: 낙법 필수 · 한판 / 절반(2회=한판) · 유효 / 지도3회=반칙패</text>
      </svg>`;

    case 'climbing_wall':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="스포츠클라이밍 삼지점 지지 원리 및 볼더링 홀드">
        <rect x="30" y="15" width="360" height="210" rx="8" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
        <rect x="30" y="195" width="360" height="30" rx="4" fill="#0284c7"/>
        <text x="210" y="214" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">추락 충격흡수 크래시 패드 (등반자 아래 대기 절대 금지!)</text>
        <!-- 홀드 및 삼지점 삼각형 -->
        <polygon points="155,65 215,95 165,155" fill="rgba(52,211,153,0.25)" stroke="#34d399" stroke-width="2.2"/>
        <circle cx="155" cy="65" r="9" fill="#facc15"/><text x="155" y="48" text-anchor="middle" fill="#fef08a" font-size="9.5" font-weight="700">TOP 완등(양손)</text>
        <circle cx="215" cy="95" r="8" fill="#fb7185"/>
        <circle cx="165" cy="155" r="8" fill="#38bdf8"/>
        <circle cx="225" cy="165" r="8" fill="#94a3b8" stroke="#fde047" stroke-dasharray="3 2"/>
        <text x="305" y="88" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">삼지점(3-Point) 원리</text>
        <text x="305" y="112" text-anchor="middle" fill="#cbd5e1" font-size="10">4개의 손·발 중 3곳은</text>
        <text x="305" y="130" text-anchor="middle" fill="#cbd5e1" font-size="10">항상 홀드에 지지한 채</text>
        <text x="305" y="148" text-anchor="middle" fill="#34d399" font-size="10.5" font-weight="700">1곳씩 이동 · 하체 힘 활용!</text>
      </svg>`;

    case 'gym_mat':
      return `
      <svg viewBox="0 0 420 245" class="diagram-svg" role="img" aria-label="매트 앞구르기 턱 당기기 및 단체 줄넘기 8자 동선">
        <rect x="20" y="20" width="185" height="200" rx="8" fill="#0f766e" stroke="#ffffff" stroke-width="2"/>
        <text x="112" y="45" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">체조 매트 구르기 핵심</text>
        <circle cx="112" cy="115" r="34" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="6 3"/>
        <text x="112" y="112" text-anchor="middle" fill="#fef08a" font-size="10.5" font-weight="700">턱을 가슴에 당겨</text>
        <text x="112" y="128" text-anchor="middle" fill="#ffffff" font-size="9.5">뒷목→등 순 둥글게 회전</text>
        <text x="112" y="185" text-anchor="middle" fill="#ccfbf1" font-size="9.5">(정수리 수직 접촉 금지!)</text>

        <rect x="215" y="20" width="185" height="200" rx="8" fill="#1e3a8a" stroke="#ffffff" stroke-width="2"/>
        <text x="307" y="45" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">단체 긴줄 8자 마라톤 동선</text>
        <path d="M255 95 C285 60, 335 170, 360 135 C380 105, 335 60, 307 115 C280 170, 235 130, 255 95 Z" fill="none" stroke="#38bdf8" stroke-width="3"/>
        <circle cx="242" cy="115" r="6" fill="#fde047"/><circle cx="372" cy="115" r="6" fill="#fde047"/>
        <text x="307" y="192" text-anchor="middle" fill="#dbeafe" font-size="9.5">대각선 중앙 진입 → 반대편 탈출</text>
      </svg>`;

    default:
      return `
      <svg viewBox="0 0 420 235" class="diagram-svg" role="img" aria-label="스포츠 경기장 및 안전 구역 도식">
        <rect x="25" y="20" width="370" height="195" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="210" y1="20" x2="210" y2="215" stroke="#475569" stroke-width="2" stroke-dasharray="5 4"/>
        <circle cx="210" cy="117.5" r="38" fill="none" stroke="#38bdf8" stroke-width="2"/>
        <text x="210" y="114" text-anchor="middle" fill="#f8fafc" font-size="13" font-weight="700">안전 구역 확보 및 규칙 준수</text>
        <text x="210" y="136" text-anchor="middle" fill="#94a3b8" font-size="10.5">수업 전 주변 간격 점검 · 준비운동 · 보호장구 확인</text>
      </svg>`;
  }
}

export function renderLabSVG(visualType = 'fitness_comparison') {
  switch (visualType) {
    case 'fitness_comparison':
      return `
      <svg viewBox="0 0 420 190" class="diagram-svg" role="img" aria-label="건강체력과 운동체력 비교 도식">
        <rect x="14" y="15" width="188" height="160" rx="10" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
        <text x="108" y="42" text-anchor="middle" fill="#065f46" font-size="13" font-weight="800">건강체력 (삶·질병예방)</text>
        <text x="108" y="72" text-anchor="middle" fill="#047857" font-size="11" font-weight="700">• 심폐지구력 (유산소)</text>
        <text x="108" y="96" text-anchor="middle" fill="#047857" font-size="11" font-weight="700">• 근력 및 근지구력</text>
        <text x="108" y="120" text-anchor="middle" fill="#047857" font-size="11" font-weight="700">• 유연성 (관절 가동범위)</text>
        <text x="108" y="144" text-anchor="middle" fill="#047857" font-size="11" font-weight="700">• 신체구성 (BMI·체지방)</text>
        <rect x="218" y="15" width="188" height="160" rx="10" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
        <text x="312" y="42" text-anchor="middle" fill="#1e40af" font-size="13" font-weight="800">운동체력 (스포츠 기능)</text>
        <text x="312" y="72" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">• 순발력 (파워) · 스피드</text>
        <text x="312" y="96" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">• 민첩성 (방향 전환)</text>
        <text x="312" y="120" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">• 평형성 (균형 유지)</text>
        <text x="312" y="144" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">• 협응성 · 반응시간</text>
      </svg>`;

    case 'fitt_chart':
      return `
      <svg viewBox="0 0 420 175" class="diagram-svg" role="img" aria-label="FITT 과학적 운동 처방 4요소">
        <g font-family="sans-serif" text-anchor="middle">
          <rect x="12" y="20" width="92" height="135" rx="8" fill="#dbeafe" stroke="#2563eb" stroke-width="1.8"/>
          <text x="58" y="56" fill="#1d4ed8" font-size="24" font-weight="900">F</text>
          <text x="58" y="82" fill="#1e293b" font-size="11" font-weight="700">Frequency</text>
          <text x="58" y="104" fill="#334155" font-size="10.5">운동 빈도</text>
          <text x="58" y="126" fill="#2563eb" font-size="9.5">주 3~5회</text>

          <rect x="114" y="20" width="92" height="135" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="1.8"/>
          <text x="160" y="56" fill="#15803d" font-size="24" font-weight="900">I</text>
          <text x="160" y="82" fill="#1e293b" font-size="11" font-weight="700">Intensity</text>
          <text x="160" y="104" fill="#334155" font-size="10.5">운동 강도</text>
          <text x="160" y="126" fill="#15803d" font-size="9.5">최대심박 60~80%</text>

          <rect x="216" y="20" width="92" height="135" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>
          <text x="262" y="56" fill="#b45309" font-size="24" font-weight="900">T</text>
          <text x="262" y="82" fill="#1e293b" font-size="11" font-weight="700">Time</text>
          <text x="262" y="104" fill="#334155" font-size="10.5">운동 시간</text>
          <text x="262" y="126" fill="#b45309" font-size="9.5">20~60분 지속</text>

          <rect x="318" y="20" width="90" height="135" rx="8" fill="#fae8ff" stroke="#9333ea" stroke-width="1.8"/>
          <text x="363" y="56" fill="#7e22ce" font-size="24" font-weight="900">T</text>
          <text x="363" y="82" fill="#1e293b" font-size="11" font-weight="700">Type</text>
          <text x="363" y="104" fill="#334155" font-size="10.5">운동 종류</text>
          <text x="363" y="126" fill="#7e22ce" font-size="9.5">목적별 맞춤</text>
        </g>
      </svg>`;

    case 'rice_aid':
      return `
      <svg viewBox="0 0 420 175" class="diagram-svg" role="img" aria-label="급성 부상 초기 응급처치 PRICE 원칙">
        <rect x="12" y="18" width="396" height="140" rx="10" fill="#fff1f2" stroke="#f43f5e" stroke-width="2"/>
        <text x="210" y="44" text-anchor="middle" fill="#be123c" font-size="13" font-weight="800">급성 염좌·타박상 초기 P.R.I.C.E. 응급처치 + 보건실 방문</text>
        <g font-size="10.5" font-weight="700" text-anchor="middle" fill="#1e293b">
          <circle cx="52" cy="95" r="22" fill="#fda4af"/><text x="52" y="99">P 보호</text>
          <circle cx="131" cy="95" r="22" fill="#fda4af"/><text x="131" y="99">R 안정</text>
          <circle cx="210" cy="95" r="22" fill="#38bdf8"/><text x="210" y="99" fill="#fff">I 냉찜질</text>
          <circle cx="289" cy="95" r="22" fill="#fda4af"/><text x="289" y="99">C 압박</text>
          <circle cx="368" cy="95" r="22" fill="#fda4af"/><text x="368" y="99">E 거상</text>
        </g>
        <text x="210" y="142" text-anchor="middle" fill="#9f1239" font-size="10">※ 방금 다쳐 부어오를 때 뜨거운 온찜질 금지! 심장보다 높게 올리고 전문의 진료</text>
      </svg>`;

    case 'paps_pentagon':
      return `
      <svg viewBox="0 0 420 195" class="diagram-svg" role="img" aria-label="PAPS 학생건강체력평가 5대 필수 요인">
        <rect x="14" y="12" width="392" height="170" rx="10" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
        <polygon points="120,32 182,76 158,148 82,148 58,76" fill="rgba(16,185,129,0.22)" stroke="#059669" stroke-width="2.5"/>
        <text x="120" y="26" text-anchor="middle" fill="#065f46" font-size="10" font-weight="700">1. 심폐지구력</text>
        <text x="202" y="80" fill="#065f46" font-size="10" font-weight="700">2. 유연성</text>
        <text x="172" y="164" fill="#065f46" font-size="10" font-weight="700">3. 근력·근지구력</text>
        <text x="58" y="164" text-anchor="middle" fill="#065f46" font-size="10" font-weight="700">4. 순발력</text>
        <text x="44" y="62" text-anchor="middle" fill="#065f46" font-size="10" font-weight="700">5. BMI</text>
        <text x="305" y="55" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="800">중학교 대표 측정 종목</text>
        <text x="305" y="80" text-anchor="middle" fill="#334155" font-size="10">• 왕복오래달리기 (셔틀런)</text>
        <text x="305" y="100" text-anchor="middle" fill="#334155" font-size="10">• 앉아윗몸앞으로굽히기</text>
        <text x="305" y="120" text-anchor="middle" fill="#334155" font-size="10">• 악력 / 윗몸말아올리기</text>
        <text x="305" y="140" text-anchor="middle" fill="#334155" font-size="10">• 50m 달리기 / 제자리멀리뛰기</text>
        <text x="305" y="160" text-anchor="middle" fill="#334155" font-size="10">• 체질량지수 (kg ÷ m²)</text>
      </svg>`;

    default:
      return `
      <svg viewBox="0 0 420 170" class="diagram-svg" role="img" aria-label="준비운동·본운동·정리운동 및 스포츠 인성 흐름">
        <rect x="14" y="20" width="118" height="130" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
        <text x="73" y="58" text-anchor="middle" fill="#854d0e" font-size="12" font-weight="800">준비운동</text>
        <text x="73" y="84" text-anchor="middle" fill="#713f12" font-size="10">체온·심박 상승</text>
        <text x="73" y="104" text-anchor="middle" fill="#713f12" font-size="10">동적 스트레칭</text>
        <rect x="151" y="20" width="118" height="130" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/>
        <text x="210" y="58" text-anchor="middle" fill="#166534" font-size="12" font-weight="800">본운동 &amp; 페어플레이</text>
        <text x="210" y="84" text-anchor="middle" fill="#14532d" font-size="10">규칙 준수·상호 존중</text>
        <text x="210" y="104" text-anchor="middle" fill="#14532d" font-size="10">수분 보충·안전 간격</text>
        <rect x="288" y="20" width="118" height="130" rx="8" fill="#e0f2fe" stroke="#0ea5e9" stroke-width="2"/>
        <text x="347" y="58" text-anchor="middle" fill="#075985" font-size="12" font-weight="800">정리운동</text>
        <text x="347" y="84" text-anchor="middle" fill="#0c4a6e" font-size="10">현기증 예방·회복</text>
        <text x="347" y="104" text-anchor="middle" fill="#0c4a6e" font-size="10">정적 스트레칭</text>
      </svg>`;
  }
}
