// 기아 경기 결과 수집기. watch.sh 가 30분마다 부른다. data/season.json 의 일정을 먼저 보고,
// 경기가 시작된 뒤에만 결과를 조회한다. 결과가 채워지면 그 경기는 더 조회하지 않는다.
// 경기마다 팀 이름과 날짜로 1번, 결과가 없고 늦은 시각이면 그날 경기 목록으로 1번 더 조회한다.
// 팀별 최근 경기(eventslast)는 며칠 늦게 바뀌어서 쓰지 않는다.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://www.thesportsdb.com/api/v1/json/123";
const TEAMS = { KIA: "139824", NC: "139819", LG: "139820", 롯데: "139821", 두산: "139822", 키움: "139823", 삼성: "139825", 한화: "139826", KT: "139827", SSG: "139828" };
const NAMES = { KIA: "Kia_Tigers", NC: "NC_Dinos", LG: "LG_Twins", 롯데: "Lotte_Giants", 두산: "Doosan_Bears", 키움: "Kiwoom_Heroes", 삼성: "Samsung_Lions", 한화: "Hanwha_Eagles", KT: "KT_Wiz", SSG: "SSG_Landers" };
const CANCELLED = ["PST", "POST", "POSTPONED", "CANC", "CANCELLED", "ABD"];

export const kst = ms => new Date(ms + 9 * 3600e3).toISOString();
const isScore = v => v !== null && v !== undefined && /^\d+$/.test(String(v));
const dayOf = e => (e.strTimestamp ? kst(Date.parse(e.strTimestamp + "Z")).slice(0, 10) : e.dateEvent);

// 조회할 경기: 시작 시각이 지난 오늘 경기, 낮 12시 전까지는 결과가 빠진 어제 경기
export function dueGames(season, now) {
  const clock = kst(now), today = clock.slice(0, 10), time = clock.slice(11, 16), yesterday = kst(now - 864e5).slice(0, 10);
  return season.games.filter(g => g.k === undefined && !g.x && ((g.d === today && time >= g.s) || (g.d === yesterday && time < "12:00")));
}

// 다음에 확인할 때까지 남은 초. 10시간 안에 시작하거나 시작한 지 6시간이 안 된 경기만 기다린다. 없으면 null
export function nextCheck(season, now) {
  const half = 30 * 60e3, times = season.games.filter(g => g.k === undefined && !g.x).map(g => Date.parse(`${g.d}T${g.s}:00+09:00`))
    .filter(start => start - now <= 10 * 3600e3 && now - start < 6 * 3600e3)
    .map(start => start + half * Math.max(1, Math.floor((now - start) / half) + 1));
  return times.length ? Math.ceil((Math.min(...times) - now) / 1000) : null;
}

export const searchPath = g => `searchevents.php?e=${(g.h ? ["KIA", g.o] : [g.o, "KIA"]).map(t => NAMES[t]).join("_vs_")}&d=${g.d}`;

// 날짜 · 홈팀 · 원정팀이 모두 맞는 경기만 인정한다. 점수가 숫자가 아니면 결과로 보지 않는다.
export function readEvent(events, game) {
  const home = game.h ? TEAMS.KIA : TEAMS[game.o], away = game.h ? TEAMS[game.o] : TEAMS.KIA;
  const e = (events ?? []).find(e => String(e.idHomeTeam) === home && String(e.idAwayTeam) === away && dayOf(e) === game.d);
  if (!e) return null;
  const status = String(e.strStatus ?? "").toUpperCase();
  if (String(e.strPostponed ?? "").toLowerCase() === "yes" || CANCELLED.includes(status)) return { x: "rain" };
  if (status !== "FT" || !isScore(e.intHomeScore) || !isScore(e.intAwayScore)) return null;
  const [h, a] = [Number(e.intHomeScore), Number(e.intAwayScore)];
  return game.h ? { k: h, p: a } : { k: a, p: h };
}

// 사람이 직접 넣는 값: "4:2" (기아:상대) · "rain" · "clear"
export function applyManual(season, date, value) {
  const game = season.games.find(g => g.d === date);
  if (!game) throw new Error(`${date} 에는 기아 경기가 없습니다`);
  const score = /^(\d{1,2}):(\d{1,2})$/.exec(value);
  if (!score && value !== "rain" && value !== "clear") throw new Error('결과는 "4:2", "rain", "clear" 중 하나로 적어 주세요');
  delete game.k; delete game.p; delete game.x;
  if (score) Object.assign(game, { k: Number(score[1]), p: Number(score[2]) });
  if (value === "rain") game.x = "rain";
}

export async function update(season, now, getJson) {
  const today = kst(now).slice(0, 10), hour = Number(kst(now).slice(11, 13));
  let calls = 0;
  for (const game of dueGames(season, now)) {
    // 같은 주소는 4시간 동안 예전 답이 돌아온다. 조회 시각을 붙여 새 답을 받는다.
    const ask = async path => { calls++; return getJson(`${API}/${path}&t=${Math.floor(now / 1000)}`); };
    let found = readEvent((await ask(searchPath(game))).event, game);
    if (!found && (game.d !== today || hour >= 23)) found = readEvent((await ask(`eventsday.php?d=${game.d}&l=4830`)).events, game);
    if (found) Object.assign(game, found);
    console.log(game.d, game.o, found ? JSON.stringify(found) : "아직 결과 없음");
  }
  // 60일 동안 변경이 없으면 깃허브가 예약 실행을 끈다. 한 달에 두 번 확인 날짜를 남겨 막는다.
  if (Date.parse(today) - Date.parse(season.checked) >= 14 * 864e5) season.checked = today;
  return calls;
}

export const write = s => `{\n  "prevEnd": "${s.prevEnd}",\n  "open": "${s.open}",\n  "checked": "${s.checked}",\n  "games": [\n${s.games.map(g => "    " + JSON.stringify(g)).join(",\n")}\n  ]\n}\n`;

async function fetchJson(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      if (i === 1) throw e;
      await new Promise(r => setTimeout(r, 30000));
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL("../data/season.json", import.meta.url), before = readFileSync(file, "utf8"), season = JSON.parse(before);
  if (process.argv[2] === "--next") { console.log(nextCheck(season, Date.now()) ?? ""); process.exit(); }
  if (process.env.RESULT) applyManual(season, process.env.DATE, process.env.RESULT.trim());
  else console.log("조회", await update(season, Date.now(), fetchJson), "번");
  const after = write(season);
  if (after !== before) writeFileSync(file, after);
  console.log(after !== before ? "저장함" : "바뀐 내용 없음");
}
