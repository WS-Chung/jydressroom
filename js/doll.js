/*
  옷 입히기 그림 (그림 파일 없이 SVG로 바로 그려요)
  - 정연이 한 사람을 같은 자리(viewBox 0 -20 200 400)에 겹겹이 그려서, 옷을 고르면 그 위에 '입혀져요'
    겹 순서: 뒷머리 → 몸 → (속옷) → 신발 → 바지·치마 → 윗옷 → 원피스 → 손 → 얼굴 → 앞머리 → 모자
  - 화풍: 2D 옷 입히기 놀이 일러스트 (뽀얀 살, 가는 갈색 테두리, 크고 반짝이는 눈, 윤기 줄이 흐르는 풍성한 머리, 긴 다리)
    정연이 얼굴은 따로(kidHead): 볼이 둥근 아이 얼굴, 크고 둥근 갈색 눈, 점 코, 활짝 웃는 입. 엄마·정우·아빠는 갸름한 얼굴형(턱 끝은 둥글게)
    엄마: 파란 눈, 분홍 입술. 남자: 날렵한 청회색 눈, 갈래 머리
    어른은 아이와 같은 머리 그림을 쓰고 눈 크기·입술 색·키만 달라요. 머리는 HEAD_T로 작게, 다리는 LEG_EXT·LEG_K로 길게
    · 모든 옷감은 cloth()로 그려요: 바탕(색·무늬) → 둥근 입체 명암 → (비단 광택·뜨개 결) → 같은 색의 진한 테두리
    · 그림자는 검정 대신 자줏빛(SHADE)을 옅게 얹어서 색이 탁해지지 않게
  - 윗옷은 허리까지만 와요(TOP_HEM). 바지·치마의 캐릭터 그림은 그 아래에 그려서 어떤 윗옷을 입어도 가려지지 않아요
  - 옷 모양·색·무늬는 js/data/items.js의 값으로 정해요 (shape, color, pattern, motif …)
  - 캐릭터 그림(마이멜로디·쿠로미·하츄핑·먼작귀 햄스터)은 집에서 쓰려고 단순하게 흉내 낸 그림이에요

  window.Doll
    .figure(outfit, opts)   정연이 (outfit: { dress, top, bottom, shoes, hat, hair, hairColor })
    .thumb(item)            가게·옷장 칸에 보이는 옷 그림
    .hairThumb(hair, color) 머리 모양 그림
    .family(who, opts)      가족 (dad 아빠 · mom 엄마 · twin 정우)이 선물 옷을 입은 모습 (opts.alt면 새 색깔 옷)
    .giftThumb(gift)        가족 선물 옷 그림
*/
(function () {
  "use strict";

  const SKIN = "#ffe2cf";
  const SKIN_L = "#c4836c"; // 살 테두리 (가는 갈색)
  const SKIN_D = "#cb8a74"; // 살 위의 가는 선 (코·손가락·무릎)
  const SHADE = "#4b1d4e";  // 옷·머리 그림자 (자줏빛)
  const ALL = [...(window.ITEMS || []), ...(window.BASE || [])];
  const byId = Object.fromEntries(ALL.map((i) => [i.id, i]));
  const HAIR_COLOR = Object.fromEntries((window.HAIR_COLORS || []).map((h) => [h.id, h.color]));
  const RAINBOW = ["#ff8a80", "#ffcc80", "#fff59d", "#a5d6a7", "#90caf9", "#ce93d8"];
  const resolve = (x) => (typeof x === "string" ? byId[x] : x) || null;

  // ───────── 색 도우미 ─────────
  const rgb = (h) => {
    h = h.replace("#", "");
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const dark = (c, t = 0.3) => mix(c, "#3b2333", t);
  const light = (c, t = 0.5) => mix(c, "#ffffff", t);
  const lum = (c) => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const edge = (c) => (lum(c) > 0.93 ? "#cab9cd" : dark(c, 0.36)); // 옷 테두리: 같은 색의 진한 톤 (흰 옷은 연보라 회색)
  const f1 = (n) => +n.toFixed(1);

  // ───────── SVG 조각 ─────────
  const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
  const line = (d, color, w = 1.4, op = 1, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ""}${extra}/>`;
  const stitch = (d, color = "#ffffff", op = 0.85) => line(d, color, 0.85, op, ` stroke-dasharray="2.4 2"`); // 박음선
  const crease = (d, op = 0.22, w = 1.5) => line(d, SHADE, w, op);        // 주름 그림자
  const glint = (d, op = 0.55, w = 1.8) => line(d, "#ffffff", w, op);     // 윤기
  const wedge = (d, op = 0.12) => path(d, SHADE, ` opacity="${op}"`);     // 접힌 면
  const both = (s) => s + `<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`; // 왼쪽을 그리면 오른쪽도 (가운데 x=100)

  // 한 번 그릴 때마다 무늬·명암 id가 겹치지 않게 (한 화면에 그림이 여러 장)
  let seq = 0;
  const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? "" : ` stop-opacity="${a}"`}/>`).join("");
  class Paint {
    constructor() { this.id = "dl" + (++seq).toString(36); this.defs = []; this.made = {}; this.n = 0; }
    fill(it, base) {
      base = base || it.color;
      if (!it.pattern) return base;
      const id = `${this.id}p${++this.n}`;
      this.defs.push(pattern(id, it.pattern, base, it.pc || "#ffffff"));
      return `url(#${id})`;
    }
    def(key, make) {
      const id = `${this.id}-${key}`;
      if (!this.made[key]) { this.made[key] = true; this.defs.push(make(id)); }
      return `url(#${id})`;
    }
    linear(key, list, x2 = 0, y2 = 1) { return this.def(key, (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`); }
    radial(key, list, cx = 0.5, cy = 0.5, r = 0.5) { return this.def(key, (id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`); }
    // 옷감 명암: 가로(둥근 몸), 세로(위는 밝게 아래는 살짝 어둡게), 비스듬한 비단 광택
    side() { return this.linear("side", [[0, SHADE, 0.22], [0.2, SHADE, 0.04], [0.37, "#ffffff", 0.18], [0.56, "#ffffff", 0], [0.8, SHADE, 0.05], [1, SHADE, 0.2]], 1, 0); }
    drop() { return this.linear("drop", [[0, "#ffffff", 0.22], [0.4, "#ffffff", 0], [0.72, SHADE, 0], [1, SHADE, 0.14]]); }
    gloss() { return this.linear("gloss", [[0, "#ffffff", 0], [0.3, "#ffffff", 0.34], [0.44, "#ffffff", 0.02], [0.62, "#ffffff", 0.2], [0.76, "#ffffff", 0]], 1, 1); }
    knit() { return this.def("knit", (id) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="5" height="4"><path d="M .4 .4 L 2.5 3 L 4.6 .4" fill="none" stroke="${SHADE}" stroke-width=".7" opacity=".45"/><path d="M .4 1.6 L 2.5 4.2" fill="none" stroke="#ffffff" stroke-width=".6" opacity=".7"/></pattern>`); }
    rib() { return this.def("rib", (id) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="3.2" height="8"><rect width="1.1" height="8" fill="${SHADE}" opacity=".28"/><rect x="1.4" width=".8" height="8" fill="#ffffff" opacity=".35"/></pattern>`); }
    weave() { return this.def("weave", (id) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><path d="M0 1.5 H3.5 M3.5 5 H7 M1.5 3.5 V7 M5 0 V3.5" stroke="${SHADE}" stroke-width=".9" opacity=".3"/><path d="M0 2.8 H3.5 M3.5 6.3 H7" stroke="#ffffff" stroke-width=".7" opacity=".55"/></pattern>`); }
    gold() { return this.linear("gold", [[0, "#fff6c4"], [0.32, "#ffd95a"], [0.68, "#e5a41b"], [1, "#ffe58c"]]); }
    // 살
    face() { return this.radial("face", [[0, "#fffaf6"], [0.62, "#ffede2"], [1, "#f7cdb9"]], 0.46, 0.38, 0.68); }
    limb() { return this.linear("limb", [[0, "#f6c8b3"], [0.34, "#fff2ea"], [0.64, "#ffeade"], [1, "#f3c2ac"]], 1, 0); }
    blush() { return this.radial("blush", [[0, "#ff7eae", 0.56], [0.55, "#ff95bd", 0.32], [1, "#ffa6c6", 0]]); }
    irisK() { return this.linear("irisK", [[0, "#150804"], [0.34, "#2d140b"], [0.6, "#5e301a"], [0.82, "#9e633a"], [1, "#d8a472"]]); }
    irisM() { return this.linear("irisM", [[0, "#141d28"], [0.45, "#354b61"], [0.76, "#718fa8"], [1, "#cbdfea"]]); }
    iris() { return this.linear("iris", [[0, "#080c30"], [0.4, "#142e78"], [0.72, "#2f6fd6"], [1, "#a9dcff"]]); }
    hair(c) { return this.linear("hair" + c.slice(1), [[0, dark(c, 0.08)], [0.28, c], [0.5, light(c, 0.12)], [0.74, c], [1, dark(c, 0.2)]]); }
  }

  // 옷감 한 조각
  function cloth(p, d, fill, color, o = {}) {
    let s = path(d, fill) + path(d, p.side()) + path(d, p.drop());
    if (o.gloss) s += path(d, p.gloss());
    if (o.knit) s += path(d, p.knit(), ` opacity="${o.knit}"`);
    if (o.rib) s += path(d, p.rib());
    if (o.weave) s += path(d, p.weave());
    s += line(d, o.edge || edge(color), o.w || 1.4);
    return o.op ? `<g opacity="${o.op}">${s}</g>` : s;
  }

  // ───────── 작은 그림 ─────────
  function heart(cx, cy, s, fill, lineCol) {
    return `<path d="M ${f1(cx)} ${f1(cy + s)} C ${f1(cx - s * 1.9)} ${f1(cy - s * 0.1)} ${f1(cx - s * 0.9)} ${f1(cy - s * 1.6)} ${f1(cx)} ${f1(cy - s * 0.45)} C ${f1(cx + s * 0.9)} ${f1(cy - s * 1.6)} ${f1(cx + s * 1.9)} ${f1(cy - s * 0.1)} ${f1(cx)} ${f1(cy + s)} Z" fill="${fill}"${lineCol ? ` stroke="${lineCol}" stroke-width="1.3" stroke-linejoin="round"` : ""}/>`;
  }
  function star(cx, cy, r, fill, lineCol) {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.47 : r;
      pts.push(`${f1(cx + rr * Math.cos(a))},${f1(cy + rr * Math.sin(a))}`);
    }
    return `<polygon points="${pts.join(" ")}" fill="${fill}"${lineCol ? ` stroke="${lineCol}" stroke-width="1.2" stroke-linejoin="round"` : ""}/>`;
  }
  // 네 갈래 반짝임
  const twinkle = (x, y, r, color = "#ffffff", op = 1) => `<path d="M ${x} ${f1(y - r)} Q ${x} ${y} ${f1(x + r)} ${y} Q ${x} ${y} ${x} ${f1(y + r)} Q ${x} ${y} ${f1(x - r)} ${y} Q ${x} ${y} ${x} ${f1(y - r)} Z" fill="${color}"${op < 1 ? ` opacity="${op}"` : ""}/>`;
  function flower(cx, cy, fill, s = 1, mid = "#ffd54f") {
    let o = "";
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
      o += `<circle cx="${f1(cx + 2.9 * s * Math.cos(a))}" cy="${f1(cy + 2.9 * s * Math.sin(a))}" r="${f1(2.5 * s)}" fill="${fill}"/>`;
    }
    return o + `<circle cx="${cx}" cy="${cy}" r="${f1(1.8 * s)}" fill="${mid}"/><circle cx="${f1(cx - 0.5 * s)}" cy="${f1(cy - 0.6 * s)}" r="${f1(0.65 * s)}" fill="#ffffff" opacity=".8"/>`;
  }
  const leaf = (x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M 0 0 C 2 -3.4 6.4 -3.4 8.6 0 C 6.4 3.4 2 3.4 0 0 Z" fill="#7cc47f"/><path d="M 1 0 L 7 0" stroke="#4f9a57" stroke-width=".6"/></g>`;
  function berry(cx, cy, s = 1) {
    return `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M -5 -2 Q -6 6 0 9 Q 6 6 5 -2 Q 0 -5 -5 -2 Z" fill="#e53935"/><path d="M 1 -2.6 Q 5.4 -2 4.6 2 Q 3.4 6 .4 8.2 Q 3 3 1 -2.6 Z" fill="#b71c2c" opacity=".55"/><path d="M -4.5 -3 L -1.5 -1 L 0 -5 L 1.5 -1 L 4.5 -3 L 2.5 0 L -2.5 0 Z" fill="#43a047"/><circle cx="-2" cy="2" r=".7" fill="#ffe082"/><circle cx="2" cy="3" r=".7" fill="#ffe082"/><circle cx="0" cy="6" r=".7" fill="#ffe082"/><ellipse cx="-3" cy="0.4" rx="1" ry="1.5" fill="#ffffff" opacity=".6"/></g>`;
  }
  // 새틴 리본
  function bow(x, y, color, s = 1) {
    const L = edge(color), D = dark(color, 0.2), H = light(color, 0.65);
    const half = path("M -1.4 1.6 C -3.6 5.4 -5.6 9 -8.6 12.4 L -5.4 11.8 L -4.4 15 C -2.8 10.4 -1 6 1.4 2.2 Z", color, ` stroke="${L}" stroke-width="1" stroke-linejoin="round"`)
      + path("M 0 -.6 C -3.8 -5.2 -9 -9.2 -12.2 -6.8 C -14.8 -4 -14.8 4 -12.2 6.8 C -9 9.2 -3.8 5.2 0 .6 Z", color, ` stroke="${L}" stroke-width="1.2" stroke-linejoin="round"`)
      + path("M -1.8 -.6 C -5 -2.8 -8.4 -2.8 -11 -1.2 C -9 1.4 -5.4 2.2 -1.8 .8 Z", D, ` opacity=".55"`)
      + line("M -11.4 -4.6 C -9 -6.2 -6 -5 -3.6 -2.8", H, 1.4, 0.9);
    return `<g transform="translate(${x} ${y}) scale(${s})">${half}<g transform="scale(-1 1)">${half}</g><rect x="-3.2" y="-3.6" width="6.4" height="7.2" rx="2.6" fill="${color}" stroke="${L}" stroke-width="1.1"/><path d="M -1.6 -2.2 Q 0 -2.9 1.4 -2.3" stroke="${H}" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>`;
  }
  // 머리 방울
  const tie = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#ff6b9a" stroke="#cf4774" stroke-width="1.2"/><path d="M ${x - 3.4} ${y + 1.8} Q ${x} ${y + 4.8} ${x + 3.4} ${y + 1.8}" stroke="#b92f63" stroke-width="1.2" fill="none" opacity=".6"/><circle cx="${x - 1.6}" cy="${y - 1.7}" r="1.6" fill="#ffffff" opacity=".9"/>`;
  // 단추·진주
  const button = (x, y, r, c = "#ffffff") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${edge(c)}" stroke-width=".85"/><path d="M ${f1(x - r * 0.62)} ${f1(y + r * 0.3)} Q ${x} ${f1(y + r)} ${f1(x + r * 0.62)} ${f1(y + r * 0.3)}" fill="none" stroke="${SHADE}" stroke-width=".7" opacity=".35"/><circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.34)}" r="${f1(r * 0.36)}" fill="#ffffff"/>`;
  // 보석
  const gem = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width=".9"/><path d="M ${f1(x - r * 0.72)} ${y} L ${x} ${f1(y - r * 0.72)} L ${f1(x + r * 0.72)} ${y} L ${x} ${f1(y + r * 0.72)} Z" fill="${light(c, 0.45)}" opacity=".75"/><circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.36)}" r="${f1(r * 0.28)}" fill="#ffffff"/>`;

  function pattern(id, kind, bg, fg) {
    const open = (w, h) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>`;
    const dot = (x, y) => `<circle cx="${x}" cy="${y + 0.6}" r="2.5" fill="${SHADE}" opacity=".14"/><circle cx="${x}" cy="${y}" r="2.35" fill="${fg}"/><circle cx="${x - 0.7}" cy="${y - 0.7}" r=".7" fill="#ffffff" opacity=".85"/>`;
    const bloom = (x, y, s) => leaf(x + 1, y + 2, 28, s * 0.8) + leaf(x - 1, y + 1, 196, s * 0.65) + flower(x, y, fg, s);
    let s;
    switch (kind) {
      case "dots": s = open(14, 14) + dot(3.5, 3.5) + dot(10.5, 10.5); break;
      case "stripes": s = open(12, 12) + `<rect width="12" height="5" fill="${fg}"/><rect y="5" width="12" height=".7" fill="${SHADE}" opacity=".16"/><rect y="8.2" width="12" height=".7" fill="${fg}" opacity=".65"/>`; break;
      case "gingham": s = open(12, 12) + `<rect width="6" height="12" fill="${fg}" opacity=".42"/><rect width="12" height="6" fill="${fg}" opacity=".42"/><rect width="6" height="6" fill="${fg}" opacity=".22"/><path d="M3 0V12 M0 3H12 M9 0V12 M0 9H12" stroke="#ffffff" stroke-width=".4" opacity=".45"/>`; break;
      case "flowers": s = open(28, 28) + bloom(8, 8, 0.92) + bloom(21, 21, 0.76) + `<circle cx="22" cy="6" r="1" fill="${fg}" opacity=".8"/><circle cx="6" cy="21" r="1.2" fill="${fg}" opacity=".7"/>`; break;
      case "hearts": s = open(18, 18) + heart(5, 5, 2.7, fg) + heart(14, 14, 2.7, fg) + `<circle cx="4" cy="3.8" r=".6" fill="#ff8fbd"/><circle cx="13" cy="12.8" r=".6" fill="#ff8fbd"/><circle cx="14" cy="4" r=".7" fill="${fg}" opacity=".7"/>`; break;
      case "stars": s = open(22, 22) + star(6, 6, 3.6, fg) + star(16, 16, 2.7, fg) + twinkle(17, 4.5, 1.6, "#ffffff", 0.85) + `<circle cx="4.5" cy="17" r=".7" fill="${fg}" opacity=".8"/>`; break;
      case "berries": s = open(26, 26) + leaf(11, 13, 30, 0.5) + berry(8, 9, 0.9) + berry(20, 21, 0.75) + flower(21, 6, "#ffd1dc", 0.45) + flower(6, 21, "#ffd1dc", 0.38); break;
      case "rainbow": s = open(10, 42) + RAINBOW.map((c, k) => `<rect y="${k * 7}" width="10" height="7" fill="${c}"/><rect y="${k * 7}" width="10" height=".7" fill="#ffffff" opacity=".75"/>`).join(""); break;
      case "sparkle": s = open(28, 28) + twinkle(7, 8, 4, fg) + `<circle cx="20" cy="18" r="1.2" fill="${fg}"/><circle cx="23" cy="5" r=".9" fill="${fg}"/><circle cx="4" cy="19" r=".7" fill="${fg}" opacity=".7"/>` + twinkle(13, 22, 2.8, fg, 0.9) + twinkle(22, 25, 1.8, fg, 0.7); break;
      case "denim": s = open(6, 6) + `<path d="M0 6 L6 0 M-1 1 L1 -1 M5 7 L7 5" stroke="${fg}" stroke-width=".9" opacity=".3"/><path d="M0 3 L3 0 M3 6 L6 3" stroke="${SHADE}" stroke-width=".7" opacity=".22"/><circle cx="4.5" cy="4.5" r=".5" fill="${fg}" opacity=".35"/>`; break;
      case "quilt": s = open(12, 12) + `<path d="M0 12 L12 0" stroke="${fg}" stroke-width=".7" opacity=".3"/><circle cx="3" cy="3" r=".6" fill="#ffffff" opacity=".35"/>`; break;
      default: s = open(10, 10);
    }
    return s + "</pattern>";
  }

  // 옷에 그리는 그림 (가운데 0,0 · 크기 약 지름 26)
  const MOTIFS = {
    heart: () => heart(0, 0, 8.4, "#ff6b9a", "#c93f72") + `<path d="M -7.4 -4 C -6.4 -7 -3.4 -7.6 -2 -5.8" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/>` + `<g opacity=".8">${heart(0, 0, 5.4, "none", "#ffffff").replace('stroke-width="1.3"', 'stroke-width=".7" stroke-dasharray="1.8 1.6"')}</g>`,
    star: () => star(0, 0, 11.4, "#ffd95a", "#cf9417") + star(0, 0.4, 6.4, "#fff2ae") + twinkle(-3.4, -3.4, 2.8),
    berry: () => berry(0, -1, 1.85),
    flower: () => leaf(3, 5, 35, 1.1) + leaf(-3, 5, 148, 1.1) + flower(0, 0, "#ff8fab", 2.1, "#ffd54f") + flower(0, 0, "#ffc2d2", 1.05, "#ffd54f"),
    chick: () => `<path d="M -1 -10 Q 0 -15 3 -11" stroke="#d99a00" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle r="10.2" fill="#ffd54f" stroke="#d99a00" stroke-width="1.2"/><path d="M 4 -8.6 C 10 -4 9 6 1 9.6 C 6 4 7 -3 4 -8.6 Z" fill="#f0b400" opacity=".45"/><ellipse cx="-4" cy="-6" rx="3" ry="1.8" fill="#fff6c2"/><circle cx="-3.5" cy="-1.8" r="1.7" fill="#2f2230"/><circle cx="3.5" cy="-1.8" r="1.7" fill="#2f2230"/><circle cx="-3" cy="-2.4" r=".6" fill="#fff"/><circle cx="4" cy="-2.4" r=".6" fill="#fff"/><path d="M -2.5 1.6 Q 0 .6 2.5 1.6 L 0 4.8 Z" fill="#ff8a00"/><ellipse cx="-6.4" cy="2.6" rx="1.9" ry="1.2" fill="#ff7f8a" opacity=".65"/><ellipse cx="6.4" cy="2.6" rx="1.9" ry="1.2" fill="#ff7f8a" opacity=".65"/>`,
    bear: () => `<circle cx="-8" cy="-8" r="4.6" fill="#a1673f" stroke="#7a4a2a" stroke-width=".9"/><circle cx="8" cy="-8" r="4.6" fill="#a1673f" stroke="#7a4a2a" stroke-width=".9"/><circle cx="-8" cy="-8" r="2.1" fill="#e8b9a0"/><circle cx="8" cy="-8" r="2.1" fill="#e8b9a0"/><circle r="10.6" fill="#ad7248" stroke="#7a4a2a" stroke-width="1"/><ellipse cx="-3.6" cy="-6.4" rx="3.4" ry="1.8" fill="#c8906a" opacity=".8"/><ellipse cy="3.2" rx="5.2" ry="4.1" fill="#f8ead6"/><circle cx="-4" cy="-1.8" r="1.6" fill="#2f2230"/><circle cx="4" cy="-1.8" r="1.6" fill="#2f2230"/><circle cx="-3.5" cy="-2.4" r=".55" fill="#fff"/><circle cx="4.5" cy="-2.4" r=".55" fill="#fff"/><ellipse cy="1.7" rx="1.9" ry="1.3" fill="#3b2723"/><path d="M -1.8 4.4 Q 0 5.8 1.8 4.4" stroke="#7a4a2a" stroke-width=".8" fill="none"/><ellipse cx="-7" cy="2" rx="1.7" ry="1.1" fill="#ff8a80" opacity=".6"/><ellipse cx="7" cy="2" rx="1.7" ry="1.1" fill="#ff8a80" opacity=".6"/>`,
    robot: () => `<line x1="0" y1="-14" x2="0" y2="-9" stroke="#90a4ae" stroke-width="1.6"/><circle cy="-15" r="2.4" fill="#ff5252"/><circle cx="-.7" cy="-15.7" r=".8" fill="#fff"/><rect x="-14" y="-4" width="3.4" height="7.4" rx="1.2" fill="#90a4ae"/><rect x="10.6" y="-4" width="3.4" height="7.4" rx="1.2" fill="#90a4ae"/><rect x="-11" y="-9" width="22" height="17.4" rx="4.6" fill="#e7eef2" stroke="#6d838f" stroke-width="1.2"/><path d="M -8.6 -6.6 Q 0 -8.4 8.6 -6.6" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="-5" cy="-1.4" r="3.2" fill="#4fc3f7" stroke="#0277bd" stroke-width="1"/><circle cx="5" cy="-1.4" r="3.2" fill="#4fc3f7" stroke="#0277bd" stroke-width="1"/><circle cx="-4" cy="-2.5" r="1" fill="#fff"/><circle cx="6" cy="-2.5" r="1" fill="#fff"/><rect x="-5" y="3.6" width="10" height="2.6" rx="1.2" fill="#78909c"/><path d="M -2.4 3.8 V 6 M .2 3.8 V 6 M 2.8 3.8 V 6" stroke="#e7eef2" stroke-width=".6"/>`,
    // 자동차: 정우가 두 번째 사진부터 입는 점퍼의 그림
    car: () => `<g class="motif-car"><path d="M -13.6 4.6 L -13.6 -.6 Q -13.6 -3.4 -10.8 -3.8 L -7.8 -4.2 L -4.6 -10 Q -3.8 -11.4 -2 -11.4 L 5.4 -11.4 Q 7.2 -11.4 8.2 -10 L 11.6 -4.6 Q 14.4 -4 14.4 -1.2 L 14.4 4.6 Q 14.4 6.4 12.6 6.4 L -11.8 6.4 Q -13.6 6.4 -13.6 4.6 Z" fill="#ef5350" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/><path d="M -5.6 -4.6 L -3 -9.2 L .4 -9.2 L .4 -4.6 Z M 2.4 -4.6 L 2.4 -9.2 L 5.8 -9.2 L 8.8 -4.6 Z" fill="#b3e5fc" stroke="#a32a2a" stroke-width=".7" stroke-linejoin="round"/><path d="M -10.8 -1.8 Q 0 -3.2 11 -1.8" stroke="#ffffff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".75"/><circle cx="12.4" cy="1.4" r="1.6" fill="#fff59d"/><rect x="-13" y=".4" width="2.2" height="2.6" rx="1" fill="#ffcc80"/>${[-6.8, 7.8].map((x) => `<circle cx="${x}" cy="6.6" r="4.4" fill="#37474f" stroke="#ffffff" stroke-width="1.3"/><circle cx="${x}" cy="6.6" r="1.7" fill="#cfd8dc"/>`).join("")}</g>`,
    melody: () => {
      const P = "#f59ec2", L = "#d97aa2";
      return `<ellipse cx="-7.5" cy="-15" rx="5" ry="11" transform="rotate(-16 -7.5 -15)" fill="${P}" stroke="${L}" stroke-width="1.2"/><ellipse cx="7.5" cy="-15" rx="5" ry="11" transform="rotate(16 7.5 -15)" fill="${P}" stroke="${L}" stroke-width="1.2"/><circle r="12.5" fill="${P}" stroke="${L}" stroke-width="1.2"/><ellipse cy="3" rx="10" ry="8" fill="#fff"/><ellipse cx="-4" cy="2" rx="1.2" ry="1.8" fill="#2b2b2b"/><ellipse cx="4" cy="2" rx="1.2" ry="1.8" fill="#2b2b2b"/><ellipse cy="5" rx="1.5" ry="1" fill="#ffd54f"/>${flower(11, -23, "#ff6fa8", 0.9, "#ffe082")}`;
    },
    kuromi: () => {
      const B = "#2f2a3a", E = "#f7a1c4";
      return `<path d="M -10 -6 Q -16 -18 -21 -24 Q -10 -20 -2 -11 Z" fill="${B}" stroke="${E}" stroke-width="1"/><path d="M 10 -6 Q 16 -18 21 -24 Q 10 -20 2 -11 Z" fill="${B}" stroke="${E}" stroke-width="1"/><circle r="12.5" fill="${B}" stroke="${E}" stroke-width="1"/><ellipse cy="3.5" rx="9.5" ry="7.5" fill="#fff"/><circle cy="-7" r="3.2" fill="${E}"/><circle cx="-1.1" cy="-7.4" r=".7" fill="${B}"/><circle cx="1.1" cy="-7.4" r=".7" fill="${B}"/><ellipse cx="-3.8" cy="2.5" rx="1.2" ry="1.7" fill="${B}"/><ellipse cx="3.8" cy="2.5" rx="1.2" ry="1.7" fill="${B}"/><ellipse cy="5.2" rx="1.1" ry=".8" fill="${E}"/><path d="M -1.8 7 Q 0 8.2 1.8 7" stroke="${B}" stroke-width=".8" fill="none"/>`;
    },
    hachu: () => {
      const P = "#ff8cc6", D = "#ff4f9e";
      return `<ellipse cx="-14" cy="0" rx="6.5" ry="4.5" transform="rotate(-25 -14 0)" fill="#fff" stroke="#ffb3d6" stroke-width="1.2"/><ellipse cx="14" cy="0" rx="6.5" ry="4.5" transform="rotate(25 14 0)" fill="#fff" stroke="#ffb3d6" stroke-width="1.2"/>${heart(0, -14, 5.5, D, "#d93a85")}<circle r="12" fill="${P}" stroke="#e46aa8" stroke-width="1.2"/><ellipse cx="-4.3" cy="0" rx="2.2" ry="2.9" fill="#3a2433"/><ellipse cx="4.3" cy="0" rx="2.2" ry="2.9" fill="#3a2433"/><circle cx="-3.6" cy="-1" r=".8" fill="#fff"/><circle cx="5" cy="-1" r=".8" fill="#fff"/><ellipse cx="-7.5" cy="4" rx="2" ry="1.2" fill="${D}" opacity=".6"/><ellipse cx="7.5" cy="4" rx="2" ry="1.2" fill="${D}" opacity=".6"/><path d="M -2 4.5 Q 0 6.5 2 4.5" stroke="#3a2433" stroke-width=".9" fill="none"/>${heart(0, -7, 1.8, "#fff")}`;
    },
    // 먼작귀 햄스터: 하얀 몸이라 흰 옷에서도 보이게 굵은 테두리
    chiikawa: () => {
      const O = "#4a4a4a";
      return `<circle cx="-9" cy="-9" r="5" fill="#fff" stroke="${O}" stroke-width="1.4"/><circle cx="9" cy="-9" r="5" fill="#fff" stroke="${O}" stroke-width="1.4"/><ellipse cy="1" rx="14" ry="12.5" fill="#fff" stroke="${O}" stroke-width="1.6"/><ellipse cx="-8" cy="4" rx="3.6" ry="2.4" fill="#f9b8cd"/><ellipse cx="8" cy="4" rx="3.6" ry="2.4" fill="#f9b8cd"/><ellipse cx="-5" cy="0" rx="1.5" ry="2" fill="#2b2b2b"/><ellipse cx="5" cy="0" rx="1.5" ry="2" fill="#2b2b2b"/><path d="M -1.6 4.5 Q 0 6 1.6 4.5" stroke="${O}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    },
  };
  // ───────── 진짜 캐릭터 그림 (넣었을 때만) ─────────
  // js/data/items.js의 CHARACTER_IMAGES 주소에 PNG가 있으면 옷 무늬에 그 그림을 쓰고, 없으면 위의 흉내 그림을 써요.
  // 그림은 늦게 불러와지니까, 캐릭터 무늬 자리(g.char-motif)에 표시를 해 두고 불러온 뒤 그 자리만 바꿔 끼워요.
  const CHAR_FILES = window.CHARACTER_IMAGES || {};
  const charImg = {};       // 불러온 그림 주소 (이름 → 주소)
  const CHAR_BOX = 44;      // 그림 상자 (무늬 단위 · 가로세로). 온몸 그림이라 흉내 그림(얼굴, 지름 약 26 + 귀)보다 조금 크게
  const charImage = (name) => `<image class="char-img" href="${charImg[name]}" x="${-CHAR_BOX / 2}" y="${-CHAR_BOX / 2 - 4}" width="${CHAR_BOX}" height="${CHAR_BOX}" preserveAspectRatio="xMidYMid meet"/>`;
  // 캐릭터마다 옷 위의 그림 크기 배율 (없으면 1배). 그림이 크게 느껴지는 캐릭터만 줄여요 (그림 파일·흉내 그림 모두)
  const CHAR_SCALE = { chiikawa: 0.8 };
  const motif = (name, x, y, s) => {
    if (!MOTIFS[name]) return "";
    const isChar = Object.prototype.hasOwnProperty.call(CHAR_FILES, name);
    return `<g transform="translate(${x} ${y}) scale(${+(s * (CHAR_SCALE[name] ?? 1)).toFixed(3)})"${isChar ? ` class="char-motif" data-char="${name}"` : ""}>${charImg[name] ? charImage(name) : MOTIFS[name]()}</g>`;
  };
  function setCharacterImage(name, src) {
    if (!MOTIFS[name] || !src) return;
    charImg[name] = src;
    document.querySelectorAll(`g.char-motif[data-char="${name}"]`).forEach((g) => { g.innerHTML = charImage(name); });
  }
  for (const [name, src] of Object.entries(CHAR_FILES)) {
    if (!src) continue;
    const im = new Image();
    im.onload = () => setCharacterImage(name, src); // 파일이 없으면 조용히 흉내 그림 그대로
    im.src = src;
  }

  // ───────── 몸 (정연이·정우 같은 크기) ─────────
  const LEG_EXT = 16; // 바지·긴 치마의 아랫단은 이만큼 길게 그려 두었고
  const LEG_K = 1.15; // 허리(y 200) 아래를 세로로 한 번 더 늘려 다리를 길게 (캐릭터 그림은 늘리지 않고 자리만 옮겨요)
  const legY = (y) => f1(200 + (y - 200) * LEG_K);
  const legStretch = (s) => `<g transform="translate(0 200) scale(1 ${LEG_K}) translate(0 -200)">${s}</g>`;
  const SHOE_DY = f1(LEG_EXT + 178 * (LEG_K - 1)); // 길어진 다리 끝으로 신발을 내려요 (신발 모양은 그대로)
  const HEAD_T = "translate(100 126) scale(.72) translate(-100 -126)"; // 머리(얼굴·머리카락·모자)는 턱을 기준으로 작게
  const NECK = "M 94.6 114 L 105.4 114 L 106.4 137.4 Q 100 143.6 93.6 137.4 Z";
  const TORSO = "M 91 136.4 C 85 139.4 78 139 74 143 L 71 152 L 75.6 176 C 77.8 188 76 192 76 200 L 74 228 L 126 228 L 124 200 C 124 192 122.2 188 124.4 176 L 129 152 L 126 143 C 122 139 115 139.4 109 136.4 Z";
  const ARM = "M 84 140 C 75 141 70.2 150 68.8 160 C 67 172 64.4 183 62.2 192 C 60.6 197 59.4 201 58.8 207 C 57.8 215 56.8 222 56.4 228.2 L 64.8 230 C 66.2 222 68 214 69.6 207 C 70.6 201 71.8 196 73.2 191.8 C 75.8 183 77.4 176 78.4 169 C 80 160 82.6 154 87 151 Z";
  // 가는 손가락이 보이는 손 (왼손)
  const HAND = "M 58 227.8 C 56.4 232.4 55 237.6 54.8 244 C 54.8 246.2 56.8 246.4 57 244.4 L 57.6 240.4 C 57.4 244.6 57.2 249 57.6 250.6 C 58.2 252.4 60 252 60 250 L 60.4 242 C 60.6 247 60.8 250.6 61.8 251.4 C 63 252 64 250.8 63.8 249.2 L 63.4 242 C 64 244.8 64.8 247.6 65.8 248 C 67 248.2 67.4 246.8 67 245.2 L 65.6 239.6 C 66.6 241 67.8 241.6 68.6 241 C 69.4 240.2 69 238.8 68.4 237.6 C 67 234.6 65.4 231.6 63.8 229.4 Z";
  const LEG = "M 75 222 C 74 246 76.4 268 81.2 288 C 80.8 292 79.8 296 79.6 302 C 78.8 318 81.6 340 84.6 363 L 95 363 C 96.2 340 98 322 97.8 304 C 97.6 296 97 292 97.6 288 C 99.2 272 100 248 100 222 Z";
  const FOOT = "M 84.6 360 C 82 366 81.6 373 87 375.8 C 92 378 98 376 98.2 371 C 98.4 367 97 363 95 360 Z";
  const limb = (p, d) => path(d, p.limb()) + line(d, SKIN_L, 0.95, 0.9);
  function bodyBack(p) {
    const leg = limb(p, FOOT) + limb(p, LEG) + `<ellipse cx="89.6" cy="290.6" rx="4.4" ry="5.4" fill="#ffffff" opacity=".38"/>` + line("M 85.2 297 Q 89.8 299.8 94.2 296.8", SKIN_D, 0.85, 0.45)
      + glint("M 85 306 C 84.6 322 86.6 340 88.4 354", 0.34, 2.8);
    const arm = limb(p, ARM) + line("M 64.4 192 Q 67.6 194 70.8 192.8", SKIN_D, 0.8, 0.45) + glint("M 73.6 158 C 71.2 172 67.2 186 63.8 198", 0.34, 2.6);
    return legStretch(both(leg)) + both(arm) + limb(p, TORSO) + limb(p, NECK)
      + path("M 94.4 120 Q 100 133.6 105.6 120 L 105.8 130 Q 100 138.4 94.2 130 Z", "#d9795f", ` opacity=".24"`); // 턱 밑 그림자
  }
  const hands = (p) => both(`<g transform="translate(60.6 229) scale(1.28 1.06) translate(-60.9 -229)">${limb(p, HAND)}${line("M 57.6 240.4 L 58 235.6 M 60.4 242 L 60.6 236.4 M 63.4 242 L 63 237", SKIN_D, 0.55, 0.5)}</g>`);

  // ───────── 얼굴 ─────────
  // 가족 모두 갸름한 같은 얼굴형 (턱 끝은 둥글게). 남녀·어른은 눈·눈썹·입으로 구분해요
  const FACE = "M 100 36 C 126 36 141.8 55 141.8 82 C 141.8 98 139 109.4 131 119.2 C 121.8 129.8 111 135.8 100 135.8 C 89 135.8 78.2 129.8 69 119.2 C 61 109.4 58.2 98 58.2 82 C 58.2 55 74 36 100 36 Z";
  const EAR = "M 58.4 86.4 C 52.4 83.4 49 89 50.2 95.2 C 51.6 101.2 56.2 103.8 60.2 100.6 Z";
  // 눈 모양 (가운데 0,0). 여자는 크고 둥근 아몬드, 남자는 날렵하게
  const EYE = "M -10.2 -.6 C -8 -7 -2.8 -9 2.2 -8.4 C 7 -7.8 10 -4.2 10.2 .6 C 9.6 6 5.6 8.8 .2 8.8 C -5.4 8.8 -9.2 5.2 -10.2 -.6 Z";
  const EYE_M = "M -9.6 -.8 C -6.8 -5.4 -2 -6.8 2.8 -6.2 C 6.8 -5.5 9.2 -2.8 9.8 .6 C 7.6 4 3.8 5.6 -.4 5.6 C -4.8 5.6 -8 3 -9.6 -.8 Z";
  // 한쪽 눈. side -1 왼쪽 눈 · 1 오른쪽 눈. 흰자·속눈썹은 좌우로 뒤집고, 눈동자의 반짝임은 같은 방향
  function eye(p, side, boy) {
    const shape = boy ? EYE_M : EYE;
    const flip = side > 0 ? ` transform="scale(-1 1)"` : "";
    const ix = side < 0 ? 0.5 : -0.5;
    const clip = p.def((boy ? "eyeM" : "eyeF") + (side < 0 ? "L" : "R"), (id) => `<clipPath id="${id}"><path d="${shape}"${flip}/></clipPath>`);
    const white = `<g${flip}>${path(shape, "#ffffff")}</g>`;
    const ball = (rx, ry, prx, pry, iris, glow) => `<g clip-path="${clip}"><ellipse cx="${ix}" cy=".5" rx="${rx}" ry="${ry}" fill="${iris}" stroke="#101437" stroke-width=".7"/><ellipse cx="${ix}" cy="0" rx="${prx}" ry="${pry}" fill="#0b0c1f"/>`
      + path(`M ${f1(ix - rx * 0.7)} ${f1(ry * 0.4)} Q ${ix} ${f1(ry * 1.14)} ${f1(ix + rx * 0.7)} ${f1(ry * 0.4)} Q ${ix} ${f1(ry * 0.7)} ${f1(ix - rx * 0.7)} ${f1(ry * 0.4)} Z`, glow, ` opacity=".82"`)
      + path(boy ? "M -11 -9 L 11 -9 L 11 -2.6 Q 0 -5.2 -11 -2.2 Z" : "M -12 -11 L 12 -11 L 12 -4.4 Q 0 -7.8 -12 -4 Z", "#26142a", ` opacity=".28"`) + `</g>`;
    if (boy) {
      return white + ball(5.5, 6, 2.3, 2.6, p.irisM(), "#d6ecf7")
        + `<circle cx="${f1(ix + 2)}" cy="-1.8" r="1.55" fill="#ffffff"/><circle cx="${f1(ix - 2.2)}" cy="2.4" r=".7" fill="#ffffff"/>`
        + `<g${flip}>${path("M -10.4 -.8 C -7.4 -6.4 -2.2 -8 3 -7.4 C 7.2 -6.7 9.8 -3.8 10.6 -.2 C 7.8 -4.2 4.2 -5.7 .6 -5.8 C -3.4 -5.9 -7.4 -3.8 -10.4 -.8 Z", "#1c1014")}${line("M -10.2 -1 L -12.6 -2.4", "#1c1014", 1.2)}${line("M -6.6 -9.2 C -1.6 -10.6 3.4 -10 7 -7.6", SKIN_D, 0.8, 0.65)}${line("M -6 4.7 C -3 6.3 1.4 6.3 4.8 5.1", "#8e5447", 0.75, 0.6)}</g>`;
    }
    return white + ball(7.4, 8.6, 3.1, 3.9, p.iris(), "#cdeeff")
      + `<ellipse cx="${f1(ix + 2.9)}" cy="-2.9" rx="2.6" ry="2.9" fill="#ffffff"/><circle cx="${f1(ix - 3.1)}" cy="4" r="1.4" fill="#ffffff"/><circle cx="${f1(ix + 3.9)}" cy="3.4" r=".65" fill="#ffffff"/>`
      + `<g${flip}>${path("M -11.2 -.2 C -9 -7.9 -3 -10.6 2.4 -10 C 7.8 -9.2 10.6 -5.4 11.2 -.2 C 8.6 -5.2 5 -7.6 1 -7.8 C -3.8 -8 -8.2 -5.4 -11.2 -.2 Z", "#1c0e14")}`
      + line("M -10.4 -2.6 L -14.8 -3.6 M -9.2 -5.6 L -13 -8.2 M -6.6 -8 L -8.8 -11.6 M -3.2 -9.6 L -4.1 -12.8", "#1c0e14", 1.2)
      + line("M -7.6 -12.4 C -2 -15 4 -14.4 8.4 -11.4", "#b4715a", 0.85, 0.7)
      + line("M -7.2 6.8 C -3.8 9.8 1.6 10.2 6 7.8", "#7a463c", 0.85, 0.7) + line("M -7 7 L -8.6 9.2 M -4.4 8.7 L -5.3 11", "#7a463c", 0.75, 0.65) + `</g>`;
  }
  const eyes = (p, lx, rx, y, s, boy) => `<g class="doll-eyes"><g transform="translate(${lx} ${y}) scale(${s})">${eye(p, -1, boy)}</g><g transform="translate(${rx} ${y}) scale(${s})">${eye(p, 1, boy)}</g></g>`;
  const browColor = (hairCol) => mix(dark(hairCol, 0.05), "#b46a48", 0.5);
  // 남자의 곧고 진한 눈썹
  const BROW_M = "M 68.8 84 C 73.2 79.4 82 78.2 92.2 82.4 L 91.2 84.8 C 82.6 82 75.6 82.4 69.6 85.6 Z";
  // 코: 여자는 점처럼 작게, 남자는 곧은 콧대
  const NOSE = `<ellipse cx="100" cy="105" rx="2.9" ry="2" fill="#e9a48e" opacity=".5"/>` + line("M 98.4 106 Q 100.2 107.2 102 106", SKIN_D, 0.9, 0.8) + `<circle cx="98.9" cy="103.4" r="1.05" fill="#ffffff" opacity=".85"/>`;
  const NOSE_M = line("M 100.8 96.6 C 101.4 100.6 102.4 103.6 103.4 105.8 C 102.8 107.6 100.8 108 98.6 107.2", SKIN_D, 1, 0.85) + line("M 99 96 L 99.4 103", "#ffffff", 1.4, 0.55);
  // 윤기 나는 작은 분홍 입술 (살짝 웃음)
  const lips = (top, bottom, gap) => path("M 92.6 115.2 C 94.6 112.6 97.4 111.8 98.8 112.9 Q 100 113.8 101.2 112.9 C 102.6 111.8 105.4 112.6 107.4 115.2 C 104.6 116.3 102 116.9 100 116.9 C 98 116.9 95.4 116.3 92.6 115.2 Z", top)
    + path("M 92.8 115.5 C 95.8 117 98 117.6 100 117.6 C 102 117.6 104.2 117 107.2 115.5 C 106 120.4 103.4 122.3 100 122.3 C 96.6 122.3 94 120.4 92.8 115.5 Z", bottom)
    + line("M 92.6 115.2 C 95.8 117.8 104.2 117.8 107.4 115.2", gap, 0.95)
    + `<ellipse cx="102.2" cy="119.7" rx="2.4" ry="1.05" fill="#ffffff" opacity=".9"/><circle cx="96.8" cy="114.1" r=".7" fill="#ffffff" opacity=".75"/>`
    + line("M 91.2 114 L 92.8 115.3 M 108.8 114 L 107.2 115.3", gap, 0.85, 0.8);
  // 남자: 입꼬리가 살짝 올라간 웃음
  const MOUTH_M = line("M 91.8 116.4 C 96 119.4 103.8 119.4 108.8 115", "#a35244", 1.4) + line("M 107.6 113.8 L 109.6 115.6", "#a35244", 0.9, 0.85)
    + path("M 95.6 120 Q 100.4 123.8 105 119.4 Q 100.4 121.2 95.6 120 Z", "#e19c88", ` opacity=".85"`) + `<ellipse cx="101.4" cy="121" rx="1.8" ry=".6" fill="#ffffff" opacity=".6"/>`;
  // ───────── 정연이 얼굴 (어른이 보내 준 그림에 맞춤): 볼이 둥근 아이 얼굴, 크고 둥근 갈색 눈, 점 코, 활짝 웃는 입 ─────────
  const FACE_KID = "M 100 36 C 130 36 146 56 146 86 C 146 96 143.2 102.8 138.4 108.4 C 130.2 119 118.4 126.6 108 130 Q 100 132.8 92 130 C 81.6 126.6 69.8 119 61.6 108.4 C 56.8 102.8 54 96 54 86 C 54 56 70 36 100 36 Z";
  const EAR_KID = "M 57.4 89.4 C 51 85.6 45.2 90 45.6 97.6 C 46 105.6 51.2 111.2 57.8 111.2 C 60.4 111.2 62 109 61.8 106.4 Z";
  // 정연이 눈 (가운데 = 눈동자 가운데, 왼쪽 눈. 바깥 끝이 살짝 올라가게). 화면에 그리는 크기와 기울기 그대로 적어요
  //   너비 약 22 · 눈 높이 약 12 · 안쪽 끝이 아래, 바깥 끝이 위로 8.2도
  const EYE_KID = "M -12.9 -.8 C -10.3 -5.2 -5.1 -7 1.1 -6.1 C 6.6 -5.3 9.3 -2.4 9.4 1 C 8.5 4.7 4.8 6.7 -1 5.8 C -6.6 5 -10.5 2.5 -12.9 -.8 Z";
  function kidEye(p, side) {
    const L = side < 0; // 왼눈
    const flip = L ? "" : ` transform="scale(-1 1)"`;
    const clip = p.def("eyeK" + (L ? "L" : "R"), (id) => `<clipPath id="${id}"><path d="${EYE_KID}"${flip}/></clipPath>`);
    // 눈 기울기를 따라 같이 기운 타원, 하얀 반짝임 점
    const oval = (x, y, rx, ry, look) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${L ? 8.2 : -8.2} ${x} ${y})" ${look}/>`;
    const dot = (x, y, r, op) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="${op}"/>`;
    return `<g${flip}>${path(EYE_KID, "#ffffff")}</g>`
      // 눈동자는 눈 모양에 맞춰 살짝 가로로 둥글게
      + `<g clip-path="${clip}">` + oval(L ? 0.3 : -0.3, 0.2, 7.4, 6.3, `fill="${p.irisK()}" stroke="#1e0c06" stroke-width=".8"`)
      + oval(L ? 0.3 : -0.3, 0.1, 2.95, 2.6, `fill="#100502"`)
      + oval(L ? -0.2 : 0.2, 3.7, 4.3, 1.6, `fill="#ecba88" opacity=".72"`)
      // 윗눈꺼풀 그늘
      + path(L ? "M -13.7 -10.4 L 13.1 -6.6 L 12.3 -1.3 Q -.8 -5.7 -14.6 -4.1 Z" : "M -16 -6.1 L 10.7 -10 L 11.4 -4.7 Q -2.4 -5.2 -15.1 .2 Z", "#2a120c", ` opacity=".3"`) + `</g>`
      // 반짝임: 위쪽 큰 것 + 작은 점들
      + oval(L ? 3.5 : 2.1, L ? -1.9 : -2.7, 2.4, 1.75, `fill="#ffffff"`)
      + dot(L ? 0.3 : -0.7, -1.2, 0.8, 0.9) + dot(L ? -3.1 : -3, L ? 2.2 : 3.1, 0.8, 0.85) + dot(L ? 3.7 : 3.6, L ? 2.6 : 1.6, 0.46, 0.8)
      + `<g${flip}>`
      // 짙은 윗속눈썹 (바깥이 두껍고 뾰족하게) + 바깥 속눈썹 + 아래 선 + 쌍꺼풀
      + path("M -15.2 -.1 C -12.7 -5.7 -6.2 -8.6 1.4 -7.4 C 6.9 -6.5 9.9 -3.6 10.4 .1 C 8.4 -3.2 5.2 -5.2 1 -5.8 C -4.5 -6.6 -9.1 -5 -11.4 -1.8 C -12.1 -.7 -13.5 -.2 -15.2 -.1 Z", "#2c130b")
      + line("M -12 -4.7 L -15 -6.6 M -9.2 -6.6 L -11.1 -8.9 M -5.9 -7.7 L -6.7 -10.1", "#2c130b", 1)
      + line("M -11.3 1.2 C -8.6 4.4 -4.6 6.1 .5 6.6", "#6a3422", 0.82, 0.75) + line("M -10.3 2.4 L -12 3.5 M -7.8 4.4 L -8.9 5.8", "#6a3422", 0.6, 0.65)
      + line("M -8.7 -9.3 C -3.5 -11 4.7 -10 9.3 -6.2", "#c9836a", 0.85, 0.8)
      + `</g>`;
  }
  // 왼눈 가운데(x, y). 오른눈은 x=100에 대칭. 두 눈 안쪽 끝 사이는 약 17
  const KID_EYE = { x: 82.15, y: 91 };
  const kidEyes = (p) => `<g class="doll-eyes">${[-1, 1].map((side) => `<g transform="translate(${side < 0 ? KID_EYE.x : f1(200 - KID_EYE.x)} ${KID_EYE.y})">${kidEye(p, side)}</g>`).join("")}</g>`;
  // 부드럽게 휜 눈썹. 머리 위에도 옅게 한 번 더 그려서 앞머리 사이로 비치게 해요
  const kidBrows = (hairCol, op = 1) => `<g class="kid-brows"${op < 1 ? ` opacity="${op}"` : ""}>${both(`<g transform="translate(83 70.2) scale(.86) translate(-77 -67.6)">${path("M 68.2 69.2 C 72.6 66.2 79.2 65 85.8 66.8 L 85.5 68.1 C 79.2 66.9 73.6 67.7 69.1 70.2 Z", mix(dark(hairCol, 0.05), "#86503a", 0.66))}</g>`)}</g>`;
  function kidHead(p, hairCol) {
    return both(path(EAR_KID, p.face()) + line(EAR_KID, SKIN_L, 0.95, 0.9)
        + `<ellipse cx="53.6" cy="99.6" rx="3.8" ry="6.4" transform="rotate(-18 53.6 99.6)" fill="#ffa99a" opacity=".45"/>` + line("M 56.8 93.6 C 51.8 93 49.8 98 51.6 102.6 C 52.6 105 54.6 106.4 56.6 105.2", "#e0907a", 1.1, 0.85))
      + path(FACE_KID, p.face()) + line(FACE_KID, SKIN_L, 0.95)
      + path("M 55.4 96 C 59 114 80 130.6 100 132 C 120 130.6 141 114 144.6 96 C 138 112 119 126.8 100 127.6 C 81 126.8 62 112 55.4 96 Z", "#eb9880", ` opacity=".13"`)
      // 복숭아빛 볼 + 작은 반짝임
      + `<g clip-path="${p.def("faceK", (id) => `<clipPath id="${id}"><path d="${FACE_KID}"/></clipPath>`)}">` // 볼터치는 얼굴 안에만
      + both(`<ellipse cx="69" cy="111" rx="11" ry="7" fill="${p.radial("blushK", [[0, "#ff948a", 0.56], [0.6, "#ffa498", 0.28], [1, "#ffb2a6", 0]])}"/><circle cx="66.4" cy="108.8" r=".75" fill="#ffffff" opacity=".9"/><circle cx="69.6" cy="107" r=".5" fill="#ffffff" opacity=".85"/>`) + `</g>`
      + kidEyes(p) + kidBrows(hairCol)
      // 점처럼 작은 코
      + `<ellipse cx="100" cy="106.8" rx="1.45" ry="1.15" fill="#e8947e"/><circle cx="99.4" cy="106" r=".55" fill="#ffffff" opacity=".9"/>`
      // 활짝 웃는 산호색 입
      + path("M 90.1 113.1 Q 100 115.1 110.2 112.9 C 108.4 117.5 104.8 119.6 100.2 119.6 C 95.7 119.6 92.1 117.5 90.1 113.1 Z", "#ea7d70")
      + path("M 92.2 113.9 Q 100 115.2 108.2 113.6 L 107.3 115.2 Q 100 116.7 93.2 115.3 Z", "#ffffff")
      + line("M 90.1 113.1 Q 100 115.1 110.2 112.9", "#a4443a", 1.35) + line("M 88.5 111.9 L 90.4 113.3 M 111.8 111.7 L 109.9 113", "#a4443a", 1.1)
      + line("M 96 121.9 Q 100 123 104 121.9", "#efab9a", 1.15, 0.8);
  }

  // ───────── 엄마·남자 얼굴. adult: 어른(눈이 조금 작고 눈썹·입술이 또렷) ─────────
  function head(p, hairCol, boy, adult) {
    if (!boy && !adult) return kidHead(p, hairCol); // 정연이
    const dx = boy ? 19.6 : 20.2, ey = boy ? 95 : 96;
    return both(path(EAR, p.face()) + line(EAR, SKIN_L, 0.95, 0.9) + line("M 57.6 90 C 54 89.8 54.2 95 57 97", SKIN_D, 0.95, 0.75))
      + path(FACE, p.face()) + line(FACE, SKIN_L, 1)
      + path("M 59 96 C 63 116 82 133.6 100 135.4 C 118 133.6 137 116 141 96 C 135 113 118 129.4 100 130.6 C 82 129.4 65 113 59 96 Z", "#e8937c", ` opacity="${boy ? 0.2 : 0.16}"`) // 부드러운 턱선 명암
      + (boy
        ? both(`<ellipse cx="70.6" cy="107" rx="9.4" ry="5.6" fill="${p.blush()}" opacity=".24"/>`)
        : both(`<ellipse cx="71.4" cy="108.6" rx="11" ry="7.2" fill="${p.blush()}" opacity=".75"/>` + line("M 66.4 108 L 69 105.8 M 70.6 108.4 L 73.2 106.2", "#ffffff", 0.9, 0.45)))
      + eyes(p, f1(100 - dx), f1(100 + dx), ey - (adult ? 0.8 : 0), adult ? 0.9 : 1, boy)
      + (boy ? both(path(BROW_M, dark(hairCol, 0.22))) : both(line("M 69 78.4 C 73.4 74.6 81 73.6 89 76.8", browColor(hairCol), 1.5, 0.9)))
      + (boy ? NOSE_M + MOUTH_M : NOSE + `<g transform="translate(100 117) scale(.9) translate(-100 -117)">${lips("#d94b78", "#e86692", "#a4345c")}</g>`);
  }

  const UNDER_TOP = "M 81 142 L 87 141 Q 100 152 113 141 L 119 142 L 126 156 L 124 214 L 76 214 L 74 156 Z";
  const UNDER_BOT = "M 75 204 L 125 204 L 127 238 Q 113 243 101 238 L 100 232 L 99 238 Q 87 243 73 238 Z";
  const underTop = (p) => cloth(p, UNDER_TOP, "#ffffff", "#ffffff") + line("M 87 141.6 Q 100 153 113 141.6", "#f6c9da", 2) + bow(100, 148.4, "#ffc7da", 0.34);
  const underBot = (p) => legStretch(cloth(p, UNDER_BOT, "#ffffff", "#ffffff") + stitch("M 75.4 208.4 L 124.6 208.4", "#f1a9c4") + bow(100, 208, "#ffc7da", 0.34));

  // ───────── 소매·깃 (왼팔 모양. 오른팔은 뒤집어 그려요) ─────────
  const SLEEVE = {
    short: "M 86 137 C 75 137.4 69.4 145 66.8 155 L 63.2 168.4 Q 70.4 174 79.8 171.6 L 82.6 159 C 83.8 154.6 85.6 151.6 88.6 149 Z",
    long: "M 86 137 C 75 137.4 69.4 146 67 157 C 64.8 172 61.4 186 59 198 C 56.8 209 54.4 218 53.4 227 Q 60.4 232.2 68.8 229.6 C 70 219.4 72 210 74.4 200.4 C 77 190 80 180 80.8 171 C 81.8 162 84 154 88.6 149 Z",
    wide: "M 86 134 C 72 135 65.4 146 62.8 157 C 60.4 172 56.4 187 53.8 199 C 51.8 210 49.6 219 49.2 227 Q 59.4 235.4 71.8 230.6 C 73.4 219.4 75.4 210 78 200.4 C 80.6 190 83.8 180 84.6 171 C 85.6 162 87 155 91 149 Z",
    puff: "M 86 137.4 C 76 133.4 62.4 140 61.2 152 C 60.4 161 66 168.2 73.6 167.6 C 79.4 167.2 83.4 163 84.8 157.6 C 87.4 151 88.2 143.6 86 137.4 Z",
  };
  const CUFF = {
    short: "M 64.4 163.8 Q 71.8 169.8 80.8 167.2 L 79.8 171.6 Q 70.4 174 63.2 168.4 Z",
    long: "M 54.4 220 Q 61.8 225 70 222.2 L 68.8 229.6 Q 60.4 232.2 53.4 227 Z",
    wide: "M 49.8 219.2 Q 60 227 73.4 222 L 71.8 230.6 Q 59.4 235.4 49.2 227 Z",
  };
  function sleeves(p, kind, fill, color, o = {}) {
    if (!kind || kind === "none") return "";
    if (kind === "puff") {
      return both(cloth(p, SLEEVE.puff, fill, color, { gloss: true })
        + crease("M 66.6 160 L 69.6 153.6 M 71.8 163.4 L 73 155.6 M 77.4 163 L 76.6 156.4", 0.24, 1.3)
        + glint("M 66.2 149 C 68.6 142.6 74 139.4 80 139", 0.6, 2.4)
        + line("M 63 159.6 Q 71.4 171.2 83 161.4", edge(color), 2.6) + stitch("M 64.6 158.4 Q 72 168 82 160", "#ffffff", 0.75));
    }
    const key = o.wide ? "wide" : kind === "short" ? "short" : "long";
    let s = cloth(p, SLEEVE[key], fill, color, { knit: o.knit });
    if (key === "short") s += glint("M 71.6 149 C 69 154 67.8 158.6 67 163", 0.45, 2) + crease("M 79 160 Q 77 164 73.4 165.6", 0.2);
    else s += glint("M 71.4 150 C 68.4 164 64.6 180 61.2 193", 0.4, 2.4) + crease("M 65.4 188 Q 70.6 192.4 76.2 187.4 M 63.8 196.4 Q 68 198.6 72.6 195.6", 0.22);
    if (o.quilt) s += crease("M 66 158 Q 75 164 86 157 M 60.8 177 Q 70 183.4 82.6 176 M 55.6 197 Q 65 204 78.4 196", 0.34, 1.8) + glint("M 67 162 Q 75 167.4 84 161.6 M 61.4 181.4 Q 70 187 81 180.6 M 56.4 201.4 Q 65 207.4 76.8 200.6", 0.45, 2);
    if (o.cuff) s += cloth(p, CUFF[key], o.cuff, o.cuffColor || color, { rib: true });
    else s += stitch(key === "short" ? "M 65 164.8 Q 71.8 170 80.4 168" : "M 54.8 222.6 Q 61.4 226.8 69.4 224.6", lum(color) > 0.85 ? edge(color) : "#ffffff", 0.75);
    return both(s);
  }

  function collar(p, kind, color, accent) {
    if (kind === "round") {
      const half = "M 100 143.4 C 97 152.4 87.4 156.6 80.6 150 C 78.2 147.4 77.8 143.8 79.2 141 L 90.4 136.2 Q 94.4 142.4 100 143.4 Z";
      return both(cloth(p, half, color, color, { gloss: true }) + stitch("M 97.4 146.6 C 94.4 151.8 87.6 153.8 82.6 148.8 C 81.2 147.2 80.8 145 81.2 143.4", lum(color) > 0.85 ? "#d7bfda" : "#ffffff", 0.9))
        + button(100, 144.6, 1.8, "#ffd1e0");
    }
    if (kind === "sailor") {
      return cloth(p, "M 74 141 L 90 136 L 100 168 L 110 136 L 126 141 L 129 151 L 100 184.4 L 71 151 Z", accent, accent, { gloss: true })
        + line("M 76 147.6 L 100 176.4 L 124 147.6", "#ffffff", 1.9) + line("M 78.6 146.6 L 100 172.2 L 121.4 146.6", "#ffffff", 0.9)
        + bow(100, 179, "#e53935", 0.86);
    }
    if (kind === "frill") {
      let back = "", front = "";
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        back += `<circle cx="${f1(81 + 38 * t)}" cy="${f1(140.4 + 11 * Math.sin(Math.PI * t))}" r="5" fill="${dark(color, 0.08)}" stroke="${edge(color)}" stroke-width="1"/>`;
      }
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        front += `<circle cx="${f1(82.4 + 35.2 * t)}" cy="${f1(138.8 + 9.4 * Math.sin(Math.PI * t))}" r="3.9" fill="${light(color, 0.25)}" stroke="${edge(color)}" stroke-width=".9"/>`;
      }
      return back + front + line("M 84.4 137.4 Q 100 152 115.6 137.4", color, 4) + stitch("M 84.4 137.4 Q 100 152 115.6 137.4", lum(color) > 0.85 ? "#d7bfda" : "#ffffff", 0.9);
    }
    return "";
  }

  // 튜튜처럼 끝이 뾰족뾰족한 치마
  function zigzag(top, hem, xl, xr, n, amp) {
    let d = `M 77 ${top} L 123 ${top} L ${xr} ${hem - amp}`;
    for (let k = 1; k <= 2 * n; k++) d += ` L ${f1(xr - ((xr - xl) * k) / (2 * n))} ${k % 2 ? hem : hem - amp}`;
    return d + " Z";
  }
  // 얇은 천이 겹겹이 (layers: [아래 끝, 왼쪽 x, 뾰족 개수, 뾰족 길이, 투명도, 색])
  function tulle(p, top, layers, color) {
    let o = layers.map(([hem, xl, n, amp, op, fill]) => cloth(p, zigzag(top, hem, xl, 200 - xl, n, amp), fill, color, { op, w: 1.1 })).join("");
    const [hem, xl] = layers[layers.length - 1];
    for (let k = -3; k <= 3; k++) o += glint(`M ${100 + k * 5.6} ${top + 6} Q ${f1(100 + k * 9)} ${(top + hem) / 2} ${f1(100 + k * ((100 - xl) / 3.6))} ${hem - 9}`, 0.38, 0.9) + crease(`M ${102.8 + k * 5.6} ${top + 8} Q ${f1(104 + k * 9)} ${(top + hem) / 2} ${f1(105 + k * ((100 - xl) / 3.6))} ${hem - 10}`, 0.12, 1.2);
    return o + twinkle(80, top + 30, 3) + twinkle(118, top + 20, 2.4) + twinkle(106, top + 44, 2) + twinkle(66, top + 46, 2.2, "#ffffff", 0.85) + twinkle(136, top + 42, 2.6, "#ffffff", 0.85);
  }

  // ───────── 원피스 ─────────
  const BODICE = "M 90 136 Q 100 147 110 136 C 117 137.6 123 139 126.8 142 L 130 154 C 126.4 166 123.6 182 125.4 200 L 74.6 200 C 76.4 182 73.6 166 70 154 L 73.2 142 C 77 139 83 137.6 90 136 Z";
  const BODICE_NS = "M 88.6 138 Q 100 151.4 111.4 138 L 119 141 C 122 147 124 151 126 156 C 122.8 170 123.4 184 125.4 200 L 74.6 200 C 76.6 184 77.2 170 74 156 C 76 151 78 147 81 141 Z";
  const DSKIRT = {
    aline: "M 76 196 L 124 196 C 133 223 142 254 152.4 281.6 Q 139.6 290.4 126 286 Q 113.4 293.6 100 288.4 Q 86.6 293.6 74 286 Q 60.4 290.4 47.6 281.6 C 58 254 67 223 76 196 Z",
    long: "M 76 196 L 124 196 C 137.6 243 148 298 156.4 341.4 Q 142.6 352 128.4 346.4 Q 114.8 355 100 348.6 Q 85.2 355 71.6 346.4 Q 57.4 352 43.6 341.4 C 52 298 62.4 243 76 196 Z",
    princess: "M 76 196 L 124 196 C 148 237 162 288 170.4 335.6 Q 157 349.6 142 342.6 Q 129 354 114 346.4 Q 100 356 86 346.4 Q 71 354 58 342.6 Q 43 349.6 29.6 335.6 C 38 288 52 237 76 196 Z",
  };
  // 치마 주름: 아래 끝(hem)까지 접힌 면과 윤기. spread = 아래에서 벌어지는 정도
  function skirtFolds(top, hem, spread) {
    const x = (k) => f1(100 + k * spread), mid = (top + hem) / 2;
    return both(wedge(`M 87 ${top + 3} C ${x(-0.4)} ${mid} ${x(-0.55)} ${hem - 20} ${x(-0.74)} ${hem - 1} L ${x(-0.55)} ${hem - 2} C ${x(-0.44)} ${hem - 22} ${x(-0.32)} ${mid} 89.6 ${top + 3} Z`, 0.13)
      + crease(`M 80 ${top + 8} C ${x(-0.58)} ${mid - 6} ${x(-0.76)} ${hem - 28} ${x(-0.94)} ${hem - 9}`, 0.15, 1.6))
      + wedge(`M 99 ${top + 8} C 98 ${mid} ${x(-0.1)} ${hem - 22} ${x(-0.12)} ${hem} L ${x(0.03)} ${hem - 1} C ${x(0.03)} ${hem - 24} 100.8 ${mid} 100.4 ${top + 8} Z`, 0.09)
      + glint(`M 93.6 ${top + 10} C 91 ${mid} ${x(-0.26)} ${hem - 22} ${x(-0.36)} ${hem - 6}`, 0.34, 2.6)
      + glint(`M 112 ${top + 18} C ${x(0.36)} ${mid} ${x(0.52)} ${hem - 24} ${x(0.72)} ${hem - 10}`, 0.22, 2.2);
  }
  const HEM_STITCH = {
    aline: "M 50.8 277 Q 61.6 284.4 74 281 Q 86.8 288.4 100 283.4 Q 113.2 288.4 126 281 Q 138.4 284.4 149.2 277",
    long: "M 46.6 336.6 Q 58 345.6 71.8 341.2 Q 85.2 349.6 100 343.4 Q 114.8 349.6 128.2 341.2 Q 142 345.6 153.4 336.6",
    princess: "M 32.6 330.6 Q 44 343.4 58 337.4 Q 71 348.4 86 341 Q 100 350.6 114 341 Q 129 348.4 142 337.4 Q 156 343.4 167.4 330.6",
  };
  function drawDress(it, p) {
    const f = p.fill(it), a2 = it.color2 || light(it.color, 0.6);
    const pin = it.shape === "pinafore";
    const seam = it.pattern === "denim" ? "#ffcf75" : lum(it.color) > 0.85 && !it.pattern ? "#d9c3dc" : "#ffffff";
    let o = "";
    if (pin) o += sleeves(p, "short", "#ffffff", "#ffffff") + cloth(p, BODICE, "#ffffff", "#ffffff") + collar(p, "round", "#ffffff");
    else if (it.sleeve !== "puff") o += sleeves(p, it.sleeve, f, it.color);
    const skirtAt = o.length; // 여기부터 치마 (다리 길이에 맞춰 세로로 늘려요)
    if (it.shape === "tutu") {
      o += tulle(p, 196, [[272, 36, 8, 11, 0.62, light(it.color, 0.45)], [263, 42, 7, 10, 0.8, light(it.color, 0.22)], [252, 48, 6, 9, 0.96, f]], it.color);
    } else if (it.shape === "princess") {
      const panel = "M 88 198 L 112 198 C 120 244 128 300 132.4 347 Q 116 353 100 351.4 Q 84 353 67.6 347 C 72 300 80 244 88 198 Z";
      o += cloth(p, DSKIRT.princess, f, it.color, { gloss: true }) + skirtFolds(196, 348, 72)
        + both(crease("M 70 248 Q 62 258 52 255 M 61 278 Q 50 290 40 287 M 54 309 Q 45 322 33 318", 0.26, 1.7) + glint("M 70 252 Q 62 261.6 52.6 259.4 M 60.6 283 Q 50 294.4 40 292", 0.4, 1.8))
        + cloth(p, panel, light(it.color, 0.52), it.color, { gloss: true }) + skirtFolds(198, 350, 30)
        + both(line("M 87.4 199 C 79.4 245 71.4 300 67 346", "#ffffff", 3.4, 0.9, ` stroke-dasharray="0 5.2"`) + bow(78.6, 266, a2, 0.55) + bow(73.2, 313, a2, 0.72))
        + stitch(HEM_STITCH.princess, "#ffe9a8")
        + twinkle(100, 232, 3.2, "#ffffff", 0.9) + twinkle(112, 276, 2.4) + twinkle(88, 312, 2.8) + twinkle(48, 292, 2.6, "#ffffff", 0.85) + twinkle(150, 262, 2.4, "#ffffff", 0.85) + twinkle(140, 316, 3);
    } else {
      const kind = DSKIRT[it.shape] ? it.shape : "aline";
      o += cloth(p, DSKIRT[kind], f, it.color, { gloss: true }) + (kind === "long" ? skirtFolds(196, 349, 54) : skirtFolds(196, 289, 46)) + stitch(HEM_STITCH[kind], seam);
    }
    o = o.slice(0, skirtAt) + legStretch(o.slice(skirtAt));
    if (pin) {
      const bib = "M 80 159.6 Q 100 164 120 159.6 L 124.8 200 L 75.2 200 Z";
      o += both(line("M 84.4 163 L 85.4 139.4", edge(it.color), 9) + line("M 84.4 163 L 85.4 139.4", f, 6.4) + stitch("M 82.8 161 L 83.8 140.4", seam, 0.8))
        + cloth(p, bib, f, it.color) + stitch("M 82 163.4 Q 100 167.4 118 163.4 M 78.8 196 L 121.2 196", seam)
        + cloth(p, "M 89 171.6 L 111 171.6 L 109.8 187.4 Q 100 192.6 90.2 187.4 Z", f, it.color) + stitch("M 91.4 174.4 L 108.6 174.4 L 107.6 185.8 Q 100 189.8 92.4 185.8 Z", seam)
        + both(button(84.4, 164.6, 3.2, "#ffd54f"));
    } else {
      o += cloth(p, it.sleeve === "none" ? BODICE_NS : BODICE, f, it.color, { gloss: true })
        + both(crease("M 85.6 167 Q 88.6 183 86.6 197.6", 0.2) + glint("M 80.6 152 C 78.8 167 80.4 182 79.2 196", 0.32, 2.6) + crease("M 75.6 154 Q 80 160 85 158.6", 0.18));
    }
    if (it.sleeve === "puff") o += sleeves(p, "puff", f, it.color);
    if (it.sleeve === "none" && !pin) o += line("M 88.6 138.4 Q 100 151.8 111.4 138.4", light(it.color, 0.5), 2.4);
    if (it.collar) o += collar(p, it.collar, it.collar === "frill" && it.color2 ? it.color2 : "#ffffff", it.color2 || "#283593");
    if (it.belt) {
      o += cloth(p, "M 74.8 190.4 Q 100 194.4 125.2 190.4 L 125.6 200.6 Q 100 205 74.4 200.6 Z", a2, a2, { gloss: true })
        + glint("M 78 193.4 Q 100 197 122 193.4", 0.7, 1.4) + bow(100, 197, a2, 0.96);
    }
    if (it.shape === "princess") o += line("M 76 196.4 Q 100 205 124 196.4", p.gold(), 3.6) + gem(100, 169, 4.8, "#ffd54f") + both(`<circle cx="91.4" cy="166" r="1.5" fill="#ffffff" stroke="#d9b8dc" stroke-width=".7"/><circle cx="85" cy="160" r="1.2" fill="#ffffff" stroke="#d9b8dc" stroke-width=".7"/>`) + twinkle(106.4, 163, 2.6);
    if (it.motif) {
      if (pin) o += motif(it.motif, 100, 180, 0.8);
      else if (it.shape === "tutu") o += motif(it.motif, 100, 174, 0.95);
      else o += motif(it.motif, 100, legY(248), it.shape === "princess" ? 1.4 : 1.3);
    }
    return o;
  }

  // ───────── 윗옷 (허리까지: 가장 낮은 곳이 TOP_HEM을 넘지 않게. 치마의 캐릭터 그림은 그 아래) ─────────
  const TOP = "M 90 136 Q 100 146 110 136 C 117 137.6 123 139 126.4 142 L 130 154 C 126.8 170 126.4 190 128 211 Q 100 218 72 211 C 73.6 190 73.2 170 70 154 L 73.6 142 C 77 139 83 137.6 90 136 Z";
  const PAD = "M 90 133 Q 100 143 110 133 C 119 135 128 137 132.4 141.4 L 137 155 C 134.6 172 134 192 134.4 210 Q 100 219.6 65.6 210 C 66 192 65.4 172 63 155 L 67.6 141.4 C 72 137 81 135 90 133 Z";
  const PANEL = "M 90 136 L 97 160 L 97.2 214.2 Q 84 215 72 211 C 73.6 190 73.2 170 70 154 L 73.6 142 C 77 139 83 137.6 90 136 Z";
  const HEM = "M 72.4 204 Q 100 211 127.6 204 L 128 211 Q 100 218 72 211 Z";
  const topShade = () => both(crease("M 75.4 154 Q 80.6 160.6 86 158.6 M 77 187 Q 83.4 192.4 91 190.4 M 76.6 198 Q 80 200.6 85 200", 0.2)
    + glint("M 79.8 152 C 78 167 79.2 182 78.6 197", 0.32, 2.6));
  function drawTop(it, p) {
    const f = p.fill(it), L = edge(it.color), a2 = it.color2 || light(it.color, 0.55);
    const rib = it.pattern ? "#ffffff" : lum(it.color) > 0.93 ? "#f4ecf6" : dark(it.color, 0.12);
    const seam = it.pattern === "denim" ? "#ffcf75" : lum(it.color) > 0.85 && !it.pattern ? "#d9c3dc" : "#ffffff";
    const body = (o) => cloth(p, TOP, f, it.color, o) + topShade();
    const hem = () => cloth(p, HEM, rib, it.color, { rib: true });
    const neck = (w = 3.4) => line("M 90.4 137 Q 100 147.8 109.6 137", rib, w) + line("M 90.4 137 Q 100 147.8 109.6 137", L, 0.8) + glint("M 92.6 141.4 Q 100 148.2 107.4 141.4", 0.55, 0.9);
    const inner = () => cloth(p, TOP, "#ffffff", "#ffffff") + line("M 90.6 137.4 Q 100 147.6 109.4 137.4", "#ead9ee", 2.6);
    let o = "";
    switch (it.shape) {
      case "tee":
        o += sleeves(p, "short", f, it.color) + body() + neck() + stitch("M 73.4 207 Q 100 213.8 126.6 207", seam);
        break;
      case "longtee": o += sleeves(p, "long", f, it.color, { cuff: rib }) + body() + neck() + stitch("M 73.4 207 Q 100 213.8 126.6 207", seam); break;
      case "blouse":
        o += body({ gloss: true }) + path("M 96.4 146 L 103.6 146 L 103.8 214 L 96.2 214 Z", "#ffffff", ` opacity=".28"`) + line("M 96.4 146 L 96.2 213.8 M 103.6 146 L 103.8 213.8", L, 0.8, 0.7)
          + crease("M 89.4 153 Q 88 160 89 168 M 110.6 153 Q 112 160 111 168 M 83 155 Q 82.4 160 83.4 166 M 117 155 Q 117.6 160 116.6 166", 0.2)
          + sleeves(p, "puff", f, it.color) + collar(p, "frill", "#ffffff") + [163, 178, 193, 207].map((y) => button(100, y, 2.4)).join("")
          + bow(100, 153.4, "#ffffff", 0.5);
        break;
      case "hoodie":
        o += cloth(p, "M 72 150 C 65.4 124 80 112 100 112 C 120 112 134.6 124 128 150 Q 100 139 72 150 Z", it.color2 || dark(it.color, 0.1), it.color2 || it.color)
          + sleeves(p, "long", f, it.color, { cuff: rib }) + body()
          + line("M 87 138.4 Q 100 157.6 113 138.4", it.color2 || dark(it.color, 0.1), 4.4) + stitch("M 87 138.4 Q 100 157.6 113 138.4", "#ffffff", 0.75)
          + cloth(p, "M 83 189 L 117 189 L 122.6 206 Q 100 211 77.4 206 Z", f, it.color) + stitch("M 84.4 191.6 L 115.6 191.6 L 119.6 203.8 Q 100 207.8 80.4 203.8 Z", seam)
          + hem()
          + both(line("M 94 148 Q 92.4 160 93 172", a2, 2.2) + `<rect x="91.4" y="170.6" width="3.2" height="6" rx="1.4" fill="${p.gold()}" stroke="#b98712" stroke-width=".6"/>` + button(94, 147.6, 1.8, "#e7e1ea"));
        break;
      case "cardigan":
        o += inner() + sleeves(p, "long", f, it.color, { cuff: rib, knit: 0.55 }) + both(cloth(p, PANEL, f, it.color, { knit: 0.55 })
          + line("M 90.8 138.4 L 97 160.8 L 97.2 213.4", rib, 4.2) + stitch("M 92.4 147 L 98.6 161.8 L 98.8 212", seam, 0.7)
          + cloth(p, "M 72.2 204.6 Q 84 208.6 97.2 208 L 97.2 214.2 Q 84 215 72 211 Z", rib, it.color, { rib: true })
          + crease("M 77 186 Q 83.4 191 91 189.6", 0.2) + glint("M 79.8 152 C 78 167 79.2 182 78.6 197", 0.3, 2.4))
          + [169, 184, 199].map((y) => button(92.4, y, 2.7)).join("") + bow(100, 143.4, "#ffffff", 0.42);
        break;
      case "jacket": {
        const lapel = "M 90 136 L 97.4 161 L 83.6 152.6 L 79 140 Z";
        o += inner() + sleeves(p, "long", f, it.color, { cuff: light(it.color, 0.3) }) + both(cloth(p, PANEL, f, it.color)
          + stitch("M 94.6 161 L 94.8 212 M 74.6 157 Q 84 163 94.4 161.4 M 73.4 207.4 Q 84 211.4 95 210.8", seam)
          + cloth(p, "M 77.4 172 L 91.4 173.4 L 91 182.4 L 84.4 186 L 77.8 181.4 Z", f, it.color) + stitch("M 79 174.4 L 89.8 175.4 L 89.6 181 L 84.4 183.6 L 79.4 180", seam)
          + cloth(p, lapel, light(it.color, 0.26), it.color) + stitch("M 89.6 140.4 L 94.8 156.8 L 84.8 150.8", seam)
          + button(84.4, 176.8, 1.9, "#ffd54f") + button(94.2, 190, 2.1, "#ffd54f") + button(94.2, 204, 2.1, "#ffd54f"));
        break;
      }
      case "knit": {
        let cable = "";
        for (let y = 152; y < 198; y += 9) cable += `M 86 ${y} q 4.4 4.4 0 9 M 86 ${y} q -4.4 4.4 0 9 `;
        o += sleeves(p, "long", f, it.color, { cuff: rib, knit: 0.7 }) + body({ knit: 0.7 }) + both(crease(cable, 0.26, 2.2) + glint(cable.replace(/M 86 /g, "M 87.4 "), 0.35, 1)) + hem() + neck(5);
        break;
      }
      case "padding":
        o += sleeves(p, "long", f, it.color, { wide: true, cuff: dark(it.color, 0.1), quilt: true }) + cloth(p, PAD, f, it.color, { gloss: true })
          + [156, 173.6, 191.2].map((y) => crease(`M 64.8 ${y} Q 100 ${y + 7.6} 135.2 ${y}`, 0.36, 1.9) + glint(`M 69 ${y + 4.6} Q 100 ${y + 11.6} 131 ${y + 4.6}`, 0.48, 2.4) + glint(`M 72 ${y - 7.4} Q 84 ${y - 4.8} 92 ${y - 4.4}`, 0.36, 3)).join("")
          + line("M 100 140 L 100 214.4", L, 2.6) + stitch("M 100 142 L 100 214", "#ffffff", 0.9)
          + cloth(p, "M 88 133.6 Q 100 146 112 133.6 L 114.4 127 Q 100 138 85.6 127 Z", dark(it.color, 0.08), it.color)
          + `<rect x="97.8" y="143" width="4.4" height="9" rx="1.8" fill="${p.gold()}" stroke="#b98712" stroke-width=".7"/>`
          + both(stitch("M 72 196 L 84 199", "#ffffff", 0.8));
        break;
      case "shirt": {
        const flap = "M 90 136 L 100.2 148.4 L 91.8 155 L 82 139.8 Z";
        o += sleeves(p, "long", f, it.color, { cuff: "#ffffff", cuffColor: "#ffffff" }) + body() + path("M 96.6 148 L 103.4 148 L 103.6 214 L 96.4 214 Z", "#ffffff", ` opacity=".5"`) + stitch("M 96.8 150 L 96.6 213 M 103.2 150 L 103.4 213", L, 0.7)
          + cloth(p, "M 108.4 167 L 121.4 167 L 121 180.4 L 115 183.4 L 108.8 180.4 Z", f, it.color) + stitch("M 108.8 169.8 L 121.2 169.8", seam)
          + both(cloth(p, flap, "#ffffff", "#ffffff") + stitch("M 89.8 139.6 L 97.4 148.4 L 91.8 152.4 L 84.6 141", "#d9c3dc"))
          + [158, 172, 186, 200].map((y) => button(100, y, 2.2)).join("");
        break;
      }
      case "sweat":
        o += sleeves(p, "long", f, it.color, { cuff: rib }) + body() + hem() + neck(5)
          + both(stitch("M 88.4 139 Q 80 148 75.8 160", seam, 0.8)) + stitch("M 92 143 Q 100 151.4 108 143", seam, 0.7);
        break;
      case "jumper": // 정우 로봇 점퍼
        o += sleeves(p, "long", f, it.color, { wide: true, cuff: a2, cuffColor: a2 }) + cloth(p, PAD, f, it.color, { gloss: true })
          + both(crease("M 70 156 Q 78 163 86 160 M 70 190 Q 78 195 90 192", 0.22) + stitch("M 72 142 Q 76 154 66.4 164", "#ffffff", 0.8) + glint("M 74 160 C 72 176 73 188 72.4 198", 0.35, 2.8))
          + cloth(p, "M 88 133.6 Q 100 146 112 133.6 L 114.4 126.4 Q 100 138 85.6 126.4 Z", a2, a2, { rib: true })
          + cloth(p, "M 66 203.6 Q 100 213 134 203.6 L 134.4 210 Q 100 219.6 65.6 210 Z", a2, a2, { rib: true })
          + line("M 100 140 L 100 158", L, 2) + stitch("M 100 141 L 100 158", "#ffffff", 0.9);
        break;
      default: o += sleeves(p, "short", f, it.color) + body();
    }
    if (it.motif) o += it.shape === "cardigan" ? motif(it.motif, 84.6, 196, 0.55) : motif(it.motif, 100, it.shape === "jumper" ? 180 : 181, it.shape === "jumper" ? 1.3 : 1.15);
    return o;
  }

  // ───────── 바지·치마 ─────────
  const BOT = {
    skirt: "M 77 198 L 123 198 C 131 219 138 241 143.4 261 Q 132.6 268.4 121.6 264.4 Q 111 270.4 100 266 Q 89 270.4 78.4 264.4 Q 67.4 268.4 56.6 261 C 62 241 69 219 77 198 Z",
    longskirt: "M 77 198 L 123 198 C 134 243 144 294 150.4 334 Q 137.6 343 125 338.4 Q 112.6 345 100 340.4 Q 87.4 345 75 338.4 Q 62.4 343 49.6 334 C 56 294 66 243 77 198 Z",
    pants: "M 74.8 198 L 125.2 198 C 128 209 128.8 220 128 232 L 121.4 356 L 103.4 356 L 101 247 Q 100 240 99 247 L 96.6 356 L 78.6 356 L 72 232 C 71.2 220 72 209 74.8 198 Z",
    shorts: "M 74.8 198 L 125.2 198 C 128 209 129.4 220 129.4 232 L 131 257 Q 117 261.4 102.8 259.4 L 100.6 241 Q 100 238.4 99.4 241 L 97.2 259.4 Q 83 261.4 69 257 L 70.6 232 C 70.6 220 72 209 74.8 198 Z",
    leggings: "M 75.4 198 L 124.6 198 C 126.4 208 127 220 126.8 232 C 126.2 262 118.8 278 120.4 296 C 122.6 316 119.6 336 117 358 L 103.2 358 C 101.6 336 99.8 312 100.2 294 C 100.6 278 100.4 258 100.6 242 Q 100 238 99.4 242 C 99.6 258 99.4 278 99.8 294 C 100.2 312 98.4 336 96.8 358 L 83 358 C 80.4 336 77.4 316 79.6 296 C 81.2 278 73.8 262 73.2 232 C 73 220 73.6 208 75.4 198 Z",
  };
  function drawBottom(it, p) {
    const f = p.fill(it), L = edge(it.color);
    const bandColor = it.pattern ? "#ffffff" : lum(it.color) > 0.93 ? "#f4ecf6" : dark(it.color, 0.1);
    const seam = it.pattern === "denim" ? "#ffcf75" : lum(it.color) > 0.85 && !it.pattern ? "#d9c3dc" : "#ffffff";
    const band = () => cloth(p, "M 76 198 L 124 198 L 125.2 206.8 Q 100 209.4 74.8 206.8 Z", bandColor, it.color) + stitch("M 76.4 201 L 123.6 201 M 76 204.4 Q 100 206.6 124 204.4", seam, 0.75);
    // 바지 공통: 가랑이·무릎 주름, 다리의 윤기
    const legShade = () => crease("M 100 207 L 100 240", 0.32, 1.2) + both(crease("M 78 211 Q 88 218 97 232 M 80.6 291 Q 87.6 296.4 95.6 293 M 81.4 300 Q 85.6 302.4 90.6 301", 0.2) + glint("M 84.6 222 C 84.6 262 86.4 302 87 338", 0.16, 3));
    let o = "";
    switch (it.shape) {
      case "pleats":
        o += cloth(p, BOT.skirt, f, it.color)
          + [76, 88, 100, 112].map((x) => wedge(`M ${x + 1} 207 L ${f1(100 + (x - 100) * 1.76)} 264.6 L ${f1(100 + (x - 94) * 1.76)} 266 L ${x + 5.6} 207 Z`, 0.16)).join("")
          + [76, 88, 100, 112, 124].map((x) => line(`M ${x} 207 L ${f1(100 + (x - 100) * 1.74)} ${x === 100 ? 265.6 : 263}`, L, 1, 0.65) + glint(`M ${x - 2.6} 209 L ${f1(100 + (x - 104.6) * 1.74)} 261`, 0.34, 2.2)).join("")
          + stitch("M 59 257 Q 68 263 78.4 259.6 Q 89 265.4 100 261.4 Q 111 265.4 121.6 259.6 Q 132 263 141 257", seam) + band() + bow(116, 207, light(it.color, it.pattern ? 0 : 0.45), 0.55);
        break;
      case "tutu":
        o += tulle(p, 198, [[263, 50, 6, 10, 0.62, light(it.color, 0.45)], [255, 54, 6, 9, 0.82, light(it.color, 0.22)], [247, 58, 5, 9, 0.97, f]], it.color) + band() + bow(100, 206.6, light(it.color, 0.3), 0.7);
        break;
      case "skirt":
        o += cloth(p, BOT.skirt, f, it.color, { gloss: true }) + skirtFolds(205, 266, 36) + stitch("M 59 257 Q 68 263 78.4 259.6 Q 89 265.4 100 261.4 Q 111 265.4 121.6 259.6 Q 132 263 141 257", seam) + band() + button(100, 202.6, 2.4);
        break;
      case "longskirt":
        o += cloth(p, BOT.longskirt, f, it.color, { gloss: true }) + skirtFolds(205, 340, 45)
          + line("M 54.6 310 Q 66 317.4 77 313.6 Q 88.6 320 100 315.6 Q 111.4 320 123 313.6 Q 134 317.4 145.4 310", edge(it.color), 1.1, 0.8) + glint("M 55 313.4 Q 66 320.8 77 317 Q 88.6 323.4 100 319 Q 111.4 323.4 123 317 Q 134 320.8 145 313.4", 0.7, 1.8)
          + stitch("M 52 329 Q 63 337 75 333.4 Q 87.4 340 100 335.4 Q 112.6 340 125 333.4 Q 137 337 148 329", seam) + band() + button(100, 202.6, 2.4);
        break;
      case "shorts":
        o += cloth(p, BOT.shorts, f, it.color) + crease("M 100 207 L 100 239", 0.34, 1.2)
          + both(crease("M 78 213 Q 88 220 97 233", 0.2) + glint("M 82.6 220 L 81.6 249", 0.3, 3) + cloth(p, "M 69.4 250.4 Q 83 254.8 98 252.6 L 97.2 259.4 Q 83 261.4 69 257 Z", f, it.color) + stitch("M 70.4 253.6 Q 83 257.4 97.2 255.4", seam) + stitch("M 77 209 Q 80.4 218.4 90.4 218", seam))
          + band() + button(100, 202.6, 2.4, "#ffd54f");
        break;
      case "leggings":
        o += cloth(p, BOT.leggings, f, it.color, { gloss: true }) + legShade() + both(glint("M 81.4 216 C 82 262 86 312 86.8 352", 0.34, 1.6) + line("M 83.4 352.4 L 96.4 352.4", L, 1)) + band();
        break;
      case "jeans":
        o += cloth(p, BOT.pants, f, it.color) + legShade()
          + both(`<ellipse cx="87.4" cy="262" rx="6" ry="26" fill="#ffffff" opacity=".14"/>` + stitch("M 77.4 209.6 Q 83 222.4 94.6 209.6 M 78.4 212.4 Q 83.4 224.4 93.6 212.4 M 74.4 232 L 80.2 344 M 96.6 247 L 94.8 344", "#ffcf75")
            + cloth(p, "M 78.2 345.6 L 97 345.6 L 96.6 356.4 L 78.6 356.4 Z", light(it.color, 0.3), it.color) + stitch("M 79.4 348.4 L 95.8 348.4 M 79.6 353.6 L 95.6 353.6", "#ffcf75") + button(77.8, 210.4, 1.5, "#ffd54f") + button(94.4, 210.4, 1.5, "#ffd54f"))
          + stitch("M 103 208 L 103 224 Q 102.6 230 99.4 232.4", "#ffcf75") + band() + button(100, 202.6, 2.6, "#ffd54f");
        break;
      case "jogger":
        o += cloth(p, BOT.pants, f, it.color) + legShade()
          + both(line("M 73.6 214 L 80.4 344", "#ffffff", 3) + line("M 76.8 214 L 83.4 344", "#ffffff", 0.9, 0.85)
            + cloth(p, "M 78 344.4 L 97 344.4 L 96.4 356.6 L 78.8 356.6 Z", dark(it.color, 0.1), it.color, { rib: true }))
          + band() + line("M 98 206 Q 95.4 214 94 221 M 102 206 Q 104.6 214 106 221", "#ffffff", 1.6) + bow(100, 206, "#ffffff", 0.46);
        break;
      default:
        o += cloth(p, BOT.pants, f, it.color) + legShade()
          + both(stitch("M 77.4 209.6 Q 82 221 93 211 M 74.6 234 L 80.4 348", seam, 0.7) + line("M 78.8 349.6 L 96.6 349.6", L, 1)) + band() + button(100, 202.6, 2.4);
    }
    let m = "";
    if (it.motif) {
      // 윗옷(TOP_HEM)에 가려지지 않는 높이에. 늘린 치마 위의 자리만 옮기고 그림은 늘리지 않아요
      if (it.shape === "pants" || it.shape === "jeans" || it.shape === "jogger" || it.shape === "leggings") m = motif(it.motif, 87.4, legY(266), 0.62);
      else if (it.shape === "shorts") m = motif(it.motif, 87, legY(242), 0.5);
      else if (it.shape === "tutu") m = motif(it.motif, 100, legY(242), 0.85);
      else m = motif(it.motif, 100, legY(244), 0.95);
    }
    return legStretch(o) + m;
  }

  // ───────── 신발 ─────────
  const FEET = [89.5, 110.5];
  const shoe = (cx, top, bottom = 362, half = 12.5) => `M ${f1(cx - half + 2.5)} ${top} Q ${f1(cx - half - 0.5)} ${top + 6} ${f1(cx - half)} ${bottom - 6} Q ${f1(cx - half + 0.5)} ${bottom} ${f1(cx - 5)} ${bottom} L ${f1(cx + 5)} ${bottom} Q ${f1(cx + half - 0.5)} ${bottom} ${f1(cx + half)} ${bottom - 6} Q ${f1(cx + half + 0.5)} ${top + 6} ${f1(cx + half - 2.5)} ${top} Q ${cx} ${top - 3} ${f1(cx - half + 2.5)} ${top} Z`;
  const sole = (cx, color, top = 355.4) => path(`M ${f1(cx - 12.6)} ${top} Q ${cx} ${top + 2.4} ${f1(cx + 12.6)} ${top} L ${f1(cx + 12.3)} 357.4 Q ${f1(cx + 12)} 362.6 ${f1(cx + 5)} 362.6 L ${f1(cx - 5)} 362.6 Q ${f1(cx - 12)} 362.6 ${f1(cx - 12.3)} 357.4 Z`, color, ` stroke="${edge(color)}" stroke-width="1.3" stroke-linejoin="round"`);
  const shine = (cx, y, op = 0.75) => `<ellipse cx="${f1(cx - 5.4)}" cy="${y}" rx="3.6" ry="1.9" transform="rotate(-24 ${f1(cx - 5.4)} ${y})" fill="#ffffff" opacity="${op}"/><circle cx="${f1(cx - 1)}" cy="${y - 2.2}" r=".9" fill="#ffffff" opacity="${op}"/>`;
  function drawShoes(it, p) {
    const c = it.color, L = edge(c), f = p.fill(it), c2 = it.color2 || light(c, 0.6);
    const seam = lum(c) > 0.85 ? "#cdb3d1" : "#ffffff";
    const toe = (cx) => {
      if (!it.motif || it.motif === "frog") return "";
      if (it.motif === "bow") return bow(cx, 345, "#ff6b9a", 0.52);
      return motif(it.motif, cx, 351, 0.3);
    };
    return `<g transform="translate(0 ${SHOE_DY})">` + FEET.map((cx) => {
      let o = "";
      const body = (top, opt) => cloth(p, shoe(cx, top), f, c, opt);
      const shaft = (top, opt) => cloth(p, `M ${f1(cx - 10)} ${top} L ${f1(cx + 10)} ${top} L ${f1(cx + 11.2)} 350 L ${f1(cx - 11.2)} 350 Z`, f, c, opt);
      switch (it.shape) {
        case "sneaker": {
          const lace = lum(c) > 0.9 ? "#8fc0ee" : "#ffffff";
          o += body(336) + sole(cx, "#ffffff", 353.6) + line(`M ${f1(cx - 12)} 358.4 Q ${cx} 360.4 ${f1(cx + 12)} 358.4`, lum(c) > 0.9 ? "#f3a9c4" : c, 1.2)
            + stitch(`M ${f1(cx - 10)} 350.6 Q ${cx} 346 ${f1(cx + 10)} 350.6 M ${f1(cx - 8)} 338.6 Q ${f1(cx - 10)} 344 ${f1(cx - 10.4)} 349`, seam)
            + line(`M ${f1(cx - 5)} 340 L ${f1(cx + 4.6)} 344 M ${f1(cx + 5)} 340 L ${f1(cx - 4.6)} 344 M ${f1(cx - 4.4)} 345.4 L ${f1(cx + 4.4)} 346.6`, lace, 1.5)
            + bow(cx, 338.4, lace, 0.3) + shine(cx, 349, 0.55);
          break;
        }
        case "maryjane": case "glass": {
          const glass = it.shape === "glass";
          o += body(346, { gloss: true }) + sole(cx, glass ? "#c9e4fb" : dark(c, 0.24), 357.6)
            + path(`M ${f1(cx - 9.6)} 346.4 Q ${cx} 343.2 ${f1(cx + 9.6)} 346.4 Q ${cx} 351.4 ${f1(cx - 9.6)} 346.4 Z`, dark(c, 0.3), ` opacity="${glass ? 0.3 : 0.55}"`)
            + line(`M ${f1(cx - 10.4)} 346.4 Q ${cx} 338.6 ${f1(cx + 10.4)} 346.4`, L, 4.4) + line(`M ${f1(cx - 10.4)} 346.4 Q ${cx} 338.6 ${f1(cx + 10.4)} 346.4`, c, 2.4) + button(f1(cx + 8.4), 345, 1.7, "#ffd54f")
            + shine(cx, 353, 0.85) + glint(`M ${f1(cx + 9.6)} 351 Q ${f1(cx + 9.4)} 355 ${f1(cx + 6.4)} 356`, 0.65, 1.3);
          if (glass) o += line(`M ${f1(cx - 9)} 349 L ${f1(cx - 2)} 357 L ${f1(cx + 6)} 348 L ${f1(cx + 10.6)} 355 M ${f1(cx - 2)} 357 L ${f1(cx - 1)} 361`, "#ffffff", 0.9, 0.85) + star(cx, 351.6, 3.8, "#ffffff", "#8fbbe8") + twinkle(f1(cx + 11), 342, 4.2, "#fff59d") + twinkle(f1(cx - 11), 358, 2.6);
          break;
        }
        case "boots":
          o += shaft(296) + body(342) + sole(cx, dark(c, 0.34), 357)
            + cloth(p, `M ${f1(cx - 10.4)} 295.4 L ${f1(cx + 10.4)} 295.4 L ${f1(cx + 10.6)} 304.4 L ${f1(cx - 10.6)} 304.4 Z`, dark(c, 0.12), c)
            + cloth(p, `M ${f1(cx - 11)} 333 L ${f1(cx + 11)} 333 L ${f1(cx + 11.2)} 339 L ${f1(cx - 11.2)} 339 Z`, dark(c, 0.2), c) + `<rect x="${f1(cx + 2)}" y="332" width="6" height="8" rx="1.4" fill="none" stroke="#ffd54f" stroke-width="1.6"/>`
            + stitch(`M ${f1(cx - 7.4)} 306 L ${f1(cx - 8.4)} 331 M ${f1(cx - 8)} 342 Q ${cx} 348 ${f1(cx + 8)} 342`, "#ffe3c2") + glint(`M ${f1(cx - 4)} 308 L ${f1(cx - 4.6)} 330`, 0.35, 2.6) + shine(cx, 351, 0.55);
          break;
        case "rainboots":
          o += shaft(300, { gloss: true }) + body(342, { gloss: true }) + sole(cx, dark(c, 0.2), 357)
            + line(`M ${f1(cx - 10)} 300.6 Q ${cx} 303.6 ${f1(cx + 10)} 300.6`, dark(c, 0.16), 3.2) + glint(`M ${f1(cx - 5.4)} 307 L ${f1(cx - 6)} 336`, 0.75, 2.8) + glint(`M ${f1(cx - 1.6)} 309 L ${f1(cx - 1.8)} 318`, 0.6, 1.2) + shine(cx, 350, 0.8);
          if (it.motif === "frog") o += [-5.4, 5.4].map((dx) => `<circle cx="${f1(cx + dx)}" cy="346" r="4.2" fill="#8fd694" stroke="${L}" stroke-width="1"/><circle cx="${f1(cx + dx)}" cy="346" r="2.9" fill="#fff"/><circle cx="${f1(cx + dx)}" cy="346.4" r="1.8" fill="#1d1b20"/><circle cx="${f1(cx + dx + 0.6)}" cy="345.6" r=".6" fill="#fff"/>`).join("")
            + line(`M ${f1(cx - 4.4)} 354 Q ${cx} 358 ${f1(cx + 4.4)} 354`, "#245f2a", 1.4) + `<ellipse cx="${f1(cx - 7.4)}" cy="353.4" rx="2" ry="1.3" fill="#ff8a9a" opacity=".75"/><ellipse cx="${f1(cx + 7.4)}" cy="353.4" rx="2" ry="1.3" fill="#ff8a9a" opacity=".75"/>`;
          break;
        case "furboots":
          o += shaft(314) + body(342) + sole(cx, dark(c, 0.3), 357) + stitch(`M ${cx} 322 L ${cx} 342 M ${f1(cx - 8)} 342 Q ${cx} 347 ${f1(cx + 8)} 342`, "#fff2e0")
            + [-9, -4.4, 0.2, 4.8, 9.2].map((dx, k) => `<circle cx="${f1(cx + dx)}" cy="${315 + (k % 2) * 1.6}" r="5" fill="${c2}" stroke="${dark(c2, 0.26)}" stroke-width="1.1"/>`).join("")
            + [-6.8, -2.2, 2.4, 7].map((dx) => `<circle cx="${f1(cx + dx)}" cy="313.6" r="3.2" fill="#ffffff"/>`).join("")
            + line(`M ${f1(cx - 3)} 320 L ${f1(cx - 5)} 328 M ${f1(cx - 3)} 320 L ${f1(cx - 0.6)} 328`, "#e9d9c4", 1.1) + `<circle cx="${f1(cx - 5.2)}" cy="329.4" r="3" fill="${c2}" stroke="${dark(c2, 0.18)}" stroke-width=".9"/><circle cx="${f1(cx - 0.4)}" cy="329.4" r="3" fill="${c2}" stroke="${dark(c2, 0.18)}" stroke-width=".9"/>` + shine(cx, 351, 0.4);
          break;
        case "sandals":
          o += sole(cx, "#d7a66f", 356) + stitch(`M ${f1(cx - 10)} 359.6 L ${f1(cx + 10)} 359.6`, "#fff0d8")
            + [[338, 7.6], [346, 9.6], [353, 10.6]].map(([y, w]) => line(`M ${f1(cx - w)} ${y} Q ${cx} ${y + 2.4} ${f1(cx + w)} ${y}`, L, 5) + line(`M ${f1(cx - w)} ${y} Q ${cx} ${y + 2.4} ${f1(cx + w)} ${y}`, c, 3.2) + glint(`M ${f1(cx - w + 2)} ${y - 0.4} Q ${f1(cx - 3)} ${y + 0.8} ${cx} ${y + 0.8}`, 0.65, 0.9)).join("")
            + line(`M ${cx} 340 L ${cx} 354`, c, 2.4) + flower(cx, 347.4, "#fff59d", 0.84, "#ff8fab") + twinkle(f1(cx + 9), 341, 2.6);
          break;
        case "ballet":
          o += line(`M ${f1(cx - 6.4)} 349 L ${f1(cx + 6.4)} 331 M ${f1(cx + 6.4)} 349 L ${f1(cx - 6.4)} 331 M ${f1(cx - 6.4)} 331 L ${f1(cx + 5.4)} 315 M ${f1(cx + 6.4)} 331 L ${f1(cx - 5.4)} 315 M ${f1(cx - 6)} 315 L ${f1(cx + 6)} 315`, dark(c, 0.16), 2.8)
            + glint(`M ${f1(cx - 5.6)} 347.6 L ${f1(cx + 5.4)} 332 M ${f1(cx - 5.6)} 329.6 L ${f1(cx + 4.4)} 316.4`, 0.6, 0.8)
            + body(349, { gloss: true }) + stitch(`M ${f1(cx - 9.4)} 352 Q ${cx} 356.4 ${f1(cx + 9.4)} 352`, "#ffffff") + shine(cx, 357, 0.8) + bow(cx, 348, dark(c, 0.1), 0.4) + bow(f1(cx + 6), 315, dark(c, 0.1), 0.28);
          break;
        default: o += body(340);
      }
      return o + toe(cx);
    }).join("") + `</g>`;
  }

  // ───────── 모자 ─────────
  const COVER = new Set(["straw", "cap", "beanie", "beret", "berrycap"]);
  // 캐릭터 머리띠 위 그림의 높이 (세로로 긴 그림은 조금 위로 올려서 앞머리를 덜 가리게)
  const CHARBAND_Y = { melody: 16, kuromi: 18, hachu: 24, chiikawa: 25 };
  function drawHat(it, p) {
    const c = it.color, L = edge(c), c2 = it.color2 || light(c, 0.55), f = p.fill(it);
    // 새틴 머리띠 (rim: 테두리 색. 까만 머리띠는 분홍 테두리라야 까만 머리 위에서 보여요)
    const band = (col, rim = edge(col)) => line("M 56 68 Q 58 30 100 28 Q 142 30 144 68", rim, 8.4) + line("M 56 68 Q 58 30 100 28 Q 142 30 144 68", col, 5.4)
      + glint("M 59 60 Q 63 36 91 30.6", 0.75, 1.5) + glint("M 120 31.6 Q 131 35 136 43", 0.45, 1.2);
    switch (it.shape) {
      case "straw": {
        const brim = "M 24 58 C 24 49.6 58 43 100 43 C 142 43 176 49.6 176 58 C 176 66.4 142 73.4 100 73.4 C 58 73.4 24 66.4 24 58 Z";
        return `<ellipse cx="100" cy="72" rx="48" ry="7" fill="${SHADE}" opacity=".14"/>` + cloth(p, brim, c, c, { weave: true })
          + line("M 33 58.6 C 36 51.6 66 47 100 47 C 134 47 164 51.6 167 58.6 C 164 65 134 69.4 100 69.4 C 66 69.4 36 65 33 58.6", L, 0.9, 0.5) + stitch("M 28 59 C 30 66 62 71 100 71 C 138 71 170 66 172 59", "#fff4cc")
          + cloth(p, "M 62 58 C 60 29 74 16 100 16 C 126 16 140 29 138 58 Q 100 66 62 58 Z", c, c, { weave: true }) + glint("M 72 40 C 76 28 84 22.6 96 21", 0.55, 3)
          + cloth(p, "M 62 46 Q 100 53 138 46 L 138.4 56.4 Q 100 64.4 61.6 56.4 Z", c2, c2, { gloss: true }) + bow(130, 52, c2, 0.9) + flower(72, 52, "#ffffff", 1.25) + flower(81, 55, "#ffd1e0", 0.9) + leaf(66, 55, 150, 0.9);
      }
      case "cap":
        return cloth(p, "M 54 70 C 54 36 72 20 100 20 C 128 20 146 36 146 70 Q 100 60 54 70 Z", f, c)
          + line("M 100 22 L 100 63 M 77 26.6 Q 69.6 46 71.6 66 M 123 26.6 Q 130.4 46 128.4 66", L, 1, 0.7) + stitch("M 102.6 23 L 102.6 62 M 79.6 27 Q 72.6 46 74.4 65.6 M 125.8 28 Q 133 46 131 66.4", "#ffffff", 0.75)
          + glint("M 66 50 C 69 36 78 28 90 25", 0.5, 4) + button(100, 21, 3.8, c)
          + heart(100, 44.6, 7, "#ffffff", "#e7c3d4") + heart(100, 44.6, 4.2, "#ff9dbd")
          + cloth(p, "M 52 70 Q 100 57 148 70 Q 155 82.4 142 84.4 Q 100 72.6 58 84.4 Q 45 82.4 52 70 Z", dark(c, 0.12), c, { gloss: true }) + stitch("M 52.6 76.6 Q 100 64 147.4 76.6", "#ffffff", 0.8);
      case "beanie": {
        let fluff = "";
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6;
          fluff += `<circle cx="${f1(100 + 10 * Math.cos(a))}" cy="${f1(15 + 10 * Math.sin(a))}" r="5" fill="${c2}" stroke="${dark(c, 0.12)}" stroke-width="1"/>`;
        }
        return fluff + `<circle cx="100" cy="15" r="11.4" fill="${c2}"/>` + [[95, 10], [102, 8], [94, 16], [105, 15], [99, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#ffffff"/>`).join("")
          + cloth(p, "M 52 76 C 50 40 70 20 100 20 C 130 20 150 40 148 76 Q 100 68 52 76 Z", f, c, { knit: 0.75 })
          + crease("M 76 28 Q 69 44 70.6 63 M 100 22 L 100 58 M 124 28 Q 131 44 129.4 63", 0.26, 2) + glint("M 63 52 C 66 38 75 29 87 25.4", 0.45, 3.4)
          + cloth(p, "M 49 61.6 Q 100 51.6 151 61.6 L 151 80.4 Q 100 70.4 49 80.4 Z", dark(c, 0.08), c, { rib: true })
          + heart(124, 68.6, 4, "#ffffff", "#cfe0ee");
      }
      case "crown": {
        const d = "M 70 48.6 L 67.6 21.6 L 82 35 L 92 11.6 L 100 30.6 L 108 11.6 L 118 35 L 132.4 21.6 L 130 48.6 Q 100 42 70 48.6 Z";
        return cloth(p, d, p.gold(), "#e0a21c", { gloss: true, edge: "#a9740d" })
          + line("M 71.4 43.4 Q 100 36.8 128.6 43.4", "#fff3bd", 1.2) + line("M 72.6 39.4 L 82.6 41 M 117.4 41 L 127.4 39.4", "#a9740d", 0.8, 0.7)
          + glint("M 72 30 L 74 41 M 91.4 19 L 87.4 31 M 108.6 19 L 111 27", 0.8, 1.3)
          + [[67.6, 21], [92, 11], [108, 11], [132.4, 21]].map(([x, y]) => gem(x, y, 3.5, "#ffe27a")).join("")
          + gem(100, 38.4, 4.8, "#ff5fa8") + gem(83.6, 41.4, 3.3, "#4fc3f7") + gem(116.4, 41.4, 3.3, "#7ed68a")
          + [76, 91.6, 108.4, 124].map((x) => `<circle cx="${x}" cy="${f1(44.6 - (x > 80 && x < 120 ? 1.6 : 0))}" r="1.2" fill="#ffffff"/>`).join("")
          + twinkle(122, 16, 4.6) + twinkle(77, 26, 3.2) + twinkle(100, 22, 2.4);
      }
      case "bunny":
        return [[78, -12], [122, 12]].map(([x, r]) => `<g transform="rotate(${r} ${x} 4)">`
          + cloth(p, `M ${x} -24 C ${x + 13} -24 ${x + 11} 12 ${x + 6} 28 L ${x - 6} 28 C ${x - 11} 12 ${x - 13} -24 ${x} -24 Z`, c, c)
          + cloth(p, `M ${x} -16 C ${x + 7} -16 ${x + 6} 8 ${x + 3} 22 L ${x - 3} 22 C ${x - 6} 8 ${x - 7} -16 ${x} -16 Z`, c2, c2, { gloss: true, w: 0.8 })
          + `</g>`).join("") + band(c) + bow(122, 33, c2, 0.72) + twinkle(66, -8, 3.4, "#ffd1e0");
      case "cat": {
        const ear = "M 62 46 Q 61 24 65.4 12 Q 80 18 90.4 32 Z", inEar = "M 67.4 39 Q 67.4 27 69.6 20.4 Q 78 25 83.4 32.4 Z";
        return both(cloth(p, ear, c, c, { gloss: true, edge: c2 }) + cloth(p, inEar, c2, c2) + line("M 70 36 L 72 28 M 73.6 36 L 78 30", "#ffffff", 0.9, 0.8)) + band(c, c2) + gem(127, 33.6, 3.6, "#ffd54f") + twinkle(66, 20, 2.6, "#ffffff", 0.8);
      }
      case "bow": return bow(128, 40, c, 2.15) + twinkle(147, 22, 4.4, "#fff3a8") + twinkle(108, 26, 2.8);
      case "flowers": {
        const cols = ["#ff8fab", "#fff3a0", "#ce93d8", "#ffffff", "#90caf9", "#ffcc80"];
        let o = line("M 54 70 Q 56 26 100 26 Q 144 26 146 70", dark(c, 0.18), 4.4) + line("M 54 70 Q 56 26 100 26 Q 144 26 146 70", c, 2.6);
        for (let k = 0; k < 8; k++) {
          const a = Math.PI + ((k + 0.5) / 8) * Math.PI;
          const x = f1(100 + 48 * Math.cos(a)), y = f1(72 + 44 * Math.sin(a)), deg = f1((a * 180) / Math.PI + 90);
          o += leaf(x, y, deg + 20, 1.35) + leaf(x, y, deg + 190, 1.2);
        }
        for (let k = 0; k <= 8; k++) {
          const a = Math.PI + (k / 8) * Math.PI;
          const x = f1(100 + 48 * Math.cos(a)), y = f1(72 + 44 * Math.sin(a)), col = cols[k % cols.length];
          o += flower(x, y, dark(col, 0.14), 2.3, col) + flower(x, y, col, 1.65, "#ffca28");
        }
        return o + twinkle(77, 30, 3) + twinkle(139, 47, 2.4);
      }
      case "beret":
        return `<g transform="rotate(-8 100 40)">` + cloth(p, "M 46 52 C 46 28 66 18 100 18 C 138 18 158 30 156 46 C 152 60 128 62.4 100 62.4 C 64 62.4 48 63 46 52 Z", c, c, { gloss: true })
          + crease("M 60 56 Q 80 48 100 49 M 112 24 Q 140 28 150 42", 0.18, 2.4) + glint("M 56 42 C 62 28 78 23 94 22.4", 0.55, 4)
          + cloth(p, "M 52.6 55.4 Q 100 67 148 55.6 L 146.6 61 Q 100 73 54.4 61 Z", dark(c, 0.14), c)
          + line("M 100 19 Q 99.6 12 103.4 8", L, 4.2) + line("M 100 19 Q 99.6 12 103.4 8", c, 2) + `</g>`
          + gem(127, 51, 4, "#ffd54f") + flower(118.6, 53.6, "#ffffff", 0.9);
      case "berrycap": {
        let o = cloth(p, "M 52 78 C 46 36 68 16 100 16 C 132 16 154 36 148 78 Q 100 66 52 78 Z", c, c, { gloss: true });
        for (const [x, y] of [[70, 50], [86, 38], [100, 54], [114, 38], [130, 50], [78, 66], [122, 66], [100, 30], [62, 64], [138, 64]]) o += `<ellipse cx="${x}" cy="${y + 0.8}" rx="2.3" ry="3.1" fill="#a81d2e" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="1.8" ry="2.6" fill="#ffe082"/><circle cx="${x - 0.5}" cy="${y - 0.8}" r=".6" fill="#ffffff"/>`;
        return o + glint("M 62 52 C 66 36 76 27 88 23", 0.5, 4)
          + cloth(p, "M 74 28 Q 82 22 88 13.6 Q 91 18 93 22 Q 97 15 100 7 Q 103 15 107 22 Q 109 18 112 13.6 Q 118 22 126 28 Q 116 28.6 112 33.6 Q 106 28 100 32.6 Q 94 28 88 33.6 Q 84 28.6 74 28 Z", "#6cc072", "#4a9a52")
          + line("M 100 9 Q 99.6 3 103.6 -.4", "#3d8a45", 3.2) + flower(126, 30, "#ffffff", 1);
      }
      case "starpins": {
        const pin = (x, y, r, col) => line(`M ${x - r * 1.4} ${y + r * 0.9} L ${x} ${y}`, "#d9dbe6", 2.2) + star(x, y, r, col, dark(col, 0.32)) + star(x, y + 0.4, r * 0.54, light(col, 0.55)) + `<circle cx="${f1(x - r * 0.24)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.17)}" fill="#ffffff"/>`;
        return pin(126, 48, 8.6, c) + pin(140.4, 66, 6.8, "#ff8fab") + pin(109.6, 37.4, 5.8, "#90caf9") + twinkle(137, 39, 3.4) + twinkle(150, 56, 2.4, "#fff3a8") + twinkle(117, 56, 2);
      }
      // 캐릭터 머리띠: 색 머리띠 + 정수리에 캐릭터 그림 (진짜 그림 파일이 있으면 그 그림)
      case "charband": case "hachuband": {
        const name = it.motif || "hachu";
        return band(c, it.color2 || edge(c)) + motif(name, 100, CHARBAND_Y[name] ?? 24, 1.5) + twinkle(131, 25, 3.6, "#fff3a8") + twinkle(68, 31, 2.8);
      }
      default: return "";
    }
  }

  // ───────── 머리 ─────────
  // 머리 조각: 모양 + 짙은 결 + 밝은 결
  const HB = {
    head: ["M 50 92 Q 46 24 100 24 Q 154 24 150 92 Q 150 112 138 120 Q 126 125 116 118 L 84 118 Q 74 125 62 120 Q 50 112 50 92 Z",
      ["M 53 94 C 53 104 56 112 62 116", "M 147 94 C 147 104 144 112 138 116"], []],
    long: ["M 50 90 Q 46 24 100 24 Q 154 24 150 90 C 154 118 147 138 156 160 C 166 182 155 202 163 217 Q 150 231 138 220 Q 128 233 116 222 Q 100 233 84 222 Q 72 233 62 220 Q 50 231 37 217 C 45 202 34 182 44 160 C 53 138 46 118 50 90 Z",
      ["M 55 100 C 50 128 60 150 50 172 C 44 188 52 204 47 215", "M 66 124 C 60 148 72 170 62 192 C 58 204 66 214 63 221", "M 80 150 C 74 172 86 188 78 208", "M 145 100 C 150 128 140 150 150 172 C 156 188 148 204 153 215", "M 134 124 C 140 148 128 170 138 192 C 142 204 134 214 137 221", "M 120 150 C 126 172 114 188 122 208", "M 100 168 C 98 186 103 204 100 222"],
      ["M 52 114 C 49 136 57 152 50 172", "M 71 148 C 67 166 76 182 69 200", "M 148 114 C 151 136 143 152 150 172", "M 129 148 C 133 166 124 182 131 200", "M 92 176 C 90 190 95 204 92 214"]],
    bob: ["M 48 92 Q 44 28 100 28 Q 156 28 152 92 C 154 106 156 122 155 131.6 Q 147 142.6 136 136 Q 118 143 100 138 Q 82 143 64 136 Q 53 142.6 45 131.6 C 44 122 46 106 48 92 Z",
      ["M 52 96 C 50 112 52 126 49.6 134", "M 60 108 C 58 120 61.6 130 60 137", "M 72 116 L 73 137", "M 148 96 C 150 112 148 126 150.4 134", "M 140 108 C 142 120 138.4 130 140 137", "M 128 116 L 127 137"],
      ["M 56 100 C 54.6 114 56.6 124 54 133", "M 144 100 C 145.4 114 143.4 124 146 133"]],
    short: ["M 50 92 Q 46 30 100 30 Q 154 30 150 92 L 151 113.6 Q 146 122.6 140 114.4 L 60 114.4 Q 54 122.6 49 113.6 Z",
      ["M 54 94 C 53 104 55 110 55.6 116", "M 62 100 L 63 113", "M 146 94 C 147 104 145 110 144.4 116", "M 138 100 L 137 113"], ["M 58 96 L 59.6 111", "M 142 96 L 140.4 111"]],
    wavy: ["M 50 90 Q 46 24 100 24 Q 154 24 150 90 Q 167 118 154 146 Q 171 178 159 210 Q 149 223 139 217 Q 130 233 115 224 Q 100 235 85 224 Q 70 233 61 217 Q 51 223 41 210 Q 29 178 46 146 Q 33 118 50 90 Z",
      ["M 56 110 C 68 126 45 144 58 160 C 71 176 46 192 56 212", "M 144 110 C 132 126 155 144 142 160 C 129 176 154 192 144 212", "M 70 146 C 82 164 60 182 74 198 C 82 208 72 214 76 220", "M 130 146 C 118 164 140 182 126 198 C 118 208 128 214 124 220", "M 92 172 C 100 188 84 202 94 220", "M 108 172 C 100 188 116 202 106 220"],
      ["M 50 120 C 62 136 42 152 52 168 C 60 180 48 192 50 200", "M 150 120 C 138 136 158 152 148 168 C 140 180 152 192 150 200", "M 76 164 C 82 176 68 188 78 202", "M 124 164 C 118 176 132 188 122 202"]],
    princess: ["M 50 90 Q 46 28 100 28 Q 154 28 150 90 L 154 194 Q 100 210 46 194 Z",
      ["M 55 104 C 52 138 54 170 50 193", "M 65 128 C 62 158 66 182 62 199", "M 78 156 C 76 176 80 192 78 203", "M 145 104 C 148 138 146 170 150 193", "M 135 128 C 138 158 134 182 138 199", "M 122 156 C 124 176 120 192 122 203", "M 100 176 L 100 205"],
      ["M 59 124 C 56 150 59 174 56 192", "M 141 124 C 144 150 141 174 144 192"]],
    boy: ["M 52 94 C 44 56 60 22 100 20 C 142 22 156 56 148 94 C 147 87 144.6 82 141 78 L 134 70 L 66 70 L 59 78 C 55.4 82 53 87 52 94 Z", // 뒷머리가 귀 아래로 내려오지 않게
      ["M 56 74 C 57 58 64 46 76 37", "M 144 74 C 143 58 136 46 124 37"], []],
    jadoo: ["M 48 92 Q 44 28 100 28 Q 156 28 152 92 L 153 120 Q 146 128.4 138 122 L 62 122 Q 54 128.4 47 120 Z", // 턱까지 오는 짧은 단발
      ["M 51.6 96 L 53.6 121", "M 62 104 L 63.4 121", "M 148.4 96 L 146.4 121", "M 138 104 L 136.6 121"], ["M 56 98 L 58 119", "M 144 98 L 142 119"]],
  };
  // 앞머리: 이마만 덮고, 옆은 얼굴 테두리(가운데 100,82 · 가로 47 · 세로 46) 바깥으로만 내려와요 (볼을 가리지 않게)
  const HF = {
    bangs: ["M 50 92 C 42 52 62 24 102 24 C 140 24 158 52 150 92 C 149 79 145 67 136.6 57.4 C 129.6 49.8 121 42.4 112 36.4 C 112 47 107 57 98 64.6 C 90 71.4 80 75.6 69.4 76.4 C 73.6 72.4 76 68.4 76 64.4 C 68.6 70 62.4 74.6 58.8 80.4 C 54.8 84.4 52 88 50 92 Z",
      ["M 112 36.4 C 99 46 84 59 70 75", "M 108 32 C 91 38 69 51 57.6 73", "M 112 36.4 C 114 48 108 58 99 64", "M 114 36.4 C 126 44 137 55 143 68", "M 116 33 C 132 38 144.6 49 146.4 70", "M 97 27 C 76 31 59 45 53 70", "M 128 36 C 140 44 148 56 148.6 74"],
      ["M 104 35 C 90 43 76 53 66 66", "M 93 29 C 76 34 64 44 58 57", "M 121 39 C 130 45 137.6 54 140.6 61"]],
    side: ["M 50 92 C 42 52 62 24 102 24 C 140 24 158 52 150 92 C 148.6 76 142 62.4 130 52 C 123 46 117 40.6 112 36.4 C 105 48 91.6 58.4 76 64.4 C 65 69 57 78.6 50 92 Z",
      ["M 112 36.4 C 100 48 84 58 64 68", "M 106 31 C 90 38 70 49 55 70", "M 98 27 C 78 32 62 45 54 64", "M 117 34 C 130 42 142 54 147.6 73", "M 124 32 C 138 40 148 54 149 76"],
      ["M 104 38 C 90 48 76 56 65 63", "M 94 30 C 78 36 66 45 59 56", "M 124 40 C 133 47 140 56 143.6 65"]],
    blunt: ["M 50 92 Q 44 30 100 29 Q 156 30 150 92 Q 149 78 145 69 Q 100 75.6 55 69 Q 51 78 50 92 Z", // 일자 앞머리 (자두 머리)
      ["M 98 31 C 96 46 95 58 95 72", "M 108 31 C 110 46 112 58 112 71.6", "M 88 33 C 82 46 79 58 78 71", "M 118 34 C 126 46 129.6 58 130 70.4", "M 76 38 C 68 48 63.6 58 63 69.6", "M 127 40 C 137 50 141.4 60 142 69.6"],
      ["M 92 40 C 89 52 88 62 88 71", "M 118 42 C 121 52 122 62 122 71", "M 72 46 C 69 54 70 62 70.4 69"]],
    // 남자 머리: 층을 낸 갈래 머리, 앞머리는 한쪽으로 쓸려 내려오고 옆머리는 귀 위에서 끝
    boy: ["M 53.4 95 C 50 85 48.2 75 49.8 65 C 47.4 63 45.8 59.6 45.6 56 C 48.4 57.4 50.2 57 51.8 55.4 C 52 40 62 28 74 24.4 C 73 22 71.2 20.8 69 20.4 C 74 18.4 78.6 19 81.4 20.8 C 88.6 15.4 100.4 13.8 112 16.4 C 114.6 13.8 117.8 12.8 121.6 13.6 C 119 15.4 118 17 118.4 18.6 C 134 22.6 147.4 33.6 150.8 50 C 153.4 52.4 155.4 55.6 156 59.4 C 153.8 58 152.2 57.8 151 58.8 C 153.8 69 151.8 83 146.6 95 C 146.2 87.6 144.6 81.6 142.4 77.6 C 141.4 82 139 85.6 136.2 87 C 137.4 79.4 135.8 72.4 132.6 67.4 C 131.4 72.8 128.4 77 124.4 78.8 C 125.6 71.4 123 64.8 118.6 60.4 C 116.2 67.4 110.4 73.6 102.6 77 C 105.8 71.4 106.6 66 105.2 61.4 C 98.6 69.2 89.2 73.8 79 75 C 82.8 71 84.6 66.8 84.8 63 C 78.4 68.6 71.4 70.4 65.6 70.6 C 61.8 75 59.8 80.2 59.6 86 C 57.2 88.2 55.2 91.2 53.4 95 Z",
      ["M 116 22 C 100 30 86 44 82 60", "M 120 26 C 112 36 106 48 105 60", "M 124 28 C 128 40 126 52 119 62", "M 132 34 C 142 46 142 62 133 70", "M 108 20 C 90 22 72 34 64 50", "M 92 19 C 72 24 58 38 54 56", "M 140 36 C 150 50 152 70 147 86", "M 66 46 C 58 54 55 64 54.6 76"],
      ["M 110 24 C 96 32 84 44 74 62", "M 116 30 C 108 42 102 52 96 62", "M 130 36 C 136 46 137 58 132 66", "M 86 24 C 74 30 64 40 58 52", "M 144 56 C 146 64 146 72 144 78"]],
  };
  // 앞으로 내려온 옆머리: 귀를 덮고 어깨 위로 내려오되, 얼굴 테두리 안으로는 들어오지 않아요
  // 얼굴 옆으로 살짝 내려온 잔머리 (얼굴선을 갸름하게)
  const WISP = ["M 57.6 61 C 51.4 73 49.4 90 52 106 C 52.8 110.6 54.8 114.4 57.6 117 C 55.4 108.6 54.6 98 55.8 88 C 56.8 78 59.2 70 63.4 63.6 Z", ["M 57 68 C 53.4 80 52.6 95 54.4 108"], ["M 59.4 66 C 55.8 76 54.4 88 54.6 99"]];
  const LOCK = ["M 66 48 C 52 62 43.6 98 45.6 121 C 47.6 142 39.6 160 44 178 C 46.6 190.6 54.6 198.6 63 196 C 55 187 54.4 173 60.6 159.6 C 66.4 143.4 56.4 126 56.2 108 C 56.2 91 60 70 75 49 Z", ["M 58.4 76 C 50 95 51.4 117 53.6 134 C 55.6 150 46.4 163 49.4 180"], ["M 53.8 85 C 48.4 101 49.6 119 51.8 135", "M 52 156 C 46.8 168 48.4 181 53.6 189"]];
  const LOCK_WAVY = ["M 66 48 C 51 62 40.6 98 46.6 116 C 51 130 38.6 142 43 158 C 46.4 172 38.6 185 49 197 C 53.6 201.6 60.4 201.6 65 197 C 54.6 191 55.6 179 60.8 168 C 66 156 55.4 146 57.4 134 C 62 122 53.6 110 55.4 96 C 56.8 82 61.6 66 75 49 Z", ["M 58 74 C 47 90 49.4 104 52.6 116 C 55.6 130 43.8 144 48 160 C 51.4 172 44 185 52.4 194"], ["M 52.6 86 C 47.2 97 49.2 108 52.4 116", "M 51.4 141 C 46 151 48 161 51.4 170", "M 47.4 182 C 47 188 50.4 193 55 196"]];
  const TAIL_LOW = ["M 56 100 Q 30 122 33 162 Q 35 190 50 202 Q 46 172 57 150 Q 66 128 64 106 Z", ["M 57 108 C 42 126 38 148 40 168 C 41 182 45 192 49 199", "M 61 114 C 52 132 45.6 150 45.6 173"], ["M 52 117 C 40 134 36.4 150 37 166"]];
  const TAIL_HIGH = ["M 66 50 Q 30 38 24 80 Q 20 122 38 152 Q 36 112 48 86 Q 56 68 72 58 Z", ["M 66 54 C 40 52 28 76 28 100 C 28 122 32 137 36.6 147", "M 68 58 C 50 62 40 80 37.6 104"], ["M 56 49.6 C 37 55 27 74 26.6 94"]];
  const PONY = ["M 106 30 Q 152 8 162 58 Q 168 110 150 152 Q 152 104 140 74 Q 128 48 108 40 Z", ["M 110 33.6 C 140 23 156 47 158.4 74 C 160.4 104 156 128 151 146", "M 112 37.6 C 134 38 146 58 149 82 C 152 106 152 126 150.4 142"], ["M 120 27.4 C 142 23 154.4 40 158.4 61", "M 156 96 C 156 112 154.6 124 153 134"]];
  const SIDEPONY = ["M 140 64 Q 178 72 173 130 Q 170 176 156 198 Q 158 156 153 128 Q 149 100 141 84 Z", ["M 145 70 C 170 82 168 116 166 140 C 164 166 160 184 157.4 194", "M 143 78 C 158 92 160 120 160 148"], ["M 153 70.6 C 170 82 172 104 170 124", "M 164 144 C 163 158 161 170 159 180"]]; // 뒤에 그려서 얼굴 뒤로 지나가요
  const JADOO_TAIL = ["M 58 52 Q 40 38 22 42 Q 32 50 28 58 Q 42 62 56 68 Z", ["M 55 56 C 45 48 36 45 26 45", "M 55 62 C 46 57.6 40 56 31 55.6"], []];                           // 자두 머리: 귀 위에서 옆으로 뻗친 짧은 꽁지
  const CURLS_BACK = [[50, 70], [58, 46], [76, 30], [100, 24], [124, 30], [142, 46], [150, 70], [154, 96], [152, 122], [146, 144], [48, 96], [48, 122], [54, 144], [70, 150], [130, 150]];
  const CURLS_FRONT = [[62, 64], [76, 56], [92, 53], [108, 53], [124, 56], [138, 64]];

  const hairEdge = (col) => dark(col, 0.45);
  // 윤기 색: 어두운 머리는 구릿빛, 밝은 머리는 크림빛
  const hairHi = (col) => (lum(col) < 0.3 ? mix(col, "#bd7a40", 0.66) : lum(col) < 0.55 ? mix(col, "#f6ae62", 0.62) : mix(col, "#fff0d2", 0.56));
  function lock(p, [d, dk = [], lt = []], col) {
    const hi = hairHi(col);
    return path(d, p.hair(col)) + path(d, p.side(), ` opacity=".55"`)
      + dk.map((s) => line(s, dark(col, 0.34), 1, 0.55)).join("")
      + lt.map((s) => line(s, hi, 3.8, 0.52) + line(s, light(hi, 0.4), 1, 0.85)).join("") // 넓은 윤기 줄 + 가는 빛
      + line(d, hairEdge(col), 1.15);
  }
  // 앞머리 + 이마에 떨어지는 옅은 그림자
  const fringe = (p, piece, col) => path(piece[0], "#a8473f", ` opacity=".14" transform="translate(0 3.2)"`) + lock(p, piece, col);
  // 동그랗게 말린 머리 한 덩이
  const curl = (p, x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.hair(col)}" stroke="${hairEdge(col)}" stroke-width="1.1"/>`
    + line(`M ${f1(x - r * 0.62)} ${y} C ${f1(x - r * 0.6)} ${f1(y - r * 0.7)} ${f1(x + r * 0.62)} ${f1(y - r * 0.68)} ${f1(x + r * 0.6)} ${y} C ${f1(x + r * 0.58)} ${f1(y + r * 0.55)} ${f1(x - r * 0.2)} ${f1(y + r * 0.58)} ${f1(x - r * 0.24)} ${f1(y + r * 0.06)}`, texture(col), 1.25, 0.85)
    + line(`M ${f1(x - r * 0.6)} ${f1(y - r * 0.44)} Q ${f1(x - r * 0.2)} ${f1(y - r * 0.82)} ${f1(x + r * 0.28)} ${f1(y - r * 0.72)}`, hairHi(col), 2, 0.75);

  // 뿌까 머리: 땋은 머리를 돌돌 말아 올린 동그란 머리 (바깥 고리에 땋은 마디 8개 + 안쪽 고리 4개)
  // 땋은 마디의 줄 색: 까만 머리에는 밝은 줄, 밝은 머리에는 진한 줄 (테두리 색만으로는 까만 머리에서 안 보여요)
  const texture = (col) => (lum(col) < 0.4 ? light(col, 0.32) : dark(col, 0.3));
  function braidBun(p, x, y, r, col) {
    let o = `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.hair(col)}" stroke="${hairEdge(col)}" stroke-width="1.2"/>`;
    const T = texture(col);
    const ring = (n, rr, rx, ry, w) => {
      for (let k = 0; k < n; k++) {
        const a = (k * 2 * Math.PI) / n;
        const cx = f1(x + rr * Math.cos(a)), cy = f1(y + rr * Math.sin(a));
        o += `<ellipse cx="${cx}" cy="${cy}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(${f1((a * 180) / Math.PI + 90)} ${cx} ${cy})" fill="${p.hair(col)}" stroke="${T}" stroke-width="${w}"/>`;
      }
    };
    ring(8, r * 0.64, r * 0.36, r * 0.24, 1.3);
    ring(4, r * 0.24, r * 0.24, r * 0.16, 1.1);
    return o + line(`M ${f1(x - r * 0.62)} ${f1(y - r * 0.5)} Q ${x} ${f1(y - r * 0.98)} ${f1(x + r * 0.5)} ${f1(y - r * 0.6)}`, hairHi(col), 2.2, 0.75) + twinkle(f1(x - r * 0.36), f1(y - r * 0.55), 3, "#ffffff", 0.8);
  }
  function braid(p, x0, y0, x1, y1, n, col) {
    let o = "";
    const T = texture(col), L = hairEdge(col);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const x = f1(x0 + (x1 - x0) * t + (k % 2 ? 1.5 : -1.5)), y = f1(y0 + (y1 - y0) * t);
      // 마디 하나 + 안쪽 땋은 결 (V 모양) + 빛
      o += `<ellipse cx="${x}" cy="${y}" rx="8" ry="9" fill="${p.hair(col)}" stroke="${L}" stroke-width="1.1"/>`
        + line(`M ${f1(x - 5.6)} ${f1(y - 4.4)} Q ${f1(x - 1)} ${f1(y - 0.6)} ${x} ${f1(y + 6)} Q ${f1(x + 1)} ${f1(y - 0.6)} ${f1(x + 5.6)} ${f1(y - 4.4)}`, T, 1.3, 0.85)
        + line(`M ${f1(x - 5.4)} ${f1(y + 0.4)} Q ${f1(x - 4.6)} ${f1(y + 3.4)} ${f1(x - 2.8)} ${f1(y + 4.8)}`, hairHi(col), 1.8, 0.65);
    }
    return o + lock(p, [`M ${x1 - 6} ${y1 + 8} Q ${x1 - 7} ${y1 + 18} ${x1} ${y1 + 24} Q ${x1 + 7} ${y1 + 18} ${x1 + 6} ${y1 + 8} Z`, [`M ${x1} ${y1 + 11} L ${x1} ${y1 + 21}`], []], col) + tie(x1, y1 + 8);
  }
  function hairBack(p, id, col, cover) {
    const s = (piece) => lock(p, piece, col);
    const bun = (x, y, r) => (cover ? "" : `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.hair(col)}" stroke="${hairEdge(col)}" stroke-width="1.2"/>`
      + line(`M ${f1(x - r * 0.72)} ${f1(y + r * 0.1)} C ${f1(x - r * 0.5)} ${f1(y - r * 0.72)} ${f1(x + r * 0.66)} ${f1(y - r * 0.62)} ${f1(x + r * 0.56)} ${f1(y + r * 0.06)} C ${f1(x + r * 0.5)} ${f1(y + r * 0.56)} ${f1(x - r * 0.26)} ${f1(y + r * 0.5)} ${f1(x - r * 0.2)} ${f1(y + r * 0.02)}`, dark(col, 0.34), 1.15, 0.75)
      + line(`M ${f1(x - r * 0.88)} ${f1(y + r * 0.34)} Q ${f1(x - r * 0.2)} ${f1(y + r * 0.9)} ${f1(x + r * 0.76)} ${f1(y + r * 0.46)}`, dark(col, 0.34), 1, 0.6)
      + line(`M ${f1(x - r * 0.64)} ${f1(y - r * 0.48)} Q ${f1(x - r * 0.2)} ${f1(y - r * 0.86)} ${f1(x + r * 0.34)} ${f1(y - r * 0.74)}`, hairHi(col), 2.4, 0.75));
    switch (id) {
      case "long": case "halfup": return s(HB.long);
      case "twinlow": return both(s(TAIL_LOW)) + s(HB.head);
      case "twinhigh": return both(s(TAIL_HIGH)) + s(HB.head);
      case "pony": return s(PONY) + s(HB.head);
      case "bun": return bun(100, 20, 19) + s(HB.head);
      case "spacebuns": return bun(64, 36, 15) + bun(136, 36, 15) + s(HB.head);
      case "bob": return s(HB.bob);
      case "wavy": return s(HB.wavy);
      case "short": return s(HB.short);
      case "princess": return s(HB.princess) + [[52, 200], [68, 208], [84, 212], [116, 212], [132, 208], [148, 200]].map(([x, y]) => curl(p, x, y, 10.4, col)).join("");
      case "curly": return CURLS_BACK.map(([x, y]) => curl(p, x, y, 18, col)).join("") + `<ellipse cx="100" cy="88" rx="52" ry="58" fill="${p.hair(col)}"/>`;
      case "sidepony": return s(SIDEPONY) + s(HB.head);
      case "pucca": return s(HB.head);
      case "jadoo": return (cover ? "" : both(s(JADOO_TAIL))) + s(HB.jadoo);
      case "boy": return s(HB.boy);
      default: return s(HB.head);
    }
  }
  // 정수리의 넓은 윤기와 반짝이는 점
  const halo = (p, col) => {
    const c = hairHi(col);
    return `<ellipse cx="80" cy="45" rx="24" ry="9" transform="rotate(-22 80 45)" fill="${p.radial("sheen" + col.slice(1), [[0, light(c, 0.3), 0.7], [1, c, 0]])}"/>`
      + line("M 63 55 C 72 43.6 86 37.6 100 37.6 C 115 37.6 128 43.6 137 55", c, 6.4, 0.34)
      + line("M 69 48.6 C 73.6 43.6 80 40.4 86 39", light(c, 0.45), 2, 0.85)
      + line("M 126 44.6 C 129.6 47 132.4 50 134.4 53", light(c, 0.45), 1.4, 0.6)
      + `<ellipse cx="72.6" cy="44.6" rx="3.4" ry="2.3" transform="rotate(-32 72.6 44.6)" fill="#ffffff" opacity=".92"/>`;
  };
  function hairFront(p, id, col, cover) {
    const s = (piece) => lock(p, piece, col), fr = (piece) => fringe(p, piece, col);
    const wisps = () => both(s(WISP));
    let o;
    switch (id) {
      case "long": case "princess": o = both(s(LOCK)) + fr(HF.bangs); break;
      case "halfup": o = both(s(LOCK)) + fr(HF.bangs) + (cover ? "" : bow(100, 31, "#ff6b9a", 1.15)); break;
      case "twinlow": o = wisps() + fr(HF.bangs) + tie(50, 106) + tie(150, 106); break;
      case "twinhigh": o = wisps() + fr(HF.bangs) + tie(66, 52) + tie(134, 52); break;
      case "pony": o = wisps() + fr(HF.bangs) + (cover ? "" : tie(104.6, 33.4)); break;
      case "bun": o = wisps() + fr(HF.bangs) + (cover ? "" : line("M 87 35.6 Q 100 42.4 113 35.6", "#cf4774", 5) + line("M 87 35.6 Q 100 42.4 113 35.6", "#ff6b9a", 3.2) + bow(113, 36, "#ff6b9a", 0.6)); break;
      // 땋은 머리는 얼굴 옆(귀 아래)에서 시작해 어깨 앞으로 내려와요
      case "braids": o = wisps() + fr(HF.bangs) + braid(p, 47, 108, 45, 196, 7, col) + braid(p, 153, 108, 155, 196, 7, col); break;
      case "sidebraid": o = wisps() + fr(HF.side) + braid(p, 153, 106, 157, 200, 7, col); break;
      case "wavy": o = both(s(LOCK_WAVY)) + fr(HF.side); break;
      case "short": o = wisps() + fr(HF.side); break;
      case "sidepony": o = wisps() + fr(HF.side) + tie(146, 70) + bow(146, 68, "#ff6b9a", 0.6); break;
      case "pucca": // 뿌까 머리: 양쪽에 땋아서 돌돌 만 머리 + 빨간 리본
        o = wisps() + fr(HF.bangs) + (cover ? "" : braidBun(p, 58, 44, 19, col) + braidBun(p, 142, 44, 19, col) + bow(70, 60, "#e53935", 0.62) + bow(130, 60, "#e53935", 0.62));
        break;
      case "jadoo": // 자두 머리: 일자 앞머리 + 짧은 단발 + 옆으로 뻗친 양쪽 꽁지
        o = fr(HF.blunt) + (cover ? "" : tie(56, 59) + tie(144, 59));
        break;
      case "curly": o = fr(["M 50 92 Q 44 30 100 29 Q 156 30 150 92 Q 148 74 138 66 Q 100 58 62 66 Q 52 74 50 92 Z", ["M 70 40 Q 62 48 58 62", "M 130 40 Q 138 48 142 62"], []]) + CURLS_FRONT.map(([x, y]) => curl(p, x, y, 11, col)).join(""); break;
      case "boy": o = fr(HF.boy); break; // 옆으로 넘긴 남자아이 머리
      default: o = wisps() + fr(HF.bangs);
    }
    return o + (id === "boy" ? "" : halo(p, col));
  }
  const hairColor = (c) => HAIR_COLOR[c] || (c && c.startsWith && c.startsWith("#") ? c : HAIR_COLOR.black || "#3a2a24");

  // ───────── 그림 묶기 ─────────
  function wrap(p, inner, vb, opts = {}) {
    const label = opts.label ? `role="img" aria-label="${opts.label}"` : `aria-hidden="true"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="${opts.cls || "doll"}" ${label} preserveAspectRatio="xMidYMid meet"><defs>${p.defs.join("")}</defs>${inner}</svg>`;
  }

  // 정연이 (정우도 같은 몸에 다른 머리·옷)
  function figure(o = {}, opts = {}) {
    const p = new Paint();
    const g = (k) => resolve(o[k]);
    const dress = g("dress");
    const top = dress ? null : g("top");
    const bottom = dress ? null : g("bottom");
    const shoes = g("shoes");
    const hat = g("hat");
    const col = hairColor(o.hairColor);
    const hair = o.hair || "long";
    const cover = !!(hat && COVER.has(hat.shape));
    const headPart = (inner) => `<g class="lay-head" transform="${HEAD_T}">${inner}</g>`;
    let s = headPart(hairBack(p, hair, col, cover)) + bodyBack(p);
    if (!dress && !top) s += underTop(p);
    if (!dress && !bottom) s += underBot(p);
    if (shoes) s += drawShoes(shoes, p);
    if (bottom) s += `<g class="lay-bottom">${drawBottom(bottom, p)}</g>`;
    if (top) s += `<g class="lay-top">${drawTop(top, p)}</g>`;
    if (dress) s += drawDress(dress, p);
    s += hands(p) + headPart(head(p, col, hair === "boy") + hairFront(p, hair, col, cover) + (hair === "boy" ? "" : kidBrows(col, 0.42)) + (hat ? drawHat(hat, p) : ""));
    return wrap(p, s, opts.viewBox || "0 12 200 400", { cls: opts.cls || "doll", label: opts.label });
  }

  // 옷 한 벌만 (가게·옷장 칸)
  function cropFor(it) {
    const tall = { long: 1, princess: 1, longskirt: 1, pants: 1, jeans: 1, leggings: 1, jogger: 1 }; // 발목까지 오는 옷
    switch (it.cat) {
      case "dress": return tall[it.shape] ? "22 126 156 258" : "28 126 144 184";
      case "top": return "38 108 124 136";
      case "bottom": return tall[it.shape] ? "40 192 120 196" : "40 192 120 94";
      case "shoes": return /boots|ballet/.test(it.shape) ? "64 333 72 76" : "70 371 60 40";
      case "hat": return "8 -22 184 170";
      default: return "0 -20 200 400";
    }
  }
  function thumb(item) {
    const it = resolve(item);
    if (!it) return "";
    if (it.cat === "gift") return giftThumb(it);
    const p = new Paint();
    const draw = { dress: drawDress, top: drawTop, bottom: drawBottom, shoes: drawShoes, hat: drawHat }[it.cat];
    return wrap(p, draw ? draw(it, p) : "", cropFor(it), { cls: "thumb" });
  }
  function hairThumb(id, colorId) {
    const p = new Paint();
    const col = hairColor(colorId);
    const s = hairBack(p, id, col, false) + limb(p, "M 94.6 114 L 105.4 114 L 106 140 Q 100 144.4 94 140 Z") + head(p, col, id === "boy") + hairFront(p, id, col, false) + (id === "boy" ? "" : kidBrows(col, 0.42));
    return wrap(p, s, "4 -8 192 244", { cls: "thumb" });
  }

  // ───────── 가족 (선물 옷을 입은 모습) ─────────
  const ROBOT_JUMPER = { cat: "top", shape: "jumper", color: "#42a5f5", color2: "#ffca28", motif: "robot" };
  const TWIN_PANTS = { cat: "bottom", shape: "pants", color: "#5b6f9a", pattern: "denim", pc: "#ffffff" };
  const TWIN_SHOES = { cat: "shoes", shape: "sneaker", color: "#64b5f6" };
  // 가족 선물 옷의 두 벌: 처음 색(base)과, 두 번째 사진부터 입는 새 색(alt). 모양은 같고 색 배합만 달라요 (정우는 로봇 → 자동차)
  const TWIN = {
    base: { top: ROBOT_JUMPER, bottom: TWIN_PANTS, shoes: TWIN_SHOES },
    alt: {
      top: { cat: "top", shape: "jumper", color: "#66bb6a", color2: "#ff8a3d", motif: "car" },
      bottom: { cat: "bottom", shape: "pants", color: "#d3b58a" },
      shoes: { cat: "shoes", shape: "sneaker", color: "#ef5350" },
    },
  };
  const SUIT = {
    base: { suit: "#c9ced6", lapel: "#aeb5c0", shirt: "#ffffff", tie: "#1f2f5c", tieEdge: "#101b3d", tieLine: "#7f93c8", shoe: "#2b2b2b", button: "#8a93a1", lapelLine: "#eef0f5", pocket: "#ffffff" }, // 옅은 회색 양복 + 남색 넥타이
    alt: { suit: "#3d5a8f", lapel: "#324b7a", shirt: "#dcecff", tie: "#d8423c", tieEdge: "#8f231f", tieLine: "#ffd166", shoe: "#7a4a2a", button: "#e0b43a", lapelLine: "#9db4dc", pocket: "#ffd166" }, // 남색 양복 + 빨간 넥타이
  };
  const MOM = {
    base: { dress: "#9fd3f7", flower: "#ffffff", trim: "#ffffff", belt: "#ffffff", bead: "#ffffff", beadLine: "#b9cfe2", shoe: "#f2c6a0" }, // 하늘색 꽃무늬
    alt: { dress: "#c2a9ec", flower: "#ffe066", trim: "#ffffff", belt: "#ffe066", bead: "#ffe066", beadLine: "#cf9f1c", shoe: "#8a67cc" }, // 보라 바탕에 노란 꽃
  };

  // 어른 몸 (viewBox 0 -10 200 450). 팔·다리·손은 왼쪽 모양을 그리고 뒤집어요
  const A = {
    neck: "M 94.4 90 L 105.6 90 L 107 122 Q 100 129 93 122 Z",
    torso: "M 90 119 C 80 122 70 121.6 64 126 L 58 142 L 66 190 L 64 240 L 136 240 L 134 190 L 142 142 L 136 126 C 130 121.6 120 122 110 119 Z",
    arm: "M 72 123.6 C 62 126 58.6 136 56.8 148 C 54.6 170 51 190 48.8 208 C 47 222 45 236 43.6 247 L 52.4 249 C 54.4 236 57 224 59.6 212 C 63 196 66 178 67.2 164 C 68.2 152 70.2 142 75.4 136 Z",
    leg: "M 68 232 C 68.4 268 71 296 73.6 318 C 72.4 338 74.4 374 78.4 410 L 93.8 410 C 95.8 376 98 346 97 322 C 98.8 296 99.6 266 99.6 232 Z",
    momLeg: "M 74 232 C 74.4 262 77 296 79 318 C 77.2 334 78.4 372 82 410 L 90.4 410 C 92.4 376 95.2 346 94 322 C 95.4 296 96.4 266 96.4 232 Z", // 엄마: 가늘게, 발목은 더 가늘게
  };
  // 어른 머리는 아이와 같은 그림(head·머리 모양)을 어른 자리로 옮겨요. 머리 색·모양과 크기만 달라요
  const ADULT = {
    dad: { hair: "boy", color: "#4b2e1f", head: 0.68, slim: 0.92 },
    mom: { hair: "wavy", color: "#7a4a2e", head: 0.7, slim: 0.95 },
  };
  function adultBody(p, who) {
    const mom = who === "mom";
    return both(limb(p, mom ? A.momLeg : A.leg) + line(mom ? "M 81.4 320 Q 86 322 91.4 320" : "M 79 320 Q 85 322.6 91 320", SKIN_D, 1, 0.45)) + both(limb(p, A.arm)) + limb(p, A.torso) + limb(p, A.neck)
      + path("M 93.2 96 Q 100 112 106.8 96 L 107.2 108 Q 100 117 92.8 108 Z", "#d9795f", ` opacity=".24"`);
  }
  const adultHands = (p) => both(`<g transform="translate(-13.2 18.6)">${limb(p, HAND)}${line("M 57.6 240.4 L 58 235.6 M 60.4 242 L 60.6 236.4 M 63.4 242 L 63 237", SKIN_D, 0.55, 0.5)}</g>`);
  function adultShoes(p, color, half = 13.5) {
    return [87, 113].map((cx) => cloth(p, shoe(cx, 404, 424, half), color, color, { gloss: true }) + `<ellipse cx="${cx - 5.4}" cy="415.4" rx="3.8" ry="1.9" transform="rotate(-22 ${cx - 5.4} 415.4)" fill="#ffffff" opacity=".5"/>` + line(`M ${f1(cx - half + 1.1)} 419.6 Q ${cx} 422.4 ${f1(cx + half - 1.1)} 419.6`, dark(color, 0.4), 1.4)).join("");
  }
  function suit(p, c = SUIT.base) {
    const N = c.suit, NL = dark(N, 0.45), o = { edge: NL };
    const sleeve = "M 75 121.6 C 62.4 123 56 134 54 147 C 52 169 48 190 45.4 208 C 43.4 222 41 235 39.4 244 L 55 247.6 C 57.4 236 60 224 63 212 C 66.6 196 70 178 71.2 164 C 72.2 152 74.4 142 81 133 Z";
    const lapel = "M 88 118 L 100 170 L 81.6 146.6 L 85.6 141.6 L 77.4 136.6 L 78 126 Z";
    return cloth(p, "M 66 234 L 134 234 L 134 262 L 126 410 L 103 410 L 100 262 L 97 410 L 74 410 L 66 262 Z", N, N, o)
      + both(glint("M 85.6 270 L 85.8 404", 0.42, 1.4) + crease("M 88.4 270 L 88.4 404", 0.18, 1.2) + crease("M 72 320 Q 82 326 94 321 M 74 392 Q 82 396 94 392", 0.16))
      + adultShoes(p, c.shoe)
      + both(cloth(p, "M 40.6 238 L 56 241.6 L 54.6 249 L 39.2 245.4 Z", c.shirt, c.shirt) + cloth(p, sleeve.replace("39.4 244 L 55 247.6", "40.6 241 L 55.8 244.4"), N, N, o) + crease("M 53 184 Q 61 190 69 183 M 51 193 Q 57 196 65 192", 0.2) + glint("M 62 142 C 57 168 52 194 47.4 218", 0.45, 2.6) + button(46.4, 235.6, 1.5, c.button))
      + cloth(p, A.torso, c.shirt, c.shirt)
      + cloth(p, "M 62 124 L 88 118 L 100 170 L 112 118 L 138 124 L 144 140 C 139.6 180 138 222 141 264 Q 100 272.6 59 264 C 62 222 60.4 180 56 140 Z", N, N, o)
      + both(crease("M 66 160 Q 70 200 66.6 232 M 62 140 Q 70 150 80 150", 0.17, 1.8) + glint("M 74 164 C 76 196 74 230 76 262", 0.35, 3))
      + both(cloth(p, lapel, c.lapel, c.lapel, o) + stitch("M 86.4 121.4 L 96 161", c.lapelLine, 0.9))
      + cloth(p, "M 95 121 L 105 121 L 103 129 L 107 160 L 100 169.4 L 93 160 L 97 129 Z", c.tie, c.tie, { gloss: true, edge: c.tieEdge })
      + line("M 96.4 139 L 103.8 135 M 95.8 149 L 105 143.6 M 95 158 L 105.8 151.6", c.tieLine, 1.1, 0.75) + line("M 97 129 L 103 129", c.tieEdge, 1)
      + both(cloth(p, "M 88.6 116 L 100 123.6 L 93 132 L 85.4 119.6 Z", c.shirt, c.shirt))
      + line("M 100 170 L 100 267", NL, 1.4) + button(104.4, 192, 2.9, c.button) + button(104.4, 214, 2.9, c.button)
      + both(stitch("M 66.4 232 L 86 234", NL, 0.8))
      + path("M 117.6 148.4 L 131.4 148.4 L 129.4 140.6 L 125.4 145 L 122 141.4 Z", c.pocket, ` stroke="${c.button}" stroke-width=".9"`) + line("M 116.8 149 L 132 149", NL, 1.2);
  }
  function momDress(p, look = MOM.base) {
    const it = { color: look.dress, pattern: "flowers", pc: look.flower };
    const f = p.fill(it), c = it.color, T = look.trim;
    const sleeve = "M 75 121.6 C 62.6 123 56.4 134 54.4 147 L 52.2 161.4 Q 60 167.6 70.6 164.4 L 71.6 152 C 72.8 144 75.4 139 81 133 Z";
    return adultShoes(p, look.shoe, 10.4) // 가는 발목에 맞는 갸름한 구두
      + both(cloth(p, sleeve, f, c) + stitch("M 53.8 159.4 Q 60.4 164.6 70 162", T))
      + cloth(p, "M 66 208 L 134 208 C 143 244 151 284 160 322 Q 145.4 331.4 130 327 Q 115.4 334.4 100 330 Q 84.6 334.4 70 327 Q 54.6 331.4 40 322 C 49 284 57 244 66 208 Z", f, c, { gloss: true })
      + skirtFolds(210, 330, 52) + stitch("M 43 316.6 Q 55.4 325 70 321.6 Q 84.6 329 100 324.4 Q 115.4 329 130 321.6 Q 144.6 325 157 316.6", T)
      + cloth(p, "M 86 118 Q 100 134.6 114 118 C 122 120 130 121 136 124 L 142 140 C 137 160 134.4 188 136 214 L 64 214 C 65.6 188 63 160 58 140 L 64 124 C 70 121 78 120 86 118 Z", f, c, { gloss: true })
      + both(crease("M 66 150 Q 74 158 84 154 M 82 176 Q 85 192 82.6 206", 0.2) + glint("M 72 146 C 70 168 73 188 71.6 206", 0.35, 3))
      + line("M 86 118.4 Q 100 135 114 118.4", T, 2.4) + stitch("M 86.6 121.6 Q 100 138.6 113.4 121.6", T)
      + cloth(p, "M 64.4 204.6 Q 100 209 135.6 204.6 L 136 216.4 Q 100 221.4 64 216.4 Z", look.belt, look.belt, { gloss: true }) + bow(118, 212, look.belt, 0.78)
      + [90, 95, 100, 105, 110].map((x, k) => `<circle cx="${x}" cy="${[127.6, 131.4, 132.8, 131.4, 127.6][k]}" r="2" fill="${look.bead}" stroke="${look.beadLine}" stroke-width=".7"/>`).join("");
  }
  function family(who, opts = {}) {
    const set = opts.alt ? "alt" : "base"; // alt: 새 색깔 옷
    if (who === "twin") {
      return figure({ hair: "boy", hairColor: "brown", ...TWIN[set] }, { cls: opts.cls || "doll", label: opts.label, viewBox: opts.viewBox });
    }
    const p = new Paint();
    const a = ADULT[who], boy = who === "dad";
    const headPart = (inner) => `<g class="lay-head" transform="translate(100 104) scale(${a.head}) translate(-100 -134)">${inner}</g>`; // 턱 끝 가까이(134)를 어른 턱 자리(104)에
    const slim = (inner) => `<g transform="translate(100 0) scale(${a.slim} 1) translate(-100 0)">${inner}</g>`; // 마르고 길게
    const s = headPart(hairBack(p, a.hair, a.color, false))
      + slim(adultBody(p, who) + (boy ? suit(p, SUIT[set]) : momDress(p, MOM[set])) + adultHands(p))
      + headPart(head(p, a.color, boy, true) + hairFront(p, a.hair, a.color, false) + (boy ? "" : both(button(58.4, 104, 3.6) + twinkle(55.2, 99.6, 2.6))));
    return wrap(p, s, opts.viewBox || "0 -10 200 450", { cls: opts.cls || "doll", label: opts.label });
  }
  // 키를 맞춰 세울 때 쓰는 몸 크기 (그림 단위). 발바닥이 그림 아래 끝에 오도록 자른 viewBox,
  // top = 머리 꼭대기, feet = 신발 바닥
  const BODY = {
    kid: { viewBox: "0 -20 200 426", w: 200, h: 426, top: 53, feet: 405 },
    adult: { viewBox: "0 -10 200 435", w: 200, h: 435, top: 26, feet: 424 },
  };
  function giftThumb(g) {
    if (g.who === "twin") return thumb(ROBOT_JUMPER);
    const p = new Paint();
    const s = g.who === "dad" ? suit(p) : momDress(p);
    return wrap(p, s, g.who === "dad" ? "30 110 140 210" : "26 110 148 230", { cls: "thumb" });
  }

  // 칸 그림을 그림 크기에 꼭 맞게 (작은 리본·머리핀도 크게 보이게). 화면에 붙인 다음에 불러요
  function fit(root) {
    (root || document).querySelectorAll("svg.thumb:not([data-fit])").forEach((svg) => {
      try {
        const b = svg.getBBox();
        if (!b.width || !b.height) return;
        const pad = Math.max(b.width, b.height) * 0.07 + 3;
        svg.setAttribute("viewBox", `${f1(b.x - pad)} ${f1(b.y - pad)} ${f1(b.width + pad * 2)} ${f1(b.height + pad * 2)}`);
        svg.dataset.fit = "1";
      } catch { /* 안 보이는 곳이면 그대로 */ }
    });
  }

  window.Doll = { figure, thumb, hairThumb, family, giftThumb, fit, byId, resolve, BODY, setCharacterImage, motif: (n) => (MOTIFS[n] ? MOTIFS[n]() : "") };
})();
