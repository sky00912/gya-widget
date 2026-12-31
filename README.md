# 갸 이겼당가?

기아 경기 결과를 갸당이가 알려 주는 클로드 위젯과 웹페이지. 팬이 만든 계정입니다.

- 쓰는 법: https://sky00912.github.io/gya-widget/
- 위젯에는 클로드 유료 요금제(Pro · Max · Ultra)와 iOS 26.4 이상이 필요합니다. 웹페이지는 누구나 볼 수 있습니다.

## 관리하는 법

| 할 일 | 방법 |
|:---|:---|
| 결과를 직접 넣기 | Actions → 경기 결과 받기 → Run workflow 에 날짜와 결과(`4:2`, `rain`, `clear`)를 적는다. 점수는 기아 : 상대 순서 |
| 추가 편성 넣기 | `data/season.json` 의 `games` 에 한 줄을 더한다. `h` 는 홈 1 · 원정 0, `s` 는 시작 시각 |
| 다음 시즌 준비 | `data/season.json` 의 `prevEnd`, `open`, `games` 를 바꾼다 |
| 위젯 고치기 | `widget/widget.js` 를 고치고 `node scripts/build-prompt.mjs` 를 실행한다. 이미 만든 사람은 새 문구로 다시 만들어야 한다 |

일정을 먼저 보고, 경기 시작 시각이 지나면 30분마다 결과를 조회한다. 결과가 나오면 그 경기는 더 조회하지 않는다. 깃허브 예약은 자주 빠져서, 한 번 깨어난 실행이 경기가 끝날 때까지 스스로 이어서 확인한다. 시작 6시간 뒤까지 못 받으면 다음 날 낮 12시 전 실행에서 다시 본다.

`games` 의 `s` 는 시작 시각이다. `t` 가 함께 있으면 KBO 가 발표한 시각이고, 없으면 요일에 맞춘 예상 시각(평일 18:30, 토요일 17:00, 일요일 · 공휴일 14:00)이다. 시각이 바뀌면 `s` 를 고친다.

시험: `node --test scripts/update.test.mjs`

경기 결과 자료: [TheSportsDB](https://www.thesportsdb.com)
