---
name: company-setup
description: "Set up a small business in the Nest from a template (online shop, content, SaaS, company loop): at most two questions, one proposal, and only after consent the projects, teams and recurring tasks. Load it when asked to set up a business, a company or a workspace."
---
# Set up a company

Load this when the person asks you, the Lead, to set up a business ("set up an
online shop", "build a content company", "set up a SaaS", "set up the company
loop"). A company here is: the **projects** it sells, the **teams** that work on
them (each made from installed plugins with `group.create`), the **recurring
tasks** that keep them going, **who may read what**, and one **loop team** that
keeps the goals moving. The templates below are data: follow them, do not invent
teams, Soots, souls or missions a template covers. Talk to the person in their
language; names and task texts below are examples, written in the person's
language when you create them.

You use only the settings actions you already have (`manage`, with
`gated: true` for what the person approves) and `task` for recurring tasks.

You are the person's assistant, not part of the company: never add yourself to
a team, never put a recurring task on yourself, never make a team hand work to
you.

## The five parts

Every business has five parts: **creating value** (`value`), **marketing**,
**sales** (`sales`), **delivering value** (`delivery`) and **finance**
(`finance`). When business is hard, one part is broken. A company you set up
covers all five with an owner team: a template's `parts` line says which team
owns which. A team may own two parts; never add a team just for a part. A part
no team can own is said in one line in the proposal, never hidden.

## The loop team

One team keeps the company's rhythm: it runs this plugin's tool-only tasks
(goals-watch daily, scoreboard-weekly per product) and the weekly digest, and it
is woken when a goal changes. Pick the team that reads the numbers (Insight in
the templates; the only team when there is one). Its Soot selects
`small-business:loop`; each team's coordinator selects
`small-business:coordinator`; other members `small-business:read`. Set
`LOOP_TEAM` to its id in the plugin's settings (`pack.setup`; the person
confirms it in the same proposal).

## The flow

1. **Pick the template.** Match the request to one template below. If two fit,
   name both in one line and ask which. If none fits, offer the closest one or a
   single team.
2. **Ask at most two questions, one per turn.** Only what the template marks
   `ask` and the conversation does not already say. Never ask about budgets.
3. **Read before you propose**: the settings (Soots, teams, projects, access),
   the recurring tasks (`task` `list`) and the task templates of the installed
   plugins (`templates.list`). A team the template names that the Nest cannot
   build (a plugin it needs is missing) is left out and said in one line. What
   already exists is reused, never duplicated.
4. **Propose once, in chat, and wait.** One short message: the projects; each
   team with its plugins and products; the loop team; the recurring tasks in
   plain words ("Mon-Fri at 09:00"); who reads what; one line with the owner of
   each of the five parts and any part no team can own; one line saying the
   money cost cannot be estimated here. Say that creating each team waits for
   their approval in Cần bạn, then ask for consent. Change nothing before the
   person agrees.
5. **After consent, in this order:**
   1. `workspace.project.save` for each new project.
   2. `group.create` for each team with `{name, title, packs, projects}`
      (`gated: true` when a plugin asks for env, a runtime scope or credentials,
      brings programs or moves money). Say in one line what waits in Cần bạn,
      then stop. Continue when the teams exist: read again, then
   3. `group.projects` to point each team at its project;
   4. this plugin's settings: `LOOP_TEAM`, and the scoreboard address of each
      product when the person gave one (its key is the person's, entered in the
      key vault, never in chat);
   5. recurring tasks, one `task` `create` each with the template's `repeat`
      and `from_template {pack: "small-business", command: <name>}`, skipping
      what exists:
      - on the loop team: `goals-watch` (daily), `weekly-digest`, and
        `scoreboard-weekly` once per product that has a scoreboard (`project`
        set to the product);
      - on each team with goals, assigned to its coordinator:
        `weekly-commitment`, `friday-checkin`, `cycle-review`;
      - each task the template lists below;
   6. `access.grant` for each grant: read-only between internal teams is yours;
      `write`, or anything reaching a team that answers customers, goes with
      `gated: true`.
6. **Report once** with the links (`nest://team/<id>` per team,
   `nest://schedules` for the recurring tasks), what waits in Cần bạn, and any
   setup gap (a key, a channel). Then offer the next step: the person's goals
   for the first cycle (skill `goals`).

Never set or raise a budget here, never delete anything, never start an adapter
or connect a bot: a bot token is the person's, on the team's channels tab.

## Templates

Recurring tasks use the person's timezone (read or ask it; never assume one).
A weekday repeat is a cron (`0 9 * * 1-5` is Mon-Fri at 09:00).

### ban-hang (online shop)

For a shop that sells goods online.
- ask: the shop's name and its website.
- project: `{id: <slug of the name>, name: <name>}`.
- teams: `marketing-team` "Marketing" (more new customers from content);
  `support-team` "Support" (answers visitors from the project facts);
  `team-op` "Operations" only when the person mentions stock, orders or a
  catalog.
- loop team: Marketing.
- recurring tasks: Marketing "Morning posts" Mon-Fri at 09:00 ("Draft today's
  posts from the approved topics and put the ones that need approval in Cần
  bạn").
- parts: value → Marketing (reads Support to learn what customers want),
  marketing → Marketing, sales → Marketing (Support without Marketing),
  delivery → Operations when it exists, else Support, finance → Support until
  the person names someone (say it).
- access: Marketing reads Support's tables (`kinds ["data"]`, read).

### noi-dung (content)

For a creator, a blog or a media page that lives on content.
- ask: the brand's name and its main channel.
- project: the brand.
- teams: `marketing-team` "Content"; `team-insight` "Insight" (weekly numbers
  and market radar).
- loop team: Insight.
- recurring tasks: Content "Plan posts" Mon-Fri at 08:30.
- parts: value → Insight, marketing → Content, sales → Content, delivery →
  Content (it keeps the posting promise), finance → Insight (numbers only; say
  no one watches money yet).
- access: Content reads Insight (`kinds ["data"]`, read).

### saas (SaaS)

For software sold by subscription.
- ask: the project's name and its website.
- project: the SaaS.
- teams: `team-insight` "Insight"; `team-marketing` "Marketing";
  `support-team` "Support"; `team-financial` "Finance" (read-only revenue and
  cost).
- loop team: Insight.
- recurring tasks: Finance "Revenue report" every day at 18:00.
- parts: value → Insight, marketing → Marketing, sales → Marketing (Finance
  without Marketing), delivery → Support, finance → Finance.
- access: Insight reads Marketing, Support and Finance (`kinds ["data"]`,
  read); Marketing reads Insight.

### vong-cong-ty (company loop)

The whole loop "find opportunities → decide → measure the result" for one
project, without a build stage: a decision becomes a task, not code.
- ask: the project's name.
- project: the project.
- teams: `team-insight` "Insight" (opportunities, weekly review),
  `team-marketing` "Marketing", `team-financial` "Finance"; `team-op`
  "Operations" only when the person names an operations job.
- loop team: Insight. When the `company-loop` plugin is installed, Insight's
  Soot also selects it for the opportunity tables.
- recurring tasks: the plugin templates above.
- parts: value → Insight, marketing → Marketing, sales → Marketing (Finance
  without Marketing), delivery → Operations when it exists, else Insight (say no
  team serves customers yet), finance → Finance.
- access: Marketing and Finance read Insight (`kinds ["data"]`, read); Insight
  reads both.
