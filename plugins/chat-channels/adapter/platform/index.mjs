// The platforms this adapter speaks. A new one is a module beside these and a line
// here, with its declaration in soot-plugin.json; core/ knows none by name.
//
// A platform is a class made with {token, fetch, log, backoffBase}. It has:
//   name, limit     its id, and how many characters one message takes
//   style           how text is written there (core/render.mjs)
//   start()         proves the token → {id, username, display_name}
//   links()         optional {dm, group, invite}: addresses that open the bot
//   listen(inbound, journal, signal, onHealth)   until stopped
//   send(chat, text, {buttons, replyTo}) → id,  edit(chat, id, text) → id
//   typing(chat)    optional
//   ops()           what core/inbound.mjs asks of it
import {Telegram} from './telegram.mjs';
import {Discord} from './discord.mjs';

export const PLATFORMS = {telegram: Telegram, discord: Discord};
