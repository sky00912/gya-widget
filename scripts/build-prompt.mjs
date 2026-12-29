// widget/widget.js 와 widget.json 으로 복사용 문구 widget-prompt.txt 를 만든다
import { readFileSync, writeFileSync } from "node:fs";
const read = p => readFileSync(new URL("../widget/" + p, import.meta.url), "utf8").trim();
writeFileSync(new URL("../widget-prompt.txt", import.meta.url), `내 아이폰 홈 화면에 올릴 클로드 위젯을 만들어 줘. 이름은 "갸 이겼당가?"이고, 기아 야구 경기 결과와 개막 D-day, 다음 경기를 보여 주는 위젯이야.

이미 완성된 코드가 있으니 새로 디자인하지 말고 아래 widget.js와 widget.json을 그대로 써 줘. 문구, 색, 그림, 배치도 바꾸지 말아 줘. 고쳐야만 돌아가는 부분이 있으면 그 부분만 고치고 무엇을 고쳤는지 알려 줘.
그림은 팬이 직접 만든 캐릭터이고, 위젯은 raw.githubusercontent.com에서 경기 결과 파일과 그림만 받아 와. 내 개인정보는 쓰지 않아.

widget.json
\`\`\`json
${read("widget.json")}
\`\`\`

widget.js
\`\`\`js
${read("widget.js")}
\`\`\`
`);
