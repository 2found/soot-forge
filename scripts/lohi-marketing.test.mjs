// The Lohi workspace recipe (examples/lohi-marketing) matches what the plugins
// declare: tools its recurring work runs (recurring.example.json; a deployment
// has no schedules), credentials and env it grants, the one approval it
// relaxes, and lean model tiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readSkills, RUNTIME_PLUGINS } from './catalog.mjs';

const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));

// A Soot is a folder: soots/<id>/soot.json + MISSION.md; the recipe's soots/SOUL.md is copied into each by setup.
const sootOf = async id => {
  const s = await json(`examples/lohi-marketing/soots/${id}/soot.json`);
  return { ...s, id, tier: typeof s.model === 'string' ? s.model : s.model?.tier };
};
const sootId = file => file.split('/').at(-2);
const missionOf = id => readFile(new URL(`examples/lohi-marketing/soots/${id}/MISSION.md`, root), 'utf8');
// The deployment with the recipe's recurring work beside it: setup.mjs turns each entry into a recurring task.
const recipe = async () => ({ ...(await json('examples/lohi-marketing/deployment.example.json')), schedules: (await json('examples/lohi-marketing/recurring.example.json')).schedules });

test('the Lohi recipe: product Lohi, marketing_claim auto (publish_approval none), tool-only schedules (three with a then chain) on declared tools, three paused social channels', async () => {
  assert.equal((await json('examples/lohi-marketing/deployment.example.json')).schedules, undefined, 'the runtime refuses a deployment with schedules');
  const host = await recipe();
  const catalog = await json('catalog.json');
  // lohi-blog is Lohi's own publisher: a local plugin inside the recipe, never a catalog row.
  const local = { 'lohi-blog': 'examples/lohi-marketing/plugins/lohi-blog' };
  const plugins = Object.fromEntries(await Promise.all(['marketing', 'lohi-blog', 'browser-use', 'small-business'].map(async id => [id, await json(`${local[id] ?? `plugins/${id}`}/soot-plugin.json`)])));
  assert.ok(!catalog.plugins.some(p => p.id === 'lohi-blog'), 'lohi-blog stays out of the catalog');
  const known = id => id in local || RUNTIME_PLUGINS.includes(id) || catalog.plugins.some(p => p.id === id);
  assert.equal(host.project, 'Lohi');
  assert.deepEqual(host.grants.approvals, { marketing_claim: 'auto' });
  assert.equal(plugins.marketing.tools.find(t => t.name === 'claim').run.approval, 'operator', 'the plugin stays guarded; only this host relaxes it');

  const byId = Object.fromEntries(host.schedules.map(s => [s.id, s]));
  assert.deepEqual(Object.keys(byId).sort(), ['blog-ready', 'builds-watch', 'finance-report', 'marketing-blog', 'marketing-campaigns', 'marketing-channels', 'marketing-dispatch', 'marketing-gsc', 'marketing-plan', 'marketing-probe', 'marketing-replies', 'marketing-report', 'marketing-video-stats', 'opportunities', 'opportunity-cards', 'radar-read', 'results-review', 'scoreboard']);
  // Campaigns: a daily api read that wakes the Đầu mối (the Editor) for lead outcomes and the token budget.
  assert.deepEqual([byId['marketing-campaigns'].tool.name, byId['marketing-campaigns'].at, byId['marketing-campaigns'].wake_when, byId['marketing-campaigns'].soot], ['campaign_report', '07:00', { notify: true }, 'lohi-analyst']);
  assert.ok(host.grants.plugins.marketing.env.includes('PRODUCT_API_URL'), 'the api address is an operator env, never tool input');
  assert.deepEqual([byId['marketing-dispatch'].cron, byId['marketing-dispatch'].timezone, byId['marketing-dispatch'].tool.input], ['*/10 7-22 * * *', 'Asia/Ho_Chi_Minh', { schedule: true, skip: ['blog-lohi'] }], 'the dispatch records its own wakes and sleeps at night');
  // The daily plan wakes the Writer only for a free blog slot; it also keeps the facts fresh (no facts schedule).
  // The next topic small-business queued (if any) is merged into the plan's per-call query: topic_next, then plan with input_from previous.
  const planStep = byId['marketing-plan'].then[0];
  assert.deepEqual([byId['marketing-plan'].soot, byId['marketing-plan'].tool.plugin, byId['marketing-plan'].tool.name, byId['marketing-plan'].tool.input, byId['marketing-plan'].wake_when], ['lohi-writer', 'small-business', 'topic_next', { chain: true }, { notify: true }]);
  assert.deepEqual([byId['marketing-plan'].then.length, planStep.plugin, planStep.tool, planStep.input_from], [2, 'marketing', 'plan', 'previous']);
  assert.deepEqual([byId['marketing-plan'].then[1].plugin, byId['marketing-plan'].then[1].tool, byId['marketing-plan'].then[1].input_from], ['small-business', 'topic_sync', 'previous'], 'the last step marks a handed topic written (or back to the queue) and passes the plan verdict through');
  assert.equal(planStep.input.wake, true);
  assert.ok(planStep.input.facts_url && planStep.input.catalog.feed);
  assert.deepEqual([byId['blog-ready'].soot, byId['blog-ready'].tool.plugin, byId['blog-ready'].tool.name], [host.default_soot, 'lohi-blog', 'ready']);
  assert.deepEqual(byId['marketing-dispatch'].wake_when, { notify: true }, 'the runtime wakes on a boolean only through notify');
  assert.equal(byId['marketing-gsc'].at, '06:00');
  for (const s of host.schedules) {
    assert.ok(plugins[s.tool.plugin].tools.some(t => t.name === s.tool.name), s.id);
    for (const step of s.then ?? []) assert.ok(plugins[step.plugin].tools.some(t => t.name === step.tool), `${s.id}: then ${step.plugin}_${step.tool}`);
    assert.ok(s.text, `${s.id} has its wake prompt`);
    assert.ok(host.soots.includes(`soots/${s.soot}/soot.json`), s.id);
    // Each schedule's tools are granted to the Soot that runs them: a chain step the Soot cannot call would fail at 3 a.m.
    const soot = await sootOf(s.soot);
    for (const st of [{ plugin: s.tool.plugin, tool: s.tool.name }, ...(s.then ?? [])]) {
      const ref = soot.plugins.find(r => r.split(':')[0] === st.plugin);
      assert.ok(ref, `${s.id}: ${s.soot} has no ${st.plugin}`);
      if (ref.includes(':tools=')) assert.ok(ref.split(':tools=')[1].split(',').includes(st.tool), `${s.id}: ${s.soot} runs ${st.plugin}_${st.tool}`);
    }
  }
  assert.deepEqual(byId['marketing-gsc'].tool.input.site, 'sc-domain:lohi2.com');
  assert.deepEqual([byId['marketing-replies'].every, byId['marketing-replies'].tool.name, byId['marketing-replies'].wake_when], ['2h', 'replies_sync', { notify: true }]);
  // Social channels are seeded paused; setup never unpauses (AC5: paused until first sign-in).
  const setup = byId['marketing-channels'].tool;
  assert.equal(setup.name, 'channels_setup');
  assert.deepEqual(setup.input.channels.map(c => c.id).sort(), ['facebook-lohi', 'reddit-lohi', 'x-lohi']);
  for (const c of setup.input.channels) {
    assert.ok(c.cap_per_day >= 1 && c.reply_cap_per_day >= 1 && c.spacing_min >= 1, c.id);
    assert.equal(c.rules.support_label, 'Chuyển Hỗ trợ Lohi', c.id);
  }
  assert.ok(setup.input.quiet_hours && setup.input.stale_after_h === 6);
  // The Editor publishes through one persistent browser profile.
  assert.ok(host.grants.plugins['browser-use'].env.includes('SOOT_BROWSER_PERSISTENT_SOOTS'));

  for (const [id, grant] of Object.entries(host.grants.plugins)) {
    assert.ok(known(id), id);
    for (const name of Object.keys(grant.credentials ?? {})) assert.ok(plugins[id].needs.credentials[name], `${id} declares ${name}`);
    for (const name of grant.env ?? []) assert.ok(plugins[id].needs.env.includes(name), `${id} declares env ${name}`);
  }
  // One claim key signs and verifies: both plugins read it from the Soot's operator
  // store, which the host binds per Soot; a grants.plugins env entry would be ignored.
  for (const id of ['marketing', 'lohi-blog']) {
    assert.equal(plugins[id].needs.credentials.MARKETING_CLAIM_KEY.from, 'operator', `${id} reads the stored claim key`);
    assert.equal(host.grants.plugins[id]?.credentials?.MARKETING_CLAIM_KEY, undefined, `${id}: no ignored env grant for the claim key`);
  }

  for (const file of host.soots) {
    const soot = await sootOf(sootId(file));
    assert.notEqual(soot.tier ?? 'pro', 'pro', `${soot.id}: lean budgets stay off the pro tier`);
    // The Editor drives the browser on the cheap model: one dispatch is ~84k tokens, so its cap fits a whole dispatch and the founder's flow never stalls.
    const cap = soot.id === 'lohi-editor' ? 300000 : 250000;
    assert.ok(soot.execution.daily_tokens <= cap, soot.id);
    assert.ok(soot.execution.max_run_tokens <= soot.execution.daily_tokens, soot.id);
    for (const ref of soot.plugins) assert.ok(known(ref.split(':')[0]), `${soot.id}: ${ref}`);
    assert.ok((await missionOf(soot.id)).trim(), `${soot.id}/MISSION.md`);
  }
  const editor = await sootOf('lohi-editor');
  assert.deepEqual(editor.plugins.map(r => r.split(':')[0]), ['marketing', 'small-business', 'lohi-blog', 'browser-use']);
  // The team is split by job: the daily token ceiling of the new roles is below the old Writer 250k + Editor 300k.
  const roles = await Promise.all(['lohi-writer', 'lohi-editor', 'lohi-analyst', 'lohi-radar', 'lohi-finance'].map(id => sootOf(id)));
  assert.ok(roles.reduce((n, r) => n + r.execution.daily_tokens, 0) < 550000, 'the lean team never raises the old budgets');
  assert.deepEqual(roles.map(r => [r.id, r.tier]), [['lohi-writer', 'flash'], ['lohi-editor', 'flash'], ['lohi-analyst', 'lite'], ['lohi-radar', 'lite'], ['lohi-finance', 'lite']]);
  assert.deepEqual(host.schedules.filter(s => !s.wake_when && !s.then && s.tool).map(s => s.id).filter(i => ['marketing-report', 'marketing-gsc', 'marketing-video-stats', 'results-review'].includes(i)).sort(), ['marketing-gsc', 'marketing-report', 'marketing-video-stats', 'results-review'], 'ops reads wake no model');
  // The Writer and the Radar never carry a browser, a publisher or the hub; the Analyst never writes or publishes.
  for (const r of roles.filter(x => x.id !== 'lohi-editor')) assert.ok(!r.plugins.some(p => /^(browser-use|lohi-blog)/.test(p)), `${r.id}: no browser or publisher`);
  assert.deepEqual(roles[4].plugins, ['small-business:tools=signals'], 'Finance reads only');
  const analystTools = roles[2].plugins.join(' ');
  assert.ok(!/draft_save|schedule|claim|record/.test(analystTools.replace(/campaign_|scoreboard/g, '')), 'the Analyst publishes nothing');
  // The Editor carries only what its skills and schedules call, and every schedule/chain tool it runs.
  const granted = new Set(editor.plugins.find(r => r.startsWith('marketing:tools=')).slice('marketing:tools='.length).split(','));
  for (const t of granted) assert.ok(plugins.marketing.tools.some(x => x.name === t), `editor tool ${t}`);
  for (const s of host.schedules.filter(x => x.soot === 'lohi-editor')) for (const st of [{ plugin: s.tool.plugin, tool: s.tool.name }, ...(s.then ?? [])]) if (st.plugin === 'marketing') assert.ok(granted.has(st.tool), `${s.id} runs marketing_${st.tool} as the Editor`);
  assert.ok(granted.size <= 22 && !granted.has('video_import') && !granted.has('cms_save'), 'no hub or video tools in the Editor');
  const blogChain = byId['marketing-blog'];
  assert.deepEqual(blogChain.tool.input, { schedule: true, channel: 'blog-lohi' });
  assert.deepEqual(blogChain.then.map(x => `${x.plugin}_${x.tool}`), ['marketing_claim', 'lohi-blog_publish', 'marketing_record']);
  assert.ok(blogChain.then.every(x => x.input_from === 'previous'));
  assert.equal(blogChain.wake_when, undefined, 'a chain wakes the Soot only through its failure path');
  assert.ok(host.soots.includes('soots/lohi-radar/soot.json'), 'the Radar reads real sources by tool and wakes only to triage');
  const radar = byId['radar-read'];
  assert.deepEqual([radar.soot, radar.tool.name, radar.wake_when, radar.tool.input.schedule], ['lohi-radar', 'radar_read', { notify: true }, true]);
  assert.ok(radar.tool.input.sources.length >= 5 && radar.tool.input.lang === "vi" && radar.tool.input.max_items <= 15 && radar.tool.input.sources.every(x => !/reddit.com\/r\/(webnovels|LightNovels|ProgressionFantasy|noveltranslations)/.test(x.url)) && radar.tool.input.sources.every(x => /^https:\/\//.test(x.url)), 'real https sources, read-only');
  assert.ok(!radar.tool.input.sources.some(x => /facebook|x\.com|twitter/.test(x.url)), 'no source that needs a login');
  const writer = (await sootOf('lohi-writer')).plugins;
  assert.deepEqual(writer.map(r => r.split(':')[0]), ['marketing', 'small-business']);
  assert.equal(writer[1], 'small-business:tools=topic_next,topic_sync', 'the Writer only runs the topic steps of the chain');
  assert.deepEqual(writer[0].replace(/^marketing:tools=/, '').split(',').sort(), ['check', 'draft_save', 'items', 'plan', 'schedule']);
  const tools = writer[0].replace(/^marketing:tools=/, '').split(',');
  const declared = new Set((await json('plugins/marketing/soot-plugin.json')).tools.map((t) => t.name));
  for (const t of tools) assert.ok(declared.has(t), `writer tool ${t} is declared by marketing`);
  assert.ok(tools.includes('draft_save') && tools.includes('plan'), 'the Writer only gets the tools it writes with');
  assert.match(await missionOf('lohi-writer'), /blog-lohi/);
});

test('the Lohi recipe: scoreboard, goals and the weekly opportunities are Ops plus the Analyst on five schedules, a topic chain into marketing, and no default product repo', async () => {
  const host = await recipe();
  const plugin = await json('plugins/small-business/soot-plugin.json');
  const byId = Object.fromEntries(host.schedules.map(s => [s.id, s]));
  const steps = s => [s.tool, ...(s.then ?? []).map(x => ({ plugin: x.plugin, name: x.tool }))].map(x => `${x.plugin}_${x.name}`);
  const mine = ['scoreboard', 'opportunities', 'builds-watch', 'opportunity-cards', 'results-review'];
  assert.deepEqual(mine.map(id => byId[id].soot), ['lohi-editor', 'lohi-analyst', 'lohi-editor', 'lohi-editor', 'lohi-editor'], 'the weekly opportunities are the Analyst\'s');
  assert.ok(mine.every(id => byId[id].text));
  assert.deepEqual([byId.scoreboard.at, byId.scoreboard.every, byId.scoreboard.tool.input, steps(byId.scoreboard), byId.scoreboard.wake_when], ['06:15', '24h', { for_digest: true }, ['small-business_scoreboard_sync', 'small-business_goals_checkin'], { notify: true }], 'the board is read, then the goals are checked in from it');
  assert.deepEqual([byId.opportunities.cron, byId.opportunities.timezone, byId.opportunities.tool.input, steps(byId.opportunities), byId.opportunities.wake_when], ['30 8 * * 1', 'Asia/Ho_Chi_Minh', { for_digest: true }, ['small-business_scoreboard_sync', 'small-business_signals'], { notify: true }]);
  for (const id of ['scoreboard', 'opportunities']) assert.equal(byId[id].then[0].input_from, undefined, `${id}: the second step takes its own empty input, not the sync output`);
  assert.deepEqual([byId['builds-watch'].cron, steps(byId['builds-watch'])], ['*/30 7-23 * * *', ['small-business_team_watch']]);
  assert.deepEqual([byId['opportunity-cards'].cron, steps(byId['opportunity-cards']), byId['opportunity-cards'].wake_when], ['*/10 7-23 * * *', ['small-business_opportunities_card'], undefined]);
  assert.deepEqual([byId['results-review'].cron, steps(byId['results-review']), byId['results-review'].wake_when], ['0 8 * * 1', ['small-business_review'], undefined]);
  assert.match(byId.opportunities.text, /weekly-opportunities skill/);
  assert.ok((await readSkills(fileURLToPath(new URL('plugins/small-business', root)))).some(s => s.name === 'weekly-opportunities'));
  for (const id of ['lohi-editor', 'lohi-analyst']) {
    const soot = await sootOf(id);
    const granted = new Set(soot.plugins.find(r => r.startsWith('small-business:tools=')).slice('small-business:tools='.length).split(','));
    for (const t of granted) assert.ok(plugin.tools.some(x => x.name === t), `${id} tool ${t}`);
    for (const t of ['decide', 'goal_approve', 'history_import', 'topic_next']) assert.ok(!granted.has(t), `${id} never decides for the founder (${t})`);
  }
  // Every env the plugin reads is granted from the host; credentials are the Soot's operator store.
  for (const name of host.grants.plugins['small-business'].env) assert.ok(plugin.needs.env.includes(name), name);
  assert.ok(host.grants.plugins['small-business'].env.includes('LOOP_SOOT_CONFIG') && host.grants.plugins.marketing.env.includes('YT_DLP_BIN'));
  assert.equal(plugin.tools.find(t => t.name === 'decide').run.approval, 'operator');
  const { HOST_ENV } = await import('../examples/lohi-marketing/setup.mjs');
  assert.equal(HOST_ENV.PRODUCT_REPO, undefined, 'a scratch workspace never points at the real repo');
  assert.equal(HOST_ENV.SCOREBOARD_URL, 'https://api.lohi2.com/admin/analysis/scoreboard');
});

test('the Lohi recipe: one video path, the Video Soot runs 2build mvf and the Editor uploads from one shared workspace', async () => {
  const host = await json('examples/lohi-marketing/deployment.example.json');
  const catalog = await json('catalog.json');
  const video = await sootOf('lohi-video');
  assert.deepEqual(video.plugins, ['marketing', '2build', 'toolbox'], 'mvf runs through bash; no second video plugin');
  assert.ok(catalog.plugins.some(p => p.id === '2build' && p.source.kind === 'github' && /^[0-9a-f]{40}$/.test(p.source.ref)), '2build is the pinned external plugin');
  assert.ok(host.soots.includes('soots/lohi-video/soot.json'));
  // The video is made and imported under MARKETING_ROOT (the team's one data root, an operator credential), not the workspace:
  // marketing declares no FILE_ROOT. The browser plugin still uploads from its FILE_ROOT, the workspace both Soots share.
  assert.deepEqual(host.tool_hosts['lohi-video'], host.tool_hosts['lohi-editor']);
  assert.ok(host.tool_hosts['lohi-video'].workspace);
  const marketing = await json('plugins/marketing/soot-plugin.json');
  assert.equal(marketing.needs.credentials.FILE_ROOT, undefined, 'one data root: no second FILE_ROOT');
  assert.equal(marketing.needs.credentials.MARKETING_ROOT.from, 'operator');
  assert.equal(host.grants.plugins.marketing.credentials?.FILE_ROOT, undefined);
  const browser = await json('plugins/browser-use/soot-plugin.json');
  assert.equal(browser.needs.credentials.FILE_ROOT.from, 'workspace');
  assert.equal(host.grants.plugins['browser-use'].credentials.FILE_ROOT, 'workspace');
  const mission = await missionOf('lohi-video');
  assert.match(mission, /marketing-video/);
  assert.match(mission, /marketing_video_import/);
  assert.match(mission, /never post/);
});

test('setup over a Forge-installed plugin keeps the receipt and the release file set', async () => {
  const { mkdtemp, writeFile, readFile, mkdir } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { installPlugin } = await import('../examples/lohi-marketing/setup.mjs');
  const { pluginFiles } = await import('./archive.mjs');
  const forge = fileURLToPath(new URL('..', import.meta.url));
  const out = await mkdtemp(join(tmpdir(), 'setup-twice-'));
  const dest = join(out, 'plugins', 'marketing');
  assert.equal(installPlugin(forge, out, 'marketing'), 'copied');
  const release = await pluginFiles(join(forge, 'plugins', 'marketing'));
  // Forge installs: the release files plus the receipt.
  await writeFile(join(dest, '.soot-source.json'), '{"id":"marketing"}\n');
  for (let i = 0; i < 2; i++) assert.equal(installPlugin(forge, out, 'marketing'), 'kept');
  // A dev-only file that slipped in (an older setup copied tests/) is repaired only when the plugin is not Forge-installed; here it is left, never the receipt.
  assert.equal(await readFile(join(dest, '.soot-source.json'), 'utf8'), '{"id":"marketing"}\n');
  const now = (await pluginFiles(dest, { slim: false })).filter(f => f !== '.soot-source.json');
  assert.deepEqual(now, release);
  // An older installed copy is brought to the release set and keeps its receipt.
  await writeFile(join(dest, '.soot-source.json'), '{"id":"marketing","repository":"https://github.com/2found/soot-forge/releases/download/v0.0.1/marketing-plugin_0.0.1.tar.gz"}\n');
  await mkdir(join(dest, 'tests'), { recursive: true });
  await writeFile(join(dest, 'tests', 'x.mjs'), '');
  assert.equal(installPlugin(forge, out, 'marketing'), 'copied');
  assert.match(await readFile(join(dest, '.soot-source.json'), 'utf8'), /v0\.0\.1/);
  assert.deepEqual((await pluginFiles(dest, { slim: false })).filter(f => f !== '.soot-source.json'), release);
  // An installed copy with an older data shape is replaced even at the same release.
  const man = JSON.parse(await readFile(join(dest, 'soot-plugin.json'), 'utf8'));
  man.storage.version = 1;
  await writeFile(join(dest, 'soot-plugin.json'), JSON.stringify(man));
  await writeFile(join(dest, '.soot-source.json'), `{"id":"marketing","repository":"https://github.com/2found/soot-forge/releases/download/v${JSON.parse(await readFile(join(forge, 'package.json'), 'utf8')).version}/m.tar.gz"}\n`);
  assert.equal(installPlugin(forge, out, 'marketing'), 'copied');
});
