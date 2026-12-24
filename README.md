# 짠박스 (jjanbox)

참여형 테스트를 모아두는 허브. `tests/` 의 설정 파일 하나가 테스트 하나입니다.

## 새 테스트 추가

1. `tests/<slug>/` 폴더를 만들고 `meta.json`(공통 설정: 색, 이모지, 답변별 결과 연결)과 언어별 글 파일(`ko.json`, `en.json`, `ja.json`)을 넣습니다. 형식은 `tests/newyear-plan/` 을 따릅니다. `ko.json` 은 필수이고, 없는 언어는 그 언어 페이지만 빠집니다.
2. `npm install` (처음 한 번) 후 `node build.mjs` 를 실행합니다.
3. `docs/` 에 페이지와 결과 카드 이미지가 생성됩니다. 커밋해서 올리면 배포됩니다.

`node build.mjs --no-img` 는 이미지를 건너뛰고 페이지만 다시 만듭니다. 이미지 생성에는 Playwright(Chromium)가 필요합니다.

## 구조

- `site.config.json`: 주소와 지원 언어. 도메인을 바꾸면 `url` 을 고치고 다시 빌드합니다. 언어를 늘리려면 `langs` 에 추가하고 `src/ui.json` 에 버튼 문구를 넣습니다.
- 주소 체계: 한국어는 `/<slug>/`, 그 외 언어는 `/<언어>/<slug>/`. 첫 방문자는 브라우저 언어에 맞는 페이지로 자동 이동하고(`src/lang.js`), 직접 고른 언어가 있으면 그것이 우선합니다. 검색 로봇과 링크 미리보기는 이동시키지 않습니다.
- `src/`: 스타일과 스크립트 원본.
- `build.mjs`: 허브, 테스트, 유형별 결과 페이지, 공유용 이미지(미리보기·피드·스토리), 사이트맵을 만듭니다.
- `docs/`: 배포되는 결과물. 직접 고치지 않습니다.

## 홍보물

`node reels.mjs reels/<파일>.json [출력 폴더]` 는 상황극, 대결 형식의 자극적인 영상을 효과음까지 넣어 만듭니다. 첫 화면에 바로 핵심 문구가 나와야 합니다.

`node promo.mjs <slug> [언어] [출력 폴더]` 가 세로 영상(1080x1920)과 캐러셀 표지를 만듭니다. 장면 구성은 `tests/<slug>/promo.<언어>.json` 에 있습니다. ffmpeg 가 필요하며, 결과물(`promo-out/`)은 저장소에 올리지 않습니다. 영상은 무음이라 올릴 때 앱에서 음악을 고릅니다.

## 콘텐츠 추가

- 테스트: `tests/<slug>/meta.json` + 언어별 `ko.json`, `en.json`, `ja.json`
- 계산기: `tools/<slug>/meta.json` + 언어별 JSON + `app.js` (공용 도구는 `src/tool.js`)
- 모든 콘텐츠에 `sources`(출처), `cite`(첫 화면 ※ 한 줄), `basis`(근거 설명), `guide`(해설)가 있어야 빌드됩니다. 실제로 반영한 자료만 적습니다.
- `rank` 는 첫 화면 순서입니다. `site.config.json` 에 `contact` 메일을 넣으면 문의 페이지가 생깁니다.
- 언어: `site.config.json` 의 `langs`, `src/ui.json`, `pages/*.json` 에 같은 언어 코드를 넣고 콘텐츠 폴더에 `<언어>.json` 을 추가합니다. 파일이 없는 언어에는 그 콘텐츠가 나오지 않습니다.
- 나라마다 내용이 달라지는 계산기(`tools/leave-2027`)는 언어 파일 안에 그 나라의 `holidays`, `sources` 를 따로 둡니다. 중국은 `workdays`(대체 근무일), 독일은 `regions`(주별 공휴일)도 씁니다.
- 추천 준비물: `tests/<slug>/gear.<언어>.json`. 상품에 제휴 `link` 를 넣으려면 `ad`(대가성 안내 문구)도 있어야 빌드됩니다.
- 답에 `"slow!"` 처럼 느낌표를 붙이면 그 답 하나로 결과가 정해집니다. `"strict": true` 는 가장 조심스러운 결과를 우선합니다.
- 여행 테스트처럼 질문이 같은 것은 `frames/<틀>/` 에 질문과 채점을 한 번만 두고, `meta.json` 에 `"frame": "<틀>"` 을 적습니다. 나라를 추가할 때는 결과 파일만 씁니다.
- `site.config.json` 의 `adsense` 를 넣으면 광고 코드와 `ads.txt` 가 생깁니다.
