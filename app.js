const DEFAULT_CENTER = { lat: 37.5801, lng: 126.9228 };
const state = { map: null, cafes: [], overlays: [], activeFilter: 'all', selectedId: null };
const $ = (selector) => document.querySelector(selector);

function markerElement(cafe) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'custom-marker';
  marker.setAttribute('aria-label', `${cafe.name} 상세 보기`);
  marker.innerHTML = `<span class="pin-body"><span>☕</span></span><span class="marker-label">${cafe.name}</span>`;
  marker.addEventListener('click', (event) => {
    event.stopPropagation();
    openCafe(cafe);
  });
  return marker;
}

function createOverlays() {
  state.overlays.forEach(({ overlay }) => overlay.setMap(null));
  state.overlays = state.cafes.map((cafe) => {
    const element = markerElement(cafe);
    const overlay = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(cafe.lat, cafe.lng),
      content: element,
      yAnchor: 1.15,
      zIndex: 3
    });
    return { cafe, overlay, element };
  });
  applyFilter();
}

function matchesFilter(cafe) {
  return state.activeFilter === 'all' || Boolean(cafe[state.activeFilter]);
}

function applyFilter() {
  const visible = state.overlays.filter(({ cafe, overlay }) => {
    const show = matchesFilter(cafe);
    overlay.setMap(show ? state.map : null);
    return show;
  });
  $('#resultCount').textContent = `조건에 맞는 카페 ${visible.length}곳`;
  if (state.selectedId && !visible.some(({ cafe }) => cafe.id === state.selectedId)) closeSheet();
}

function scoreLabel(score) {
  if (score >= 4.5) return '오래 있어도 편안해요';
  if (score >= 4) return '작업하기 편안해요';
  return '붐비는 시간은 확인해요';
}

function openCafe(cafe) {
  state.selectedId = cafe.id;
  state.overlays.forEach(({ cafe: item, element }) => element.classList.toggle('selected', item.id === cafe.id));
  $('#cafeName').textContent = cafe.name;
  $('#cafeAddress').textContent = cafe.address;
  $('#scoreNumber').textContent = cafe.vibe_score.toFixed(1);
  const full = Math.floor(cafe.vibe_score);
  $('#vibeStars').textContent = '★'.repeat(full) + '☆'.repeat(5 - full);
  $('#vibeText').textContent = scoreLabel(cafe.vibe_score);
  $('#cafeDescription').textContent = cafe.description;
  const features = [
    ['⚡', '콘센트', cafe.has_outlet],
    ['▦', '4인석', cafe.four_seat_available],
    ['☕', '장시간 작업', cafe.comfortable_stay],
    ['📶', '와이파이', cafe.wifi],
    ['🚻', `화장실 ${cafe.restroom || '미확인'}`, cafe.restroom === '내부']
  ];
  $('#featureGrid').innerHTML = features.map(([icon, label, on], index) => `<div class="feature ${on ? 'on' : ''}"><i>${icon}</i><span>${index === 4 ? label : `${label} ${on ? '있음' : '없음'}`}</span></div>`).join('');
  const sheet = $('#bottomSheet');
  sheet.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
  state.map.panTo(new kakao.maps.LatLng(cafe.lat, cafe.lng));
}

function closeSheet() {
  state.selectedId = null;
  state.overlays.forEach(({ element }) => element.classList.remove('selected'));
  $('#bottomSheet').classList.remove('open');
  $('#bottomSheet').setAttribute('aria-hidden', 'true');
}

function bindUI() {
  $('#filterChips').addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    state.activeFilter = chip.dataset.filter;
    document.querySelectorAll('.chip').forEach((item) => {
      const active = item === chip;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    applyFilter();
  });
  $('#closeSheet').addEventListener('click', closeSheet);
  $('#locationButton').addEventListener('click', () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => state.map.panTo(new kakao.maps.LatLng(coords.latitude, coords.longitude)),
      () => state.map.panTo(new kakao.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng)),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  });
}

async function init() {
  bindUI();
  if (!window.kakao?.maps) {
    $('#apiNotice').hidden = false;
    $('#resultCount').textContent = 'API 키를 확인해 주세요';
    return;
  }
  try {
    state.cafes = await fetch('./data.json').then((response) => {
      if (!response.ok) throw new Error('카페 데이터를 불러오지 못했습니다.');
      return response.json();
    });
    kakao.maps.load(() => {
      state.map = new kakao.maps.Map($('#map'), {
        center: new kakao.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
        level: 4
      });
      kakao.maps.event.addListener(state.map, 'click', closeSheet);
      createOverlays();
    });
  } catch (error) {
    $('#resultCount').textContent = error.message;
  }
}

init();
