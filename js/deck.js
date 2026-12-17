// Hider card deck. Lives only on the hider's device (never in the share link).
window.Deck = (() => {
  const KEY = 'hs_deck';

  const DEFAULTS = {
    handLimit: 6,
    time: {
      small: [[2, 25], [4, 15], [6, 10], [8, 3], [12, 2]],
      medium: [[3, 25], [6, 15], [9, 10], [12, 3], [18, 2]],
      large: [[5, 25], [10, 15], [15, 10], [20, 3], [30, 2]],
    },
    powers: [
      { title: 'Veto', text: 'Refuse to answer the question you just got. You draw nothing for it.', count: 4 },
      { title: 'Randomize', text: 'Swap the question you just got for a random one of the same type, and answer that instead.', count: 4 },
      { title: 'Discard 1, draw 2', text: 'Discard one card from your hand, then draw two.', count: 4 },
      { title: 'Discard 2, draw 3', text: 'Discard two cards from your hand, then draw three.', count: 4 },
      { title: 'Bigger hand', text: 'Your hand limit goes up by one for the rest of the round.', count: 2, effect: 'hand' },
      { title: 'Duplicate', text: 'Play this as a copy of any other card in your hand.', count: 2 },
      { title: 'Relocate', text: 'Pick a new hiding zone and travel there. Seekers must stop and wait until you are settled.', count: 1 },
    ],
    curses: [
      { title: 'Curse of the Wrong Platform', text: 'Seekers must ride one stop in the wrong direction before continuing.', cost: 'Discard 1 card' },
      { title: 'Curse of the Brown Cheese', text: 'Seekers must buy and eat something with brunost before asking another question.', cost: 'Free' },
      { title: 'Curse of the Silent Carriage', text: 'Seekers may not speak to each other for 10 minutes. Writing notes is fine.', cost: 'Discard 1 card' },
      { title: 'Curse of the Fjord Postcard', text: 'Before their next question, seekers must send you a photo with the fjord visible in it.', cost: 'Discard 2 cards' },
      { title: 'Curse of the Paper Map', text: 'Seekers may not look at any map on their phones for 10 minutes.', cost: 'Discard 2 cards' },
      { title: 'Curse of the Stairwell', text: 'For 30 minutes, seekers must use stairs at every station. No escalators or lifts.', cost: 'Discard 1 card' },
      { title: 'Curse of the Dice Toll', text: 'Seekers roll a die and must stand still for twice that many minutes.', cost: 'Discard 1 card' },
      { title: 'Curse of the Statue Pose', text: 'Seekers must send a selfie copying the pose of a public statue before their next question.', cost: 'Free' },
      { title: 'Curse of the Short Hop', text: 'For 20 minutes, seekers may ride at most two stops before getting off and waiting for the next departure.', cost: 'Discard 1 card' },
      { title: 'Curse of the Couplet', text: 'Seekers must ask their next question as a rhyming couplet. If it does not rhyme, you may ignore it.', cost: 'Free' },
      { title: 'Curse of the Red Things', text: 'Seekers must photograph five different red objects before their next question.', cost: 'Discard 1 card' },
      { title: 'Curse of the New Station', text: 'Seekers must reach a station they have not visited yet within 15 minutes, or wait 10 minutes.', cost: 'Discard 2 cards' },
    ],
  };

  let st = load();

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.pile) return s; } catch (e) { }
    return null;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(st)); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function build(size, defs) {
    const cards = [];
    for (const [mins, n] of defs.time[size]) for (let i = 0; i < n; i++) cards.push({ kind: 'time', title: '+' + mins + ' min', mins });
    for (const p of defs.powers) for (let i = 0; i < (+p.count || 0); i++) cards.push({ kind: 'power', title: p.title, text: p.text, effect: p.effect });
    for (const c of defs.curses) for (let i = 0; i < (+c.count || 1); i++) cards.push({ kind: 'curse', title: c.title, text: c.text, cost: c.cost });
    shuffle(cards).forEach((c, i) => c.id = i + 1);
    return cards;
  }

  function reset(size) {
    const defs = st ? st.defs : clone(DEFAULTS);
    st = { size, defs, pile: build(size, defs), hand: [], discard: [], limit: defs.handLimit, pending: null };
    save();
  }
  function ensure(size) { if (!st) reset(size); }

  function draw(n, keep, reason) {
    const drawn = st.pile.splice(0, n);
    if (!drawn.length) { App.toast('The deck is empty'); return; }
    if (keep >= drawn.length) { st.hand.push(...drawn); App.toast('Drew ' + drawn.length + ' card(s)'); }
    else st.pending = { drawn, keep, chosen: [], reason };
    save();
  }

  function cardHtml(c, actions) {
    const e = App.esc;
    return `<div class="card ${c.kind}">
      <div class="card-top"><span class="card-kind">${c.kind === 'time' ? 'Time bonus' : c.kind === 'power' ? 'Powerup' : 'Curse'}</span>${c.cost ? `<span class="card-cost">${e(c.cost)}</span>` : ''}</div>
      <div class="card-title">${e(c.title)}</div>
      ${c.text ? `<div class="card-text">${e(c.text)}</div>` : ''}
      ${actions ? `<div class="card-actions">${actions}</div>` : ''}
    </div>`;
  }

  let editing = false;

  function render(el, size) {
    ensure(size);
    const e = App.esc;
    const bonus = st.hand.filter(c => c.kind === 'time').reduce((s, c) => s + c.mins, 0);
    let h = '';
    if (st.size !== size) h += `<div class="note warn">Deck was built for ${e(st.size)} game. <button data-d="rebuild">Rebuild for ${e(size)}</button></div>`;

    if (st.pending) {
      const p = st.pending;
      h += `<h3>${e(p.reason || 'Drawn cards')}: keep ${p.keep} of ${p.drawn.length}</h3><div class="cards">`;
      p.drawn.forEach((c, i) => {
        const on = p.chosen.includes(i);
        h += `<div class="pick ${on ? 'on' : ''}" data-d="choose" data-i="${i}">${cardHtml(c)}</div>`;
      });
      h += `</div><button class="primary" data-d="confirm" ${p.chosen.length === Math.min(p.keep, p.drawn.length) ? '' : 'disabled'}>Keep selected</button>`;
      el.innerHTML = h;
      return;
    }

    h += `<div class="row stats"><span>Hand <b>${st.hand.length}/${st.limit}</b></span><span>Deck <b>${st.pile.length}</b></span><span>Time bonus <b>+${bonus} min</b></span></div>`;
    if (st.hand.length > st.limit) h += `<div class="note warn">Over your hand limit: discard ${st.hand.length - st.limit} card(s).</div>`;

    h += `<h3>Draw for an answered question</h3><div class="btngrid">`;
    for (const [k, q] of Object.entries(App.QTYPES)) h += `<button data-d="drawq" data-k="${k}">${e(q.label)}<small>draw ${q.draw}, keep ${q.keep}</small></button>`;
    h += `</div><div class="row"><button data-d="draw1">Draw 1 card</button></div>`;

    h += `<h3>Your hand</h3>`;
    if (!st.hand.length) h += `<p class="muted">No cards yet.</p>`;
    h += `<div class="cards">`;
    for (const c of st.hand) {
      const play = c.kind === 'time' ? '' : `<button data-d="play" data-id="${c.id}">Play</button>`;
      h += cardHtml(c, play + `<button data-d="discard" data-id="${c.id}">Discard</button>`);
    }
    h += `</div>`;

    h += `<details ${editing ? 'open' : ''} id="deckEdit"><summary>Edit cards</summary>${editorHtml()}</details>`;
    h += `<div class="row"><button class="danger" data-d="rebuild">Reset deck (new shuffle)</button></div>`;
    el.innerHTML = h;
  }

  function editorHtml() {
    const e = App.esc, d = st.defs;
    let h = `<p class="muted">Changes apply when you press Save and reset.</p>`;
    h += `<label>Hand limit <input type="number" min="1" max="20" data-ed="limit" value="${d.handLimit}"></label>`;
    h += `<h4>Time bonuses (${e(st.size)} game)</h4><div class="edtime">`;
    d.time[st.size].forEach(([m, n], i) => {
      h += `<label>+<input type="number" min="1" data-ed="tm" data-i="${i}" value="${m}"> min x <input type="number" min="0" data-ed="tn" data-i="${i}" value="${n}"></label>`;
    });
    h += `</div><h4>Powerups</h4>`;
    d.powers.forEach((p, i) => {
      h += `<div class="edcard"><input data-ed="pt" data-i="${i}" value="${e(p.title)}"><textarea data-ed="px" data-i="${i}">${e(p.text)}</textarea>
        <label>Copies <input type="number" min="0" data-ed="pn" data-i="${i}" value="${p.count}"></label><button data-d="delp" data-i="${i}">Remove</button></div>`;
    });
    h += `<button data-d="addp">Add powerup</button><h4>Curses</h4>`;
    d.curses.forEach((c, i) => {
      h += `<div class="edcard"><input data-ed="ct" data-i="${i}" value="${e(c.title)}"><textarea data-ed="cx" data-i="${i}">${e(c.text)}</textarea>
        <label>Casting cost <input data-ed="cc" data-i="${i}" value="${e(c.cost || '')}"></label><button data-d="delc" data-i="${i}">Remove</button></div>`;
    });
    h += `<button data-d="addc">Add curse</button>
      <div class="row"><button class="primary" data-d="savedefs">Save and reset deck</button><button data-d="defaults">Restore default cards</button></div>`;
    return h;
  }

  function readEditor(el) {
    const d = st.defs;
    el.querySelectorAll('[data-ed]').forEach(inp => {
      const i = +inp.dataset.i, v = inp.value;
      switch (inp.dataset.ed) {
        case 'limit': d.handLimit = Math.max(1, +v || 6); break;
        case 'tm': d.time[st.size][i][0] = Math.max(1, +v || 1); break;
        case 'tn': d.time[st.size][i][1] = Math.max(0, +v || 0); break;
        case 'pt': d.powers[i].title = v; break;
        case 'px': d.powers[i].text = v; break;
        case 'pn': d.powers[i].count = Math.max(0, +v || 0); break;
        case 'ct': d.curses[i].title = v; break;
        case 'cx': d.curses[i].text = v; break;
        case 'cc': d.curses[i].cost = v; break;
      }
    });
  }

  function onClick(btn, el, size) {
    const a = btn.dataset.d, id = +btn.dataset.id;
    const take = () => { const i = st.hand.findIndex(c => c.id === id); return i < 0 ? null : st.hand.splice(i, 1)[0]; };
    const inEditor = btn.closest('#deckEdit');
    if (inEditor) { readEditor(el); editing = true; }
    switch (a) {
      case 'drawq': { const q = App.QTYPES[btn.dataset.k]; draw(q.draw, q.keep, q.label + ' answered'); break; }
      case 'draw1': draw(1, 1); break;
      case 'choose': {
        const p = st.pending, i = +btn.dataset.i, at = p.chosen.indexOf(i);
        if (at >= 0) p.chosen.splice(at, 1); else if (p.chosen.length < p.keep) p.chosen.push(i);
        break;
      }
      case 'confirm': {
        const p = st.pending;
        p.drawn.forEach((c, i) => (p.chosen.includes(i) ? st.hand : st.discard).push(c));
        st.pending = null;
        break;
      }
      case 'play': {
        const c = take(); if (!c) break;
        st.discard.push(c);
        if (c.effect === 'hand') st.limit++;
        App.toast(c.kind === 'curse' ? 'Curse cast. Add a timer under Timers if it needs one.' : 'Played ' + c.title);
        break;
      }
      case 'discard': { const c = take(); if (c) st.discard.push(c); break; }
      case 'rebuild':
        if (!confirm('Shuffle a fresh deck? Your hand and discards are cleared.')) return;
        editing = false; reset(size); break;
      case 'addp': st.defs.powers.push({ title: 'New powerup', text: '', count: 1 }); break;
      case 'delp': st.defs.powers.splice(+btn.dataset.i, 1); break;
      case 'addc': st.defs.curses.push({ title: 'Curse of ...', text: '', cost: 'Free' }); break;
      case 'delc': st.defs.curses.splice(+btn.dataset.i, 1); break;
      case 'savedefs':
        if (!confirm('Save cards and shuffle a fresh deck? Your hand is cleared.')) return;
        editing = false; reset(size); App.toast('Deck saved'); break;
      case 'defaults':
        if (!confirm('Replace all card texts with the defaults?')) return;
        st.defs = clone(DEFAULTS); break;
      default: return;
    }
    save();
    render(el, size);
  }

  function drawFor(k, size) {
    ensure(size);
    const q = App.QTYPES[k];
    draw(q.draw, q.keep, q.label + ' answered');
  }

  return { render, onClick, drawFor, bonusMins: () => st ? st.hand.filter(c => c.kind === 'time').reduce((s, c) => s + c.mins, 0) : 0 };
})();
