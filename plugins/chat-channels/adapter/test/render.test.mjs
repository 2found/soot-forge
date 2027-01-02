import assert from 'node:assert/strict';
import test from 'node:test';
import {renderItem, renderParts} from '../core/render.mjs';
import {Telegram} from '../platform/telegram.mjs';
import {Discord} from '../platform/discord.mjs';
import {wordItem} from '../core/words.mjs';
import {outboxItems, response} from './helpers.mjs';

const telegram = new Telegram({token: 't'}), discord = new Discord({token: 't'});
const copy = response('session', 'session: handshake').body.copy;
const items = Object.fromEntries(outboxItems().map(item => [item.receipt_id, item]));

test('reply: bold and soot:// link become HTML with the object label, never the raw link', () => {
  const {text, buttons} = renderItem(items.ob_7Q2mKx81Ra, {platform: telegram, copy});
  assert.equal(text, 'Hôm nay cả đội dùng <b>182.400 token</b>. Soot CSKH dùng nhiều nhất (121.000), còn dưới ngân sách 200.000/ngày.');
  assert.deepEqual(buttons, []);
  assert.doesNotMatch(renderItem(items.ob_1Mb6Yd90Hg, {platform: discord, copy}).text, /soot:\/\//);
});

test('a soot:// link with an app web url is linked; unknown soot:// link is its label; http stays a link', () => {
  const item = {kind: 'reply', text: '[A](soot://soot/a) [B](soot://soot/b) [C](https://shop.example/c) soot://soot/a',
    links: [{href: 'soot://soot/a', label: 'Soot A', url: 'https://app.example/soot/a'}]};
  assert.equal(renderItem(item, {platform: telegram, copy}).text,
    '<a href="https://app.example/soot/a">Soot A</a> B <a href="https://shop.example/c">C</a> Soot A');
  assert.equal(renderItem(item, {platform: discord, copy}).text,
    '[Soot A](<https://app.example/soot/a>) B [C](<https://shop.example/c>) Soot A');
});

test('everything outside the subset is escaped', () => {
  const item = {kind: 'reply', text: '<script>a & b</script> @everyone *x* _y_ `z<`\n# not a heading\n- item'};
  assert.equal(renderItem(item, {platform: telegram, copy}).text,
    '&lt;script&gt;a &amp; b&lt;/script&gt; @everyone <i>x</i> <i>y</i> <code>z&lt;</code>\n# not a heading\n• item');
  assert.equal(renderItem(item, {platform: discord, copy}).text,
    '\\<script\\>a & b\\</script\\> @everyone _x_ _y_ `z<`\n\\# not a heading\n• item');
});

test('attention: token → callback button, url → link button, neither → plain line; diff in a code block', () => {
  const approval = renderItem(wordItem(items.ob_9Vb3Tt20Qc, {}), {platform: telegram, copy});
  assert.deepEqual(approval.buttons.map(button => [button.label, button.token]), [['Duyệt và chạy', 'k7Hq2Lm9Ap0Zx4'], ['Từ chối', 'r3Dw8Ns1Bv6Yt2']]);
  const unknown = renderItem(wordItem(items.ob_5Kc0Wm33Jd, {}), {platform: telegram, copy});
  assert.deepEqual(unknown.buttons, []);
  assert.match(unknown.text, /\n\n→ Mở ứng dụng → Cần bạn để kiểm tra$/);
  const improve = renderItem(wordItem(items.ob_2Hn8Pq71Ue, {}), {platform: discord, copy});
  assert.deepEqual(improve.buttons.map(button => button.label), ['Áp dụng', 'Bỏ']);
  assert.match(improve.text, /```\n--- skills\/cskh\.md[\s\S]*\n```$/);
  const link = renderItem({kind: 'attention', text: 'x', attention: {choices: [{label: 'Mở', url: 'https://app.example/a'}]}}, {platform: telegram, copy});
  assert.deepEqual(link.buttons, [{label: 'Mở', style: undefined, url: 'https://app.example/a'}]);
});

for (const platform of [telegram, discord]) {
  test(`${platform}: long text is cut at a sentence, never split, and ends with truncated + open_url`, () => {
    const sentence = 'Hôm qua đội làm rất nhiều việc quan trọng cho shop. ';
    const item = {...items.ob_4Tg7Ub22Lj, text: 'Mở đầu ngắn.\n\n' + sentence.repeat(200)};
    const {text} = renderItem(item, {platform, copy});
    assert.ok(text.length <= platform.limit, `${text.length}`);
    assert.ok(text.includes(copy.truncated));
    assert.ok(text.includes('https://app.shop.example/chat/c/9f3a1c7e2b'));
    assert.match(text.split('\n\n' + (platform === 'telegram' ? '' : '') + copy.truncated)[0], /\.$/);
  });
}

test('without open_url the suffix is copy.open_in_app; a single huge word is hard-cut', () => {
  const {text} = renderItem({kind: 'reply', text: 'x'.repeat(5000), open_url: null}, {platform: telegram, copy});
  assert.ok(text.length <= 4096);
  assert.ok(text.endsWith(`${copy.truncated}\n${copy.open_in_app}`));
});

test('a long answer goes out whole, in several messages split between paragraphs', () => {
  const paragraphs = Array.from({length: 30}, (_, i) => `Đoạn ${i}: ` + 'chữ '.repeat(60).trim() + '.');
  const parts = renderParts({kind: 'reply', text: paragraphs.join('\n\n')}, {platform: telegram, copy});
  assert.ok(parts.length > 1 && parts.every(part => part.text.length <= telegram.limit));
  assert.equal(parts.map(part => part.text).join('\n\n'), paragraphs.join('\n\n'));
  const words = 'từ '.repeat(3000).trim();
  assert.equal(renderParts({kind: 'reply', text: words}, {platform: discord, copy}).map(part => part.text).join(' '), words);
});
