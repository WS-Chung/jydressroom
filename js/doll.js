/*
  옷 입히기 그림 (그림 파일 없이 SVG로 바로 그려요)
  - 정연이 한 사람을 같은 자리(viewBox 0 -20 200 400)에 겹겹이 그려서, 옷을 고르면 그 위에 '입혀져요'
    겹 순서: 뒷머리 → 몸 → (속옷) → 신발 → 바지·치마 → 윗옷 → 원피스 → 손 → 얼굴 → 앞머리 → 모자
  - 화풍: 3D 애니메이션 느낌의 만화 캐릭터 (갸름하고 작은 얼굴, 긴 다리, 옅은 테두리의 부드러운 명암).
    여자는 반짝이는 아몬드 눈·활짝 웃는 입·흩날리는 앞머리, 남자는 가늘고 긴 눈·곧은 눈썹·옆으로 넘긴 머리.
    머리는 HEAD_T로 작게, 다리는 LEG_EXT만큼 길게
    · 모든 옷감은 cloth()로 그려요: 바탕(색·무늬) → 둥근 입체 명암 → (비단 광택·뜨개 결) → 같은 색의 진한 테두리
    · 그림자는 검정 대신 자줏빛(SHADE)을 옅게 얹어서 색이 탁해지지 않게
  - 윗옷은 허리까지만 와요(TOP_HEM). 바지·치마의 캐릭터 그림은 그 아래에 그려서 어떤 윗옷을 입어도 가려지지 않아요
  - 옷 모양·색·무늬는 js/data/items.js의 값으로 정해요 (shape, color, pattern, motif …)
  - 캐릭터 그림(마이멜로디·쿠로미·하츄핑·먼작귀 햄스터)은 집에서 쓰려고 단순하게 흉내 낸 그림이에요

  window.Doll
    .figure(outfit, opts)   정연이 (outfit: { dress, top, bottom, shoes, hat, hair, hairColor })
    .thumb(item)            가게·옷장 칸에 보이는 옷 그림
    .hairThumb(hair, color) 머리 모양 그림
    .family(who, opts)      가족 (dad 아빠 · mom 엄마 · twin 정우)이 선물 옷을 입은 모습
    .giftThumb(gift)        가족 선물 옷 그림
*/
(function () {
  "use strict";

  const SKIN = "#ffe2cf";
  const SKIN_L = "#e3a58e"; // 살 테두리
  const SKIN_D = "#d98d76"; // 살 위의 가는 선 (코·손가락·무릎)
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
    face() { return this.radial("face", [[0, "#fff5ee"], [0.62, "#ffe3d3"], [1, "#f4bda5"]], 0.45, 0.36, 0.68); }
    limb() { return this.linear("limb", [[0, "#f4bfa5"], [0.34, "#ffe6d6"], [0.64, "#ffdecb"], [1, "#f2bba1"]], 1, 0); }
    blush() { return this.radial("blush", [[0, "#ff6f8c", 0.46], [0.55, "#ff8599", 0.24], [1, "#ff93a4", 0]]); }
    irisM() { return this.linear("irisM", [[0, "#2a1406"], [0.45, "#5a2f0d"], [0.76, "#a8661f"], [1, "#efb457"]]); }
    iris() { return this.linear("iris", [[0, "#240a12"], [0.45, "#4f2126"], [0.76, "#92493f"], [1, "#de9a70"]]); }
    hair(c) { return this.linear("hair" + c.slice(1), [[0, light(c, 0.2)], [0.4, c], [0.8, dark(c, 0.15)], [1, light(c, 0.05)]]); }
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
  const LEG_EXT = 16; // 다리를 길게: 신발과 바지 아랫단이 이만큼 아래에 있어요
  const HEAD_T = "translate(100 126) scale(.8) translate(-100 -126)"; // 머리(얼굴·머리카락·모자)는 턱을 기준으로 작게
  const NECK = "M 94 114 L 106 114 L 107 137.4 Q 100 143.8 93 137.4 Z";
  const TORSO = "M 91 136.4 C 85 139.4 78 139 74 143 L 71 152 L 75.6 176 C 77.8 188 76 192 76 200 L 74 228 L 126 228 L 124 200 C 124 192 122.2 188 124.4 176 L 129 152 L 126 143 C 122 139 115 139.4 109 136.4 Z";
  const ARM = "M 83 141 C 75 142 71.4 150 70 160 C 68 174 64.6 186 62 197 C 60 208 58.2 218 57.8 228 L 64.2 229.8 C 65.6 220 67.4 210 69.6 200 C 72.2 190 74.8 180 76 170 C 77.6 161 80.6 154 85.4 150 Z";
  const HAND = "M 56 226.6 C 53.4 231 52.4 237 54 241.2 C 55.4 244.8 58.8 246.2 61.8 245 C 65 243.6 66.4 240.2 66.2 236.2 C 68.2 237.2 70.4 235.8 69.6 233.4 C 68.8 231.2 66.6 230.2 65.4 228.6 Z";
  const LEG = "M 80.4 222 C 80.2 248 82 270 84 290 C 82.8 306 84 332 86.4 363 L 93.8 363 C 95.4 340 96.8 316 96 294 C 97.4 274 98.8 248 99 222 Z";
  const FOOT = "M 86.4 360 C 84 366 83.6 372.6 88 375.2 C 91.6 377.2 96 375.6 96.4 371 C 96.6 367 95.2 363 93.8 360 Z";
  const limb = (p, d) => path(d, p.limb()) + line(d, SKIN_L, 1, 0.85);
  function bodyBack(p) {
    const leg = limb(p, FOOT) + limb(p, LEG) + `<ellipse cx="90" cy="291" rx="3.2" ry="5" fill="#ffffff" opacity=".35"/>` + line("M 87 297.6 Q 90.2 299.6 93.2 297.4", SKIN_D, 0.9, 0.4)
      + glint("M 87 306 C 87 322 88 340 89 354", 0.28, 2);
    const arm = limb(p, ARM) + line("M 66.8 189.8 Q 69 191.4 70.8 190.6", SKIN_D, 0.8, 0.45) + glint("M 72.6 160 C 70.6 174 67 188 64.4 200", 0.28, 1.8);
    return both(leg) + both(arm) + limb(p, TORSO) + limb(p, NECK)
      + path("M 93.8 120 Q 100 133.6 106.2 120 L 106.4 130 Q 100 138.4 93.6 130 Z", "#d9795f", ` opacity=".26"`); // 턱 밑 그림자
  }
  const hands = (p) => both(`<g transform="translate(61 229) scale(.88) translate(-61 -229)">${limb(p, HAND)}${line("M 57.8 239.6 L 57.4 244.4 M 61 240 L 61.2 244.8", SKIN_D, 0.8, 0.6)}<ellipse cx="58" cy="233.4" rx="2" ry="3.4" fill="#ffffff" opacity=".35"/></g>`);

  // ───────── 얼굴 ─────────
  // 갸름한 V라인 얼굴. 남자아이(정우)는 턱을 조금 더 각지게
  const FACE = "M 100 36 C 127 36 143 55 143 79 C 143 92 140.4 99.8 134.4 107 C 125.4 117.6 112 128 104.4 130.8 Q 100 132.4 95.6 130.8 C 88 128 74.6 117.6 65.6 107 C 59.6 99.8 57 92 57 79 C 57 55 73 36 100 36 Z";
  const FACE_M = "M 100 36 C 127 36 143.4 55 143.4 79 C 143.4 93 141.6 101.6 137 109 C 128.6 119.4 115 128.6 106.4 130.8 Q 100 132 93.6 130.8 C 85 128.6 71.4 119.4 63 109 C 58.4 101.6 56.6 93 56.6 79 C 56.6 55 73 36 100 36 Z";
  const EAR = "M 59.8 86.4 C 53.8 83.4 50.4 89 51.6 95.2 C 53 101.2 57.6 103.8 61.6 100.6 Z";
  // 눈 모양 (가운데 0,0). 여자는 도톰한 아몬드, 남자는 가늘고 긴 눈. 눈꺼풀이 눈동자 위를 살짝 덮어요
  const EYE = "M -8.6 .4 C -6.3 -4.8 -2 -6.7 1.9 -6.3 C 5.9 -5.8 8.5 -2.9 8.9 .9 C 6.9 5 3.3 6.7 -.5 6.5 C -4.4 6.3 -7.5 4 -8.6 .4 Z";
  const EYE_M = "M -9 -.5 C -6 -3.9 -1.8 -5 2.4 -4.6 C 5.8 -4.2 8.2 -2.2 9.2 .9 C 6.6 3.7 3.1 4.7 -.4 4.5 C -4.3 4.3 -7.2 2.3 -9 -.5 Z";
  // 한쪽 눈. side -1 왼쪽 눈 · 1 오른쪽 눈. 흰자·속눈썹은 좌우로 뒤집고, 눈동자의 반짝임은 같은 방향
  function eye(p, side, boy) {
    const shape = boy ? EYE_M : EYE;
    const flip = side > 0 ? ` transform="scale(-1 1)"` : "";
    const ix = side < 0 ? 0.7 : -0.7; // 눈동자는 살짝 가운데로
    const clip = p.def((boy ? "eyeM" : "eyeF") + (side < 0 ? "L" : "R"), (id) => `<clipPath id="${id}"><path d="${shape}"${flip}/></clipPath>`);
    const white = `<g${flip}>${path(shape, "#ffffff")}</g>`;
    const ball = (r, pupil, iris, glow) => `<g clip-path="${clip}"><circle cx="${ix}" cy="-.1" r="${r}" fill="${iris}" stroke="#2a0f14" stroke-width=".6"/><circle cx="${ix}" cy="-.3" r="${pupil}" fill="#1c0a0e"/>`
      + path(`M ${f1(ix - r * 0.65)} ${f1(r * 0.38)} Q ${ix} ${f1(r * 1.12)} ${f1(ix + r * 0.65)} ${f1(r * 0.38)} Q ${ix} ${f1(r * 0.7)} ${f1(ix - r * 0.65)} ${f1(r * 0.38)} Z`, glow, ` opacity=".78"`)
      + path(boy ? "M -10 -8 L 10 -8 L 10 -2.2 Q 0 -4.6 -10 -1.8 Z" : "M -10 -8 L 10 -8 L 10 -3.4 Q 0 -6.2 -10 -3 Z", "#4d2233", ` opacity=".3"`) + `</g>`;
    if (boy) {
      return white + ball(5, 2.25, p.irisM(), "#ffd58a")
        + `<circle cx="${f1(ix + 1.9)}" cy="-1.5" r="1.35" fill="#ffffff"/><circle cx="${f1(ix - 2)}" cy="1.6" r=".65" fill="#ffffff"/>`
        + `<g${flip}>${line("M -9.6 -.4 C -6.2 -4.5 -1.6 -5.5 2.8 -5.1 C 6.2 -4.6 8.6 -2.7 9.8 .7", "#2a1a1e", 2.05)}${line("M -9.4 -.4 L -11.2 -1.6", "#2a1a1e", 1.3)}${line("M -6.4 -7.6 C -1.4 -9 3 -8.6 6.6 -6.4", SKIN_D, 0.8, 0.65)}${line("M -5.8 3.9 C -2.8 5.1 1 5.4 4.2 4.4", "#a96a5c", 0.75, 0.55)}</g>`;
    }
    const lash = line("M -9 .6 C -6.7 -5 -2.2 -7.2 2 -6.8 C 6.2 -6.2 8.9 -3.5 9.6 -.1", "#33181f", 2.1)
      + path("M -9 .6 C -7.5 -3.6 -4.6 -6 -1.2 -6.9 C -5 -4.6 -6.8 -2.2 -7.4 .6 Z", "#33181f")
      + line("M -8.6 -.8 L -12.1 -2.4 M -7.3 -3.4 L -10.1 -6.1 M -4.6 -5.6 L -6.1 -8.3", "#33181f", 1.1);
    return white + ball(6.25, 2.9, p.iris(), "#ffc6a8")
      + `<ellipse cx="${f1(ix + 2.4)}" cy="-2.1" rx="2" ry="2.2" fill="#ffffff"/><circle cx="${f1(ix - 2.5)}" cy="2.2" r="1" fill="#ffffff"/><circle cx="${f1(ix + 3.4)}" cy="2.1" r=".5" fill="#ffffff"/>`
      + `<g${flip}>${path("M -8.4 -.8 C -6 -8.4 3 -10.4 8.7 -3.6 C 4 -7.8 -3 -8.2 -8.4 -.8 Z", "#e58896", ` opacity=".22"`)}${lash}${line("M -6.2 -9.2 C -2.4 -11.3 3 -10.9 6.5 -8.6", SKIN_D, 0.75, 0.55)}${line("M -6.6 4.1 C -3.9 6.7 .6 7.5 4.7 5.9", "#a96a5c", 0.7, 0.5)}</g>`;
  }
  const eyes = (p, lx, rx, y, s, boy) => `<g class="doll-eyes"><g transform="translate(${lx} ${y}) scale(${s})">${eye(p, -1, boy)}</g><g transform="translate(${rx} ${y}) scale(${s})">${eye(p, 1, boy)}</g></g>`;
  const browColor = (hairCol) => mix(dark(hairCol, 0.12), "#8a5a4c", 0.45);
  // 코: 은은한 옆선 + 콧등과 코끝의 빛. 남자는 콧대를 곧게
  const NOSE = line("M 101 101.6 C 101.8 103.8 103 105 102.2 106 C 101.2 107.1 99.5 106.9 98.5 106.3", SKIN_D, 1, 0.85) + `<ellipse cx="99.4" cy="103.8" rx=".9" ry="1.2" fill="#ffffff" opacity=".8"/>` + line("M 99.3 95.8 L 99 100.4", "#ffffff", 1.5, 0.45);
  const NOSE_M = line("M 101 93.4 C 101.4 98 102.4 101.8 103.2 104.6 C 103 106.8 101 107.2 98.4 106.6", SKIN_D, 1.05, 0.85) + `<ellipse cx="99.8" cy="104.2" rx=".9" ry="1.2" fill="#ffffff" opacity=".7"/>` + line("M 99 94.6 L 99.4 102", "#ffffff", 1.6, 0.45);
  // 활짝 웃는 입: 윗입술 + 윗니 + 혀 + 아랫입술
  const mouth = (lip, under) => path("M 91.4 112.8 C 96 114 104 114 108.6 112.8 C 107 118.6 103.8 121.5 100 121.5 C 96.2 121.5 93 118.6 91.4 112.8 Z", "#8f2b3f")
    + path("M 92.8 113.4 C 97 114.5 103 114.5 107.2 113.4 L 106.2 115.8 C 102.2 116.7 97.8 116.7 93.8 115.8 Z", "#ffffff")
    + path("M 95.2 119.8 C 96.8 117 103.2 117 104.8 119.8 C 103.4 120.9 101.8 121.3 100 121.3 C 98.2 121.3 96.6 120.9 95.2 119.8 Z", "#f2828f")
    + path("M 90.6 112.4 C 93.7 111.4 96.7 110.9 98.7 111.6 Q 100 112.1 101.3 111.6 C 103.3 110.9 106.3 111.4 109.4 112.4 C 104 113.9 96 113.9 90.6 112.4 Z", lip)
    + line("M 92.6 115.2 C 94.2 119.8 96.8 122 100 122 C 103.2 122 105.8 119.8 107.4 115.2", under, 1.1)
    + line("M 89.4 111.6 L 90.9 112.6 M 110.6 111.6 L 109.1 112.6", "#d07a74", 0.8)
    + line("M 97.4 122.3 Q 100 122.9 102.6 122.3", "#ffffff", 0.8, 0.7);
  // 남자아이의 다정한 웃음
  const MOUTH_M = path("M 92.6 113.6 C 96.4 115 103.8 115 108 112.8 C 106.6 117.4 103.8 119.4 100.4 119.4 C 96.8 119.4 93.8 117.2 92.6 113.6 Z", "#98393f")
    + path("M 94.2 114.4 C 97.8 115.4 103 115.3 106.4 114 L 105.4 115.9 C 102 116.9 97.8 116.9 95 115.9 Z", "#ffffff")
    + line("M 92.6 113.6 C 96.4 115 103.8 115 108 112.8", "#b85f5a", 1.1) + line("M 96.4 121.4 Q 100.4 122.6 104.2 121", "#d99386", 1, 0.85);
  // 남자의 곧고 날렵한 눈썹
  const BROW_M = "M 70 81.6 C 72.6 79.2 75.8 77.9 79.8 77.6 C 84.2 77.8 88 78.8 91.8 80.4 L 91.1 82.7 C 87 81.4 83.2 80.6 79.6 80.6 C 76 80.8 73 81.2 70 81.6 Z";
  function head(p, hairCol, boy) {
    const face = boy ? FACE_M : FACE;
    return both(path(EAR, p.face()) + line(EAR, SKIN_L, 1, 0.85) + line("M 57.8 90 C 54.2 89.8 54.4 95 57.2 97", SKIN_D, 1, 0.75))
      + path(face, p.face()) + line(face, SKIN_L, 0.95, 0.85)
      // 3D 느낌의 턱선 그림자와 이마의 빛
      + path("M 58.4 92 C 62 112 85 129.4 100 130.8 C 115 129.4 138 112 141.6 92 C 136.4 110 116 125 100 125.6 C 84 125 63.6 110 58.4 92 Z", "#e58f78", ` opacity="${boy ? 0.28 : 0.2}"`)
      + `<ellipse cx="90" cy="66" rx="17" ry="9" fill="#ffffff" opacity=".22"/>`
      + both(`<ellipse cx="71.2" cy="105" rx="9.6" ry="6.2" fill="${p.blush()}" opacity="${boy ? 0.38 : 0.85}"/>` + (boy ? "" : `<ellipse cx="68" cy="102.8" rx="1.9" ry="1" fill="#ffffff" opacity=".6"/>`))
      + eyes(p, 81.2, 118.8, 93.4, boy ? 1.04 : 1.08, boy)
      + (boy ? both(path(BROW_M, dark(hairCol, 0.18))) : both(line("M 71 80 C 75.4 76.2 83 74.8 90.2 77.4", browColor(hairCol), 1.35, 0.85)))
      + (boy ? NOSE_M + MOUTH_M : NOSE + mouth("#ec8f9a", "#ea949c"));
  }

  const UNDER_TOP = "M 81 142 L 87 141 Q 100 152 113 141 L 119 142 L 126 156 L 124 214 L 76 214 L 74 156 Z";
  const UNDER_BOT = "M 75 204 L 125 204 L 127 238 Q 113 243 101 238 L 100 232 L 99 238 Q 87 243 73 238 Z";
  const underTop = (p) => cloth(p, UNDER_TOP, "#ffffff", "#ffffff") + line("M 87 141.6 Q 100 153 113 141.6", "#f6c9da", 2) + bow(100, 148.4, "#ffc7da", 0.34);
  const underBot = (p) => cloth(p, UNDER_BOT, "#ffffff", "#ffffff") + stitch("M 75.4 208.4 L 124.6 208.4", "#f1a9c4") + bow(100, 208, "#ffc7da", 0.34);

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
      else o += motif(it.motif, 100, 248, it.shape === "princess" ? 1.4 : 1.3);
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
    leggings: "M 76.4 198 L 123.6 198 C 125 208 125 218 123.8 230 C 121.6 266 118.4 312 116.6 358 L 105 358 C 103.4 318 101.8 276 100.6 242 Q 100 238 99.4 242 C 98.2 276 96.6 318 95 358 L 83.4 358 C 81.6 312 78.4 266 76.2 230 C 75 218 75 208 76.4 198 Z",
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
        o += cloth(p, BOT.leggings, f, it.color, { gloss: true }) + legShade() + both(glint("M 81.4 216 C 82 262 86 312 86.8 352", 0.34, 1.6) + line("M 83.6 352.4 L 94.8 352.4", L, 1)) + band();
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
    if (it.motif) {
      // 윗옷(TOP_HEM)에 가려지지 않는 높이에 그려요
      if (it.shape === "pants" || it.shape === "jeans" || it.shape === "jogger" || it.shape === "leggings") o += motif(it.motif, 87.4, 266, 0.62);
      else if (it.shape === "shorts") o += motif(it.motif, 87, 242, 0.5);
      else if (it.shape === "tutu") o += motif(it.motif, 100, 242, 0.85);
      else o += motif(it.motif, 100, 244, 0.95);
    }
    return o;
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
    return `<g transform="translate(0 ${LEG_EXT})">` + FEET.map((cx) => {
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
    head: ["M 50 92 Q 46 30 100 30 Q 154 30 150 92 Q 150 110 137 117 Q 126 121 116 116 L 84 116 Q 74 121 63 117 Q 50 110 50 92 Z",
      ["M 53 94 C 53 103 56 110 62 114", "M 147 94 C 147 103 144 110 138 114"], []],
    long: ["M 50 90 Q 46 28 100 28 Q 154 28 150 90 C 152 130 157 175 157.4 212 Q 150 222.4 142 217 Q 134 226.4 125 218 Q 114 227.4 100 220 Q 86 227.4 75 218 Q 66 226.4 58 217 Q 50 222.4 42.6 212 C 43 175 48 130 50 90 Z",
      ["M 55 104 C 52 138 54 178 49 211", "M 64 126 C 60 156 66 190 60 215", "M 74 150 C 71 176 77 200 74.6 216", "M 87 170 C 85.6 190 89.6 206 88 220", "M 145 104 C 148 138 146 178 151 211", "M 136 126 C 140 156 134 190 140 215", "M 126 150 C 129 176 123 200 125.4 216", "M 113 170 C 114.4 190 110.4 206 112 220"],
      ["M 53 128 C 50 156 52 178 47.6 200", "M 69 138 C 66 160 69 186 66.6 208", "M 148 126 C 151 156 149 178 153.4 200", "M 131 138 C 134 160 131 186 133.4 208", "M 81 160 C 80 180 83 198 81.6 212"]],
    bob: ["M 48 92 Q 44 28 100 28 Q 156 28 152 92 C 154 106 156 122 155 131.6 Q 147 142.6 136 136 Q 118 143 100 138 Q 82 143 64 136 Q 53 142.6 45 131.6 C 44 122 46 106 48 92 Z",
      ["M 52 96 C 50 112 52 126 49.6 134", "M 60 108 C 58 120 61.6 130 60 137", "M 72 116 L 73 137", "M 148 96 C 150 112 148 126 150.4 134", "M 140 108 C 142 120 138.4 130 140 137", "M 128 116 L 127 137"],
      ["M 56 100 C 54.6 114 56.6 124 54 133", "M 144 100 C 145.4 114 143.4 124 146 133"]],
    short: ["M 50 92 Q 46 30 100 30 Q 154 30 150 92 L 151 113.6 Q 146 122.6 140 114.4 L 60 114.4 Q 54 122.6 49 113.6 Z",
      ["M 54 94 C 53 104 55 110 55.6 116", "M 62 100 L 63 113", "M 146 94 C 147 104 145 110 144.4 116", "M 138 100 L 137 113"], ["M 58 96 L 59.6 111", "M 142 96 L 140.4 111"]],
    wavy: ["M 50 90 Q 46 28 100 28 Q 154 28 150 90 Q 162 118 152 146 Q 164 176 154 210 Q 144 218 136 214 Q 128 228 114 220 Q 100 230 86 220 Q 72 228 64 214 Q 56 218 46 210 Q 36 176 48 146 Q 38 118 50 90 Z",
      ["M 56 110 C 68 126 45 144 58 160 C 71 176 46 192 56 212", "M 144 110 C 132 126 155 144 142 160 C 129 176 154 192 144 212", "M 70 146 C 82 164 60 182 74 198 C 82 208 72 214 76 220", "M 130 146 C 118 164 140 182 126 198 C 118 208 128 214 124 220", "M 92 172 C 100 188 84 202 94 220", "M 108 172 C 100 188 116 202 106 220"],
      ["M 50 120 C 62 136 42 152 52 168 C 60 180 48 192 50 200", "M 150 120 C 138 136 158 152 148 168 C 140 180 152 192 150 200", "M 76 164 C 82 176 68 188 78 202", "M 124 164 C 118 176 132 188 122 202"]],
    princess: ["M 50 90 Q 46 28 100 28 Q 154 28 150 90 L 154 194 Q 100 210 46 194 Z",
      ["M 55 104 C 52 138 54 170 50 193", "M 65 128 C 62 158 66 182 62 199", "M 78 156 C 76 176 80 192 78 203", "M 145 104 C 148 138 146 170 150 193", "M 135 128 C 138 158 134 182 138 199", "M 122 156 C 124 176 120 192 122 203", "M 100 176 L 100 205"],
      ["M 59 124 C 56 150 59 174 56 192", "M 141 124 C 144 150 141 174 144 192"]],
    boy: ["M 54 86 C 48 58 57 28 100 24 C 143 28 152 58 146 86 C 142 70 128 58 100 56 C 72 58 58 70 54 86 Z", // 뒷머리가 귀 아래로 내려오지 않게
      ["M 56 72 C 58 56 66 44 78 37", "M 144 72 C 142 56 134 44 122 37"], []],
    jadoo: ["M 48 92 Q 44 28 100 28 Q 156 28 152 92 L 153 120 Q 146 128.4 138 122 L 62 122 Q 54 128.4 47 120 Z", // 턱까지 오는 짧은 단발
      ["M 51.6 96 L 53.6 121", "M 62 104 L 63.4 121", "M 148.4 96 L 146.4 121", "M 138 104 L 136.6 121"], ["M 56 98 L 58 119", "M 144 98 L 142 119"]],
  };
  // 앞머리: 이마만 덮고, 옆은 얼굴 테두리(가운데 100,82 · 가로 47 · 세로 46) 바깥으로만 내려와요 (볼을 가리지 않게)
  const HF = {
    bangs: ["M 50 92 C 43 52 62 28.6 100 28.6 C 138 28.6 157 52 150 92 C 148.8 80 146.4 72.6 142.6 66.6 C 141.8 72.4 138.4 76.8 133.4 78.6 C 135.2 73 133.8 67.4 130.2 63 C 126.4 70.6 119.4 76.4 110.2 77.8 C 113 72.2 113.4 66 111 60.6 C 106 69.2 96.6 75.6 85.4 77 C 89.4 71.8 91 66.4 89.8 61.4 C 83.8 69.4 75.4 75 65.6 77.2 C 68.4 72.4 69 68 68 64 C 60.4 70.4 53.6 79.6 50 92 Z",
      ["M 104 31 C 108.6 41 111.2 51 111 61", "M 96.6 31.4 C 95 42 92 52 89.8 61.8", "M 112 32 C 121.6 40 128 51 130.2 63.2", "M 86.4 34 C 77 43 70.6 53 68 64.2", "M 124 36 C 135 44 141.4 55 142.6 66.8", "M 71 43.6 C 60.6 53 54.4 66 52.4 81", "M 101 33.6 C 103 48 100 63 89.6 74", "M 118 37 C 124.6 47 123.6 62 114.6 73", "M 82 38 C 72 49 67 61 67 71"],
      ["M 93 35.6 C 89 46 84.4 56 77 66.6", "M 108.6 36 C 115.6 45 118 56 115.6 67", "M 76 41.6 C 68 49.6 62.6 59.6 60.4 69", "M 130.6 42.6 C 137.4 50.6 139.8 60 138.6 70.6", "M 99 40 C 98.6 50 96 60 92.6 67"]],
    side: ["M 50 92 C 43 52 62 28.8 100 28.8 C 138 28.8 157 52 150 92 C 149 79 146.4 70.4 141.6 64 C 141.8 69.4 140.2 73.4 137.4 76 C 136.2 69 132.4 62.4 126.8 58.4 C 125.8 63.6 123.2 67.6 119.2 70 C 119.6 64.4 118 59.8 114.6 56.4 C 106 63.6 92 70.4 76 72.4 C 79.4 70 81.2 67.6 81.6 65.4 C 74.4 69.8 66.6 72.4 60 73 C 54.6 77.6 51.2 84 50 92 Z",
      ["M 122 33 C 104 43 84 56 61 69", "M 110 30.6 C 90 38 70 52 54.6 70", "M 128 37 C 116 45 102 50 90 57", "M 124 33 C 139 40 147 55 148 74", "M 96 31 C 78 36 62 48 55 62"],
      ["M 104 36 C 88 45 74 56 63 64", "M 133 40 C 142 48 146 58 147.4 70", "M 118 42 C 108 46 98 51 92 54"]],
    blunt: ["M 50 92 Q 44 30 100 29 Q 156 30 150 92 Q 149 78 145 69 Q 100 75.6 55 69 Q 51 78 50 92 Z", // 일자 앞머리 (자두 머리)
      ["M 98 31 C 96 46 95 58 95 72", "M 108 31 C 110 46 112 58 112 71.6", "M 88 33 C 82 46 79 58 78 71", "M 118 34 C 126 46 129.6 58 130 70.4", "M 76 38 C 68 48 63.6 58 63 69.6", "M 127 40 C 137 50 141.4 60 142 69.6"],
      ["M 92 40 C 89 52 88 62 88 71", "M 118 42 C 121 52 122 62 122 71", "M 72 46 C 69 54 70 62 70.4 69"]],
    // 남자아이 머리: 한쪽 가르마에서 옆으로 넘긴 풍성한 앞머리, 옆머리는 귀 위에서 끝
    boy: ["M 55.6 90 C 50.6 76 49 60 53.6 47 C 58 34 68 27 80 25.6 C 88 19 102 17.6 115 20 C 134 21.6 148.6 33 151.4 49 C 154 63 151 77 145.4 90 C 145 79.6 142.8 71 139 64.6 C 139.6 70 138.2 74.4 135.2 77.4 C 135 69 131 61.6 124.4 57.4 C 126.4 64 124.8 70.6 120.2 75 C 118.4 65 109 56.8 96.4 54.2 C 99.8 58.8 100.4 63 99 67 C 92.4 58.8 83 54.8 73.6 56.2 C 65 59.6 59.4 69 59 80 C 57.4 82.8 56.2 86 55.6 90 Z",
      ["M 73.6 54 C 74 40 88 28 108 25", "M 76 52 C 88 36 114 30 138 42", "M 84 52 C 100 42 126 44 142 66", "M 97 54.6 C 110 57 119 64 120.6 73", "M 112 50 C 122 52 131 60 135 72", "M 71 54 C 64 48 60 42 58 40", "M 66 57 C 59.4 64 56.6 72 56.4 80", "M 115 21.6 C 130 25 143 36 147.6 52"],
      ["M 82 33 C 96 23.6 116 25 132 33", "M 90 44 C 106 36 126 40 139 54", "M 110 58 C 118 62 124 68 125 73", "M 63 58 C 59.4 64 58.6 72 58.8 77"]],
  };
  // 앞으로 내려온 옆머리: 귀를 덮고 어깨 위로 내려오되, 얼굴 테두리 안으로는 들어오지 않아요
  // 얼굴 옆으로 살짝 내려온 잔머리 (얼굴선을 갸름하게)
  const WISP = ["M 57.6 61 C 51.4 73 49.4 90 52 106 C 52.8 110.6 54.8 114.4 57.6 117 C 55.4 108.6 54.6 98 55.8 88 C 56.8 78 59.2 70 63.4 63.6 Z", ["M 57 68 C 53.4 80 52.6 95 54.4 108"], ["M 59.4 66 C 55.8 76 54.4 88 54.6 99"]];
  const LOCK = ["M 52 84 Q 40 128 46 172 Q 52 180.6 60 172 Q 54 130 56 98 Q 55 89 52 84 Z", ["M 52.4 96 C 47 124 49 150 53 173"], ["M 50 108 C 45.6 132 46.6 150 48.4 167"]];
  const LOCK_WAVY = ["M 52 84 Q 38 108 47 128 Q 38 150 47 174 Q 53 180.6 61 172 Q 52 150 57 128 Q 50 108 56 98 Q 55 89 52 84 Z", ["M 53 92 C 44 108 55 126 48 142 C 42.4 156 52 166 54 174"], ["M 48 104 C 43 114 51 124 48 132", "M 46 146 C 42.6 154 46 164 48 170"]];
  const TAIL_LOW = ["M 56 100 Q 30 122 33 162 Q 35 190 50 202 Q 46 172 57 150 Q 66 128 64 106 Z", ["M 57 108 C 42 126 38 148 40 168 C 41 182 45 192 49 199", "M 61 114 C 52 132 45.6 150 45.6 173"], ["M 52 117 C 40 134 36.4 150 37 166"]];
  const TAIL_HIGH = ["M 66 50 Q 30 38 24 80 Q 20 122 38 152 Q 36 112 48 86 Q 56 68 72 58 Z", ["M 66 54 C 40 52 28 76 28 100 C 28 122 32 137 36.6 147", "M 68 58 C 50 62 40 80 37.6 104"], ["M 56 49.6 C 37 55 27 74 26.6 94"]];
  const PONY = ["M 106 30 Q 152 8 162 58 Q 168 110 150 152 Q 152 104 140 74 Q 128 48 108 40 Z", ["M 110 33.6 C 140 23 156 47 158.4 74 C 160.4 104 156 128 151 146", "M 112 37.6 C 134 38 146 58 149 82 C 152 106 152 126 150.4 142"], ["M 120 27.4 C 142 23 154.4 40 158.4 61", "M 156 96 C 156 112 154.6 124 153 134"]];
  const SIDEPONY = ["M 140 64 Q 178 72 173 130 Q 170 176 156 198 Q 158 156 153 128 Q 149 100 141 84 Z", ["M 145 70 C 170 82 168 116 166 140 C 164 166 160 184 157.4 194", "M 143 78 C 158 92 160 120 160 148"], ["M 153 70.6 C 170 82 172 104 170 124", "M 164 144 C 163 158 161 170 159 180"]]; // 뒤에 그려서 얼굴 뒤로 지나가요
  const JADOO_TAIL = ["M 58 52 Q 40 38 22 42 Q 32 50 28 58 Q 42 62 56 68 Z", ["M 55 56 C 45 48 36 45 26 45", "M 55 62 C 46 57.6 40 56 31 55.6"], []];                           // 자두 머리: 귀 위에서 옆으로 뻗친 짧은 꽁지
  const CURLS_BACK = [[50, 70], [58, 46], [76, 30], [100, 24], [124, 30], [142, 46], [150, 70], [154, 96], [152, 122], [146, 144], [48, 96], [48, 122], [54, 144], [70, 150], [130, 150]];
  const CURLS_FRONT = [[62, 64], [76, 56], [92, 53], [108, 53], [124, 56], [138, 64]];

  const hairEdge = (col) => dark(col, 0.33);
  const hairHi = (col) => (lum(col) < 0.4 ? light(col, 0.3) : light(col, 0.46));
  function lock(p, [d, dk = [], lt = []], col) {
    return path(d, p.hair(col)) + path(d, p.side(), ` opacity=".75"`)
      + dk.map((s) => line(s, dark(col, 0.3), 0.95, 0.52)).join("")
      + lt.map((s) => line(s, hairHi(col), 1.5, 0.48)).join("")
      + line(d, hairEdge(col), 1.1);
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
  // 정수리의 부드러운 윤기
  const halo = (p, col) => {
    const c = light(col, 0.7);
    return `<ellipse cx="81" cy="49" rx="21" ry="8.6" transform="rotate(-20 81 49)" fill="${p.radial("sheen" + col.slice(1), [[0, c, 0.55], [1, c, 0]])}"/>`
      + line("M 64 57.6 C 73 46.4 86 40.6 100 40.6 C 115 40.6 127 46.4 136 57.6", c, 5.6, 0.16)
      + line("M 68 52.4 C 72.6 47 78.6 43.8 84.6 42", c, 2.2, 0.75)
      + line("M 90 40.9 C 92.6 40.5 94.6 40.3 96.8 40.3", c, 2, 0.55)
      + line("M 124.4 46 C 128 48 130.8 50.4 133.2 53.2", c, 1.5, 0.5)
      + twinkle(75, 46.4, 2.8, "#ffffff", 0.8);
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
    return o + halo(p, col);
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
    s += hands(p) + headPart(head(p, col, hair === "boy") + hairFront(p, hair, col, cover) + (hat ? drawHat(hat, p) : ""));
    return wrap(p, s, opts.viewBox || "0 -4 200 392", { cls: opts.cls || "doll", label: opts.label });
  }

  // 옷 한 벌만 (가게·옷장 칸)
  function cropFor(it) {
    const tall = { long: 1, princess: 1, longskirt: 1, pants: 1, jeans: 1, leggings: 1, jogger: 1 }; // 발목까지 오는 옷
    switch (it.cat) {
      case "dress": return tall[it.shape] ? "22 126 156 232" : "28 126 144 170";
      case "top": return "38 108 124 136";
      case "bottom": return tall[it.shape] ? "40 192 120 170" : "40 192 120 82";
      case "shoes": return /boots|ballet/.test(it.shape) ? "64 306 72 76" : "70 344 60 40";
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
    const s = hairBack(p, id, col, false) + limb(p, "M 94 114 L 106 114 L 106.8 134 Q 100 138.8 93.2 134 Z") + head(p, col, id === "boy") + hairFront(p, id, col, false);
    return wrap(p, s, "6 -6 188 232", { cls: "thumb" });
  }

  // ───────── 가족 (선물 옷을 입은 모습) ─────────
  const ROBOT_JUMPER = { cat: "top", shape: "jumper", color: "#42a5f5", color2: "#ffca28", motif: "robot" };
  const TWIN_PANTS = { cat: "bottom", shape: "pants", color: "#5b6f9a", pattern: "denim", pc: "#ffffff" };
  const TWIN_SHOES = { cat: "shoes", shape: "sneaker", color: "#64b5f6" };

  // 어른 몸 (viewBox 0 -10 200 450). 팔·다리·손은 왼쪽 모양을 그리고 뒤집어요
  const A = {
    neck: "M 93.6 90 L 106.4 90 L 108 122 Q 100 129.6 92 122 Z",
    torso: "M 90 119 C 80 122 70 121.6 64 126 L 58 142 L 66 190 L 64 240 L 136 240 L 134 190 L 142 142 L 136 126 C 130 121.6 120 122 110 119 Z",
    arm: "M 72 123.6 C 62 126 58.6 136 56.8 148 C 54.6 170 51 190 48.8 208 C 47 222 45 236 43.6 247 L 52.4 249 C 54.4 236 57 224 59.6 212 C 63 196 66 178 67.2 164 C 68.2 152 70.2 142 75.4 136 Z",
    leg: "M 68 232 C 68.4 268 71 296 73.6 318 C 72.4 338 74.4 374 78.4 410 L 93.8 410 C 95.8 376 98 346 97 322 C 98.8 296 99.6 266 99.6 232 Z",
  };
  const ADULT_COLOR = { dad: "#2b211d", mom: "#7a4a2e" }; // 아빠·엄마 머리 색
  const ADULT_FACE = {
    dad: "M 100 25 C 122 25 135.6 40 135.6 61 C 135.6 73 134 81 130.4 88 C 123.6 97.4 113.8 104 106.6 106.2 Q 100 107.2 93.4 106.2 C 86.2 104 76.4 97.4 69.6 88 C 66 81 64.4 73 64.4 61 C 64.4 40 78 25 100 25 Z",
    mom: "M 100 25 C 121.4 25 135 40.6 135 60.6 C 135 73 131.8 82 124.2 91 C 116.6 99.6 108.6 105.2 103.4 106.4 Q 100 107.2 96.6 106.4 C 91.4 105.2 83.4 99.6 75.8 91 C 68.2 82 65 73 65 60.6 C 65 40.6 78.6 25 100 25 Z",
  };
  const ADULT_HAIR = {
    momBack: ["M 58 76 Q 54 18 100 18 Q 146 18 142 76 L 150 150 Q 138 160 128 155 Q 114 163 100 156 Q 86 163 72 155 Q 62 160 50 150 Z", ["M 62 86 C 58 108 60 130 54 150", "M 72 104 C 68 124 74 142 70 154", "M 138 86 C 142 108 140 130 146 150", "M 128 104 C 132 124 126 142 130 154", "M 86 118 C 84 134 88 148 86 157", "M 114 118 C 116 134 112 148 114 157"], ["M 57 104 C 55 122 57 134 53 146", "M 143 104 C 145 122 143 134 147 146"]],
    momFront: ["M 60 82 Q 56 22 100 22 Q 144 22 140 82 Q 132 50 108 42 Q 84 52 64 60 Q 60 68 60 82 Z", ["M 108 24 C 96 38 80 50 65 58", "M 94 24 C 80 32 68 44 62 60", "M 110 24 C 112 32 110 38 108 42", "M 114 25 C 128 32 137 48 139 68"], ["M 100 28 C 90 38 78 46 70 52", "M 122 32 C 131 40 135 50 137 62"]],
    dadFront: ["M 63 74 C 59 59 59.6 45 66 35.4 C 72.6 25 85 20.4 96 20 C 108 15.6 124 17.4 132.6 26 C 141.4 34.6 143 49 138.4 74 C 137.2 63 135 56 131.2 51.4 C 131.4 55 130.2 58.2 127.8 60.2 C 126.4 53 120.6 47.6 112.2 45.4 C 113.6 48.8 113.4 51.8 111.8 54 C 106 46.4 94 43 83.6 45 C 74 47.8 67.4 55 66 64.6 C 64.6 67 63.4 70 63 74 Z",
      ["M 82 43.6 C 84 33 96 25.6 112 23.6", "M 86 43 C 98 33 118 30 133 40", "M 94 44 C 108 40 124 44 134 58", "M 112 46.4 C 120 49 126 54 127.6 60", "M 80 44.6 C 74 40 69.6 37 67 36.6", "M 70 52 C 65 58 63.4 64 63 70"], ["M 92 29.6 C 104 22.6 118 22.6 128 28", "M 99 38 C 112 34.6 124 39 132 48", "M 66.6 48 C 64.6 54 64 60 64.2 65"]],
  };
  const ADULT_HEAD_T = "translate(100 104) scale(.87) translate(-100 -104)"; // 어른 머리도 턱을 기준으로 작게
  function adultHead(p, kind) {
    const mom = kind === "mom";
    const hairCol = ADULT_COLOR[kind];
    const face = ADULT_FACE[kind];
    const ear = "M 66 62 C 60 59.4 56.8 65 58 70.6 C 59.4 75.8 63.6 77.8 67.4 74.8 Z";
    const move = (x, y, s, cx, cy, inner) => `<g transform="translate(${x} ${y}) scale(${s}) translate(${-cx} ${-cy})">${inner}</g>`; // 아이 얼굴의 코·입을 어른 자리로
    return both(path(ear, p.face()) + line(ear, SKIN_L, 1, 0.85) + line("M 63.4 65.6 C 60.6 65.4 60.8 70.2 63.4 71.8", SKIN_D, 0.9, 0.8))
      + path(face, p.face()) + line(face, SKIN_L, 0.95, 0.85)
      + path("M 65 74 C 68 90 86 104.6 100 104.8 C 114 104.6 132 90 135 74 C 130 90 114 100 100 100.4 C 86 100 70 90 65 74 Z", "#e58f78", ` opacity=".18"`)
      + both(`<ellipse cx="76.6" cy="81.4" rx="8" ry="5" fill="${p.blush()}" opacity="${mom ? 0.85 : 0.4}"/>`)
      + eyes(p, 86.2, 113.8, 69.6, mom ? 0.8 : 0.72, !mom)
      + both(mom ? line("M 78.4 60 C 82 57 88 56.2 93.6 58.8", browColor(hairCol), 1.3, 0.9) : path("M 76.2 62.8 C 78.2 60.2 81 58.6 84.6 58.4 C 88.4 58.8 91.6 60 94.6 61.8 L 94 63.8 C 90.6 62.5 87.8 61.4 84.4 61.1 C 81.6 61.3 79 61.9 76.2 62.8 Z", "#241a18"))
      + (mom ? move(100, 79.8, 0.86, 100.4, 103.6, NOSE) : move(100.6, 78, 0.88, 100.8, 100, NOSE_M))
      + (mom
        ? move(100, 90.8, 0.76, 100, 116.6, mouth("#d2536c", "#da677f"))
        : line("M 92.8 90.2 C 96.4 92.6 104 92.8 108.6 89.2", "#b05a58", 1.6) + line("M 90.8 89.4 L 92.8 90.2", "#c9756a", 0.9) + path("M 95.8 92.6 Q 100.6 93.8 105 92 Q 103 95.4 100.4 95.4 Q 97.4 95.4 95.8 92.6 Z", "#dc8f84", ` opacity=".75"`))
      + fringe(p, mom ? ADULT_HAIR.momFront : ADULT_HAIR.dadFront, hairCol)
      + line(mom ? "M 74 38 C 82 30 92 27.6 102 28" : "M 84 29.4 C 93 22.6 108 20.4 119 22.6", light(hairCol, 0.55), 2.4, 0.55)
      + (mom ? both(button(63.4, 80, 2.8) + twinkle(60.6, 76.4, 2.2, "#ffffff", 0.9)) : "");
  }
  function adultBody(p) {
    return both(limb(p, A.leg) + line("M 79 320 Q 85 322.6 91 320", SKIN_D, 1, 0.45)) + both(limb(p, A.arm)) + limb(p, A.torso) + limb(p, A.neck)
      + path("M 93.2 96 Q 100 112 106.8 96 L 107.2 108 Q 100 117 92.8 108 Z", "#d9795f", ` opacity=".24"`);
  }
  const adultHands = (p) => both(`<g transform="translate(-13.2 18.6)">${limb(p, HAND)}${line("M 57.8 239.6 L 57.4 244.4 M 61 240 L 61.2 244.8", SKIN_D, 0.8, 0.6)}</g>`);
  function adultShoes(p, color) {
    return [87, 113].map((cx) => cloth(p, shoe(cx, 404, 424, 13.5), color, color, { gloss: true }) + `<ellipse cx="${cx - 5.4}" cy="415.4" rx="3.8" ry="1.9" transform="rotate(-22 ${cx - 5.4} 415.4)" fill="#ffffff" opacity=".5"/>` + line(`M ${cx - 12.4} 419.6 Q ${cx} 422.4 ${cx + 12.4} 419.6`, dark(color, 0.4), 1.4)).join("");
  }
  function suit(p) {
    const N = "#c9ced6", NL = dark(N, 0.45), o = { edge: NL }; // 옅은 회색 양복
    const sleeve = "M 75 121.6 C 62.4 123 56 134 54 147 C 52 169 48 190 45.4 208 C 43.4 222 41 235 39.4 244 L 55 247.6 C 57.4 236 60 224 63 212 C 66.6 196 70 178 71.2 164 C 72.2 152 74.4 142 81 133 Z";
    const lapel = "M 88 118 L 100 170 L 81.6 146.6 L 85.6 141.6 L 77.4 136.6 L 78 126 Z";
    return cloth(p, "M 66 234 L 134 234 L 134 262 L 126 410 L 103 410 L 100 262 L 97 410 L 74 410 L 66 262 Z", N, N, o)
      + both(glint("M 85.6 270 L 85.8 404", 0.42, 1.4) + crease("M 88.4 270 L 88.4 404", 0.18, 1.2) + crease("M 72 320 Q 82 326 94 321 M 74 392 Q 82 396 94 392", 0.16))
      + adultShoes(p, "#2b2b2b")
      + both(cloth(p, "M 40.6 238 L 56 241.6 L 54.6 249 L 39.2 245.4 Z", "#ffffff", "#ffffff") + cloth(p, sleeve.replace("39.4 244 L 55 247.6", "40.6 241 L 55.8 244.4"), N, N, o) + crease("M 53 184 Q 61 190 69 183 M 51 193 Q 57 196 65 192", 0.2) + glint("M 62 142 C 57 168 52 194 47.4 218", 0.45, 2.6) + button(46.4, 235.6, 1.5, "#8a93a1"))
      + cloth(p, A.torso, "#ffffff", "#ffffff")
      + cloth(p, "M 62 124 L 88 118 L 100 170 L 112 118 L 138 124 L 144 140 C 139.6 180 138 222 141 264 Q 100 272.6 59 264 C 62 222 60.4 180 56 140 Z", N, N, o)
      + both(crease("M 66 160 Q 70 200 66.6 232 M 62 140 Q 70 150 80 150", 0.17, 1.8) + glint("M 74 164 C 76 196 74 230 76 262", 0.35, 3))
      + both(cloth(p, lapel, "#aeb5c0", "#aeb5c0", o) + stitch("M 86.4 121.4 L 96 161", "#eef0f5", 0.9))
      + cloth(p, "M 95 121 L 105 121 L 103 129 L 107 160 L 100 169.4 L 93 160 L 97 129 Z", "#1f2f5c", "#1f2f5c", { gloss: true, edge: "#101b3d" })
      + line("M 96.4 139 L 103.8 135 M 95.8 149 L 105 143.6 M 95 158 L 105.8 151.6", "#7f93c8", 1.1, 0.75) + line("M 97 129 L 103 129", "#101b3d", 1)
      + both(cloth(p, "M 88.6 116 L 100 123.6 L 93 132 L 85.4 119.6 Z", "#ffffff", "#ffffff"))
      + line("M 100 170 L 100 267", NL, 1.4) + button(104.4, 192, 2.9, "#8a93a1") + button(104.4, 214, 2.9, "#8a93a1")
      + both(stitch("M 66.4 232 L 86 234", NL, 0.8))
      + path("M 117.6 148.4 L 131.4 148.4 L 129.4 140.6 L 125.4 145 L 122 141.4 Z", "#ffffff", ` stroke="#8a93a1" stroke-width=".9"`) + line("M 116.8 149 L 132 149", NL, 1.2);
  }
  function momDress(p) {
    const it = { color: "#9fd3f7", pattern: "flowers", pc: "#ffffff" };
    const f = p.fill(it), c = it.color;
    const sleeve = "M 75 121.6 C 62.6 123 56.4 134 54.4 147 L 52.2 161.4 Q 60 167.6 70.6 164.4 L 71.6 152 C 72.8 144 75.4 139 81 133 Z";
    return adultShoes(p, "#f2c6a0")
      + both(cloth(p, sleeve, f, c) + stitch("M 53.8 159.4 Q 60.4 164.6 70 162", "#ffffff"))
      + cloth(p, "M 66 208 L 134 208 C 143 244 151 284 160 322 Q 145.4 331.4 130 327 Q 115.4 334.4 100 330 Q 84.6 334.4 70 327 Q 54.6 331.4 40 322 C 49 284 57 244 66 208 Z", f, c, { gloss: true })
      + skirtFolds(210, 330, 52) + stitch("M 43 316.6 Q 55.4 325 70 321.6 Q 84.6 329 100 324.4 Q 115.4 329 130 321.6 Q 144.6 325 157 316.6", "#ffffff")
      + cloth(p, "M 86 118 Q 100 134.6 114 118 C 122 120 130 121 136 124 L 142 140 C 137 160 134.4 188 136 214 L 64 214 C 65.6 188 63 160 58 140 L 64 124 C 70 121 78 120 86 118 Z", f, c, { gloss: true })
      + both(crease("M 66 150 Q 74 158 84 154 M 82 176 Q 85 192 82.6 206", 0.2) + glint("M 72 146 C 70 168 73 188 71.6 206", 0.35, 3))
      + line("M 86 118.4 Q 100 135 114 118.4", "#ffffff", 2.4) + stitch("M 86.6 121.6 Q 100 138.6 113.4 121.6", "#ffffff")
      + cloth(p, "M 64.4 204.6 Q 100 209 135.6 204.6 L 136 216.4 Q 100 221.4 64 216.4 Z", "#ffffff", "#ffffff", { gloss: true }) + bow(118, 212, "#ffffff", 0.78)
      + [90, 95, 100, 105, 110].map((x, k) => `<circle cx="${x}" cy="${[127.6, 131.4, 132.8, 131.4, 127.6][k]}" r="2" fill="#ffffff" stroke="#b9cfe2" stroke-width=".7"/>`).join("");
  }
  function family(who, opts = {}) {
    if (who === "twin") {
      return figure({ hair: "boy", hairColor: "black", top: ROBOT_JUMPER, bottom: TWIN_PANTS, shoes: TWIN_SHOES }, { cls: opts.cls || "doll", label: opts.label, viewBox: opts.viewBox });
    }
    const p = new Paint();
    const headPart = (inner) => `<g class="lay-head" transform="${ADULT_HEAD_T}">${inner}</g>`;
    const slim = (inner) => `<g transform="translate(100 0) scale(${who === "dad" ? 0.92 : 0.95} 1) translate(-100 0)">${inner}</g>`; // 마르고 길게
    const s = (who === "mom" ? headPart(lock(p, ADULT_HAIR.momBack, ADULT_COLOR.mom)) : "")
      + slim(adultBody(p) + (who === "dad" ? suit(p) : momDress(p)) + adultHands(p))
      + headPart(adultHead(p, who));
    return wrap(p, s, opts.viewBox || "0 -10 200 450", { cls: opts.cls || "doll", label: opts.label });
  }
  // 키를 맞춰 세울 때 쓰는 몸 크기 (그림 단위). 발바닥이 그림 아래 끝에 오도록 자른 viewBox,
  // top = 머리 꼭대기, feet = 신발 바닥
  const BODY = {
    kid: { viewBox: "0 -20 200 399", w: 200, h: 399, top: 48, feet: 378 },
    adult: { viewBox: "0 -10 200 435", w: 200, h: 435, top: 29, feet: 424 },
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
