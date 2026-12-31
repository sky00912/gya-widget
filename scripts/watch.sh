#!/usr/bin/env bash
# 한 번 깨어나면 오늘 경기 결과가 나올 때까지 스스로 30분마다 확인한다. 깃허브 예약이 자주 빠지기 때문이다.
# 실행 한 번의 제한 시간(6시간)이 가까워지면 다음 실행을 직접 불러 이어 간다.
set -u
end=$((SECONDS + 19200))
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

save() {
  git diff --quiet && return 0
  git commit -qam "경기 결과 업데이트"
  git pull -q --rebase && git push -q && return 0
  git rebase --abort 2>/dev/null
  git fetch -q && git reset -q --hard origin/main # 그 사이 직접 넣은 값이 있으면 그 값을 따른다
  return 1
}

while true; do
  failed=0
  TZ=Asia/Seoul date "+%m-%d %H:%M 확인"
  git pull -q --rebase || failed=1
  node scripts/update.mjs || failed=1
  save || failed=1
  [ -n "${RESULT:-}" ] && break
  wait=$(node scripts/update.mjs --next)
  [ -z "$wait" ] && break
  left=$((end - SECONDS))
  if [ "$wait" -ge "$left" ]; then
    [ "$left" -gt 0 ] && sleep "$left"
    gh workflow run update.yml || failed=1
    break
  fi
  echo "$((wait / 60))분 뒤 다시 확인"
  sleep "$wait"
done
exit "$failed"
