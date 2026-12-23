# testlab

참여형 테스트를 모아두는 허브. `tests/` 의 설정 파일 하나가 테스트 하나입니다.

## 새 테스트 추가

1. `tests/<slug>.json` 을 추가합니다. 형식은 `tests/newyear-plan.json` 을 따릅니다.
2. `npm install` (처음 한 번) 후 `node build.mjs` 를 실행합니다.
3. `docs/` 에 페이지와 결과 카드 이미지가 생성됩니다. 커밋해서 올리면 배포됩니다.

`node build.mjs --no-img` 는 이미지를 건너뛰고 페이지만 다시 만듭니다. 이미지 생성에는 Playwright(Chromium)가 필요합니다.

## 구조

- `site.config.json`: 허브 이름과 주소. 도메인을 바꾸면 `url` 을 고치고 다시 빌드합니다.
- `src/`: 스타일과 스크립트 원본.
- `build.mjs`: 허브, 테스트, 유형별 결과 페이지, 공유용 이미지(미리보기·피드·스토리), 사이트맵을 만듭니다.
- `docs/`: 배포되는 결과물. 직접 고치지 않습니다.
