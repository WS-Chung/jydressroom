/*
  나들이 배경 그림 (SVG, 가로 800 × 세로 500)
  - id는 js/data/menus.js의 id와 같아요 (school, trip, playground, kidscafe, dinner, party, park)
  - 7곳 모두 어른이 보내 준 장소 사진을 연한 파스텔 일러스트로 옮겨 그렸어요. 사진 좌표 그대로 그리고 800 × 500에 맞춰 키워요
    (사진 파일은 넣지 않고, 사진 속 글씨·워터마크·로고는 옮기지 않아요. 어른이 부탁한 간판만 넣어요: 만리 어린이집 · 노리몽땅 · 생일 축하해요)
  - 사람은 가운데(약 x 230~570), 발은 아래 바닥(y 485쯤)에 서요. 휴대폰 세로에서는 x 150~650만 보여요
  - class="float"는 살랑살랑 움직임 (css). 움직이는 묶음에는 transform 속성을 두지 않아요
  window.Scenes.svg(id) → <svg> 글자
*/
(function () {
  "use strict";

  // ───────── 그리기 도우미 ─────────
  const n1 = (v) => +v.toFixed(1);
  const rnd = (k) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); }; // 늘 같은 '아무 값'
  const shape = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
  const stroke = (d, color, w, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const box = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;
  const dot = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`;
  const oval = (x, y, rx, ry, fill, extra = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${extra}/>`;
  const word = (x, y, size, text, fill, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="scene-word" fill="${fill}"${extra}>${text}</text>`;
  const poly = (pts) => `M${pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join("L")}Z`;
  const stops = (list) => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("");
  const linear = (id, list, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
  const radial = (id, list, cx = 0.35, cy = 0.3, r = 0.75) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
  // 점 여러 개는 길이 0인 둥근 선으로 한 번에 (요소 수를 적게)
  const dots = (pts, color, w, extra = "") => stroke(pts.map(([x, y]) => `M${n1(x)} ${n1(y)}h0`).join(""), color, w, extra);
  const grain = (x0, y0, w, h, n, seed) => Array.from({ length: n }, (_, k) => [x0 + rnd(seed + k) * w, y0 + rnd(seed * 3 + k * 7) * h]);
  // 나무·덤불: 윤곽을 채우고, 안에 작은 잎 뭉치를 밝은 것·어두운 것으로 흩뿌려요
  const inside = (pts, x, y) => pts.reduce((c, [ax, ay], i) => { const [bx, by] = pts[(i + pts.length - 1) % pts.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);
  const foliage = (pts, tones, count, seed, len = 3.4) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const lines = tones.slice(1).map(() => "");
    for (let k = 0, put = 0; put < count && k < count * 6; k++) {
      const x = x0 + rnd(seed + k * 1.7) * (x1 - x0), y = y0 + rnd(seed * 2 + k * 3.1) * (y1 - y0);
      if (!inside(pts, x, y)) continue;
      const s = len * (0.7 + rnd(k + seed) * 0.6);
      lines[put % lines.length] += `M${n1(x - s)} ${n1(y - s * 0.5)}Q${n1(x)} ${n1(y + s * 0.9)} ${n1(x + s)} ${n1(y - s * 0.5)}`;
      put++;
    }
    // 가장자리는 둥근 잎 뭉치로 들쭉날쭉하게
    const edge = pts.flatMap(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; const m = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (len * 2))); return Array.from({ length: m }, (_, j) => [ax + ((bx - ax) * j) / m + (rnd(i * 5 + j + seed) - 0.5) * len, ay + ((by - ay) * j) / m]); });
    return shape(poly(pts), tones[0]) + dots(edge, tones[0], len * 2.4) + lines.map((d, i) => stroke(d, tones[i + 1], len * 0.62)).join("");
  };
  // 둥그스름한 덩어리 윤곽 (나무 갓·덤불에 써요)
  const blob = (cx, cy, rx, ry, seed, n = 14) => Array.from({ length: n }, (_, k) => { const a = (k * 2 * Math.PI) / n, r = 0.82 + rnd(seed + k * 3) * 0.32; return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]; });
  // 사진 좌표 그대로 그린 것을 800 × 500에 맞춰요: 폭을 맞춰 키우고, 위를 cut(그림 단위)만큼 잘라요
  const photo = (width, cut, bg, defs, inner) => `<defs>${defs}</defs><rect width="800" height="500" fill="${bg}"/><g transform="translate(0 ${-cut}) scale(${(800 / width).toFixed(5)})">${inner}</g>`;

  // ───────── 어린이집: 어른이 보내 준 사진(만리 어린이집 정문)을 연한 파스텔 일러스트로 옮긴 배경 ─────────
  //   사진 좌표(568 × 384) 그대로 그리고 800 × 500에 맞게 키워서, 간판이 맨 위에 오게 위를 조금 자르고 아래를 살짝 잘라요
  //   간판 글씨 '만리 어린이집'은 어른이 꼭 넣어 달라고 한 것. 사진 파일은 넣지 않고, 사진의 무늬 표시(워터마크)·구청 로고는 옮기지 않아요
  function daycare() {

    // 화강석 벽: 가로 줄눈은 사진처럼 위로 갈수록 비스듬하고, 세로 줄눈은 줄마다 어긋나요
    const JOINT = [[-24, -0.18], [10, -0.17], [43, -0.15], [78, -0.11], [112, -0.075], [146, -0.05], [178, -0.008], [212, 0.008], [246, 0.017], [281, 0.03], [320, 0.04]];
    const jy = (k, x) => JOINT[k][0] + JOINT[k][1] * (x - 130);
    let stone = "";
    for (let k = 0; k < JOINT.length - 1; k++) {
      for (let x = 96 + (k % 2) * 30, j = 0; x < 590; j++) {
        const w = 56 + rnd(k * 17 + j) * 14, r = x + w;
        stone += shape(`M${n1(x)} ${n1(jy(k, x))}L${n1(r)} ${n1(jy(k, r))}L${n1(r)} ${n1(jy(k + 1, r))}L${n1(x)} ${n1(jy(k + 1, x))}Z`, ["#ded8e5", "#e2dde9", "#d9d3e1"][Math.floor(rnd(k * 31 + j) * 3)], ' stroke="#c6bed2" stroke-width="0.9"');
        x = r;
      }
    }

    // 바닥 보도블록: 앞으로 올수록 넓어지는 가로줄 + 어긋난 세로줄
    const rows = [301, 308, 316, 325, 336, 349, 363, 378, 396]; // 현관 안쪽(문 앞 바닥)은 가리지 않게 301부터
    const paving = rows.slice(0, -1).map((y, k) => {
      const h = rows[k + 1] - y, w = 14 + k * 2.4;
      return box(-14, y, 600, h + 0.4, k % 2 ? "#ebe8ef" : "#e7e3ec") + stroke(`M-14 ${y}H586`, "#d3cddc", 0.8)
        + stroke(Array.from({ length: Math.ceil(600 / w) }, (_, j) => `M${n1(-14 + j * w + (k % 2) * (w / 2))} ${y}l${n1(-h * 0.35)} ${h}`).join(""), "#d6d0df", 0.7);
    }).join("");

    const LEFT_TREE = [[80, 60], [88, 76], [86, 90], [97, 102], [93, 114], [101, 140], [98, 150], [111, 174], [108, 188], [118, 206], [115, 216], [128, 234], [123, 244], [133, 264], [124, 288], [101, 311], [68, 313], [34, 307], [20, 284], [8, 262], [15, 250], [14, 240], [28, 214], [24, 208], [38, 200], [50, 174], [45, 168], [58, 140], [54, 128], [64, 100], [61, 92], [74, 76]];
    const RIGHT_TREE = [[552, 119], [558, 130], [572, 134], [590, 140], [590, 352], [530, 352], [500, 343], [470, 330], [459, 307], [451, 286], [466, 274], [470, 262], [488, 244], [482, 232], [496, 228], [504, 192], [498, 186], [517, 168], [512, 160], [528, 142], [540, 138]];
    const HEDGE = [[394, 330], [398, 316], [412, 304], [430, 298], [452, 302], [470, 326], [500, 342], [540, 347], [590, 344], [590, 396], [412, 396], [388, 370], [386, 348]];
    const BUSH = [[128, 300], [132, 286], [144, 278], [158, 281], [168, 274], [184, 278], [196, 286], [205, 297], [196, 308], [170, 314], [144, 312]];
    const flowers = (x0, y0, w, h, n, seed) => { const pts = grain(x0, y0, w, h, n, seed); return dots(pts, "#f4a3cd", 5) + dots(pts.map(([x, y]) => [x - 0.8, y - 0.8]), "#fbd0e6", 2.2); };

    // 문 유리의 장식 (알록달록한 점)
    const deco = [[279, 180, "#ffe7a0"], [278, 188, "#ffffff"], [289, 192, "#ff9fb2"], [294, 189, "#ff8fa6"], [284, 197, "#ffffff"], [277, 213, "#9fd0ff"], [275, 224, "#b6e3a8"], [278, 236, "#9fd0ff"], [276, 246, "#ff9fb2"], [281, 258, "#ffffff"], [284, 273, "#ffe7a0"], [290, 281, "#ffd0a0"], [276, 285, "#ffffff"],
      [308, 179, "#ffffff"], [313, 182, "#bfe0ff"], [319, 190, "#ff9fb2"], [321, 212, "#ffffff"], [319, 233, "#ff9fb2"], [322, 252, "#b6e3a8"], [317, 264, "#ffffff"], [305, 277, "#ffffff"], [312, 284, "#ffe7a0"]];
    const snow = (x, y, r) => stroke(`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}M${n1(x - r * 0.7)} ${n1(y - r * 0.7)}l${n1(r * 1.4)} ${n1(r * 1.4)}M${n1(x + r * 0.7)} ${n1(y - r * 0.7)}l${n1(-r * 1.4)} ${n1(r * 1.4)}`, "#ffffff", 0.9, ' opacity=".9"');
    // 킥보드: 손잡이 · 대 · 발판과 바퀴
    const scooter = (hx, hy, hw, bx, by) => stroke(`M${hx} ${hy}L${bx} ${by}`, "#8b86a8", 2.4) + stroke(`M${n1(hx - hw / 2)} ${hy}h${hw}`, "#ff7fb0", 3.4)
      + stroke(`M${bx - 6} ${by + 1}h14`, "#ff8fbc", 4) + dot(bx - 6, by + 4, 2.4, "#6f6a8c") + dot(bx + 8, by + 4, 2.4, "#6f6a8c");

    return `<defs><linearGradient id="dc-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe6ec"/><stop offset=".55" stop-color="#aecbd6"/><stop offset="1" stop-color="#c2dbe2"/></linearGradient>`
      + `<linearGradient id="dc-door" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b3b8d6"/><stop offset=".5" stop-color="#9a9fc2"/><stop offset="1" stop-color="#aeb2d0"/></linearGradient></defs>`
      + `<rect width="800" height="500" fill="#e0dae7"/><g transform="translate(0 -29) scale(1.40845)">`
      // 화강석 벽
      + box(-14, -14, 600, 320, "#dcd6e4") + stone + dots(grain(130, 0, 440, 280, 150, 5), "#f4f1f8", 1.4) + dots(grain(130, 0, 440, 280, 110, 41), "#c3bad0", 1.2)
      // 왼쪽 분홍 건물: 위쪽 유리창, 좁은 창
      + box(-14, -14, 128, 320, "#f2dde8") + stroke("M32 62V150M-14 156H100M-14 252H100", "#e2c6d6", 0.9)
      + box(-14, -14, 103, 76, "url(#dc-glass)", ' stroke="#b7a9bc" stroke-width="1.4"') + box(-14, -14, 90, 34, "#e8cdc3") + stroke("M-14 -2H76M-14 9H76M10 -14V20M44 -14V20", "#d8b6aa", 0.8)
      + stroke("M17 -14V62M36 20V62M55 -14V62M75 -14V62M-14 20H89", "#ffffff", 1.2, ' opacity=".9"') + box(18, 27, 15, 26, "#e4f1f5", ' stroke="#9fb9c6" stroke-width="1"') + stroke("M25.5 27V53M18 35H33", "#9fb9c6", 0.8)
      + shape("M89 -14H128V135H107V62H89Z", "#f2dde8") + box(108, -14, 20, 149, "#d9d1e0", ' stroke="#c2b8cd" stroke-width="1"') + stroke("M108 52H128", "#c2b8cd", 0.9) + box(108, 135, 8, 160, "#e2cbd9")
      + box(12.6, 147, 22, 86, "#a7a6c8", ' stroke="#8f8cb2" stroke-width="1.6"') + stroke("M17 152V228", "#cfd0e6", 2.4, ' opacity=".8"')
      // 현관 안쪽 (들어간 곳): 천장 · 뒷벽 · 옆벽 · 바닥
      + shape("M251 126L421 117V304L251 296Z", "#c6bdd1") + stroke("M356 160H421M356 232H421M356 262H421M392 224V300", "#b7adc4", 0.9)
      + shape("M251 126L421 117V138L340 142L267 137Z", "#e8e3ee") + [[300, 132], [372, 128], [405, 134]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="1.4" fill="#fffbe6"/>`).join("")
      + shape("M251 126L267 137V291L251 298Z", "#b6adc5") + shape("M338 142L350 140V287L338 292Z", "#b9b0c8")
      + shape("M251 297L267 291L338 292L350 287L421 289V306L251 306Z", "#ddd8e4")
      // 유리문
      + box(266, 141.6, 73, 152, "#7f7aa0", ' rx="1"') + box(269.6, 145, 66, 16.6, "#9aa0c4") + box(289, 147, 8, 13, "#e3eef8", ' opacity=".8"')
      + box(270, 164, 28.6, 126, "url(#dc-door)", ' stroke="#6f6a92" stroke-width="2"') + box(301.4, 164, 25.6, 126, "url(#dc-door)", ' stroke="#6f6a92" stroke-width="2"') + box(329.6, 164, 6.8, 126, "#9ea4c6")
      + stroke("M274 168L292 196M305 170L321 196", "#ffffff", 2.4, ' opacity=".35"')
      + deco.map(([x, y, c], k) => dot(x, y, n1(1.4 + rnd(k + 2) * 1.2), c)).join("") + snow(285, 279, 4.4) + snow(318, 275, 5.4) + snow(309, 268, 3) + snow(277, 268, 2.6)
      + stroke("M295.4 192V253M304.6 192V253M292.4 197h3M304.6 197h3M292.4 248h3M304.6 248h3", "#f4f6ff", 2.2)
      // 인터폰 · 안내문 · 창문 · 노란 표시
      + stroke("M352.6 128V191", "#ece9f4", 1.4)
      + box(345.6, 191, 9.6, 17, "#f7f6fb", ' rx="1.4" stroke="#aaa3c0" stroke-width=".8"') + dot(350.4, 197.4, 2.8, "#77718f")
      + box(356.4, 196.4, 15, 11.6, "#ffffff", ' stroke="#aaa3c0" stroke-width=".7"') + box(356.4, 209.4, 15, 11.6, "#ffffff", ' stroke="#aaa3c0" stroke-width=".7"')
      + dots([[359.6, 201], [364, 201], [368.4, 201]], "#f6b26b", 2.6) + dots([[359.6, 214], [364, 214], [368.4, 214]], "#8fc3ea", 2.6)
      + box(346.4, 219, 10, 16, "#f4f2f9", ' rx="2" stroke="#aaa3c0" stroke-width=".8"')
      + box(371.4, 151, 27.6, 74, "#9d96b8") + box(376.4, 154, 20, 67, "#c4d6ea", ' stroke="#8a84a8" stroke-width="1.6"') + stroke("M376.4 198H396.4", "#8a84a8", 1.6) + stroke("M380 158L390 180", "#ffffff", 2.4, ' opacity=".6"') + box(370, 224, 31, 3.4, "#ded9e8")
      + shape("M406 176V171.4A6.5 6.5 0 0 1 419 171.4V176Z", "#ffd65c", ' stroke="#e5ad2e" stroke-width=".8"') + dot(412.5, 171, 2.2, "#7a6a52") + box(406, 176.6, 13, 4.2, "#f2b94c", ' rx=".8"')
      // 긴 의자와 킥보드, 문 앞 노란 깔개
      + box(383.6, 259, 36.4, 17, "#eed0a6", ' rx="2" stroke="#d3ab7a" stroke-width="1"') + dots([[390, 264], [399, 264], [408, 264], [416, 264], [390, 270.6], [399, 270.6], [408, 270.6]], "#c99a68", 2.4)
      + box(382, 274.6, 38, 5, "#e5c093", ' rx="1.6"') + stroke("M386 280V288M416 280V288", "#c9a074", 2.6)
      + scooter(389, 238, 14, 388, 283) + stroke("M387 241l-2 9", "#ffffff", 3.6) + scooter(414, 253, 12, 413, 285) + scooter(350, 258, 3, 370, 280) + stroke("M346.6 264L354 252.6", "#ff7fb0", 3.2)
      + shape("M290 297.6L336 286.6L348.6 288L301 300.6Z", "#f6dc9a", ' stroke="#e8c776" stroke-width=".8"')
      // 오른쪽 안쪽 현관
      + shape("M485 112L590 106V302L485 297Z", "#bdb4ca") + shape("M485 112L590 106V130L497 133Z", "#e6e1ed") + shape("M485 112L497 133V292L485 297Z", "#cbc3d7") + stroke("M497 165H590M497 205H590M497 245H590M540 133V296", "#ada3bd", 0.9)
      + stroke("M251 126L421 117M421 117V304M251 126V297M485 112V298M485 112L590 106", "#bcb3c9", 1.2)
      // 간판 아래 차양과 등
      + shape("M186 89L251 84L320 75L404 65L439.4 76V86L420 89L234 102L186 93Z", "#a29dbc") + stroke("M251 85L268 99M320 76L342 93M404 66L420 87", "#8f89ab", 0.9)
      + shape("M186 78L251 72.4L320 64L404 53L439.4 66V76L404 65L320 75L251 84L186 89Z", "#8a84a8", ' stroke="#767095" stroke-width=".9" stroke-linejoin="round"') + stroke("M187 79.4L251 74L320 65.6L404 54.6", "#c9c5dd", 1.2)
      + `<text transform="translate(209 83.6) rotate(-5)" font-size="5.6" text-anchor="middle" dominant-baseline="central" class="scene-word" fill="#f4f2fb">국공립어린이집</text>`
      + `<ellipse cx="310" cy="93" rx="13" ry="3" fill="#7d779d"/>` + shape("M298.6 93.6Q300 104 310 104.4Q320 104 321.4 93.6Z", "#fffbea", ' stroke="#d9d2ba" stroke-width=".8"') + `<ellipse cx="305.6" cy="97" rx="3.4" ry="1.8" fill="#ffffff"/>`
      // 간판: 노란 병아리 + '만리 어린이집'
      + stroke("M219 69.6V77.4M224 69.2V76.6", "#e9b72f", 1.6)
      + shape("M220 39.4Q226 37.6 228.6 41.4L234 42.6L229.8 45.6C232.6 53 231.6 63 226 68.6Q220 72.4 207.6 70.6Q214.6 66 214.8 60C215 53 212.8 47 215.6 42.8Q217.2 40.2 220 39.4Z", "#ffd84a", ' stroke="#d9a520" stroke-width="1" stroke-linejoin="round"')
      + dot(225.4, 43.4, 1.2, "#6d5413") + stroke("M218.6 50Q217 60 213.6 66", "#fff0a8", 2, ' opacity=".9"')
      + `<text transform="translate(237 70.4) rotate(-5.4)" font-size="28.5" textLength="119" lengthAdjust="spacingAndGlyphs" class="scene-word school-sign" fill="#ffffff" stroke="#6d668f" stroke-width="3.4" stroke-linejoin="round" paint-order="stroke">만리 어린이집</text>`
      // 바닥 → 왼쪽 화단
      + paving + shape("M251 298L421 301V306L251 304Z", "#cfc8da", ' opacity=".35"')
      + shape("M-14 286H251L248 299L227 311L183 328L117 344L50 345L-14 336Z", "#dccbbd") + dots(grain(-8, 300, 190, 34, 60, 77), "#c9b4a4", 2) + dots(grain(0, 316, 120, 24, 30, 91), "#b9d6a4", 2.6)
      + foliage([[-14, 276], [6, 270], [20, 278], [22, 296], [-14, 304]], ["#a6cfa0", "#8dbb8d", "#c4e2b4"], 22, 13, 3) + flowers(-6, 273, 24, 18, 22, 19)
      + foliage(BUSH, ["#a3d09c", "#85b988", "#c2e4ae"], 70, 23, 3) + flowers(126, 272, 44, 18, 20, 29) + flowers(176, 280, 24, 10, 6, 31)
      + stroke("M-14 339L50 347.6L117 347.6L183 330.4L228.6 313.6L248.6 300.6", "#bdb8ce", 7.4) + stroke("M-14 337L50 345.4L117 345.4L183 328.4L227.6 311.6L247.6 299", "#e6e3ef", 3)
      // 왼쪽 뾰족한 나무
      + stroke("M78 296V322", "#b79a80", 7) + foliage(LEFT_TREE, ["#93c295", "#78ab81", "#b3dba4", "#86b78b"], 420, 3, 3.6)
      + `<ellipse cx="76" cy="316" rx="46" ry="5" fill="#9c8f94" opacity=".22"/>`
      // 문 앞 노란 점자 선
      + shape("M-14 342L2 344.4L262 383L252 389L-14 350Z", "#f8da86", ' stroke="#eac566" stroke-width=".8"') + dots(Array.from({ length: 34 }, (_, k) => [-8 + k * 7.8, 346.4 + k * 1.17]), "#fff0bd", 2)
      + shape("M-14 354L150 396H-14Z", "#fbfafc")
      // 오른쪽 화단: 둥근 경계석 · 낮은 나무 · 큰 둥근 나무
      + shape("M590 296H452C420 302 392 318 380 336C368 354 366 372 386 396H590Z", "#dccbbd")
      + stroke("M452 296C420 302 390 318 377 337C364 356 363 374 382 396", "#bdb8ce", 8) + stroke("M452 294.6C419 301 389 317 375.6 336C362.6 355.6 361.6 374 380.6 396", "#e6e3ef", 3.2)
      + foliage(HEDGE, ["#a5d29a", "#86bb86", "#c6e6aa"], 230, 51, 3.2)
      + shape("M466 330Q484 316 500 330Q516 322 520 344Q494 356 470 346Z", "#e0bfa0")
      + foliage(RIGHT_TREE, ["#8fc093", "#74a97f", "#b6dea2", "#83b588"], 430, 61, 4)
      + dots([[468, 336], [480, 343], [492, 338], [505, 346]], "#e8c7a4", 5)
      // 은은한 햇살
      + shape("M150 -14H215L130 150Z", "#ffffff", ' opacity=".22"') + shape("M455 -14H505L420 120Z", "#ffffff", ' opacity=".16"')
      + `</g>`;
  }

  // ───────── 바닷가 (여행): 뭉게구름 · 수평선 · 검은 바위 · 야자수 언덕 · 얕은 바다 · 모래밭 ─────────  사진 601 × 430
  function beach() {
    const cloud = (cx, cy, w, h, seed) => oval(cx, cy + h * 0.28, w * 0.52, h * 0.26, "#e2f1fb")
      + Array.from({ length: 19 }, (_, k) => { const t = k / 18, hump = Math.sin(Math.PI * t); return dot(n1(cx - w * 0.44 + t * w * 0.88 + (rnd(seed + k) - 0.5) * 5), n1(cy + h * 0.1 - hump * h * 0.22 - rnd(seed + k * 3) * hump * h * 0.2), n1(h * (0.15 + hump * 0.17 + rnd(seed + k * 7) * 0.1)), "#ffffff"); }).join("")
      + oval(cx, cy + h * 0.17, w * 0.47, h * 0.18, "#ffffff");
    const rocks = (x0, y0, x1, y1, n, seed) => Array.from({ length: n }, (_, k) => {
      const t = rnd(seed + k), x = x0 + t * (x1 - x0), y = y0 + rnd(seed + k * 5) * (y1 - y0), r = 3 + rnd(seed + k * 9) * 6 * (1 - Math.abs(t - 0.5));
      return shape(`M${n1(x - r * 1.5)} ${n1(y + r * 0.4)}Q${n1(x - r)} ${n1(y - r * 0.9)} ${n1(x)} ${n1(y - r * 0.7)}Q${n1(x + r * 1.2)} ${n1(y - r * 0.6)} ${n1(x + r * 1.5)} ${n1(y + r * 0.4)}Z`, ["#a79eb2", "#968ea6", "#bbb2c3"][k % 3])
        + stroke(`M${n1(x - r * 0.7)} ${n1(y - r * 0.45)}q${n1(r * 0.6)} ${n1(-r * 0.4)} ${n1(r * 1.2)} 0`, "#d6cfdd", 0.9);
    }).join("");
    const palm = (x, base, top, lean, seed) => {
      const cx = x + lean, s = 0.85 + rnd(seed) * 0.35;
      return stroke(`M${x} ${base}Q${n1(x + lean * 0.2)} ${n1((base + top) / 2)} ${cx} ${top}`, "#c2a288", 2.1)
        + [[-15, 2], [-12, -6], [-5, -9], [3, -10], [11, -6], [15, 1], [-9, 7], [10, 8]].map(([dx, dy], k) => stroke(`M${cx} ${top}Q${n1(cx + dx * 0.55 * s)} ${n1(top + (dy - 6) * s)} ${n1(cx + dx * s)} ${n1(top + dy * s)}`, k % 2 ? "#74b98c" : "#8fcd9c", 2.7)).join("")
        + dots([[cx - 2, top + 2], [cx + 2, top + 2.4]], "#c99c70", 3);
    };
    const lounger = (x, y, c) => stroke(`M${x} ${y}h13l7 -7`, "#ffffff", 3.2) + stroke(`M${x + 1} ${y - 0.4}h12l6.4 -6.4`, c, 1.8) + stroke(`M${x + 2} ${y}l-1 4M${x + 12} ${y}l2 4M${x + 18} ${y - 5}l2 9`, "#cdb9a4", 1.1);
    const ring = (x, y, c, cls) => `<g class="${cls}">${oval(x, y, 5.4, 2.6, "none", ` stroke="${c}" stroke-width="2.8"`)}${oval(x, y + 4, 8, 1.4, "none", ' stroke="#ffffff" stroke-width=".8" opacity=".8"')}</g>`;
    const SHORE = "M-10 322C40 320 90 318 150 316C200 312 260 304 300 300C350 296 400 294 440 290C480 284 510 276 522 268C516 261 496 257 470 255";
    return photo(601, 66, "#bfe6fa",
      linear("tr-sky", [[0, "#93cdf4"], [0.6, "#bfe4fa"], [1, "#e6f6fd"]]) + linear("tr-sea", [[0, "#7fc0e2"], [0.22, "#8fd6dc"], [0.65, "#ace6da"], [1, "#d2f2e4"]]) + linear("tr-sand", [[0, "#fbe9c4"], [1, "#f9dfb2"]]),
      box(-10, -10, 621, 244, "url(#tr-sky)")
      // 구름: 뭉게구름 셋 + 옅은 새털구름
      + stroke("M96 143q60 -8 130 -2t100 -1M120 152q50 4 110 0M455 128q50 -10 110 -4M470 164q40 -6 100 -2M20 100q50 -6 90 0M250 112q60 -10 120 -6", "#ffffff", 4.4, ' opacity=".42"')
      + cloud(505, 84, 170, 44, 3) + cloud(366, 70, 48, 25, 23) + cloud(228, 62, 72, 20, 41) + cloud(540, 154, 150, 24, 57) + cloud(8, 150, 26, 10, 71)
      // 바다
      + box(-10, 231, 621, 110, "url(#tr-sea)") + stroke("M-10 231.4H320", "#74b6d8", 1.2)
      + stroke("M20 240h30M80 236h18M150 243h40M230 238h22M30 280h24M110 292h34M200 276h26M330 280h30M400 268h22M60 305h30M250 270h18M150 268h16M300 288h26", "#ffffff", 1.2, ' opacity=".55"')
      // 야자수 언덕
      + shape("M296 245Q320 236 360 233Q420 230 480 229L610 227V247Q570 244 540 244Q505 246 475 252Q430 256 380 253Q330 252 296 250Z", "#a9d9a2")
      + foliage([[318, 240], [345, 233], [380, 236], [410, 231], [450, 236], [470, 232], [500, 238], [470, 249], [420, 251], [360, 249], [326, 247]], ["#97cf9a", "#7dbb8a", "#b9e4ac"], 110, 17, 2.6)
      + [[324, 238, 216, -2], [345, 238, 217, 3], [366, 236, 206, -4], [378, 235, 213, 5], [397, 234, 201, -3], [411, 236, 190, 4], [426, 234, 182, -5], [450, 234, 191, 3], [465, 236, 196, -3], [478, 238, 200, 4], [495, 238, 170, -6], [505, 237, 186, 5], [517, 238, 191, -2], [527, 236, 178, 4], [540, 236, 170, -4], [552, 234, 174, 5], [561, 236, 183, -5], [573, 236, 185, 3], [588, 234, 180, -3], [598, 236, 191, 4]]
        .map(([x, b, t, l], k) => palm(x, b, t, l, k + 5)).join("")
      // 바위와 흰 파도
      + rocks(-6, 254, 22, 262, 9, 11) + rocks(22, 255, 112, 262, 34, 31) + rocks(208, 255, 304, 262, 30, 53) + rocks(292, 252, 442, 258, 38, 83)
      + stroke("M108 256q8 -4 16 0t16 -1t16 1t14 -2M176 262q10 -3 20 0t18 -1M200 258q8 -3 14 0M-6 266q14 -3 26 0M112 264q20 3 44 0", "#ffffff", 2, ' opacity=".92"')
      // 모래밭: 젖은 모래 → 흰 물거품 선
      + shape(`${SHORE}L520 244L610 238V440H-10Z`, "url(#tr-sand)") + stroke(SHORE, "#eed2a4", 7, ' opacity=".75"') + stroke("M-10 318C40 316 90 314 150 312C200 308 260 300 300 296C350 292 400 290 440 286C480 280 506 273 517 267", "#ffffff", 2.4, ' opacity=".95"')
      + shape("M522 268Q560 262 610 262V300Q560 288 522 268Z", "#f6d9a8", ' opacity=".6"')
      + dots(grain(-8, 318, 616, 112, 240, 101), "#efd29f", 2.6, ' opacity=".8"') + dots(grain(-8, 330, 616, 100, 150, 211), "#fff4da", 2.2)
      + stroke("M30 352q14 -4 28 0M120 372q18 -5 34 0M300 345q16 -4 30 0M420 392q18 -5 34 0M200 410q20 -5 38 0M480 330q14 -4 26 0M540 360q16 -4 30 0M70 400q14 -4 28 0", "#edd09d", 1.6, ' opacity=".7"')
      // 해변 의자 · 접은 파라솔 · 줄
      + lounger(391, 298, "#ff9eb5") + lounger(418, 299, "#8ecdf0") + lounger(436, 292, "#ffd27d") + lounger(139, 319, "#9fdcc0") + lounger(157, 320, "#ffb199") + lounger(-2, 329, "#b9a8ee") + lounger(556, 283, "#ff9eb5")
      + stroke("M381 290v11M456 283v11M550 279v11M381 292q35 6 75 -7", "#c2a68e", 1.1)
      + stroke("M563 258v28", "#bfa28a", 1.8) + shape("M563 255L568.4 276H557.6Z", "#9fd8d2", ' stroke="#74bdb8" stroke-width=".8"') + stroke("M563 257v19", "#ffffff", 1)
      // 물놀이 튜브
      + ring(15, 299, "#ff8fb3", "float") + ring(27, 297, "#ffd166", "float late") + ring(89, 313, "#7fd0c8", "float") + ring(197, 297, "#ffb36b", "float late") + ring(236, 292, "#8fc6f2", "float") + ring(268, 300, "#ffe066", "float late") + ring(358, 271, "#ff9ecb", "float")
      // 햇살
      + shape("M-10 -10H150L-10 150Z", "#ffffff", ' opacity=".16"'));
  }

  // ───────── 놀이터: 아파트와 소나무 · 지붕 탑 셋 · 통 미끄럼틀 둘 · 나무 다리 · 알록달록 바닥 ─────────  사진 734 × 476
  function playground() {
    const tower = (x0, y0, w, h, fill, cols, rows, glass = "#c4dcf0") => {
      const cw = w / cols, rh = h / rows;
      let win = "";
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) win += `M${n1(x0 + i * cw + cw * 0.22)} ${n1(y0 + j * rh + rh * 0.24)}h${n1(cw * 0.56)}v${n1(rh * 0.5)}h${n1(-cw * 0.56)}Z`;
      return box(x0, y0, w, h, fill, ' stroke="#d3cfdd" stroke-width=".8"') + shape(win, glass) + box(n1(x0 + w * 0.46), y0, n1(cw * 0.18), h, "#ffffff", ' opacity=".45"');
    };
    const pine = (clumps) => clumps.map(([x, y, rx, ry, s]) => foliage(blob(x, y, rx, ry, s, 13), ["#9ac4a8", "#82ae97", "#b9dcbd"], Math.round(rx * ry * 0.065), s + 3, 2.9)).join("");
    const leaf = (x, y, rx, ry, s, tones = ["#b4dba2", "#98c78f", "#d2ecb8"]) => foliage(blob(x, y, rx, ry, s, 16), tones, Math.round(rx * ry * 0.036), s + 9, 3.5);
    const WOOD = "#a97b68", WOOD_L = "#8d6455";
    const post = (x, y0, y1, w = 7) => box(n1(x - w / 2), y0, w, y1 - y0, WOOD, ` stroke="${WOOD_L}" stroke-width=".8"`) + stroke(`M${n1(x - w / 4)} ${y0 + 3}V${y1 - 3}`, "#c99d87", 1) + box(n1(x - w / 2 + 1), y1, w - 2, 5, "#cdd0dc");
    const PLANK = { b: "#c8906f", d: "#a97a6c", o: "#bcc58a", c: "#f1deba" };
    const planks = (list) => list.map(([x, y0, w, y1, c]) => box(x, y0, w, y1 - y0, PLANK[c], ' rx="1.4" stroke="#8f6a5c" stroke-width=".7"') + dot(n1(x + w / 2), y0 + 4, 0.8, "#fff4e4") + dot(n1(x + w / 2), y1 - 4, 0.8, "#fff4e4")).join("");
    const net = (x, y, w, h) => {
      let d = "";
      for (let k = -h; k < w; k += 5.4) {
        const a = Math.max(0, -k), b = Math.min(h, w - k);
        d += `M${n1(x + k + a)} ${n1(y + a)}L${n1(x + k + b)} ${n1(y + b)}M${n1(x + w - k - a)} ${n1(y + a)}L${n1(x + w - k - b)} ${n1(y + b)}`;
      }
      return box(x, y, w, h, "#efeae6", ' opacity=".75"') + stroke(d, "#c9bfb8", 0.7) + box(x, y, w, h, "none", ' stroke="#e4cfae" stroke-width="2.4"');
    };
    // 줄무늬 지붕: 위 두 점(a, b)과 아래 두 점(c, e) 사이를 번갈아 칠해요
    const striped = (a, b, c, e, n, one = "#f1bab2", two = "#fbeee4") => {
      const at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      return Array.from({ length: n }, (_, k) => shape(poly([at(a, b, k / n), at(a, b, (k + 1) / n), at(e, c, (k + 1) / n), at(e, c, k / n)]), k % 2 ? two : one)).join("") + stroke(poly([a, b, c, e]), "#b57b6a", 1.4);
    };
    // 통 미끄럼틀: 굵은 길을 겹쳐 그려 둥글게, 마디마다 띠, 가운데는 투명창
    const tube = (d, glass, rings) => stroke(d, "#cbb49c", 43) + stroke(d, "#ecdec9", 39) + stroke(d, "#f8eede", 22) + stroke(d, "#fffaf0", 6, ' opacity=".9"')
      + stroke(glass, "#a9c3cf", 33) + stroke(glass, "#d6e8f0", 29) + stroke(glass, "#ffffff", 5, ' opacity=".75"')
      + rings.map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 -21.5Q7 0 0 21.5" fill="none" stroke="#c9b199" stroke-width="4.6"/><path d="M-1.6 -21Q5 0 -1.6 21" fill="none" stroke="#fbf1e2" stroke-width="1.8"/></g>`).join("");
    const hand = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s} 1)"><path d="M-4 6C-6.4 1 -6 -2 -4.4 -2.4L-3.4 1V-6.4Q-2.4 -8 -1.4 -6.4V-1V-8.4Q-.2 -10 .9 -8.4V-1V-7.6Q2 -9.2 3 -7.6V0V-4.8Q4.2 -6.2 5 -4.6V2C5 5.6 3 8 .4 8Q-2.6 8 -4 6Z" fill="#fffdf6" stroke="#7d8c6c" stroke-width="1" stroke-linejoin="round"/></g>`;
    const sign = (x, y, w, h) => shape(`M${x} ${y + h}V${y + 12}Q${x} ${y + 8} ${x + 5} ${y + 8}L${x + w * 0.28} ${y}H${x + w * 0.72}L${x + w - 5} ${y + 8}Q${x + w} ${y + 8} ${x + w} ${y + 12}V${y + h}Z`, "#e4ecd2", ' stroke="#b7c49c" stroke-width="1.1"')
      + hand(x + w * 0.4, y + 13, 1) + hand(x + w * 0.62, y + 13, -1) + stroke(`M${x + 9} ${y + h - 8}H${x + w - 9}M${x + 14} ${y + h - 3.6}H${x + w - 14}`, "#93a37c", 2.2, ' stroke-dasharray="3 3"');

    return photo(734, 15, "#eef7fd",
      linear("pg-sky", [[0, "#d4ecfb"], [1, "#f6fbfe"]]),
      box(-10, -10, 754, 380, "url(#pg-sky)")
      // 아파트
      + tower(-10, -10, 62, 310, "#dedae4", 4, 24, "#cfd0e0") + tower(52, -10, 62, 300, "#e9e6ec", 2, 20, "#d4dbe8") + tower(112, -10, 92, 124, "#eeecf3", 8, 11)
      + tower(252, -10, 40, 108, "#e2d3dd", 3, 9) + tower(292, -10, 44, 112, "#e6e3ec", 4, 10) + tower(334, -10, 36, 116, "#f3f2f7", 3, 10) + tower(354, -10, 78, 150, "#f4f3f8", 7, 13)
      + tower(431, -10, 36, 160, "#d6deec", 2, 14) + tower(466, -10, 68, 178, "#f5f4f9", 6, 15) + tower(540, -10, 102, 184, "#f1f0f6", 9, 15) + tower(656, 82, 88, 140, "#f4f3f8", 7, 12)
      + tower(240, 101, 54, 40, "#d9d5e0", 2, 1, "#aeb4cc")
      // 뒤쪽 나무와 덤불
      + leaf(170, 205, 112, 82, 5) + leaf(95, 245, 62, 52, 15) + leaf(250, 250, 70, 56, 25, ["#a9d49b", "#8ec088", "#c6e5ae"]) + leaf(470, 190, 58, 62, 35, ["#a2cc9e", "#86b58d", "#c1e1b2"]) + leaf(575, 190, 78, 48, 45) + leaf(650, 245, 55, 58, 55) + leaf(730, 270, 40, 70, 65)
      + leaf(430, 300, 52, 34, 75, ["#a6ce9b", "#8bb88a", "#c3e0ad"]) + leaf(300, 330, 90, 30, 85, ["#a8d09a", "#8dbb88", "#c4e2ad"]) + leaf(110, 330, 80, 28, 95, ["#a6cd99", "#89b787", "#c1dfab"]) + leaf(525, 330, 70, 26, 105, ["#9fcb96", "#84b484", "#bddda9"]) + leaf(10, 335, 38, 24, 115)
      + box(-10, 346, 754, 20, "#d9c9bd") + leaf(380, 352, 70, 11, 125) + leaf(600, 350, 40, 9, 135)
      + shape("M538 353L573 333L612 334L590 355Z", "#e6e3ec") + stroke("M548 348h30M560 341h28M572 336h24", "#ffffff", 3.4)
      // 흰 말 조형 · 파란 공 장식
      + shape("M28 328V316Q28 308 38 309L40 298L43 292L45 298Q50 302 46 305L44 304V316L47 333H44L41 319H34L32 333H29Z", "#ffffff", ' stroke="#cfd3e0" stroke-width=".8"')
      + dot(56, 257, 7.4, "#8fd3d6") + dot(66, 264, 8.6, "#7cc7d2") + dot(57, 274, 7, "#9adbdc") + dot(54, 255, 2.2, "#e6fbfb")
      // 소나무 (줄기 → 갓)
      + stroke("M44 330C42 270 30 240 34 190C38 150 22 120 18 66M34 150C52 120 74 100 84 70M101 134C98 104 104 80 118 48M202 142C198 112 190 96 214 74M700 170C690 140 668 112 664 70M679 118C702 96 712 80 716 54", "#bd957f", 6.4)
      + stroke("M42 322C40 270 28 240 32 190M698 168C688 140 668 112 662 72", "#d9b7a2", 1.8)
      + pine([[22, 40, 44, 21, 3], [66, 62, 34, 15, 13], [8, 82, 30, 12, 23], [124, 34, 48, 22, 33], [150, 62, 26, 12, 43], [110, 110, 40, 9, 53], [208, 66, 38, 18, 63], [224, 92, 24, 14, 73], [292, 166, 30, 38, 83], [641, 30, 50, 26, 93], [700, 18, 46, 28, 103], [718, 74, 34, 18, 113], [610, 60, 28, 14, 123]])
      // 바닥: 청록 고무 바닥 + 주황·노랑 별 모양 + 모래색
      + box(-10, 361, 754, 130, "#a8ded5") + shape("M-10 360Q80 364 180 362T380 362T560 360T744 364V366H-10Z", "#98d3ca")
      + shape("M286 415Q330 396 373 388Q470 372 573 373Q660 372 744 379V490H180L248 432Z", "#f7e9cf")
      + shape("M-10 416L50 415L133 408L140 393L187 388L207 416L235 426L313 411L384 414L316 432L204 444L186 492H-10Z", "#f8caa2")
      + shape("M-10 421L127 410L151 423L205 427L134 444L100 474L58 461L-10 468Z", "#fbe2a6") + shape("M608 492L616 461L676 476L668 492Z", "#fbe2a6")
      + dots(grain(190, 392, 540, 90, 130, 7), "#fffaec", 1.8) + dots(grain(-8, 366, 280, 24, 60, 19), "#c9ede6", 1.8)
      + oval(240, 436, 56, 6, "#9c8a86", ' opacity=".2"') + oval(625, 411, 48, 5, "#9c8a86", ' opacity=".2"') + oval(370, 374, 80, 5, "#5f8f8a", ' opacity=".18"')
      // 왼쪽 탑 · 계단
      + post(126, 226, 378) + post(141, 228, 366) + post(180, 226, 377) + post(190, 228, 364, 6)
      + box(120, 316, 76, 6, "#b9856f") + planks([[146, 280, 10, 314, "b"], [157, 282, 11, 314, "o"], [133, 281, 9, 314, "d"]]) + stroke("M121 277H186M121 314H188M123 277V316M184 277V316", "#f1deba", 4.2)
      + stroke("M22 346L95 285M62 346L121 292", "#a97b68", 5) + stroke("M22 386L95 300M62 389L122 306", "#8d6455", 6)
      + Array.from({ length: 7 }, (_, k) => stroke(`M${n1(23 + k * 11.4)} ${n1(379 - k * 12.6)}L${n1(62 + k * 9.6)} ${n1(382 - k * 12.8)}`, "#b8876f", 4)).join("")
      + stroke(Array.from({ length: 8 }, (_, k) => `M${n1(27 + k * 9.6)} ${n1(342 - k * 8)}v38M${n1(66 + k * 7.6)} ${n1(343 - k * 7.4)}v38`).join(""), "#c0917a", 2)
      + stroke("M22 343V388M62 343V390M95 284V318M121 290V318", "#a97b68", 6)
      + shape("M113 224L130 191L143 182L163 171L195 183L193 197L201 233L186 226Z", "#c98b73", ' stroke="#a96f5c" stroke-width="1.2" stroke-linejoin="round"')
      + striped([130, 190], [193, 190], [186, 227], [114, 224], 7)
      // 왼쪽 탑과 가운데 탑 사이
      + post(282, 296, 373, 6) + post(262, 262, 366, 5) + post(302, 272, 372, 5) + stroke("M190 300Q230 306 282 300M190 317H282", "#b9856f", 4.4) + stroke(Array.from({ length: 9 }, (_, k) => `M${196 + k * 10} 301v15`).join(""), "#e8d4b2", 2)
      // 가운데 높은 탑
      + post(318, 112, 378, 8) + post(361, 262, 366, 6) + post(445, 160, 366, 7) + box(314, 348, 112, 13, "#8f6b60", ' rx="1.4"') + stroke("M316 350H424", "#b99486", 1.4)
      + stroke("M416 278V348M436 278V346", "#b9856f", 3) + stroke(Array.from({ length: 6 }, (_, k) => `M416 ${284 + k * 11.4}H436`).join(""), "#d7b9a2", 2.4)
      + shape("M296 186H440L434 255L384 268H296Z", "#c4866d", ' stroke="#a56c5a" stroke-width="1.2"') + stroke("M300 206H436M300 226H434M300 246H420", "#b37862", 0.9)
      + box(401, 194, 25, 30, "#f58f74", ' rx="1.6"') + box(404, 197, 8.4, 7.6, "#fde7c4") + box(415, 197, 8.4, 7.6, "#fde7c4") + box(404, 207.4, 8.4, 13, "#fde7c4") + box(415, 207.4, 8.4, 13, "#fde7c4")
      + planks([[316, 119, 7, 193, "o"], [323, 119, 8, 160, "d"], [334, 123, 9, 158, "d"], [348, 121, 10, 158, "b"], [362, 121, 9, 156, "o"], [373, 120, 5, 158, "c"]]) + net(332, 157, 46, 27) + stroke("M316 122H380M316 157H380M316 186H380", "#f1deba", 3.2)
      + shape("M342 38L304 117L318 118L345 70L384 100L384 66Z", "#c98b73") + shape("M302 117L345 39L385 98Z", "#c98b73", ' stroke="#a56c5a" stroke-width="1.4" stroke-linejoin="round"')
      + striped([345, 39], [385, 62], [434, 117], [385, 99], 6) + striped([423, 119], [441, 133], [468, 163], [424, 144], 4)
      + post(380, 98, 380, 9) + post(421, 116, 374, 7)
      + shape("M383 148L447 186V200L383 176Z", "#c4866d") + striped([383, 144], [399, 150], [448, 192], [384, 170], 5)
      + shape("M303 256H380V270L303 270Z", "#c4866d") + striped([313, 252], [380, 253], [372, 273], [302, 273], 8) + shape("M368 266H380V314L368 296Z", "#f0957c")
      // 나무 다리
      + post(498, 196, 381, 9) + post(519, 202, 376, 8)
      + net(444, 205, 52, 32) + net(525, 220, 33, 30) + net(583, 222, 33, 30)
      + planks([[437, 197, 8, 281, "d"], [448, 232, 9, 287, "o"], [459, 235, 10, 290, "b"], [472, 207, 11, 295, "o"], [485, 210, 10, 298, "b"],
        [503, 217, 11, 318, "b"], [515, 217, 10, 318, "d"], [526, 250, 6, 318, "d"], [533, 250, 10, 318, "b"], [544, 250, 11, 318, "d"], [558, 218, 11, 318, "o"], [571, 218, 11, 318, "b"], [588, 253, 7, 317, "b"], [596, 255, 10, 316, "o"], [607, 220, 8, 315, "c"], [616, 218, 11, 315, "o"], [629, 218, 11, 315, "d"]])
      + stroke("M437 199L496 211M503 218H642M437 281L496 298M503 316H642", "#f1deba", 3.6)
      // 오른쪽 탑
      + post(624, 182, 234, 7) + post(645, 187, 243, 7) + post(704, 182, 377, 10) + post(719, 187, 379, 10) + box(666, 296, 44, 70, "#a97c70") + stroke("M668 312H708M668 330H708M668 348H708", "#c29c90", 1.4)
      + shape("M643 232Q676 236 713 243V297H643Z", "#c4866d", ' stroke="#a56c5a" stroke-width="1.2"')
      + shape("M603 173L690 164L730 163L710 182L633 188Z", "#a98891", ' stroke="#8c6d78" stroke-width="1.4" stroke-linejoin="round"') + stroke("M616 177L712 170M626 182L708 177", "#c3a7ae", 1)
      + stroke("M692 192L744 204M694 200L744 214", "#b9bd86", 6) + stroke("M728 206q4 36 1 74", "#f08f7e", 2)
      // 미끄럼틀 둘 (통 → 나오는 곳 → 안내판)
      + tube("M352 216C330 224 304 232 282 248C255 267 220 292 208 318C198 340 200 358 214 372C222 380 232 384 240 385", "M303 236C291 243 278 251 264 261", [[338, 221, 160], [317, 229, 156], [306, 234, 152], [263, 262, 144], [237, 282, 140], [213, 312, 120], [203, 343, 92]])
      + stroke("M205 380V413", "#b9bccb", 2.2) + stroke("M238 424V434", "#8f6b60", 3.4)
      + shape("M204 371C204 351 222 343 244 347C271 355 289 384 288 401C286 421 262 429 240 427C214 421 204 397 204 371Z", "#f4e9d8", ' stroke="#cbb49c" stroke-width="2.4"')
      + shape("M216 373C218 357 232 352 245 356C262 365 274 385 271 399C263 411 245 411 232 404C221 394 215 384 216 373Z", "#bba797") + shape("M222 388C232 398 252 402 270 398C262 411 245 411 232 404Z", "#d8c8b6") + shape("M224 368Q238 356 252 364Q240 364 232 376Z", "#cfe0e4", ' opacity=".8"')
      + sign(205, 311, 60, 41)
      + tube("M690 258C677 268 666 283 657 300C648 320 640 341 631 356C628 361 626 364 623 366", "M677 268C670 275 665 284 660 293", [[682, 264, 136], [660, 295, 121], [645, 329, 114]])
      + stroke("M663 366V392", "#b9bccb", 2.2) + stroke("M627 400V411", "#8f6b60", 3.4)
      + oval(624, 366, 37, 35, "#f4e9d8", ' stroke="#cbb49c" stroke-width="2.4" transform="rotate(-20 624 366)"') + oval(627, 363, 25, 26, "#bba797", ' transform="rotate(-20 627 363)"') + shape("M606 372Q620 396 648 378Q640 392 626 391Q612 388 606 372Z", "#dccdbb") + shape("M611 352Q622 340 640 344Q626 348 618 362Z", "#cfe0e4", ' opacity=".8"')
      + sign(597, 302, 61, 37)
      // 햇살
      + shape("M300 -10H360L150 220Z", "#ffffff", ' opacity=".14"'));
  }

  // ───────── 노리몽땅 (키즈카페): 글자 모양 손잡이가 붙은 오르기 벽 · 나무 벽 · 신발장과 파란 문 · 푹신한 매트 ─────────  사진 618 × 445
  //   벽의 원래 간판 자리 대신, 아이가 부르는 이름 '노리몽땅'을 사람에게 안 가려지게 위에 크게 붙였어요
  function noriPlay() {
    const lamp = (x, y, r) => oval(x, y, r * 1.9, r * 0.9, "#fff7d6", ' opacity=".55"') + oval(x, y, r, r * 0.45, "#ffffff", ' stroke="#eadfbe" stroke-width=".8"');
    const bar = (x, y, w, h) => box(x, y, w, h, "#f8e4a4", ' rx="1.4"') + box(x + 2, y + h - 3, w - 4, 3.4, "#fffdf2", ' rx="1.4"');
    // 글자 모양 오르기 손잡이
    const HOLDS = [[98, 97, "H", 1], [123, 99, "I", 0], [147, 101, "K", 0], [110, 117, "O", 0], [93, 128, "L", 0], [142, 126, "Z", 1], [163, 125, "P", 0], [121, 134, "I", 1], [101, 149, "B", 1], [138, 152, "Y", 0], [165, 152, "J", 0], [95, 166, "I", 0], [116, 177, "A", 0], [138, 176, "T", 1], [166, 176, "D", 1], [95, 194, "D", 0], [120, 208, "F", 1], [146, 204, "E", 0], [169, 197, "S", 0], [99, 219, "O", 0], [142, 226, "C", 0], [169, 223, "D", 1],
      [26, 119, "Y", 0], [72, 125, "B", 0], [7, 142, "W", 1], [34, 139, "V", 1], [59, 140, "I", 1], [72, 153, "S", 0], [44, 161, "M", 0], [27, 167, "P", 1], [5, 176, "G", 1], [51, 180, "A", 1], [76, 177, "S", 1], [12, 203, "I", 0], [29, 203, "J", 1], [46, 208, "V", 1], [69, 202, "I", 0], [12, 235, "O", 0], [33, 234, "E", 0], [55, 234, "R", 1], [76, 230, "P", 0]];
    const holds = HOLDS.map(([x, y, c, dk], k) => `<g transform="rotate(${Math.round((rnd(k) - 0.5) * 30)} ${x} ${y})">${word(x, y + 6, 17, c, dk ? "#6fb58b" : "#a9da86", ` stroke="${dk ? "#4f9770" : "#7fba66"}" stroke-width="4.2" stroke-linejoin="round" paint-order="stroke"`)}${dot(x - 1.6, y - 2.4, 1.1, "#ffffff", ' opacity=".7"')}</g>`).join("");
    const WOOD = "#f6e5c6", EDGE = "#dcc195";
    const panel = (d) => shape(d, WOOD, ` stroke="${EDGE}" stroke-width="1.2" stroke-linejoin="round"`);
    // 나뭇결
    const veins = (x0, x1, y0, y1, n, seed) => stroke(Array.from({ length: n }, (_, k) => { const x = x0 + rnd(seed + k) * (x1 - x0), y = y0 + rnd(seed + k * 3) * (y1 - y0 - 60); return `M${n1(x)} ${n1(y)}c${n1(rnd(k) * 6 - 3)} 18 ${n1(rnd(k + 5) * 8 - 4)} 34 ${n1(rnd(k + 9) * 4 - 2)} ${n1(40 + rnd(k + 2) * 40)}`; }).join(""), "#ecd5ae", 0.9, ' opacity=".8"');
    // 신발장 칸
    let cubby = "", shoes = "";
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      const x = 436 + i * 15.2, y = 167 + j * 10.8;
      cubby += `M${n1(x)} ${n1(y)}h12.8v8.8h-12.8Z`;
      if (rnd(i * 7 + j * 13) > 0.62) shoes += oval(n1(x + 6.4), n1(y + 6.6), 4.4, 1.8, ["#8d86a8", "#ff9fb4", "#8fc4ee", "#b6dc9a"][(i + j) % 4]);
    }
    return photo(618, 32, "#fbf8f1",
      linear("kc-glass", [[0, "#cfe3ea"], [1, "#e8f2f2"]], 1, 1) + linear("kc-ceil", [[0, "#f7f3ea"], [1, "#fffdf8"]]),
      box(-10, -10, 638, 150, "url(#kc-ceil)")
      // 천장: 민트 둥근 띠 · 거울 구멍 · 등
      + oval(166, 10, 164, 28, "#e9f7f2", ' stroke="#aee2d0" stroke-width="7"') + oval(166, 8, 132, 19, "#fbfdfb", ' stroke="#cdeee1" stroke-width="3"')
      + shape("M353 22C356 9 392 -4 430 -2C470 -6 496 4 493 14C490 22 478 20 478 28C478 40 452 46 428 42C396 44 352 36 353 22Z", "#ecdcc2", ' stroke="#cbbba4" stroke-width="1.6"')
      + shape("M443 -3C470 -6 496 4 493 14C490 22 478 20 478 28C478 38 462 43 443 43Z", "#e9bf86") + stroke("M455 -3V43M468 0V41M481 4V30M443 8H492M443 19H482M443 30H477", "#fbe3b8", 1.2)
      + stroke("M368 10L372 38M398 0L400 42M426 -2V42", "#dcc7a8", 0.9) + shape("M362 14Q390 0 420 2Q392 8 378 26Z", "#ffffff", ' opacity=".5"')
      + lamp(161, 44, 9) + lamp(326, 42, 9) + lamp(493, 41, 9.4) + lamp(483, 97, 4.4) + lamp(482, 108, 3.8) + lamp(555, 102, 4) + lamp(570, 93, 4.6) + lamp(544, 109, 3.4)
      + oval(171, 51, 16, 3.4, "#efece4", ' stroke="#d6d0c2" stroke-width=".9"')
      + bar(530, 53, 92, 12) + bar(495, 72, 90, 11) + bar(493, 84, 77, 9)
      // 하늘색 벽 + 오른쪽 복도
      + shape("M-10 41L80 57L290 55V300H-10Z", "#c3e7ee")
      + box(432, 108, 200, 200, "#efe9de")
      + box(442, 113, 86, 52, "url(#kc-glass)", ' stroke="#d9c8a8" stroke-width="1.6"') + stroke("M455 113V165M491 113V165", "#d9c8a8", 1.6) + stroke("M446 130h38M462 122h24", "#ffffff", 2, ' opacity=".7"')
      + [446, 458, 470, 484, 497, 511].map((x, k) => shape(`M${x} 164V153L${x + 6} 147L${x + 12} 153V164Z`, ["#f9c3cf", "#fbe6a6", "#bfe3c0", "#bcd8f4"][k % 4])).join("")
      + box(433, 164, 96, 69, "#f9d48e", ' stroke="#e5b766" stroke-width="1"') + shape(cubby, "#e9bd74") + shoes
      + box(528, 109, 48, 124, "#fbe8ac") + box(532, 130, 46, 110, "#eeedf2", ' stroke="#d4d2de" stroke-width="1"') + shape("M539 238V158Q539 138 554 138Q569 138 569 158V238Z", "#fbe6a2")
      + shape("M573 98L630 86V272L573 252Z", "#a8bbea") + shape("M550 126L594 124V258L550 254Z", "#94b6ea", ' stroke="#789bd6" stroke-width="1.2"') + shape("M556 250V152Q556 132 572 132Q588 132 588 152V250Z", "#e9eef8") + shape("M558 232L564 212L569 224L575 206L581 222L586 214V248H558Z", "#f9dfa0", ' opacity=".9"') + stroke("M553 190v14", "#ffffff", 2.6)
      + box(505, 107, 13, 11, "#7fcfa0", ' rx="1.4"') + stroke("M508 112.4h6M511.6 109.6l3 2.8-3 2.8", "#ffffff", 1.3)
      // 복도 바닥
      + shape("M428 232H632V262L573 252L550 254H528V232Z", "#d9d3cd") + shape("M428 233L528 233L550 254L594 257L632 272V420H428Z", "#f0eeea") + stroke("M437 264H600M446 288H630M500 233L520 330M566 256L612 380", "#dedad3", 0.9)
      + [[449, 253], [456, 254], [467, 255], [476, 256], [488, 255], [495, 256], [530, 258], [539, 258]].map(([x, y], k) => oval(x, y, 4.6, 2, ["#bdb1c6", "#cdbfb2"][k % 2])).join("")
      + box(589, 231, 12, 32, "#ffffff", ' rx="1.4" stroke="#d6d3dd" stroke-width=".9"') + dot(595, 243, 2.6, "#d6d3dd")
      // 나무 벽: 구름 모양 윗선의 오르기 벽 셋 + 모서리가 둥근 기둥 벽
      + panel("M-10 100Q4 88 16 104V302H-10Z") + panel("M15 302V100C18 84 30 77 46 77C62 77 74 84 79 92V302Z") + panel("M79 302V90C84 76 104 68 128 68C152 68 174 80 178 100V302Z")
      + panel("M178 302V99C182 86 192 81 204 81C208 81 212 82 215 83C222 66 236 55 256 55H283V302Z")
      + panel("M282 55H386C416 55 440 70 446 110L430 299L282 296Z") + veins(-4, 276, 90, 292, 44, 5) + veins(284, 424, 62, 292, 36, 61)
      + stroke("M282 88H442M303 55V296M323 55V297M345 55V297M366 55V297M385 55V297M404 58V298M424 68V299", "#e4caa0", 0.9)
      + shape("M427 68C440 78 446 96 446 110L430 299L424 299V68Z", "#ecd5ae") + stroke("M440 100L429 296", "#fff4dd", 2)
      + dots([[20, 110], [20, 160], [20, 210], [20, 260], [74, 110], [74, 160], [74, 210], [74, 260], [86, 110], [86, 160], [86, 210], [86, 260], [172, 130], [172, 180], [172, 230], [172, 280]], "#d3b98f", 2.2)
      + holds
      // 안전 안내판 둘
      + box(291, 166, 31, 26, "#ffffff", ' rx="1.6" stroke="#b9b2c4" stroke-width="1.2"') + stroke("M296 171h21M295 176h23M295 180h19M295 184h23M295 188h16", "#a49db4", 1.2, ' stroke-dasharray="5 1.4"')
      + box(291, 198, 31, 21, "#ffffff", ' rx="1.6" stroke="#b9b2c4" stroke-width="1.2"') + stroke("M295 204h23M295 210h23M295 215h23M302 204v11M311 204v11", "#a49db4", 0.8)
      // 간판 '노리몽땅'
      + word(354, 108, 31, "노리몽땅", "#ff9a3d", ' stroke="#ffffff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"') + word(354, 108, 31, "노리몽땅", "#ff9a3d", ' stroke="#d9701c" stroke-width=".8"')
      + [[287, 84, "#ffd54f"], [423, 90, "#ff8fb3"], [291, 117, "#8fd3c8"], [419, 115, "#ffd54f"]].map(([x, y, c], k) => `<g class="float${k % 2 ? " late" : ""}">${shape(`M${x} ${y - 6}L${x + 1.8} ${y - 1.8}L${x + 6} ${y}L${x + 1.8} ${y + 1.8}L${x} ${y + 6}L${x - 1.8} ${y + 1.8}L${x - 6} ${y}L${x - 1.8} ${y - 1.8}Z`, c)}</g>`).join("")
      // 매트 바닥: 크림색 큰 매트 + 노랑·하늘 매트
      + shape("M-10 303L24 299L90 281L322 283L390 283L430 299L632 384V430H-10Z", "#f3f0e6", ' stroke="#ddd6c4" stroke-width="1.2" stroke-linejoin="round"')
      + stroke("M90 281L24 299M322 283L313 372M-10 369L313 372L373 373L632 380M150 372L104 430M373 373L381 430M556 378L618 430", "#dcd5c3", 1.3) + stroke("M318 284L309.4 370M376 376L384 428", "#ffffff", 1.4)
      + shape("M-10 369L162 370L134 401L37 402L-10 413Z", "#fbe58c", ' stroke="#ead06a" stroke-width="1"') + shape("M36 413L134 402L106 430H4Z", "#fbe58c", ' stroke="#ead06a" stroke-width="1"') + shape("M-10 413L35 413L4 440H-10Z", "#a6daf0")
      + shape("M22 280L90 277L322 279L390 279L430 295V300L390 284L322 284L90 282L24 300Z", "#cdbb9a", ' opacity=".3"')
      + shape("M100 -10H150L40 200L-10 200V120Z", "#ffffff", ' opacity=".14"'));
  }

  // ───────── 식당 (밥 먹으러): 나무 천장보와 둥근 불빛 · 음식 진열대 · 나무 식탁과 의자 · 검은 돌 진열대 ─────────  사진 598 × 407
  function restaurant() {
    const glow = (x, y, r) => oval(x, y, r * 2.4, r * 1.3, "#fff0b8", ' opacity=".45"') + oval(x, y, r, r * 0.6, "#fffdf0");
    const bottle = (x, y, h = 15) => shape(`M${x - 2.6} ${y}V${y - h * 0.62}Q${x - 2.6} ${y - h * 0.72} ${x - 1} ${y - h * 0.78}V${y - h}H${x + 1}V${y - h * 0.78}Q${x + 2.6} ${y - h * 0.72} ${x + 2.6} ${y - h * 0.62}V${y}Z`, "#a5dcc4", ' stroke="#72b69a" stroke-width=".7"') + box(x - 1.3, y - h - 1.6, 2.6, 2, "#ffffff") + box(x - 2.6, y - h * 0.45, 5.2, h * 0.2, "#ffffff", ' opacity=".8"');
    const glass = (x, y) => stroke(`M${x} ${y}v-3.4`, "#c4dbe4", 1) + shape(`M${x - 2.6} ${y - 10}H${x + 2.6}Q${x + 2.6} ${y - 3.4} ${x} ${y - 3.4}Q${x - 2.6} ${y - 3.4} ${x - 2.6} ${y - 10}Z`, "#eef8fb", ' stroke="#b4d0da" stroke-width=".7"') + stroke(`M${x - 2.4} ${y}h4.8`, "#c4dbe4", 1);
    const plate = (x, y, r) => oval(x, y, r, r * 0.32, "#ffffff", ' stroke="#d9cfc4" stroke-width=".8"') + oval(x, y, r * 0.55, r * 0.17, "#f4efe8");
    // 식탁: 윗판 가운데 위치(x, y)와 폭
    const table = (x, y, w, leg) => stroke(`M${n1(x - w * 0.42)} ${y + 3}v${leg}M${n1(x + w * 0.42)} ${y + 3}v${leg}`, "#b0846f", n1(w * 0.04 + 1)) + shape(`M${x - w / 2} ${y + 2}L${n1(x - w * 0.42)} ${n1(y - w * 0.085)}H${n1(x + w * 0.42)}L${x + w / 2} ${y + 2}Z`, "#d2a184", ' stroke="#b0826a" stroke-width="1"')
      + box(x - w / 2, y + 2, w, n1(w * 0.045 + 1), "#bb8c74") + stroke(`M${n1(x - w * 0.36)} ${n1(y - w * 0.04)}H${n1(x + w * 0.3)}`, "#e8c3a8", 1.2);
    // 의자: 등받이 가운데 위(x, y), 폭, 높이
    const chair = (x, y, w, h) => stroke(`M${n1(x - w / 2)} ${y + 4}V${y + h}M${n1(x + w / 2)} ${y + 4}V${y + h}M${n1(x - w * 0.36)} ${n1(y + h * 0.62)}V${n1(y + h * 0.9)}M${n1(x + w * 0.36)} ${n1(y + h * 0.62)}V${n1(y + h * 0.9)}`, "#b3876f", n1(w * 0.07 + 0.8))
      + box(n1(x - w / 2 - 1), y, w + 2, n1(h * 0.1), "#c4977c", ' rx="2"') + box(n1(x - w * 0.42), n1(y + h * 0.09), n1(w * 0.84), n1(h * 0.3), "#f5ebdc", ' rx="3" stroke="#dcc9b2" stroke-width=".9"')
      + shape(`M${n1(x - w * 0.56)} ${n1(y + h * 0.54)}H${n1(x + w * 0.56)}L${n1(x + w * 0.52)} ${n1(y + h * 0.66)}H${n1(x - w * 0.52)}Z`, "#f3e7d5", ' stroke="#c4977c" stroke-width="1.2"');
    const vase = (x, y, w, h, c) => shape(`M${n1(x - w * 0.22)} ${y - h}H${n1(x + w * 0.22)}L${n1(x + w * 0.18)} ${n1(y - h * 0.72)}Q${n1(x + w / 2)} ${n1(y - h * 0.45)} ${n1(x + w * 0.4)} ${n1(y - h * 0.12)}Q${n1(x + w * 0.34)} ${y} ${x} ${y}Q${n1(x - w * 0.34)} ${y} ${n1(x - w * 0.4)} ${n1(y - h * 0.12)}Q${n1(x - w / 2)} ${n1(y - h * 0.45)} ${n1(x - w * 0.18)} ${n1(y - h * 0.72)}Z`, c, ' stroke="#bd8271" stroke-width=".8"') + stroke(`M${n1(x - w * 0.18)} ${n1(y - h * 0.5)}q-2 ${n1(h * 0.18)} 0 ${n1(h * 0.34)}`, "#ffffff", 1.4, ' opacity=".6"');

    return photo(598, 27, "#f5ece1",
      linear("dn-ceil", [[0, "#efe2d4"], [1, "#fbf5ec"]]) + linear("dn-floor", [[0, "#d9cec9"], [1, "#e9e1da"]]) + linear("dn-counter", [[0, "#b7a5b8"], [1, "#9f8ea6"]]),
      box(-10, -10, 618, 160, "url(#dn-ceil)")
      // 천장: 나무 판 · 단 · 비스듬한 나무 보
      + shape("M-10 -10H340L316 2L-10 40Z", "#d5b39c") + stroke("M-10 12L250 -6M-10 28L300 -2", "#c6a08a", 1.2) + stroke("M42 28V46", "#a98a7c", 1.2) + shape("M-10 38L60 52L78 48L-10 28Z", "#c29d89")
      + shape("M-10 62L355 47L420 92L610 66V100L420 124L180 138L-10 128Z", "#eee0d1") + stroke("M-10 62L355 47L420 92M-10 76L180 88L420 92M-10 126L180 138L420 124L610 100", "#dcc9b6", 1.4)
      + shape("M355 -10H610V62L420 92L355 47Z", "#f6ede2") + stroke("M355 -10V47", "#dcc9b6", 1.6)
      + shape("M324 -10H356L352 6L327 12Z", "#cfa78b") + shape("M349 12L470 -10H494L354 25Z", "#cfa78b") + shape("M376 31L610 -10V4L381 42Z", "#cfa78b") + shape("M395 46L610 12V25L403 57Z", "#cfa78b") + shape("M415 60L610 33V46L425 71Z", "#cfa78b")
      + stroke("M349 18L486 -8M379 37L606 -2M399 52L606 19M420 66L606 40", "#e4c3a8", 1.2)
      + [[5, 99], [41, 103], [112, 91], [176, 88], [238, 112], [256, 138], [301, 124], [339, 76], [377, 73], [404, 93], [431, 108], [470, 134], [521, 139], [146, 134], [203, 131], [86, 120], [60, 146], [300, 146], [236, 150]].map(([x, y]) => glow(x, y, 3.2)).join("")
      // 뒤쪽 벽: 나무 장 · 유리 진열장 · 흰 타일 기둥
      + box(-10, 138, 618, 100, "#e9d2ba")
      + box(150, 142, 118, 88, "#dcb597") + stroke("M150 165H268M150 190H268M176 142V230M208 142V230M240 142V230", "#c99f82", 1.4) + [[188, 189], [195, 188], [214, 189], [221, 190], [228, 188], [182, 163], [218, 163]].map(([x, y]) => oval(x, y - 3.4, 3.6, 3.4, "#fbf4ea")).join("")
      + box(270, 154, 124, 34, "#d8ebe8", ' stroke="#b9a290" stroke-width="2"') + stroke("M294 154V188M320 154V188M346 154V188M372 154V188M270 171H394", "#b9a290", 0.9) + dots(grain(274, 158, 116, 26, 40, 3), "#ffffff", 2.6)
      + stroke("M322 188V199", "#a98a7c", 1.6) + shape("M314 187L330 187L326 178H318Z", "#fbe3a0")
      + box(272, 204, 140, 30, "#d2a98c", ' stroke="#bb9176" stroke-width="1"') + stroke("M296 204V234M322 204V234M348 204V234M374 204V234", "#bb9176", 1) + box(270, 200, 144, 6, "#f3e6d6", ' rx="1.4"')
      + dots(grain(278, 196, 120, 6, 26, 9), "#f3b27f", 4) + dots(grain(282, 195, 112, 5, 16, 13), "#b7d79a", 3.4)
      + box(418, 150, 62, 84, "#c9a58e") + stroke("M418 172H480M418 194H480M418 214H480M440 150V234", "#e6c6ab", 1.8) + vase(430, 171, 12, 15, "#e5b7a2") + vase(462, 193, 11, 16, "#bcd9cc") + vase(450, 213, 14, 12, "#f0d3a0") + box(424, 181, 13, 12, "#ece4da") + box(453, 156, 18, 14, "#f6efe4")
      + box(478, 133, 50, 113, "#f5efe7", ' stroke="#ddcebf" stroke-width="1.2"') + stroke("M478 156H528M478 179H528M478 202H528M478 224H528M503 133V246", "#e0d2c2", 1.1)
      + box(528, 150, 82, 92, "#c9a58e") + stroke("M528 176H610M528 205H610", "#e6c6ab", 1.8) + [[540, 175, "#e9d6c4"], [556, 175, "#d9b1a2"], [575, 175, "#cfe0d6"], [592, 204, "#e9d6c4"], [545, 204, "#f0d3a0"]].map(([x, y, c]) => vase(x, y, 12, 17, c)).join("")
      + [147, 177, 205].map((x, k) => box(x, 140 - k, 9, 96 - k * 6, "#c69b7f", ' rx="1"') + stroke(`M${x + 3} ${144 - k}V${228 - k * 6}`, "#e4c2a7", 1.4)).join("")
      // 왼쪽 음식 진열대와 은색 전등
      + box(-10, 154, 156, 4, "#a8909c") + box(-10, 186, 156, 52, "#c2adb6") + box(-10, 184, 158, 7, "#ece2e0", ' rx="2"') + box(-10, 209, 156, 5, "#e9dedc")
      + dots(grain(-4, 176, 140, 7, 30, 21), "#f6bd86", 4.4) + dots(grain(0, 178, 132, 5, 18, 31), "#bfdc9e", 3.6) + dots(grain(0, 197, 140, 8, 20, 41), "#f4e4d2", 5)
      + [14, 31, 48, 66, 82, 99, 116, 133].map((x, k) => stroke(`M${x} 156V${166 + (k % 2) * 3}`, "#a8909c", 1) + shape(`M${x - 7} ${176 + (k % 2) * 3}Q${x - 7} ${165 + (k % 2) * 3} ${x} ${165 + (k % 2) * 3}Q${x + 7} ${165 + (k % 2) * 3} ${x + 7} ${176 + (k % 2) * 3}Z`, "#e7eaf2", ' stroke="#b9bfd0" stroke-width=".9"') + oval(x, 177 + (k % 2) * 3, 5, 1.8, "#fff3c2") + dot(x - 3, 170 + (k % 2) * 3, 1.4, "#ffffff")).join("")
      // 바닥: 부드러운 회갈색 + 비스듬한 어두운 줄
      + box(-10, 232, 618, 210, "url(#dn-floor)")
      + shape("M150 345L420 384V395L150 354Z", "#c6bab9") + shape("M168 300L415 330V337L168 306Z", "#cabfbd") + shape("M196 268L412 287V292L196 272Z", "#cec3c0") + shape("M215 249L405 258V261L215 252Z", "#d1c7c3")
      + stroke("M240 232L150 420M330 232L330 420M390 232L500 420", "#d2c8c3", 0.9)
      // 뒤쪽 식탁들
      + [[150, 233, 18], [346, 222, 20], [292, 225, 24], [318, 232, 30], [362, 229, 24], [128, 241, 28]].map(([x, y, w]) => chair(x - w * 0.46, y - 8, w * 0.34, w * 0.8) + chair(x + w * 0.46, y - 8, w * 0.34, w * 0.8) + table(x, y, w, w * 0.45) + bottle(x, y - 1, w * 0.3)).join("")
      + chair(262, 232, 20, 38) + table(281, 244, 40, 20) + chair(300, 236, 20, 40) + bottle(276, 243, 10) + glass(287, 243)
      + chair(72, 228, 22, 40) + chair(106, 230, 22, 40) + table(90, 243, 62, 24) + bottle(88, 241, 13) + glass(74, 242) + glass(103, 242) + plate(80, 244, 8)
      // 가운데 식탁
      + chair(196, 232, 26, 52) + chair(232, 230, 24, 50) + table(220, 255, 68, 36) + bottle(221, 252, 16) + glass(206, 253) + glass(238, 253) + plate(200, 256, 9) + plate(240, 257, 9)
      + chair(252, 253, 34, 62) + chair(190, 264, 40, 66)
      // 앞쪽 식탁
      + chair(90, 244, 30, 56) + chair(26, 266, 46, 94) + table(108, 283, 118, 74) + bottle(108, 276, 25) + glass(78, 279) + glass(92, 276) + glass(130, 277) + glass(146, 281) + plate(76, 285, 14) + plate(132, 284, 15) + shape("M104 286L126 284L130 290L108 292Z", "#ffffff") + stroke("M64 286l8 -3M146 288l9 -2", "#b9bfd0", 1.2)
      + chair(186, 296, 40, 74) + chair(118, 292, 70, 108)
      // 오른쪽 검은 돌 진열대
      + box(398, 244, 18, 62, "#c99f84", ' stroke="#ad8570" stroke-width="1"') + shape("M412 243L610 256V372L412 332Z", "url(#dn-counter)", ' stroke="#8c7b96" stroke-width="1.2"') + shape("M404 237L478 233L610 245V257L412 244Z", "#cdbfd0", ' stroke="#a595ac" stroke-width="1"')
      + dots(grain(418, 262, 186, 66, 110, 51), "#c9bccd", 1.8, ' opacity=".8"') + dots(grain(430, 270, 170, 70, 60, 61), "#8b7a96", 1.6) + stroke("M416 250L606 263", "#e6dcea", 1.6)
      // 진열대 위: 주황 음식 접시 · 붉은 갈색 병들
      + oval(437, 240, 20, 4.4, "#ffffff", ' stroke="#d9cfc4" stroke-width=".9"') + dots(grain(424, 235, 26, 6, 14, 71), "#e9a0a0", 4.6)
      + shape("M455 236Q489 262 524 238Q489 244 455 236Z", "#fff6ea", ' stroke="#d9c7b4" stroke-width="1"') + Array.from({ length: 17 }, (_, k) => { const a = -Math.PI + 0.2 + (k * (Math.PI - 0.4)) / 16; return stroke(`M489 241Q${n1(489 + Math.cos(a) * 22)} ${n1(240 + Math.sin(a) * 22)} ${n1(489 + Math.cos(a + 0.12) * 32)} ${n1(240 + Math.sin(a + 0.12) * 19)}`, k % 2 ? "#ffb066" : "#ff9a5c", 3.4); }).join("") + dots(grain(468, 234, 42, 6, 10, 81), "#ffd9ac", 3)
      + vase(542, 249, 13, 34, "#d99d8b") + vase(555, 251, 15, 44, "#cf9285") + vase(568, 252, 16, 66, "#d99d8b") + vase(583, 253, 12, 30, "#e6b6a4")
      + shape("M-10 -10H110L-10 130Z", "#ffffff", ' opacity=".16"'));
  }

  // ───────── 생일 파티: 흰 커튼 · 장밋빛 벽 · 풍선 아치 · 나비 · 둥근 받침대 · 장미 꽃다발 ─────────  사진 738 × 563
  //   벽의 영어 글씨 대신 아이가 읽는 '생일 축하해요'를 위쪽에 써요
  function birthday() {
    const BALLOON = { m: ["#efc0c9", "#cf93a4"], p: ["#fde4e7", "#f2bac5"], c: ["#fef6ef", "#ead6c6"], b: ["#f8e8df", "#dfc4b6"], x: ["#ffeef0", "#f5c0ca"] };
    const defs = Object.entries(BALLOON).map(([k, [a, b]]) => radial(`pt-${k}`, [[0, "#ffffff"], [0.28, a], [1, b]])).join("") + linear("pt-wall", [[0, "#e9b4c1"], [1, "#e2a8b6"]]) + linear("pt-floor", [[0, "#f3e4e6"], [1, "#fdf6f6"]]);
    const balloons = (list) => list.map(([x, y, r, k]) => oval(x, y, r, n1(r * 1.03), `url(#pt-${k})`, ` stroke="${BALLOON[k][1]}" stroke-width=".9"`) + oval(n1(x - r * 0.36), n1(y - r * 0.4), n1(r * 0.24), n1(r * 0.15), "#ffffff", ` opacity=".85" transform="rotate(-35 ${n1(x - r * 0.36)} ${n1(y - r * 0.4)})"`)).join("");
    const butterfly = (x, y, w, a, gold, cls) => {
      const s = w / 60, fill = gold ? "#fdeadf" : "#efd3e8", line = gold ? "#dcb06a" : "#c9a0c4";
      const wing = `<path d="M1 -2C6 -20 22 -28 29 -20C33 -12 26 -1 10 2C20 3 26 12 21 19C14 24 5 16 1 4Z" fill="${fill}" stroke="${line}" stroke-width="${gold ? 2.2 : 1.2}"/><path d="M3 -1C10 -8 17 -14 24 -17M4 0C12 -2 18 -4 26 -9M3 3C9 7 13 11 18 16" fill="none" stroke="${line}" stroke-width="${gold ? 1.3 : 0.8}" opacity=".8"/>${gold ? '<circle cx="19" cy="-12" r="3" fill="#f6cfd0" stroke="#dcb06a" stroke-width="1"/><circle cx="14" cy="12" r="2.4" fill="#f6cfd0" stroke="#dcb06a" stroke-width="1"/>' : ""}`;
      return `<g class="${cls}"><g transform="translate(${x} ${y}) rotate(${a}) scale(${n1(s * 10) / 10})">${wing}<g transform="scale(-1 1)">${wing}</g><ellipse cx="0" cy="1" rx="2" ry="11" fill="${gold ? "#d9ab62" : "#b98cb4"}"/><path d="M0 -9C-2 -14 -5 -17 -8 -18M0 -9C2 -14 5 -17 8 -18" fill="none" stroke="${gold ? "#d9ab62" : "#b98cb4"}" stroke-width="1"/></g></g>`;
    };
    const rose = (x, y, r, c, d) => dot(x, y, r, c) + stroke(`M${n1(x - r * 0.62)} ${y}a${n1(r * 0.62)} ${n1(r * 0.55)} 0 0 1 ${n1(r * 1.24)} 0M${n1(x - r * 0.34)} ${n1(y + r * 0.2)}a${n1(r * 0.36)} ${n1(r * 0.34)} 0 0 0 ${n1(r * 0.7)} -.4M${n1(x - r * 0.8)} ${n1(y + r * 0.3)}q${n1(r * 0.8)} ${n1(r * 0.7)} ${n1(r * 1.6)} 0`, d, n1(r * 0.16)) + dot(x, y, n1(r * 0.12), d);
    const pedestal = (x, y, w, bottom) => shape(`M${x} ${y}V${bottom}Q${x + w / 2} ${bottom + w * 0.14} ${x + w} ${bottom}V${y}Z`, "#fdf1f3", ' stroke="#e8cdd4" stroke-width="1"') + box(n1(x + w * 0.7), y, n1(w * 0.3), bottom - y, "#f4dde2", ' opacity=".8"') + box(n1(x + w * 0.12), y + 6, n1(w * 0.1), bottom - y - 10, "#ffffff") + oval(x + w / 2, y, w / 2, w * 0.13, "#fffafb", ' stroke="#e8cdd4" stroke-width="1"');
    const folds = (x0, x1) => Array.from({ length: Math.ceil((x1 - x0) / 17) }, (_, k) => { const x = x0 + k * 17 + rnd(k + x0) * 5; return stroke(`M${n1(x)} -10C${n1(x + 5)} 120 ${n1(x - 5)} 300 ${n1(x + 3)} 480`, k % 2 ? "#eee0e8" : "#ffffff", k % 2 ? 7 : 4.4); }).join("");

    return photo(738, 49, "#fbf4f6", defs,
      box(-10, -10, 758, 482, "#f7eff3") + folds(-6, 168) + folds(470, 748)
      // 장밋빛 벽 (두 장)
      + box(158, 33, 530, 435, "url(#pt-wall)", ' stroke="#d59aaa" stroke-width="1.4"') + stroke("M425 34V467", "#d196a6", 1.6) + box(160, 35, 8, 431, "#ffffff", ' opacity=".18"')
      // 바닥
      + box(-10, 467, 758, 120, "url(#pt-floor)") + stroke("M-10 468H748", "#e6ccd2", 1.6) + oval(240, 540, 250, 26, "#e9ccd3", ' opacity=".35"') + oval(640, 548, 120, 18, "#e9ccd3", ' opacity=".4"')
      // 풍선 아치: 위 → 가운데 장밋빛 → 아래
      + balloons([[420, 20, 22, "p"], [441, 36, 15, "p"], [452, 8, 22, "p"], [405, 32, 19, "p"], [370, 6, 40, "b"], [310, 34, 28, "b"], [258, 34, 39, "b"], [213, 77, 17, "c"], [199, 93, 20, "c"], [229, 96, 17, "c"], [320, 72, 31, "c"], [283, 62, 26, "c"], [243, 72, 25, "c"], [291, 100, 23, "c"], [352, 96, 23, "c"], [372, 78, 21, "c"], [338, 121, 24, "c"], [276, 122, 21, "c"], [261, 104, 18, "c"],
        [177, 100, 20, "m"], [147, 121, 19, "m"], [233, 121, 33, "m"], [186, 131, 17, "m"], [151, 141, 21, "m"], [120, 172, 33, "m"], [162, 150, 25, "m"], [286, 150, 20, "m"], [201, 163, 27, "m"], [246, 166, 25, "m"], [289, 171, 36, "m"], [210, 185, 22, "m"], [160, 194, 26, "m"], [240, 196, 22, "m"], [141, 216, 19, "m"], [189, 216, 22, "m"], [259, 211, 17, "m"], [118, 231, 16, "m"]])
      + balloons([[80, 275, 40, "x"], [104, 243, 13, "m"], [230, 236, 23, "m"], [131, 253, 24, "m"], [174, 251, 20, "m"], [256, 246, 20, "m"], [265, 267, 16, "m"], [205, 261, 26, "m"], [245, 281, 18, "m"], [212, 290, 22, "m"], [160, 276, 25, "m"],
        [100, 301, 14, "p"], [110, 326, 26, "p"], [101, 346, 20, "p"], [43, 346, 17, "p"], [57, 351, 24, "p"], [83, 354, 22, "p"], [186, 334, 40, "p"], [233, 324, 26, "p"], [125, 320, 16, "p"], [150, 300, 25, "p"], [41, 401, 42, "x"],
        [132, 360, 27, "c"], [181, 362, 25, "c"], [212, 381, 23, "c"], [241, 369, 21, "c"], [255, 405, 22, "c"], [232, 420, 21, "c"]])
      + balloons([[318, 338, 66, "x"]])
      + balloons([[362, 411, 21, "m"], [331, 417, 19, "m"], [361, 435, 23, "m"], [385, 452, 18, "m"], [319, 455, 25, "m"], [303, 431, 17, "m"], [265, 453, 15, "m"], [290, 476, 29, "m"], [249, 489, 26, "m"], [271, 505, 21, "m"],
        [122, 401, 32, "c"], [166, 421, 30, "c"], [201, 436, 28, "c"], [60, 440, 28, "c"], [10, 456, 22, "c"], [31, 466, 30, "c"], [48, 471, 15, "b"], [76, 471, 18, "c"], [90, 466, 34, "c"], [130, 478, 28, "c"], [181, 477, 31, "c"], [215, 486, 22, "c"], [126, 506, 25, "b"], [24, 521, 24, "c"], [81, 511, 30, "c"], [110, 526, 22, "c"], [171, 527, 28, "c"], [40, 541, 29, "c"]])
      // 받침대와 꽃다발
      + pedestal(543, 322, 86, 488) + pedestal(656, 365, 62, 480) + pedestal(566, 382, 76, 522)
      + foliage([[622, 420], [660, 396], [700, 384], [748, 396], [748, 590], [640, 590], [604, 530], [590, 500], [616, 486], [632, 448]], ["#b9d3b4", "#9fbfa0", "#d3e6c8"], 120, 7, 6)
      + stroke("M640 440C610 420 598 404 588 386M650 430C628 408 622 388 618 372M690 400C688 380 678 368 668 360M620 480C600 462 590 448 576 440", "#a8c3a2", 2.4)
      + dots([[588, 386], [592, 396], [600, 406], [618, 372], [622, 382], [628, 392], [668, 360], [674, 368], [680, 378], [576, 440], [586, 447], [596, 458], [606, 398], [612, 412]], "#f9d6df", 9)
      + dots([[588, 386], [618, 372], [668, 360], [576, 440]], "#ffffff", 5)
      + [[646, 436, 13, "#f6bccb", "#dd8ea5"], [678, 418, 15, "#fbe0e6", "#e2a8b8"], [712, 412, 13, "#ffffff", "#e6c9d0"], [668, 462, 17, "#fdeef0", "#e5b9c4"], [696, 447, 14, "#d9809c", "#b95f7e"], [726, 452, 15, "#f6bccb", "#dd8ea5"], [640, 476, 14, "#ffffff", "#e6c9d0"], [708, 484, 18, "#f2aec0", "#d6819a"], [672, 506, 16, "#d4758f", "#b2566f"], [734, 500, 16, "#fbe0e6", "#e2a8b8"], [638, 514, 15, "#f6bccb", "#dd8ea5"], [704, 524, 17, "#ffffff", "#e6c9d0"], [664, 542, 15, "#fdeef0", "#e5b9c4"], [734, 540, 16, "#d9809c", "#b95f7e"], [626, 546, 11, "#ffffff", "#e6c9d0"], [693, 556, 13, "#f2aec0", "#d6819a"], [612, 520, 9, "#fbe0e6", "#e2a8b8"], [700, 394, 9, "#fdeef0", "#e5b9c4"]]
        .map(([x, y, r, c, d]) => rose(x, y, r, c, d)).join("")
      + dots(grain(600, 400, 140, 160, 40, 33), "#ffffff", 5)
      // 글씨: 풍선보다 위에 그려서 늘 읽히게
      + word(443, 143, 31, "생일 축하해요", "#ffffff", ' stroke="#b8627a" stroke-width="5" stroke-linejoin="round" paint-order="stroke"') + stroke("M366 154q38 7 77 0t77 0", "#ffffff", 2, ' opacity=".85"')
      // 나비
      + butterfly(181, 50, 78, -22, false, "float") + butterfly(350, 188, 84, 14, false, "float late") + butterfly(433, 90, 52, -14, false, "float") + butterfly(526, 46, 60, -16, false, "float late") + butterfly(582, 27, 50, 14, false, "float") + butterfly(668, 42, 82, -12, false, "float late")
      + butterfly(620, 74, 50, 20, false, "float") + butterfly(477, 68, 30, -8, false, "float late") + butterfly(505, 93, 30, 12, false, "float") + butterfly(508, 182, 58, 6, false, "float") + butterfly(645, 190, 80, -10, false, "float late") + butterfly(682, 148, 54, 18, false, "float") + butterfly(667, 109, 24, -12, false, "float late")
      + butterfly(563, 217, 26, -16, false, "float") + butterfly(608, 238, 28, 12, false, "float late") + butterfly(574, 250, 24, -6, false, "float") + butterfly(566, 343, 96, -8, false, "float late")
      + butterfly(590, 96, 118, 8, true, "float") + butterfly(113, 163, 54, -14, true, "float late") + butterfly(201, 256, 40, 10, true, "float") + butterfly(36, 397, 44, -8, true, "float late") + butterfly(164, 405, 40, 16, true, "float") + butterfly(300, 392, 38, -10, true, "float late") + butterfly(46, 516, 54, 12, true, "float") + butterfly(660, 366, 36, -12, true, "float late") + butterfly(315, 12, 44, 10, true, "float")
      + dots(grain(0, 40, 738, 420, 46, 91), "#ffffff", 2.4, ' opacity=".75"'));
  }

  // ───────── 놀이공원: 실내 회전목마 (금빛 지붕과 거울 · 반짝 전구 · 황금 기둥 · 말들 · 나무 발판) ─────────  사진 545 × 341
  function carousel() {
    const GOLD = "#eec978", GOLD_D = "#d6ab55", CREAM = "#fff4da", GREEN = "#a6d4bc";
    const bulbs = (pts, r = 2.1) => dots(pts, "#ffe7a0", r * 3, ' opacity=".5"') + dots(pts, "#fffdf2", r * 1.75);
    const along = (cx, cy, rx, ry, n, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n }, (_, k) => { const a = a0 + ((a1 - a0) * k) / (a1 - a0 >= 6.28 ? n : n - 1); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
    const cubic = (p0, p1, p2, p3, n) => Array.from({ length: n }, (_, k) => { const t = k / (n - 1), u = 1 - t; return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]); });
    const mirror = (x, y, rx, ry) => oval(x, y, rx + 8, ry + 8, "#fbe49c", ` stroke="${GOLD_D}" stroke-width="2"`) + oval(x, y, rx + 3, ry + 3, CREAM) + oval(x, y, rx, ry, "url(#pk-mirror)", ` stroke="${GOLD}" stroke-width="2"`)
      + stroke(`M${n1(x - rx * 0.55)} ${n1(y - ry * 0.3)}l${n1(rx * 0.3)} ${n1(-ry * 0.35)}M${n1(x - rx * 0.3)} ${n1(y + ry * 0.1)}l${n1(rx * 0.5)} ${n1(-ry * 0.6)}`, "#ffffff", 3, ' opacity=".75"') + bulbs(along(x, y, rx + 5.4, ry + 5.4, Math.round((rx + ry) / 3.4)), 1.9);
    const scroll = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M0 0C4 -8 14 -9 16 -2C17 3 11 5 9 1M0 0C-2 8 5 13 11 9M2 -4C-2 -12 6 -18 11 -14" fill="none" stroke="${GOLD_D}" stroke-width="3.4" stroke-linecap="round"/><path d="M0 0C4 -8 14 -9 16 -2" fill="none" stroke="#fbe7ae" stroke-width="1.3" stroke-linecap="round"/></g>`;
    const medallion = (x, y, rx, ry) => oval(x, y, rx, ry, GOLD, ` stroke="${GOLD_D}" stroke-width="1.8"`) + oval(x, y, rx * 0.74, ry * 0.76, "#fbe6ac") + oval(x, y, rx * 0.52, ry * 0.54, GREEN)
      // 가운데는 금빛 해님 장식
      + Array.from({ length: 10 }, (_, k) => { const a = (k * Math.PI) / 5; return oval(n1(x + Math.cos(a) * rx * 0.34), n1(y + Math.sin(a) * ry * 0.34), n1(rx * 0.13), n1(ry * 0.09), "#f3d486", ` transform="rotate(${k * 36} ${n1(x + Math.cos(a) * rx * 0.34)} ${n1(y + Math.sin(a) * ry * 0.34)})"`); }).join("")
      + dot(x, y, n1(rx * 0.24), "#fff0c0", ` stroke="${GOLD_D}" stroke-width="1"`) + bulbs(along(x, y, rx * 0.88, ry * 0.9, 14), 1.7) + scroll(x - rx * 0.5, y + ry * 0.95, 0.8, -1) + scroll(x + rx * 0.5, y + ry * 0.95, 0.8);
    const pole = (x, y0, y1, w = 3.4) => stroke(`M${x} ${y0}V${y1}`, GOLD_D, w + 1) + stroke(`M${x} ${y0}V${y1}`, "#f0cf86", w) + stroke(`M${n1(x - w * 0.2)} ${y0}V${y1}`, "#fff6d4", w * 0.34) + oval(x, y0 + 14, w * 1.1, 2.4, GOLD_D) + oval(x, y1 - 12, w * 1.0, 2, GOLD_D);
    // 회전목마 말: 몸 가운데(x, y), 폭, 갈기색, 안장색, 바라보는 쪽(1 오른쪽 / -1 왼쪽)
    const horse = (x, y, w, mane, saddle, dir = 1, cls = "float", body = "#fffaf3") => {
      const s = w / 84, line = "#cbb6a8";
      const leg = (d) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="7.6" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${body}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      return `<g class="${cls}"><g transform="translate(${x} ${y}) scale(${n1(s * dir * 100) / 100} ${n1(s * 100) / 100})">`
        + `<path d="M-27 -9C-42 -16 -50 -2 -41 16C-40 6 -36 2 -28 1Z" fill="${mane}"/>` + leg("M18 4L29 17L21 27L25 33") + leg("M-14 5L-17 20L-8 30L-10 36")
        + `<path d="M-29 -7C-27 -19 -9 -21 7 -17C16 -16 20 -20 23 -28L27 -39C31 -46 41 -46 45 -39L54 -28C57 -23 52 -18 47 -21L40 -27C39 -18 37 -8 31 0C27 9 15 12 4 9L-14 9C-24 9 -31 3 -29 -7Z" fill="${body}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round"/>`
        + `<path d="M31 -42L29 -52L37 -45ZM38 -44L41 -53L45 -43Z" fill="${body}" stroke="${line}" stroke-width="1"/>`
        + leg("M23 0L38 8L36 21L42 26") + leg("M-21 3L-35 12L-33 27L-40 32")
        + `<path d="M34 -45C22 -44 16 -35 17 -24C18 -18 14 -15 8 -16C14 -10 25 -13 26 -23C26 -31 30 -37 38 -41Z" fill="${mane}"/>`
        + `<path d="M-13 -18C-5 -24 7 -22 13 -16L12 1C4 7 -8 5 -14 -2Z" fill="${saddle}" stroke="#ffffff" stroke-width="1.6"/><path d="M-13 -18C-5 -24 7 -22 13 -16C6 -12 -6 -12 -13 -18Z" fill="#e8a27e"/>`
        + `<path d="M-9 -4h18M-8 1h16" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="2.4 2.4"/><path d="M24 -24C30 -16 33 -8 31 0M52 -25L33 -33" fill="none" stroke="${saddle}" stroke-width="2.6"/>`
        + `<circle cx="42" cy="-35" r="2" fill="#4a4060"/><circle cx="42.7" cy="-35.7" r=".7" fill="#fff"/><circle cx="52" cy="-25" r="1" fill="#c99a8c"/>`
        + `<path d="M25 33h6M-10 36h6M42 26l5 2M-40 32h-6" stroke="#9c8aa6" stroke-width="5.4" stroke-linecap="round"/></g></g>`;
    };
    const RIM_TOP = "M-12 78C-4 52 8 40 24 37C46 32 66 40 84 36C96 24 106 3 120 3C134 3 142 16 156 18C174 20 188 6 206 0C230 -8 296 -8 322 3C334 10 340 6 352 4C374 0 388 14 410 20C430 24 448 17 464 23C480 30 488 40 506 44C524 48 540 56 556 78";
    const RIM_LOW = "L546 128C536 146 524 156 512 146C500 120 488 122 470 115C446 106 430 112 408 103C392 96 380 90 362 108C346 112 336 94 312 90C290 86 280 104 250 104C226 106 214 90 190 93C170 94 158 98 142 104C128 118 112 116 98 100C82 88 62 98 46 106C34 116 36 140 22 156C10 160 0 140 -12 132Z";
    const POLES = [[26, 138, 306, 2.8], [46, 120, 314, 3.2], [68, 150, 296, 2.6], [105, 108, 312, 3.4], [128, 142, 296, 2.4], [150, 118, 336, 3.8], [191, 160, 288, 2.4], [215, 166, 282, 2.2], [316, 166, 284, 2.2], [347, 106, 333, 3.8], [368, 140, 296, 2.4], [397, 120, 326, 3.4], [432, 112, 276, 2.8], [466, 146, 318, 3.2], [499, 150, 312, 3], [516, 168, 286, 2.2]];

    return photo(545, 0, "#d6ebe8",
      linear("pk-air", [[0, "#bcdcdc"], [1, "#e9f3ee"]]) + linear("pk-mirror", [[0, "#dcf0f6"], [0.55, "#aacfe2"], [1, "#cfe6ee"]], 1, 1) + linear("pk-under", [[0, "#fff8e6"], [1, "#f6e3bb"]]) + linear("pk-wood", [[0, "#ecc48b"], [1, "#f6d8a8"]]),
      box(-12, -12, 570, 370, "url(#pk-air)")
      // 뒤쪽 놀이공원 건물
      + shape("M12 40L52 -8L92 40Z", "#bfe2f6") + stroke("M52 -8V40M34 14H72", "#ffffff", 1.2) + box(18, 38, 68, 10, "#f6efe6") + box(180, -12, 13, 40, "#f7f5f2") + box(470, -12, 28, 70, "#eef2f4", ' stroke="#d5dee4" stroke-width="1"')
      + shape("M498 52L545 6L560 14V92H498Z", "#fbf3e4") + stroke("M498 52L545 6M508 44V92M528 25V92M498 68H560M508 68L528 92", "#a8d3c8", 2.4)
      + box(-12, 150, 80, 120, "#eef3ec") + box(2, 178, 52, 14, "#f4c9a8", ' rx="2"') + box(4, 196, 46, 62, "#d9e4f2", ' rx="2"') + stroke("M8 186h40", "#ffffff", 2.4, ' stroke-dasharray="4 3"') + box(52, 170, 6, 40, "#f2b3c6") + box(59, 170, 6, 40, "#b9d6f2")
      + box(470, 160, 90, 110, "#eaf1ee") + box(498, 176, 62, 26, "#a9c3ec", ' rx="3"') + box(498, 172, 62, 7, "#8fabdc", ' rx="2"') + box(506, 208, 54, 36, "#c8e4d8")
      + foliage(blob(448, 208, 26, 22, 5), ["#a9d2ae", "#8fbd9a", "#c6e6c0"], 34, 9, 3.2) + shape("M450 197H469V212Q469 221 459.5 224Q450 221 450 212Z", "#f7b7d0", ' stroke="#8fc9b4" stroke-width="2"') + dot(459.5, 209, 4, "#fff4c2")
      + stroke("M-12 243H34M-12 262H34M498 245H560M498 264H560", "#ffffff", 2.6) + stroke(Array.from({ length: 8 }, (_, k) => `M${-8 + k * 6} 243v19M${502 + k * 7} 245v19`).join(""), "#ffffff", 1.6)
      // 가운데 북 (거울과 금장식)과 그 아래
      + box(186, 150, 170, 132, "#e7d2aa", ' stroke="#cfb07c" stroke-width="1.4"') + box(192, 214, 158, 66, "#b4d3c4") + [200, 222, 244, 262, 296, 314, 334].map((x, k) => shape(`M${x} 262L${x + 9} ${226 + (k % 3) * 5}L${x + 18} 262Z`, "#93bea9")).join("")
      + [206, 244, 300, 337].map((x, k) => oval(x, 190, 14, 20, "url(#pk-mirror)", ` stroke="${GOLD}" stroke-width="3.4"`) + stroke(`M${x - 6} 184l5 -7`, "#ffffff", 2.4)).join("") + oval(271, 188, 16, 24, "#f7e2b0", ` stroke="${GOLD}" stroke-width="3.4"`) + dot(271, 188, 8, "#f8c9d4")
      + stroke("M188 212H354M188 166Q206 150 224 166Q244 148 270 164Q296 148 318 166Q336 150 354 166", GOLD, 5) + bulbs(Array.from({ length: 24 }, (_, k) => [192 + k * 7, 213]), 1.4)
      + [206, 270, 336].map((x) => scroll(x - 10, 158, 0.9, -1) + scroll(x + 10, 158, 0.9) + dot(x, 154, 5, "#fbe6ac", ` stroke="${GOLD_D}" stroke-width="1.2"`)).join("")
      // 지붕 안쪽 (크림색 천장과 살)
      + shape("M-12 120L40 100L100 98L190 92L270 100L362 104L440 108L512 140L556 120L530 158C470 188 410 172 354 168C320 158 290 164 270 163C240 164 216 158 187 168C130 182 70 190 16 160L-12 132Z", "url(#pk-under)", ' stroke="#e6cd98" stroke-width="1.2"')
      + stroke("M147 100L232 164M90 112L192 168M250 104L254 163M263 104L292 163M357 112L302 164M478 126L346 169M430 112L322 167M40 130L152 180M510 144L410 176", "#ecd4a2", 4.4)
      + stroke("M147 100L232 164M90 112L192 168M250 104L254 163M263 104L292 163M357 112L302 164M478 126L346 169M430 112L322 167M40 130L152 180M510 144L410 176", "#fffaec", 1.8)
      + stroke("M22 146C100 120 180 128 270 130C360 128 440 126 524 146M62 168C140 148 200 150 270 148C340 150 410 148 482 164", "#ecd4a2", 3)
      + [[170, 112, 1], [212, 126, 1], [316, 110, -1], [338, 126, -1], [122, 140, 1], [394, 140, -1], [228, 142, 1], [300, 142, -1], [66, 150, 1], [466, 150, -1]].map(([x, y, f]) => `<g transform="translate(${x} ${y}) scale(${f} 1)"><path d="M0 0c4 -6 10 -4 8 1c-1 3 -5 2 -4 -1M0 0c-4 4 -1 8 3 6" fill="none" stroke="#d3a98a" stroke-width="1.8" stroke-linecap="round"/></g>`).join("")
      + bulbs([...cubic([147, 100], [175, 122], [204, 143], [232, 164], 9), ...cubic([357, 112], [338, 130], [320, 147], [302, 164], 9), ...cubic([90, 112], [124, 130], [158, 150], [192, 168], 9), ...cubic([430, 112], [394, 130], [358, 149], [322, 167], 9), ...cubic([62, 168], [140, 148], [200, 150], [270, 148], 13), ...cubic([270, 148], [340, 150], [410, 148], [482, 164], 13)], 1.15)
      // 지붕 앞 테두리: 크림색 + 초록 띠 + 금장식
      + shape(`${RIM_TOP}${RIM_LOW}`, CREAM, ` stroke="${GOLD_D}" stroke-width="3" stroke-linejoin="round"`)
      + stroke(RIM_TOP, GOLD, 7) + stroke("M-6 84C8 56 28 48 52 48C70 50 80 52 92 44M152 28C178 32 190 18 206 12M322 14C340 24 350 14 362 12M404 30C428 36 446 28 462 34M498 54C522 56 538 66 550 88", GREEN, 6)
      + stroke("M-6 120C10 128 20 138 30 116C44 92 64 80 90 86C110 96 126 108 140 92C160 80 178 78 196 80C220 80 232 90 252 90C280 90 292 74 314 76C338 80 346 98 362 94C376 78 396 84 412 90C436 98 452 92 472 101C492 108 506 112 514 130C524 140 536 130 546 112", GREEN, 4.4)
      + stroke("M30 116C44 92 64 80 90 86C110 96 126 108 140 92C160 80 178 78 196 80C220 80 232 90 252 90C280 90 292 74 314 76C338 80 346 98 362 94C376 78 396 84 412 90C436 98 452 92 472 101", GOLD, 2.2)
      + mirror(238, 38, 42, 20) + mirror(54, 71, 18, 15) + mirror(448, 58, 24, 17)
      + [[163, 58, 1], [186, 62, -1], [296, 60, 1], [318, 54, -1], [90, 70, 1], [408, 72, -1], [208, 76, -1], [266, 76, 1], [12, 96, 1], [488, 90, -1]].map(([x, y, f]) => scroll(x, y, 1, f)).join("")
      + medallion(122, 56, 25, 36) + medallion(363, 52, 29, 40) + medallion(516, 94, 20, 38) + medallion(8, 112, 15, 36)
      + oval(238, 84, 13, 12, GOLD, ` stroke="${GOLD_D}" stroke-width="1.4"`) + dot(238, 84, 6, "#fbe6ac") + dot(238, 84, 2.6, "#f6b8c6") + scroll(224, 84, 1.1, -1) + scroll(252, 84, 1.1)
      + bulbs([...cubic([22, 150], [36, 108], [56, 94], [90, 94], 11), ...cubic([98, 102], [112, 118], [128, 118], [142, 104], 8), ...cubic([152, 100], [188, 88], [216, 96], [250, 102], 14), ...cubic([260, 102], [284, 100], [292, 84], [316, 90], 9), ...cubic([326, 94], [342, 108], [352, 112], [362, 108], 6), ...cubic([372, 100], [390, 92], [416, 108], [470, 114], 13), ...cubic([482, 120], [506, 130], [502, 162], [540, 128], 10),
        ...cubic([10, 66], [26, 36], [60, 42], [84, 38], 9), ...cubic([142, 8], [166, 28], [184, 10], [210, 0], 9), ...cubic([324, 6], [342, 12], [354, 2], [370, 6], 6), ...cubic([396, 18], [420, 28], [446, 18], [466, 26], 8)], 1.9)
      // 나무 발판
      + shape("M-12 296C-8 330 90 352 270 354C450 352 548 326 558 292V358H-12Z", "#d9bcc2")
      + shape("M-6 290C10 258 130 246 270 245C410 246 528 262 542 290C530 326 420 344 270 345C120 344 4 322 -6 290Z", "url(#pk-wood)", ' stroke="#d3a771" stroke-width="2"')
      + stroke(Array.from({ length: 15 }, (_, k) => { const a = (k * Math.PI) / 14; const x = 270 + Math.cos(a) * 268, y = 292 + Math.sin(a) * 51; return `M270 240L${n1(x)} ${n1(y)}`; }).join(""), "#dfb67e", 1)
      + stroke("M44 306C110 326 190 332 270 332C350 332 430 326 496 306", "#e2bd86", 1.2) + stroke("M-4 296C14 326 124 346 270 348C416 346 526 328 540 296", "#cf9f6a", 6) + bulbs(along(270, 295, 268, 52, 30, 0.12, Math.PI - 0.12), 1.2)
      + [[92, 306], [232, 316], [376, 310], [438, 304], [482, 292]].map(([x, y]) => oval(x, y, 30, 5, "#b98a5e", ' opacity=".22"')).join("")
      // 뒤쪽 말 → 기둥 → 앞쪽 말
      + horse(304, 250, 44, "#a495b4", "#9dc6ee", -1, "float late", "#f6efe8") + horse(176, 250, 42, "#c79a80", "#f5b27c", 1, "float", "#f8f0e8") + horse(44, 232, 38, "#d6b08c", "#a6dac8", 1, "float late") + horse(14, 246, 34, "#a495b4", "#f2a6bc", 1) + horse(354, 244, 38, "#c79a80", "#a6dac8", -1)
      + POLES.map(([x, y0, y1, w]) => pole(x, y0, y1, w)).join("")
      + horse(90, 246, 68, "#c4906f", "#9dc6ee", 1, "float late") + horse(142, 262, 66, "#c79a80", "#f2a6bc", 1) + horse(490, 258, 52, "#8f85a8", "#9dc6ee", 1, "float late") + horse(425, 262, 76, "#8f85a8", "#8fd3c6", 1) + horse(376, 258, 80, "#8a80a4", "#f59db2", 1, "float late")
      + pole(250, 98, 338, 4.2) + horse(228, 258, 118, "#827aa0", "#8fd3c6", 1) + stroke("M247 224C238 236 246 262 242 290C240 306 246 320 243 336", "#9cc4ee", 3.4) + stroke("M250 214V232", "#f0cf86", 4.2)
      + pole(150, 250, 336, 3.8) + pole(397, 250, 326, 3.4)
      // 반짝반짝
      + [[92, 30], [196, 120], [330, 134], [414, 66], [60, 128], [488, 40]].map(([x, y], k) => `<g class="float${k % 2 ? " late" : ""}">${shape(`M${x} ${y - 7}L${x + 1.8} ${y - 1.8}L${x + 7} ${y}L${x + 1.8} ${y + 1.8}L${x} ${y + 7}L${x - 1.8} ${y + 1.8}L${x - 7} ${y}L${x - 1.8} ${y - 1.8}Z`, "#ffffff", ' opacity=".9"')}</g>`).join(""));
  }

  const SCENES = { school: daycare, trip: beach, playground, kidscafe: noriPlay, dinner: restaurant, party: birthday, park: carousel };

  window.Scenes = {
    ids: Object.keys(SCENES),
    svg(id) {
      const draw = SCENES[id] || SCENES.playground;
      return `<svg class="scene-bg" viewBox="0 0 800 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${draw()}</svg>`;
    },
  };
})();
