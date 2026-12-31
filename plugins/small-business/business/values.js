// What a person types into a field of the Hồ sơ page, read as a value. A form people really use is read when its meaning is
// certain ("15 triệu", "20.000.000", "mùng 10"); anything else is refused with what to write instead, never guessed.
'use strict';
const values = (() => {
  const clean = raw => String(raw ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
  const ok = value => ({ value }), no = error => ({ error });
  const UNIT = { k: 1e3, nghìn: 1e3, ngàn: 1e3, nghin: 1e3, ngan: 1e3, tr: 1e6, triệu: 1e6, trieu: 1e6, tỷ: 1e9, tỉ: 1e9, ty: 1e9, ti: 1e9 };
  const MONEY = 'Chưa rõ là bao nhiêu tiền. Ghi như 15 triệu hoặc 15.000.000.';
  /** A monthly payroll under this, with no unit, is far likelier thousands or millions than đồng. */
  const LEAST = 100_000;

  /** An amount in đồng: whole digits, digits in groups of three, or a number with its unit. */
  function money(raw) {
    const s = clean(raw).replace(/ ?(đồng|vnđ|vnd|đ|₫)$/, '');
    if (!clean(raw)) return ok(null);
    const half = /^(\d{1,4}) ?(tr|triệu|trieu)(?: ?)(\d)$/.exec(s); // 15tr5
    if (half) return ok(Number(half[1]) * 1e6 + Number(half[3]) * 1e5);
    const unit = /^(\d{1,6})(?:[.,](\d{1,2}))? ?([a-zà-ỹ]+)$/.exec(s);
    if (unit && Object.hasOwn(UNIT, unit[3])) return ok(Math.round(Number(`${unit[1]}.${unit[2] ?? 0}`) * UNIT[unit[3]]));
    if (!/^\d+$/.test(s) && !/^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(s)) return no(MONEY);
    const n = Number(s.replace(/\D/g, ''));
    return n > 0 && n < LEAST ? no(`${n.toLocaleString('vi-VN')} đ thì nhỏ quá. Ghi cả đơn vị, như 15 triệu.`) : ok(n);
  }

  /** The day of the month people are paid. */
  function payday(raw) {
    const s = clean(raw);
    if (!s) return ok(null);
    const m = /^(?:ngày |ngay )?(?:mùng |mồng |mung |mong )?(\d{1,2})(?: (?:hằng|hàng|mỗi) tháng)?$/.exec(s), day = m ? Number(m[1]) : 0;
    return day >= 1 && day <= 31 ? ok(day) : no('Ngày trả lương là một ngày từ 1 đến 31, như 10 hoặc mùng 10.');
  }

  function staff(raw) {
    const s = clean(raw);
    if (!s) return ok(null);
    const m = /^(\d{1,3})(?: người)?$/.exec(s);
    return m && Number(m[1]) <= 500 ? ok(Number(m[1])) : no('Số người là một số từ 0 đến 500, như 3.');
  }

  const name = raw => { const v = String(raw ?? '').trim(); return v ? ok(v) : no('Tên không để trống được.'); };
  /** A text that may be empty: empty takes it out of the record. */
  const text = raw => ok(String(raw ?? '').trim() || null);
  return { money, payday, staff, name, text };
})();
if (typeof module !== 'undefined') module.exports = values;
