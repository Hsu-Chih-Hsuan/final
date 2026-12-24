/* ============================================================
   網頁資料敘事｜蜜蜂失蹤調查（Scrollytelling ＋ 蜜蜂視覺互動）
   功能：
   1. 捲動切換三張圖表與 Datawrapper 自動高度（保留原核心邏輯）
   2. Q1 自動生成 100 格標準錯位六角形蜂巢圖（精準呈現 27.3%）
   3. 桌機右側捲動飛行蜜蜂軌跡 ＋ 手機頂部飛行進度條
   4. 游標蜜蜂微跟隨 ＋ Canvas 平滑短虛線／花粉軌跡（滑入圖表與按鈕自動淡出）
   5. 結論區蜂巢重新亮起
   6. Q2 互動式季度對照圖（僅顯示損失群數、年份篩選、突顯各季平均、Hover／點擊詳情）
   ============================================================ */
(function () {
  document.documentElement.classList.add('js');

  const mobileQuery = window.matchMedia('(max-width: 767px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ------------------------------------------------------------
     1. Datawrapper 自動高度
     ------------------------------------------------------------ */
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

  /* ------------------------------------------------------------
     2. Q1：生成 100 格標準六角形蜂巢比例圖（27.3%）
     ------------------------------------------------------------ */
  function buildHexWaffle() {
    const svg = document.getElementById('hex-waffle');
    if (!svg) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const cols = 10;
    const rows = 10;
    const r = 10.2;
    const dx = Math.sqrt(3) * r + 3.4; // 水平間距
    const dy = 1.5 * r + 3.2;          // 垂直間距
    const startX = 16;
    const startY = 14;

    function hexPoints(cx, cy, radius) {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30); // 尖頂朝上六角形
        pts.push(
          (cx + radius * Math.cos(angle)).toFixed(1) +
            ',' +
            (cy + radius * Math.sin(angle)).toFixed(1)
        );
      }
      return pts.join(' ');
    }

    const group = document.createElementNS(svgNS, 'g');
    let index = 0;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = startX + col * dx + (row % 2 === 1 ? dx / 2 : 0);
        const cy = startY + row * dy;
        const poly = document.createElementNS(svgNS, 'polygon');

        poly.setAttribute('points', hexPoints(cx, cy, r));
        let cls = 'waffle-cell';
        if (index < 27) {
          cls += ' waffle-cell--active';
        } else if (index === 27) {
          // 第 28 格顯示 30% 填滿，精準對應 27.3%
          cls += ' waffle-cell--partial';
        }
        poly.setAttribute('class', cls);
        group.appendChild(poly);
        index++;
      }
    }

    svg.appendChild(group);
  }

  buildHexWaffle();

  /* ------------------------------------------------------------
     3. 捲動故事切換 ＋ 進度六角形狀態
     ------------------------------------------------------------ */
  const steps = Array.from(document.querySelectorAll('.step'));
  const slots = Array.from(document.querySelectorAll('.chart-slot'));
  const dots = Array.from(document.querySelectorAll('.progress-dot'));
  const pulseCells = Array.from(document.querySelectorAll('.pulse-hex'));

  let current = -1;
  let observer = null;

  // 若保留獨立 .pulse-hex：Q1 亮第 1 顆、Q2 亮第 2 顆、Q3 亮第 3 顆
  function updateColonyPulse(stepIndex) {
    pulseCells.forEach(function (cell, idx) {
      cell.classList.toggle('is-faded', idx !== stepIndex);
    });
  }

  function activate(i) {
    if (i === current || i < 0) return;
    current = i;

    document.body.dataset.stage = 'step-' + i;
    updateColonyPulse(i);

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

  function setupObserver() {
    if (!steps.length || !slots.length) return;
    if (observer) observer.disconnect();

    const rootMargin = mobileQuery.matches
      ? '-70% 0px -30% 0px'
      : '-50% 0px -50% 0px';

    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            activate(steps.indexOf(entry.target));
          }
        });
      },
      { rootMargin: rootMargin }
    );

    steps.forEach(function (step) {
      observer.observe(step);
    });
  }

  // 偵測進入「結論」區塊時，讓結論區蜂巢柔和亮起
  const conclusionSection = document.getElementById('conclusion');
  if (conclusionSection) {
    const conclusionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            document.body.dataset.stage = 'conclusion';
          }
        });
      },
      { threshold: 0.28 }
    );
    conclusionObserver.observe(conclusionSection);
  }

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

  if (steps.length && slots.length) {
    activate(0);
    setupObserver();
    if (mobileQuery.addEventListener) {
      mobileQuery.addEventListener('change', setupObserver);
    } else {
      mobileQuery.addListener(setupObserver);
    }
  }

  /* ------------------------------------------------------------
     4. 隨捲動飛行的蜜蜂軌跡（桌機右側曲線 ＋ 行動端頂部飛行條）
     ------------------------------------------------------------ */
  const flightPath = document.getElementById('scroll-flight-path');
  const flightProgress = document.getElementById('scroll-flight-progress');
  const flightBee = document.getElementById('scroll-flight-bee');
  const mobileBar = document.getElementById('mobile-flight-bar');
  const mobileDot = document.getElementById('mobile-flight-dot');

  let pathLength = 0;
  if (flightPath && flightProgress) {
    pathLength = flightPath.getTotalLength();
    flightProgress.style.strokeDasharray = pathLength;
    flightProgress.style.strokeDashoffset = pathLength;
  }

  function updateScrollFlight() {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));

    if (flightPath && flightProgress && flightBee && pathLength > 0) {
      const currentLen = pathLength * p;
      const pt = flightPath.getPointAtLength(currentLen);
      const nextPt = flightPath.getPointAtLength(Math.min(pathLength, currentLen + 1.5));
      const angle = (Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x) * 180) / Math.PI;

      flightProgress.style.strokeDashoffset = pathLength * (1 - p);
      flightBee.setAttribute(
        'transform',
        'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')'
      );
    }

    if (mobileBar && mobileDot) {
      const pct = (p * 100).toFixed(2) + '%';
      mobileBar.style.width = pct;
      mobileDot.style.left = pct;
    }
  }

  let scrollTicking = false;
  window.addEventListener(
    'scroll',
    function () {
      if (!scrollTicking) {
        window.requestAnimationFrame(function () {
          updateScrollFlight();
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    },
    { passive: true }
  );
  window.addEventListener('resize', updateScrollFlight);

  /* ------------------------------------------------------------
     5. 游標蜜蜂微跟隨 ＋ 平滑短虛線／花粉軌跡
     ------------------------------------------------------------ */
  function initCursorBee() {
    if (!finePointer.matches || reducedMotion.matches) return;

    const canvas = document.getElementById('bee-trail-canvas');
    const beeEl = document.getElementById('cursor-bee');
    if (!canvas || !beeEl) return;

    // ✏️ 可依喜好微調這 4 個數值
    const DASH_LEN = 3.5;      // 單段虛線長度（px，因圓頭端點視覺約 5px）
    const GAP_LEN = 8.5;       // 虛線之間的空白間距（px）
    const MAX_TRAIL_LEN = 120; // 尾巴最大總長度（px，越小越俐落）
    const TRAIL_LIFE = 360;    // 軌跡停留時間（ms，越小消失越快）
    const PERIOD = DASH_LEN + GAP_LEN;

    const ctx = canvas.getContext('2d');
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let targetX = -100;
    let targetY = -100;
    let beeX = -100;
    let beeY = -100;
    let beeAngle = 0;
    let initialized = false;
    let pointerInside = false;
    let isHidden = false;

    let lastRawX = -100;
    let lastRawY = -100;
    let worldLen = 0;

    const rawQueue = [];     // 原始控制點（最多保留 3 點用來計算曲線）
    const smoothPoints = []; // 已經過貝茲曲線平滑取樣的軌跡點
    const pollenDots = [];   // 細微金色花粉微粒

    // 滑鼠進入圖表、按鈕、連結時自動淡出蜜蜂與停止畫線
    const quietSelector = '.chart-frame, iframe, button, a';

    function setQuietState(hidden) {
      isHidden = hidden;
      beeEl.classList.toggle('is-hidden', hidden);
    }

    document.addEventListener('pointermove', function (e) {
      targetX = e.clientX + 20;
      targetY = e.clientY + 18;
      pointerInside = true;

      if (!initialized) {
        beeX = targetX;
        beeY = targetY;
        lastRawX = beeX;
        lastRawY = beeY;
        initialized = true;
        beeEl.classList.add('is-visible');
      }

      const overQuiet = Boolean(e.target && e.target.closest && e.target.closest(quietSelector));
      setQuietState(overQuiet);
    });

    document.querySelectorAll('.chart-frame').forEach(function (frame) {
      frame.addEventListener('mouseenter', function () {
        setQuietState(true);
      });
      frame.addEventListener('mouseleave', function () {
        setQuietState(false);
      });
    });

    document.addEventListener('mouseleave', function () {
      pointerInside = false;
      beeEl.classList.remove('is-visible');
    });

    document.addEventListener('mouseenter', function () {
      pointerInside = true;
      if (initialized) beeEl.classList.add('is-visible');
    });

    function lerpAngle(currentAngle, nextAngle, t) {
      const diff = ((nextAngle - currentAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return currentAngle + diff * t;
    }

    // 取出指定弧長區間 [segStart, segEnd] 的平滑子線段
    function extractSubPolyline(pts, segStart, segEnd) {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (b.len < segStart) continue;
        if (a.len > segEnd) break;

        const span = b.len - a.len;
        if (span <= 0) continue;

        if (out.length === 0) {
          const t0 = Math.max(0, Math.min(1, (segStart - a.len) / span));
          out.push({
            x: a.x + (b.x - a.x) * t0,
            y: a.y + (b.y - a.y) * t0
          });
        }

        if (b.len <= segEnd) {
          out.push({ x: b.x, y: b.y });
        } else {
          const t1 = Math.max(0, Math.min(1, (segEnd - a.len) / span));
          out.push({
            x: a.x + (b.x - a.x) * t1,
            y: a.y + (b.y - a.y) * t1
          });
          break;
        }
      }
      return out;
    }

    function getBornAtLen(pts, targetLen) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (targetLen >= a.len && targetLen <= b.len) {
          const span = b.len - a.len;
          const t = span > 0 ? (targetLen - a.len) / span : 0;
          return a.born + (b.born - a.born) * t;
        }
      }
      return pts[pts.length - 1].born;
    }

    function animate(now) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (initialized) {
        // 緩動微跟隨
        const dx = targetX - beeX;
        const dy = targetY - beeY;
        beeX += dx * 0.14;
        beeY += dy * 0.14;

        const speed = Math.hypot(dx, dy);
        if (speed > 0.5) {
          const desiredAngle = Math.atan2(dy, dx);
          beeAngle = lerpAngle(beeAngle, desiredAngle, 0.22);
        }

        // 懸停微幅上下晃動僅套用在蜜蜂外觀，不影響軌跡曲線平滑度
        const hoverY = Math.sin(now * 0.006) * 2;
        const deg = (beeAngle * 180) / Math.PI;
        beeEl.style.transform =
          'translate3d(' +
          beeX.toFixed(1) +
          'px, ' +
          (beeY + hoverY).toFixed(1) +
          'px, 0) rotate(' +
          deg.toFixed(1) +
          'deg)';

        // 記錄控制點並進行二次貝茲曲線平滑取樣
        if (isHidden || !pointerInside) {
          rawQueue.length = 0;
          lastRawX = beeX;
          lastRawY = beeY;
        } else if (rawQueue.length === 0) {
          rawQueue.push({ x: beeX, y: beeY, born: now });
          smoothPoints.push({
            x: beeX,
            y: beeY,
            len: worldLen,
            born: now,
            breakBefore: true
          });
          lastRawX = beeX;
          lastRawY = beeY;
        } else {
          const dist = Math.hypot(beeX - lastRawX, beeY - lastRawY);
          if (dist >= 5) {
            rawQueue.push({ x: beeX, y: beeY, born: now });
            lastRawX = beeX;
            lastRawY = beeY;

            // 偶爾灑出極細微花粉點
            if (Math.random() < 0.24) {
              pollenDots.push({
                x: beeX + (Math.random() - 0.5) * 5,
                y: beeY + (Math.random() - 0.5) * 5,
                vx: (Math.random() - 0.5) * 0.3,
                vy: 0.16 + Math.random() * 0.3,
                r: 1 + Math.random() * 0.9,
                born: now,
                life: 520
              });
            }

            if (rawQueue.length >= 3 && smoothPoints.length > 0) {
              const r1 = rawQueue[1];
              const r2 = rawQueue[2];
              const mStart = smoothPoints[smoothPoints.length - 1];
              const mEndX = (r1.x + r2.x) * 0.5;
              const mEndY = (r1.y + r2.y) * 0.5;

              const estLen =
                Math.hypot(r1.x - mStart.x, r1.y - mStart.y) +
                Math.hypot(mEndX - r1.x, mEndY - r1.y);
              const steps = Math.max(2, Math.ceil(estLen / 2));

              let prevX = mStart.x;
              let prevY = mStart.y;
              const startBorn = mStart.born;
              const endBorn = (r1.born + r2.born) * 0.5;

              for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const omt = 1 - t;
                const qx = omt * omt * mStart.x + 2 * omt * t * r1.x + t * t * mEndX;
                const qy = omt * omt * mStart.y + 2 * omt * t * r1.y + t * t * mEndY;
                const segLen = Math.hypot(qx - prevX, qy - prevY);
                if (segLen > 0) {
                  worldLen += segLen;
                  smoothPoints.push({
                    x: qx,
                    y: qy,
                    len: worldLen,
                    born: startBorn + (endBorn - startBorn) * t,
                    breakBefore: false
                  });
                  prevX = qx;
                  prevY = qy;
                }
              }
              rawQueue.shift();
            }
          }
        }
      }

      // 清理過期與超出最大長度的舊點
      while (smoothPoints.length > 0 && now - smoothPoints[0].born > TRAIL_LIFE) {
        smoothPoints.shift();
      }
      const latestLen = smoothPoints.length > 0 ? smoothPoints[smoothPoints.length - 1].len : 0;
      while (smoothPoints.length > 1 && latestLen - smoothPoints[0].len > MAX_TRAIL_LEN + 16) {
        smoothPoints.shift();
      }
      if (smoothPoints.length === 0) {
        rawQueue.length = 0;
      }

      // 依斷點（滑入圖表前後）分組繪製
      const strokes = [];
      let currentStroke = null;
      for (let i = 0; i < smoothPoints.length; i++) {
        const p = smoothPoints[i];
        if (p.breakBefore || !currentStroke) {
          currentStroke = [];
          strokes.push(currentStroke);
        }
        currentStroke.push(p);
      }

      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      strokes.forEach(function (stroke) {
        if (stroke.length < 2) return;
        const minLen = stroke[0].len;
        const maxLen = stroke[stroke.length - 1].len;
        const firstDash = Math.floor(minLen / PERIOD) * PERIOD;

        for (let d = firstDash; d < maxLen; d += PERIOD) {
          const segStart = Math.max(d, minLen);
          const segEnd = Math.min(d + DASH_LEN, maxLen);
          if (segEnd - segStart < 0.4) continue;

          const midLen = (segStart + segEnd) * 0.5;
          const midBorn = getBornAtLen(stroke, midLen);
          const ageRatio = Math.max(0, 1 - (now - midBorn) / TRAIL_LIFE);
          const lenRatio = Math.max(0, 1 - (latestLen - midLen) / MAX_TRAIL_LEN);
          const alpha = ageRatio * lenRatio * 0.62;
          if (alpha < 0.01) continue;

          const dashPts = extractSubPolyline(stroke, segStart, segEnd);
          if (dashPts.length < 2) continue;

          ctx.beginPath();
          ctx.moveTo(dashPts[0].x, dashPts[0].y);
          for (let k = 1; k < dashPts.length; k++) {
            ctx.lineTo(dashPts[k].x, dashPts[k].y);
          }
          ctx.strokeStyle = 'rgba(255, 191, 50, ' + alpha.toFixed(3) + ')';
          ctx.stroke();
        }
      });

      // 繪製漂散的花粉微粒
      for (let i = pollenDots.length - 1; i >= 0; i--) {
        const dot = pollenDots[i];
        const age = now - dot.born;
        if (age >= dot.life) {
          pollenDots.splice(i, 1);
          continue;
        }
        dot.x += dot.vx;
        dot.y += dot.vy;
        const alpha = (1 - age / dot.life) * 0.55;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 214, 102, ' + alpha.toFixed(3) + ')';
        ctx.fill();
      }

      window.requestAnimationFrame(animate);
    }

    window.requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------
     6. Q2 互動式季度對照圖（僅顯示損失群數，突顯各季平均）
     ------------------------------------------------------------ */
  function initQ2Chart() {
    const app = document.getElementById('q2-chart-app');
    const svg = document.getElementById('q2-svg');
    const wrap = document.getElementById('q2-chart-wrap');
    const tooltip = document.getElementById('q2-tooltip');
    const yearsEl = document.getElementById('q2-years');
    if (!app || !svg || !wrap || !tooltip || !yearsEl) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const QUARTERS = [
      { short: 'Q1', range: '1–3月', full: 'Q1｜1–3 月（冬末初春）', labelPos: 'top' },
      { short: 'Q2', range: '4–6月', full: 'Q2｜4–6 月（春末夏初）', labelPos: 'bottom' },
      { short: 'Q3', range: '7–9月', full: 'Q3｜7–9 月（夏末秋初）', labelPos: 'bottom' },
      { short: 'Q4', range: '10–12月', full: 'Q4｜10–12 月（秋冬之交）', labelPos: 'top' }
    ];

    // 各年度四季損失群數（來源：Q2 lost colonies，2019 Q2 為 NA）
    const Q2_RAW = [
      { year: 2015, q: [500020, 352860, 457100, 412380] },
      { year: 2016, q: [416100, 329820, 397290, 502350] },
      { year: 2017, q: [398650, 285590, 394810, 424860] },
      { year: 2018, q: [438030, 355270, 377120, 444730] },
      { year: 2019, q: [407700, null,   434700, 399510] },
      { year: 2020, q: [415110, 300990, 411490, 484920] },
      { year: 2021, q: [464640, 352280, 295660, 329110] },
      { year: 2022, q: [331480, 363570, 343880, 353910] },
      { year: 2023, q: [373880, 378190, 281720, 254520] },
      { year: 2024, q: [395310, 257430, 297340, 403270] },
      { year: 2025, q: [328500, 302100, 327840, 347100] }
    ];

    const YEAR_COLORS = {
      2025: '#ffbf32',
      2024: '#64b5f6',
      2023: '#f28482',
      2022: '#95d5b2',
      2021: '#c7a4ff',
      2020: '#4ecdc4',
      2019: '#f4a261',
      2018: '#ff99c8',
      2017: '#a9def9',
      2016: '#b8e986',
      2015: '#ff7b54'
    };

    const Y_MIN = 235000;
    const Y_MAX = 525000;
    const Y_TICKS = [250000, 300000, 350000, 400000, 450000, 500000];

    function fmtColonies(v) {
      return Math.round(v).toLocaleString('en-US') + ' 群';
    }

    function fmtWan(v) {
      return (v / 10000).toFixed(1) + '萬';
    }

    // 計算各季平均（2019 Q2 缺漏自動排除，Q2 以 10 年計算）
    const qAvg = [0, 0, 0, 0];
    const qCount = [0, 0, 0, 0];
    for (let qi = 0; qi < 4; qi++) {
      let sum = 0;
      let n = 0;
      Q2_RAW.forEach(function (row) {
        if (row.q[qi] !== null) {
          sum += row.q[qi];
          n++;
        }
      });
      qAvg[qi] = sum / n;
      qCount[qi] = n;
    }

    // 預設不勾選特定年度，直接突顯各季平均線（若想預設帶出 2025，改成 new Set([2025])）
    const selectedYears = new Set();
    let activeQuarter = null;

    // 產生 2025–2015 年度按鈕
    yearsEl.innerHTML = '';
    Q2_RAW.slice().reverse().forEach(function (row) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'q2-year-btn';
      btn.style.setProperty('--year-color', YEAR_COLORS[row.year]);
      btn.dataset.year = String(row.year);
      btn.innerHTML = '<span class="q2-year-dot" aria-hidden="true"></span>' + row.year;
      btn.addEventListener('click', function () {
        if (selectedYears.has(row.year)) {
          selectedYears.delete(row.year);
        } else {
          selectedYears.add(row.year);
        }
        btn.classList.toggle('is-active', selectedYears.has(row.year));
        render();
      });
      yearsEl.appendChild(btn);
    });

    function el(tag, attrs, text) {
      const node = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          node.setAttribute(k, String(attrs[k]));
        });
      }
      if (text !== undefined) node.textContent = text;
      return node;
    }

    // 依缺漏值（null）切段，避免 2019 Q2 錯誤連線
    function buildPathSegments(values, xAt, yAt) {
      const segs = [];
      let cur = [];
      for (let i = 0; i < values.length; i++) {
        if (values[i] === null || values[i] === undefined) {
          if (cur.length) {
            segs.push(cur);
            cur = [];
          }
        } else {
          cur.push({ x: xAt(i), y: yAt(values[i]), qi: i, v: values[i] });
        }
      }
      if (cur.length) segs.push(cur);
      return segs;
    }

    function hideTooltip() {
      activeQuarter = null;
      tooltip.hidden = true;
      updateHoverVisuals();
    }

    function updateHoverVisuals() {
      svg.querySelectorAll('.q2-hover-band').forEach(function (rect) {
        const qi = Number(rect.getAttribute('data-qi'));
        rect.setAttribute('opacity', activeQuarter === qi ? '1' : '0');
      });
      svg.querySelectorAll('.q2-dot').forEach(function (dot) {
        const qi = Number(dot.getAttribute('data-qi'));
        const baseR = Number(dot.getAttribute('data-r'));
        dot.setAttribute('r', activeQuarter === qi ? String(baseR + 2.2) : String(baseR));
      });
    }

    function showTooltip(qi, xPos, chartWidth) {
      activeQuarter = qi;
      const qInfo = QUARTERS[qi];
      const avgVal = qAvg[qi];

      let html = '<div class="q2-tt-title">' + qInfo.full + '</div>';

      const picked = Q2_RAW.filter(function (r) { return selectedYears.has(r.year); }).reverse();
      picked.forEach(function (row) {
        const val = row.q[qi];
        const color = YEAR_COLORS[row.year];
        if (val === null) {
          html +=
            '<div class="q2-tt-row">' +
            '<div class="q2-tt-head">' +
            '<span class="q2-tt-name"><span class="q2-tt-swatch" style="background:' + color + '"></span>' + row.year + '</span>' +
            '<span>資料缺漏 (NA)</span>' +
            '</div></div>';
          return;
        }
        const diff = val - avgVal;
        const diffCls = diff >= 0 ? 'q2-tt-up' : 'q2-tt-down';
        const diffNote =
          diff === 0
            ? '與季均持平'
            : (diff > 0 ? '高於季均 ' : '低於季均 ') + fmtColonies(Math.abs(diff));

        html +=
          '<div class="q2-tt-row">' +
          '<div class="q2-tt-head">' +
          '<span class="q2-tt-name"><span class="q2-tt-swatch" style="background:' + color + '"></span>' + row.year + '</span>' +
          '<strong>' + fmtColonies(val) + '</strong>' +
          '</div>' +
          '<div class="q2-tt-sub ' + diffCls + '">' + diffNote + '</div>' +
          '</div>';
      });

      if (picked.length) {
        html += '<div class="q2-tt-divider"></div>';
      }

      html +=
        '<div class="q2-tt-row"><div class="q2-tt-head">' +
        '<span class="q2-tt-name"><span class="q2-tt-swatch q2-tt-swatch--line" style="background:#f5efe6"></span>各季平均（' + qCount[qi] + '年）</span>' +
        '<strong>' + fmtColonies(avgVal) + '</strong>' +
        '</div></div>';

      if (qi === 1) {
        html += '<div class="q2-tt-sub" style="padding-left:0;margin-top:3px">※ 2019 Q2 缺漏，平均以 10 年計算</div>';
      }

      tooltip.innerHTML = html;
      tooltip.hidden = false;

      const placeLeft = qi >= 2 || xPos > chartWidth * 0.56;
      const tipW = tooltip.offsetWidth || 210;
      const leftPx = placeLeft ? Math.max(4, xPos - tipW - 14) : Math.min(chartWidth - tipW - 4, xPos + 14);
      tooltip.style.left = leftPx + 'px';
      tooltip.style.top = '10px';

      updateHoverVisuals();
    }

    function render() {
      const W = Math.max(280, Math.floor(wrap.clientWidth));
      const H = Math.max(220, Math.floor(wrap.clientHeight));
      const compact = W < 440;
      const pad = compact
        ? { top: 24, right: 16, bottom: 44, left: 42 }
        : { top: 26, right: 72, bottom: 48, left: 52 };
      const innerPadX = compact ? 16 : 22;
      const plotW = W - pad.left - pad.right;
      const plotH = H - pad.top - pad.bottom;

      const usableW = Math.max(120, plotW - innerPadX * 2);
      const xStep = usableW / 3;
      const xAt = function (qi) { return pad.left + innerPadX + qi * xStep; };
      const yAt = function (v) { return pad.top + ((Y_MAX - v) / (Y_MAX - Y_MIN)) * plotH; };
      const rightLabels = [];

      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.innerHTML = '';

      // 1. 水平格線與 Y 軸刻度
      Y_TICKS.forEach(function (t) {
        const y = yAt(t);
        svg.appendChild(el('line', {
          x1: pad.left, x2: pad.left + plotW, y1: y, y2: y,
          stroke: 'rgba(255, 240, 214, 0.08)', 'stroke-width': 1
        }));
        svg.appendChild(el('text', {
          x: pad.left - 10, y: y + 4,
          'text-anchor': 'end', fill: 'rgba(237, 233, 227, 0.62)',
          'font-size': compact ? 10.5 : 11.5, 'font-family': 'inherit'
        }, (t / 10000).toFixed(0) + '萬'));
      });

      // 2. X 軸季度標籤
      QUARTERS.forEach(function (qInfo, qi) {
        const x = xAt(qi);
        svg.appendChild(el('text', {
          x: x, y: H - (compact ? 22 : 24),
          'text-anchor': 'middle', fill: 'var(--ink)',
          'font-size': compact ? 11.5 : 13, 'font-weight': 700, 'font-family': 'inherit'
        }, qInfo.short));
        svg.appendChild(el('text', {
          x: x, y: H - (compact ? 6 : 7),
          'text-anchor': 'middle', fill: 'rgba(237, 233, 227, 0.58)',
          'font-size': compact ? 9.5 : 11, 'font-family': 'inherit'
        }, qInfo.range));
      });

      // 3. Hover 垂直醒目帶
      QUARTERS.forEach(function (_, qi) {
        const bandW = Math.min(xStep * 0.58, 74);
        svg.appendChild(el('rect', {
          class: 'q2-hover-band',
          'data-qi': qi,
          x: xAt(qi) - bandW / 2, y: pad.top,
          width: bandW, height: plotH, rx: 6,
          fill: 'rgba(255, 191, 50, 0.07)',
          opacity: activeQuarter === qi ? 1 : 0
        }));
      });

      // 4. 未選取年度：淡色背景參考線
      Q2_RAW.forEach(function (row) {
        if (selectedYears.has(row.year)) return;
        buildPathSegments(row.q, xAt, yAt).forEach(function (seg) {
          if (seg.length < 2) return;
          const dStr = seg.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
          svg.appendChild(el('path', {
            d: dStr, fill: 'none',
            stroke: 'rgba(237, 233, 227, 0.11)',
            'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
          }));
        });
      });

      // 5. 各季平均線（視覺主角）與四季數值標籤
      const avgPath = qAvg.map(function (v, i) { return (i ? 'L' : 'M') + xAt(i).toFixed(1) + ',' + yAt(v).toFixed(1); }).join(' ');
      svg.appendChild(el('path', {
        d: avgPath, fill: 'none',
        stroke: '#f5efe6', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }));

      qAvg.forEach(function (v, qi) {
        const cx = xAt(qi);
        const cy = yAt(v);
        svg.appendChild(el('circle', {
          class: 'q2-dot', 'data-qi': qi, 'data-r': 4.4,
          cx: cx, cy: cy, r: activeQuarter === qi ? 6.6 : 4.4,
          fill: '#181310', stroke: '#f5efe6', 'stroke-width': 2.2
        }));

        const labelY = QUARTERS[qi].labelPos === 'top' ? cy - 12 : cy + 19;
        svg.appendChild(el('text', {
          x: cx, y: labelY,
          'text-anchor': 'middle',
          fill: '#f5efe6',
          opacity: selectedYears.size > 0 ? 0.6 : 1,
          'font-size': compact ? 10.5 : 11.5,
          'font-weight': 700,
          'font-family': 'inherit',
          style: 'paint-order: stroke; stroke: #181310; stroke-width: 4px; stroke-linejoin: round;'
        }, fmtWan(v)));
      });

      if (!compact) {
        rightLabels.push({
          y: yAt(qAvg[3]) + 4,
          text: '各季平均',
          color: '#f5efe6',
          size: 11,
          weight: 700
        });
      }

      // 6. 已選取的年度折線與圓點（置頂繪製）
      Q2_RAW.filter(function (r) { return selectedYears.has(r.year); }).forEach(function (row) {
        const color = YEAR_COLORS[row.year];
        buildPathSegments(row.q, xAt, yAt).forEach(function (seg) {
          if (seg.length >= 2) {
            const dStr = seg.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
            svg.appendChild(el('path', {
              d: dStr, fill: 'none',
              stroke: color, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
            }));
          }
          seg.forEach(function (p) {
            svg.appendChild(el('circle', {
              class: 'q2-dot', 'data-qi': p.qi, 'data-r': 3.8,
              cx: p.x, cy: p.y, r: activeQuarter === p.qi ? 6 : 3.8,
              fill: color, stroke: '#181310', 'stroke-width': 1.5
            }));
          });
        });

        if (!compact && selectedYears.size <= 3 && row.q[3] !== null) {
          rightLabels.push({
            y: yAt(row.q[3]) + 4,
            text: String(row.year),
            color: color,
            size: 11,
            weight: 700
          });
        }
      });

      // 右側標籤防重疊排列
      if (!compact && rightLabels.length) {
        rightLabels.sort(function (a, b) { return a.y - b.y; });
        const minGap = 14;
        for (let i = 1; i < rightLabels.length; i++) {
          if (rightLabels[i].y - rightLabels[i - 1].y < minGap) {
            rightLabels[i].y = rightLabels[i - 1].y + minGap;
          }
        }
        const maxY = pad.top + plotH + 4;
        if (rightLabels[rightLabels.length - 1].y > maxY) {
          rightLabels[rightLabels.length - 1].y = maxY;
          for (let i = rightLabels.length - 2; i >= 0; i--) {
            if (rightLabels[i + 1].y - rightLabels[i].y < minGap) {
              rightLabels[i].y = rightLabels[i + 1].y - minGap;
            }
          }
        }
        const minY = pad.top + 8;
        if (rightLabels[0].y < minY) {
          rightLabels[0].y = minY;
          for (let i = 1; i < rightLabels.length; i++) {
            if (rightLabels[i].y - rightLabels[i - 1].y < minGap) {
              rightLabels[i].y = rightLabels[i - 1].y + minGap;
            }
          }
        }
        rightLabels.forEach(function (lbl) {
          svg.appendChild(el('text', {
            x: xAt(3) + 12,
            y: lbl.y.toFixed(1),
            fill: lbl.color,
            'font-size': lbl.size,
            'font-weight': lbl.weight,
            'font-family': 'inherit'
          }, lbl.text));
        });
      }

      // 7. 透明觸發區塊（滑鼠懸停與手機點擊）
      QUARTERS.forEach(function (_, qi) {
        const hitX = qi === 0 ? pad.left : xAt(qi) - xStep / 2;
        const hitW = qi === 0 ? innerPadX + xStep / 2 : qi === 3 ? innerPadX + xStep / 2 : xStep;
        const hit = el('rect', {
          x: hitX, y: pad.top, width: hitW, height: plotH + 34,
          fill: 'transparent', style: 'cursor:pointer'
        });
        hit.addEventListener('pointerenter', function (e) {
          if (e.pointerType === 'mouse') showTooltip(qi, xAt(qi), W);
        });
        hit.addEventListener('click', function (e) {
          e.stopPropagation();
          if (activeQuarter === qi && !tooltip.hidden) {
            hideTooltip();
          } else {
            showTooltip(qi, xAt(qi), W);
          }
        });
        svg.appendChild(hit);
      });
    }

    wrap.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse') hideTooltip();
    });
    document.addEventListener('click', function (e) {
      if (!wrap.contains(e.target)) hideTooltip();
    });

    render();

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(render).observe(wrap);
    } else {
      window.addEventListener('resize', render);
    }
  }

  /* ------------------------------------------------------------
     7. Q1 互動式健康壓力比例圓圖（支援複選比較，瓦蟎常駐顯示比例）
     ------------------------------------------------------------ */
  function initQ1Stressors() {
    const app = document.getElementById('q1-stressors-app');
    const wrap = document.getElementById('q1-chart-wrap');
    const stage = document.getElementById('q1-stage');
    const tooltip = document.getElementById('q1-tooltip');
    const selectedPanel = document.getElementById('q1-selected-panel');
    if (!app || !wrap || !stage || !tooltip) return;

    const STAGE_W = 520;
    const STAGE_H = 380;
    const MAX_RADIUS = 104; // 瓦蟎（最大值）的圓半徑

    // 以 2025 四季原始數據計算全年平均（來源：Q1 health stressors）
    const Q1_STRESSORS = [
      {
        id: 'varroa',
        name: '瓦蟎',
        en: 'Varroa mites',
        q: [28.3, 26.3, 22.2, 25.4],
        cx: 234,
        cy: 186,
        accent: '#ffbf32',
        fill: 'rgba(255, 191, 50, 0.22)',
        fillActive: 'rgba(255, 191, 50, 0.34)',
        stroke: 'rgba(255, 191, 50, 0.75)',
        glow: 'rgba(255, 191, 50, 0.38)',
        note: '最大威脅，吸血並傳播畸翅病毒',
        dur: '5.8s',
        delay: '0s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<ellipse cx="12" cy="12" rx="6.2" ry="4.6"/>' +
          '<line x1="12" y1="7.4" x2="12" y2="16.6"/>' +
          '<path d="M6.5 9.5L3.6 7.4M6 12H2.8M6.6 14.5L3.7 16.8M8.8 16.2L7 19.3"/>' +
          '<path d="M17.5 9.5L20.4 7.4M18 12H21.2M17.4 14.5L20.3 16.8M15.2 16.2L17 19.3"/>' +
          '</svg>'
      },
      {
        id: 'pests',
        name: '其他害蟲',
        en: 'Other pests & parasites',
        q: [7.1, 9.2, 6.6, 5.6],
        cx: 404,
        cy: 100,
        accent: '#e8926a',
        fill: 'rgba(232, 146, 106, 0.16)',
        fillActive: 'rgba(232, 146, 106, 0.28)',
        stroke: 'rgba(232, 146, 106, 0.56)',
        glow: 'rgba(232, 146, 106, 0.34)',
        note: '含小蜂巢甲蟲、蠟蛾等寄生蟲',
        dur: '4.9s',
        delay: '-1.1s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<ellipse cx="12" cy="13.5" rx="4.4" ry="5.5"/>' +
          '<path d="M9.6 8.3a2.6 2.6 0 0 1 4.8 0"/>' +
          '<path d="M10.2 6L8.4 4M13.8 6L15.6 4"/>' +
          '<path d="M7.8 11.2L4.8 10M7.5 14L4.4 14M8.1 16.8L5.2 18.6"/>' +
          '<path d="M16.2 11.2L19.2 10M16.5 14L19.6 14M15.9 16.8L18.8 18.6"/>' +
          '</svg>'
      },
      {
        id: 'pesticides',
        name: '農藥',
        en: 'Pesticides',
        q: [6.2, 6.5, 4.3, 4.5],
        cx: 418,
        cy: 224,
        accent: '#e57373',
        fill: 'rgba(229, 115, 115, 0.16)',
        fillActive: 'rgba(229, 115, 115, 0.28)',
        stroke: 'rgba(229, 115, 115, 0.56)',
        glow: 'rgba(229, 115, 115, 0.34)',
        note: '殺蟲劑與化學藥劑暴露影響導航',
        dur: '5.3s',
        delay: '-2.2s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="7" y="10" width="8.5" height="10" rx="2"/>' +
          '<path d="M9.2 10V7.5h4.1V10"/>' +
          '<path d="M10 7.5L13 5.2h2.2"/>' +
          '<circle cx="18.2" cy="5.2" r="0.9" fill="currentColor" stroke="none"/>' +
          '<circle cx="20.4" cy="7.2" r="0.9" fill="currentColor" stroke="none"/>' +
          '<circle cx="19.2" cy="9.6" r="0.9" fill="currentColor" stroke="none"/>' +
          '</svg>'
      },
      {
        id: 'diseases',
        name: '疾病',
        en: 'Diseases',
        q: [4.4, 4.3, 3.5, 5.2],
        cx: 350,
        cy: 314,
        accent: '#7cc6b8',
        fill: 'rgba(124, 198, 184, 0.16)',
        fillActive: 'rgba(124, 198, 184, 0.28)',
        stroke: 'rgba(124, 198, 184, 0.55)',
        glow: 'rgba(124, 198, 184, 0.32)',
        note: '病毒、細菌與微孢子蟲感染',
        dur: '5.1s',
        delay: '-0.7s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="4.6"/>' +
          '<path d="M12 4.2v3.2M12 16.6v3.2M4.2 12h3.2M16.6 12h3.2"/>' +
          '<path d="M6.5 6.5l2.2 2.2M15.3 15.3l2.2 2.2M17.5 6.5l-2.2 2.2M8.7 15.3l-2.2 2.2"/>' +
          '<circle cx="10.8" cy="11.2" r="0.9" fill="currentColor" stroke="none"/>' +
          '<circle cx="13.5" cy="13.2" r="0.7" fill="currentColor" stroke="none"/>' +
          '</svg>'
      },
      {
        id: 'other',
        name: '其他原因',
        en: 'Other stressors',
        q: [5.1, 5.0, 2.7, 4.6],
        cx: 94,
        cy: 282,
        accent: '#c7b8a1',
        fill: 'rgba(199, 184, 161, 0.14)',
        fillActive: 'rgba(199, 184, 161, 0.26)',
        stroke: 'rgba(199, 184, 161, 0.5)',
        glow: 'rgba(199, 184, 161, 0.28)',
        note: '飢餓、氣候異常或蜂王衰退等',
        dur: '4.7s',
        delay: '-1.8s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="8.2" stroke-dasharray="3.2 2.6"/>' +
          '<circle cx="8.6" cy="12" r="1.2" fill="currentColor" stroke="none"/>' +
          '<circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>' +
          '<circle cx="15.4" cy="12" r="1.2" fill="currentColor" stroke="none"/>' +
          '</svg>'
      },
      {
        id: 'unknown',
        name: '未知原因',
        en: 'Unknown causes',
        q: [5.9, 2.0, 2.9, 5.7],
        cx: 98,
        cy: 92,
        accent: '#9fa8da',
        fill: 'rgba(159, 168, 218, 0.15)',
        fillActive: 'rgba(159, 168, 218, 0.27)',
        stroke: 'rgba(159, 168, 218, 0.52)',
        glow: 'rgba(159, 168, 218, 0.3)',
        note: '目前調查未能歸類明確主因',
        dur: '5.5s',
        delay: '-2.9s',
        icon:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="8.5"/>' +
          '<path d="M9.6 9.5a2.5 2.5 0 0 1 4.9.8c0 1.6-2.5 2.1-2.5 3.6"/>' +
          '<circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none"/>' +
          '</svg>'
      }
    ];

    function fmtPct(v) {
      return (Math.round((v + 1e-9) * 10) / 10).toFixed(1) + '%';
    }

    // 計算 2025 全年平均並處理同名次排名
    Q1_STRESSORS.forEach(function (item) {
      const sum = item.q.reduce(function (a, b) { return a + b; }, 0);
      item.avg = sum / item.q.length;
    });

    const maxAvg = Math.max.apply(null, Q1_STRESSORS.map(function (d) { return d.avg; }));
    const sorted = Q1_STRESSORS.slice().sort(function (a, b) { return b.avg - a.avg; });
    sorted.forEach(function (item, idx) {
      if (idx > 0 && Math.abs(item.avg - sorted[idx - 1].avg) < 1e-9) {
        item.rank = sorted[idx - 1].rank;
      } else {
        item.rank = idx + 1;
      }
    });

    const selectedIds = new Set();
    let hoveredId = null;
    const nodeWraps = {};
    const nodeButtons = {};

    function syncVisualState() {
      stage.classList.toggle('has-active', selectedIds.size > 0 || hoveredId !== null);
      Q1_STRESSORS.forEach(function (item) {
        const isSelected = selectedIds.has(item.id);
        const isHovered = hoveredId === item.id;
        nodeWraps[item.id].classList.toggle('is-selected', isSelected);
        nodeWraps[item.id].classList.toggle('is-hovered', isHovered);
        nodeButtons[item.id].setAttribute('aria-pressed', String(isSelected));
      });
    }

    function hideHoverTooltip() {
      hoveredId = null;
      tooltip.hidden = true;
      syncVisualState();
    }

    function positionTooltip(item) {
      if (window.matchMedia('(max-width: 520px)').matches) {
        tooltip.style.left = '';
        tooltip.style.top = '';
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      const offsetX = stageRect.left - wrapRect.left;
      const offsetY = stageRect.top - wrapRect.top;

      const nodeCenterX = offsetX + (item.cx / STAGE_W) * stageRect.width;
      const nodeCenterY = offsetY + (item.cy / STAGE_H) * stageRect.height;
      const circleR = (item.radius / STAGE_W) * stageRect.width;

      const tipW = tooltip.offsetWidth || 212;
      const tipH = tooltip.offsetHeight || 128;
      const placeLeft = item.cx / STAGE_W >= 0.55;

      let leftPx = placeLeft
        ? nodeCenterX - circleR - tipW - 12
        : nodeCenterX + circleR + 12;

      leftPx = Math.max(6, Math.min(wrapRect.width - tipW - 6, leftPx));
      const topPx = Math.max(6, Math.min(wrapRect.height - tipH - 6, nodeCenterY - tipH / 2));

      tooltip.style.left = Math.round(leftPx) + 'px';
      tooltip.style.top = Math.round(topPx) + 'px';
    }

    function showHoverTooltip(item) {
      hoveredId = item.id;
      syncVisualState();

      // 若該項目已被複選並固定顯示在下方比較區，或為手機版，就不重複彈出浮動框
      if (selectedIds.has(item.id) || window.matchMedia('(max-width: 520px)').matches) {
        tooltip.hidden = true;
        return;
      }

      const pctText = fmtPct(item.avg);
      tooltip.style.borderColor = item.stroke;
      tooltip.innerHTML =
        '<div class="q1-tt-header">' +
        '<span class="q1-tt-icon" style="color:' + item.accent + '">' + item.icon + '</span>' +
        '<div class="q1-tt-titles">' +
        '<span class="q1-tt-name">' + item.name + '</span>' +
        '<span class="q1-tt-en">' + item.en + '</span>' +
        '</div>' +
        '</div>' +
        '<div class="q1-tt-main">' +
        '<strong class="q1-tt-value" style="color:' + item.accent + '">' + pctText + '</strong>' +
        '<span class="q1-tt-rank">第 ' + item.rank + ' 名</span>' +
        '</div>' +
        '<p class="q1-tt-note">' + item.note + '</p>';

      tooltip.hidden = false;
      positionTooltip(item);
    }

    function renderSelectedPanel() {
      if (!selectedPanel) return;

      if (selectedIds.size === 0) {
        selectedPanel.hidden = true;
        selectedPanel.innerHTML = '';
        return;
      }

      const items = sorted.filter(function (item) {
        return selectedIds.has(item.id);
      });

      const cardsHtml = items
        .map(function (item) {
          return (
            '<div class="q1-sel-card" style="--q1-accent:' + item.accent + ';--q1-stroke:' + item.stroke + '">' +
            '<div class="q1-sel-card-top">' +
            '<span class="q1-sel-name-wrap">' +
            '<span class="q1-sel-icon" aria-hidden="true">' + item.icon + '</span>' +
            '<span class="q1-sel-name">' + item.name + '</span>' +
            '</span>' +
            '<button type="button" class="q1-sel-remove" data-remove-id="' + item.id + '" aria-label="取消選取 ' + item.name + '">×</button>' +
            '</div>' +
            '<div class="q1-sel-stats">' +
            '<strong class="q1-sel-val">' + fmtPct(item.avg) + '</strong>' +
            '<span class="q1-sel-rank">第 ' + item.rank + ' 名</span>' +
            '</div>' +
            '<p class="q1-sel-note">' + item.note + '</p>' +
            '</div>'
          );
        })
        .join('');

      selectedPanel.innerHTML =
        '<div class="q1-sel-head">' +
        '<span>已選取 ' + items.length + ' 項（依占比高到低排列）</span>' +
        '<button type="button" class="q1-sel-clear" id="q1-sel-clear">清除選取</button>' +
        '</div>' +
        '<div class="q1-sel-grid">' + cardsHtml + '</div>';

      selectedPanel.hidden = false;

      const clearBtn = document.getElementById('q1-sel-clear');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          selectedIds.clear();
          tooltip.hidden = true;
          syncVisualState();
          renderSelectedPanel();
        });
      }

      selectedPanel.querySelectorAll('.q1-sel-remove').forEach(function (removeBtn) {
        removeBtn.addEventListener('click', function () {
          selectedIds.delete(removeBtn.getAttribute('data-remove-id'));
          syncVisualState();
          renderSelectedPanel();
        });
      });
    }

    // 建立六個面積成比例的圓形節點
    stage.innerHTML = '';
    Q1_STRESSORS.forEach(function (item) {
      const radius = MAX_RADIUS * Math.sqrt(item.avg / maxAvg);
      const diameter = radius * 2;
      item.radius = radius;

      const wrapEl = document.createElement('div');
      wrapEl.className = 'q1-node-wrap' + (item.id === 'varroa' ? ' is-hero' : '');
      wrapEl.setAttribute('role', 'listitem');
      wrapEl.style.setProperty('--q1-x', ((item.cx / STAGE_W) * 100).toFixed(2) + '%');
      wrapEl.style.setProperty('--q1-y', ((item.cy / STAGE_H) * 100).toFixed(2) + '%');
      wrapEl.style.setProperty('--q1-size', ((diameter / STAGE_W) * 100).toFixed(2) + '%');
      wrapEl.style.setProperty('--q1-accent', item.accent);
      wrapEl.style.setProperty('--q1-fill', item.fill);
      wrapEl.style.setProperty('--q1-fill-active', item.fillActive);
      wrapEl.style.setProperty('--q1-stroke', item.stroke);
      wrapEl.style.setProperty('--q1-glow', item.glow);
      wrapEl.style.setProperty('--q1-dur', item.dur);
      wrapEl.style.setProperty('--q1-delay', item.delay);

      const floatEl = document.createElement('div');
      floatEl.className = 'q1-node-float';

      const pctText = fmtPct(item.avg);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'q1-node';
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', item.name + '，2025 平均占比 ' + pctText + '，點擊複選比較');

      btn.innerHTML =
        '<span class="q1-check" aria-hidden="true">' +
        '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M2.2 6.2l2.4 2.4L9.8 3.4"/>' +
        '</svg>' +
        '</span>' +
        '<div class="q1-node-content">' +
        '<span class="q1-icon" aria-hidden="true">' + item.icon + '</span>' +
        '<span class="q1-label">' + item.name + '</span>' +
        '<span class="q1-pct-peek" aria-hidden="true">' + pctText + '</span>' +
        '</div>';

      btn.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') showHoverTooltip(item);
      });
      btn.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'mouse') hideHoverTooltip();
      });
      btn.addEventListener('focus', function () {
        if (btn.matches && btn.matches(':focus-visible')) {
          showHoverTooltip(item);
        }
      });
      btn.addEventListener('blur', function () {
        if (hoveredId === item.id) hideHoverTooltip();
      });
      btn.addEventListener('click', function () {
        if (selectedIds.has(item.id)) {
          selectedIds.delete(item.id);
        } else {
          selectedIds.add(item.id);
          tooltip.hidden = true;
        }
        syncVisualState();
        renderSelectedPanel();
      });

      floatEl.appendChild(btn);
      wrapEl.appendChild(floatEl);
      stage.appendChild(wrapEl);
      nodeWraps[item.id] = wrapEl;
      nodeButtons[item.id] = btn;
    });

    window.addEventListener('resize', function () {
      if (hoveredId && !tooltip.hidden) {
        const found = Q1_STRESSORS.find(function (d) { return d.id === hoveredId; });
        if (found) positionTooltip(found);
      }
    });
  }

  /* ------------------------------------------------------------
     8. Q3 互動式 CCD 比例圖（2015–2025，兩大族群：CCD 損失／總損失）
     ------------------------------------------------------------ */
  function initQ3CCD() {
    const app = document.getElementById('q3-ccd-app');
    const wrap = document.getElementById('q3-chart-wrap');
    const grid = document.getElementById('q3-bee-grid');
    const tooltip = document.getElementById('q3-tooltip');
    if (!app || !wrap || !grid || !tooltip) return;

    // 2015–2025 季度 [Lost colonies, CCD lost]（來源：Q3 CCD，2019 Q2 為 NA）
    const Q3_RAW = [
      [500020, 92250],  [352860, 56760],  [457100, 88390],  [412380, 87610],  // 2015
      [416100, 115950], [329820, 47780],  [397290, 92610],  [502350, 129290], // 2016
      [398650, 67830],  [285590, 33010],  [394810, 49540],  [424860, 94750],  // 2017
      [438030, 81140],  [355270, 49030],  [377120, 78270],  [444730, 122240], // 2018
      [407700, 59940],  null,             [434700, 67240],  [399510, 83710],  // 2019
      [415110, 105240], [300990, 48270],  [411490, 78190],  [484920, 116910], // 2020
      [464640, 77150],  [352280, 49420],  [295660, 74910],  [329110, 82340],  // 2021
      [331480, 86070],  [363570, 51390],  [343880, 68620],  [353910, 93550],  // 2022
      [373880, 107630], [378190, 54530],  [281720, 74570],  [254520, 95840],  // 2023
      [395310, 70650],  [257430, 66650],  [297340, 114830], [403270, 133770], // 2024
      [328500, 114680], [302100, 53710],  [327840, 72290],  [347100, 103070]  // 2025
    ];

    let totalLost = 0;
    let totalCcd = 0;
    let quarters = 0;
    Q3_RAW.forEach(function (pair) {
      if (!pair) return;
      totalLost += pair[0];
      totalCcd += pair[1];
      quarters++;
    });

    const avgLost = Math.round(totalLost / quarters);
    const avgCcd = Math.round(totalCcd / quarters);
    const avgOther = avgLost - avgCcd;
    const ccdPct = (totalCcd / totalLost) * 100;
    const otherPct = 100 - ccdPct;
    const fullCcdBees = Math.floor(ccdPct);
    const partialFrac = ccdPct - fullCcdBees;

    function fmtNum(n) {
      return Math.round(n).toLocaleString('en-US');
    }

    grid.setAttribute(
      'aria-label',
      '100 隻蜜蜂比例圖：CCD 損失占 ' + ccdPct.toFixed(2) + '%（季均 ' + fmtNum(avgCcd) + ' 群），總損失季均 ' + fmtNum(avgLost) + ' 群'
    );

    // 極簡俯視蜜蜂 SVG 幾何（水平主體範圍約 x: 4.5 ～ 27.5，寬度 23）
    function beeInnerSvg(fillColor) {
      return (
        '<g fill="' + fillColor + '">' +
        '<ellipse class="q3-wing" cx="10.2" cy="14.5" rx="6.2" ry="3.3" transform="rotate(-28 10.2 14.5)"/>' +
        '<ellipse class="q3-wing" cx="21.8" cy="14.5" rx="6.2" ry="3.3" transform="rotate(28 21.8 14.5)"/>' +
        '<path d="M14.1 8.2C12.8 5.5 11 4.6 9.8 4.4M17.9 8.2C19.2 5.5 21 4.6 22.2 4.4" fill="none" stroke="' + fillColor + '" stroke-width="1.5" stroke-linecap="round"/>' +
        '<circle cx="16" cy="9.6" r="2.7"/>' +
        '<ellipse cx="16" cy="14.2" rx="3.8" ry="2.8"/>' +
        '<ellipse cx="16" cy="21.6" rx="4.6" ry="6"/>' +
        '<path d="M16 27.4V29.3" stroke="' + fillColor + '" stroke-width="1.5" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="q3-stripe" fill="none" stroke-linecap="round">' +
        '<path d="M11.6 19.6Q16 20.6 20.4 19.6" stroke-width="1.6"/>' +
        '<path d="M11.8 22.8Q16 23.8 20.2 22.8" stroke-width="1.6"/>' +
        '<path d="M13.2 25.7Q16 26.4 18.8 25.7" stroke-width="1.4"/>' +
        '</g>'
      );
    }

    const splitWidth = 4.5 + 23.0 * partialFrac;
    const statBtns = Array.from(app.querySelectorAll('.q3-stat-btn'));

    // 狀態：滑鼠懸停預覽 vs. 點擊鎖定
    let hoverGroup = null;
    let lockedGroup = null;
    let renderedTipGroup = null;

    function renderTooltip(group) {
      if (!group) {
        renderedTipGroup = null;
        tooltip.hidden = true;
        return;
      }

      if (renderedTipGroup !== group) {
        renderedTipGroup = group;
        const isCcd = group === 'ccd';
        const dotColor = isCcd ? '#ffbf32' : '#ede9e3';

        tooltip.style.borderColor = isCcd
          ? 'rgba(255, 191, 50, 0.55)'
          : 'rgba(237, 233, 227, 0.42)';

        if (isCcd) {
          tooltip.innerHTML =
            '<div class="q3-tt-title">' +
            '<span class="q3-tt-dot" style="background:' + dotColor + '"></span>' +
            '<span>CCD 損失</span>' +
            '</div>' +
            '<div class="q3-tt-pct" style="color:#ffbf32">' + ccdPct.toFixed(2) + '%</div>' +
            '<div class="q3-tt-row"><span>季均損失</span><span>' + fmtNum(avgCcd) + ' 群</span></div>' +
            '<div class="q3-tt-row"><span>11 年合計（' + quarters + ' 季）</span><span>' + fmtNum(totalCcd) + ' 群</span></div>';
        } else {
          tooltip.innerHTML =
            '<div class="q3-tt-title">' +
            '<span class="q3-tt-dot" style="background:' + dotColor + '"></span>' +
            '<span>總損失</span>' +
            '</div>' +
            '<div class="q3-tt-pct" style="color:#ede9e3">100%</div>' +
            '<div class="q3-tt-row"><span>季均總損失</span><span>' + fmtNum(avgLost) + ' 群</span></div>' +
            '<div class="q3-tt-row"><span>11 年合計（' + quarters + ' 季）</span><span>' + fmtNum(totalLost) + ' 群</span></div>';
        }
      }

      tooltip.hidden = false;
      positionTooltip(group);
    }

    function positionTooltip(group) {
      if (window.matchMedia('(max-width: 767px)').matches) {
        tooltip.style.left = '';
        tooltip.style.top = '';
        return;
      }

      const wrapRect = wrap.getBoundingClientRect();
      const gridRect = grid.getBoundingClientRect();
      const tipW = tooltip.offsetWidth || 214;
      const tipH = tooltip.offsetHeight || 130;

      // 優先放在蜜蜂網格兩側留白處；空間不夠時貼近右側或左上角
      const rightSpace = wrapRect.right - gridRect.right;
      const leftSpace = gridRect.left - wrapRect.left;

      let leftPx;
      if (group === 'ccd' && leftSpace >= tipW + 12) {
        leftPx = gridRect.left - wrapRect.left - tipW - 12;
      } else if (rightSpace >= tipW + 12) {
        leftPx = gridRect.right - wrapRect.left + 12;
      } else if (leftSpace >= tipW + 12) {
        leftPx = gridRect.left - wrapRect.left - tipW - 12;
      } else {
        leftPx = Math.max(4, wrapRect.width - tipW - 4);
      }

      const topPx = group === 'ccd'
        ? Math.max(4, Math.min(wrapRect.height - tipH - 4, gridRect.top - wrapRect.top + 8))
        : Math.max(4, Math.min(wrapRect.height - tipH - 4, (wrapRect.height - tipH) * 0.45));

      tooltip.style.left = Math.round(leftPx) + 'px';
      tooltip.style.top = Math.round(topPx) + 'px';
    }

    function syncState() {
      const activeGroup = hoverGroup || lockedGroup;

      if (activeGroup) {
        grid.dataset.focus = activeGroup;
        wrap.dataset.focus = activeGroup;
      } else {
        delete grid.dataset.focus;
        delete wrap.dataset.focus;
      }

      statBtns.forEach(function (b) {
        const g = b.dataset.group;
        const on = activeGroup === g;
        b.classList.toggle('is-active', on);
        b.classList.toggle('is-dimmed', activeGroup !== null && !on);
        b.setAttribute('aria-pressed', String(lockedGroup === g));
      });

      renderTooltip(activeGroup);
    }

    // 產生 100 隻蜜蜂
    grid.innerHTML = '';
    for (let i = 0; i < 100; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';

      let type = 'other';
      let group = 'total';
      let svgMarkup = '';

      if (i < fullCcdBees) {
        type = 'ccd';
        group = 'ccd';
        btn.className = 'q3-bee-cell is-ccd';
        btn.style.setProperty('--q3-delay', (i * 22) + 'ms');
        svgMarkup = '<svg viewBox="0 0 32 32" aria-hidden="true">' + beeInnerSvg('currentColor') + '</svg>';
      } else if (i === fullCcdBees && partialFrac > 0.001) {
        type = 'partial';
        group = 'ccd';
        btn.className = 'q3-bee-cell is-partial';
        btn.style.setProperty('--q3-delay', (i * 22) + 'ms');
        svgMarkup =
          '<svg viewBox="0 0 32 32" aria-hidden="true">' +
          '<defs><clipPath id="q3-bee-partial-clip">' +
          '<rect x="0" y="0" width="' + splitWidth.toFixed(2) + '" height="32"/>' +
          '</clipPath></defs>' +
          beeInnerSvg('rgba(237, 233, 227, 0.26)') +
          '<g clip-path="url(#q3-bee-partial-clip)">' +
          beeInnerSvg('#ffbf32') +
          '</g></svg>';
      } else {
        btn.className = 'q3-bee-cell is-other';
        svgMarkup = '<svg viewBox="0 0 32 32" aria-hidden="true">' + beeInnerSvg('currentColor') + '</svg>';
      }

      btn.innerHTML = svgMarkup;
      btn.dataset.type = type;
      btn.dataset.group = group;
      btn.setAttribute(
        'aria-label',
        group === 'ccd'
          ? 'CCD 損失族群（占比 ' + ccdPct.toFixed(2) + '%，季均 ' + fmtNum(avgCcd) + ' 群）'
          : '總損失族群（100%，季均 ' + fmtNum(avgLost) + ' 群，含 CCD 與其他原因）'
      );

      // 滑鼠進入即切換整群高亮，移出則由整個 grid 統一清除避免縫隙閃爍
      btn.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        if (hoverGroup !== group) {
          hoverGroup = group;
          syncState();
        }
      });

      btn.addEventListener('focus', function () {
        if (btn.matches && btn.matches(':focus-visible')) {
          hoverGroup = group;
          syncState();
        }
      });

      btn.addEventListener('blur', function () {
        if (hoverGroup === group) {
          hoverGroup = null;
          syncState();
        }
      });

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        lockedGroup = lockedGroup === group ? null : group;
        syncState();
      });

      grid.appendChild(btn);
    }

    grid.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return;
      hoverGroup = null;
      syncState();
    });

    // 上方兩顆圖例按鈕：懸停預覽、點擊鎖定
    statBtns.forEach(function (b) {
      const g = b.dataset.group;

      b.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        hoverGroup = g;
        syncState();
      });

      b.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        hoverGroup = null;
        syncState();
      });

      b.addEventListener('click', function (e) {
        e.stopPropagation();
        lockedGroup = lockedGroup === g ? null : g;
        syncState();
      });
    });

    document.addEventListener('click', function (e) {
      if (!app.contains(e.target)) {
        lockedGroup = null;
        hoverGroup = null;
        syncState();
      }
    });

    window.addEventListener('resize', function () {
      const activeGroup = hoverGroup || lockedGroup;
      if (activeGroup && !tooltip.hidden) positionTooltip(activeGroup);
    });

    // 捲動到圖表 3 時依序亮起前 22 隻 CCD 蜜蜂
    function triggerReveal() {
      grid.classList.add('is-revealed');
    }

    const parentSlot = app.closest('.chart-slot');
    if (reducedMotion.matches) {
      triggerReveal();
    } else if (parentSlot) {
      if (parentSlot.classList.contains('is-active')) {
        triggerReveal();
      } else if (typeof MutationObserver !== 'undefined') {
        const mo = new MutationObserver(function () {
          if (parentSlot.classList.contains('is-active')) {
            triggerReveal();
            mo.disconnect();
          }
        });
        mo.observe(parentSlot, { attributes: true, attributeFilter: ['class'] });
      } else {
        triggerReveal();
      }
    } else if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            triggerReveal();
            io.disconnect();
          }
        });
      }, { threshold: 0.25 });
      io.observe(app);
    } else {
      triggerReveal();
    }
  }

  initCursorBee();
  initQ1Stressors();
  initQ2Chart();
  initQ3CCD();
  updateScrollFlight();
})();