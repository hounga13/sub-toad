# 구독 두꺼비 (Gudok Dukkeobi)

> 콩쥐팥쥐 민화 속 **밑 빠진 독을 야무지게 막아주는 두꺼비**처럼, 매달 새어 나가는 구독료를 막고 매일 최신 요금제·할인 혜택·공식 링크·자연스러운 홍보 초안을 관리해 주는 서버리스 웹 대시보드입니다.

**GitHub Pages + GitHub Actions** 기반으로 별도의 상시 백엔드 서버나 DB 유지 비용 없이 매일 오전 07:00 KST에 자동 갱신 및 재배포됩니다.

---

## 1. 전체 소프트웨어 아키텍처

```text
[외부 소스: 실시간 환율 API · 큐레이션/원격 피드 · 공식 URL HTTP 상태]
        │
        ▼ (매일 07:00 KST GitHub Actions 크론 실행)
[1. Daily Ingestion & Diff Worker] ──▶ [Git 버전 관리 JSON 스토어 (data/*.json)]
        │                                    ▲       │
        │ (가격 변동 · 신규 할인 · 만료 임박)   │       │ (정적 빌드 시 로드)
        ▼                                    │       ▼
[2. Content Generator (팩트 기반 템플릿)] ───┘  [3. Next.js 정적 대시보드 (GitHub Pages)]
        │
        ▼ (블로그 · X · 스레드 초안 큐 / 가드레일 검증)
[4. Publisher Adapters (Blog Webhook / X v2 / Threads Graph API)]
```

### 저장소 구조
- `packages/shared`: Zod 데이터 스키마, 환율/월간 환산/연간 절감액/할인 체감가 계산기, 과장·할루시네이션 방지 가드레일, 안전한 외부 링크 유틸리티
- `jobs/pipeline`: 환율/카탈로그 커넥터(실패 시 기존 정상 데이터 보존 Fallback), 링크 유효성 검사기, 스냅샷 Diff 엔진, 팩트 기반 블로그·X·스레드 템플릿 생성기, 채널별 발행 어댑터
- `apps/web`: Next.js 15 (`output: 'export'`) + Tailwind CSS v4 정적 웹 대시보드, 서비스별 비교/체감가 계산기, 콘텐츠 스튜디오
- `data/`: `catalog.json`, `fx-rates.json`, `changes.json`, `batches.json`, `promo-queue.json`, `snapshots/`
- `.github/workflows/`: 매일 07:00 KST 자동 갱신·커밋·Pages 재배포 워크플로

---

## 2. 주요 기능

1. **구독 서비스 가격 조회 및 비교**
   - OTT, 음악, AI/생산성, 클라우드, 멤버십, 생활/도서 **12종 핵심 서비스** 요금제(KRW/USD, 월간/연간, 공유/패밀리 여부) 제공
   - 카테고리 필터, 검색, 월간 환산가·최대 할인 체감가·연간 절감액 정렬, 공유 1인당 요금 계산, 서비스별 할인 시뮬레이터
2. **실전 구독 할인 정보 및 안전한 링크 관리**
   - 통신사 결합, 카드 할인, 학생, 가족/공유, 연간 결제, 프로모션 조건과 유의사항 구조화
   - 일일 HTTP 상태 점검(`OK` / `EXPIRING` / `BROKEN`) 및 만료 임박/이상 링크 클릭 시 네이티브 확인 모달(`dialog`) 제공
3. **일일 자동 갱신 & 폴백 보존 정책**
   - 환율 API나 외부 피드 수집이 실패해도 기존 정상 데이터를 100% 보존하고 `batches.json` 관측 로그에 기록
4. **콘텐츠 스튜디오 (블로그 · X · 스레드)**
   - 외부 LLM 없이도 사실(`facts`) 데이터에만 근거한 담백한 정보성 글 자동 생성
   - 과장 금칙어 및 숫자 교차검증 가드레일 적용
   - 기본 `DRAFT`(검수 후 복사/다운로드/승인) 모드와 조건부 `AUTO_PUBLISH` 모두 지원

---

## 3. 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 초기 시드 데이터 생성 (data/*.json)
npm run seed

# 3. 단위 테스트 및 타입체크
npm test
npm run typecheck

# 4. 일일 갱신 파이프라인 수동 실행 (링크 체크 생략 옵션)
npm run pipeline:daily -- --skip-link-check

# 5. 로컬 개발 서버 실행
npm run dev
```

---

## 4. GitHub Pages & Actions 자동화 설정 방법

1. GitHub 저장소의 **Settings → Pages → Build and deployment → Source**를 **`GitHub Actions`**로 선택합니다.
2. **Settings → Actions → General → Workflow permissions**에서 **`Read and write permissions`**를 활성화합니다(일일 갱신된 `data/*.json` 자동 커밋용).
3. 자동 발행을 연동하려면 **Settings → Secrets and variables → Actions**에 필요한 키를 등록합니다(미등록 시에도 대시보드와 `DRAFT` 초안 생성은 정상 동작합니다).

| 환경변수 / Secret | 설명 | 필수 여부 |
| :--- | :--- | :---: |
| `PUBLISH_MODE` (Variable) | `DRAFT`(기본값) 또는 `AUTO_PUBLISH` | 선택 |
| `AUTO_PUBLISH_MIN_EVENTS` (Variable) | 자동 발행 최소 변경 이벤트 수 (기본 `1`) | 선택 |
| `EXTERNAL_CATALOG_FEED_URL` (Secret) | 외부 구독 카탈로그 JSON 피드 URL | 선택 |
| `BLOG_WEBHOOK_URL` / `BLOG_WEBHOOK_TOKEN` | 블로그 Webhook 수신 엔드포인트 및 Bearer 토큰 | 선택 |
| `X_API_ACCESS_TOKEN` | X API v2 OAuth 2.0 Bearer 토큰 | 선택 |
| `THREADS_USER_ID` / `THREADS_ACCESS_TOKEN` | Meta Threads Graph API 사용자 ID 및 토큰 | 선택 |
| `NEXT_PUBLIC_ADMIN_PASSCODE_HASH` (Variable) | 관리자 콘솔(`/admin/`) 패스코드 SHA-256 해시 (미설정 시 `toad-admin`) | 선택 |

---

## 5. 관리자 콘솔 (`/admin/`) 사용 안내

일반 방문자 대시보드에는 구독료·할인 꿀팁만 표시되며, 홍보글 검수·게시·삭제 및 일일 배치 로그는 푸터 우측 하단의 작은 **`관리`** 링크(`/admin/`)로 분리되어 있습니다.

1. **잠금 해제**: 기본 패스코드 `toad-admin`(또는 `NEXT_PUBLIC_ADMIN_PASSCODE_HASH`로 지정한 비밀번호)으로 잠금을 해제합니다.
2. **홍보글 제어**: 블로그·X·스레드 초안을 편집하거나 `APPROVED` / `PUBLISHED` / `DRAFT` 상태 전환 및 삭제를 수행할 수 있습니다.
3. **원격 반영 (GitHub PAT 연결)**: 관리자 콘솔 상단에 GitHub Fine-grained PAT(`Contents: Write`, `Actions: Write`)를 입력하면 브라우저 `sessionStorage`에만 유지되며, **`변경분 GitHub 커밋`**, **`승인글 발행 실행`**(`publish-approved.yml`), **`일일 갱신 실행`**(`daily-refresh.yml`)을 웹에서 직접 트리거할 수 있습니다.

---

## 6. 확장 가이드

- **신규 구독 서비스 / 할인 추가**: `jobs/pipeline/src/ingestion/curatedCatalogConnector.ts`의 서비스 배열에 추가하거나, `EXTERNAL_CATALOG_FEED_URL`로 동일 스키마 JSON을 연결하세요.
- **신규 SNS/블로그 채널 추가**: `jobs/pipeline/src/publishers/types.ts`의 `PublisherAdapter` 인터페이스를 구현한 뒤 `registry.ts`에 등록하세요.
- **LLM 생성기 연결**: `jobs/pipeline/src/content/types.ts`의 `ContentGenerator` 인터페이스를 구현하면 팩트 가드레일과 관리자 콘솔 UI를 그대로 유지한 채 LLM 생성기로 교체할 수 있습니다.
