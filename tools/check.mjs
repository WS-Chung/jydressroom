// 자동 검사: 헤드리스 Edge로 놀이 흐름(쇼핑 → 가족 선물 보상 → 옷 입기 → 나들이)과
// 6가지 화면 크기에서 디자인 규칙이 지켜지는지 보고, 화면을 캡처해요.
// 사용법: node tools/check.mjs        (사이트 폴더 어디서 실행해도 됨. index.html이 있는 폴더를 찾아 올라감)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
let root = resolve(import.meta.dirname);
while (!existsSync(join(root, "index.html")) && dirname(root) !== root) root = dirname(root);
const shots = join(import.meta.dirname, "work", "shots");
mkdirSync(shots, { recursive: true });
const indexUrl = pathToFileURL(join(root, "index.html")).href;
const profile = mkdtempSync(join(tmpdir(), "dress-check-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 브라우저가 고른 빈 포트를 써요. (번호를 정해 두면 이전 검사에서 남은 브라우저에 연결되어 옛 화면을 검사할 수 있어요)
const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", "--remote-debugging-port=0", "--edge-skip-compat-layer-relaunch", `--user-data-dir=${profile}`,
  "--autoplay-policy=no-user-gesture-required", "--mute-audio", "about:blank"], { stdio: "ignore" });

let ws, seq = 0;
const pending = new Map();
const errors = [];
const results = [];
const send = (method, params = {}) => new Promise((res) => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (e) => {
  const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
const go = async (hash, wait = 700) => { await send("Page.navigate", { url: indexUrl + hash }); await sleep(wait); };
const hashTo = async (hash, wait = 500) => { await evaluate(`location.hash = ${JSON.stringify(hash)}; true`); await sleep(wait); };
const click = async (sel, wait = 250) => { const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`); await sleep(wait); return ok; };
const shot = async (name) => {
  const s = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(shots, `${name}.png`), Buffer.from(s.data, "base64"));
};
const berries = () => evaluate(`+document.querySelector('#berries').textContent`);
const hash = () => evaluate(`location.hash`);

const RAINBOW = ["rgb(229, 57, 53)", "rgb(251, 140, 0)", "rgb(253, 216, 53)", "rgb(67, 160, 71)", "rgb(100, 181, 246)", "rgb(40, 53, 147)", "rgb(142, 36, 170)"];
// 메뉴 카드: 줄마다 카드가 가운데에 있는지 (왼쪽·오른쪽 남는 폭이 같은지)
const BALANCE_JS = `[...document.querySelectorAll('.menu-grid')].flatMap((g) => {
  const gr = g.getBoundingClientRect();
  const rows = {};
  [...g.children].forEach((c) => { const r = c.getBoundingClientRect(); (rows[Math.round(r.top)] ||= []).push(r); });
  return Object.values(rows).map((cs) => ({ cards: cs.length,
    diff: Math.abs((Math.min(...cs.map((r) => r.left)) - gr.left) - (gr.right - Math.max(...cs.map((r) => r.right)))) }));
})`;

try {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const port = +readFileSync(join(profile, "DevToolsActivePort"), "utf-8").split("\n")[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
    } catch { /* 대기 */ }
    if (!target) await sleep(250);
  }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m); pending.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    // images/characters/ 의 진짜 캐릭터 그림은 넣었을 때만 쓰는 선택 파일이라, 없어서 나는 오류는 빼요
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !String(m.params.entry.url || "").includes("images/characters/")) errors.push(m.params.entry.text);
  };
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  // 이 PC는 Windows 애니메이션 효과가 꺼져 있으면 '움직임 줄이기'로 보이므로, 검사는 '움직임 있음'으로 흉내 냄
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });

  // ───────── 1) 놀이 흐름 (노트북 크기) ─────────
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await go("#/", 1000);
  await evaluate(`localStorage.clear(); true`);
  await go("#/", 1000);
  const home = await evaluate(`({ doll: !!document.querySelector('.home-doll svg.doll'), btn: document.querySelector('#go-new')?.textContent.trim(), title: document.title })`);
  check("처음 화면: 정연이 그림 + 시작 버튼", home.doll && home.btn.includes("시작"), JSON.stringify(home));
  await shot("flow_home");
  await click("#go-new", 600);
  check("시작 → 딸기나라 이야기", (await hash()) === "#/story");
  const navTops = [];
  for (let k = 0; k < 6; k++) {
    navTops.push(await evaluate(`Math.round(document.querySelector('.slide-nav .next').getBoundingClientRect().top + scrollY)`));
    if (k < 5) await click(".slide-nav .next", 200);
  }
  check("이야기: 6장 넘기기, ◀ ▶ 버튼이 흔들리지 않음", Math.max(...navTops) - Math.min(...navTops) <= 1 && (await evaluate(`document.querySelectorAll('.dot').length`)) === 6, navTops.join(","));
  await shot("flow_story_last");
  await click("#to-shop", 700);
  check("이야기 끝 → 백화점", (await hash()) === "#/shop");
  const guide = await evaluate(`({ title: document.querySelector('.celebrate h2')?.textContent, btns: [...document.querySelectorAll('.celebrate .modal-btns button')].map((b) => b.textContent.trim()).join('|'),
    tabs: [...document.querySelectorAll('.tab')].map((t) => t.dataset.tab).join(), on: document.querySelector('.tab[aria-selected="true"]').dataset.tab })`);
  check("백화점 첫 방문: 선물 칸이 맨 왼쪽·먼저 열리고 '가족 선물부터 골라 볼까요?' (선물 볼래요 / 옷부터 볼래요)", guide.title === "가족 선물부터 골라 볼까요?" && guide.btns === "🎁 선물 볼래요|👗 옷부터 볼래요"
    && guide.tabs === "gift,dress,top,bottom,shoes,hat" && guide.on === "gift", JSON.stringify(guide));
  await shot("flow_gift_guide");
  await click(".celebrate .modal-btns button", 300);
  const hint = await evaluate(`({ text: document.querySelector('#pick .pick-hint')?.textContent, to: !!document.querySelector('#to-clothes'), reward: /고맙다|딸기 \\d+개를 줬/.test(document.querySelector('.shop').textContent) })`);
  check("선물 칸 안내: '먼저 가족 선물을 골라 볼까요?' + 옷 보러 갈래요 (선물 보상은 알려 주지 않음)", hint.text === "먼저 가족 선물을 골라 볼까요?" && hint.to && !hint.reward, JSON.stringify(hint));
  await shot("flow_gift_first");
  await click("#to-clothes", 300);
  check("선물을 안 골라도 '옷 보러 갈래요'로 원피스 칸에", (await evaluate(`document.querySelector('.tab[aria-selected="true"]').dataset.tab`)) === "dress" && (await evaluate(`!document.querySelector('#to-clothes')`)));
  check("백화점: 처음 딸기 100개", (await berries()) === 100);

  // 칸마다 옷 15개, 선물 3개, 캐릭터 옷 20딸기 · 보통 옷·선물 10딸기
  const counts = {};
  for (const tab of ["dress", "top", "bottom", "shoes", "hat", "gift"]) {
    await click(`.tab[data-tab="${tab}"]`, 300);
    counts[tab] = await evaluate(`[...document.querySelectorAll('#grid .item-card')].map((c) => ({ char: c.classList.contains('char'), price: c.querySelector('.price').textContent, label: c.getAttribute('aria-label') }))`);
  }
  const clothesOk = ["dress", "top", "bottom", "shoes", "hat"].every((t) => counts[t].length === 15);
  check("백화점: 칸마다 옷 15개, 선물 3개", clothesOk && counts.gift.length === 3, Object.entries(counts).map(([k, v]) => `${k} ${v.length}`).join(", "));
  const allCards = Object.values(counts).flat();
  check("백화점: 캐릭터 옷은 🍓20, 보통 옷·선물은 🍓10", allCards.every((c) => c.price === (c.char ? "🍓20" : "🍓10")));
  // 먼작귀 햄스터: 원피스·윗옷·바지·치마·신발·모자 칸에 하나씩, 흰색 톤, 다른 캐릭터 옷과 같은 값(🍓20)
  const chii = await evaluate(`ITEMS.filter((i) => i.char === 'chiikawa').map((i) => ({ cat: i.cat, tone: i.tone, white: /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/i.test(i.color), shape: i.shape }))`);
  check("먼작귀 햄스터 옷: 칸마다 1개씩 (모자·가방 칸은 머리띠와 가방), 흰색 톤, 이름 '먼작귀 햄스터'", chii.map((c) => c.cat).sort().join() === "bottom,dress,hat,hat,shoes,top" && chii.every((c) => c.tone === "하양" && c.white)
    && (await evaluate(`CHARACTERS.chiikawa`)) === "먼작귀 햄스터" && (await evaluate(`ITEMS.filter((i) => i.char === 'chiikawa').every((i) => i.name.startsWith('먼작귀 햄스터'))`)), JSON.stringify(chii));
  // 캐릭터 옷은 칸마다 맨 뒤에 연달아 (일반 옷 → 캐릭터 옷), 먼작귀 햄스터가 맨 마지막
  const tailOk = ["dress", "top", "bottom", "shoes", "hat"].every((t) => {
    const f = counts[t].map((c) => c.char), first = f.indexOf(true);
    return first > 0 && f.slice(0, first).every((x) => !x) && f.slice(first).every(Boolean) && counts[t].at(-1).label.startsWith("먼작귀 햄스터");
  });
  check("캐릭터 옷은 칸마다 맨 뒤에 연달아, 먼작귀 햄스터가 맨 마지막", tailOk, ["dress", "top", "bottom", "shoes", "hat"].map((t) => counts[t].map((c) => (c.char ? "★" : "·")).join("")).join(" "));
  // 옷 위에 들어가는 먼작귀 햄스터 그림은 다른 캐릭터(마이멜로디)의 80% 크기
  const chiiSize = await evaluate(`(() => { const sc = (id) => { const d = document.createElement('div'); d.innerHTML = Doll.figure({ dress: id }); return +d.querySelector('g.char-motif').getAttribute('transform').match(/scale\\(([\\d.]+)\\)/)[1]; };
    return { melody: sc('d-melody'), chiikawa: sc('d-chiikawa') }; })()`);
  check("먼작귀 햄스터 그림 크기: 다른 캐릭터의 80%", Math.abs(chiiSize.chiikawa / chiiSize.melody - 0.8) < 0.01, JSON.stringify(chiiSize));
  check("없앤 옷: 무지개 원피스·꽃무늬 민소매 티·남색 반바지·반짝 불빛 운동화·모자 8가지(야구·털·왕관·큰 리본·화관·베레·딸기 모자·별 머리핀)", await evaluate(`['d-rainbow', 't-tank', 'b-navy', 's-light', 'h-bucket', 'h-cap', 'h-beanie', 'h-crown', 'h-bow', 'h-flowers', 'h-beret', 'h-berry', 'h-stars'].every((id) => !ITEMS.some((i) => i.id === id))`));
  const bagInfo = await evaluate(`({ label: CATS.find((c) => c.id === 'hat').label, tab: document.querySelector('.tab[data-tab="hat"] .tab-label').textContent, plain: ITEMS.filter((i) => i.slot === 'bag' && !i.char).length, chars: ITEMS.filter((i) => i.slot === 'bag' && i.char).map((i) => i.char).sort().join(),
    both: (() => { const d = document.createElement('div'); d.innerHTML = Doll.figure({ hat: 'h-straw', bag: 'h-bag-melody' }); return !!d.querySelector('.lay-bag .char-motif') && !!d.querySelector('.lay-hat'); })() })`);
  check("모자·가방 칸: 가방 8개 (보통 4 · 마이멜로디·쿠로미·하츄핑·먼작귀 햄스터 1개씩), 모자와 가방은 함께", bagInfo.label === "모자·가방" && bagInfo.tab === "모자·가방" && bagInfo.plain === 4 && bagInfo.chars === "chiikawa,hachu,kuromi,melody" && bagInfo.both, JSON.stringify(bagInfo));
  // 모자·머리띠를 쓰면 머리 위쪽에 머리카락이 비치지 않음: 모든 모자·머리띠 × 모든 머리를 초록 머리로 그려, 머리 폭 안에서 위에서 처음 보이는 것이 머리카락이면 안 됨
  const hairShow = await evaluate(`(async () => {
    const W = 400, H = 400, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
    const bad = []; let n = 0;
    for (const hat of ITEMS.filter((i) => i.cat === 'hat' && !i.slot)) for (const h of HAIRS) {
      const host = document.createElement('div'); host.innerHTML = Doll.figure({ dress: 'base-dress', hat: hat.id, hair: h.id, hairColor: '#00ff00' }, { viewBox: '0 -20 200 200' });
      const svg = host.firstElementChild; svg.setAttribute('width', W); svg.setAttribute('height', H);
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)); await img.decode();
      cx.clearRect(0, 0, W, H); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, W, H).data;
      let hits = 0, cols = 0; // 머리 좌표 x 52~148 → 그림 좌표 100+(x-100)*.72 → 캔버스 2배
      for (let px = Math.round((100 - 48 * .72) * 2); px <= Math.round((100 + 48 * .72) * 2); px++) {
        cols++;
        for (let py = 0; py < H; py++) { const i = (py * W + px) * 4; if (d[i + 3] < 200) continue; if (d[i + 1] > d[i] + 40 && d[i + 1] > d[i + 2] + 40) hits++; break; }
      }
      n++; if (hits > cols * 0.02) bad.push(hat.id + '+' + h.id + ':' + hits);
    }
    return { n, bad };
  })()`);
  check("모자·머리띠를 쓰면 머리 위에 머리카락이 비치지 않음 (모자·머리띠 7 × 머리 17)", hairShow.n === 119 && hairShow.bad.length === 0, `${hairShow.n}가지, 비침 ${hairShow.bad.slice(0, 6).join(" ")}`);
  // 상의가 바지·치마의 캐릭터 그림을 가리지 않음: 모든 윗옷 × 캐릭터 바지·치마를 입혀 보고, 윗옷의 어느 조각도 캐릭터 그림 자리에 겹치지 않는지
  const cover = await evaluate(`(() => {
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:800px;opacity:0;pointer-events:none'; document.body.appendChild(box);
    const bad = []; let n = 0;
    for (const b of ITEMS.filter((i) => i.cat === 'bottom' && i.char)) for (const t of ITEMS.filter((i) => i.cat === 'top')) {
      box.innerHTML = Doll.figure({ top: t.id, bottom: b.id, shoes: 'base-shoes' });
      box.firstElementChild.style.cssText = 'width:400px;height:800px';
      const m = box.querySelector('.lay-bottom .char-motif').getBoundingClientRect(); n++;
      const pts = Array.from({ length: 121 }, (_, k) => [m.left + .5 + (m.width - 1) * (k % 11) / 10, m.top + .5 + (m.height - 1) * Math.floor(k / 11) / 10]);
      // 윗옷 도형마다 그 점이 칠(또는 선) 안에 있는지 (비스듬한 소매는 네모 영역이 아니라 실제 모양으로)
      const hit = [...box.querySelectorAll('.lay-top path, .lay-top circle, .lay-top rect, .lay-top ellipse, .lay-top polygon')].some((e) => { const inv = e.getScreenCTM().inverse();
        return pts.some(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(inv); return e.getAttribute('fill') === 'none' ? e.isPointInStroke(q) : e.isPointInFill(q); }); });
      if (hit) bad.push(t.id + '+' + b.id);
    }
    box.remove(); return { n, bad };
  })()`);
  check("윗옷을 입어도 바지·치마의 캐릭터 그림이 가려지지 않음 (모든 윗옷 × 캐릭터 바지·치마)", cover.n >= 60 && cover.bad.length === 0, `${cover.n}가지, 겹침 ${cover.bad.slice(0, 6).join(" ")}`);
  // 캐릭터 치마·A라인 원피스의 그림은 오른쪽 아래에 85% 크기로 (바지·윗옷·다른 모양 원피스는 그대로)
  const corner = await evaluate(`['d-melody', 'd-kuromi', 'd-chiikawa', 'b-melody', 'b-hachu', 'b-chiikawa', 'b-kuromi', 'd-hachu'].map((id) => { const it = ITEMS.find((i) => i.id === id);
    const d = document.createElement('div'); d.innerHTML = Doll.figure({ [it.cat]: id });
    const t = d.querySelector('g.char-motif').getAttribute('transform').match(/translate\\(([\\d.]+) ([\\d.]+)\\) scale\\(([\\d.]+)\\)/);
    return [id, +t[1], +t[2], +t[3]]; })`);
  const want = { "d-melody": 1.105, "d-kuromi": 1.105, "d-chiikawa": 0.884, "b-melody": 0.808, "b-hachu": 0.723, "b-chiikawa": 0.646 };
  check("캐릭터 치마와 마이멜로디·쿠로미·먼작귀 햄스터 원피스: 그림이 오른쪽 아래 + 85% 크기 (쿠로미 바지·하츄핑 드레스는 그대로)", corner.every(([id, x, y, s]) => want[id]
    ? x >= 115 && y >= 254 && Math.abs(s - want[id]) < 0.002 : id === "b-kuromi" ? x < 100 && s === 0.62 : x === 100 && s === 1.4), JSON.stringify(corner));
  // 입은 가방(포셰트): 주머니는 아이의 왼손(화면 오른쪽)을 가리지 않는 바깥 아래, 앞 끈은 아이의 오른쪽 어깨에서, 뒤 끈은 왼손과 허리 사이로 사라짐
  const bagWorn = await evaluate(`(() => {
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:800px;opacity:0;pointer-events:none'; document.body.appendChild(box);
    const out = ITEMS.filter((i) => i.slot === 'bag').map((b) => {
      box.innerHTML = Doll.figure({ dress: 'base-dress', bag: b.id });
      const svg = box.firstElementChild; svg.style.cssText = 'width:400px;height:800px';
      const solid = (sel) => [...box.querySelectorAll(sel + ' path')].filter((e) => e.getAttribute('fill') !== 'none');
      const pouch = solid('.bag-pouch'), hand = solid('.lay-hands');
      const inside = (list, x, y) => { const s = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return list.some((e) => e.isPointInFill(s.matrixTransform(e.getScreenCTM().inverse()))); };
      let over = 0, handPts = 0;
      for (let x = 126; x <= 150; x++) for (let y = 226; y <= 258; y++) if (inside(hand, x, y)) { handPts++; if (inside(pouch, x, y)) over++; }
      const r = box.querySelector('.bag-pouch').getBoundingClientRect(), inv = svg.getScreenCTM().inverse();
      const a = new DOMPoint(r.left, r.top).matrixTransform(inv), z = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
      const ends = (sel) => box.querySelector(sel + ' path').getAttribute('d').match(/-?[\\d.]+/g).map(Number);
      const front = ends('.strap-front'), back = ends('.strap-back');
      return { id: b.id, handPts, over, left: Math.round(a.x), top: Math.round(a.y), mid: Math.round((a.x + z.x) / 2),
        shoulder: front[0] < 90 && front[1] < 145, waist: back.at(-2) < 126 && back.at(-1) < 215 && box.querySelector('.strap-back').getAttribute('clip-path').startsWith('url(#'),
        under: !!(box.querySelector('.lay-bag').compareDocumentPosition(box.querySelector('.lay-hands')) & Node.DOCUMENT_POSITION_FOLLOWING) };
    });
    box.remove(); return out;
  })()`);
  check("입은 가방 8개: 주머니는 아이의 왼손을 가리지 않는 바깥 아래, 앞 끈은 오른쪽 어깨에서, 뒤 끈은 왼손과 허리 사이로 사라짐 (끈은 손 아래 겹)", bagWorn.length === 8
    && bagWorn.every((w) => w.handPts > 50 && w.over === 0 && w.mid > 145 && w.left >= 132 && w.top >= 248 && w.shoulder && w.waist && w.under), JSON.stringify(bagWorn));
  // 모든 옷·머리·가족 그림이 깨지지 않고(NaN·undefined 없음), 무늬·명암 참조가 같은 그림 안에 있음
  const art = await evaluate(`(() => {
    const all = [...ITEMS, ...BASE, ...GIFTS].map((i) => Doll.thumb(i)).concat(HAIRS.flatMap((h) => HAIR_COLORS.map((c) => Doll.hairThumb(h.id, c.id))), ['dad', 'mom', 'twin'].map((w) => Doll.family(w)), ['dad', 'mom', 'twin'].map((w) => Doll.family(w, { alt: true })),
      HAIRS.map((h) => Doll.figure({ dress: 'base-dress', shoes: 'base-shoes', hair: h.id, hat: 'h-straw', bag: 'h-bag-berry' })));
    const bad = all.filter((s) => /NaN|undefined|="null/.test(s) || !s.includes('<path')).length;
    const lost = all.filter((s) => [...s.matchAll(/url\(#([\w-]+)\)/g)].some((m) => !s.includes('id="' + m[1] + '"'))).length;
    const d = Doll.figure({ dress: 'd-dots', shoes: 'base-shoes' });
    return { n: all.length, bad, lost, shade: d.includes('linearGradient') && d.includes('radialGradient'), blink: [d, ...['dad', 'mom', 'twin'].map((w) => Doll.family(w))].every((s) => s.includes('doll-eyes')) };
  })()`);
  check("그림: 모든 옷·머리 색·가족이 깨짐 없이 그려지고 명암(그라데이션)·눈 깜빡임이 있음", art.bad === 0 && art.lost === 0 && art.shade && art.blink, JSON.stringify(art));
  // 나들이에서 키를 맞출 때 쓰는 몸 크기(Doll.BODY)의 머리 꼭대기·발바닥이 실제 그림과 맞는지 (머리 크기·다리 길이를 바꾸면 같이 고쳐야 해요)
  const fit = await evaluate(`(() => {
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:800px;opacity:0;pointer-events:none'; document.body.appendChild(box);
    const edge = (html, sel, side) => { box.innerHTML = html; const svg = box.firstElementChild; svg.style.cssText = 'width:400px;height:800px'; const inv = svg.getScreenCTM().inverse();
      const ys = [...svg.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return new DOMPoint(r.left, side === 'top' ? r.top : r.bottom).matrixTransform(inv).y; });
      return Math.round(side === 'top' ? Math.min(...ys) : Math.max(...ys)); };
    const kid = Doll.figure({ dress: 'base-dress', shoes: 'base-shoes', hair: 'long' });
    const o = { kidTop: edge(kid, '.lay-head path', 'top'), kidFeet: edge(kid, 'path', 'bottom'), dadTop: edge(Doll.family('dad'), '.lay-head path', 'top'), momTop: edge(Doll.family('mom'), '.lay-head path', 'top'), B: Doll.BODY };
    box.remove(); return o; })()`);
  check("키 맞춤 값(Doll.BODY)이 그림과 맞음: 아이·아빠·엄마 머리 꼭대기, 아이 발바닥", Math.abs(fit.kidTop - fit.B.kid.top) <= 4 && Math.abs(fit.kidFeet - fit.B.kid.feet) <= 4
    && Math.abs(fit.dadTop - fit.B.adult.top) <= 5 && Math.abs(fit.momTop - fit.B.adult.top) <= 5, JSON.stringify({ ...fit, B: undefined }));
  await click(`.tab[data-tab="dress"]`, 300);

  // 진짜 캐릭터 그림(PNG)을 넣었을 때: 그려 둔 칸·거울의 캐릭터 무늬 자리가 그 그림으로 바뀌는지 (시험용 그림으로 흉내)
  const fake = (c, t) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="${c}"/><text x="50" y="60" font-size="30" text-anchor="middle" fill="#fff">${t}</text></svg>`);
  const drawnBefore = await evaluate(`document.querySelectorAll('#grid g.char-motif').length`);
  await evaluate(`Doll.setCharacterImage('melody', ${JSON.stringify(fake("#f48fb1", "MM"))}); Doll.setCharacterImage('kuromi', ${JSON.stringify(fake("#3a3347", "KU"))}); Doll.setCharacterImage('hachu', ${JSON.stringify(fake("#ff5fa8", "HA"))}); Doll.setCharacterImage('chiikawa', ${JSON.stringify(fake("#9e9e9e", "CH"))}); true`);
  await sleep(300);
  await click(`#grid .item-card.char`, 400);
  const png = await evaluate(`({ grid: document.querySelectorAll('#grid image.char-img').length, mirror: document.querySelectorAll('#mirror image.char-img').length, left: document.querySelectorAll('#grid g.char-motif:not(:has(image))').length })`);
  check("캐릭터 그림 파일을 넣으면: 옷 칸과 거울의 캐릭터 무늬가 그 그림으로", drawnBefore === 5 && png.grid === 5 && png.mirror === 1 && png.left === 0, JSON.stringify({ drawnBefore, ...png }));
  await shot("flow_char_png");

  // 입어 보기 → 바구니에 담기 → 빼기 → 다시 담기
  const bagN = () => evaluate(`+document.querySelector('#bag b').textContent`);
  const modalTitle = () => evaluate(`document.querySelector('.celebrate h2')?.textContent || ''`);
  const before = await evaluate(`document.querySelector('#mirror').innerHTML.length`);
  await click("#grid .item-card:not(.char)", 300);
  const after = await evaluate(`document.querySelector('#mirror').innerHTML.length`);
  check("입어 보기: 옷을 누르면 거울 속 정연이가 그 옷을 입음", before !== after && (await evaluate(`!!document.querySelector('#cart-in')`)));
  // '바구니에 담아요'는 글자(옷 이름·값) 없이 위아래로 큰 버튼 + 커졌다 작아지기·빛 스침·반짝이
  const ci = await evaluate(`(() => { const b = document.querySelector('#cart-in'); const r = b.getBoundingClientRect(); const pick = document.querySelector('#pick');
    return { h: Math.round(r.height), anim: getComputedStyle(b).animationName, glint: getComputedStyle(b, '::after').animationName, twinkles: pick.querySelectorAll('.twinkle').length,
      text: pick.textContent.replace(/\\s+/g, ' ').trim(), price: !!pick.querySelector('.price, .pick-name') }; })()`);
  check("담아요 버튼: 옷 이름·값 글자 없이 큰 버튼(높이 100px 넘게) + 커졌다 작아지기·빛·반짝이", ci.h >= 100 && ci.anim === "breathe" && ci.glint === "glint" && ci.twinkles === 4
    && !ci.price && ci.text.replace(/[^가-힣]/g, "") === "바구니에담아요", JSON.stringify(ci));
  const top = await evaluate(`({ wallet: document.querySelector('#wallet').textContent.replace(/\\s+/g, ' ').trim(), reset: !!document.querySelector('#mirror-reset') })`);
  check("지갑: '남은 딸기 🍓 100', 🔄 버튼 없음", top.wallet.startsWith("남은 딸기") && top.wallet.endsWith("🍓100") && !top.reset, JSON.stringify(top));
  // 옷 칸 탭: 위아래로 큼직(112px) + 아래 꾸밈선, 선물 탭은 금색 + 다른 움직임
  const tabs = await evaluate(`(() => { const t = [...document.querySelectorAll('.tab')]; const g = document.querySelector('.tab-gift'); const d = document.querySelector('.tab-dress');
    const div = document.querySelector('.shelf-divider').getBoundingClientRect(); const grid = document.querySelector('#grid').getBoundingClientRect();
    return { h: Math.min(...t.map((x) => Math.round(x.getBoundingClientRect().height))), giftAnim: getComputedStyle(g).animationName, giftEmoji: getComputedStyle(g.querySelector('.tab-emoji')).animationName,
      giftBg: getComputedStyle(g).backgroundImage.includes('255, 246, 214'), ribbons: (getComputedStyle(g).backgroundImage.match(/linear-gradient\\(/g) || []).length,
      shine: getComputedStyle(g, '::before').animationName, sparks: [...g.querySelectorAll('.twinkle')].map((x) => getComputedStyle(x).animationName),
      plainAnim: getComputedStyle(document.querySelector('.tab-top')).animationName, plainBefore: getComputedStyle(document.querySelector('.tab-top'), '::before').content,
      divider: div.height > 0 && div.bottom <= grid.top + 1 && div.top >= t[0].getBoundingClientRect().bottom }; })()`);
  check("탭: 높이 112px · 탭과 옷 그림 사이 꾸밈선 · 선물 탭은 금색 + 반짝 번짐·흔들 (담아요 버튼과 다른 효과)", tabs.h >= 110 && tabs.divider && tabs.giftBg && tabs.giftAnim === "gift-glow"
    && tabs.giftEmoji === "gift-wiggle" && tabs.plainAnim === "none" && tabs.giftAnim !== ci.anim, JSON.stringify(tabs));
  check("선물 탭: 빨간 리본이 세로·가로 열십자(선물 상자) + 계속 지나가는 광택 + 깜빡이는 ✦ 3개, 다른 탭엔 없음", tabs.ribbons === 3 && tabs.shine === "gift-shine"
    && tabs.sparks.length === 3 && tabs.sparks.every((a) => a === "twinkle") && tabs.plainBefore === "none", JSON.stringify(tabs));
  const dad = await evaluate(`(() => { const svg = Doll.giftThumb(GIFTS.find((g) => g.who === 'dad')); return { gray: svg.includes('#c9ced6'), navyTie: svg.includes('#1f2f5c'), noRed: !svg.includes('#e53935'), noNavySuit: !svg.includes('#2c3e66') }; })()`);
  check("아빠 선물: 옅은 회색 양복 + 진한 남색 넥타이", dad.gray && dad.navyTie && dad.noRed && dad.noNavySuit, JSON.stringify(dad));
  const p0 = await evaluate(`SiteSound.played()`);
  await click("#cart-in", 300);
  check("바구니에 담기: 쓸 수 있는 딸기 90개, 바구니 1개, 🧺 표시, 퐁 소리", (await berries()) === 90 && (await bagN()) === 1
    && (await evaluate(`!!document.querySelector('#grid .item-card.in-cart .stamp.cart')`)) && (await evaluate(`SiteSound.played()`)) === p0 + 1);
  await click("#cart-out", 300);
  check("바구니에서 빼기: 딸기 100개로 돌아오고 바구니 0개", (await berries()) === 100 && (await bagN()) === 0 && (await evaluate(`!!document.querySelector('#cart-in')`)));
  await click("#cart-in", 300);
  // 1) 담은 칸은 회색(비활성): 다시 눌러도 거울·바구니가 그대로, 흔들림 + "이미 바구니에 담았어요"
  const dimmed = await evaluate(`(() => { const c = document.querySelector('#grid .item-card.in-cart'); const cs = getComputedStyle(c); const art = getComputedStyle(c.querySelector('.item-art'));
    return { disabled: c.getAttribute('aria-disabled'), bg: cs.backgroundColor, gray: art.filter.includes('grayscale'), label: c.querySelector('.cart-label')?.textContent }; })()`);
  const mirrorBefore = await evaluate(`document.querySelector('#mirror').innerHTML`);
  await click("#grid .item-card.in-cart", 300);
  const again = await evaluate(`({ nope: document.querySelector('#grid .item-card.in-cart').classList.contains('nope'), msg: document.querySelector('#pick').textContent, add: !!document.querySelector('#cart-in') })`);
  const mirrorSame = (await evaluate(`document.querySelector('#mirror').innerHTML`)) === mirrorBefore;
  check("담은 옷 칸은 회색 + '담았어요' (비활성), 다시 눌러도 담기·입어 보기 안 됨", dimmed.disabled === "true" && dimmed.bg === "rgb(228, 224, 230)" && dimmed.gray && dimmed.label === "담았어요"
    && again.nope && again.msg.includes("이미 바구니에 담았어요") && !again.add && mirrorSame && (await bagN()) === 1, JSON.stringify({ ...dimmed, ...again, mirrorSame }));
  await shot("flow_shop_cart");

  // 가족 선물 3개 담기 → 계산해요 → 바구니 보기 → 하나 빼기 → 이걸로 살래요 → 정말 살까요? → 네 → 칭찬 + 60개
  await click(`.tab[data-tab="gift"]`, 300);
  for (let k = 0; k < 3; k++) { await click(`#grid .item-card:nth-child(${k + 1})`, 250); await click("#cart-in", 250); }
  check("가족 선물 3개 담기 (딸기 10개씩) → 쓸 수 있는 딸기 60개, 바구니 4개", (await berries()) === 60 && (await bagN()) === 4, String(await berries()));
  await shot("flow_gift_tab");
  check("선물을 고르면 거울에 가족이 입은 모습", await evaluate(`!!document.querySelector('#mirror .mirror-tag')`));
  // 2) 🧺 바구니 보기 버튼: 칸 구분 없이 담은 옷(원피스 1 + 선물 3)이 모두 한 창에
  await click("#bag", 400);
  const view = await evaluate(`({ label: document.querySelector('#bag').textContent.replace(/\\s+/g, ' ').trim(), rows: [...document.querySelectorAll('.cart-box .cart-row .cart-name')].map((n) => n.textContent.trim()) })`);
  check("🧺 바구니 보기 버튼 → 칸 구분 없이 담은 4개가 모두 보이는 창", view.label.includes("바구니 보기") && view.rows.length === 4 && view.rows.some((r) => r.includes("원피스")) && view.rows.filter((r) => r.includes("선물")).length === 3,
    JSON.stringify(view));
  await click('.cart-box [data-act="close"]', 300);
  await click("#done", 400);
  const sheet = await evaluate(`({ rows: document.querySelectorAll('.cart-box .cart-row').length, sum: document.querySelector('.cart-box .cart-sum')?.textContent })`);
  await shot("flow_cart_sheet");
  await click(".cart-box .cart-row:first-child .cart-out", 300);
  const sheet2 = await evaluate(`({ rows: document.querySelectorAll('.cart-box .cart-row').length, sum: document.querySelector('.cart-box .cart-sum')?.textContent })`);
  check("계산해요 → 바구니 보기 4개 · 모두 🍓40 → ✕ 빼요 하면 3개 · 🍓30", sheet.rows === 4 && sheet.sum.includes("🍓40") && sheet2.rows === 3 && sheet2.sum.includes("🍓30") && (await berries()) === 70,
    JSON.stringify([sheet, sheet2]));
  const buyLabel = await evaluate(`document.querySelector('.cart-box [data-act="buy"]').textContent.trim()`);
  await click('.cart-box [data-act="buy"]', 400);
  const ask = await evaluate(`({ title: document.querySelector('.celebrate h2')?.textContent, text: document.querySelector('.celebrate p')?.textContent })`);
  check("'🍓 다 골랐어요' → '정말 살까요? 딸기 30개를 내요.'", buyLabel === "🍓 다 골랐어요" && ask.title === "정말 살까요?" && ask.text === "딸기 30개를 내요.", JSON.stringify({ buyLabel, ...ask }));
  await shot("flow_cart_confirm");
  await click(".celebrate .modal-btns button", 900);
  const praise = await evaluate(`({ title: document.querySelector('.celebrate h2')?.textContent, text: document.querySelector('.celebrate p')?.textContent, confetti: document.querySelectorAll('.confetti').length })`);
  check("가족 3명 선물을 사면 → '가족을 사랑하는 착한 어린이' 칭찬 + 딸기 60개 (한 명에 20개) + 폭죽", praise.title?.includes("착한 어린이") && praise.text?.includes("60개") && praise.confetti > 0, JSON.stringify(praise));
  await shot("flow_gift_praise");
  await click(".celebrate .modal-btns button", 400);
  const after3 = await evaluate(`document.querySelector('.tab[aria-selected="true"]').dataset.tab`);
  await click(`.tab[data-tab="gift"]`, 250);
  check("칭찬 후 다시 백화점: 딸기 130개 (100 - 선물 30 + 60), 바구니 비움, 옷(원피스) 칸으로, 선물 칸은 💝 + '선물을 다 골랐어요!'", (await hash()) === "#/shop" && (await berries()) === 130 && (await bagN()) === 0 && after3 === "dress"
    && (await evaluate(`document.querySelectorAll('#grid .item-card.owned .stamp').length`)) === 3 && (await evaluate(`document.querySelector('#pick').textContent.includes('선물을 다 골랐어요')`)), after3);

  // 한 칸(원피스)에서 2벌까지, 그중 캐릭터 옷은 1벌까지 (산 옷 + 바구니) → 하나 빼면 다시 담을 수 있음 → 다른 칸은 그대로
  const addFirst = async (sel) => { await click(sel, 200); await click("#cart-in", 200); };
  const fresh1 = `#grid .item-card:not(.char):not(.owned):not(.in-cart)`;
  const freshChar = `#grid .item-card.char:not(.owned):not(.in-cart)`;
  const pickState = () => evaluate(`({ warn: document.querySelector('.pick-warn')?.textContent.trim(), add: !!document.querySelector('#cart-in'), hint: !!document.querySelector('.pick-hint.small') })`);
  const FULL = "원피스는 이제 더 담을 수 없어요";
  await click(`.tab[data-tab="dress"]`, 250);
  for (let k = 0; k < 2; k++) await addFirst(fresh1);
  check("원피스 2벌 담기 → 쓸 수 있는 딸기 110개", (await berries()) === 110 && (await bagN()) === 2, String(await berries()));
  await click(fresh1, 250);
  const full = await pickState();
  await shot("flow_cart_full");
  await click(freshChar, 250);
  const full2 = await pickState();
  check("원피스를 2벌 담은 뒤에는 '바구니에 담아요' 대신 '원피스는 이제 더 담을 수 없어요' (보통·캐릭터 옷 모두)", full.warn === FULL && !full.add && full.hint && full2.warn === FULL && !full2.add && (await berries()) === 110 && (await bagN()) === 2, JSON.stringify({ full, full2 }));
  await click(fresh1, 250);
  await click("#bag", 400);
  await click(".cart-box .cart-row:first-child .cart-out", 300);
  await click('.cart-box [data-act="close"]', 300);
  check("바구니에서 원피스를 하나 빼면 다시 담을 수 있음 (2벌까지)", (await pickState()).add && (await bagN()) === 1);
  await click("#cart-in", 250);
  check("다시 담으면 또 2벌 (딸기 110개)", (await bagN()) === 2 && (await berries()) === 110 && !(await pickState()).add);
  await click(`.tab[data-tab="bottom"]`, 250);
  await addFirst(fresh1);
  check("다른 칸(바지·치마)은 그대로 담을 수 있음", (await bagN()) === 3 && (await berries()) === 100);
  await click(`.tab[data-tab="top"]`, 250);
  await addFirst(freshChar);
  await click(freshChar, 250);
  const char2 = await pickState();
  await shot("flow_char_one");
  await click(fresh1, 250);
  const plainTop = (await pickState()).add;
  await click(`.tab[data-tab="hat"]`, 250);
  await addFirst(`#grid .item-card[data-id="h-melody"]`);
  await click(`#grid .item-card[data-id="h-bag-kuromi"]`, 250);
  const charBag = await pickState();
  await addFirst(`#grid .item-card[data-id="h-bag-star"]`);
  check("캐릭터 옷은 한 칸에 하나: 두 번째는 '캐릭터 윗옷은 하나만 살 수 있어요' (보통 옷은 됨), 머리띠를 담으면 캐릭터 가방은 안 됨 → 한 칸 최대 30딸기", char2.warn === "캐릭터 윗옷은 하나만 살 수 있어요" && !char2.add && plainTop
    && charBag.warn === "캐릭터 모자·가방은 하나만 살 수 있어요" && !charBag.add && (await bagN()) === 6 && (await berries()) === 50, JSON.stringify({ char2, plainTop, charBag }));
  await click(`.tab[data-tab="shoes"]`, 250);
  await addFirst(fresh1);
  // 선물 보상으로 딸기가 넉넉해서, 모자란 때를 보려고 남은 딸기를 10개로 맞춰요 (바구니는 그대로)
  await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now'));
    const price = (id) => { const it = [...ITEMS, ...GIFTS].find((i) => i.id === id); return it.cat === 'gift' ? SHOP.price.gift : it.char ? SHOP.price.character : SHOP.price.normal; };
    g.berries = g.cart.reduce((a, id) => a + price(id), 0) + 10; localStorage.setItem('berryland-now', JSON.stringify(g)); return true; })()`);
  await send("Page.navigate", { url: "about:blank" });
  await sleep(300);
  await go("#/shop", 900);
  await click(`.tab[data-tab="shoes"]`, 250);
  await click(freshChar, 250);
  check("딸기가 모자라면 '딸기가 모자라요' + '바구니에서 하나 빼 볼까요?'", await evaluate(`!!document.querySelector('.pick-warn') && document.querySelector('.pick-warn').textContent.includes('딸기가 모자라요') && !!document.querySelector('.pick-hint.small') && !document.querySelector('#cart-in')`));
  await click(`.tab[data-tab="gift"]`, 250);
  await click(`#grid .item-card`, 250);
  check("선물한 물건은 다시 못 담음 (💝 선물했어요)", await evaluate(`!document.querySelector('#cart-in') && document.querySelector('#pick').textContent.includes('선물했어요')`));
  await click("#done", 400);
  const rows6 = await evaluate(`document.querySelectorAll('.cart-box .cart-row').length`);
  await click('.cart-box [data-act="buy"]', 400);
  await click(".celebrate .modal-btns button", 600);
  const done = await evaluate(`({ title: document.querySelector('.celebrate h2')?.textContent, btns: [...document.querySelectorAll('.celebrate .modal-btns button')].map((b) => b.textContent.trim()) })`);
  check("7벌 계산 → '다 샀어요!' + 내 방에 가요 / 더 살래요", rows6 === 7 && done.title === "다 샀어요!" && done.btns.length === 2 && done.btns[0].includes("내 방"), JSON.stringify({ rows6, ...done }));
  await click(".celebrate .modal-btns button:nth-child(2)", 400);
  await click(`.tab[data-tab="dress"]`, 250);
  await click(fresh1, 250);
  const bought = await pickState();
  await click(`.tab[data-tab="top"]`, 250);
  await click(freshChar, 250);
  const boughtChar = await pickState();
  await click(fresh1, 250);
  const bought1 = await pickState();
  check("계산한 뒤에도 산 옷을 함께 셈: 원피스 2벌 → 못 담음, 캐릭터 윗옷을 샀으면 캐릭터 윗옷은 못 담고 보통 윗옷은 됨", bought.warn === FULL && !bought.add && boughtChar.warn === "캐릭터 윗옷은 하나만 살 수 있어요" && bought1.add && (await bagN()) === 0 && (await berries()) === 10, JSON.stringify({ bought, boughtChar, bought1 }));
  await click("#done", 400);
  await click('.cart-box [data-act="room"]', 700);
  check("내 방에 가요 → 내 방", (await hash()) === "#/room");
  const seeAll = async () => { for (const t of ["dress", "top", "bottom", "shoes", "hat", "hair"]) await click(`.tab[data-tab="${t}"]`, 150); };
  const tour = () => evaluate(`({ waiting: document.querySelector('#done').classList.contains('waiting'), text: document.querySelector('#done').textContent.trim(), unseen: document.querySelectorAll('.room .tab.unseen').length })`);
  const t0 = await tour();
  await click("#done", 300);
  const blocked = await evaluate(`({ hash: location.hash, msg: document.querySelector('#pick').textContent })`);
  await shot("flow_room_tour");
  check("내 방: 옷장의 모든 칸을 보기 전에는 '다 둘러봐요' (안 본 칸에 점), 눌러도 못 나감", t0.waiting && t0.text.startsWith("👀 다 둘러봐요") && t0.unseen === 5 && blocked.hash === "#/room" && blocked.msg.includes("아직 안 본 칸"), JSON.stringify({ ...t0, ...blocked }));

  // 3) 캐릭터 머리띠: 머리를 넓게 감싸는 띠 + 캐릭터 그림(처음 크기의 70%), 똥머리처럼 위에 올린 것은 숨김
  const headbands = await evaluate(`["h-melody", "h-kuromi", "h-hachu", "h-chiikawa"].map((id) => { const d = document.createElement('div'); d.innerHTML = Doll.figure({ hat: id, hair: 'bun' });
    const g = d.querySelector('.lay-hat g.char-motif'); return { id, band: !!d.querySelector('.lay-hat path[d^="M 46.5 97"]'), sc: g ? +g.getAttribute('transform').match(/scale\\(([\\d.]+)\\)/)[1] : 0, bun: !!d.querySelector('circle[cx="100"][cy="20"]') }; })`);
  check("캐릭터 머리띠: 머리를 넓게 감싸는 띠 + 캐릭터 그림 70% (먼작귀 햄스터는 그 80%), 똥머리는 숨김", headbands.every((b) => b.band && !b.bun && Math.abs(b.sc - (b.id === "h-chiikawa" ? 0.84 : 1.05)) < 0.01), JSON.stringify(headbands));

  // 내 방: 산 옷만 옷장에 · 입기 · 머리 바꾸기
  const roomDress = await evaluate(`document.querySelectorAll('#grid .item-card').length`);
  check("내 방: 원피스 칸은 하얀 원피스 + 산 원피스 2벌만", roomDress === 3, String(roomDress));
  await click(`.tab[data-tab="top"]`, 250);
  await click(`#grid .item-card`, 300);
  check("내 방: 윗옷을 입으면 원피스는 벗음", await evaluate(`document.querySelectorAll('#grid .item-card.on').length === 1`));
  await click(`.tab[data-tab="hair"]`, 250);
  const hairs = await evaluate(`document.querySelectorAll('#grid .hair-card').length`);
  await click(`#grid [data-hair="twinlow"]`, 250);
  await click(`#grid [data-color="pink"]`, 250);
  check("내 방: 머리 모양 12가지 넘게, 고르면 표시", hairs >= 12 && (await evaluate(`document.querySelector('#grid [data-hair="twinlow"]').classList.contains('on') && document.querySelector('[data-color="pink"]').classList.contains('on')`)), `${hairs}가지`);
  await seeAll();
  const t1 = await tour();
  check("내 방: 모든 칸을 본 뒤에는 '다 입었어요!'가 켜짐", !t1.waiting && t1.text === "🚪 다 입었어요!" && t1.unseen === 0, JSON.stringify(t1));
  await shot("flow_room");
  await click("#done", 600);
  check("다 입었어요 → 어디 갈까요?", (await hash()) === "#/go");
  const bands = await evaluate(`[...document.querySelectorAll('.menu-card')].map((c) => getComputedStyle(c).borderBottomColor)`);
  check("어디 갈까요?: 7곳, 카드 띠 빨주노초파남보", bands.join() === RAINBOW.join(), bands.length + "장");
  await click(".menu-card", 1200);
  const fin = await evaluate(`({ hash: location.hash, people: document.querySelectorAll('.scene-people .person').length, title: document.querySelector('.finale-title').textContent, confetti: document.querySelectorAll('.confetti').length })`);
  check("나들이: 정연이 + 선물 옷 입은 가족 3명, 폭죽", fin.hash === "#/go/school" && fin.people === 4 && fin.title.startsWith("정연이가") && fin.confetti > 0, JSON.stringify(fin));
  // 키 비율: 머리 꼭대기~발바닥 길이가 아빠 180 · 엄마 160 · 정우 120 · 정연 110 (cm) 비율과 같은지 (±3%)
  const tallRatio = await evaluate(`(() => { const B = Doll.BODY; const cm = { me: SITE.childHeight, dad: SITE.family.dad.height, mom: SITE.family.mom.height, twin: SITE.family.twin.height };
    const body = {}; document.querySelectorAll('.person').forEach((p) => { const b = p.dataset.who === 'me' || p.dataset.who === 'twin' ? B.kid : B.adult;
      body[p.dataset.who] = p.getBoundingClientRect().height * (b.feet - b.top) / b.h; });
    const feet = [...document.querySelectorAll('.person')].map((p) => { const b = p.dataset.who === 'me' || p.dataset.who === 'twin' ? B.kid : B.adult;
      return p.offsetTop + p.offsetHeight * (1 - (b.h - (b.feet - Number(b.viewBox.split(' ')[1]))) / b.h); }); // 콩콩 뛰는 움직임은 빼고 발바닥 위치
    return { ok: Object.keys(body).every((w) => Math.abs((body[w] / body.me) / (cm[w] / cm.me) - 1) < 0.03), px: Object.fromEntries(Object.entries(body).map(([k, v]) => [k, Math.round(v)])), feet: feet.map(Math.round), sameFloor: Math.max(...feet) - Math.min(...feet) <= 2 }; })()`);
  check("나들이: 키 비율 아빠 180 · 엄마 160 · 정우 120 · 정연 110, 발이 같은 땅에", tallRatio.ok && tallRatio.sameFloor, JSON.stringify(tallRatio));
  // 가족사진: 이웃한 두 사람의 몸(그림에 칠해진 부분)이 붙거나 살짝 겹쳐요. 아이들은 어른 앞에
  const close = await evaluate(`(() => { const ps = [...document.querySelectorAll('.scene-people .person')];
    const body = ps.map((p) => { const r = [...p.querySelectorAll('.lay-bottom path, .lay-dress path, .lay-top path, svg > g path, svg > path')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height); return { who: p.dataset.who, l: Math.min(...r.map((b) => b.left)), r: Math.max(...r.map((b) => b.right)), z: +getComputedStyle(p).zIndex }; });
    const h = document.querySelector('.scene').getBoundingClientRect().height;
    return { gaps: body.slice(1).map((b, k) => +((b.l - body[k].r) / h).toFixed(3)), z: Object.fromEntries(body.map((b) => [b.who, b.z])) }; })()`);
  check("가족사진: 네 사람이 틈 없이 붙어 서고, 아이들이 어른 앞에", close.gaps.length === 3 && close.gaps.every((g) => g <= 0.005 && g > -0.14) && close.z.me > close.z.dad && close.z.twin > close.z.mom && close.z.me > close.z.twin, JSON.stringify(close));
  const bgs = await evaluate(`Scenes.ids.map((id) => ({ id, ok: !/NaN|undefined/.test(Scenes.svg(id)), n: Scenes.svg(id).length }))`);
  const signs = await evaluate(`[['school', '만리 어린이집'], ['kidscafe', '노리몽땅'], ['party', '생일 축하해요']].every(([id, w]) => Scenes.svg(id).includes('>' + w + '</text>')) && MENUS.find((m) => m.id === 'kidscafe').title === '노리몽땅 가기' && !JSON.stringify(MENUS).includes('키즈카페 가기')`);
  check("나들이 배경 7곳이 깨짐 없이 그려짐 (사진을 옮겨 그린 그림, 간판: 만리 어린이집 · 노리몽땅 · 생일 축하해요, 키즈카페 이름은 노리몽땅)", bgs.length === 7 && bgs.every((b) => b.ok && b.n > 15000) && signs, bgs.map((b) => `${b.id} ${Math.round(b.n / 1000)}k`).join(", "));
  await shot("flow_family_school");

  const s0 = await evaluate(`SiteSound.played()`);
  await click("#photo", 300);
  check("사진 찍기: 찰칵 + 번쩍", (await evaluate(`SiteSound.played()`)) === s0 + 1 && (await evaluate(`document.querySelector('#flash').classList.contains('on')`)));
  await shot("flow_finale");
  // 사진이 나와서 → 첫 사진은 벽 액자에. 그다음은 '다른 옷도 입을래요' / '처음으로'
  const stored = () => evaluate(`JSON.parse(localStorage.getItem('berryland-now'))`);
  const wallBtns = () => evaluate(`[...document.querySelectorAll('.photo-wall .modal-btns button')].map((b) => b.textContent.trim())`);
  await sleep(500);
  const printing = await evaluate(`({ fly: !!document.querySelector('.photo-room .polaroid.flying.developing'), title: document.querySelector('#pw-title')?.textContent })`);
  await shot("flow_photo_print");
  await sleep(2400);
  const framed = await evaluate(`({ frame: !!document.querySelector('.pw-frame .slot .polaroid.stuck .snap .person'), title: document.querySelector('#pw-title').textContent, caption: document.querySelector('.pw-frame .pcap')?.textContent.trim() })`);
  await shot("flow_photo_frame");
  check("사진: 나와서(하얗다가 보임) → 첫 사진은 벽 금색 액자에", printing.fly && printing.title === "📸 찰칵!" && framed.frame && framed.title === "🖼️ 액자에 넣었어요!" && /\d+월 \d+일/.test(framed.caption), JSON.stringify({ printing, framed }));
  const btns1 = await wallBtns();
  check("사진 창: '다른 옷도 입을래요' / '처음으로' (또 찍을래요 없음)", btns1.join("|") === "👗 다른 옷도 입을래요|🏠 처음으로", btns1.join("|"));
  await click('.photo-wall [data-act="restart"]', 300);
  const asked = await modalTitle();
  await click(".celebrate .modal-btns button:nth-child(2)", 400);
  const kept = await evaluate(`({ wall: !!document.querySelector('.photo-wall .pw-frame .polaroid'), photo: document.querySelector('#photo').textContent.trim() })`);
  check("처음으로 → '처음부터 할까요?' → 아니요 → 사진 창으로 돌아옴 (놀이 그대로)", asked === "처음부터 할까요?" && kept.wall && kept.photo === "🖼️ 사진 보기" && (await stored()).photoList.length === 1, JSON.stringify({ asked, ...kept }));
  await hashTo("#/go", 400);
  await hashTo("#/go/school", 900);
  const label = await evaluate(`document.querySelector('#photo').textContent.trim()`);
  await click("#photo", 500);
  check("한 차례에 사진은 한 장: 다시 와도 '사진 보기' (새로 찍지 않음)", label === "🖼️ 사진 보기" && (await stored()).photoList.length === 1 && (await wallBtns()).length === 2, label);
  const first = (await stored()).photoList[0];
  const worn = Object.values(first.outfit).filter((v) => typeof v === "string" && /^(d|t|b|s|h)-/.test(v));

  // 다른 옷도 입을래요 → 내 방: 사진 찍은 옷은 잠김
  await click('.photo-wall [data-act="more"]', 700);
  const lap2 = await stored();
  check("다른 옷도 입을래요 → 내 방 두 번째 차례 (처음 옷부터, 머리는 그대로, 안 찍은 옷이 있는 칸)", (await hash()) === "#/room" && lap2.lap === 2 && lap2.stage === "room" && lap2.outfit.dress === "base-dress" && lap2.outfit.shoes === "base-shoes" && !lap2.outfit.top
    && lap2.outfit.hair === "twinlow" && lap2.outfit.hairColor === "pink" && (await evaluate(`document.querySelector('.tab[aria-selected="true"]').dataset.tab`)) === "dress", JSON.stringify(lap2.outfit));
  await click(`.tab[data-tab="top"]`, 300);
  const lock = await evaluate(`[...document.querySelectorAll('#grid .item-card.used')].map((c) => ({ id: c.dataset.id, off: c.getAttribute('aria-disabled'), label: c.querySelector('.cart-label')?.textContent, bg: getComputedStyle(c).backgroundColor }))`);
  const mirror2 = await evaluate(`document.querySelector('#mirror').innerHTML`);
  await click("#grid .item-card.used", 300);
  const locked = await evaluate(`({ msg: document.querySelector('#pick').textContent, nope: !!document.querySelector('#grid .item-card.used.nope') })`);
  check("내 방: 첫 사진에 찍힌 옷은 회색 + '찍었어요', 눌러도 안 입힘", worn.length === 1 && lock.length === 1 && lock[0].id === worn[0] && lock[0].off === "true" && lock[0].label === "찍었어요" && lock[0].bg === "rgb(228, 224, 230)"
    && locked.msg.includes("벌써 사진 찍은") && locked.nope && (await evaluate(`document.querySelector('#mirror').innerHTML`)) === mirror2, JSON.stringify({ worn, lock, locked }));
  await shot("flow_room_again");
  const t2 = await tour();
  check("두 번째 차례의 내 방도 다시 모든 칸을 둘러봐야 나갈 수 있음", t2.waiting && t2.unseen > 0, JSON.stringify(t2));
  await seeAll();
  await click("#done", 400);
  const nudge = await modalTitle();
  await click(".celebrate .modal-btns button", 300);
  check("새 옷 없이 '다 입었어요' → '새 옷을 입어 봐요!' 하고 내 방에 남음", nudge === "새 옷을 입어 봐요!" && (await hash()) === "#/room", nudge);
  await click(`.tab[data-tab="dress"]`, 300);
  await click(`#grid .item-card:not(.used):not([data-id^="base"])`, 300);
  await click("#done", 600);
  await click(".menu-card:nth-child(2)", 1200);
  const fam2 = await evaluate(`(() => { const q = (w) => document.querySelector('.scene-people .person[data-who="' + w + '"]')?.innerHTML || '';
    return { people: document.querySelectorAll('.scene-people .person').length, text: document.querySelector('.finale-text').textContent,
      dad: q('dad').includes('#3d5a8f') && q('dad').includes('#d8423c') && !q('dad').includes('#c9ced6') && !q('dad').includes('#1f2f5c'),
      mom: q('mom').includes('#c2a9ec') && !q('mom').includes('#9fd3f7'), twin: q('twin').includes('motif-car') && q('twin').includes('#66bb6a') }; })()`);
  check("두 번째 나들이: 가족은 새 색깔 옷 (아빠 남색 양복·빨간 넥타이, 엄마 보라 원피스, 정우 자동차 점퍼)", fam2.people === 4 && fam2.text.includes("새 색깔 옷") && fam2.dad && fam2.mom && fam2.twin, JSON.stringify(fam2));
  await shot("flow_finale2");
  await click("#photo", 3300);
  const second = await evaluate(`(() => { const room = document.querySelector('.photo-room').getBoundingClientRect(); const box = (e) => e.getBoundingClientRect(); const mid = (e) => (box(e).top + box(e).bottom) / 2;
    const frame = document.querySelector('.pw-frame .polaroid'), f1 = document.querySelector('.fridge .f1 .polaroid'), fr = box(document.querySelector('.fridge'));
    if (!frame || !f1) return { missing: true };
    return { title: document.querySelector('#pw-title').textContent, n: document.querySelectorAll('.fridge .slot .polaroid').length, magnet: !!f1.querySelector('.magnet'),
      level: +(Math.abs(mid(frame) - mid(f1)) / room.height).toFixed(3), beside: box(f1).left > box(frame).right, size: +(box(f1).width / box(frame).width).toFixed(2),
      upperDoor: box(f1).bottom <= fr.top + fr.height * 0.6,
      oldKept: frame.querySelector('[data-who="dad"]').innerHTML.includes('#c9ced6'), newLook: f1.querySelector('[data-who="dad"]').innerHTML.includes('#3d5a8f') }; })()`);
  check("두 번째 사진: 냉장고 긴 위 문에 크게, 액자 사진 옆 같은 높이에 (자석), 첫 사진은 그대로", second.title === "🧲 냉장고에 붙였어요!" && second.n === 1 && second.magnet && second.level < 0.05 && second.beside
    && second.size > 0.7 && second.upperDoor && second.oldKept && second.newLook, JSON.stringify(second));
  await shot("flow_photo_fridge");

  // 사진 뒤에 처음 화면에 가도 안 찍은 옷이 남아 있으면 '이어서 해요'
  await hashTo("#/", 500);
  const on = await evaluate(`document.querySelector('#go-on')?.textContent.trim()`);
  await click("#go-on", 600);
  const lap3 = await stored();
  check("사진 뒤 처음 화면: '이어서 해요' → 내 방 세 번째 차례 (두 사진에 찍힌 옷 잠김)", on === "▶ 이어서 해요" && (await hash()) === "#/room" && lap3.lap === 3 && lap3.photoList.length === 2, JSON.stringify({ on, lap: lap3.lap }));
  // 세 번째(마지막) 사진: 냉장고 아래 문 → 좋아요!만 → 사진 모음
  await click(`#grid .item-card:not(.used):not([data-id^="base"])`, 300);
  await seeAll();
  await click("#done", 600);
  await click(".menu-card:nth-child(3)", 1200);
  await click("#photo", 3300);
  const left = await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now')); const used = new Set(g.photoList.flatMap((p) => Object.values(p.outfit))); return g.owned.filter((id) => !id.startsWith('g-') && !used.has(id)).length; })()`);
  const third = await evaluate(`(() => { const box = (e) => e.getBoundingClientRect(); const fr = box(document.querySelector('.fridge')); const frame = document.querySelector('.pw-frame .polaroid'), f1 = document.querySelector('.fridge .f1 .polaroid'), f2 = document.querySelector('.fridge .f2 .polaroid');
    if (!frame || !f1 || !f2) return { missing: true };
    return { btns: [...document.querySelectorAll('.photo-wall .modal-btns button')].map((b) => b.textContent.trim()).join('|'), title: document.querySelector('#pw-title').textContent, text: document.querySelector('#pw-text').textContent,
      lower: box(f2).top >= fr.top + fr.height * 0.58 && box(f2).bottom <= fr.bottom + 2, size: +(box(f2).width / box(f1).width).toFixed(2), magnet: !!f2.querySelector('.magnet') }; })()`);
  check("세 번째 사진: 냉장고 아래 문에, 안 찍은 옷이 남아도 창에는 '좋아요!'만 (사진은 3장까지)", left > 0 && third.btns === "좋아요!" && third.text === "사진 3장을 모두 찍었어요!" && third.title === "🧲 냉장고에 붙였어요!" && third.lower && third.size > 0.75 && third.magnet, JSON.stringify({ left, ...third }));
  await shot("flow_photo_third");
  await click('.photo-wall [data-act="ok"]', 700);
  const album = await evaluate(`({ hash: location.hash, title: document.querySelector('.album .finale-title')?.textContent, n: document.querySelectorAll('.album .photo-room .slot .polaroid').length, btns: [...document.querySelectorAll('.album button')].map((b) => b.textContent.trim()).join('|'), walls: document.querySelectorAll('.photo-wall').length })`);
  check("좋아요! → 사진 모음: 액자·냉장고 위·아래 사진 3장 + '처음으로'", album.hash === "#/album" && album.n === 3 && album.btns === "🏠 처음으로" && album.walls === 0, JSON.stringify(album));
  await shot("flow_album");
  await click("#restart", 300);
  const q = await modalTitle();
  await click(".celebrate .modal-btns button:nth-child(2)", 300);
  check("사진 모음의 처음으로 → '처음부터 할까요?' → 아니요 → 사진 모음 그대로", q === "처음부터 할까요?" && (await hash()) === "#/album" && (await stored()).photoList.length === 3, q);
  const redirects = [];
  for (const hs of ["#/room", "#/shop", "#/go"]) { await hashTo(hs, 500); redirects.push(await hash()); }
  check("사진 3장 뒤에는 내 방·백화점·어디 갈까요?가 사진 모음으로", redirects.every((x) => x === "#/album"), redirects.join(" "));
  await hashTo("#/", 500);
  const home3 = await evaluate(`({ on: !!document.querySelector('#go-on'), start: document.querySelector('#go-new')?.textContent.trim() })`);
  check("다 끝난 뒤 처음 화면: '시작해요'", !home3.on && home3.start === "🍓 시작해요", JSON.stringify(home3));
  await hashTo("#/parent", 700);
  const rep = await evaluate(`({ n: document.querySelectorAll('.report').length, text: document.querySelector('.report')?.textContent || '' })`);
  check("어른용 기록: 산 순서 · 가족 선물(1번째 계산) · 캐릭터 비율 · 바구니에서 뺀 옷 · 사진 3장", rep.n === 1 && rep.text.includes("1번째 계산") && rep.text.includes("캐릭터")
    && rep.text.includes("산 순서") && rep.text.includes("담았다가 뺀 옷") && rep.text.includes("사진 3장") && rep.text.includes("끝까지 했어요"), `${rep.n}개`);
  await shot("flow_parent");

  // ───────── 2) 6가지 화면 크기 ─────────
  const VIEWS = [["#/", "home"], ["#/story", "story"], ["#/shop", "shop"], ["#/room", "room"], ["#/go", "go"], ["#/go/school", "school"], ["#/go/kidscafe", "kidscafe"], ["#/go/party", "party"], ["#/parent", "parent"], ["#/guide/yellow", "guide"]];
  for (const [w, h] of [[390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 800], [1920, 1080]]) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 800 || h < 500 });
    const over = [];
    // 크기마다 사진 두 장 + 세 번째 차례의 '어디 갈까요?' 단계로 맞춰 두고 검사 (여기서 찍으면 마지막 사진 → 사진 모음)
    await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now')); g.photoList = g.photoList.slice(0, 2); g.lap = 3; g.stage = 'go'; g.seen = null; localStorage.setItem('berryland-now', JSON.stringify(g)); return true; })()`);
    await send("Page.navigate", { url: "about:blank" });
    await sleep(250);
    for (const [hs, name] of VIEWS) {
      await go(hs, name === "party" ? 1300 : 900);
      if (name === "story") { await evaluate(`document.querySelectorAll('.dot')[5].click(); true`); await sleep(200); }
      if (name === "shop") {
        // 바구니 보기 창이 화면 안에 들어오는지 (처음 크기에서 남은 딸기 10개로 한 벌 담아 둠)
        await click(".tab[data-tab='shoes']", 200);
        if (await click("#grid .item-card:not(.owned):not(.in-cart):not(.char)", 200)) await click("#cart-in", 200);
        await click("#done", 400);
        const c = await evaluate(`(() => { const b = document.querySelector('.cart-box').getBoundingClientRect(); const btn = document.querySelector('.cart-box [data-act]').getBoundingClientRect();
          return { inside: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight + 1, btn: btn.bottom <= innerHeight, rows: document.querySelectorAll('.cart-row').length }; })()`);
        check(`${w}x${h} 바구니 보기: 창과 버튼이 화면 안에`, c.inside && c.btn && c.rows === 1, JSON.stringify(c));
        await shot(`m${w}_cart`);
        await click('.cart-box [data-act="close"]', 200);
        await click(".tab[data-tab='gift']", 200);
        await click("#grid .item-card", 300);
      }
      const sw = await evaluate("document.documentElement.scrollWidth");
      if (sw > w) over.push(`${name} ${sw}`);
      if (name === "home") {
        const t = await evaluate(`(async () => { await document.fonts.ready; return { topbar: Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
          font: getComputedStyle(document.body).fontFamily.split(',')[0].replace(/"/g, '').trim(), jua: document.fonts.check('20px Jua'),
          doll: Math.round(document.querySelector('.home-doll svg').getBoundingClientRect().height) }; })()`);
        const wantBar = w <= 760 ? 62 : 72;
        check(`${w}x${h} 처음 화면: 위쪽 막대 ${wantBar}px · 주아 글꼴 · 정연이 그림`, t.topbar === wantBar && t.font === "Jua" && t.jua && t.doll >= 200, JSON.stringify(t));
      }
      if (name === "shop" || name === "room") {
        const s = await evaluate(`(() => { const d = document.querySelector('#mirror svg').getBoundingClientRect(); const g = document.querySelector('#grid').getBoundingClientRect(); const b = document.querySelector('#done').getBoundingClientRect();
          const c = document.querySelector('#bag')?.getBoundingClientRect(); const shelf = document.querySelector('.shelf').getBoundingClientRect();
          return { doll: Math.round(d.height), grid: Math.round(g.height), done: b.bottom <= innerHeight + 30 && b.right <= innerWidth,
            ...(c ? { cartBtn: c.left >= shelf.left && c.right <= b.left && c.bottom <= innerHeight + 30 } : {}) }; })()`);
        if (name === "shop" && !s.cartBtn) s.done = false; // 바구니 보기 버튼도 옷 칸 안에, 계산해요와 겹치지 않게
        check(`${w}x${h} ${name === "shop" ? "백화점" : "내 방"}: 거울 그림·옷 칸·끝 버튼이 화면 안에`, s.doll >= 150 && s.grid >= 110 && s.done, JSON.stringify(s));
      }
      if (name === "go") {
        const rows = await evaluate(BALANCE_JS);
        const perRow = w <= 520 ? 1 : w <= 900 ? 2 : 4;
        check(`${w}x${h} 어디 갈까요?: 카드 줄마다 가운데 정렬, 한 줄 최대 ${perRow}장`, rows.every((r) => r.diff < 2) && rows[0].cards === perRow && rows.every((r) => r.cards <= perRow),
          rows.map((r) => `${r.cards}장(${r.diff.toFixed(1)})`).join(", "));
      }
      const SIGN = { school: "만리 어린이집", kidscafe: "노리몽땅", party: "생일 축하해요" }[name];
      if (SIGN) {
        // 간판 글씨: 장면 위쪽에, 잘리지 않고, 사람(머리)에 가려지지 않게
        const sg = await evaluate(`(async () => { await document.fonts.ready; const s = document.querySelector('.scene').getBoundingClientRect(); const t = [...document.querySelectorAll('.scene .scene-bg text')].find((e) => e.textContent === ${JSON.stringify(SIGN)}).getBoundingClientRect();
          const heads = [...document.querySelectorAll('.scene-people .lay-head')].map((h) => h.getBoundingClientRect());
          return { top: +((t.top - s.top) / s.height).toFixed(3), bottom: +((t.bottom - s.top) / s.height).toFixed(3), inside: t.left >= s.left && t.right <= s.right && t.top >= s.top,
            free: heads.every((h) => h.top >= t.bottom - 2 || h.right <= t.left || h.left >= t.right), w: Math.round(t.width), n: heads.length }; })()`);
        check(`${w}x${h} '${SIGN}' 글씨가 장면 위쪽에 다 보이고 사람에게 가려지지 않음`, sg.inside && sg.top >= 0 && sg.bottom <= 0.27 && sg.free && sg.w >= 70 && sg.n >= 1, JSON.stringify(sg));
      }
      if (name === "party") {
        const f = await evaluate(`(() => { const s = document.querySelector('.scene').getBoundingClientRect(); const ps = [...document.querySelectorAll('.person')].map((p) => p.getBoundingClientRect());
          return { inside: ps.every((p) => p.left >= s.left - 2 && p.right <= s.right + 2 && p.top >= s.top - 2), h: Math.round(s.height), n: ps.length }; })()`);
        check(`${w}x${h} 나들이: 가족 ${f.n}명이 장면 안에`, f.inside && f.h >= 200, JSON.stringify(f));
      }
      await shot(`m${w}_${name}`);
      if (name === "party") {
        // 사진 창(액자·냉장고)이 화면 안에, 가로 넘침 없이
        await click("#photo", 3300);
        const pw = await evaluate(`(() => { const b = document.querySelector('.photo-box').getBoundingClientRect(); const r = document.querySelector('.photo-room').getBoundingClientRect(); const btns = [...document.querySelectorAll('.photo-wall .modal-btns button')].map((x) => x.getBoundingClientRect());
          const shots = [...document.querySelectorAll('.photo-room .slot .polaroid')].map((x) => x.getBoundingClientRect());
          return { inside: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight + 1 && btns.length === 1 && btns.every((x) => x.bottom <= innerHeight && x.right <= innerWidth && x.left >= 0), room: Math.round(r.width),
            photos: shots.length, in: shots.every((x) => x.left >= r.left - 3 && x.right <= r.right + 3 && x.top >= r.top - 3 && x.bottom <= r.bottom + 3), stuck: !!document.querySelector('.photo-room .polaroid.stuck'), sw: document.documentElement.scrollWidth }; })()`);
        check(`${w}x${h} 사진 창: 방 그림·버튼이 화면 안에, 사진 3장이 방 안에 붙음`, pw.inside && pw.room >= 240 && pw.photos === 3 && pw.stuck && pw.in && pw.sw <= w, JSON.stringify(pw));
        await shot(`m${w}_photo`);
        await click('.photo-wall [data-act="ok"]', 700);
        const al = await evaluate(`(() => { const r = document.querySelector('.album .photo-room').getBoundingClientRect(); const b = document.querySelector('#restart').getBoundingClientRect(); const shots = [...document.querySelectorAll('.album .slot .polaroid')].map((x) => x.getBoundingClientRect());
          return { hash: location.hash, room: Math.round(r.width), inside: r.left >= 0 && r.right <= innerWidth && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight + 1,
            photos: shots.length, in: shots.every((x) => x.left >= r.left - 3 && x.right <= r.right + 3 && x.top >= r.top - 3 && x.bottom <= r.bottom + 3), sw: document.documentElement.scrollWidth }; })()`);
        check(`${w}x${h} 사진 모음: 우리 집 벽(사진 3장)과 '처음으로'가 화면 안에`, al.hash === "#/album" && al.room >= 300 && al.inside && al.photos === 3 && al.in && al.sw <= w, JSON.stringify(al));
        await shot(`m${w}_album`);
      }
    }
    check(`${w}x${h} 모든 화면: 가로 넘침 없음`, over.length === 0, over.join(", "));
  }

  // 옷 목록에서 없어진 옷(예: 민트 줄무늬 원피스 d-mint, 노란 모자 h-yellow)이 옛 기록의 바구니·입은 옷에 남아 있어도 오류 없이 열리는지
  // + 한 칸 2벌을 넘게 담긴 옷(이미 원피스 2벌을 샀는데 바구니에 d-denim)은 바구니에서 빠지는지
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now')); g.photoList = []; g.lap = 1; g.stage = 'shop'; g.cart = ['d-mint', 's-rain', 'd-denim', 's-red']; g.outfit.dress = 'd-mint'; g.mirror.hat = 'h-yellow'; localStorage.setItem('berryland-now', JSON.stringify(g)); return true; })()`);
  await send("Page.navigate", { url: "about:blank" });
  await sleep(300);
  await go("#/shop", 1000);
  const stale = await evaluate(`({ bag: +document.querySelector('#bag b').textContent, berries: +document.querySelector('#berries').textContent, doll: !!document.querySelector('#mirror svg') })`);
  check("옛 기록의 없어진 옷·이미 산 옷·한 칸 2벌을 넘는 옷은 바구니에서 빠지고 백화점이 열림", stale.bag === 1 && stale.berries === 0 && stale.doll, JSON.stringify(stale));

  // 산 옷을 모두 입고 찍었을 때 (3장 전이어도 끝): 좋아요! → 사진 모음 → 처음으로 → 네 → 이야기 없이 바로 백화점
  await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now')); Object.assign(g, { cart: [], owned: ['d-dots'], gifted: [], photoList: [], lap: 1, stage: 'go' }); Object.assign(g.outfit, { dress: 'd-dots', top: null, bottom: null, hat: null, shoes: 'base-shoes' }); localStorage.setItem('berryland-now', JSON.stringify(g)); return true; })()`);
  await send("Page.navigate", { url: "about:blank" });
  await sleep(300);
  await go("#/go/party", 1200);
  await click("#photo", 3300);
  const last = await evaluate(`({ btns: [...document.querySelectorAll('.photo-wall .modal-btns button')].map((b) => b.textContent.trim()).join('|'), text: document.querySelector('#pw-text').textContent })`);
  check("산 옷을 모두 찍으면 (3장 전이어도): '산 옷을 모두 입고 사진 찍었어요!' + 좋아요!만", last.btns === "좋아요!" && last.text === "산 옷을 모두 입고 사진 찍었어요!", JSON.stringify(last));
  await click('.photo-wall [data-act="ok"]', 600);
  const a1 = await hash();
  await hashTo("#/go/party", 900);
  const label2 = await evaluate(`document.querySelector('#photo')?.textContent.trim()`);
  await click("#photo", 600);
  check("좋아요! → 사진 모음. 나들이로 돌아가 '사진 보기'를 눌러도 새로 안 찍고 사진 모음", a1 === "#/album" && label2 === "🖼️ 사진 보기" && (await hash()) === "#/album" && (await stored()).photoList.length === 1, JSON.stringify({ a1, label2 }));
  await click("#restart", 300);
  await click(".celebrate .modal-btns button", 900);
  const reset = await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('berryland-now')); return { hash: location.hash, stage: g.stage, berries: g.berries, shown: +document.querySelector('#berries')?.textContent, owned: g.owned.length, cart: g.cart.length, photos: g.photoList.length, lap: g.lap }; })()`);
  check("처음으로 → 네 → 이야기 없이 바로 백화점, 딸기 100개 (산 옷·바구니·사진 없음)", reset.hash === "#/shop" && reset.stage === "shop" && reset.berries === 100 && reset.shown === 100 && reset.owned === 0 && reset.cart === 0 && reset.photos === 0 && reset.lap === 1, JSON.stringify(reset));
  const fresh3 = await evaluate(`({ title: document.querySelector('.celebrate h2')?.textContent, on: document.querySelector('.tab[aria-selected="true"]').dataset.tab })`);
  check("새 놀이도 선물 칸부터, '가족 선물부터 골라 볼까요?'", fresh3.title === "가족 선물부터 골라 볼까요?" && fresh3.on === "gift", JSON.stringify(fresh3));
  await shot("flow_restart_shop");

  // ───────── 3) 디자인 견본 화면의 부품과 조작 (노트북 크기) ─────────
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await go("#/guide/yellow", 1000);
  const themeInk = await evaluate(`(() => { const b = document.querySelector('.guide-row .big-btn'); const cs = getComputedStyle(b);
    return { bg: cs.backgroundColor, ink: cs.color, kicker: getComputedStyle(document.querySelector('.slide-kicker')).color }; })()`);
  check("견본(노랑): 큰 버튼은 노랑 바탕 + 진한 글씨, 작은 제목은 진한 노랑 글씨", themeInk.bg === "rgb(253, 216, 53)" && themeInk.ink === "rgb(35, 50, 74)"
    && themeInk.kicker === "rgb(161, 124, 0)", JSON.stringify(themeInk));
  await go("#/guide/red", 800);
  const red = await evaluate(`getComputedStyle(document.querySelector('.guide-row .big-btn')).color`);
  check("견본(빨강): 큰 버튼 글씨는 흰색", red === "rgb(255, 255, 255)", red);

  const state = () => evaluate(`({ on: [...document.querySelectorAll('.dot')].findIndex((d) => d.classList.contains('on')),
    prev: document.querySelector('.slide-nav .prev').disabled, next: document.querySelector('.slide-nav .next').disabled,
    navTop: Math.round(document.querySelector('.slide-nav .next').getBoundingClientRect().top + scrollY) })`);
  const g0 = await state();
  await evaluate(`document.querySelector('.slide-nav .next').click(); true`);
  await sleep(200);
  const g1 = await state();
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); true`);
  await sleep(200);
  const g2 = await state();
  await evaluate(`document.querySelectorAll('.dot')[0].click(); true`);
  await sleep(200);
  const g3 = await state();
  check("견본 넘기기: ▶ · → 키 · 점으로 넘김", g0.on === 0 && g1.on === 1 && g2.on === 2 && g3.on === 0, [g0, g1, g2, g3].map((s) => s.on).join("→"));
  check("견본 넘기기: 처음엔 ◀, 끝에선 ▶ 흐려짐", g0.prev && !g0.next && g2.next && !g2.prev);
  check("견본 넘기기: ◀ ▶ 버튼 위치가 흔들리지 않음 (카드 높이 고정)", Math.max(g0.navTop, g1.navTop, g2.navTop) - Math.min(g0.navTop, g1.navTop, g2.navTop) <= 1,
    [g0, g1, g2].map((s) => s.navTop).join(", "));

  const c0 = await evaluate(`SiteSound.played()`);
  await evaluate(`document.querySelector('.small-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); true`);
  const c1 = await evaluate(`SiteSound.played()`);
  check("효과음: 버튼을 누르면 딸깍", c1 === c0 + 1, `${c0} → ${c1}`);
  await evaluate(`document.querySelectorAll('.dot')[2].click(); true`);
  await sleep(200);
  await evaluate(`document.querySelector('#guide-celebrate').click(); true`);
  await sleep(700);
  const party = await evaluate(`({ box: !!document.querySelector('.celebrate .celebrate-box .medal-big'), confetti: document.querySelectorAll('.confetti').length, played: SiteSound.played() })`);
  check("축하 창: 메달 + 폭죽 + 박수", party.box && party.confetti > 0 && party.played === c1 + 1, JSON.stringify(party));
  await evaluate(`document.querySelector('.celebrate .big-btn').click(); true`);
  await sleep(200);
  check("축하 창: 버튼으로 닫힘", (await evaluate(`document.querySelectorAll('.celebrate').length`)) === 0);
  await evaluate(`location.hash = '#/'; true`);
  await sleep(400);
  check("🏠 처음부터 다시보기 · 제목", (await evaluate(`document.querySelector('#home-btn').textContent.trim() + '|' + document.title`)).startsWith("🏠처음부터 다시보기|정연이의 딸기나라"));
  check("오류 없음", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) {
  results.push("ERROR " + e.stack);
} finally {
  console.log(results.join("\n"));
  const fail = results.filter((r) => !r.startsWith("PASS")).length;
  console.log(`\n${results.length - fail} / ${results.length} 통과`);
  try { if (ws) await Promise.race([send("Browser.close"), sleep(2000)]); ws?.close(); } catch { /* 무시 */ } // 브라우저까지 닫아 남지 않게
  edge.kill();
  await sleep(800);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* 무시 */ }
}
