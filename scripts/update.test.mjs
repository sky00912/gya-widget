import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyManual, dueGames, nextCheck, readEvent, searchPath, update, write } from "./update.mjs";

const text = readFileSync(new URL("../data/season.json", import.meta.url), "utf8");
const season = () => ({ prevEnd: "2026-11-08", open: "2027-03-20", checked: "2027-03-20", games: [{ d: "2027-03-25", o: "NC", h: 1, v: "광주", s: "18:30" }, { d: "2027-03-26", o: "두산", h: 0, v: "잠실", s: "18:30" }] });
const at = s => Date.parse(s + "+09:00");
const event = (day, home, away, hs, as, more) => ({ dateEvent: day, strTimestamp: day + "T09:30:00", idHomeTeam: home, idAwayTeam: away, intHomeScore: hs, intAwayScore: as, strStatus: "FT", strPostponed: "no", ...more });

test("일정 파일: 135경기, 날짜 중복 없음, 저장 모양 유지", () => {
  const s = JSON.parse(text);
  assert.equal(s.games.length, 135);
  assert.equal(new Set(s.games.map(g => g.d)).size, 135);
  assert.equal(s.games[0].d, s.open);
  assert.equal(write(s), text);
});
test("원정 경기는 상대 팀을 앞에 두고 조회하고 기아 점수를 앞에 둔다", async () => {
  const s = season(), asked = [];
  s.games[0].k = 1; s.games[0].p = 0;
  await update(s, at("2027-03-26T21:35"), async u => (asked.push(u), { event: [event("2027-03-26", "139822", "139824", "2", "7")] }));
  assert.equal(asked.length, 1);
  assert.match(asked[0], /searchevents\.php\?e=Doosan_Bears_vs_Kia_Tigers&d=2027-03-26&t=\d+$/);
  assert.deepEqual([s.games[1].k, s.games[1].p], [7, 2]);
});
test("모든 경기의 조회 주소에 팀 이름이 들어 있다", () => {
  for (const g of JSON.parse(text).games) assert.match(searchPath(g), /^searchevents\.php\?e=[A-Za-z_]+_vs_[A-Za-z_]+&d=2027-\d\d-\d\d$/);
  assert.ok(JSON.parse(text).games.every(g => !searchPath(g).includes("undefined")));
});
test("30분마다 다른 주소로 물어 예전 답을 다시 받지 않는다", async () => {
  const s = season(), asked = []; s.games.shift();
  for (const time of ["19:07", "19:37", "20:07"]) await update(s, at("2027-03-26T" + time), async u => (asked.push(u), { event: null }));
  assert.equal(new Set(asked).size, 3);
});
test("어제 결과를 오늘 결과로 쓰지 않는다", () => {
  assert.equal(readEvent([event("2027-03-25", "139822", "139824", "2", "7")], season().games[1]), null);
});
test("점수가 비었으면 결과가 아니다. 0점은 결과다", () => {
  const g = season().games[0];
  assert.equal(readEvent([event(g.d, "139824", "139819", null, null)], g), null);
  assert.deepEqual(readEvent([event(g.d, "139824", "139819", "0", "0")], g), { k: 0, p: 0 });
});
test("취소 경기는 늦은 시각에만 추가 조회한다", async () => {
  const s = season(); s.games.shift();
  assert.equal(await update(s, at("2027-03-26T22:35"), async () => ({ event: null, events: null })), 1);
  const calls = await update(s, at("2027-03-26T23:35"), async u => u.includes("eventsday") ? { events: [event("2027-03-26", "139822", "139824", null, null, { strStatus: "POST", strPostponed: "yes" })] } : { event: null });
  assert.equal(calls, 2);
  assert.equal(s.games[0].x, "rain");
});
test("결과가 있으면 다시 조회하지 않는다. 경기 없는 날도 조회하지 않는다", async () => {
  const s = season(); s.games.forEach(g => { g.k = 1; g.p = 1; });
  const no = async () => assert.fail("조회하면 안 됨");
  assert.equal(await update(s, at("2027-03-26T22:00"), no), 0);
  assert.equal(await update(season(), at("2027-02-01T22:00"), no), 0);
});
test("경기 시작 전에는 조회하지 않고, 시작 뒤 30분마다 조회하다가 결과가 나오면 멈춘다", async () => {
  const s = season(); s.games.shift();
  const asked = [], end = at("2027-03-26T21:50");
  for (let now = at("2027-03-26T14:07"); now <= at("2027-03-27T00:37"); now += 30 * 60000)
    await update(s, now, async () => (asked.push(new Date(now + 9 * 36e5).toISOString().slice(11, 16)), { event: now > end ? [event("2027-03-26", "139822", "139824", "2", "7")] : [] }));
  assert.deepEqual(asked, ["18:37", "19:07", "19:37", "20:07", "20:37", "21:07", "21:37", "22:07"]);
  assert.equal(s.games[0].k, 7);
});
test("어제 결과가 빠졌으면 다음 날 낮 12시 전까지만 다시 본다", () => {
  const s = season(); s.games.pop();
  assert.equal(dueGames(s, at("2027-03-26T07:07")).length, 1);
  assert.equal(dueGames(s, at("2027-03-26T14:07")).length, 0);
});
test("모든 경기에 시작 시각이 있고, 자동 실행 시간대 안이다", () => {
  for (const g of JSON.parse(text).games) assert.ok(["14:00", "17:00", "18:00", "18:30"].includes(g.s), g.d);
});
test("직접 입력", () => {
  const s = season();
  applyManual(s, "2027-03-25", "4:2"); assert.deepEqual([s.games[0].k, s.games[0].p], [4, 2]);
  applyManual(s, "2027-03-25", "rain"); assert.deepEqual(s.games[0], { d: "2027-03-25", o: "NC", h: 1, v: "광주", s: "18:30", x: "rain" });
  assert.throws(() => applyManual(s, "2027-03-25", "이김"));
  assert.throws(() => applyManual(s, "2027-01-01", "4:2"));
});
test("다음 확인: 경기 시작 30분 뒤부터 30분마다, 결과가 나오거나 6시간이 지나면 끝", () => {
  const s = season(); s.games.shift();
  const min = t => { const n = nextCheck(s, at(t)); return n === null ? null : n / 60; };
  assert.equal(min("2027-03-26T08:00"), null);
  assert.equal(min("2027-03-26T11:30"), 450);
  assert.equal(min("2027-03-26T18:30"), 30);
  assert.equal(min("2027-03-26T18:59"), 1);
  assert.equal(min("2027-03-26T19:00"), 30);
  assert.equal(min("2027-03-26T21:10"), 20);
  assert.equal(min("2027-03-27T00:29"), 1);
  assert.equal(min("2027-03-27T00:30"), null);
  s.games[0].x = "rain";
  assert.equal(min("2027-03-26T19:00"), null);
});
test("14일마다 확인 날짜를 남긴다", async () => {
  const s = season(); s.games = [];
  await update(s, at("2027-04-02T09:00")); assert.equal(s.checked, "2027-03-20");
  await update(s, at("2027-04-03T09:00")); assert.equal(s.checked, "2027-04-03");
});
