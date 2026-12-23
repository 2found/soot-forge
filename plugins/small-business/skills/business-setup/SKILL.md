---
name: business-setup
description: "Set up a small business on the machine from a template (online shop, content, SaaS, product loop): at most two questions, one proposal, and only after consent the projects, teams and recurring tasks. Load it when asked to set up a business or a workspace."
---
# Set up a business

Load this when the person asks you, the Lead, to set up a business ("set up an
online shop", "build a content business", "set up a SaaS", "set up the product
loop"). A business here is: the **projects** it sells, the **teams** that work on
them (each made from installed plugins with `team.create`), the **recurring
tasks** that keep them going, **who may read what**, and one **loop team** that
keeps the goals moving. The templates below are data: follow them, do not invent
teams, Soots, souls or missions a template covers. Talk to the person in their
language; names and task texts below are examples, written in the person's
language when you create them.

You use only the settings actions you already have (`manage`, with
`gated: true` for what the person approves) and `task` for recurring tasks.

You are the person's assistant, not part of the business: never add yourself to
a team, never put a recurring task on yourself, never make a team hand work to
you.

## The loop team

One team keeps the business's rhythm: it runs this plugin's tool-only tasks
(goals-watch daily, scoreboard-weekly per product, opportunities-watch), the
weekly digest and the weekly opportunities, and it is woken when a goal changes. Pick the team that reads the numbers (Business in
the templates; the only team when there is one). Its Soot selects
`small-business:loop`; each team's coordinator selects
`small-business:coordinator`; other members `small-business:read`. Set
`LOOP_TEAM` to its id in the plugin's settings (`plugin.setup`; the person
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
   plain words ("Mon-Fri at 09:00"); who reads what; one line saying the
   money cost cannot be estimated here. Say that creating each team waits for
   their approval in Cần bạn, then ask for consent. Change nothing before the
   person agrees.
5. **After consent, in this order:**
   1. `workspace.project.save` for each new project.
   2. `team.create` for each team with `{name, title, plugins, projects}`
      (`gated: true` when a plugin asks for env, a runtime scope or credentials,
      brings programs or moves money). Say in one line what waits in Cần bạn,
      then stop. Continue when the teams exist: read again, then
   3. `team.projects` to point each team at its project;
   4. this plugin's settings: `LOOP_TEAM`, and the scoreboard address of each
      product when the person gave one (its key is the person's, entered in the
      key vault, never in chat);
   5. recurring tasks, one `task` `create` each with the template's `repeat`
      and `from_template {plugin: "small-business", command: <name>}`, skipping
      what exists:
      - on the loop team: `goals-watch` (daily), `weekly-digest`, and
        `scoreboard-weekly` once per product that has a scoreboard (`project`
        set to the product). A product with numbers also gets
        `opportunities-weekly`, `opportunities-watch` and `review-weekly`;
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
- access: Marketing reads Support's tables (`kinds ["data"]`, read).

### noi-dung (content)

For a creator, a blog or a media page that lives on content.
- ask: the brand's name and its main channel.
- project: the brand.
- teams: `marketing-team` "Content"; `business` "Business" (weekly numbers
  and market radar).
- loop team: Business.
- recurring tasks: Content "Plan posts" Mon-Fri at 08:30.
- access: Content reads Business (`kinds ["data"]`, read).

### saas (SaaS)

For software sold by subscription.
- ask: the project's name and its website.
- project: the SaaS.
- teams: `business` "Business"; `team-marketing` "Marketing";
  `support-team` "Support"; `team-financial` "Finance" (read-only revenue and
  cost).
- loop team: Business.
- recurring tasks: Finance "Revenue report" every day at 18:00.
- access: Business reads Marketing, Support and Finance (`kinds ["data"]`,
  read); Marketing reads Business.

### vong-san-pham (product loop)

The whole loop "find opportunities → choose → do → measure the result" for one
product.
- ask: the project's name and whether its numbers have a scoreboard address.
- project: the project.
- teams: `business` "Business" (numbers, opportunities, weekly review),
  `team-marketing` "Marketing" (writes the content opportunities),
  `team-financial` "Finance"; `team-op` "Operations" only when the person names
  an operations job.
- loop team: Business.
- recurring tasks: the plugin templates above. Without a scoreboard address
  Business writes the week's numbers with `small-business_metrics_record` first.
- building: a chosen product change is a task for a person until a machine that
  has the project's code is connected. Then its Soot selects
  `small-business:builder`, the env `PRODUCT_REPOS` names the project
  on that machine, `builds-pull` and `builds-watch` run there, and the loop team
  here runs `handoff-events`. Say this in one
  line; do not set it up unasked.
- access: Marketing and Finance read Business (`kinds ["data"]`, read); Business
  reads both.
