(() => {
  const stage = document.querySelector('[data-deck]');
  if (!stage) return;

  const viewport = stage.querySelector('.deck-viewport');
  const cardEls = [...stage.querySelectorAll('.deck-card')];
  const count = cardEls.length;
  const sparkles = [...stage.querySelectorAll('.deck-sparkle')];
  const statusEl = stage.querySelector('.deck-status');
  const feedbackEl = stage.querySelector('.deck-feedback');
  const prevBtn = stage.querySelector('[data-deck-prev]');
  const nextBtn = stage.querySelector('[data-deck-next]');

  // Card 0: Add expenses (receipt)
  const receiptTotalEl = stage.querySelector('[data-receipt-total]');
  const receiptRows = [...stage.querySelectorAll('[data-receipt-row]')];
  const coffeeBtn = stage.querySelector('[data-coffee-btn]');
  const coffeeIcon = stage.querySelector('[data-coffee-icon]');
  const coffeeLabel = stage.querySelector('[data-coffee-label]');
  const coffeeUndo = stage.querySelector('[data-coffee-undo]');

  // Card 1: Analysis (weekly bars)
  const weekTitleEl = stage.querySelector('[data-week-title]');
  const weekAmountEl = stage.querySelector('[data-week-amount]');
  const weekDetailEl = stage.querySelector('[data-week-detail]');
  const weekBtn = stage.querySelector('[data-week-btn]');
  const weekLabel = stage.querySelector('[data-week-label]');
  const weekBars = [...stage.querySelectorAll('.week-bar')];

  // Card 2: Peer-to-peer sharing (dinner split + Wi-Fi sync)
  const dinnerAmountEl = stage.querySelector('[data-dinner-amount]');
  const dinnerDetailEl = stage.querySelector('[data-dinner-detail]');
  const dinnerBtn = stage.querySelector('[data-dinner-btn]');
  const dinnerLabel = stage.querySelector('[data-dinner-label]');
  const avatars = [...stage.querySelectorAll('.p2p-avatar')];

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let still = motionQuery.matches;
  motionQuery.addEventListener?.('change', e => {
    still = e.matches;
    if (still) {
      intro = 1;
      pulse = 0;
      coffeeAnim = coffee ? 1 : 0;
      turn = 0;
      cancelAnim('intro');
      cancelAnim('pulse');
      cancelAnim('coffee');
      cancelAnim('turn');
    }
    render();
  });

  // Sample amounts in minor units (matching spending_preview.dart).
  const GROCERIES = 1840;
  const LUNCH = 825;
  const COFFEE = 350;
  const DINNER_TOTAL = 4800;
  const PREVIOUS = [900, 1600, 2400, 1100, 700, 1800, 1200];
  const CURRENT = [1400, 800, 1750, 900, 1250, 2800, 1300];
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Visual fan poses for all 6 cards: d in [-2, -1, 0, 1, 2, 3]
  // (2 peeking on the left, 1 front, 3 peeking on the right — zero clipping).
  const FAN_POSES = {
    '-2': { x: -0.175, y: -0.04, a: -0.25, s: 0.80 },
    '-1': { x: -0.095, y: -0.02, a: -0.14, s: 0.90 },
    '0':  { x:  0.000, y:  0.00, a:  0.00, s: 1.00 },
    '1':  { x:  0.085, y: -0.018, a: 0.12, s: 0.91 },
    '2':  { x:  0.150, y: -0.036, a: 0.22, s: 0.82 },
    '3':  { x:  0.205, y: -0.054, a: 0.31, s: 0.73 },
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  function samplePose(slotPos) {
    if (slotPos < -2) {
      // Smoothly wrap far-left card behind the deck to far-right (+3).
      const w = clamp(-2 - slotPos);
      const from = FAN_POSES['-2'];
      const to = FAN_POSES['3'];
      return {
        x: lerp(from.x, to.x, easeInOutCubic(w)),
        y: lerp(from.y, to.y, w) - 0.03 * Math.sin(Math.PI * w),
        a: lerp(from.a, to.a, easeInOutCubic(w)),
        s: lerp(from.s, to.s, w) - 0.06 * Math.sin(Math.PI * w),
        wrapping: true,
      };
    }
    if (slotPos > 3) {
      // Smoothly wrap far-right card behind the deck to far-left (-2).
      const w = clamp(slotPos - 3);
      const from = FAN_POSES['3'];
      const to = FAN_POSES['-2'];
      return {
        x: lerp(from.x, to.x, easeInOutCubic(w)),
        y: lerp(from.y, to.y, w) - 0.03 * Math.sin(Math.PI * w),
        a: lerp(from.a, to.a, easeInOutCubic(w)),
        s: lerp(from.s, to.s, w) - 0.06 * Math.sin(Math.PI * w),
        wrapping: true,
      };
    }
    const lo = Math.floor(slotPos);
    const hi = Math.min(3, lo + 1);
    const f = slotPos - lo;
    const p0 = FAN_POSES[String(lo)];
    const p1 = FAN_POSES[String(hi)];
    return {
      x: lerp(p0.x, p1.x, f),
      y: lerp(p0.y, p1.y, f),
      a: lerp(p0.a, p1.a, f),
      s: lerp(p0.s, p1.s, f),
      wrapping: false,
    };
  }

  function restSlot(cardIndex) {
    let d = (cardIndex - index + count) % count;
    if (d > 3) d -= count; // maps 4 -> -2, 5 -> -1
    return d;
  }

  const money = pence => `£${(pence / 100).toFixed(2)}`;
  const sum = list => list.reduce((a, b) => a + b, 0);
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const interval = (v, a, b) => clamp((v - a) / (b - a));
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOutBack = t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  // Inject engraved concentric arcs onto each card back once.
  for (const [i, card] of cardEls.entries()) {
    const svg = card.querySelector('.card-back-rings');
    if (!svg) continue;
    const ns = 'http://www.w3.org/2000/svg';
    const isDark = i % 2 === 1;
    const stroke = isDark ? 'rgba(255,255,255,.27)' : 'rgba(53,54,59,.22)';
    for (let r = 0; r < 34; r++) {
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', '134');
      circle.setAttribute('cy', '340');
      circle.setAttribute('r', (58 + r * 5.2).toFixed(1));
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', stroke);
      circle.setAttribute('stroke-width', '0.8');
      svg.appendChild(circle);
    }
  }

  let index = 0;
  let intro = still ? 1 : 0;
  let pulse = 0;
  let coffeeAnim = 0;
  let turn = 0;

  let coffee = false;
  let lastWeek = false;
  let thirdGuest = false;

  let weekDisplayed = sum(CURRENT);
  let dinnerDisplayed = DINNER_TOTAL / 2;

  let deckWidth = 460;
  let faceWidth = 264;
  let dragging = false;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragLocked = false;
  let dragMoved = false;
  let lastMoveX = 0;
  let lastMoveT = 0;
  let velocity = 0;

  const anims = { intro: null, pulse: null, coffee: null, turn: null, week: null, dinner: null };

  function cancelAnim(name) {
    if (anims[name]) {
      cancelAnimationFrame(anims[name]);
      anims[name] = null;
    }
  }

  function animateValue(name, from, to, duration, ease, onStep, onDone) {
    cancelAnim(name);
    if (still || duration <= 0 || from === to) {
      onStep(to);
      render();
      onDone?.();
      return;
    }
    const start = performance.now();
    const tick = now => {
      const p = clamp((now - start) / duration);
      onStep(from + (to - from) * ease(p));
      render();
      if (p < 1) {
        anims[name] = requestAnimationFrame(tick);
      } else {
        anims[name] = null;
        onDone?.();
      }
    };
    anims[name] = requestAnimationFrame(tick);
  }

  function triggerPulse() {
    if (still) return;
    animateValue('pulse', 0, 1, 620, v => v, v => {
      pulse = v;
    }, () => {
      pulse = 0;
      render();
    });
  }

  function measure() {
    deckWidth = viewport.getBoundingClientRect().width || 460;
    faceWidth = Math.min(268, Math.max(Math.min(deckWidth * 0.58, 224), deckWidth * 0.57));
    for (const card of cardEls) card.style.width = `${faceWidth}px`;
    viewport.style.paddingTop = `${deckWidth * 0.11}px`;
    render();
  }

  function updateCopy() {
    let feedback;
    if (index === 0) {
      feedback = coffee
        ? `Added coffee (+${money(COFFEE)}). Swipe or tap any card in the fan.`
        : 'Try adding a coffee, or swipe/tap any card in the fan.';
    } else if (index === 1) {
      feedback = lastWeek
        ? `Last week was ${money(sum(CURRENT) - sum(PREVIOUS))} lower than this week.`
        : 'Switch weeks to see which days cost the most.';
    } else if (index === 2) {
      feedback = thirdGuest
        ? `With three people, each share drops from ${money(DINNER_TOTAL / 2)} to ${money(DINNER_TOTAL / 3)}.`
        : 'Split bills and sync encrypted group changes over Wi-Fi.';
    } else if (index === 3) {
      feedback = 'Type or speak naturally with on-device AI. Prompts stay private.';
    } else if (index === 4) {
      feedback = 'Airplane mode ready — entries save instantly with zero signal.';
    } else {
      feedback = 'No account, no ads, no tracking. Your data stays yours.';
    }
    if (feedbackEl && feedbackEl.textContent !== feedback) feedbackEl.textContent = feedback;
    if (statusEl) statusEl.textContent = `Slide ${index + 1} of ${count}`;
  }

  function updateCoffeeUI() {
    coffeeBtn.classList.toggle('is-added', coffee);
    coffeeBtn.setAttribute('aria-pressed', String(coffee));
    coffeeBtn.setAttribute('aria-label', coffee ? 'Undo sample coffee' : `Add a sample coffee for ${money(COFFEE)}`);
    coffeeLabel.textContent = coffee ? 'Coffee' : 'Add coffee';
    coffeeIcon.innerHTML = coffee
      ? '<span class="coffee-emoji" aria-hidden="true">☕</span>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    coffeeUndo.hidden = !coffee;
  }

  function updateWeekUI() {
    const amounts = lastWeek ? PREVIOUS : CURRENT;
    const peak = Math.max(...amounts);
    const peakDay = amounts.indexOf(peak);
    weekTitleEl.textContent = lastWeek ? '02 / ANALYSIS · LAST' : '02 / ANALYSIS';
    weekDetailEl.textContent = `Peak · ${DAYS[peakDay]} · ${money(peak)}`;
    weekLabel.textContent = lastWeek ? 'This week' : 'Last week';
    weekBtn.setAttribute('aria-pressed', String(lastWeek));

    weekBars.forEach((bar, i) => {
      const pct = index === 1 ? (amounts[i] / peak) * 100 : 12;
      bar.style.height = `${pct.toFixed(1)}%`;
      bar.classList.toggle('is-peak', i === peakDay);
      bar.setAttribute('aria-label', `${DAYS[i]} ${money(amounts[i])}`);
    });
  }

  function updateDinnerUI() {
    const guests = thirdGuest ? 3 : 2;
    dinnerDetailEl.textContent = `Dinner for ${guests} · ${money(DINNER_TOTAL)} · Wi-Fi sync`;
    dinnerLabel.textContent = thirdGuest ? 'Remove friend' : 'Add a friend';
    dinnerBtn.setAttribute('aria-pressed', String(thirdGuest));

    avatars.forEach((avatar, i) => {
      const visible = i < guests;
      const shift = (i - (guests - 1) / 2) * 86;
      avatar.style.transform = `translateX(${shift}%) scale(${visible ? 1 : 0})`;
      avatar.style.opacity = visible ? '1' : '0';
    });
  }

  function render() {
    const currentTurn = still ? 0 : turn;
    const t = Math.abs(currentTurn);
    const arc = Math.sin(Math.PI * t);
    const arrive = easeOutBack(interval(intro, 0.06, 0.6));
    const pop = Math.sin(pulse * Math.PI) * (1 - pulse);
    const fan = easeOutBack(interval(intro, 0, 0.58)) + pop * 0.16;

    for (let cardIndex = 0; cardIndex < count; cardIndex++) {
      const card = cardEls[cardIndex];
      const d = restSlot(cardIndex);
      const pos = d - currentTurn;
      const pose = samplePose(pos);

      const front = Math.max(0, 1 - Math.abs(pos));
      const x = pose.x * deckWidth * fan;
      const y = pose.y * deckWidth * fan + 34 * (1 - arrive) - front * pop * 10;
      const angle = pose.a * fan + front * (0.032 * pop - 0.07 * (1 - arrive));
      const scale = pose.s * (0.84 + 0.16 * arrive);
      const reveal = easeInOut(interval(front, 0.34, 0.8));
      const faceOpacity = reveal * interval(intro, 0.05, 0.24);
      const interactive = d === 0 && t < 0.02;

      // Paint order: wrapping card slips behind; closest to front renders on top.
      const z = pose.wrapping ? 1 : Math.round(60 - Math.abs(pos) * 14) + (pos < 0 ? 1 : 0);

      card.style.zIndex = String(z);
      card.style.opacity = '1';
      card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad) scale(${scale.toFixed(4)})`;
      card.dataset.slot = String(d);
      card.setAttribute('aria-hidden', interactive ? 'false' : 'true');

      const back = card.querySelector('.card-back');
      const face = card.querySelector('.card-face');
      const shine = card.querySelector('.card-back-shine');
      if (back) {
        back.style.opacity = String(1 - reveal);
        back.style.pointerEvents = reveal < 0.5 ? 'auto' : 'none';
      }
      if (face) {
        face.style.opacity = String(faceOpacity);
        face.style.pointerEvents = interactive ? 'auto' : 'none';
        face.inert = !interactive;
      }
      if (shine) {
        const shift = (intro * 3 - 1.5 - 1.5 * arc) * 100;
        shine.style.transform = `translateX(${shift.toFixed(1)}%)`;
      }
    }

    const glint = still ? 0 : Math.max(Math.sin(Math.PI * intro), Math.sin(Math.PI * pulse));
    for (const el of sparkles) {
      el.style.opacity = glint > 0.01 ? '1' : '0';
      el.style.transform = `rotate(${(glint * 0.45).toFixed(4)}rad) scale(${glint.toFixed(4)})`;
    }

    const startAmount = easeOutCubic(interval(intro, 0.16, 0.65));
    const addedCoffee = easeInOutCubic(coffeeAnim);
    if (receiptTotalEl) {
      receiptTotalEl.textContent = money(Math.round((GROCERIES + LUNCH) * startAmount + COFFEE * addedCoffee));
    }
    receiptRows.forEach((row, i) => {
      const p = easeOutCubic(interval(intro, i === 0 ? 0.21 : 0.27, (i === 0 ? 0.21 : 0.27) + 0.3));
      row.style.opacity = String(p);
      row.style.transform = `translateY(${((1 - p) * 10).toFixed(2)}px)`;
    });

    if (weekAmountEl) weekAmountEl.textContent = money(Math.round(weekDisplayed));
    if (dinnerAmountEl) dinnerAmountEl.textContent = money(Math.round(dinnerDisplayed));
  }

  function settle(direction) {
    if (anims.turn) return;
    if (direction === 0 && turn === 0) return;
    const target = direction;
    const duration = target === 0 ? 260 : 440;
    const ease = turn === 0 ? easeInOutCubic : easeOutCubic;

    animateValue('turn', turn, target, duration, ease, v => {
      turn = v;
    }, () => {
      turn = 0;
      if (target !== 0) {
        index = (index + target + count) % count;
        updateWeekUI();
        updateCopy();
      }
      render();
    });
  }

  // Interactive controls for cards 0–2
  coffeeBtn?.addEventListener('click', () => {
    coffee = !coffee;
    updateCoffeeUI();
    updateCopy();
    animateValue('coffee', coffeeAnim, coffee ? 1 : 0, 560, v => v, v => {
      coffeeAnim = v;
    });
    triggerPulse();
  });

  weekBtn?.addEventListener('click', () => {
    lastWeek = !lastWeek;
    updateWeekUI();
    updateCopy();
    animateValue('week', weekDisplayed, sum(lastWeek ? PREVIOUS : CURRENT), 320, easeOutCubic, v => {
      weekDisplayed = v;
    });
  });

  dinnerBtn?.addEventListener('click', () => {
    thirdGuest = !thirdGuest;
    updateDinnerUI();
    updateCopy();
    animateValue('dinner', dinnerDisplayed, DINNER_TOTAL / (thirdGuest ? 3 : 2), 320, easeOutCubic, v => {
      dinnerDisplayed = v;
    });
    triggerPulse();
  });

  // Swipe, click any peeking side card, and keyboard navigation
  viewport.addEventListener('pointerdown', e => {
    if (e.button !== 0 || anims.turn) return;
    if (e.target.closest('button')) return;
    dragging = true;
    dragLocked = false;
    dragMoved = false;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastMoveX = e.clientX;
    lastMoveT = performance.now();
    velocity = 0;
  });

  viewport.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== dragPointerId || anims.turn) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!dragLocked) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragging = false;
        return;
      }
      dragLocked = true;
      dragMoved = true;
      viewport.setPointerCapture?.(e.pointerId);
    }
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveT);
    velocity = -((e.clientX - lastMoveX) / dt) * 1000;
    lastMoveX = e.clientX;
    lastMoveT = now;
    turn = clamp(-dx / deckWidth, -1, 1);
    render();
  });

  function finishDrag(e) {
    if (!dragging || e.pointerId !== dragPointerId) return;
    dragging = false;
    if (!dragMoved) {
      const rect = viewport.getBoundingClientRect();
      const distance = e.clientX - (rect.left + rect.width / 2);
      if (Math.abs(distance) > faceWidth * 0.42) {
        settle(Math.sign(distance));
      }
      return;
    }
    if (Math.abs(velocity) > 460) {
      settle(velocity * turn < 0 ? 0 : Math.sign(velocity));
    } else {
      settle(Math.abs(turn) >= 0.19 ? Math.sign(turn) : 0);
    }
  }

  viewport.addEventListener('pointerup', finishDrag);
  viewport.addEventListener('pointercancel', e => {
    if (!dragging || e.pointerId !== dragPointerId) return;
    dragging = false;
    settle(0);
  });

  prevBtn?.addEventListener('click', () => settle(-1));
  nextBtn?.addEventListener('click', () => settle(1));

  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      settle(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      settle(1);
    }
  });

  window.addEventListener('resize', measure, { passive: true });

  updateCoffeeUI();
  updateWeekUI();
  updateDinnerUI();
  updateCopy();
  measure();

  if (!still) {
    requestAnimationFrame(() => {
      animateValue('intro', 0, 1, 1250, v => v, v => {
        intro = v;
      });
    });
  }
})();
