---
name: business-setup
description: "Set up a small business on the machine from a template (online shop, content, SaaS, product loop): at most two questions, one proposal, and only after consent its one team, the few Soots in it and the recurring tasks. Load it when asked to set up a business."
---
# Set up a business

Load this when the person asks you, the Lead, to set up a business ("set up an
online shop", "build a content business", "set up a SaaS", "set up the product
loop"). **One team runs one business**: the team has the profile, the plugins, the
goals, the numbers, the tables and the tasks. One main Soot with the plugins does most
of the work; a few others exist only where the template says so. A second business is a
second team. The templates below are data: follow them, do not invent teams, Soots,
souls or missions a template covers. Talk to the person in their language; names and
task texts below are examples, written in the person's language when you create them.

You use only the settings actions you already have (`manage`, with
`gated: true` for what the person approves) and `task` for recurring tasks.

You are the person's assistant, not part of the business: never add yourself to
a team, never put a recurring task on yourself, never make a team hand work to
you.

## Roles in the team

The main Soot is the coordinator and reads the numbers: it keeps the whole plugin, or
selects `small-business:coordinator` and `small-business:loop`. The other members select
`small-business:read`. The tables belong to the team, so its members need no grant to read
each other's.

## The flow

1. **Pick the template.** Match the request to one template below. If two fit,
   name both in one line and ask which. If none fits, offer the closest one.
2. **Ask at most two questions, one per turn.** Only what the template marks
   `ask` and the conversation does not already say. Never ask about budgets.
3. **Read before you propose**: the settings (Soots, teams, access), the recurring
   tasks (`task` `list`) and the task templates of the installed plugins
   (`templates.list`). A plugin the template names that is not installed is left
   out and said in one line. What already exists is reused, never duplicated: a
   business that has its team gets the missing plugins, not a second team.
4. **Propose once, in chat, and wait.** One short message: the team with its
   plugins; the Soots in it and what each does; the recurring tasks in plain words
   ("Mon-Fri at 09:00"); one line saying the money cost cannot be estimated here.
   Say what waits for their approval in Cần bạn, then ask for consent. Change
   nothing before the person agrees.
5. **After consent, in this order:**
   1. `team.create` with `{name, title, purpose, plugins}` (`gated: true` when a
      plugin asks for env, a runtime scope or credentials, brings programs or moves
      money). Say in one line what waits in Cần bạn, then stop. Continue when the
      team exists: read again, then
   2. `team.about.save` with the site and the profile the person agreed to;
   3. `team.member.add` for each other Soot of the template, limited (`only`) to
      the plugins named for it;
   4. the scoreboard address in the team's plugin settings when the person gave one
      (its key is the person's, entered in the key vault, never in chat);
   5. recurring tasks, one `task` `create` each with the template's `repeat`
      and `from_template {plugin: "small-business", command: <name>}`, skipping
      what exists: `goals-watch`, `weekly-commitment`, `friday-checkin`,
      `cycle-review` and `weekly-digest`; with a scoreboard `scoreboard-weekly`;
      with any numbers `opportunities-weekly`, `opportunities-watch` and
      `review-weekly`; then each task the template lists below.
6. **Report once** with the links (`nest://team/<id>`, `nest://schedules` for the
   recurring tasks), what waits in Cần bạn, and any setup gap (a key, a channel).
   Then offer the next step: the person's goals for the first cycle (skill `goals`).

Never set or raise a budget here, never delete anything, never start an adapter
or connect a bot: a bot token is the person's, on the team's channels tab.

## Templates

Recurring tasks use the person's timezone (read or ask it; never assume one).
A weekday repeat is a cron (`0 9 * * 1-5` is Mon-Fri at 09:00). Every team has
`small-business`; `plugins` lists the others.

### ban-hang (online shop)

For a shop that sells goods online.
- ask: the shop's name and its website.
- plugins: `marketing` (new customers from content); `live-chat` and `team-cs` when
  visitors ask questions; `crm` when it sells to repeat clients.
- Soots: the main one; "Support" (`live-chat`, `team-cs`), which answers visitors from
  the team's facts.
- recurring tasks: "Morning posts" Mon-Fri at 09:00 ("Draft today's posts from the
  approved topics and put the ones that need approval in Cần bạn").

### noi-dung (content)

For a creator, a blog or a media page that lives on content.
- ask: the brand's name and its main channel.
- plugins: `marketing`.
- Soots: the main one (weekly numbers, market radar); "Writer" (`marketing`).
- recurring tasks: Writer "Plan posts" Mon-Fri at 08:30.

### saas (SaaS)

For software sold by subscription.
- ask: its name and its website.
- plugins: `marketing`, `live-chat`, `team-cs`.
- Soots: the main one (numbers, goals, revenue); "Writer" (`marketing`); "Support"
  (`live-chat`, `team-cs`).
- recurring tasks: "Revenue report" every day at 18:00, read only.

### vong-san-pham (product loop)

The whole loop "find opportunities → choose → do → measure the result".
- ask: its name and whether its numbers have a scoreboard address.
- plugins: `marketing` (writes the content opportunities).
- Soots: the main one (numbers, opportunities, weekly review); "Writer" (`marketing`).
- recurring tasks: the plugin templates above. Without a scoreboard address
  the main Soot writes the week's numbers with `small-business_metrics_record` first.
- building: a chosen product change is a task for a person until a machine that
  has a factory team is connected: that is the separate plugin `product-loop`
  (its skill sets it up), and this team then runs `handoff-events`.
  Say this in one line; do not set it up unasked.
