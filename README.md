# 카공맵 MVP

노트북 작업과 공부하기 좋은 카페를 찾는 모바일 우선 카카오맵 웹 서비스입니다.

## 실행

1. Kakao Developers에서 앱을 만들고 카카오맵 사용 설정을 활성화합니다.
2. JavaScript 키 설정의 SDK 도메인에 실행할 도메인을 등록합니다.
3. `index.html`의 `appkey`에 해당 JavaScript 키를 적용합니다.
4. 정적 서버를 실행합니다.

```bash
python3 -m http.server 4180
```

`http://localhost:4180`에서 확인할 수 있습니다. `data.json`을 `fetch`하므로 HTML 파일을 직접 여는 대신 HTTP 서버가 필요합니다.

현재 카페 정보는 UI 테스트용 가상 데이터입니다. 실제 서비스에서는 직접 확인한 정보나 사용자 제보 데이터를 사용해야 합니다.
