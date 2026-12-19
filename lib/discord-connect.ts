// What Discord needs before we send someone there. Discord's "Add to server"
// screen lists only servers where the person can manage the server, so anyone
// without one meets an empty list and no way forward. Of the four outside
// people who pressed Connect Discord from Nov 16 to Dec 19, one pressed it three
// times and never came back connected. Say it before they leave.
export const DISCORD_NEEDS_SERVER =
  'You need a Discord server you own or manage (Manage Server permission). Discord only lists those.'

// Discord's own guide to making a server, free and about a minute.
export const DISCORD_CREATE_SERVER_URL =
  'https://support.discord.com/hc/en-us/articles/204849977-How-do-I-create-a-server'
