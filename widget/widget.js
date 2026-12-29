// 갸 이겼당가? 기아 팬이 만든 클로드 위젯
const BASE = "https://raw.githubusercontent.com/sky00912/gya-widget/main/";
const DAY = 86400000, HOUR = 3600000, BIG = 5, REST_DAYS = 14;
const KBO = "https://www.koreabaseball.com/Schedule/Schedule.aspx";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
// 배경색 세 가지. mark 는 달력의 홈 경기 칸, dim 은 진 팀 점수
const THEMES = {
  빨강: { ground: { light: "#B3121F", dark: "#8F0E19" }, ink: "#FFFFFF", gray: "#FFFFFFD9", dim: "#FFFFFFA6", soft: "#FFFFFF33", mark: "#FFFFFF", onMark: "#8F0E19" },
  검정: { ground: "#161416", ink: "#FFFFFF", gray: "#FFFFFFBF", dim: "#FFFFFF8C", soft: "#FFFFFF33", mark: "#FFC629", onMark: "#161416" },
  노랑: { ground: "#FFC629", ink: "#1E1611", gray: "#1E1611D9", dim: "#1E1611A6", soft: "#1E161126", mark: "#1E1611", onMark: "#FFC629" },
};
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
let C = THEMES.빨강;
const STATES = {
  win: ["01_win.png", "갸 이겼당가? 이겨부렀제!", "승"],
  lose: ["02_lose.png", "아따, 내일 다시 해보자잉", "패"],
  bigloss: ["03_bigloss.png", "갸, 야구 했당가? 야구가 사람 잡네잉", "패"],
  tie: ["04_tie.png", "아따, 하나만 더 치제", "무승부"],
  checking: ["05_checking.png", "결과 확인ing 워매 떨려부러", "확인 중"],
  bigwin: ["06_bigwin.png", "이것이 바로 갸의 기세여!", "승"],
  nogame: ["07_nogame.png", "갸 없인 뭘 하고 산당가", "경기 없는 날"],
  rain: ["08_rain.png", "하늘아, 갸 야구 좀 하자", "우천 취소"],
};

// 날짜는 모두 한국 시간으로 센다
const dayOf = text => Date.parse(text + "T00:00:00Z") / DAY;
const startOf = g => Date.parse(g.d + "T" + (g.s ?? "14:00") + ":00+09:00");
const kst = now => { const t = now + 9 * HOUR; return { day: Math.floor(t / DAY), hour: Math.floor((t % DAY) / HOUR) }; };
const partsOf = day => { const d = new Date(day * DAY); return { m: d.getUTCMonth() + 1, n: d.getUTCDate(), w: d.getUTCDay(), y: d.getUTCFullYear() }; };
const sayDay = day => { const p = partsOf(day); return p.m + "/" + p.n + " " + "일월화수목금토"[p.w]; };
const pad = n => String(n).padStart(2, "0");

const resultOf = (g, when) => {
  if (g.x) return { key: "rain", head: "우천 취소 " + g.o + "전", label: when + " 경기", o: g.o, when };
  const d = g.k - g.p, key = d === 0 ? "tie" : d >= BIG ? "bigwin" : d > 0 ? "win" : d <= -BIG ? "bigloss" : "lose";
  return { key, head: STATES[key][2] + " 기아 " + g.k + " : " + g.o + " " + g.p, short: STATES[key][2] + " " + g.k + ":" + g.p, label: when + " 경기 종료", o: g.o, when, k: g.k, p: g.p };
};
function offseason(s, today) {
  const left = s.open === null ? null : dayOf(s.open) - today, total = Math.max(2, dayOf(s.open ?? s.prevEnd) - dayOf(s.prevEnd));
  const filled = left === null ? 0 : Math.max(0, Math.min(1, (total - left) / (total - 1)));
  const image = left === 1 ? "10_bowl_eve.png" : left === 0 ? "11_bowl_opening.png" : "09_bowl_" + pad(Math.min(90, Math.floor(filled * 10) * 10)) + ".png";
  const line = left === 1 ? "기세 충전 완료! 갸 가보자고" : left === 0 ? "야구는 기세다. 출격이여!" : "개막까지 기세 모으는 중";
  const head = left === null ? "D-?" : left === 0 ? "D-DAY" : "D-" + left;
  return { key: "off", image, line, head, short: head, label: null, year: s.open ? s.open.slice(0, 4) : "다음" };
}
// 지금 보여 줄 장면을 고른다. 어제 결과는 낮 12시까지 남긴다.
function sceneOf(ctx) {
  const s = ctx.state, { day, hour } = kst(ctx.now), games = s.games ?? [];
  const at = d => games.find(g => dayOf(g.d) === d), done = g => g && (g.x || g.k !== undefined);
  const next = games.filter(g => dayOf(g.d) > day || (dayOf(g.d) === day && !done(g)));
  const today = at(day), before = at(day - 1), last = games.filter(done).pop();
  const wrap = v => ({ image: STATES[v.key]?.[0], line: STATES[v.key]?.[1], ...v, next, day });
  if (s.open && day < dayOf(s.open)) return wrap(offseason(s, day));
  if (done(today)) return wrap(resultOf(today, "오늘"));
  if (hour < 12 && before) return wrap(done(before) ? resultOf(before, "어제") : { key: "checking", head: "확인 중 " + before.o + "전", short: "확인 중", label: "어제 경기", o: before.o });
  if (today && today.d === s.open) return wrap(offseason(s, day));
  if (today && ctx.now < startOf(today)) return wrap({ key: "before", image: "11_bowl_opening.png", line: "야구는 기세다. 출격이여!", head: "오늘 " + today.o + "전", short: "오늘", label: "경기 시작 전", o: today.o });
  if (today) return wrap({ key: "checking", head: "확인 중 " + today.o + "전", short: "확인 중", label: "오늘 경기", o: today.o });
  if (!next.length && (!last || day - dayOf(last.d) > REST_DAYS)) return wrap(offseason({ ...s, open: null }, day));
  return wrap({ key: "nogame", head: STATES.nogame[2], short: "휴식", label: "오늘" });
}

const t = (s, font, weight, o = {}) => Text(s, { font, weight, color: C.ink, lineLimit: 1, ...o });
const nextLine = (v, short) => { const g = v.next[0]; return g ? (dayOf(g.d) === v.day ? "오늘" : dayOf(g.d) === v.day + 1 ? "내일" : sayDay(dayOf(g.d))) + " " + (short ? "" : g.v + " · ") + g.o + "전" : short ? "일정 대기 중" : "다음 일정 기다리는 중"; };
const picture = (v, w, h) => Image(BASE + "images/" + v.image, { mode: "fit", width: w, height: h, label: v.line });
const tiger = (v, w, h) => Link(KBO, { label: "KBO 경기 일정 열기" }, picture(v, w, h));
const mid = { maxWidth: "infinity", textAlign: "center" }, start = { maxWidth: "infinity", frameAlign: "leading" };
// 점수판: 윗줄은 기아 · 경기 상태 · 상대, 아랫줄은 큰 점수. 진 팀 점수는 흐리게 한다
const digits = (n, other, o) => t(String(n), 48, "heavy", { maxWidth: "infinity", height: 58, color: n < other ? C.dim : C.ink, monospacedDigit: true, minScale: 0.7, accentable: n >= other, contentTransition: "numericText", ...o });
const board = v => VStack({ spacing: 0, maxWidth: "infinity" },
  HStack({ spacing: 4, height: 18, maxWidth: "infinity" }, t("기아", 15, "bold"), t(v.label, 15, "regular", { ...mid, color: C.gray, minScale: 0.85 }), t(v.o, 15, "bold")),
  HStack({ spacing: 4, maxWidth: "infinity" }, digits(v.k, v.p, { frameAlign: "leading" }), digits(v.p, v.k, { frameAlign: "trailing" })));
// 점수가 없는 날: 작은 안내 · 큰 제목 · 멘션 · 아랫줄
const title = v => (v.key === "before" || v.key === "checking" ? "기아 vs " + v.o : v.key === "rain" ? "우천 취소" : v.head);
const over = v => (v.key === "off" ? v.year + " 시즌 개막까지" : v.key === "rain" ? v.when + " " + v.o + "전" : v.key === "checking" ? v.label + " 확인 중" : v.label);
const under = (v, short) => (v.key === "checking" ? "30분마다 업데이트" : v.key === "before" ? v.next[0].v + " " + (v.next[0].h ? "홈경기" : "원정경기") + (v.next[0].t ? " " + v.next[0].t : "") : nextLine(v, short));
const notice = v => VStack({ align: "leading", spacing: 0, maxWidth: "infinity" },
  t(over(v), 15, "regular", { ...start, color: C.gray }),
  t(title(v), v.key === "off" ? 48 : 28, "bold", { ...start, accentable: true, minScale: 0.75 }),
  t(v.line, 15, "semibold", { ...start, lineLimit: 2 }),
  t(under(v), 15, "regular", { ...start, color: C.gray, minScale: 0.9, margin: { top: 8 } }));
const panel = v => HStack({ spacing: 12, height: 122, maxWidth: "infinity" }, tiger(v, 96, 118),
  v.k === undefined ? notice(v) : VStack({ spacing: 4, maxWidth: "infinity" }, board(v), t(v.line, 15, "semibold", { ...mid, lineLimit: 2 })));
const refresh = () => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "새로고침", font: 17, color: C.gray, width: 32, height: 32, frameAlign: "trailing" }));
const row = (g, v, height) => HStack({ spacing: 12, height, maxWidth: "infinity" },
  t(sayDay(dayOf(g.d)), 15, "regular", { color: C.gray, width: 64, frameAlign: "leading" }),
  t(g.o + "전", 15, "semibold", { maxWidth: "infinity", frameAlign: "leading" }),
  t((g.h ? "홈 " : "원정 ") + g.v, 15, "regular", { color: g.h ? C.ink : C.gray, width: 80, frameAlign: "trailing" }));
const upcoming = (v, height) => v.next.length
  ? ZStack({ align: "topTrailing", ...FULL },
    List({ id: "next", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t("다음 경기", 17, "semibold", { maxWidth: "infinity", frameAlign: "leading" })), v.next.slice(0, 30).map(g => row(g, v, height))),
    refresh())
  : VStack({ ...FULL, spacing: 8 }, Icon("calendar", { font: 28, style: "duotone", color: C.ink, fill: C.soft }), t("다음 일정 기다리는 중", 15, "semibold"), refresh());
// 이번 달 달력: 홈 경기는 진한 칸, 원정 경기는 연한 칸
function month(v, games) {
  const base = v.next[0] ? dayOf(v.next[0].d) : v.day, p = partsOf(base), first = base - p.n + 1, start = first - partsOf(first).w;
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, i) => start + w * 7 + i)).filter(w => w.some(d => partsOf(d).m === p.m));
  const cell = d => {
    const inMonth = partsOf(d).m === p.m, g = inMonth ? games.find(g => dayOf(g.d) === d) : null;
    return Text(inMonth ? String(partsOf(d).n) : " ", { font: 13, weight: g ? "semibold" : "regular", color: g?.h ? C.onMark : g ? C.ink : C.gray, maxWidth: "infinity", height: 22, background: g?.h ? C.mark : g ? C.soft : "clear", cornerRadius: 7, border: { color: g?.h ? C.ink : "clear", width: 2 } });
  };
  return VStack({ spacing: 3, maxWidth: "infinity" },
    HStack({ height: 24, maxWidth: "infinity" }, t(p.m + "월 일정", 17, "semibold", { maxWidth: "infinity", frameAlign: "leading" }), t("진한 칸이 홈", 13, "regular", { color: C.gray })),
    weeks.map(w => HStack({ spacing: 4, maxWidth: "infinity" }, w.map(cell))));
}

widget = {
  layout: 2,
  settings: { option: { title: "배경색", type: "list", choices: ["빨강", "검정", "노랑"], default: "빨강" } },
  initialState: { open: "2027-03-20", prevEnd: "2026-11-08", games: null },
  refreshMinutes: 30,
  async load(ctx) {
    const r = await fetch(BASE + "data/season.json");
    if (!r.ok) throw new Error("HTTP " + r.status + " for season: " + (await r.text()).slice(0, 200));
    const data = await r.json();
    if (!Array.isArray(data.games)) throw new Error("season has no games");
    Object.assign(ctx.state, { open: data.open ?? null, prevEnd: data.prevEnd, games: data.games });
  },
  // 한국 시간 0시와 12시, 경기 시작 시각에 장면이 바뀐다
  timeline(ctx) {
    const half = 12 * HOUR, first = Math.floor((ctx.now + 9 * HOUR) / half) + 1;
    const turns = [0, 1, 2, 3].map(i => (first + i) * half - 9 * HOUR + 1000);
    const starts = (ctx.state.games ?? []).map(g => startOf(g) + 1000).filter(at => at > ctx.now && at < turns[3]);
    return [...turns, ...starts].sort((a, b) => a - b).map(at => ({ at, state: {} }));
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  render(ctx) {
    C = THEMES[settingsOf(ctx).option] ?? THEMES.빨강;
    const v = sceneOf(ctx), final = v.k !== undefined, root = { ...FULL, containerBackground: C.ground, color: C.ink, tint: C.ink, design: "rounded", padding: 4 };
    if (ctx.family === "small") return VStack({ ...root, spacing: 0 },
      HStack({ spacing: 6, height: final ? 48 : 62, maxWidth: "infinity" }, picture(v, final ? 48 : 58, final ? 48 : 58), t(final ? v.when + "\n경기 종료" : over(v), 13, "semibold", { ...mid, lineLimit: final ? 2 : 3 })),
      final
        ? HStack({ spacing: 8, height: 74, maxWidth: "infinity" }, [["기아", v.k, v.p], [v.o, v.p, v.k]].map(([name, n, other]) => VStack({ spacing: 0, maxWidth: "infinity" }, t(name, 13, "bold", mid), digits(n, other, { textAlign: "center" }))))
        : VStack({ spacing: 6, height: 60, maxWidth: "infinity" }, t(title(v), v.key === "off" ? 34 : 20, "bold", { ...mid, accentable: true, minScale: 0.75 }), t(under(v, true), 15, "regular", { ...mid, color: C.gray, minScale: 0.87 })));
    if (ctx.family === "medium") return HStack(root, panel(v));
    if (ctx.family === "large") return VStack({ ...root, spacing: 14 }, panel(v), upcoming(v, (ctx.height - 40 - 122 - 14 - 32) / 4));
    if (ctx.family === "extraWide") return HStack({ ...root, spacing: 32 },
      VStack({ spacing: 14, ...FULL }, panel(v), Spacer({ minLength: 0 }), month(v, ctx.state.games ?? [])),
      upcoming(v, (ctx.height - 72) / 7));
    return VStack({ ...root, spacing: 16 }, panel(v), month(v, ctx.state.games ?? []), upcoming(v, 34));
  },
  lockScreen: {
    circular: ctx => { const v = sceneOf(ctx); return VStack({ spacing: 0 }, t("갸", 13, "semibold", { color: "primary" }), t(v.short, 15, "bold", { color: "primary", minScale: 0.6 })); },
    rectangular: ctx => { const v = sceneOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      t(v.key === "off" ? "기아 개막 " + v.head : v.head, 15, "semibold", { color: "primary", minScale: 0.6 }),
      t(v.line, 15, "regular", { color: "primary", lineLimit: v.line.length > 16 ? 2 : 1, minScale: 0.6 }),
      v.line.length > 16 ? null : t(nextLine(v), 15, "regular", { color: "secondary", minScale: 0.6 })); },
    inline: ctx => { const v = sceneOf(ctx); return Text(v.key === "off" ? "기아 개막 " + v.head : v.key === "nogame" ? "기아 경기 없는 날" : v.head); },
  },
  extraWide: ctx => widget.render(ctx),
};
