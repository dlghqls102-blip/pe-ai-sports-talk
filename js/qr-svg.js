/**
 * 순수 클라이언트 사이드 ISO/IEC 18004 호환 QR 코드 SVG 생성기 (Byte Mode, ECC Level L)
 * 외부 QR API로 URL이나 데이터를 전송하지 않고 100% 브라우저 내부에서 즉시 생성합니다.
 */

const CAPACITIES_L = [0, 17, 32, 53, 78, 106, 134, 154, 192];
const EC_CODEWORDS_L = [0, 7, 10, 15, 20, 26, 18, 20, 24]; //6번부터 2블록이지만 수업용 URL(~100자)은 버전 1~5 단일 블록으로 완벽 커버!
const ALIGNMENT_POS = [[], [], [6, 18], [6, 22], [6, 26], [6, 30]];

// GF(256) 지수/로그 테이블 생성
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function reedSolomonRemainder(data, ecCount) {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], GF_EXP[i]);
    }
    gen = next;
  }
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

export function generateQRCodeSVG(text, size = 200) {
  let normalized = String(text || 'https://example.com').trim();
  // 한글 도메인·경로가 포함된 웹 주소는 카메라 호환을 위해 표준 URI 인코딩 적용
  if (/^https?:\/\//i.test(normalized) && /[^\x00-\x7F]/.test(normalized)) {
    try { normalized = encodeURI(normalized); } catch (_) { /* 원본 유지 */ }
  }
  const bytes = new TextEncoder().encode(normalized);
  if (bytes.length > CAPACITIES_L[5]) {
    return `<div class="rule-box" style="max-width:260px;margin:0 auto;font-size:0.84rem;">입력한 주소가 너무 깁니다(${bytes.length}바이트 / 최대 ${CAPACITIES_L[5]}바이트). 짧은 기본 도메인 주소를 입력해 주세요.</div>`;
  }
  let version = 1;
  while (version <= 5 && bytes.length > CAPACITIES_L[version]) version++;

  const totalDataBytes = CAPACITIES_L[version] + 2; // 모드+길이 오버헤드 포함 총 데이터 코드워드: V1=19, V2=34, V3=55, V4=80, V5=108
  const dataCodewordsByVer = [0, 19, 34, 55, 80, 108];
  const dataCapacity = dataCodewordsByVer[version];
  const ecCount = EC_CODEWORDS_L[version];

  // 비트 스트림 작성: Byte mode (0100) + 8-bit length + payload + terminator
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < dataCapacity * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    codewords.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < dataCapacity) {
    codewords.push(padBytes[padIdx++ % 2]);
  }

  const ecBytes = reedSolomonRemainder(codewords, ecCount);
  const allCodewords = [...codewords, ...ecBytes];

  const dim = 17 + version * 4;
  const matrix = Array.from({ length: dim }, () => new Array(dim).fill(null));
  const reserved = Array.from({ length: dim }, () => new Array(dim).fill(false));

  const setModule = (r, c, dark) => {
    if (r >= 0 && r < dim && c >= 0 && c < dim) {
      matrix[r][c] = !!dark;
      reserved[r][c] = true;
    }
  };

  // 파인더 패턴 3곳 + 세퍼레이터
  const placeFinder = (row, col) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(row + r, col + c, inOuter && (onBorder || inInner));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, dim - 7);
  placeFinder(dim - 7, 0);

  // 얼라인먼트 패턴 (V2~V5)
  const aligns = ALIGNMENT_POS[version];
  for (const ar of aligns) {
    for (const ac of aligns) {
      if (reserved[ar][ac]) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          setModule(ar + r, ac + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
        }
      }
    }
  }

  // 타이밍 패턴
  for (let i = 8; i < dim - 8; i++) {
    if (!reserved[6][i]) setModule(6, i, i % 2 === 0);
    if (!reserved[i][6]) setModule(i, 6, i % 2 === 0);
  }
  setModule(dim - 8, 8, true); // 다크 모듈

  // 포맷 정보 영역 예약
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][dim - 1 - i] = true;
    reserved[dim - 1 - i][8] = true;
  }

  // 지그재그 데이터 배치 + 마스크 0 ((r + c) % 2 === 0)
  const fullBits = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) fullBits.push((cw >> i) & 1);
  }
  let bitIdx = 0;
  let upward = true;
  for (let col = dim - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < dim; step++) {
      const row = upward ? dim - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[row][c]) {
          const bit = bitIdx < fullBits.length ? fullBits[bitIdx++] : 0;
          const masked = ((row + c) % 2 === 0) ? (bit ^ 1) : bit;
          matrix[row][c] = !!masked;
        }
      }
    }
    upward = !upward;
  }

  // 포맷 비트 기록: ECC Level L (01) + Mask 0 (000) => BCH 마스킹 결과 0x77c4 (111011111000100)
  const formatBits = 0x77c4;
  const fBit = (i) => ((formatBits >> i) & 1) === 1;
  const aroundTopLeft = [
    [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],
    [7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]
  ];
  for (let i = 0; i < 15; i++) {
    const [r, c] = aroundTopLeft[i];
    matrix[r][c] = fBit(14 - i);
  }
  for (let i = 0; i < 7; i++) matrix[dim - 1 - i][8] = fBit(14 - i);
  for (let i = 7; i < 15; i++) matrix[8][dim - 15 + i] = fBit(14 - i);

  // SVG 렌더링
  const margin = 3;
  const viewSize = dim + margin * 2;
  let paths = '';
  for (let r = 0; r < dim; r++) {
    for (let c = 0; c < dim; c++) {
      if (matrix[r][c]) {
        paths += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="접속용 QR 코드">
    <rect width="${viewSize}" height="${viewSize}" fill="#ffffff" rx="1.5"/>
    <path d="${paths}" fill="#0f172a"/>
  </svg>`;
}
