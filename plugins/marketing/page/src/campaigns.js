// @ts-check
// The desk's Chiến dịch tab: the list, a campaign's sheet and "Tạo chiến dịch", drawn with the desk's parts (u). Reads
// are page_view {page: 'campaigns'}; writes are the campaign_save and campaign_refresh ops.
import * as M from './model.js';
import * as C from './campaign-model.js';

/** The list, or one campaign with its links and numbers. */
export function read(/** @type {any} */ u, /** @type {string} */ campaign = '') {
  return u.soot.view('view', { args: campaign ? { page: 'campaigns', campaign } : { page: 'campaigns' } }).then(M.output);
}

export function view(/** @type {any} */ v, /** @type {any} */ u) {
  const { h, ic, btn, row, S } = u;
  if (v.empty) {
    return h('section', null, h('div', { class: 'mk-emptystate' },
      h('h2', null, 'Chưa có chiến dịch nào'),
      h('p', null, 'Chiến dịch gom các bài có chung một mục tiêu, như bán bánh Tết. Đội viết bài, bạn thấy đã đi tới đâu.'),
      btn('Tạo chiến dịch', () => u.openSheet('campaign-new', null), { cls: 'primary', icon: 'plus', k: 'campaign:first' })));
  }
  const kids = [];
  for (const p of C.PHASES) {
    const items = v.items.filter(c => c.phase === p.id);
    if (!items.length) continue;
    const shown = p.id === 'done' && !S.more.campaigns ? items.slice(0, C.DONE_SHOWN) : items;
    kids.push(h('div', { class: 'mk-group' }, ic(p.icon, 's12'), `${p.label} · ${items.length}`),
      ...shown.map(c => row({ title: c.name, sub: C.rowSub(c), wrap: true, k: `campaign:${c.id}`, onClick: () => u.openSheet('campaign', c.id) })));
    if (items.length > shown.length) kids.push(h('div', { class: 'mk-more' }, btn(`Xem ${items.length - shown.length} chiến dịch nữa`, () => { S.more.campaigns = true; u.renderMain(); }, { cls: 'link', k: 'campaign:more' })));
  }
  return h('section', { class: 'mk-card' }, ...kids);
}

export function loading(/** @type {any} */ u) {
  const { h, skRow } = u;
  return h('section', { class: 'mk-card', 'aria-busy': 'true', 'aria-label': 'Đang mở chiến dịch' },
    h('div', { class: 'mk-group' }, h('span', { class: 'mk-sk w20 h10' })), skRow(), skRow(), skRow());
}

/** The fix for a failure only Kho khóa can mend. */
const keyButton = (/** @type {any} */ u) => u.btn('Mở Kho khóa', () => u.soot.open(C.KEY_LINK), { icon: 'key', k: 'campaign:key' });

/** A campaign_save from the sheet of a saved campaign: true once the tool answered. */
async function save(/** @type {any} */ s, /** @type {any} */ campaign, /** @type {any} */ button, /** @type {any} */ u) {
  const out = await u.act('campaign_save', { campaign }, button, {
    onError: (/** @type {any} */ e) => { if (!C.keyNeeded(e?.code)) return false; s.form.keyFix = true; u.redraw(); return true; },
  });
  if (!out) return null;
  s.form.keyFix = C.keyNeeded(out.links_error?.code);
  return out;
}

export function sheet(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, ic, btn, row, cm, tag, notice } = u;
  const d = s.data, c = d.campaign, f = s.form;
  const failed = d.read && !d.read.ok;
  const reread = async (/** @type {any} */ button) => {
    const out = await u.act('campaign_refresh', { campaign_id: c.id }, button, {
      onError: (/** @type {any} */ e) => { if (!C.keyNeeded(e?.code)) return false; f.keyFix = true; u.redraw(); return true; },
    });
    if (!out) return;
    if (out.read?.ok) u.toast('Đã đọc lại số.');
    u.load({ quiet: true });
  };
  const link = btn('Đọc lại số', () => reread(link), { cls: 'link', k: 'campaign:refresh' });
  const pct = C.goalPct(c.goal);
  const unit = C.GOAL_UNIT[c.goal.metric];
  const body = [h('div', { class: 'mk-sec' }, h('h3', null, 'Mục tiêu', h('span', { class: 'sp' }), d.counts && !failed ? link : null),
    h('div', { class: 'mk-goal' }, h('div', { class: 'v num' }, `${C.goalValue(c.goal)} `, h('small', null, unit)),
      // A <progress>, not a sized box: the frame's CSP allows no style from the page.
      pct === null ? null : h('progress', { max: '100', value: String(pct), 'aria-label': `${C.goalValue(c.goal)} ${unit}` }),
      h('p', { class: 'mk-fine' }, C.goalFine(c, d.totals))))];
  if (failed) {
    const again = btn('Thử lại', () => reread(again), { icon: 'refresh', k: 'campaign:retry' });
    body.push(notice('partial', 'x_circle', 'Chưa đọc được số đăng ký và lượt bấm', C.readWhy(d.read), h('div', { class: 'row' }, C.keyNeeded(d.read.error?.code) || f.keyFix ? keyButton(u) : null, again)));
  } else if (f.keyFix) {
    body.push(notice('warn', 'key', 'Khóa API của sản phẩm chưa dùng được', 'Nhập hoặc thay khóa trong Kho khóa rồi bấm lại.', keyButton(u)));
  }
  if (d.links_missing.length) {
    const who = d.links_missing.join(', ');
    const make = btn('Tạo link', async () => {
      const out = await save(s, C.campaignAgain(c), make, u);
      if (!out) return;
      if (out.links_error) u.toast(`Chưa tạo được link: ${out.links_error.message}`, 'err');
      u.load({ quiet: true });
    }, { icon: 'link', k: 'campaign:links' });
    body.push(notice('warn', 'info', `${who} chưa có link`, `Lượt bấm từ ${who} chưa đếm được.`, make));
  }
  // One row per channel: its link, and its own numbers once there is more than one channel to compare.
  const rows = d.rows.map(r => {
    const url = d.links.find(l => l.channel === r.channel)?.url;
    const copy = url ? u.copyBtn(url, 'Chép link', `campaign:copy:${r.channel}`) : null;
    copy?.setAttribute('aria-label', `Chép link ${r.label}`);
    return row({ lead: cm(C.platformOf(r.channel)), title: r.label, sub: d.rows.length > 1 ? C.channelSub(r, d.counts) : null, wrap: true,
      end: url ? [copy, btn('', () => u.soot.open(url), { cls: 'ico', icon: 'ext', aria: `Mở link ${r.label}`, title: 'Mở link', k: `campaign:open:${r.channel}` })] : null });
  });
  body.push(h('div', { class: 'mk-sec' }, h('h3', null, ic('link', 's12'), d.links.length ? 'Link của chiến dịch' : 'Kênh'), h('div', { class: 'mk-plan' }, ...rows),
    d.links.length ? h('p', { class: 'mk-fine' }, 'Đội tự gắn link vào bài. Bạn tự đăng thì chép link của kênh đó.') : null));
  if (d.counts) {
    body.push(h('details', { class: 'mk-support', open: f.tokensOpen ? '' : null, ontoggle: (/** @type {any} */ e) => { f.tokensOpen = e.target.open; } },
      h('summary', null, 'Lượng AI đã dùng'), h('p', { class: 'mk-fine' }, C.tokenLine(c))));
  }
  return { title: c.name, sub: [tag(c.phase_label, c.phase === 'running' ? 'ok' : 'idle'), h('span', null, '·'), h('span', null, C.dayRange(c.starts, c.ends))], body, foot: foot(s, u), w: 'w520' };
}

/** Stop or ask while it runs, resume once stopped, nothing once done. */
function foot(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, btn, S } = u;
  const d = s.data, c = d.campaign, f = s.form;
  if (c.phase === 'done') return null;
  if (c.phase === 'stopped') {
    const resume = btn('Chạy lại', async () => {
      if (!(await save(s, C.campaignAgain(c, { state: 'active' }), resume, u))) return;
      u.toast('Chiến dịch chạy lại.');
      u.load({ quiet: true });
    }, { cls: 'primary', icon: 'play', k: 'campaign:resume' });
    return [h('span', { class: 'note' }), resume];
  }
  const stop = btn('Dừng chiến dịch', () => u.armed(`campaign:${c.id}`, stop, 'Dừng chiến dịch', async () => {
    if (!(await save(s, C.campaignAgain(c, { state: 'stopped' }), stop, u))) return;
    u.toast('Đã dừng chiến dịch. Bài đã đăng hoặc đã lên lịch vẫn giữ nguyên.');
    u.load({ quiet: true });
  }), { cls: 'quiet mk-sf-left', icon: 'stop', k: 'campaign:stop' });
  const key = `ask-campaign:${c.id}`;
  const write = btn(f.asked ? 'Đã nhờ đội' : 'Nhờ đội viết bài', async () => {
    if (S.busy[key]) return;
    S.busy[key] = true;
    write.disabled = true;
    // One id until the app has taken the ask (or refused it): a retry after a lost answer is the same request.
    const rid = S.rids[key] ?? (S.rids[key] = M.requestId('camp'));
    let taken = false;
    try {
      await u.ask(C.writeAsk(c, d.links), 'Đã nhờ đội viết. Bài xong nằm ở Nội dung, chờ bạn duyệt.', {
        request_id: rid,
        started: () => { taken = true; delete S.rids[key]; delete S.busy[key]; f.asked = true; if (S.sheet === s) u.redraw(); },
      });
    } catch (e) {
      // A run that failed after the app took it is told in the team's talk; the button has nothing left to say.
      if (taken) return;
      if (!M.unknownOutcome(e)) delete S.rids[key];
      delete S.busy[key];
      if (S.sheet === s) u.redraw();
    }
  }, { cls: 'primary', icon: 'send', disabled: f.asked || S.busy[key], k: 'campaign:write' });
  return [stop, write];
}

export function createSheet(/** @type {any} */ s, /** @type {any} */ u) {
  const { h, btn, S } = u;
  const d = s.data, f = s.form;
  if (!f.metric) Object.assign(f, C.newCampaign(d.choices, { counts: d.counts, landing: d.landing || u.soot.team?.site || '' }));
  const field = (/** @type {string} */ id, /** @type {string} */ label, /** @type {any} */ control, /** @type {string | null} */ hint = null) =>
    h('div', { class: 'mk-field' }, h('label', { for: id }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
  const input = (/** @type {string} */ id, /** @type {string} */ key, /** @type {any} */ o = {}) => {
    const el = h('input', { id, type: o.type ?? 'text', maxlength: o.max, inputmode: o.mode, placeholder: o.ph, 'aria-label': o.aria, autocomplete: 'off' });
    el.value = f[key];
    el.addEventListener('input', () => { f[key] = el.value; });
    return el;
  };
  let unit = h('span', null, C.GOAL_UNIT.published);
  if (d.counts) {
    unit = h('select', { id: 'c-metric', 'aria-label': 'Đơn vị mục tiêu' }, ...C.goalsFor(true).map(([v, l]) => h('option', { value: v, selected: f.metric === v }, l)));
    unit.value = f.metric;
    unit.addEventListener('change', () => { f.metric = unit.value; });
  }
  const channels = h('div', { class: 'mk-checks', role: 'group', 'aria-label': 'Lên kênh nào' }, ...d.choices.map((c, i) => {
    const b = btn(c.label, () => {
      f.channels = f.channels.includes(c.id) ? f.channels.filter(x => x !== c.id) : [...f.channels, c.id];
      u.redraw();
    }, { pressed: f.channels.includes(c.id), k: `campaign:ch:${c.id}` });
    if (i === 0) b.setAttribute('id', 'c-channels');
    return b;
  }));
  const body = [
    field('c-name', 'Tên', input('c-name', 'name', { max: '120', ph: 'Bánh Tết 2027' })),
    field('c-target', 'Mục tiêu', h('div', { class: 'mk-goalset' }, input('c-target', 'target', { mode: 'numeric', ph: '12' }), unit)),
    h('div', { class: 'mk-field' }, h('span', { class: 'lb' }, 'Lên kênh nào'), channels),
    h('div', { class: 'mk-pair' }, field('c-starts', 'Từ ngày', input('c-starts', 'starts', { type: 'date' })), field('c-ends', 'Đến ngày', input('c-ends', 'ends', { type: 'date' }))),
    field('c-landing', 'Trang khách sẽ tới (không bắt buộc)', input('c-landing', 'landing', { mode: 'url', ph: 'tiembanh.vn' }), 'Mỗi kênh có một link riêng tới trang này.'),
  ];
  if (d.counts) {
    body.push(h('details', { class: 'mk-support', open: f.more ? '' : null, ontoggle: (/** @type {any} */ e) => { f.more = e.target.open; } }, h('summary', null, 'Thêm'),
      field('c-budget', 'Giới hạn AI (token)', input('c-budget', 'budget', { mode: 'numeric', ph: 'Không giới hạn' }), 'Đội báo bạn khi dùng tới 80%.')));
  }
  if (f.keyFix) body.push(u.notice('warn', 'key', 'Khóa API của sản phẩm chưa dùng được', 'Nhập hoặc thay khóa trong Kho khóa rồi bấm lại.', keyButton(u)));
  const send = btn('Tạo chiến dịch', async () => {
    const bad = C.campaignProblem(f);
    if (bad) { u.toast(bad.text, 'err'); u.find(`#${bad.field}`)?.focus(); return; }
    const out = await u.act('campaign_save', { campaign: C.campaignBody(f) }, send, {
      onError: (/** @type {any} */ e) => {
        if (C.keyNeeded(e?.code)) { f.keyFix = true; u.redraw(); return true; }
        if (e?.code !== 'conflict') return false;
        u.toast('Đã có chiến dịch tên gần giống. Đặt tên khác.', 'err');
        u.find('#c-name')?.focus();
        return true;
      },
    });
    if (!out) return;
    u.toast(out.links_error ? `Đã tạo chiến dịch. Chưa tạo được link: ${out.links_error.message}` : 'Đã tạo chiến dịch.', out.links_error ? 'err' : undefined);
    if (S.sheet === s) u.openSheet('campaign', out.id, { keyFix: C.keyNeeded(out.links_error?.code) });
    u.load({ quiet: true });
  }, { cls: 'primary', k: 'campaign:save' });
  return { title: 'Tạo chiến dịch', sub: null, body, foot: [h('span', { class: 'note' }), send], w: 'w520' };
}
