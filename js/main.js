/* ============================================================
   網頁資料敘事｜D 捲動式（Scrollytelling）
   功能：文字段落捲到畫面上的觸發線時，切換對應的圖表
   使用瀏覽器原生的 Intersection Observer，不需要任何套件
   一般不需要修改這個檔案
   ============================================================ */
(function () {
  // 加上 .js：CSS 才會隱藏非目前的圖表（沒有 JS 時三張圖會依序顯示）
  document.documentElement.classList.add('js');

  // Datawrapper 自動高度：
  // 圖表載入或視窗寬度改變時，Datawrapper 會回傳圖表的實際高度，
  // 這裡把高度套用到 class="chart-frame--auto" 裡對應的 iframe。
  // 學生不需要另外貼 Datawrapper 內嵌程式碼裡的 <script>。
  window.addEventListener('message', function (event) {
    if (event.origin !== 'https://datawrapper.dwcdn.net') return;
    const heights = event.data && event.data['datawrapper-height'];
    if (!heights) return;

    document.querySelectorAll('.chart-frame--auto iframe').forEach(function (iframe) {
      if (iframe.contentWindow !== event.source) return;
      Object.keys(heights).forEach(function (id) {
        iframe.style.height = heights[id] + 'px';
      });
    });
  });

  const steps = Array.from(document.querySelectorAll('.step'));
  const slots = Array.from(document.querySelectorAll('.chart-slot'));
  const dots = Array.from(document.querySelectorAll('.progress-dot'));

  if (!steps.length || !slots.length) return;

  const mobileQuery = window.matchMedia('(max-width: 767px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let observer = null;

  // 切換到第 i 個步驟
  function activate(i) {
    if (i === current || i < 0) return;
    current = i;

    steps.forEach(function (step, k) {
      step.classList.toggle('is-active', k === i);
    });

    slots.forEach(function (slot, k) {
      const on = k === i;
      slot.classList.toggle('is-active', on);
      slot.setAttribute('aria-hidden', String(!on));
    });

    dots.forEach(function (dot, k) {
      const on = k === i;
      dot.classList.toggle('is-active', on);
      if (on) {
        dot.setAttribute('aria-current', 'step');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }

  // 建立捲動觀察
  // 觸發線：桌機在畫面 50% 高度；手機因為上方被圖表佔住，改在 70% 高度
  function setupObserver() {
    if (observer) observer.disconnect();

    const rootMargin = mobileQuery.matches
      ? '-70% 0px -30% 0px'
      : '-50% 0px -50% 0px';

    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          activate(steps.indexOf(entry.target));
        }
      });
    }, { rootMargin: rootMargin });

    steps.forEach(function (step) {
      observer.observe(step);
    });
  }

  // 點擊進度按鈕，捲到對應的段落
  dots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      const target = steps[Number(dot.dataset.target)];
      if (!target) return;
      target.scrollIntoView({
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
        block: mobileQuery.matches ? 'end' : 'center'
      });
    });
  });

  activate(0);
  setupObserver();

  // 視窗在手機與桌機寬度之間切換時，重新設定觸發線
  if (mobileQuery.addEventListener) {
    mobileQuery.addEventListener('change', setupObserver);
  } else {
    mobileQuery.addListener(setupObserver); // 舊版 Safari
  }
})();
