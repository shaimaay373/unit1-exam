/* Electronic exam: loads data/u{unit}.json, draws questions for the chosen exam, grades automatically.
   Page config comes from window.EXAM = { unit: 1..4, exam: 1 | 2 }. */
(() => {
  'use strict';
  const CFG = window.EXAM || { unit: 1, exam: 1 };
  const ORD = { 1: 'الأول', 2: 'الثاني' };
  const EXAM_MIN = 45;
  const WA = '201009674380';
  const LET = ['أ', 'ب', 'ج', 'د'];
  const app = document.getElementById('app');
  const SK = `sy-exam-u${CFG.unit}-e${CFG.exam}`;
  const sum = a => a.reduce((x, y) => x + y, 0);

  let UNIT = null, LESSONS = [], PLAN = null, TOTAL = 0, NM = 0;
  let POOL = [], BY = {}, tick = null;
  let S = { phase: 'start', name: '', mode: 'exam', items: [], cur: 0, t0: 0, t1: 0, end: 0, confirm: false, filter: 'all', timeUp: false };

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = sec => { sec = Math.max(0, sec | 0); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lc = c => `<bdi dir="ltr">${c}</bdi>`;
  const qn = n => n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالين' : n <= 10 ? n + ' أسئلة' : n + ' سؤالًا';
  const save = () => { try { sessionStorage.setItem(SK, JSON.stringify(S)); } catch (e) {} };
  const okIdx = it => it.ord.indexOf(BY[it.id].a);
  const optTxt = (it, i) => BY[it.id].o[it.ord[i]];
  const otherHref = () => `u${CFG.unit}-exam${CFG.exam === 1 ? 2 : 1}.html`;

  function buildExam() {
    const items = [];
    for (const type of ['m', 't']) {
      for (let l = 0; l < LESSONS.length; l++) {
        const pick = shuffle(POOL.filter(q => q.l === l && q.t === type)).slice(0, PLAN[type][l]);
        pick.forEach(q => items.push({ id: q.id, ord: type === 'm' ? shuffle([0, 1, 2, 3]) : [0, 1], pick: -1 }));
      }
    }
    return items;
  }

  function calc() {
    const by = LESSONS.map(l => ({ c: l.c, t: l.t, ok: 0, n: 0 }));
    let score = 0, skipped = 0;
    S.items.forEach(it => {
      const q = BY[it.id], right = it.pick === okIdx(it);
      by[q.l].n++;
      if (it.pick < 0) skipped++;
      if (right) { score++; by[q.l].ok++; }
    });
    const total = S.items.length;
    return { score, total, skipped, wrong: total - score - skipped, pct: Math.round(score / total * 100), by };
  }

  function grade(p) {
    if (p >= 90) return { t: 'ممتاز', c: '#2f8f6b' };
    if (p >= 80) return { t: 'جيد جدًا', c: '#3b8a4e' };
    if (p >= 65) return { t: 'جيد', c: '#c58a2d' };
    if (p >= 50) return { t: 'مقبول', c: '#d17a2a' };
    return { t: 'يحتاج إلى مراجعة', c: '#c0392b' };
  }

  /* ---------- views ---------- */
  function viewStart() {
    const les = LESSONS.map((l, i) => `<li><span class="lc">${l.c}</span><span class="ln">${esc(l.t)}</span><span class="lq">${PLAN.m[i] + PLAN.t[i]} سؤال</span></li>`).join('');
    return `<div class="wrap">
      <a class="back" href="index.html">كل الامتحانات</a>
      <header class="top">
        <img class="logo" src="assets/logo.png" alt="شعار Shaimaa Yasser">
        <div class="kick">سلسلة SY التعليمية · البرمجة والذكاء الاصطناعي</div>
        <h1>امتحان ${UNIT.ar}</h1>
        <p class="sub">${esc(UNIT.name)} · الامتحان ${ORD[CFG.exam]} · الصف الثاني الثانوي</p>
      </header>
      <div class="facts">
        <div class="fact"><b>${TOTAL}</b><span>سؤالًا</span></div>
        <div class="fact"><b>${EXAM_MIN}</b><span>دقيقة</span></div>
        <div class="fact"><b>${TOTAL}</b><span>درجة كاملة</span></div>
        <div class="fact"><b>فوري</b><span>تصحيح تلقائي</span></div>
      </div>
      <div class="stack">
        <section class="card"><h2 class="h2">محتوى الامتحان</h2>
          <ul class="les">${les}</ul>
          <p style="margin:10px 0 0;font-size:13.5px;color:var(--mut);font-weight:600">${NM} سؤال اختيار من متعدد و${TOTAL - NM} سؤال صح أو خطأ. تتغير الأسئلة وترتيب الاختيارات في كل محاولة.</p>
        </section>
        <section class="card">
          <label class="fld" for="stu-name">اسم الطالب</label>
          <input class="txt" id="stu-name" type="text" autocomplete="name" placeholder="اكتب اسمك الثلاثي" value="${esc(S.name)}">
          <h2 class="h2" style="margin-top:16px">طريقة الحل</h2>
          <div class="modes">
            <div><input type="radio" name="mode" id="mode-exam" value="exam" ${S.mode === 'exam' ? 'checked' : ''}><label for="mode-exam"><b>امتحان</b><span>عداد ${EXAM_MIN} دقيقة، وتظهر النتيجة والإجابات بعد التسليم.</span></label></div>
            <div><input type="radio" name="mode" id="mode-prac" value="practice" ${S.mode === 'practice' ? 'checked' : ''}><label for="mode-prac"><b>تدريب</b><span>بدون وقت، ويظهر التصحيح مع الشرح بعد كل سؤال.</span></label></div>
          </div>
          <p class="err" id="err" role="alert"></p>
          <button class="btn gold go" data-act="start" type="button">ابدأ</button>
        </section>
      </div>
    </div>`;
  }

  function viewExam() {
    const n = S.items.length, it = S.items[S.cur], q = BY[it.id], tf = q.t === 't';
    const prac = S.mode === 'practice', picked = it.pick >= 0, ok = okIdx(it);
    const answered = S.items.filter(x => x.pick >= 0).length;
    const locked = prac && picked;
    const opts = it.ord.map((oi, i) => {
      let cls = '';
      if (prac && picked) cls = i === ok ? 'ok' : (i === it.pick ? 'bad' : 'dim');
      else if (it.pick === i) cls = 'sel';
      const lab = tf ? '' : `<span class="lt">${LET[i]}</span>`;
      return `<button type="button" class="opt ${tf ? 'tf' : ''} ${cls} ${locked ? 'lock' : ''}" data-act="pick" data-i="${i}" aria-pressed="${it.pick === i}">${lab}<span class="tx">${esc(q.o[oi])}</span></button>`;
    }).join('');
    let fb = '';
    if (locked) {
      const right = it.pick === ok;
      fb = `<div class="fb ${right ? 'ok' : 'bad'}" role="status"><b>${right ? 'إجابة صحيحة' : 'الإجابة غير صحيحة'}</b><p>الإجابة الصحيحة: ${esc(optTxt(it, ok))}</p>${q.w ? `<p>${esc(q.w)}</p>` : ''}</div>`;
    }
    const map = S.items.map((x, i) => {
      let c = 'gn';
      if (prac && x.pick >= 0) c += x.pick === okIdx(x) ? ' r' : ' w';
      else if (x.pick >= 0) c += ' done';
      if (i === S.cur) c += ' cur';
      return `<button type="button" class="${c}" data-act="go" data-i="${i}" aria-label="سؤال ${i + 1}">${i + 1}</button>`;
    }).join('');
    const left = Math.round((S.end - Date.now()) / 1000);
    const last = S.cur === n - 1;
    const modal = S.confirm ? (() => {
      const un = n - answered;
      return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt"><div class="box"><h3 id="mt">تسليم الامتحان</h3>
        <p>${un ? `لم تجب عن ${qn(un)}. الأسئلة غير المجاب عنها تُحسب خطأ.` : 'أجبت عن جميع الأسئلة. سيتم التصحيح فور التسليم.'}</p>
        <div class="row"><button class="btn ghost" type="button" data-act="cancel">متابعة الحل</button><button class="btn gold" type="button" data-act="submit">سلّم الآن</button></div></div></div>`;
    })() : '';
    return `<header class="bar"><div class="bar-in">
        <img class="mini" src="assets/logo.png" alt="">
        <div class="cnt">سؤال <b>${S.cur + 1}</b> من ${n}</div>
        ${prac ? '<div class="tm prac">وضع التدريب</div>' : `<div class="tm ${left <= 300 ? 'low' : ''}" id="tm" aria-label="الوقت المتبقي">${fmt(left)}</div>`}
      </div><div class="prog"><i style="width:${answered / n * 100}%"></i></div></header>
      <div class="wrap" style="padding-top:0">
        <section class="card qcard">
          <div class="chips"><span class="chip">${S.cur < NM ? 'الجزء الأول · اختيار من متعدد' : 'الجزء الثاني · صح أو خطأ'}</span><span class="chip g">الدرس ${lc(LESSONS[q.l].c)}</span></div>
          <p class="qt">${esc(q.q)}</p>
          <div class="opts ${tf ? 'two' : ''}">${opts}</div>
          ${fb}
        </section>
        <div class="nav">
          <button class="btn ghost" type="button" data-act="prev" ${S.cur === 0 ? 'disabled' : ''}>السابق</button>
          ${last ? '<button class="btn gold" type="button" data-act="ask">إنهاء وتسليم</button>' : '<button class="btn" type="button" data-act="next">التالي</button>'}
        </div>
        <section class="card map"><h3>خريطة الأسئلة <span>أُجيب ${answered} من ${n}</span></h3><div class="grid">${map}</div>
          <div class="submit-row"><button class="btn ghost" type="button" data-act="ask" style="width:100%">${prac ? 'إنهاء التدريب وعرض النتيجة' : 'تسليم الامتحان'}</button></div>
        </section>
      </div>${modal}`;
  }

  function viewResult() {
    const r = calc(), g = grade(r.pct), prac = S.mode === 'practice';
    const C = 2 * Math.PI * 52, off = (C * (1 - r.pct / 100)).toFixed(1);
    const spent = Math.round((S.t1 - S.t0) / 1000);
    const bars = r.by.map(b => {
      const p = b.n ? Math.round(b.ok / b.n * 100) : 0;
      return `<div class="lb ${p >= 75 ? '' : p >= 50 ? 'mid' : 'low'}"><div class="t"><span>الدرس ${lc(b.c)} · ${esc(b.t)}</span><em>${b.ok} من ${b.n}</em></div><div class="tr"><i style="width:${p}%"></i></div></div>`;
    }).join('');
    const weak = r.by.filter(b => b.n && b.ok / b.n < 0.6).map(b => 'الدرس ' + lc(b.c));
    const advice = weak.length
      ? `<p class="advice">راجع: ${weak.join(' و')}. ثم أعد المحاولة بأسئلة جديدة.</p>`
      : `<p class="advice good">مستوى ممتاز في كل الدروس. جرّب محاولة أخرى بأسئلة جديدة للتثبيت.</p>`;
    const msg = `السلام عليكم يا مس شيماء\nالطالب: ${S.name.trim()}\n${UNIT.ar} (${UNIT.name}) · الامتحان ${ORD[CFG.exam]}\nالدرجة: ${r.score} من ${r.total} (${r.pct}%)\nالوقت: ${fmt(spent)}`;
    const wa = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
    const items = S.items.map((it, i) => ({ it, i })).filter(({ it }) => S.filter === 'all' || it.pick !== okIdx(it));
    const rv = items.map(({ it, i }) => {
      const q = BY[it.id], ok = okIdx(it), right = it.pick === ok, skip = it.pick < 0;
      const cls = right ? 'r-ok' : skip ? 'r-skip' : 'r-bad';
      const lines = right
        ? `<p class="ln g">إجابتك: ${esc(optTxt(it, ok))}</p>`
        : `<p class="ln r">إجابتك: ${skip ? 'لم تجب عن السؤال' : esc(optTxt(it, it.pick))}</p><p class="ln g">الإجابة الصحيحة: ${esc(optTxt(it, ok))}</p>`;
      return `<article class="rv ${cls}"><div class="rv-h"><span class="rn">${i + 1}</span><span class="rl">الدرس ${lc(LESSONS[q.l].c)}</span><span class="rs">${right ? 'صحيحة' : skip ? 'لم تُجَب' : 'خاطئة'}</span></div><p class="rq">${esc(q.q)}</p>${lines}${q.w ? `<p class="why">${esc(q.w)}</p>` : ''}</article>`;
    }).join('') || '<p class="advice good" style="text-align:center">لا توجد أخطاء. كل إجاباتك صحيحة.</p>';
    return `<div class="wrap res">
      <section class="card">
        ${S.timeUp ? '<div class="banner">انتهى الوقت وتم تسليم الامتحان تلقائيًا.</div>' : ''}
        <svg class="ring" viewBox="0 0 120 120" role="img" aria-label="الدرجة ${r.score} من ${r.total}" style="--g:${g.c}"><circle class="rg0" cx="60" cy="60" r="52"/><circle class="rg1" cx="60" cy="60" r="52" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off}" transform="rotate(-90 60 60)"/><text class="rt1" x="60" y="62" text-anchor="middle">${r.score}</text><text class="rt2" x="60" y="82" text-anchor="middle">من ${r.total}</text></svg>
        <h2 style="color:${g.c}">${g.t} · ${r.pct}%</h2>
        <p class="who">${esc(S.name.trim() || 'طالب')} · ${UNIT.ar} · الامتحان ${ORD[CFG.exam]}${prac ? ' · تدريب' : ''}</p>
        <div class="stats">
          <div class="stat ok"><b>${r.score}</b><span>صحيحة</span></div>
          <div class="stat bad"><b>${r.wrong}</b><span>خاطئة</span></div>
          <div class="stat"><b>${r.skipped}</b><span>بدون إجابة</span></div>
          <div class="stat"><b>${fmt(spent)}</b><span>الوقت المستغرق</span></div>
        </div>
      </section>
      <section class="card" style="margin-top:14px"><h2 class="h2" style="text-align:right">النتيجة حسب الدرس</h2><div class="lesbars">${bars}</div>${advice}</section>
      <div class="acts">
        ${prac ? '' : `<a class="btn wa" href="${wa}" target="_blank" rel="noopener">أرسل نتيجتي للمعلمة على واتساب</a><p class="note">يفتح واتساب برسالة جاهزة فيها اسمك ودرجتك. أو أرسلها يدويًا على 01009674380.</p>`}
        <button class="btn gold" type="button" data-act="again">محاولة جديدة بأسئلة مختلفة</button>
        <a class="btn ghost" href="${otherHref()}">الامتحان ${ORD[CFG.exam === 1 ? 2 : 1]} ${UNIT.ar.replace(/^الوحدة/, 'للوحدة')}</a>
        <a class="btn ghost" href="index.html">كل الامتحانات</a>
      </div>
      <section style="margin-top:20px;text-align:right"><h2 class="h2">مراجعة الإجابات</h2>
        <div class="filters"><button type="button" class="fl" data-act="filter" data-v="all" aria-pressed="${S.filter === 'all'}">كل الأسئلة (${r.total})</button><button type="button" class="fl" data-act="filter" data-v="wrong" aria-pressed="${S.filter === 'wrong'}">الأخطاء فقط (${r.total - r.score})</button></div>
        ${rv}
      </section>
    </div>`;
  }

  /* ---------- flow ---------- */
  function render() {
    stopTick();
    app.innerHTML = S.phase === 'exam' ? viewExam() : S.phase === 'result' ? viewResult() : viewStart();
    const sg = $('sign'); if (sg) sg.style.display = S.phase === 'exam' ? 'none' : '';
    if (S.phase === 'exam' && S.mode === 'exam') startTick();
    save();
  }
  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
  function startTick() {
    tick = setInterval(() => {
      const left = Math.round((S.end - Date.now()) / 1000), el = $('tm');
      if (el) { el.textContent = fmt(left); el.classList.toggle('low', left <= 300); }
      if (left <= 0) finish(true);
    }, 1000);
  }
  function begin() {
    S.items = buildExam(); S.cur = 0; S.phase = 'exam'; S.t0 = Date.now(); S.t1 = 0; S.confirm = false; S.timeUp = false; S.filter = 'all';
    S.end = S.mode === 'exam' ? S.t0 + EXAM_MIN * 60000 : 0;
    render(); window.scrollTo(0, 0);
  }
  function finish(timeUp) {
    S.phase = 'result'; S.t1 = Math.min(Date.now(), S.end || Date.now()); S.confirm = false; S.timeUp = !!timeUp;
    render(); window.scrollTo(0, 0);
  }

  app.addEventListener('input', e => { if (e.target.id === 'stu-name') { S.name = e.target.value; save(); } });
  app.addEventListener('change', e => { if (e.target.name === 'mode') { S.mode = e.target.value; save(); } });
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const act = b.dataset.act, i = +b.dataset.i;
    if (act === 'start') {
      if (S.mode === 'exam' && S.name.trim().length < 2) {
        $('err').textContent = 'اكتب اسمك أولًا لبدء الامتحان.'; $('stu-name').focus(); return;
      }
      begin();
    } else if (act === 'pick') {
      const it = S.items[S.cur];
      if (S.mode === 'practice' && it.pick >= 0) return;
      it.pick = (S.mode === 'exam' && it.pick === i) ? -1 : i; render();
    } else if (act === 'next') { S.cur = Math.min(S.items.length - 1, S.cur + 1); render(); window.scrollTo(0, 0); }
    else if (act === 'prev') { S.cur = Math.max(0, S.cur - 1); render(); window.scrollTo(0, 0); }
    else if (act === 'go') { S.cur = i; render(); window.scrollTo(0, 0); }
    else if (act === 'ask') { S.confirm = true; render(); }
    else if (act === 'cancel') { S.confirm = false; render(); }
    else if (act === 'submit') { finish(false); }
    else if (act === 'filter') { S.filter = b.dataset.v; render(); }
    else if (act === 'again') { S.phase = 'start'; S.items = []; render(); window.scrollTo(0, 0); }
  });

  function boot() {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(SK) || 'null'); } catch (e) {}
    if (d && d.phase) Object.assign(S, d);
    if (!S.items.every(x => BY[x.id])) S = Object.assign(S, { phase: 'start', items: [] });
    if (S.phase !== 'start' && !S.items.length) S.phase = 'start';
    if (S.phase === 'exam' && S.mode === 'exam' && S.end && Date.now() >= S.end) return finish(true);
    render();
  }

  fetch(`data/u${CFG.unit}.json`).then(r => { if (!r.ok) throw new Error('http'); return r.json(); }).then(d => {
    UNIT = d.unit; LESSONS = UNIT.lessons; PLAN = UNIT.plan;
    NM = sum(PLAN.m); TOTAL = NM + sum(PLAN.t);
    POOL = d.q.filter(q => q.h === CFG.exam - 1);
    BY = Object.fromEntries(POOL.map(q => [q.id, q]));
    boot();
  }).catch(() => {
    app.innerHTML = '<div class="wrap"><section class="card" style="text-align:center"><h2 class="h2">تعذر تحميل الأسئلة</h2><p>تأكد من الاتصال بالإنترنت ثم أعد تحميل الصفحة.</p></section></div>';
  });
})();
