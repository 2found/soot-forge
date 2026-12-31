// The words of the Cách vận hành page: when a repeat runs, how it last went, and what is sent to the team.
'use strict';
const words = (() => {
  const DAYS = ['Chủ Nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const two = n => String(n).padStart(2, '0');
  const isNumber = s => /^\d+$/.test(s);
  const each = s => /^\*\/(\d+)$/.exec(s)?.[1];

  /** The days of a cron field, or null when it is not said in plain days. */
  function daysOf(field) {
    if (field === '*') return '';
    if (field === '1-5') return 'thứ Hai đến thứ Sáu';
    const set = [];
    for (const part of field.split(',')) {
      const range = /^(\d)-(\d)$/.exec(part);
      if (range && +range[1] <= +range[2]) for (let d = +range[1]; d <= +range[2]; d++) set.push(d % 7);
      else if (/^\d$/.test(part)) set.push(+part % 7); else return null;
    }
    const days = [...new Set(set)].sort((a, b) => (a || 7) - (b || 7));
    return days.length === 7 ? '' : days.map((d, i) => (i && d ? DAYS[d].replace('thứ ', '') : DAYS[d])).join(', ');
  }

  /** When a repeat runs, as a person says it. What is not one of the plain rhythms is "Theo lịch riêng", never a guess. */
  function rhythm({ every, cron, at }) {
    const e = /^(\d+)(m|h)$/.exec(every ?? '');
    if (e) {
      const n = +e[1], h = e[2] === 'h' ? n : n % 60 === 0 ? n / 60 : 0;
      const said = h ? (h % 168 === 0 ? (h === 168 ? 'Mỗi tuần' : `Mỗi ${h / 168} tuần`) : h % 24 === 0 ? (h === 24 ? 'Mỗi ngày' : `Mỗi ${h / 24} ngày`) : h === 1 ? 'Mỗi giờ' : `Mỗi ${h} giờ`) : `Mỗi ${n} phút`;
      return at && h >= 24 ? `${said}, ${at}` : said;
    }
    const f = (cron ?? '').trim().split(/\s+/);
    if (f.length !== 5 || f[3] !== '*') return 'Theo lịch riêng';
    const [m, h, dom, , dow] = f, days = daysOf(dow);
    if (days === null) return 'Theo lịch riêng';
    const tail = days ? `, ${days}` : '';
    if (dom === '*' && h === '*') {
      if (each(m)) return `Mỗi ${each(m)} phút${tail}`;
      if (isNumber(m)) return `Mỗi giờ${tail}`;
      if (/^\d+(,\d+)+$/.test(m)) return `${m.split(',').length} lần mỗi giờ${tail}`;
      return 'Theo lịch riêng';
    }
    // Within the hours of a day, "every ten minutes from 7 to 23" is still every ten minutes to the owner.
    const span = /^(\d+)-(\d+)(?:\/(\d+))?$/.exec(h);
    if (dom === '*' && span) return `${span[3] && +span[3] > 1 ? `Mỗi ${span[3]} giờ` : each(m) ? `Mỗi ${each(m)} phút` : 'Mỗi giờ'}, ${span[1]}–${span[2]} giờ${tail}`;
    if (dom === '*' && each(h)) return `Mỗi ${each(h)} giờ${tail}`;
    if (!isNumber(m) || !/^\d+(,\d+)*$/.test(h)) return 'Theo lịch riêng';
    const times = h.split(',').map(x => `${two(x)}:${two(m)}`).join(', ');
    if (dom === '*') return days ? `${cap(days)}, ${times}` : `Mỗi ngày, ${times}`;
    return isNumber(dom) && dow === '*' ? `Ngày ${dom} mỗi tháng, ${times}` : 'Theo lịch riêng';
  }

  /** A moment near now: "14:05", "hôm qua 14:05", "thứ Hai 08:30", "4/1 08:30". */
  function moment(s, now = Date.now()) {
    const d = new Date(s);
    if (!s || Number.isNaN(+d)) return '';
    const start = x => { const y = new Date(x); y.setHours(0, 0, 0, 0); return +y; };
    const off = Math.round((start(d) - start(now)) / 86_400_000), clock = `${two(d.getHours())}:${two(d.getMinutes())}`;
    if (off === 0) return clock;
    if (off === -1) return `hôm qua ${clock}`;
    if (off === 1) return `mai ${clock}`;
    if (off > 1 && off < 7) return `${DAYS[d.getDay()]} ${clock}`;
    return `${d.getDate()}/${d.getMonth() + 1} ${clock}`;
  }
  const day = s => { const d = new Date(s); return Number.isNaN(+d) ? '' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };

  const DRAW = { text: 'Vẽ bản đồ cách sản phẩm của đội vận hành vào tab Kinh doanh › Cách vận hành.', data: { skill: 'flow-map', instruction: 'Load the skill flow-map and draw the whole map with flow_save. Read first; never guess a step.' } };
  const REDRAW = names => ({ text: `Cập nhật bản đồ vận hành: ${names}`, data: { skill: 'flow-map', instruction: 'Load the skill flow-map, read the map with flow_get, and correct only what this says or what is no longer true.' } });
  const CHANGE = (flow, note) => ({ text: `Đổi cách làm “${flow.name}”: ${note}`, data: { skill: 'flow-map', flow: flow.id, instruction: 'The owner wants this flow to run differently. Change how the team really works first (its repeats, instructions or settings, asking the owner where they decide), then save the flow as it now runs with flow_save. If it cannot be changed, say so and leave the map as it is.' } });
  return {
    rhythm, moment, day, DAYS, DRAW, REDRAW, CHANGE,
    ASKING: 'Đội đang làm. Bạn cứ dùng việc khác, xong bản đồ tự hiện ở đây.', ASKED: 'Đội đã nhận.',
    ASK_FAILED: 'Đội chưa làm được. Mở trò chuyện để xem vì sao.', ASK_OLD: 'App này chưa nhắn đội từ đây được. Mở trò chuyện và nhắn đội.',
    STATE: { ok: 'Đang chạy', failed: 'Vừa bị lỗi', held: 'Đang bị giữ', paused: 'Đang tắt', draft: 'Chờ bạn bật', gone: 'Không còn chạy', new: 'Chưa chạy lần nào' },
  };
})();
if (typeof module !== 'undefined') module.exports = words;
