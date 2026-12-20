// The business record: create, read without the tax code, merge sources, keep and restore revisions, refuse
// personal data, need a project, and let only the person on the page edit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, page } from './fake-store.mjs';
import { looksPersonal } from '../tools/lib/business.mjs';

const shop = { name: 'Gốm Nhà Mây', what: 'Gốm thủ công làm tay, giá 120k đến 900k', channels: ['Shopee', 'TikTok Shop', 'Facebook'], legal_form: 'ho-kinh-doanh', tax_filing: 'tu-khai', country: 'VN', currency: 'VND', timezone: 'Asia/Ho_Chi_Minh', staff: 1, payday: 5, payroll_monthly: 4500000, personal_mixed: true, personal_rules: ['chuyển cho ME là tiền nhà'], headaches: ['tiền', 'công nợ'] };
const ctx = { project: 'gom' };

test('a first save needs a name and a project; it makes revision 1; a read never returns the tax code', async () => {
  const w = world();
  assert.equal(await w.code('business_save', { patch: shop }, {}), 'needs_product');
  assert.equal(await w.code('business_save', { patch: { what: 'x' } }, ctx), 'invalid_request');
  const saved = await w.tool('business_save', { patch: { ...shop, tax_code: '0312345678' } }, ctx);
  assert.equal(saved.created, true);
  assert.equal(saved.business.revision, 1);
  assert.equal(saved.business.tax_code_set, true);
  assert.ok(!JSON.stringify(saved).includes('0312345678'));
  const got = await w.tool('business_get', {}, ctx);
  assert.equal(got.exists, true);
  assert.deepEqual([got.business.payday, got.business.payroll_monthly, got.business.personal_mixed], [5, 4500000, true]);
  assert.ok(!JSON.stringify(got).includes('0312345678'));
  assert.equal(w.store.data.business[0].tax_code, '0312345678', 'kept for the accountant packet');
});

test('get: no record is exists false; one record answers with no project; two need a project', async () => {
  const w = world();
  assert.deepEqual(await w.tool('business_get', {}, {}), { exists: false, project: null, business: null });
  assert.deepEqual((await w.tool('business_get', {}, ctx)).business, null);
  await w.tool('business_save', { patch: shop }, ctx);
  assert.equal((await w.tool('business_get', {}, {})).business.project, 'gom', 'a Lead run with one business reads it');
  await w.tool('business_save', { patch: { name: 'Studio Hai' } }, { project: 'hai' });
  assert.equal(await w.code('business_get', {}, {}), 'needs_product');
  assert.equal((await w.tool('business_get', { project: 'hai' }, {})).business.name, 'Studio Hai');
});

test('every save keeps the one before; sources merge by category; restore puts a revision back as a new one', async () => {
  const w = world();
  await w.tool('business_save', { patch: { ...shop, sources: { orders: { kind: 'file', ref: 'shopee.xlsx', columns: { date: 'Ngày đặt hàng', amount: 'Tổng tiền' } } } } }, ctx);
  const two = await w.tool('business_save', { patch: { payday: 10, sources: { bank: { kind: 'file', ref: 'sao-ke.xlsx' }, orders: { kind: 'file', columns: { status: 'Trạng thái' } } } }, expect_revision: 1 }, ctx);
  assert.equal(two.business.revision, 2);
  assert.deepEqual(two.changed.sort(), ['payday', 'sources']);
  assert.deepEqual(Object.keys(two.business.sources).sort(), ['bank', 'orders']);
  assert.deepEqual(two.business.sources.orders.columns, { date: 'Ngày đặt hàng', amount: 'Tổng tiền', status: 'Trạng thái' }, 'column maps merge');
  assert.equal(two.business.sources.orders.ref, 'shopee.xlsx');
  const hist = w.store.data.business_history;
  assert.equal(hist.length, 1);
  assert.deepEqual([hist[0].revision, hist[0].data.payday, hist[0].data.sources.bank], [1, 5, undefined]);
  const removed = await w.tool('business_save', { patch: { sources: { bank: null } } }, ctx);
  assert.deepEqual(Object.keys(removed.business.sources), ['orders']);
  const back = await w.tool('business_save', { restore: 1 }, ctx);
  assert.equal(back.business.revision, 4);
  assert.equal(back.business.payday, 5);
  assert.deepEqual(Object.keys(back.business.sources), ['orders'], 'a restore replaces the sources whole');
  assert.deepEqual(back.business.sources.orders.columns, { date: 'Ngày đặt hàng', amount: 'Tổng tiền' });
  assert.equal(w.store.data.business_history.length, 3);
  assert.equal(await w.code('business_save', { restore: 99 }, ctx), 'not_found');
});

test('a stale write is refused', async () => {
  const w = world();
  await w.tool('business_save', { patch: shop }, ctx);
  await w.tool('business_save', { patch: { staff: 2 } }, ctx);
  assert.equal(await w.code('business_save', { patch: { staff: 3 }, expect_revision: 1 }, ctx), 'stale');
  assert.equal((await w.tool('business_get', {}, ctx)).business.staff, 2);
});

test('personal data is refused by code, naming the field and never the value', async () => {
  const w = world();
  const tries = [
    { personal_rules: ['chuyển vào 0123456789012 là tiền nhà'] },
    { what: 'CCCD 079203001234 của chủ' },
    { headaches: ['số tài khoản 19036789012345'] },
    { name: 'Shop Lan 0912 345 678' },
    { sources: { bank: { kind: 'file', ref: 'sao ke tk 9704 1234 5678 9012.xlsx' } } },
  ];
  for (const patch of tries) {
    await assert.rejects(() => w.tool('business_save', { patch: { name: 'Gốm', ...patch } }, ctx), e => {
      assert.equal(e.code, 'personal_data');
      assert.ok(!/\d{6}/.test(e.message), 'the refusal never echoes the digits');
      return true;
    });
  }
  assert.equal(w.store.data.business.length, 0, 'nothing was written');
  // Money, dates, link ids and the tax code field are not personal data.
  await w.tool('business_save', { patch: { name: 'Gốm', what: 'Doanh thu 870.000.000 đ đến tháng 11, mốc 1.000.000.000', headaches: ['ngày 05/01/2027'], sources: { orders: { kind: 'sheet', ref: 'https://docs.google.com/spreadsheets/d/1AbC/edit?gid=1234567890' } }, tax_code: '0312345678-001' } }, ctx);
  assert.equal(looksPersonal('Chuyển 12.500.000 cho nhà cung cấp'), false);
  assert.equal(looksPersonal('SĐT 0912345678'), true);
});

test('shape: unknown fields, bad enums and codes are refused', async () => {
  const w = world();
  for (const patch of [{ name: 'A', salary: 1 }, { name: 'A', legal_form: 'llc' }, { name: 'A', country: 'vn' }, { name: 'A', payday: 40 }, { name: 'A', cadence: { day: 'monday', time: '8h' } }, { name: 'A', tax_code: '123' }, { name: 'A', sources: { orders: { kind: 'api' } } }, { name: 'A', timezone: 'Mars/Base' }, { name: 'A', fy_end: '13-40' }]) {
    assert.equal(await w.code('business_save', { patch }, ctx), 'invalid_request', JSON.stringify(patch));
  }
  const ok = await w.tool('business_save', { patch: { name: 'A', cadence: { day: 'mon', time: '08:00' }, output: 'chat', office_team: 'van-phong', fy_end: '12-31' } }, ctx);
  assert.deepEqual(ok.business.cadence, { day: 'mon', time: '08:00' });
});

test('the Hồ sơ page: a view for anyone, edits and restores only from the page by the person', async () => {
  const w = world();
  await w.tool('business_save', { patch: shop }, ctx);
  await w.tool('business_save', { patch: { staff: 2 } }, ctx);
  const view = await w.tool('business_view', {}, { ...ctx, ...page });
  assert.deepEqual([view.exists, view.can_act, view.business.revision, view.revisions.map(r => r.revision)], [true, true, 2, [1]]);
  assert.ok(view.samples.length >= 3);
  assert.equal((await w.tool('business_view', {}, ctx)).can_act, false);
  assert.equal(await w.code('business_action', { op: 'edit', patch: { staff: 5 } }, ctx), 'forbidden');
  assert.equal(await w.code('business_action', { op: 'edit', patch: { staff: 5 }, revision: 1 }, { ...ctx, ...page }), 'stale');
  assert.equal((await w.tool('business_action', { op: 'edit', patch: { staff: 5 }, revision: 2 }, { ...ctx, ...page })).business.staff, 5);
  assert.equal(await w.code('business_action', { op: 'edit', patch: { what: 'CCCD 079203001234' } }, { ...ctx, ...page }), 'personal_data');
  const restored = await w.tool('business_action', { op: 'restore', revision: 1 }, { ...ctx, ...page });
  assert.deepEqual([restored.business.staff, restored.business.revision], [1, 4]);
  assert.equal(w.store.data.business_history.at(-1).by, 'person');
});

test('a view with no project and no record is an empty page, not an error', async () => {
  const w = world();
  const view = await w.tool('business_view', {}, page);
  assert.deepEqual([view.exists, view.business, view.revisions], [false, null, []]);
});

test('owners: a company with its own teams says who does each job; lines merge by job, null removes one', async () => {
  const w = world();
  const studio = { project: 'studio' };
  assert.equal(await w.code('business_save', { patch: { name: 'Studio', owners: { 'make-coffee': 'insight' } } }, studio), 'invalid_request');
  assert.equal(await w.code('business_save', { patch: { name: 'Studio', owners: { 'business-pulse': 'Insight Team' } } }, studio), 'invalid_request');
  assert.equal(await w.code('business_save', { patch: { name: 'Studio', owners: ['insight'] } }, studio), 'invalid_request');
  await w.tool('business_save', { patch: { name: 'Studio', owners: { 'business-pulse': 'insight', 'review-replies': 'operations' } } }, studio);
  const merged = await w.tool('business_save', { patch: { owners: { 'customer-reply': 'support', 'review-replies': null } } }, studio);
  assert.deepEqual(merged.business.owners, { 'business-pulse': 'insight', 'customer-reply': 'support' });
  assert.deepEqual(merged.changed, ['owners']);
  const same = await w.tool('business_save', { patch: { owners: { 'business-pulse': 'insight' } } }, studio);
  assert.deepEqual(same.changed, [], 'a line that is already there changes nothing');
  const cleared = await w.tool('business_save', { patch: { owners: null } }, studio);
  assert.equal(cleared.business.owners, undefined);
  const back = await w.tool('business_save', { restore: 2 }, studio);
  assert.deepEqual(back.business.owners, { 'business-pulse': 'insight', 'customer-reply': 'support' });
});
