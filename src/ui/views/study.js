(function (root) {
  'use strict';
  const PW = root.PW = root.PW || {};
  const DOM = PW.DOM;
  const el = DOM.el;
  const ImageService = PW.ImageService;
  const StudyService = PW.StudyService;
  const Config = PW.Config;
  const W = PW.Widgets;

  const RADIUS = 21;
  const CIRC = 2 * Math.PI * RADIUS;

  function mount(host, app, session) {
    host.innerHTML = '';
    host.classList.add('study-screen');
    const style = app.state.settings.imageStyle;
    const totalMs = session.countdown * 1000;

    let paused = false;
    let answered = false;
    let leaving = false;
    let rafId = null;
    let startTs = 0;
    let remainingMs = totalMs;
    let feedbackTimer = null;
    let pointerStart = null;
    let dragging = false;

    // 顶部
    const exitBtn = el('button', {
      type: 'button', class: 'icon-btn', text: '✕', title: '退出速记',
      onclick: function () { finish(); }
    });
    const hintBtn = el('button', {
      type: 'button', class: 'icon-btn', title: '显示 / 隐藏提示',
      text: app.state.settings.showHints ? '👁' : '🙈',
      onclick: function () {
        app.state.settings.showHints = !app.state.settings.showHints;
        app.save();
        applyHints();
      }
    });
    const pauseBtn = el('button', {
      type: 'button', class: 'icon-btn', text: '⏸', title: '暂停 / 继续',
      onclick: function () { togglePause(); }
    });
    const head = el('div', { class: 'study-head' }, [
      exitBtn,
      el('div', { class: 'study-head__title' }, [
        el('div', { class: 'study-head__name', text: session.libraryName }),
        el('div', { class: 'study-head__sub study-hint-el', text: session.modeObj.name + ' · ' + session.modeObj.label })
      ]),
      hintBtn,
      pauseBtn
    ]);

    function applyHints() {
      const show = !!app.state.settings.showHints;
      host.classList.toggle('is-hints-hidden', !show);
      hintBtn.textContent = show ? '👁' : '🙈';
    }
    applyHints();

    const progressFill = el('div', { class: 'study-progress__fill', style: 'width:0%' });
    const progressText = el('div', { class: 'study-progress__text' });
    const progress = el('div', { class: 'study-progress' }, [
      el('div', { class: 'study-progress__bar' }, [progressFill]),
      progressText
    ]);

    const stage = el('div', { class: 'study-stage' });
    const controls = el('div', { class: 'study-controls' }, [
      el('button', {
        type: 'button', class: 'btn btn--ghost', text: '下一个',
        onclick: function () { skipNext(); }
      }),
      el('button', {
        type: 'button', class: 'btn btn--ghost', style: 'flex:0 0 84px', text: '退出',
        onclick: function () { finish(); }
      })
    ]);

    host.appendChild(head);
    host.appendChild(progress);
    host.appendChild(stage);
    host.appendChild(controls);

    function persist() {
      if (!session.completed && StudyService.saveProgress) {
        StudyService.saveProgress(app.state, session);
      }
      app.save();
    }

    function updateProgress() {
      const done = Math.min(session.index, session.stats.total);
      progressFill.style.width = (done / session.stats.total * 100).toFixed(1) + '%';
      progressText.innerHTML = '<span>第 ' + (done + 1) + ' / ' + session.stats.total + ' 词</span>' +
        '<span>✓ ' + session.stats.correct + ' &nbsp; ✗ ' + session.stats.wrong + '</span>';
    }

    function stopTimer() {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function startTimer() {
      stopTimer();
      startTs = performance.now();
      function tick(now) {
        if (paused || answered || leaving) return;
        const elapsed = now - startTs;
        remainingMs = Math.max(0, totalMs - elapsed);
        paintTimer(remainingMs);
        if (remainingMs <= 0) {
          onTimeout();
        } else {
          rafId = requestAnimationFrame(tick);
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function paintTimer(ms) {
      const ring = DOM.$('.study-card__timer', stage);
      if (!ring) return;
      const fill = DOM.$('.fill', ring);
      const num = DOM.$('.study-card__timer-num', ring);
      if (fill) fill.setAttribute('stroke-dashoffset', String(CIRC * (1 - ms / totalMs)));
      if (num) num.textContent = String(Math.max(1, Math.ceil(ms / 1000)));
      ring.classList.toggle('is-urgent', ms <= 1000);
    }

    function togglePause() {
      paused = !paused;
      pauseBtn.textContent = paused ? '▶' : '⏸';
      if (paused) {
        stopTimer();
        DOM.toast('已暂停');
      } else {
        startTs = performance.now() - (totalMs - remainingMs);
        startTimer();
      }
    }

    function buildCard(item) {
      const word = item.word;
      const mode = session.mode;
      const timerRing = el('div', { class: 'study-card__timer' }, [
        el('svg', { viewBox: '0 0 50 50' }, [
          el('circle', { class: 'track', cx: 25, cy: 25, r: RADIUS }),
          el('circle', {
            class: 'fill', cx: 25, cy: 25, r: RADIUS,
            'stroke-dasharray': CIRC.toFixed(2), 'stroke-dashoffset': '0'
          })
        ]),
        el('span', { class: 'study-card__timer-num', text: String(session.countdown) })
      ]);

      const card = el('div', {
        class: 'study-card' + (mode === 4 || mode === 5 ? ' study-card--quiz' : '')
      }, [
        el('span', { class: 'pill study-card__mode-tag study-hint-el', text: session.modeObj.tag }),
        timerRing
      ]);

      const wordNode = el('div', { class: 'study-word', text: word.en });
      const phoneticNode = word.phonetic
        ? el('div', { class: 'study-phonetic study-hint-el', text: (word.pos ? word.pos + '  ' : '') + word.phonetic })
        : null;

      if (mode === 1) {
        card.appendChild(wordNode);
        if (phoneticNode) card.appendChild(phoneticNode);
        card.appendChild(el('div', { class: 'study-zh', text: word.zh }));
        card.appendChild(W.wordPicture(word, { style: style, compact: true }));
      } else if (mode === 2) {
        card.appendChild(wordNode);
        if (phoneticNode) card.appendChild(phoneticNode);
        card.appendChild(W.wordPicture(word, { style: style }));
      } else if (mode === 3) {
        card.appendChild(wordNode);
        card.appendChild(el('div', { class: 'study-hint study-hint-el', text: '回想词义与画面…' }));
      } else if (mode === 4) {
        card.appendChild(wordNode);
        if (phoneticNode) card.appendChild(phoneticNode);
        card.appendChild(el('div', { class: 'study-quiz-label study-hint-el', text: '选出与单词含义一致的图片' }));
        const grid = el('div', { class: 'option-grid' });
        (item.options || []).forEach(function (opt) {
          const btn = el('button', { type: 'button', class: 'option-img', dataset: { correct: opt.correct ? '1' : '0' } }, [
            W.wordPicture(opt.word, { style: style, compact: true }),
            el('span', { class: 'option-img__mark', text: opt.correct ? '✓' : '✗' })
          ]);
          btn.addEventListener('click', function () { onAnswer(opt.correct, btn); });
          grid.appendChild(btn);
        });
        card.appendChild(grid);
      } else if (mode === 5) {
        card.appendChild(W.wordPicture(word, { style: style, compact: true }));
        card.appendChild(el('div', { class: 'study-quiz-label study-hint-el', text: '选出图片对应的英文单词' }));
        const grid = el('div', { class: 'option-grid' });
        (item.options || []).forEach(function (opt) {
          const btn = el('button', { type: 'button', class: 'option-text', dataset: { correct: opt.correct ? '1' : '0' }, text: opt.word.en });
          btn.addEventListener('click', function () { onAnswer(opt.correct, btn); });
          grid.appendChild(btn);
        });
        card.appendChild(grid);
      }

      card.appendChild(el('div', { class: 'study-swipe-hint study-hint-el', text: '← 3 秒内左滑通过 · 超时收录错词' }));
      attachSwipe(card);
      return card;
    }

    function attachSwipe(card) {
      card.addEventListener('pointerdown', function (ev) {
        if (answered || leaving || paused) return;
        pointerStart = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
        dragging = false;
      });
      card.addEventListener('pointermove', function (ev) {
        if (!pointerStart || pointerStart.id !== ev.pointerId) return;
        const dx = ev.clientX - pointerStart.x;
        const dy = ev.clientY - pointerStart.y;
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          dragging = true;
          card.classList.add('is-dragging');
          card.style.transform = 'translateX(' + Math.min(0, dx) + 'px)';
          card.style.opacity = String(Math.max(0.35, 1 + dx / 420));
        }
      });
      function endDrag(ev) {
        if (!pointerStart || pointerStart.id !== ev.pointerId) return;
        const dx = ev.clientX - pointerStart.x;
        const wasDragging = dragging;
        pointerStart = null;
        dragging = false;
        card.classList.remove('is-dragging');
        if (wasDragging && dx <= -Config.swipeThreshold) {
          card.style.transform = '';
          card.style.opacity = '';
          skipNext();
        } else {
          card.style.transform = '';
          card.style.opacity = '';
        }
      }
      card.addEventListener('pointerup', endDrag);
      card.addEventListener('pointercancel', endDrag);
    }

    function showFeedback(ok, message, chosenNode, card) {
      answered = true;
      stopTimer();
      if (session.modeObj.quiz) {
        DOM.$$('.option-img, .option-text', card).forEach(function (node) {
          const isCorrect = node.dataset.correct === '1';
          if (isCorrect) node.classList.add('is-correct');
          if (!isCorrect && node === chosenNode) node.classList.add('is-wrong');
        });
      }
      card.appendChild(el('div', {
        class: 'feedback-bar ' + (ok ? 'feedback-bar--ok' : 'feedback-bar--bad'),
        text: message
      }));
      DOM.haptic(ok ? 10 : [18, 40, 18]);
      feedbackTimer = setTimeout(function () { advance(); }, Config.feedbackMs);
    }

    function markPassed(word) {
      if (!Array.isArray(session.passedKeys)) session.passedKeys = [];
      const key = PW.Id && PW.Id.normalizeWord ? PW.Id.normalizeWord(word.en) : String(word.en || '').toLowerCase();
      if (session.passedKeys.indexOf(key) === -1) session.passedKeys.push(key);
    }

    function onAnswer(isCorrect, chosenNode) {
      if (answered || leaving || paused || session.index >= session.queue.length) return;
      const card = DOM.$('.study-card', stage);
      if (!card) return;
      const item = session.queue[session.index];
      StudyService.recordResult(app.state, session, item, isCorrect ? 'correct' : 'wrong');
      if (isCorrect) markPassed(item.word);
      app.save();
      updateProgress();

      if (isCorrect) {
        showFeedback(true, '✓ 答对了！', chosenNode, card);
      } else {
        const msg = '✗ 已加入修改词库 · ' + item.word.en + ' ' + item.word.zh;
        showFeedback(false, msg, chosenNode, card);
        DOM.toast('已加入修改词库：' + item.word.en);
      }
    }

    function onTimeout() {
      if (answered || leaving || paused || session.index >= session.queue.length) return;
      const card = DOM.$('.study-card', stage);
      if (!card) return;
      const item = session.queue[session.index];
      // 3 秒门禁：所有模式超时一律判失败并收录错词库，直至通过为止
      StudyService.recordResult(app.state, session, item, 'timeout');
      app.save();
      updateProgress();
      showFeedback(false, '⏱ 超时 · 已加入修改词库 · ' + item.word.en, null, card);
      DOM.toast('超时已收录：' + item.word.en);
    }

    function skipNext() {
      if (answered || leaving || paused || session.index >= session.queue.length) return;
      const item = session.queue[session.index];
      if (session.modeObj.quiz) {
        // 答题模式点「下一个」视为放弃作答，按超时收录
        onTimeout();
        return;
      }
      // 3 秒内手动切换（左滑 / 点下一个）即判通过
      StudyService.recordResult(app.state, session, item, 'correct');
      markPassed(item.word);
      app.save();
      updateProgress();
      if (session.isMistakeBook) {
        const card = DOM.$('.study-card', stage);
        if (card) showFeedback(true, '✓ 已通过，移出修改词库 · ' + item.word.en, null, card);
        else advance();
      } else {
        advance();
      }
    }

    function advance() {
      if (leaving) return;
      stopTimer();
      clearTimeout(feedbackTimer);
      leaving = true;
      const card = DOM.$('.study-card', stage);
      if (card) card.classList.add('is-leaving');
      setTimeout(function () {
        leaving = false;
        answered = false;
        paused = false;
        session.index += 1;
        persist();
        if (session.index >= session.queue.length) {
          showComplete();
        } else {
          showCurrent();
        }
      }, card ? 170 : 0);
    }

    function showCurrent() {
      stage.innerHTML = '';
      const item = session.queue[session.index];
      if (item && item.word) {
        const key = PW.Id && PW.Id.normalizeWord
          ? PW.Id.normalizeWord(item.word.en)
          : String(item.word.en || '').toLowerCase();
        if (!Array.isArray(session.coveredKeys)) session.coveredKeys = [];
        if (session.coveredKeys.indexOf(key) === -1) session.coveredKeys.push(key);
      }
      if (!item.options && session.modeObj.quiz) {
        item.options = StudyService.buildOptions(item.word, StudyService.dedupeWords(
          PW.LibraryService.allWords(app.state)), [], Config.quizOptionCount);
      }
      remainingMs = totalMs;
      answered = false;
      paused = false;
      pauseBtn.textContent = '⏸';
      pauseBtn.style.display = '';
      applyHints();
      stage.appendChild(buildCard(item));
      updateProgress();
      startTimer();
    }

    function showComplete() {
      session.completed = true;
      // 整轮完成后保留记录， stats / passedKeys 落盘供对应模式页查看与重来
      if (StudyService.saveProgress) {
        StudyService.saveProgress(app.state, session);
      }
      StudyService.finishSession(app.state);
      const markRes = PW.ArticleService && PW.ArticleService.markFromSession
        ? PW.ArticleService.markFromSession(app.state, session)
        : { unlockedGroups: [] };
      const unlocked = Array.from(new Set(
        (markRes.unlockedGroups || []).concat(session.unlockedGroups || [])
      ));
      app.save();
      app.refreshTabbar();
      stopTimer();
      const st = session.stats;
      const done = el('div', { class: 'study-done' }, [
        el('div', { class: 'study-done__icon', text: st.wrong ? '💪' : '🎉' }),
        el('div', { class: 'study-done__title', text: st.wrong ? '这一轮完成啦！' : '太棒了，全部顺利过完！' }),
        el('div', { class: 'study-done__desc study-hint-el', text: session.libraryName + ' · ' + session.modeObj.name }),
        el('div', { class: 'study-done__stats' }, [
          el('div', { class: 'study-done__stat' }, [
            el('div', { class: 'study-done__num', text: String(st.total) }),
            el('div', { class: 'study-done__label', text: '速记词数' })
          ]),
          el('div', { class: 'study-done__stat' }, [
            el('div', { class: 'study-done__num', style: 'color:var(--green)', text: String(st.correct) }),
            el('div', { class: 'study-done__label', text: '答对' })
          ]),
          el('div', { class: 'study-done__stat' }, [
            el('div', { class: 'study-done__num', style: 'color:var(--coral)', text: String(st.newMistakes) }),
            el('div', { class: 'study-done__label', text: '新增错词' })
          ])
        ]),
        unlocked.length
          ? el('div', { class: 'study-done__unlock' }, [
            el('div', { class: 'study-done__unlock-icon', text: '📖' }),
            el('div', { class: 'study-done__unlock-title', text: '已解锁英文短文！' }),
            el('div', {
              class: 'study-done__unlock-desc',
              text: unlocked.length === 1
                ? '本组 5 种模式全部完成，已按本组单词生成英文文章与中文翻译'
                : '共解锁 ' + unlocked.length + ' 组英文文章与中文翻译'
            }),
            el('button', {
              type: 'button', class: 'btn btn--primary btn--block', text: unlocked.length === 1 ? '📖 立即阅读文章' : '📖 查看全部文章',
              onclick: function () {
                finish();
                app.openSubView(unlocked.length === 1 ? 'article-detail' : 'articles',
                  unlocked.length === 1 ? { libId: session.libraryId, groupIndex: unlocked[0] } : null);
              }
            })
          ])
          : null,
        el('div', { class: 'study-done__actions' }, [
          st.newMistakes > 0
            ? el('button', {
              type: 'button', class: 'btn btn--coral btn--block',
              text: '▶ 立即重学修改词库（' + app.state.mistakes.length + ' 词）',
              onclick: function () {
                finish();
                app.startStudy(Config.mistakeLibraryId, app.prefs.mode);
              }
            })
            : null,
          el('button', {
            type: 'button', class: 'btn btn--primary btn--block', text: '再来一轮',
            onclick: function () {
              finish();
              app.startStudy(session.libraryId, session.mode, { restart: true });
            }
          }),
          el('button', {
            type: 'button', class: 'btn btn--ghost btn--block', text: '返回首页',
            onclick: function () { finish(); }
          })
        ])
      ]);
      stage.innerHTML = '';
      stage.appendChild(done);
      controls.style.display = 'none';
      pauseBtn.style.display = 'none';
    }

    let finished = false;
    function finish() {
      if (finished || !app.studyActive) return;
      finished = true;
      leaving = true;
      answered = true;
      stopTimer();
      clearTimeout(feedbackTimer);
      try {
        app.exitStudy();
      } catch (err) {
        DOM.$$('#study-host').forEach(function (h) { if (h.parentNode) h.parentNode.removeChild(h); });
        const tabbar = DOM.$('#tabbar');
        if (tabbar) tabbar.style.display = '';
      }
    }

    showCurrent();
    return finish;
  }

  PW.Views = PW.Views || {};
  PW.Views.Study = { mount: mount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
