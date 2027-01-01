// Audience pages served by app/for/[slug]. ChatGPT sends most of SocialMate's
// signups, almost all of them to /for/* pages (9 of 12 since Oct 15 landed on
// /for/tiktok-creators), so these answer the questions each audience asks AI,
// for the platforms where SocialMate does something few schedulers do.
//
// Every claim here is checked against the code it describes. Plan numbers are
// not written here: the page reads them from lib/plan.ts and lib/post-limits.ts
// so a price or limit change can never leave these pages behind.
//
// The hand-built pages in app/for/<name>/ take priority over this route, so a
// slug here must never repeat one of those folders.

export type FeatureIcon =
  | 'calendar' | 'radio' | 'repeat' | 'clock' | 'image' | 'reply' | 'chart'
  | 'thread' | 'bot' | 'store' | 'sparkles' | 'users' | 'globe' | 'send'

export interface Audience {
  slug: string
  /** <title> and the search result headline. */
  title: string
  description: string
  eyebrow: string
  h1: string
  /** The direct answer, first thing on the page. AI search quotes this. */
  answer: string
  features: { icon: FeatureIcon; title: string; body: string }[]
  steps: string[]
  /** What it does not do. Said plainly so nobody signs up for the wrong thing. */
  limits: string[]
  faq: { q: string; a: string }[]
  related: { href: string; label: string }[]
}

const BASE_AUDIENCES: Audience[] = [
  {
    slug: 'discord-communities',
    title: 'Free Discord Announcement Scheduler',
    description: 'Schedule announcements to your Discord server, rotate reminders automatically and post when you go live on Twitch. Free plan included.',
    eyebrow: 'For Discord server owners and mods',
    h1: 'Schedule Discord announcements, free',
    answer: 'SocialMate posts to your Discord server on a schedule. Add the SocialMate bot, pick the channel, and write announcements, event reminders or patch notes ahead of time. The free plan covers one server and 250 posts a month.',
    features: [
      { icon: 'calendar', title: 'Scheduled announcements', body: 'Write it now and pick the time. The post lands in your channel then, with images if you attach them, up to Discord\'s 2,000 characters.' },
      { icon: 'repeat', title: 'Reminders that rotate', body: 'Campaign mode posts a set of messages on the days and times you choose until an end date, so server rules, event reminders and links come around on their own.' },
      { icon: 'radio', title: 'Go-live alerts', body: 'When your Twitch stream starts, SocialMate posts your alert to the channel, once per stream, in your own words.' },
      { icon: 'clock', title: 'Timestamps in everyone\'s time zone', body: 'Our free Discord timestamp generator makes the codes Discord shows in each reader\'s own time zone. Paste them into any scheduled post.' },
      { icon: 'send', title: 'The same post everywhere else', body: 'Send one announcement to Discord, Telegram, Bluesky, Mastodon, LinkedIn and X at the same time, instead of copying it six times.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'On the Accounts page, connect Discord, add the SocialMate bot to your server and pick the channel it posts into.',
      'Open Compose, write your announcement, choose Discord and pick a time.',
      'For a channel the bot is not in, add a webhook for it on the Destinations page.',
    ],
    limits: [
      'SocialMate posts to channels. It does not moderate, assign roles or reply to members for you.',
      'The bot needs permission to see and send messages in the channel it posts to. If a post fails, the error says which permission is missing.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free Discord scheduler?', a: 'Yes. SocialMate\'s free plan schedules posts to one Discord server, up to 250 posts a month across all your platforms, up to 2 weeks ahead. Pro ($8 a month) covers up to 5 servers and schedules a month ahead.' },
      { q: 'Do I need to run my own Discord bot?', a: 'No. You add SocialMate\'s bot to your server and pick a channel. If you would rather not add a bot, you can post through a channel webhook instead.' },
      { q: 'Can it post when I go live on Twitch?', a: 'Yes. Go-live alerts post to Discord when your Twitch stream starts, once per stream. The free plan includes one alert, Pro up to 5.' },
      { q: 'Can I repeat an announcement every week?', a: 'Yes. Campaign mode rotates up to 20 messages on the days and times you pick until an end date, up to 26 weeks.' },
    ],
    related: [
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
    ],
  },
  {
    slug: 'telegram-channels',
    title: 'Free Telegram Channel Scheduler',
    description: 'Schedule posts to your Telegram channel or group through your own bot, with photos, video, rotating campaigns and go-live alerts. Free plan included.',
    eyebrow: 'For Telegram channel and group admins',
    h1: 'Schedule Telegram channel posts, free',
    answer: 'SocialMate schedules posts to your Telegram channel or group, public or private, through a bot you own. Setup walks you through it: make a bot with @BotFather, press one button to add it to your channel, and SocialMate finds the channel and checks that it can post there before you schedule anything. The free plan covers one bot and 250 posts a month.',
    features: [
      { icon: 'calendar', title: 'Scheduled channel posts', body: 'Write posts ahead and pick the time. Long text posts go up to Telegram\'s 4,096-character limit, and you can attach photos or a video.' },
      { icon: 'bot', title: 'Your bot, your channel', body: 'Posts come from a bot you created, so your channel never depends on someone else\'s bot staying in it.' },
      { icon: 'repeat', title: 'Campaigns that rotate', body: 'Campaign mode posts a set of messages on your chosen days and times until an end date, reworded by AI if you want, so promos never read the same twice in a row.' },
      { icon: 'radio', title: 'Go-live alerts', body: 'When your Twitch stream starts, SocialMate posts your alert to Telegram, once per stream.' },
      { icon: 'send', title: 'Cross-post in one step', body: 'Send the same post to Telegram, Discord, Bluesky, Mastodon, LinkedIn and X at once.' },
    ],
    steps: [
      'Create a free SocialMate account and choose Telegram.',
      'Message @BotFather, create a bot and paste its reply into SocialMate. It picks out the token for you.',
      'Press "Add to a channel" or "Add to a group" and say yes in Telegram. SocialMate then finds the channel by itself.',
      'Write your first post and send it now, or pick a time.',
    ],
    limits: [
      'SocialMate posts to channels and groups. It does not reply to members or run commands in your chat.',
      'The bot has to be an admin of the channel to post there.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can I schedule posts to a Telegram channel for free?', a: 'Yes. SocialMate\'s free plan schedules posts to a Telegram channel through one bot, up to 250 posts a month in total, up to 2 weeks ahead.' },
      { q: 'Why do I need my own bot?', a: 'Telegram channels only accept posts from admins, and a bot you create can be made an admin of your channel. It takes about two minutes with @BotFather and keeps your channel under your control.' },
      { q: 'Does it work with a private Telegram channel?', a: 'Yes. Add your bot to the channel as an admin and SocialMate finds it. If it does not show up, open any post in the channel, choose Copy Link and paste that.' },
      { q: 'How do I know the bot can post in my channel?', a: 'SocialMate asks Telegram before it saves the channel. If the bot is missing or lacks permission, it says so right away and tells you what to change.' },
      { q: 'Can it post photos and videos?', a: 'Yes. Attach photos or a video of up to 50 MB in Compose and they post with your text.' },
      { q: 'Can I post the same thing to Discord and X too?', a: 'Yes. Pick every platform you want in Compose and SocialMate posts to each one. X needs the Pro plan.' },
    ],
    related: [
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/pricing', label: 'Plans and limits' },
    ],
  },
  {
    slug: 'bluesky-creators',
    title: 'Free Bluesky Scheduler',
    description: 'Schedule Bluesky posts, post real threads, reply to mentions and see your engagement, with an app password. Free plan included.',
    eyebrow: 'For Bluesky creators',
    h1: 'Schedule Bluesky posts, free',
    answer: 'SocialMate schedules posts to Bluesky with an app password, so your main password never leaves Bluesky. Plan posts ahead, publish real threads, reply to mentions from one inbox and pull your likes, reposts and replies into analytics. The free plan covers one Bluesky account and 250 posts a month.',
    features: [
      { icon: 'calendar', title: 'Scheduled posts', body: 'Write posts ahead and pick the time, with images. Bluesky allows 300 characters, and an emoji counts as one.' },
      { icon: 'thread', title: 'Real threads', body: 'The thread builder publishes each part as a reply to the one before, so it reads as a proper thread on Bluesky.' },
      { icon: 'reply', title: 'Replies from one inbox', body: 'See your Bluesky mentions and replies next to your other platforms and answer them without switching apps.' },
      { icon: 'chart', title: 'Engagement in one place', body: 'Sync your likes, reposts and replies into SocialMate\'s analytics to see which posts land.' },
      { icon: 'repeat', title: 'Campaigns and go-live alerts', body: 'Rotate a set of posts on a schedule until an end date, and post automatically when your Twitch stream starts.' },
    ],
    steps: [
      'In Bluesky, go to Settings, then App Passwords, and create one for SocialMate.',
      'In SocialMate, connect Bluesky with your handle and that app password.',
      'Write a post or a thread in Compose, choose Bluesky and pick a time.',
    ],
    limits: [
      'Threads publish as a reply chain when you post them now. A scheduled post is a single post.',
      'Bluesky\'s 300-character limit applies to each post.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free Bluesky scheduler?', a: 'Yes. SocialMate\'s free plan schedules posts to one Bluesky account, up to 250 posts a month in total, up to 2 weeks ahead.' },
      { q: 'Is it safe to connect my Bluesky account?', a: 'SocialMate connects with an app password, which Bluesky made for exactly this. You can revoke it in Bluesky\'s settings at any time, and your main password is never shared.' },
      { q: 'Can I schedule a Bluesky thread?', a: 'You can write a thread in the thread builder and post it now as a proper reply chain. Scheduled posts go out one at a time.' },
      { q: 'Can I post to Bluesky and X at the same time?', a: 'Yes. Choose both in Compose. X needs the Pro plan; Bluesky is free.' },
    ],
    related: [
      { href: '/tools/thread-splitter', label: 'Free thread splitter for Bluesky and X' },
      { href: '/for/mastodon-users', label: 'Mastodon scheduler' },
      { href: '/pricing', label: 'Plans and limits' },
    ],
  },
  {
    slug: 'mastodon-users',
    title: 'Free Mastodon Scheduler for Any Instance',
    description: 'Schedule Mastodon posts on any instance, reply to mentions and see favourites and boosts, alongside Bluesky and your other platforms. Free plan included.',
    eyebrow: 'For Mastodon and the fediverse',
    h1: 'Schedule Mastodon posts on any instance, free',
    answer: 'SocialMate schedules posts to Mastodon on whichever instance you use. Sign in through your instance, plan posts ahead, reply to mentions from one inbox and pull your favourites, boosts and replies into analytics. The free plan covers one Mastodon account and 250 posts a month.',
    features: [
      { icon: 'globe', title: 'Any instance', body: 'Type your instance, sign in there, and SocialMate posts to your account. Your password stays with your instance.' },
      { icon: 'calendar', title: 'Scheduled posts', body: 'Write ahead and pick the time, with images, up to the usual 500 characters.' },
      { icon: 'reply', title: 'Replies from one inbox', body: 'Mastodon mentions sit next to Bluesky and your other platforms, and you can reply from there.' },
      { icon: 'chart', title: 'Favourites and boosts', body: 'Sync your favourites, boosts and replies into analytics to see what your followers respond to.' },
      { icon: 'send', title: 'Post to both networks', body: 'Most people on Mastodon are on Bluesky too. Post to both, and to Discord, Telegram and LinkedIn, in one step.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'On the Accounts page, connect Mastodon, type your instance and sign in there.',
      'Write a post in Compose, choose Mastodon and pick a time.',
    ],
    limits: [
      'SocialMate posts and replies. It does not follow, boost or favourite for you.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Does SocialMate work with my Mastodon instance?', a: 'It works with Mastodon instances that allow apps to sign in, which is the standard setup. You type your instance and sign in there.' },
      { q: 'Is Mastodon scheduling free?', a: 'Yes. The free plan schedules posts to one Mastodon account, up to 250 posts a month in total, up to 2 weeks ahead.' },
      { q: 'Can I post to Mastodon and Bluesky together?', a: 'Yes. Choose both in Compose and the same post goes to each.' },
    ],
    related: [
      { href: '/for/bluesky-creators', label: 'Bluesky scheduler' },
      { href: '/tools/thread-splitter', label: 'Free thread splitter for Mastodon' },
      { href: '/pricing', label: 'Plans and limits' },
    ],
  },
  {
    slug: 'shopify-stores',
    title: 'Promote Your Shopify Products on Social, Automatically',
    description: 'Import your Shopify products into a campaign and SocialMate posts them on your schedule until an end date, reworded each time, to Bluesky, Mastodon, Discord, Telegram, LinkedIn and X.',
    eyebrow: 'For Shopify store owners',
    h1: 'Promote your Shopify products automatically',
    answer: 'SocialMate can turn your Shopify store into a posting schedule. Type your store address, pick the products, and campaign mode posts them on the days and times you choose until an end date, with each product\'s link and photo, reworded by AI so the same words never post twice in a row.',
    features: [
      { icon: 'store', title: 'Import your products', body: 'SocialMate reads your store\'s public product list, up to your 50 newest products, and turns each one into a post with its link and photo.' },
      { icon: 'repeat', title: 'Posts on a rotation', body: 'Pick the days of the week, up to 4 times a day, and an end date up to 26 weeks out. Posts are made a week ahead, so you can check and edit them in your queue.' },
      { icon: 'sparkles', title: 'Reworded every time', body: 'Turn on rewording and each message gets 6 AI versions. It costs 2 AI credits per message, once, when you create the campaign.' },
      { icon: 'send', title: 'Where it posts', body: 'Bluesky, Mastodon, Discord, Telegram, LinkedIn and X. X needs the Pro plan.' },
      { icon: 'users', title: 'Your community too', body: 'Post drops and restocks straight into your Discord server or Telegram channel, where your regulars already are.' },
    ],
    steps: [
      'Create a free SocialMate account and connect the platforms you post to.',
      'Open Campaigns, start a new campaign and type your store address.',
      'Pick the products, the days and times, and an end date.',
      'Turn on rewording if you want fresh wording each time, then start the campaign.',
    ],
    limits: [
      'SocialMate does not post to Instagram, Facebook or Pinterest yet.',
      'Imports read your store\'s public product list. Products hidden from your online store are not imported.',
      'A campaign can be run by the workspace owner or an admin.',
    ],
    faq: [
      { q: 'How do I promote my Shopify products on social media automatically?', a: 'In SocialMate, start a campaign, type your Shopify store address and pick your products. SocialMate posts them on the days and times you choose until your end date, each with its link and photo.' },
      { q: 'Do I need to install a Shopify app?', a: 'No. Every Shopify store publishes a public product list, and SocialMate reads that. Nothing is installed in your store.' },
      { q: 'Does it post to Instagram or Facebook?', a: 'Not yet. Campaigns post to Bluesky, Mastodon, Discord, Telegram, LinkedIn and X.' },
      { q: 'What does it cost?', a: 'Campaigns are included on the free plan, which posts up to 250 times a month. AI rewording costs 2 credits per message, once; the free plan includes AI credits every month.' },
    ],
    related: [
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/pricing', label: 'Plans and limits' },
    ],
  },
  {
    slug: 'indie-hackers',
    title: 'Build in Public on X, Bluesky, LinkedIn and Mastodon',
    description: 'A free scheduler for solo founders building in public: write once, post to Bluesky, LinkedIn, Mastodon, Discord and Telegram (and X on Pro), with real threads and launch campaigns.',
    eyebrow: 'For solo founders building in public',
    h1: 'Build in public everywhere, from one place',
    answer: 'SocialMate lets a solo founder write an update once and post it to Bluesky, LinkedIn, Mastodon, Discord and Telegram on a schedule, and to X on Pro. Plan a launch as a campaign, post threads as real reply chains, and keep going on the free plan until the product pays for Pro.',
    features: [
      { icon: 'send', title: 'One update, every network', body: 'Write your progress update once and post it to every platform you use, at the time each audience is awake.' },
      { icon: 'thread', title: 'Threads that stay threads', body: 'The thread builder posts each part as a reply to the last on Bluesky, Mastodon and X.' },
      { icon: 'repeat', title: 'Launch campaigns', body: 'Line up your launch posts and reminders as a campaign that runs on your schedule until launch day.' },
      { icon: 'sparkles', title: 'Drafts in your voice', body: 'On Pro, SOMA reads your notes or a doc and drafts posts in your voice for you to approve, so a busy week still gets posted.' },
      { icon: 'users', title: 'Your community channels', body: 'Post updates straight into your Discord server or Telegram channel, next to your public posts.' },
    ],
    steps: [
      'Create a free SocialMate account and connect your platforms.',
      'Write your update in Compose and pick every platform it should go to.',
      'Pick a time, or post it now.',
    ],
    limits: [
      'Posting to X needs the Pro plan ($8 a month), because X charges for every post.',
      'Instagram and Facebook posting are not available yet. YouTube takes video only.',
    ],
    faq: [
      { q: 'What is a free tool to build in public on multiple platforms?', a: 'SocialMate\'s free plan posts to Bluesky, LinkedIn, Mastodon, Discord, Telegram, TikTok and YouTube, up to 250 posts a month. Add X on Pro for $8 a month.' },
      { q: 'Can I post a thread to X and Bluesky at the same time?', a: 'Yes. Write it once in the thread builder, pick both and post it now; each part replies to the one before on each platform. X needs Pro.' },
      { q: 'Who built SocialMate?', a: 'One founder, building it after a day job and in public, which is why the free plan is real and the paid plans are priced for people paying out of pocket.' },
    ],
    related: [
      { href: '/tools/thread-splitter', label: 'Free thread splitter' },
      { href: '/for/bluesky-creators', label: 'Bluesky scheduler' },
      { href: '/story', label: 'How SocialMate was built' },
    ],
  },
  {
    slug: 'onlyfans-creators',
    title: 'Promote Your OnlyFans on X, Telegram and Bluesky',
    description: 'Schedule the posts that send fans to your OnlyFans: previews, links and updates on X, Telegram, Bluesky, Mastodon and Discord. For chefs, trainers, musicians and every other creator.',
    eyebrow: 'For OnlyFans creators',
    h1: 'Schedule the posts that bring fans to your OnlyFans',
    answer: 'SocialMate schedules the promo posts that point people to your OnlyFans, on X, Telegram, Bluesky, Mastodon and Discord. It does not post to OnlyFans itself, because OnlyFans has no official way for outside apps to post. Chefs, trainers, musicians and coaches sell subscriptions there too, and the free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Promo posts on a schedule', body: 'Write a week of previews and link posts in one sitting and pick the times. They go out while you are filming, training or cooking.' },
      { icon: 'repeat', title: 'Rotate your offers', body: 'Campaign mode cycles up to 20 messages, like your subscription link, a new recipe drop or a trial offer, on the days and times you pick until an end date.' },
      { icon: 'bot', title: 'A Telegram channel for fans', body: 'Run a free Telegram channel and post updates to it through a bot you own, so your fans hear from you even when an algorithm does not show them your posts.' },
      { icon: 'sparkles', title: 'Captions and hooks', body: 'AI tools write captions and hooks from one sentence, paid for with AI credits. The free plan includes 50 a month.' },
      { icon: 'send', title: 'One post, every platform', body: 'Send the same update to X, Telegram, Bluesky, Mastodon and Discord at once, instead of copying it five times.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where you promote, like Telegram, Bluesky or X.',
      'Write a post with your OnlyFans link in Compose and pick a time, or set up a campaign that rotates several.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to OnlyFans, read your OnlyFans stats or message your fans. OnlyFans has no official way for outside apps to do that, and tools that log in as you break its rules and put your account at risk.',
      'SocialMate does not add adult content labels on any platform, so keep what you schedule safe for work and within each platform\'s rules.',
      'Instagram, Facebook and Reddit are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can SocialMate post to OnlyFans?', a: 'No. OnlyFans has no official way for outside apps to post. SocialMate schedules the posts on other platforms that send people to your OnlyFans page.' },
      { q: 'Is there a free scheduler for promoting an OnlyFans?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Telegram, Bluesky, Mastodon and Discord, up to 2 weeks ahead. X needs Pro, $8 a month.' },
      { q: 'Is OnlyFans only adult content?', a: 'No. Chefs, personal trainers, musicians, artists and coaches sell subscriptions there too. SocialMate works the same way for all of them.' },
      { q: 'Can I repeat my promo every week?', a: 'Yes. Campaign mode rotates up to 20 messages until an end date, up to 26 weeks, and can reword them with AI so they do not read the same every time.' },
    ],
    related: [
      { href: '/for/fansly-creators', label: 'Promote a Fansly' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
      { href: '/for/virtual-assistants', label: 'SocialMate for assistants and managers' },
    ],
  },
  {
    slug: 'patreon-creators',
    title: 'Free Post Scheduler for Patreon Creators',
    description: 'Schedule the posts that bring in new patrons: previews, launch posts and reminders on Bluesky, X, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For Patreon creators',
    h1: 'Schedule the posts that bring in new patrons',
    answer: 'SocialMate schedules the public posts that send people to your Patreon, on Bluesky, X, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube. It does not post to Patreon itself. Write your previews and reminders once and they go out on their own. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Previews on a schedule', body: 'Queue a preview for every new episode, chapter or track, timed to go out when it drops.' },
      { icon: 'repeat', title: 'Reminders that rotate', body: 'Campaign mode cycles your tier perks, goals and join link on the days and times you choose until an end date.' },
      { icon: 'users', title: 'Announce in your patron Discord', body: 'Post announcements to your Discord server through the SocialMate bot, at the time you pick.' },
      { icon: 'radio', title: 'Go-live alerts', body: 'If you stream on Twitch, SocialMate posts your alert when you go live, once per stream.' },
      { icon: 'send', title: 'One post, many platforms', body: 'Send the same update to your connected text platforms at once instead of copying it around.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where your audience is, like Bluesky, Discord or X.',
      'Write a post with your Patreon link in Compose and pick a time, or set up a campaign that rotates several.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to Patreon, read your Patreon stats or manage your patrons.',
      'It does not watch Patreon for new posts. Announcements go out at the time you schedule them.',
      'Instagram and Facebook are not available, and YouTube takes video only. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can SocialMate post to Patreon?', a: 'No. SocialMate schedules the public posts on other platforms that send people to your Patreon page.' },
      { q: 'Is there a free scheduler for Patreon creators?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube, up to 2 weeks ahead. X needs Pro, $8 a month.' },
      { q: 'Can it announce new Patreon posts in my Discord?', a: 'Yes, as a scheduled post. Write the announcement, choose Discord and pick the time. It does not detect new Patreon posts on its own.' },
    ],
    related: [
      { href: '/for/podcasters', label: 'SocialMate for podcasters' },
      { href: '/for/musicians', label: 'SocialMate for musicians' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
    ],
  },
  {
    slug: 'clippers',
    title: 'Free Clip Maker and Scheduler for Twitch Clippers',
    description: 'Turn a stream or long video into vertical clips with captions, free and with no watermark, then post them to TikTok and YouTube Shorts on a schedule.',
    eyebrow: 'For clippers and clip channels',
    h1: 'Make clips from a stream and schedule them, free',
    answer: 'SocialMate opens a stream recording in your browser, finds its best moments by sound, and turns them into vertical clips with word by word captions, with no upload and no watermark. Post them to TikTok and YouTube Shorts, now or on a schedule. It also shows the most-viewed clips on any public Twitch channel and turns one into a scheduled post with the clip link, for X, Bluesky, Mastodon, Discord, Telegram and LinkedIn. Paid plans connect several accounts on each platform, so one queue can run several clip channels.',
    features: [
      { icon: 'sparkles', title: 'Finds the moments for you', body: 'Open a recording of any length. Each moment is listed with why it was picked, strongest first. Cam on top with the game below, blurred backdrop, full frame or a slow punch in, with captions, a title and your logo.' },
      { icon: 'clock', title: 'Clips a live stream by itself', body: 'Catch live reads up to 10 Twitch chats while its tab is open, learns what is normal in each, and makes a clip on your Twitch account when one goes off.' },
      { icon: 'radio', title: 'Clips from any Twitch channel', body: 'Search a public Twitch channel and see its 20 most-viewed clips with thumbnails. The free plan includes 100 channel lookups a month, Pro 1,000.' },
      { icon: 'calendar', title: 'One click to a post', body: 'Pick a clip and Compose opens with its title and link filled in. Add your caption, choose platforms and a time.' },
      { icon: 'send', title: 'Clip videos to TikTok and Shorts', body: 'One upload goes to TikTok publicly and to YouTube as a Short, now or on a schedule. The free plan includes 20 scheduled TikTok videos a month. Record your own voice over a clip first if you like.' },
      { icon: 'users', title: 'Several channels, one queue', body: 'Pro connects up to 5 accounts on each platform and Agency up to 10, so each clip channel keeps its own account and one calendar shows them all.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the accounts you post clips from, like X, Bluesky, Discord, TikTok or YouTube.',
      'Open Clips and choose a recording, or search a Twitch channel for a clip to link to.',
      'Pick your moments, set the layout and captions, then post or schedule them.',
    ],
    limits: [
      'SocialMate does not download other people\'s streams. The clip maker opens a recording you already have, and a Twitch clip post is a link.',
      'The clip maker finds moments by sound. A recording that is equally loud all the way through needs you to mark your own.',
      'Only post clips you have the right to share. Many streamers welcome clippers and some do not, and platforms take reposts down on copyright claims.',
      'Catch live only works while its tab is open, and only for Twitch. Some channels don\'t allow clips.',
      'It does not post new clips on its own; you pick every one. Instagram Reels and Reddit are not available. A vertical clip of up to 3 minutes sent to YouTube becomes a Short. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free tool for Twitch clippers?', a: 'Yes. The clip maker at socialmate.studio/tools/clip-maker is free with an account: it finds moments in a recording and makes vertical clips with captions, with no watermark. SocialMate\'s free plan also includes 100 Twitch channel lookups a month and up to 250 scheduled posts a month to Bluesky, Discord, Telegram, Mastodon, LinkedIn and YouTube (up to 30 videos), plus 20 TikTok videos. X needs Pro, $8 a month.' },
      { q: 'Can SocialMate post new clips automatically?', a: 'No. You choose each clip, so nothing goes out under your name that you did not pick.' },
      { q: 'Can I post the same clip to TikTok and X?', a: 'Yes, in two steps: the link post goes out from Compose, and the video goes to TikTok from Video Studio.' },
      { q: 'Can I run more than one clip channel?', a: 'Yes. The free plan connects 1 account per platform, Pro up to 5 and Agency up to 10.' },
    ],
    related: [
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/for/tiktok-creators', label: 'TikTok scheduler' },
      { href: '/tools/clip-maker', label: 'Free clip maker' },
      { href: '/vs/highlightz', label: 'SocialMate vs Highlightz' },
    ],
  },
  {
    slug: 'vtubers',
    title: 'Free Post Scheduler and Go-Live Alerts for VTubers',
    description: 'Schedule stream announcements, post a go-live alert the moment your Twitch stream starts, and share clips on X, Bluesky, Discord, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For VTubers',
    h1: 'Schedule your stream posts and go-live alerts, free',
    answer: 'SocialMate schedules your stream announcements to X, Bluesky, Discord, Telegram, Mastodon and LinkedIn, posts an alert when your Twitch stream starts, and sends clip videos to TikTok and YouTube. Write the week\'s posts in one sitting and get back to your model and your stream. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'radio', title: 'Go-live alerts', body: 'When your Twitch stream starts, SocialMate posts your alert to Discord, Bluesky, Telegram, Mastodon, LinkedIn and X, once per stream, in your own words.' },
      { icon: 'calendar', title: 'Announcements ahead of time', body: 'Post your weekly schedule, debut reminders and birthday stream countdowns days before they happen.' },
      { icon: 'clock', title: 'Start times in every viewer\'s zone', body: 'Use the free Discord timestamp generator so every viewer sees your start time in their own time zone.' },
      { icon: 'image', title: 'Share your clips', body: 'Pick a Twitch clip and schedule a post with its link, or upload an edited clip to TikTok or YouTube.' },
      { icon: 'users', title: 'Your mod can post for you', body: 'The free plan has 2 seats, so a mod or manager can schedule posts to your accounts while you keep the passwords.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect where your viewers are, like X, Bluesky or your Discord server.',
      'Set up a go-live alert for your Twitch channel.',
      'Schedule the week\'s announcements in Compose and check the Queue.',
    ],
    limits: [
      'Go-live alerts work with Twitch only. YouTube and Kick streams are not detected.',
      'SocialMate does not stream, add overlays or read chat.',
      'Instagram and Reddit are not available. YouTube takes video uploads, not community posts or streams. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free scheduler for VTubers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok and YouTube videos. X needs Pro, $8 a month.' },
      { q: 'Can it post when I go live?', a: 'Yes, for Twitch. The free plan includes one go-live alert, Pro up to 5 and Agency up to 10.' },
      { q: 'Can my mod post for me without my password?', a: 'Yes. Invite them as an Editor. They schedule to your connected accounts from their own login.' },
    ],
    related: [
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
    ],
  },
  {
    slug: 'fansly-creators',
    title: 'Promote Your Fansly on X, Telegram and Bluesky',
    description: 'Schedule the posts that send fans to your Fansly: previews, links and updates on X, Telegram, Bluesky, Mastodon and Discord. Free plan included; X needs Pro.',
    eyebrow: 'For Fansly creators',
    h1: 'Schedule the posts that bring fans to your Fansly',
    answer: 'SocialMate schedules the promo posts that point people to your Fansly page, on X, Telegram, Bluesky, Mastodon and Discord. It does not post to Fansly or connect to your Fansly account. Write a week of previews and link posts in one sitting and they go out on time while you create. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Promo posts on a schedule', body: 'Queue your teasers, link posts and new-content announcements for the times your fans are online.' },
      { icon: 'repeat', title: 'Rotate your offers', body: 'Campaign mode cycles up to 20 messages, like your page link, a free trial or a new bundle, on the days and times you pick until an end date.' },
      { icon: 'bot', title: 'A Telegram channel you own', body: 'Post to your Telegram channel through your own bot, so fans hear from you even when an algorithm hides your posts.' },
      { icon: 'users', title: 'A manager can post for you', body: 'Invite a chatter, assistant or manager as an Editor. They schedule to your accounts without your passwords.' },
      { icon: 'send', title: 'One post, every platform', body: 'Send the same update to X, Telegram, Bluesky, Mastodon and Discord at once.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where you promote, like Telegram, Bluesky or X.',
      'Write a post with your Fansly link in Compose and pick a time, or set up a campaign that rotates several.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to Fansly, read your Fansly stats or message your fans.',
      'SocialMate does not add adult content labels on any platform, so keep what you schedule safe for work and within each platform\'s rules.',
      'Instagram, Facebook and Reddit are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can SocialMate post to Fansly?', a: 'No. SocialMate schedules the posts on other platforms that send people to your Fansly page.' },
      { q: 'Is there a free scheduler for promoting a Fansly?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Telegram, Bluesky, Mastodon and Discord, up to 2 weeks ahead. X needs Pro, $8 a month.' },
      { q: 'Can my manager schedule posts for me?', a: 'Yes. The free plan has 2 seats. Invite them as an Editor and they post to your connected accounts from their own login.' },
      { q: 'Can I repeat my promo every week?', a: 'Yes. Campaign mode rotates up to 20 messages until an end date, up to 26 weeks.' },
    ],
    related: [
      { href: '/for/onlyfans-creators', label: 'Promote an OnlyFans' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
      { href: '/for/virtual-assistants', label: 'SocialMate for assistants and managers' },
    ],
  },
  {
    slug: 'fanvue-creators',
    title: 'Promote Your Fanvue on X, Telegram and Bluesky',
    description: 'Schedule the posts that send fans to your Fanvue: previews, links and updates on X, Telegram, Bluesky, Mastodon and Discord. Free plan included; X needs Pro.',
    eyebrow: 'For Fanvue creators',
    h1: 'Schedule the posts that bring fans to your Fanvue',
    answer: 'SocialMate schedules the promo posts that point people to your Fanvue page, on X, Telegram, Bluesky, Mastodon and Discord. It does not post to Fanvue or connect to your Fanvue account. Set up a week of link posts once and they go out on their own. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Promo posts on a schedule', body: 'Queue previews, link posts and announcements for the hours your fans are awake, wherever they live.' },
      { icon: 'repeat', title: 'Rotate your offers', body: 'Campaign mode cycles up to 20 messages on the days and times you pick until an end date, and can reword them with AI so they do not read the same each time.' },
      { icon: 'bot', title: 'A Telegram channel you own', body: 'Post to your Telegram channel through your own bot, a direct line to fans that no algorithm decides.' },
      { icon: 'sparkles', title: 'Captions from one sentence', body: 'AI tools write captions and hooks, paid for with AI credits. The free plan includes 50 a month.' },
      { icon: 'send', title: 'One post, every platform', body: 'Send the same update to X, Telegram, Bluesky, Mastodon and Discord at once.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where you promote, like Telegram, Bluesky or X.',
      'Write a post with your Fanvue link in Compose and pick a time, or set up a campaign that rotates several.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to Fanvue, read your Fanvue stats or message your fans.',
      'SocialMate does not add adult content labels on any platform, so keep what you schedule safe for work and within each platform\'s rules.',
      'Instagram, Facebook and Reddit are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can SocialMate post to Fanvue?', a: 'No. SocialMate schedules the posts on other platforms that send people to your Fanvue page.' },
      { q: 'Is there a free scheduler for promoting a Fanvue?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Telegram, Bluesky, Mastodon and Discord, up to 2 weeks ahead. X needs Pro, $8 a month.' },
      { q: 'Does it write captions for me?', a: 'It can. The AI tools turn one sentence into a caption or hook for a few credits each, and the free plan includes 50 credits a month.' },
    ],
    related: [
      { href: '/for/onlyfans-creators', label: 'Promote an OnlyFans' },
      { href: '/for/fansly-creators', label: 'Promote a Fansly' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
    ],
  },
  {
    slug: 'ko-fi-creators',
    title: 'Free Post Scheduler for Ko-fi and Buy Me a Coffee Creators',
    description: 'Schedule the posts that bring in supporters: new work, shop drops and thank-yous on Bluesky, X, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For Ko-fi and Buy Me a Coffee creators',
    h1: 'Schedule the posts that bring in supporters',
    answer: 'SocialMate schedules the public posts that send people to your Ko-fi or Buy Me a Coffee page, on Bluesky, X, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube. It does not post to either site. Share new work, shop drops and commission slots on a schedule, and keep making things. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'New work, on time', body: 'Queue a post for every finished piece, chapter or episode, timed for when your audience is online.' },
      { icon: 'repeat', title: 'Shop and commission reminders', body: 'Campaign mode rotates your shop items, commission status and support link on the days you choose until an end date.' },
      { icon: 'users', title: 'Your Discord, kept in the loop', body: 'Announce drops in your Discord server through the SocialMate bot, at the time you pick.' },
      { icon: 'send', title: 'One post, many platforms', body: 'Send the same update, picture and all, to Bluesky, Mastodon, Discord and your other platforms at once.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where your supporters follow you.',
      'Write a post with your Ko-fi or Buy Me a Coffee link and pick a time, or set up a campaign.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to Ko-fi or Buy Me a Coffee and does not see your supporters or sales.',
      'It does not post automatically when you get a new supporter.',
      'Instagram, Facebook and Pinterest are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free scheduler for Ko-fi creators?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok and YouTube videos. X needs Pro, $8 a month.' },
      { q: 'Can SocialMate post to my Ko-fi page?', a: 'No. It schedules the posts on other platforms that send people to your page.' },
      { q: 'Can I keep a "commissions open" post going every week?', a: 'Yes. Campaign mode repeats up to 20 messages on the days you choose, for up to 26 weeks.' },
    ],
    related: [
      { href: '/for/artists', label: 'SocialMate for artists' },
      { href: '/for/patreon-creators', label: 'SocialMate for Patreon creators' },
      { href: '/for/content-creators', label: 'SocialMate for content creators' },
    ],
  },
  {
    slug: 'cosplayers',
    title: 'Free Post Scheduler for Cosplayers',
    description: 'Schedule build progress, photo sets and con plans to Bluesky, X, TikTok, YouTube, Discord and Mastodon in one go. Free plan included; X needs Pro.',
    eyebrow: 'For cosplayers',
    h1: 'Schedule your cosplay posts, free',
    answer: 'SocialMate schedules your build progress, photo sets and convention plans to Bluesky, X, Mastodon, Discord, Telegram and LinkedIn, and posts videos to TikTok and YouTube. Write a week of posts after a shoot and they go out while you sew. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Photo posts', body: 'Attach photos to a post and send it to Bluesky, X, Mastodon, Discord and Telegram at once.' },
      { icon: 'send', title: 'Transformation videos to TikTok and YouTube', body: 'Upload a video to TikTok publicly or to YouTube, now or on a schedule. The free plan includes 20 TikTok videos a month.' },
      { icon: 'repeat', title: 'Con countdowns', body: 'Campaign mode rotates "see you at the con" posts, your panel time and your shop link until the event ends.' },
      { icon: 'calendar', title: 'Build progress, spaced out', body: 'Queue a build log over several days instead of dumping it all at once.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Bluesky, X, TikTok, YouTube or your Discord server.',
      'Write a post, attach photos and pick a time.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Instagram, Facebook and Threads are not available. They need Meta\'s app review, which SocialMate has not passed yet.',
      'SocialMate does not edit photos. Creator Studio trims videos and adds captions; photo editing happens in your own app.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free scheduler for cosplayers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus 20 TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed yet. It posts to Bluesky, X, TikTok, YouTube, Mastodon, Discord, Telegram and LinkedIn.' },
      { q: 'Can I schedule a TikTok video?', a: 'Yes. Upload it in Video Studio, pick the privacy and the time, and it posts on schedule.' },
    ],
    related: [
      { href: '/for/tiktok-creators', label: 'TikTok scheduler' },
      { href: '/for/bluesky-creators', label: 'Bluesky scheduler' },
      { href: '/for/event-organizers', label: 'SocialMate for event organizers' },
    ],
  },
  {
    slug: 'virtual-assistants',
    title: 'Social Media Scheduler for Virtual Assistants and Managers',
    description: 'Schedule posts to your clients\' accounts without their passwords. Each client invites you to their own SocialMate account, free, and you switch between them in one click.',
    eyebrow: 'For virtual assistants and social media managers',
    h1: 'Post for your clients without their passwords',
    answer: 'With SocialMate, each client connects their own accounts and invites you as an Editor. You schedule to their LinkedIn, Bluesky, X (on Pro), Discord, Telegram, Mastodon, TikTok and YouTube from your own login, and switch between clients in the sidebar. On the free plan, which has 2 seats, your posts go straight to the queue; on Pro and Agency the owner can approve them first.',
    features: [
      { icon: 'users', title: 'No shared passwords', body: 'Your client connects their accounts once. You post from your own login, and they can remove you any time.' },
      { icon: 'globe', title: 'Every client, one login', body: 'Each client who invites you shows up under "Shared with you" in the workspace switcher. Pick one and you are posting to their accounts.' },
      { icon: 'calendar', title: 'They see what you scheduled', body: 'The owner sees your posts in their Queue, Calendar and Drafts, and can move, edit or delete them.' },
      { icon: 'reply', title: 'Approval when they want it', body: 'On Pro and Agency, an Editor\'s posts wait for the owner\'s approval. On the free plan they go straight to the queue.' },
      { icon: 'chart', title: 'Agency for your own clients', body: 'If you would rather hold the accounts yourself, Agency gives you 5 client workspaces and 15 seats.' },
    ],
    steps: [
      'Your client creates a free SocialMate account and connects their platforms.',
      'They invite you from Team as an Editor.',
      'You accept, then pick their workspace under "Shared with you".',
      'Write the post, choose their accounts and a time. It shows in their Queue.',
    ],
    limits: [
      'LinkedIn posting is for personal profiles. Company pages are not available yet.',
      'Instagram, Facebook and Threads are not available. Posting to X needs the Pro plan on the client\'s account.',
      'A Viewer can look but cannot create posts. Give an assistant the Editor role.',
    ],
    faq: [
      { q: 'How can my VA post to my LinkedIn without my password?', a: 'Connect LinkedIn to your SocialMate account and invite your VA as an Editor. They schedule posts to your profile from their own login.' },
      { q: 'Is it free for a business owner and one assistant?', a: 'Yes. The free plan includes 2 seats and up to 250 posts a month.' },
      { q: 'Can I manage several clients from one login?', a: 'Yes. Each client invites you to their own account, and you switch between them in the sidebar. Or use Agency to hold up to 5 client workspaces yourself.' },
      { q: 'Can the owner check posts before they go out?', a: 'On Pro and Agency, yes: an Editor\'s posts wait for approval. On the free plan, the owner sees them in the Queue and can edit or delete them before they publish.' },
    ],
    related: [
      { href: '/for/agencies', label: 'SocialMate for agencies' },
      { href: '/for/linkedin-creators', label: 'LinkedIn scheduler' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
  {
    slug: 'artists',
    title: 'Free Post Scheduler for Artists and Illustrators',
    description: 'Schedule art posts, commission openings and shop drops to Bluesky, X, Mastodon, Discord, Telegram, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For artists and illustrators',
    h1: 'Schedule your art posts, free',
    answer: 'SocialMate schedules your finished pieces, works in progress and commission openings to Bluesky, X, Mastodon, Discord, Telegram and LinkedIn, and posts process videos to TikTok and YouTube. Post when your audience is awake, not when you finally put the pen down. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Image posts everywhere', body: 'Attach your art and send it to Bluesky, X, Mastodon, Discord and Telegram at once.' },
      { icon: 'clock', title: 'Post while you sleep', body: 'Schedule for the hours your followers are online, in any time zone.' },
      { icon: 'repeat', title: 'Commissions open, on repeat', body: 'Campaign mode rotates your commission sheet, shop link and slot count until you close them.' },
      { icon: 'send', title: 'Process videos to TikTok and Shorts', body: 'Upload a speedpaint or timelapse to TikTok publicly, or to YouTube as a Short, now or on a schedule.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Bluesky, Mastodon, X or your Discord server.',
      'Write a post, attach your image and pick a time.',
      'Check the Calendar to see your week of posts.',
    ],
    limits: [
      'Instagram, Pinterest and Facebook are not available.',
      'SocialMate does not watermark or resize your images; prepare them first.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free scheduler for artists on Bluesky?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Mastodon, Discord, Telegram and LinkedIn, plus TikTok and YouTube videos. X needs Pro, $8 a month.' },
      { q: 'Can I post the same piece to Bluesky and Mastodon at once?', a: 'Yes. Pick both in Compose and the image goes to each.' },
      { q: 'Does it post to Instagram or Pinterest?', a: 'Not yet. Instagram needs Meta\'s app review, and Pinterest did not approve SocialMate\'s application.' },
    ],
    related: [
      { href: '/for/bluesky-creators', label: 'Bluesky scheduler' },
      { href: '/for/mastodon-users', label: 'Mastodon scheduler' },
      { href: '/for/ko-fi-creators', label: 'SocialMate for Ko-fi creators' },
    ],
  },
  {
    slug: 'authors',
    title: 'Free Book Promotion Scheduler for Authors',
    description: 'Schedule book launch posts, preorder reminders and newsletter links to Bluesky, X, Mastodon, LinkedIn, Discord and Telegram. Free plan included; X needs Pro.',
    eyebrow: 'For authors and writers',
    h1: 'Schedule your book promotion, free',
    answer: 'SocialMate schedules your launch posts, preorder reminders and newsletter links to Bluesky, X, Mastodon, LinkedIn, Discord and Telegram. Campaign mode keeps your buy links going out on a schedule until an end date, so promotion keeps running while you write the next book. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'repeat', title: 'A launch that runs itself', body: 'Campaign mode rotates up to 20 messages, like your buy link, a review quote and a preorder bonus, for up to 26 weeks.' },
      { icon: 'globe', title: 'Blog or newsletter to drafts', body: 'Import your blog or newsletter feed and each new piece becomes a draft post to edit and schedule.' },
      { icon: 'thread', title: 'Real threads', body: 'Post an excerpt as a thread to Bluesky, Mastodon or X, with each part replying to the one before.' },
      { icon: 'sparkles', title: 'Hooks from your blurb', body: 'AI tools turn a sentence about your book into hooks and captions, paid for with credits. The free plan includes 50 a month.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Bluesky, LinkedIn, Mastodon or X.',
      'Set up a campaign with your buy links and a few quotes.',
      'Check the Queue as the posts go out.',
    ],
    limits: [
      'SocialMate does not post to Goodreads, Amazon or Instagram.',
      'It does not track book sales or link clicks.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free way to schedule book promotion posts?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Mastodon, LinkedIn, Discord and Telegram. X needs Pro, $8 a month.' },
      { q: 'Can I run a launch for several weeks without posting by hand?', a: 'Yes. Campaign mode posts your messages in turn on the days and times you choose until an end date, up to 26 weeks.' },
      { q: 'Can I turn my newsletter into social posts?', a: 'Yes. RSS import pulls each new issue from your feed as a draft you can edit and schedule.' },
    ],
    related: [
      { href: '/for/newsletter-writers', label: 'SocialMate for newsletter writers' },
      { href: '/for/bloggers', label: 'SocialMate for bloggers' },
      { href: '/tools/thread-splitter', label: 'Free thread splitter' },
    ],
  },
  {
    slug: 'newsletter-writers',
    title: 'Free Social Scheduler for Newsletter Writers',
    description: 'Turn each issue into posts for Bluesky, LinkedIn, X, Mastodon, Discord and Telegram. Import from your Substack, Beehiiv or Ghost feed. Free plan included; X needs Pro.',
    eyebrow: 'For newsletter writers',
    h1: 'Turn every issue into social posts',
    answer: 'SocialMate imports new issues from your newsletter\'s RSS feed (Substack, Beehiiv, Ghost and most others have one) as drafts, and schedules them to Bluesky, LinkedIn, X, Mastodon, Discord and Telegram. Post the issue, a thread of its best lines and a reminder later in the week, from one place. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'globe', title: 'Your feed to drafts', body: 'Paste your feed address and pick the issues to import. Each becomes a draft with its link.' },
      { icon: 'thread', title: 'Threads from an issue', body: 'Turn the best lines into a thread and post it to Bluesky, Mastodon or X right away, each part replying to the one before.' },
      { icon: 'send', title: 'LinkedIn and the rest', body: 'Send the same announcement to LinkedIn, Bluesky, Mastodon, Discord and Telegram at once, with X on Pro.' },
      { icon: 'repeat', title: 'Subscribe reminders', body: 'Campaign mode rotates a few "why subscribe" posts on the days you choose, so the ask never goes quiet.' },
    ],
    steps: [
      'Create a free SocialMate account and connect your platforms.',
      'Open RSS import and paste your newsletter\'s feed address.',
      'Import the latest issue as a draft, edit it and pick a time.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not send your newsletter or manage subscribers.',
      'RSS import runs when you open it and pick issues; it does not watch your feed and post on its own.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'How do I share my Substack posts on Bluesky and LinkedIn automatically?', a: 'Import the issue from your Substack\'s RSS feed in SocialMate, then schedule the draft to Bluesky and LinkedIn. You pick each issue; it does not post on its own.' },
      { q: 'Is it free?', a: 'Yes. The free plan schedules up to 250 posts a month to Bluesky, LinkedIn, Mastodon, Discord and Telegram. X needs Pro, $8 a month.' },
      { q: 'Does it work with Beehiiv or Ghost?', a: 'Yes, with any newsletter that publishes an RSS or Atom feed.' },
    ],
    related: [
      { href: '/for/authors', label: 'SocialMate for authors' },
      { href: '/for/bloggers', label: 'SocialMate for bloggers' },
      { href: '/for/linkedin-creators', label: 'LinkedIn scheduler' },
    ],
  },
  {
    slug: 'open-source-maintainers',
    title: 'Announce Open Source Releases on Mastodon, Bluesky and Discord',
    description: 'Turn GitHub releases into scheduled posts for Mastodon, Bluesky, Discord, LinkedIn and X, and keep your project\'s community in the loop. Free plan included; X needs Pro.',
    eyebrow: 'For open source maintainers',
    h1: 'Announce every release without copying it five times',
    answer: 'SocialMate imports your project\'s GitHub releases from their Atom feed as drafts, and schedules the announcement to Mastodon, Bluesky, Discord, Telegram, LinkedIn and X. Write the release post once, add a thread of highlights, and get back to the code. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'globe', title: 'Releases to drafts', body: 'Every GitHub repository has a releases feed at /releases.atom. Import it and each release becomes a draft with its link.' },
      { icon: 'send', title: 'Mastodon and Bluesky first', body: 'Post to any Mastodon instance and to Bluesky at once, where much of the open source crowd now reads.' },
      { icon: 'users', title: 'Your Discord server', body: 'Post release notes to your project\'s Discord channel through the SocialMate bot.' },
      { icon: 'clock', title: 'Community call reminders', body: 'Schedule the reminder, and use the free Discord timestamp generator so the time shows in every contributor\'s zone.' },
      { icon: 'users', title: 'Co-maintainers can post', body: 'The free plan has 2 seats, so a co-maintainer can schedule to the project\'s accounts.' },
    ],
    steps: [
      'Create a free SocialMate account and connect the project\'s accounts.',
      'Open RSS import and paste github.com/OWNER/REPO/releases.atom.',
      'Import the new release, edit the draft and pick platforms and a time.',
      'Post a thread of highlights to Mastodon or Bluesky if the release deserves one.',
    ],
    limits: [
      'SocialMate does not watch GitHub and post on its own; you import each release.',
      'It does not post to GitHub Discussions, Reddit or Hacker News.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'How do I announce a GitHub release on Mastodon and Bluesky?', a: 'Import the release from your repository\'s releases.atom feed in SocialMate, then schedule the draft to Mastodon and Bluesky. Both are on the free plan.' },
      { q: 'Does it work with any Mastodon instance?', a: 'Yes. Connect the account on whichever instance your project uses.' },
      { q: 'Can I post a thread of release highlights?', a: 'Yes. The thread builder posts each part as a reply to the one before, on Mastodon, Bluesky and X, when you post it right away.' },
    ],
    related: [
      { href: '/for/mastodon-users', label: 'Mastodon scheduler' },
      { href: '/for/indie-hackers', label: 'SocialMate for indie hackers' },
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
    ],
  },
  {
    slug: 'educators',
    title: 'Free Announcement Scheduler for Teachers, Tutors and Course Creators',
    description: 'Schedule reminders and announcements to your class Discord or Telegram group, and promote your course on LinkedIn, Bluesky and X. Free plan included; X needs Pro.',
    eyebrow: 'For teachers, tutors and course creators',
    h1: 'Schedule class reminders and course posts, free',
    answer: 'SocialMate schedules reminders to a Discord server or Telegram group, and course promotion to LinkedIn, Bluesky, Mastodon and X. Set up a term\'s worth of reminders once and they go out on time. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'repeat', title: 'Reminders that repeat', body: 'Campaign mode posts weekly reminders, like office hours or a due date, on the days and times you pick until the term ends.' },
      { icon: 'users', title: 'Discord and Telegram groups', body: 'Post to a Discord channel through the SocialMate bot, or to a Telegram group through your own bot.' },
      { icon: 'send', title: 'Promote your course', body: 'Share lessons, results and enrollment dates on LinkedIn, Bluesky, Mastodon and X from one place.' },
      { icon: 'sparkles', title: 'Posts from a lesson plan', body: 'AI tools turn a sentence about a lesson into a post or a thread, paid for with credits. The free plan includes 50 a month.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect your class Discord server, Telegram group or LinkedIn.',
      'Set up a campaign for weekly reminders, or schedule single announcements in Compose.',
      'Check the Calendar to see the term laid out.',
    ],
    limits: [
      'SocialMate does not post to Google Classroom, Canvas, Teachable or email.',
      'It does not read replies in Discord or Telegram.',
      'Follow your school\'s rules and each platform\'s age limits for student groups.',
    ],
    faq: [
      { q: 'Can I schedule reminders to my class Discord?', a: 'Yes. Add the SocialMate bot to your server, pick the channel and schedule the reminder. Campaign mode can repeat it every week.' },
      { q: 'Is it free for teachers?', a: 'Yes. The free plan schedules up to 250 posts a month to Discord, Telegram, LinkedIn, Bluesky and Mastodon.' },
      { q: 'Can a teaching assistant post too?', a: 'Yes. The free plan has 2 seats. Invite them as an Editor.' },
    ],
    related: [
      { href: '/for/coaches', label: 'SocialMate for coaches' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
    ],
  },
  {
    slug: 'event-organizers',
    title: 'Free Event Promotion Scheduler',
    description: 'Run an event countdown across Discord, Telegram, Bluesky, LinkedIn, Mastodon and X, with start times that show in every attendee\'s time zone. Free plan included; X needs Pro.',
    eyebrow: 'For event organizers, meetups and conventions',
    h1: 'Run your event countdown on autopilot',
    answer: 'SocialMate runs your event promotion as a campaign: up to 20 messages, like the date, the speakers and the ticket link, posted in turn on the days you pick until the event, to Discord, Telegram, Bluesky, LinkedIn, Mastodon and X. Campaigns keep going past your plan\'s scheduling window, up to 26 weeks. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'repeat', title: 'A countdown that runs itself', body: 'Set the messages, days and times once. Campaign mode posts them in turn until the end date.' },
      { icon: 'clock', title: 'Times in every zone', body: 'The free Discord timestamp generator makes start times that show in each attendee\'s own time zone.' },
      { icon: 'users', title: 'Community channels', body: 'Post to your Discord server and Telegram group, where attendees actually read announcements.' },
      { icon: 'users', title: 'A team on one calendar', body: 'The free plan has 2 seats, Pro 5 and Agency 15, so volunteers can schedule posts and the owner sees them all.' },
    ],
    steps: [
      'Create a free SocialMate account and connect your platforms.',
      'Open Campaigns and add your messages, days, times and the event date as the end.',
      'Add one-off posts, like "doors open now", in Compose.',
      'Watch the Queue fill in as the event gets closer.',
    ],
    limits: [
      'SocialMate does not sell tickets or post to Eventbrite, Meetup or Facebook Events.',
      'Single posts can be scheduled 2 weeks ahead on the free plan and a month ahead on Pro; campaigns top up daily within that window.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'How do I promote an event on Discord and Telegram at the same time?', a: 'Connect both in SocialMate, write the announcement once and pick both. Or set up a campaign to repeat it until the event.' },
      { q: 'Can I schedule posts months before the event?', a: 'Campaigns run up to 26 weeks and add each day\'s posts as it comes within your scheduling window. Single posts go up to 2 weeks ahead on the free plan, a month on Pro.' },
      { q: 'Is it free?', a: 'Yes. The free plan schedules up to 250 posts a month to Discord, Telegram, Bluesky, Mastodon and LinkedIn. X needs Pro, $8 a month.' },
    ],
    related: [
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/for/nonprofits', label: 'SocialMate for nonprofits' },
    ],
  },
  {
    slug: 'journalists',
    title: 'Free Scheduler for Journalists on Bluesky, Mastodon and LinkedIn',
    description: 'Share your stories on Bluesky, Mastodon, LinkedIn and X, with real threads and posts timed for when readers are online. Free plan included; X needs Pro.',
    eyebrow: 'For journalists and reporters',
    h1: 'Share your stories where readers moved to',
    answer: 'SocialMate schedules links to your stories on Bluesky, Mastodon, LinkedIn and X, and posts real threads that reply part by part. Share a piece when it goes live, then again for readers in other time zones, from one place. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'send', title: 'Bluesky and Mastodon together', body: 'Post the same story to Bluesky and any Mastodon instance at once, and to LinkedIn.' },
      { icon: 'thread', title: 'Real threads', body: 'Post a thread of key findings right away, each part replying to the one before, on Bluesky, Mastodon or X.' },
      { icon: 'clock', title: 'Timed for readers', body: 'Schedule the second share for the morning in another time zone, so it does not land at 3am.' },
      { icon: 'reply', title: 'Mentions in one inbox', body: 'See Bluesky and Mastodon mentions in one place and reply without switching apps.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Bluesky, Mastodon, LinkedIn or X.',
      'Paste your story link in Compose, write the line that makes people click and pick a time.',
      'Check the Queue for what goes out next.',
    ],
    limits: [
      'SocialMate does not post to Threads, Facebook or Instagram.',
      'It does not post to a newsroom\'s LinkedIn company page; LinkedIn is personal profiles only.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free scheduler for Bluesky and Mastodon?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Mastodon, LinkedIn, Discord and Telegram. X needs Pro, $8 a month.' },
      { q: 'Can I post a thread to Bluesky and Mastodon at once?', a: 'Yes. Write it once in the thread builder, pick both and post it now; each part replies to the one before on each platform.' },
      { q: 'Can I reply to mentions from SocialMate?', a: 'Yes, on Bluesky and Mastodon, from the inbox.' },
    ],
    related: [
      { href: '/for/bluesky-creators', label: 'Bluesky scheduler' },
      { href: '/for/mastodon-users', label: 'Mastodon scheduler' },
      { href: '/tools/thread-splitter', label: 'Free thread splitter' },
    ],
  },
  {
    slug: 'game-developers',
    title: 'Free Social Media Scheduler for Indie Game Developers',
    description: 'Schedule devlogs, screenshot-day posts and wishlist reminders to Bluesky, Mastodon, X, Discord and Telegram, and post gameplay videos to TikTok and YouTube. X needs Pro.',
    eyebrow: 'For indie game developers',
    h1: 'Schedule your devlogs and wishlist pushes, free',
    answer: 'SocialMate schedules your devlogs, screenshots and wishlist reminders to Bluesky, Mastodon, X, Discord, Telegram and LinkedIn, and posts trailers and gameplay clips to TikTok and YouTube. Write a week of posts after a build and get back to the game. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Screenshot days, on time', body: 'Queue a screenshot for #screenshotsaturday and the other weekly tags the night before, so it goes out while you sleep.' },
      { icon: 'thread', title: 'Devlogs as real threads', body: 'Post a devlog as a thread to Bluesky, Mastodon or X right away, each part replying to the one before.' },
      { icon: 'users', title: 'Your Discord community', body: 'Post patch notes and playtest calls to your Discord server through the SocialMate bot, at the time you pick.' },
      { icon: 'repeat', title: 'Wishlist reminders that rotate', body: 'Campaign mode rotates your store link, trailer and a new screenshot on the days you choose until launch day.' },
      { icon: 'send', title: 'Gameplay clips to TikTok and YouTube', body: 'Upload a clip to TikTok publicly or to YouTube, now or on a schedule. The free plan includes 20 TikTok videos a month.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Bluesky, Mastodon, X or your Discord server.',
      'Write a post with a screenshot and your store link, and pick a time.',
      'Set up a campaign to keep wishlist reminders going until launch.',
    ],
    limits: [
      'SocialMate does not post to Steam, itch.io or Reddit.',
      'Trailers and clips post to TikTok through Video Studio and to YouTube from Compose. Instagram is not available.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free social media scheduler for indie game developers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Mastodon, Discord, Telegram and LinkedIn, plus 20 TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can I schedule #screenshotsaturday posts?', a: 'Yes. Write the post with your screenshot and the tag, pick Saturday and a time, and it goes out on its own.' },
      { q: 'Does it post to game development Mastodon servers?', a: 'Yes. It posts to any Mastodon instance you have an account on.' },
    ],
    related: [
      { href: '/for/indie-hackers', label: 'SocialMate for indie hackers' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/tools/thread-splitter', label: 'Free thread splitter' },
    ],
  },
  {
    slug: 'youtube-shorts',
    title: 'Free YouTube Shorts Scheduler, With TikTok Too',
    description: 'Upload a vertical video once and schedule it to YouTube Shorts and TikTok together. Free plan included, no watermark, works from a phone or computer.',
    eyebrow: 'For Shorts creators',
    h1: 'Schedule YouTube Shorts, free',
    answer: 'SocialMate schedules YouTube Shorts for free, and sends the same upload to TikTok if you want it there too. Add a vertical video, give it a title, pick the time, and it goes out even if your computer is off. Every plan allows 3 YouTube uploads a day and 30 a month. The free plan also schedules 20 TikTok videos a month.',
    features: [
      { icon: 'send', title: 'One upload, two places', body: 'Add the video in Video Studio and tick YouTube Shorts. It posts to TikTok and YouTube together, with a caption for one and a title for the other.' },
      { icon: 'calendar', title: 'Any time you pick', body: 'Post it now or schedule it, and see it on the same calendar as everything else you have planned.' },
      { icon: 'sparkles', title: 'Shorts from a long recording', body: 'The free clip maker finds the best moments in a stream or podcast by sound and turns them into vertical clips with captions.' },
      { icon: 'image', title: 'Shorts from words or photos', body: 'No footage? Turn a few lines of text or a set of photos into a vertical video with music, in your browser.' },
      { icon: 'radio', title: 'Point people to the new Short', body: 'Schedule posts with its link to Bluesky, LinkedIn, Discord, Telegram and Mastodon.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect YouTube, and TikTok if you post there.',
      'In Video Studio, add a vertical MP4 or MOV, write the title and tick where it goes.',
      'Post it now or pick a time.',
    ],
    limits: [
      'Each file can be up to 50 MB, with up to 3 YouTube uploads a day and 30 a month. These are SocialMate\'s limits.',
      'YouTube decides what counts as a Short: vertical or square, up to 3 minutes.',
      'Instagram Reels is not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can I schedule YouTube Shorts for free?', a: 'Yes. SocialMate\'s free plan schedules Shorts to your channel, up to 3 a day and 30 a month, up to 2 weeks ahead.' },
      { q: 'Can I post the same video to TikTok and YouTube Shorts?', a: 'Yes, from one upload in Video Studio. Use your original file, because a video saved from TikTok carries its watermark.' },
      { q: 'How long can a YouTube Short be?', a: 'Up to 3 minutes, in a vertical or square shape. A longer or wide video uploads as a normal YouTube video.' },
      { q: 'Does SocialMate add a watermark?', a: 'No, not on any plan.' },
    ],
    related: [
      { href: '/for/tiktok-creators', label: 'Free TikTok scheduler' },
      { href: '/for/youtubers', label: 'SocialMate for YouTubers' },
      { href: '/for/faceless-creators', label: 'Make videos without filming' },
    ],
  },
  {
    slug: 'faceless-creators',
    title: 'Free Faceless Video Maker and Scheduler',
    description: 'Turn words, photos or a long recording into vertical videos with music, then schedule them to TikTok and YouTube Shorts. Free, with no watermark.',
    eyebrow: 'For faceless channels',
    h1: 'Make faceless videos and schedule them, free',
    answer: 'SocialMate makes vertical videos without filming yourself and schedules them to TikTok and YouTube Shorts. Type a few lines and words to video turns them into a moving text video with music, or cut clips from a recording you own. It runs in your browser, adds no watermark, and is free with an account.',
    features: [
      { icon: 'sparkles', title: 'Words to video', body: 'Paste a quote, a tip or a short story. Pick a look, choose from 20 music tracks or add your own, and save a vertical video.' },
      { icon: 'image', title: 'Your photos, moving', body: 'Put your words over photos you have the right to use, for travel, food, products or memories.' },
      { icon: 'clock', title: 'Clips with captions', body: 'Open a podcast or stream recording you own. The clip maker finds the strongest moments and adds word by word captions.' },
      { icon: 'send', title: 'TikTok and Shorts together', body: 'One upload goes to both, now or on a schedule. The free plan schedules 20 TikTok videos and 30 YouTube uploads a month.' },
      { icon: 'calendar', title: 'A week in one sitting', body: 'Make several videos, give each its own day, and the calendar shows what is coming.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Open Words to video and paste your text, or open the clip maker and choose a recording.',
      'Pick a look and a track, then save the video.',
      'Send it to Video Studio, tick TikTok and YouTube Shorts, and pick a time.',
    ],
    limits: [
      'It does not make AI footage or read your words aloud. You can record your own voice over a video.',
      'Videos are made on your device, so a long one takes longer on an older phone.',
      'Only use photos, recordings and text you have the right to share. Platforms limit channels that repost other people\'s work.',
      'Instagram Reels is not available.',
    ],
    faq: [
      { q: 'Is there a free tool to make faceless videos?', a: 'Yes. SocialMate\'s words to video tool turns text into a vertical video with music, free with an account and with no watermark. You can then schedule it to TikTok and YouTube Shorts from the same place.' },
      { q: 'Can I run a TikTok without showing my face?', a: 'Yes. Text videos, photo videos and clips from your own recordings all work. What keeps people watching is a clear first line and something worth reading or hearing.' },
      { q: 'Is the music safe to use?', a: 'The 20 tracks in words to video were made by us for SocialMate, so there is nothing to license. Music you add yourself is up to you.' },
      { q: 'Does it post for me?', a: 'Yes. Pick a time for each video and SocialMate posts it then, even if your device is off.' },
    ],
    related: [
      { href: '/for/youtube-shorts', label: 'Free YouTube Shorts scheduler' },
      { href: '/for/clippers', label: 'Free clip maker for clippers' },
      { href: '/for/tiktok-creators', label: 'Free TikTok scheduler' },
    ],
  },
  {
    slug: 'telegram-and-discord',
    title: 'Post to Telegram and Discord at the Same Time, Free',
    description: 'Write an announcement once and send it to your Telegram channel and Discord server together, now or on a schedule. Free plan included.',
    eyebrow: 'For communities on both',
    h1: 'Post to Telegram and Discord at once, free',
    answer: 'SocialMate sends one post to your Telegram channel and your Discord server together, now or at a time you pick. Connect a Telegram bot you own and add the SocialMate bot to your Discord server, then write once in Compose and tick both. The free plan covers one of each and 250 posts a month.',
    features: [
      { icon: 'send', title: 'Write once, tick both', body: 'The same announcement goes to your Telegram channel and your Discord channel, with photos or a video if you attach them.' },
      { icon: 'calendar', title: 'Scheduled for both', body: 'Plan launches, events and reminders ahead. Each post shows on one calendar.' },
      { icon: 'repeat', title: 'Reminders that come around', body: 'Campaign mode posts a set of messages on the days you choose until an end date, so rules and links stay visible.' },
      { icon: 'radio', title: 'Live alerts to both', body: 'When your Twitch stream starts, your alert goes to Telegram and Discord, once per stream.' },
      { icon: 'globe', title: 'More places when you want them', body: 'Add Bluesky, Mastodon and LinkedIn to the same post on the free plan.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect Telegram with your own bot. Setup finds your channel and checks that it can post.',
      'Connect Discord, add the SocialMate bot to your server and pick a channel.',
      'Write your post in Compose, tick Telegram and Discord, and send it now or pick a time.',
    ],
    limits: [
      'It sends posts you write. It does not copy messages between the two or pass replies from one to the other.',
      'Discord allows 2,000 characters and Telegram 4,096, so keep a shared post under 2,000.',
      'You need to be able to add a bot in both places.',
    ],
    faq: [
      { q: 'Can I post to Telegram and Discord at the same time?', a: 'Yes. Connect both in SocialMate, write the post once, tick both and send it now or on a schedule. It is free.' },
      { q: 'Does it mirror messages from Discord to Telegram?', a: 'No. It sends posts you write in SocialMate to both. A bridge bot that copies every message is a different kind of tool.' },
      { q: 'Can I use different channels for different posts?', a: 'Yes. Save your channels on the Destinations page and pick one for each post in Compose.' },
    ],
    related: [
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/for/streamers', label: 'SocialMate for streamers' },
    ],
  },
  {
    slug: 'youtubers',
    title: 'Schedule YouTube Uploads and Promote Every Video',
    description: 'Schedule uploads to your YouTube channel, then share each video to Bluesky, X, LinkedIn, Discord and more. Free plan included; X needs Pro.',
    eyebrow: 'For YouTubers',
    h1: 'Share every upload everywhere your audience is',
    answer: 'SocialMate uploads your videos to YouTube on a schedule, then turns one into a post with its link for Bluesky, X, LinkedIn, Mastodon, Discord and Telegram. Vertical clips can also go to TikTok through Video Studio. Every plan allows 3 YouTube uploads a day and 30 a month. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Uploads on a schedule', body: 'Add a video in Compose, give it a title, say whether it is made for kids, choose Public, Unlisted or Private, and pick the time.' },
      { icon: 'radio', title: 'Your uploads, one click from a post', body: 'Paste your channel address in Clips and your latest videos show up with thumbnails. Pick one and Compose opens with its title and link.' },
      { icon: 'users', title: 'New-video posts in Discord', body: 'Announce each upload in your Discord server through the SocialMate bot, at the time you choose.' },
      { icon: 'repeat', title: 'Keep older videos working', body: 'Campaign mode rotates links to your best videos on the days you pick until an end date.' },
      { icon: 'clock', title: 'Premiere times in every zone', body: 'The free Discord timestamp generator makes start times that show in each viewer\'s own time zone.' },
      { icon: 'send', title: 'Clips to TikTok and Shorts', body: 'Upload a vertical clip to TikTok, or to YouTube, where up to 3 minutes makes it a Short.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect YouTube, plus Bluesky, X, LinkedIn or your Discord server.',
      'In Compose, add your video and its title, tick YouTube and pick a time.',
      'Once it is up, open Clips, paste your channel address, pick the video and schedule the posts that point to it.',
    ],
    limits: [
      'YouTube takes video only: up to 3 uploads a day and 30 a month per account, 50 MB each. These are SocialMate\'s limits.',
      'Posts that share a video do not go out on their own when it uploads; you schedule each one.',
      'Instagram and Reddit are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'How do I share my YouTube videos to Bluesky and LinkedIn?', a: 'Paste your channel address in SocialMate\'s Clips page, pick a video, choose Bluesky and LinkedIn and a time. You pick each video; it does not post on its own when you upload.' },
      { q: 'Can SocialMate upload to YouTube?', a: 'Yes. Connect your channel, add a video in Compose with a title, choose Public, Unlisted or Private, and post it now or schedule it. Every plan allows 3 uploads a day and 30 a month.' },
      { q: 'Is it free?', a: 'Yes. The free plan schedules up to 250 posts a month to YouTube, Bluesky, LinkedIn, Mastodon, Discord and Telegram, plus TikTok videos. X needs Pro, $8 a month.' },
    ],
    related: [
      { href: '/for/video-creators', label: 'SocialMate for video creators' },
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
    ],
  },
  {
    slug: 'ugc-creators',
    title: 'Social Media Scheduler for UGC Creators',
    description: 'Keep your own TikTok, LinkedIn, X and Bluesky active while you film for brands. Schedule a week of posts in one sitting. Free plan included; X needs Pro.',
    eyebrow: 'For UGC creators',
    h1: 'Keep your own channels busy while you film for brands',
    answer: 'SocialMate schedules your own posts to TikTok, YouTube, LinkedIn, X, Bluesky, Mastodon, Discord and Telegram, so your profile keeps showing brands fresh work while you deliver theirs. Plan a week in one sitting. The free plan covers 250 posts a month, including 20 TikTok videos; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'A week of posts in one sitting', body: 'Write and schedule your posts in one go, then get back to filming. The bulk scheduler takes several at once.' },
      { icon: 'send', title: 'TikTok from your computer', body: 'Upload a finished video in Video Studio, set who can see it and TikTok\'s content disclosure, and post it now or schedule it.' },
      { icon: 'users', title: 'Show your work where brands look', body: 'Post your best results to LinkedIn, X and Bluesky from the same place, so the people who hire creators see them.' },
      { icon: 'sparkles', title: 'Captions when you are stuck', body: 'AI tools write a caption, three opening hooks or a thread from a topic. The free plan includes 50 credits a month.' },
      { icon: 'globe', title: 'A link in bio page', body: 'One page for your portfolio, rates and contact links, on the free plan.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect TikTok, LinkedIn, Bluesky or X.',
      'Schedule your week in Compose or the bulk scheduler, and your TikTok videos in Video Studio.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate posts to your own accounts. It posts to a brand\'s accounts only if the brand connects them and invites you.',
      'Instagram is not available. Posting to X needs the Pro plan.',
      'TikTok takes video, posted from Video Studio, and YouTube takes video from Compose.',
    ],
    faq: [
      { q: 'Is there a free scheduler for UGC creators?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to TikTok, YouTube, LinkedIn, Bluesky, Mastodon, Discord and Telegram, including up to 20 TikTok videos. X needs Pro, $8 a month.' },
      { q: 'Can I mark a TikTok as branded content?', a: 'Yes. Video Studio includes TikTok\'s content disclosure, with "Your brand" for your own business and "Branded content" for paid partnerships.' },
      { q: 'Can I post to a brand\'s account for them?', a: 'Yes, if the brand connects its accounts to SocialMate and invites you as an Editor. You post from your own login without their passwords.' },
    ],
    related: [
      { href: '/for/tiktok-creators', label: 'SocialMate for TikTok creators' },
      { href: '/for/content-creators', label: 'SocialMate for content creators' },
      { href: '/tools/utm-builder', label: 'Free UTM link builder' },
    ],
  },
  {
    slug: 'affiliate-marketers',
    title: 'Social Media Scheduler for Affiliate Marketers',
    description: 'Schedule affiliate posts to X, Telegram channels, Discord servers, Bluesky and Mastodon, rotate offers with campaigns and count clicks per message. Free plan included; X needs Pro.',
    eyebrow: 'For affiliate marketers',
    h1: 'Schedule your affiliate posts everywhere your audience reads',
    answer: 'SocialMate schedules your affiliate posts to X, Telegram, Discord, Bluesky, Mastodon, LinkedIn, TikTok and YouTube from one place. Campaign mode rotates your offers on the days you pick and can count the clicks on each message, and the free UTM builder tags your links. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'bot', title: 'Deal channels on a schedule', body: 'Post to your Telegram channel through your own bot and to your Discord server through the SocialMate bot, at the times you pick.' },
      { icon: 'repeat', title: 'Offers that rotate', body: 'Campaign mode cycles up to 20 messages on the days and times you choose until an end date, so the same link never goes out twice in a row.' },
      { icon: 'chart', title: 'Clicks per message', body: 'Turn on click counting in a campaign and its links go out as short links, so the campaign page shows which message got the clicks.' },
      { icon: 'globe', title: 'Tagged links', body: 'The free UTM builder tags a link for every platform you post to, so your analytics show which post sent the visit.' },
      { icon: 'calendar', title: 'Your best posts, again', body: 'Evergreen recycling puts your strongest reviews and roundups back on the schedule.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect your Telegram bot, Discord server, Bluesky, Mastodon or X.',
      'Write your posts with your links in Compose, or set up a campaign that rotates them.',
      'Check the campaign page for clicks and the Queue for what goes out next.',
    ],
    limits: [
      'Say when a link earns you a commission, and follow each platform\'s rules on links.',
      'SocialMate does not track sales or connect to affiliate networks. Use their dashboards for conversions.',
      'Instagram, Pinterest and Reddit are not available. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can I schedule affiliate links to a Telegram channel?', a: 'Yes. Make a bot with @BotFather, add it to your channel as an admin, and SocialMate posts through it at the times you pick, on the free plan.' },
      { q: 'Can I see which post got the clicks?', a: 'For campaigns, yes: turn on click counting and the campaign page shows clicks for each message. For single posts, tag the link with the free UTM builder and check your analytics.' },
      { q: 'Does SocialMate have its own affiliate program?', a: 'Yes. It pays 30% of every payment your referrals make, for as long as they stay subscribed, and 40% after 100 active paying referrals. Joining is free.' },
    ],
    related: [
      { href: '/tools/utm-builder', label: 'Free UTM link builder' },
      { href: '/for/telegram-channels', label: 'Telegram channel scheduler' },
      { href: '/affiliates', label: 'SocialMate partner program' },
    ],
  },
  {
    slug: 'course-creators',
    title: 'Social Media Scheduler for Course Creators',
    description: 'Promote your course on LinkedIn, X, Bluesky and TikTok, and keep your student community going on Discord and Telegram, all on a schedule. Free plan included; X needs Pro.',
    eyebrow: 'For course creators',
    h1: 'Fill your next cohort without living on social media',
    answer: 'SocialMate schedules the posts that sell your course on LinkedIn, X, Bluesky, Mastodon, TikTok and YouTube, and the announcements that keep students engaged in your Discord server or Telegram group. Plan a launch in one sitting and it goes out on time. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'repeat', title: 'A launch that runs itself', body: 'Campaign mode posts up to 20 messages on the days and times you pick until an end date: the announcement, the reminders, the last call.' },
      { icon: 'users', title: 'Your student community', body: 'Schedule lesson drops, office hours and reminders to your Discord server or Telegram group.' },
      { icon: 'thread', title: 'One lesson, many posts', body: 'AI tools turn a lesson into a thread, a LinkedIn post or three opening hooks. The free plan includes 50 credits a month.' },
      { icon: 'clock', title: 'Live sessions in every time zone', body: 'The free Discord timestamp generator shows your session time in each student\'s own time zone.' },
      { icon: 'calendar', title: 'Evergreen promotion', body: 'Your best testimonials and free lessons go out again on a schedule between launches.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect LinkedIn, X, Bluesky and your Discord server or Telegram group.',
      'Plan your launch as a campaign, or schedule posts one by one in Compose.',
      'Check the Queue and adjust as signups come in.',
    ],
    limits: [
      'SocialMate does not host courses, take enrollments or email your students.',
      'Instagram is not available, and YouTube takes video only. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can I schedule a course launch sequence?', a: 'Yes. Campaign mode posts up to 20 messages on the days and times you choose until an end date, up to 26 weeks, on any plan.' },
      { q: 'Can it post to my students\' Discord server?', a: 'Yes. Add the SocialMate bot to your server, pick the channel, and schedule announcements like any other post.' },
      { q: 'Is it free?', a: 'Yes. The free plan schedules up to 250 posts a month to LinkedIn, Bluesky, Mastodon, Discord, Telegram, TikTok and YouTube. X needs Pro, $8 a month.' },
    ],
    related: [
      { href: '/for/educators', label: 'SocialMate for educators' },
      { href: '/for/coaches', label: 'SocialMate for coaches' },
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
    ],
  },
  {
    slug: 'linkedin-ghostwriters',
    title: 'LinkedIn Ghostwriting Tool: Schedule Posts for Every Client',
    description: 'Schedule LinkedIn posts for your clients without their passwords. Each client invites you as an Editor, and on Pro they can approve your posts first. Free to start.',
    eyebrow: 'For LinkedIn ghostwriters',
    h1: 'Ghostwrite for every client from one login',
    answer: 'With SocialMate, each client connects their LinkedIn and invites you as an Editor, so you schedule to their profile from your own login without their password, and switch between clients in the sidebar. A client on the free plan has 2 seats; on Pro ($8 a month) your posts can wait for their approval before going out.',
    features: [
      { icon: 'users', title: 'No client passwords', body: 'Your client connects LinkedIn once and invites you. You post from your own login, and they can remove you any time.' },
      { icon: 'globe', title: 'Every client in one sidebar', body: 'Each client who invites you shows up under "Shared with you" in the workspace switcher.' },
      { icon: 'reply', title: 'Approval before it posts', body: 'On Pro and Agency, an Editor\'s posts wait for the owner to approve them. On the free plan they go straight to the queue.' },
      { icon: 'sparkles', title: 'Hooks on demand', body: 'AI tools give you three opening lines, a full draft or a rewrite from a topic, then you make it sound like your client.' },
      { icon: 'send', title: 'Their other channels too', body: 'If a client also posts to X or Bluesky, schedule those from the same place.' },
    ],
    steps: [
      'Your client creates a free SocialMate account and connects LinkedIn.',
      'They invite you from Team as an Editor.',
      'You pick their workspace under "Shared with you", write the post and choose a time.',
      'On Pro, they approve it from their Queue before it goes out.',
    ],
    limits: [
      'LinkedIn posting is for personal profiles. Company pages are not available yet.',
      'SocialMate does not schedule the first comment or show LinkedIn post analytics yet.',
      'Posting to X needs the Pro plan on the client\'s account.',
    ],
    faq: [
      { q: 'How do LinkedIn ghostwriters post for clients?', a: 'In SocialMate, the client connects LinkedIn and invites the writer as an Editor. The writer schedules posts to the client\'s profile from their own login, with no shared password.' },
      { q: 'Can my client approve posts before they go out?', a: 'Yes, on Pro ($8 a month) and Agency: an Editor\'s posts wait for the owner\'s approval. On the free plan they go straight to the queue, where the owner can still edit or delete them.' },
      { q: 'Is there a free LinkedIn formatter?', a: 'Yes. The LinkedIn formatter at socialmate.studio/tools/linkedin-formatter adds bold, italics and bullets that survive the paste, free with an account.' },
    ],
    related: [
      { href: '/for/virtual-assistants', label: 'SocialMate for assistants and managers' },
      { href: '/tools/linkedin-formatter', label: 'Free LinkedIn formatter' },
      { href: '/vs/authoredup', label: 'SocialMate vs AuthoredUp' },
    ],
  },
  {
    slug: 'esports-teams',
    title: 'Social Media Scheduler for Esports Teams and Gaming Communities',
    description: 'Schedule match-day posts to X and Bluesky, highlights to TikTok and YouTube, and announcements to Discord and Telegram, with start times in every fan\'s time zone. Free plan included; X needs Pro.',
    eyebrow: 'For esports teams and gaming communities',
    h1: 'Match day, posted on time everywhere',
    answer: 'SocialMate schedules your match announcements, roster news and results to X, Bluesky, Mastodon and TikTok, highlight videos to YouTube, and to your Discord server and Telegram channel, from one place. Discord timestamps show start times in each fan\'s own time zone. The free plan covers 250 posts a month and 2 seats; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Match day, planned ahead', body: 'Schedule the hype post, the lineup and the start-time reminder before the match, so your team can focus on playing.' },
      { icon: 'users', title: 'Your Discord server', body: 'Announcements go to the channel you pick through the SocialMate bot, with images.' },
      { icon: 'clock', title: 'Start times for every region', body: 'The free Discord timestamp generator shows match times in each fan\'s own time zone.' },
      { icon: 'send', title: 'Clips to TikTok and YouTube', body: 'Upload a highlight in Video Studio, or to YouTube from Compose, and post it now or schedule it.' },
      { icon: 'reply', title: 'Seats for your social team', body: 'The free plan has 2 seats, Pro 5 and Agency 15, and owners can approve teammates\' posts on Pro and Agency.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect X or Bluesky and add the SocialMate bot to your Discord server.',
      'Schedule match-day posts in Compose, and highlights in Video Studio or to YouTube from Compose.',
      'Invite your social team as Editors.',
    ],
    limits: [
      'SocialMate does not post to Twitch or Instagram, and YouTube takes video only.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can I schedule Discord announcements for match day?', a: 'Yes. Add the SocialMate bot, pick the channel and schedule the post. The free plan covers one server and 250 posts a month across platforms.' },
      { q: 'How do I show match times in every time zone?', a: 'Use the free Discord timestamp generator. Paste the code it gives you into your post and Discord shows each reader their own local time.' },
      { q: 'Can several people on our team post?', a: 'Yes. The free plan has 2 seats, Pro ($8 a month) has 5 and Agency ($29 a month) has 15.' },
    ],
    related: [
      { href: '/for/discord-communities', label: 'Discord announcement scheduler' },
      { href: '/for/streamers', label: 'SocialMate for streamers' },
      { href: '/tools/discord-timestamp', label: 'Free Discord timestamp generator' },
    ],
  },
  {
    slug: 'buy-me-a-coffee-creators',
    title: 'Promote Your Buy Me a Coffee Page on X, Bluesky and Discord',
    description: 'Schedule the posts that send supporters to your Buy Me a Coffee page, on X, Bluesky, Mastodon, Telegram, Discord and LinkedIn. Free plan included; X needs Pro.',
    eyebrow: 'For Buy Me a Coffee creators',
    h1: 'Schedule the posts that bring supporters to your page',
    answer: 'SocialMate schedules the posts that point people to your Buy Me a Coffee page, on X, Bluesky, Mastodon, Telegram, Discord and LinkedIn, plus TikTok and YouTube videos. It does not post to Buy Me a Coffee or connect to your account there. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'Thank-yous and updates on time', body: 'Queue your new-post announcements and supporter thank-yous for the times your audience is online.' },
      { icon: 'repeat', title: 'Rotate your asks', body: 'Campaign mode cycles up to 20 messages, like your page link, a membership or a new extra, until an end date.' },
      { icon: 'users', title: 'Your community, directly', body: 'Post to your Discord server or Telegram channel, so supporters hear from you even when an algorithm hides your posts.' },
      { icon: 'globe', title: 'A link in bio page', body: 'One page with your Buy Me a Coffee link and everything else you make, on the free plan.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where you share your work.',
      'Write a post with your page link in Compose and pick a time, or set up a campaign that rotates several.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'SocialMate does not post to Buy Me a Coffee, read your supporter stats or message your supporters.',
      'Instagram is not available, and YouTube takes video only. Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Can SocialMate post to Buy Me a Coffee?', a: 'No. It schedules the posts on other platforms that send people to your page.' },
      { q: 'Is there a free scheduler for promoting a Buy Me a Coffee page?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Mastodon, Telegram, Discord and LinkedIn, plus TikTok and YouTube videos. X needs Pro, $8 a month.' },
    ],
    related: [
      { href: '/for/ko-fi-creators', label: 'Promote a Ko-fi page' },
      { href: '/for/patreon-creators', label: 'Promote a Patreon' },
      { href: '/for/onlyfans-creators', label: 'Promote an OnlyFans' },
    ],
  },
  {
    slug: 'churches',
    title: 'Free Social Media Scheduler for Churches',
    description: 'Schedule service times, sermon clips, event reminders and daily verses to Bluesky, X, Discord, Telegram, Mastodon, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For churches and ministries',
    h1: 'Schedule your church\'s posts for the week, free',
    answer: 'SocialMate lets a church or ministry write a week of posts in one sitting and send them out on time: service times, event reminders, prayer requests and a daily verse to Bluesky, X, Mastodon, Discord, Telegram and LinkedIn, and sermon clips to TikTok and YouTube. A volunteer can help through a team seat. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'calendar', title: 'A week planned on Monday', body: 'Write Sunday\'s reminder, midweek study and youth night post in one sitting and pick a time for each.' },
      { icon: 'repeat', title: 'Event reminders that repeat', body: 'Campaign mode rotates reminders for a retreat, food drive or VBS on the days you choose until the event ends.' },
      { icon: 'send', title: 'Sermon clips to TikTok and YouTube', body: 'Upload a short clip from Sunday and schedule it. Vertical clips under three minutes post to YouTube as Shorts.' },
      { icon: 'users', title: 'Your members\' group chats', body: 'Post announcements to your Discord server or Telegram channel, where members already read them.' },
      { icon: 'users', title: 'Volunteers help, you approve', body: 'The free plan has 2 seats. Give a volunteer the Editor role so they can draft posts for you to check.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your church uses, and your Discord server or Telegram channel.',
      'Write the week\'s posts in Compose, or upload a CSV of posts on the Bulk tab.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Facebook and Instagram are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not stream services or take donations.',
      'Posting to X needs the Pro plan. YouTube uploads are limited to 3 a day and 30 a month.',
    ],
    faq: [
      { q: 'Is there a free social media scheduler for churches?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can I schedule a daily Bible verse?', a: 'Yes. Write the verses ahead and give each a day and time, or upload them all at once as a CSV.' },
      { q: 'Does it post to Facebook?', a: 'Not yet. Facebook and Instagram need Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/nonprofits', label: 'SocialMate for nonprofits' },
      { href: '/for/discord-communities', label: 'Schedule Discord announcements' },
      { href: '/for/telegram-channels', label: 'Schedule Telegram posts' },
    ],
  },
  {
    slug: 'photographers',
    title: 'Free Post Scheduler for Photographers',
    description: 'Schedule photo posts, booking reminders and behind-the-scenes clips to Bluesky, X, Mastodon, Discord, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For photographers',
    h1: 'Post your work on a schedule, not between shoots',
    answer: 'SocialMate lets a photographer queue a week of photo posts after editing a set: images to Bluesky, X, Mastodon, Discord, Telegram and LinkedIn, and behind-the-scenes clips to TikTok and YouTube. Booking reminders can repeat on their own with campaign mode. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Photo posts everywhere at once', body: 'Attach your images once and send the post to Bluesky, X, Mastodon, Telegram and LinkedIn together.' },
      { icon: 'calendar', title: 'One edit session, a week of posts', body: 'Space a gallery out over several days instead of posting it all the night you deliver.' },
      { icon: 'repeat', title: 'Booking reminders', body: 'Campaign mode rotates "dates open for spring" and mini-session posts until your end date.' },
      { icon: 'send', title: 'Behind the scenes to TikTok and YouTube', body: 'Upload a short clip from a shoot and schedule it, or post it now.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where clients find you.',
      'Write a post, attach your photos and pick a time.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'Instagram, Facebook and Pinterest are not available. Instagram and Facebook need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not edit photos or host galleries.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free post scheduler for photographers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
      { q: 'Can I post several photos in one post?', a: 'Yes, up to each platform\'s own limit. LinkedIn takes up to 9 images in one post.' },
    ],
    related: [
      { href: '/for/artists', label: 'SocialMate for artists' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
      { href: '/for/content-creators', label: 'SocialMate for content creators' },
    ],
  },
  {
    slug: 'salons-and-barbers',
    title: 'Free Social Media Scheduler for Salons and Barbershops',
    description: 'Schedule open chair posts, before and after photos and holiday hours to Bluesky, X, Mastodon, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For salons and barbershops',
    h1: 'Fill open chairs without posting from the chair',
    answer: 'SocialMate lets a salon or barbershop schedule its posts ahead: before and after photos, open chair slots, holiday hours and promos to Bluesky, X, Mastodon, Telegram and LinkedIn, and cut videos to TikTok and YouTube. Write the week on a slow morning and keep working. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Before and after photos', body: 'Attach photos and send the post to several platforms at the time you pick.' },
      { icon: 'send', title: 'Cut videos to TikTok and YouTube', body: 'Upload a short video of a fade or a color and schedule it. Vertical clips under three minutes post to YouTube as Shorts.' },
      { icon: 'repeat', title: 'Promos that repeat', body: 'Campaign mode rotates walk-in days, new client deals and booking links until the end date you set.' },
      { icon: 'users', title: 'The whole team', body: 'The free plan has 2 seats, so a stylist can draft posts too.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your clients use.',
      'Write a post with photos or a video and pick a time.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not take bookings or payments.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free social media scheduler for salons?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
      { q: 'Can I schedule TikToks of haircuts?', a: 'Yes. Upload the video, write the caption, pick who can see it and a time. The free plan includes 20 scheduled TikTok videos a month.' },
    ],
    related: [
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
      { href: '/for/tiktok-creators', label: 'Schedule TikTok videos' },
      { href: '/for/photographers', label: 'SocialMate for photographers' },
    ],
  },
  {
    slug: 'home-services',
    title: 'Free Social Media Scheduler for Contractors and Home Services',
    description: 'Schedule job photos, seasonal reminders and before and after videos for tree service, landscaping, roofing and trades to Bluesky, X, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For contractors and home services',
    h1: 'Post your jobs from the truck, once a week',
    answer: 'SocialMate lets a contractor or home service business post its work without doing it every night: job photos and before and after videos to Bluesky, X, Mastodon, LinkedIn, TikTok and YouTube, plus seasonal reminders like storm cleanup or spring bookings. Write the week on Sunday and it goes out on its own. The free plan covers 250 posts a month; X needs Pro. SocialMate was built by someone who works tree service by day.',
    features: [
      { icon: 'image', title: 'Job photos, spaced out', body: 'Take the photos on the job, then queue them across the week instead of posting at 10 at night.' },
      { icon: 'send', title: 'Before and after videos', body: 'Upload a short clip of the job and schedule it to TikTok and YouTube.' },
      { icon: 'repeat', title: 'Seasonal reminders', body: 'Campaign mode rotates "booking spring cleanups" or "storm damage? call us" posts until the season ends.' },
      { icon: 'calendar', title: 'A week in one sitting', body: 'Write every post on one evening, or upload them as a CSV on the Bulk tab.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your customers use.',
      'Write a post, attach job photos or a video and pick a time.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'Facebook, Instagram and Google Business Profile are not available yet.',
      'SocialMate does not schedule jobs, send quotes or take payments.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free social media scheduler for contractors?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Does it post to Facebook or Google Business Profile?', a: 'Not yet. Facebook needs Meta\'s app review, which SocialMate has not passed, and Google Business Profile is not supported.' },
      { q: 'Can I post a before and after video?', a: 'Yes, to TikTok and YouTube, now or on a schedule.' },
    ],
    related: [
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
      { href: '/for/real-estate', label: 'SocialMate for real estate agents' },
      { href: '/for/video-creators', label: 'SocialMate for video creators' },
    ],
  },
  {
    slug: 'etsy-sellers',
    title: 'Free Post Scheduler for Etsy and Handmade Sellers',
    description: 'Schedule new listing posts, shop sales and making-of videos to Bluesky, X, Mastodon, Discord, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For Etsy and handmade sellers',
    h1: 'Announce every new listing without stopping work',
    answer: 'SocialMate schedules the posts that send people to your Etsy shop or handmade store: new listings, sales and restocks to Bluesky, X, Mastodon, Discord, Telegram and LinkedIn, and making-of videos to TikTok and YouTube. It does not post to Etsy itself. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'New listing posts', body: 'Attach product photos and your listing link, then pick a time.' },
      { icon: 'send', title: 'Making-of videos', body: 'Upload a process video and schedule it to TikTok and YouTube.' },
      { icon: 'repeat', title: 'Sales that run themselves', body: 'Campaign mode rotates sale posts and shop links on the days you choose until the sale ends.' },
      { icon: 'users', title: 'Your buyers\' group chats', body: 'Announce drops in your Discord server or Telegram channel at the time you pick.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your buyers follow.',
      'Write a post with photos and your listing link and pick a time.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'SocialMate does not post to Etsy and does not see your orders.',
      'Instagram, Facebook and Pinterest are not available. Instagram and Facebook need Meta\'s app review, which SocialMate has not passed.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free post scheduler for Etsy sellers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can SocialMate post to my Etsy shop?', a: 'No. It schedules the posts on other platforms that send people to your shop.' },
      { q: 'Does it post to Pinterest?', a: 'No. Pinterest declined SocialMate\'s application.' },
    ],
    related: [
      { href: '/for/shopify-stores', label: 'SocialMate for Shopify stores' },
      { href: '/for/artists', label: 'SocialMate for artists' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
  {
    slug: 'mechanics',
    title: 'Free Social Media Scheduler for Mechanics and Auto Repair Shops',
    description: 'Schedule repair photos, open bay slots, seasonal reminders and shop videos to Bluesky, X, Mastodon, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For mechanics and auto repair',
    h1: 'Keep the bays full without posting from under a car',
    answer: 'SocialMate lets a shop or a mobile mechanic write a week of posts in one sitting and send them out on time: repair photos, open slots, seasonal reminders like winter tire swaps and A/C checks, and service-area updates to Bluesky, X, Mastodon, Telegram and LinkedIn, and repair videos to TikTok and YouTube. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Before and after repairs', body: 'Snap the job on your phone, attach the photos and schedule the post for the evening, when people scroll.' },
      { icon: 'send', title: 'Repair videos to TikTok and YouTube', body: 'A 30-second diagnosis or fix clip does well on both. Vertical clips under three minutes post to YouTube as Shorts.' },
      { icon: 'repeat', title: 'Seasonal reminders', body: 'Campaign mode rotates oil change, winter tire, battery and A/C check reminders on the days you pick until the season ends.' },
      { icon: 'globe', title: 'Mobile mechanics: where you are this week', body: 'Schedule "in the north side Tuesday, south side Thursday" posts so customers know when to book.' },
      { icon: 'users', title: 'The front desk can help', body: 'The free plan has 2 seats, so a service writer can draft posts while you work.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your customers use.',
      'Write the week\'s posts with photos or a video, and pick a time for each.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Facebook, Instagram and Google Business Profile are not available. Facebook and Instagram need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not book appointments or take payments.',
      'Posting to X needs the Pro plan. YouTube uploads are limited to 3 a day and 30 a month.',
    ],
    faq: [
      { q: 'Is there a free social media scheduler for auto repair shops?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'What should a mechanic post on social media?', a: 'Before and after repairs, short clips explaining a common problem, seasonal reminders, open slots this week, and for mobile mechanics, which areas you cover on which days.' },
      { q: 'Does it post to Facebook?', a: 'Not yet. Facebook needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/home-services', label: 'SocialMate for home service businesses' },
      { href: '/for/auto-detailers', label: 'SocialMate for auto detailers' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
  {
    slug: 'auto-detailers',
    title: 'Free Social Media Scheduler for Auto Detailers',
    description: 'Schedule before and after detail photos, open slots and detail videos to Bluesky, X, Mastodon, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For auto detailers',
    h1: 'Turn every detail job into a week of posts',
    answer: 'SocialMate lets a detailer, shop or mobile, schedule posts ahead: before and after photos, ceramic coating and interior jobs, open slots and seasonal deals to Bluesky, X, Mastodon, Telegram and LinkedIn, and satisfying detail videos to TikTok and YouTube. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Before and after, every job', body: 'Attach the photos and space one big job out over several days of posts.' },
      { icon: 'send', title: 'Detail videos to TikTok and YouTube', body: 'Foam, pressure washing and interior resets are made for short video. Schedule them, or post now.' },
      { icon: 'repeat', title: 'Open slots and seasonal deals', body: 'Campaign mode rotates "two slots left Saturday" and spring cleanup posts until the end date you set.' },
      { icon: 'calendar', title: 'Post when you are not working', body: 'Write the week on a rainy day and let it go out at the times your customers scroll.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where your customers find you.',
      'Write a post with photos or a video and pick a time.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not book appointments or take payments.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free post scheduler for auto detailers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can I schedule TikTok videos of my details?', a: 'Yes. Upload the video in Video Studio and pick a time, or post it now. TikTok is free on every plan.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/mechanics', label: 'SocialMate for mechanics' },
      { href: '/for/tiktok-creators', label: 'Schedule TikToks free' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
  {
    slug: 'food-trucks',
    title: 'Free Social Media Scheduler for Food Trucks',
    description: 'Schedule where you are parked, today\'s menu and specials to Bluesky, X, Mastodon, Telegram, Discord, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For food trucks',
    h1: 'Tell people where you are parked, before you are slammed',
    answer: 'SocialMate lets a food truck post its week of locations in one sitting: where you are parked and when, today\'s menu, specials and sold-out notes to Bluesky, X, Mastodon, Telegram, Discord and LinkedIn, and food videos to TikTok and YouTube. Each post goes out on its own while you are on the line. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'globe', title: 'The week\'s locations, scheduled', body: 'Write Monday through Saturday\'s spots once, and each one posts the morning of.' },
      { icon: 'image', title: 'Menu and special photos', body: 'Attach a photo of the board or the special and send it to several platforms at once.' },
      { icon: 'users', title: 'Regulars in a group chat', body: 'Post your daily spot to a Telegram channel or Discord server your regulars follow.' },
      { icon: 'send', title: 'Food videos to TikTok and YouTube', body: 'Short cooking clips do well on both. Schedule them, or post one now.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your customers use, and a Telegram channel if you have one.',
      'Write the week\'s location posts and pick a time for each.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not take orders or show a live map.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free way to schedule food truck location posts?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can I change a location post if plans change?', a: 'Yes. Edit or cancel any scheduled post from the Queue before it goes out.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/restaurants', label: 'SocialMate for restaurants' },
      { href: '/for/event-organizers', label: 'SocialMate for event organizers' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
  {
    slug: 'tattoo-artists',
    title: 'Free Social Media Scheduler for Tattoo Artists',
    description: 'Schedule healed work, flash, open books and guest spots to Bluesky, X, Mastodon, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For tattoo artists and studios',
    h1: 'Post your work and open books without stopping a session',
    answer: 'SocialMate lets a tattoo artist or studio schedule posts ahead: healed work, flash sheets, open books, guest spots and convention dates to Bluesky, X, Mastodon, Telegram and LinkedIn, and process videos to TikTok and YouTube. Write them between sessions and they go out on time. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Fresh and healed work', body: 'Attach photos of a piece and schedule a healed follow-up for weeks later.' },
      { icon: 'repeat', title: 'Books open, flash days, guest spots', body: 'Campaign mode rotates booking posts and flash day reminders until the date passes.' },
      { icon: 'send', title: 'Process videos to TikTok and YouTube', body: 'Short clips of a piece coming together do well on both. Schedule them, or post now.' },
      { icon: 'users', title: 'The whole studio', body: 'The free plan has 2 seats, so a front desk or second artist can draft posts too.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms where clients find you.',
      'Write a post with photos or a video and pick a time.',
      'Check the Calendar to see what goes out and when.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not take bookings or deposits.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free post scheduler for tattoo artists?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Can I schedule a post for when my books open?', a: 'Yes. Write it ahead and pick the exact time, or rotate reminders with campaign mode until books close.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/artists', label: 'SocialMate for artists' },
      { href: '/for/salons-and-barbers', label: 'SocialMate for salons and barbers' },
      { href: '/for/photographers', label: 'SocialMate for photographers' },
    ],
  },
  {
    slug: 'pet-groomers',
    title: 'Free Social Media Scheduler for Pet Groomers',
    description: 'Schedule before and after grooms, open appointments and holiday reminders to Bluesky, X, Mastodon, Telegram, LinkedIn, TikTok and YouTube. Free plan included; X needs Pro.',
    eyebrow: 'For pet groomers',
    h1: 'Show off every groom without stopping to post',
    answer: 'SocialMate lets a pet groomer, salon or mobile van, schedule posts ahead: before and after grooms, open appointments, holiday booking reminders and care tips to Bluesky, X, Mastodon, Telegram and LinkedIn, and grooming videos to TikTok and YouTube. The free plan covers 250 posts a month; X needs Pro.',
    features: [
      { icon: 'image', title: 'Before and after grooms', body: 'Attach the photos and send the post to several platforms at the time you pick.' },
      { icon: 'send', title: 'Grooming videos to TikTok and YouTube', body: 'Short clips of a transformation do well on both. Schedule them, or post now.' },
      { icon: 'repeat', title: 'Holiday booking reminders', body: 'Campaign mode rotates "book before the holidays" posts until your calendar fills.' },
      { icon: 'globe', title: 'Mobile groomers: where the van is', body: 'Schedule which neighborhoods you cover on which days.' },
    ],
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms pet owners in your area use.',
      'Write a post with photos or a video and pick a time.',
      'Check the Queue to see what goes out and when.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'SocialMate does not book appointments or take payments.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: 'Is there a free post scheduler for pet groomers?', a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      { q: 'Should I ask before posting a client\'s pet?', a: 'It is a good habit. Most groomers ask at drop-off and note who said yes.' },
      { q: 'Does it post to Instagram?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: [
      { href: '/for/salons-and-barbers', label: 'SocialMate for salons and barbers' },
      { href: '/for/home-services', label: 'SocialMate for home service businesses' },
      { href: '/for/small-business', label: 'SocialMate for small businesses' },
    ],
  },
]

/**
 * Local business audience pages (Dec 14, 2026). Every local trade needs the
 * same thing: write the week's posts in one sitting and let them go out while
 * the work gets done. So the shared parts (steps, limits, the pricing answer)
 * are built here once, and each entry says only what is its own: who it is
 * for, what they post, and the question that trade asks.
 *
 * The facts in the shared parts match every other /for page: Free is 250
 * posts a month to 7 platforms, X needs Pro ($8), Instagram and Facebook are
 * waiting on Meta's review. Change them here, not per entry.
 */

type Local = {
  slug: string
  /** "Plumbers", used in the title and questions. */
  noun: string
  /** "a plumber", used in sentences. */
  one: string
  eyebrow: string
  h1: string
  /** What they post, as a list for the answer: "job photos, ... and ...". */
  posts: string
  /** What the video is, for TikTok and YouTube. */
  video: string
  features: { icon: FeatureIcon; title: string; body: string }[]
  /** What SocialMate does not do for this trade (bookings, orders...). */
  notThis: string
  faq: { q: string; a: string }[]
  related: { href: string; label: string }[]
}

const PRICE_ANSWER = 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.'

function local(o: Local): Audience {
  return {
    slug: o.slug,
    title: `Free Social Media Scheduler for ${o.noun}`,
    description: `Schedule ${o.posts} to Bluesky, LinkedIn, TikTok, YouTube and more. Free plan; X needs Pro.`,
    eyebrow: o.eyebrow,
    h1: o.h1,
    answer: `SocialMate lets ${o.one} write a week of posts in one sitting and send them out on time: ${o.posts} to Bluesky, X, Mastodon, Telegram and LinkedIn, and ${o.video} to TikTok and YouTube. The free plan covers 250 posts a month; X needs Pro.`,
    features: o.features,
    steps: [
      'Create a free SocialMate account.',
      'Connect the platforms your customers use.',
      'Write the week\'s posts with photos or a video, and pick a time for each.',
      'Check the Calendar to see the week laid out.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      o.notThis,
      'Posting to X needs the Pro plan. YouTube uploads are limited to 3 a day and 30 a month.',
    ],
    faq: [
      { q: `Is there a free social media scheduler for ${o.noun.toLowerCase()}?`, a: PRICE_ANSWER },
      ...o.faq,
      { q: 'Does it post to Facebook or Instagram?', a: 'Not yet. Both need Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: o.related,
  }
}

const SMB = { href: '/for/small-business', label: 'SocialMate for small businesses' }
const HOME = { href: '/for/home-services', label: 'SocialMate for home service businesses' }
const TEAM: { icon: FeatureIcon; title: string; body: string } = { icon: 'users', title: 'Someone else can help', body: 'The free plan has 2 seats, so a partner or office manager can draft posts for you.' }
const SEASON = (what: string): { icon: FeatureIcon; title: string; body: string } => ({ icon: 'repeat', title: 'Reminders that repeat', body: `Campaign mode rotates ${what} on the days you pick until the end date you set.` })

const LOCAL_AUDIENCES: Audience[] = [
  local({
    slug: 'plumbers', noun: 'Plumbers', one: 'a plumbing business', eyebrow: 'For plumbers',
    h1: 'Stay the first plumber people think of, without posting from a crawlspace',
    posts: 'job photos, seasonal tips, service-area updates and open slots', video: 'short fix and how-to clips',
    features: [
      { icon: 'image', title: 'Before and after jobs', body: 'A new water heater, a cleared line, a finished bathroom: attach the photos and schedule the post for the evening.' },
      SEASON('frozen pipe warnings, water heater flushes and sump pump checks'),
      { icon: 'send', title: 'Short clips to TikTok and YouTube', body: 'A 30-second "why your drain smells" clip builds trust before anyone calls.' },
      TEAM,
    ],
    notThis: 'SocialMate does not book jobs, send quotes or take payments.',
    faq: [{ q: 'What should a plumber post on social media?', a: 'Finished jobs with the town named, seasonal warnings like frozen pipes, short how-to clips, and open slots this week.' }],
    related: [HOME, { href: '/for/electricians', label: 'SocialMate for electricians' }, SMB],
  }),
  local({
    slug: 'electricians', noun: 'Electricians', one: 'an electrical contractor', eyebrow: 'For electricians',
    h1: 'Show your work and keep the phone ringing, without stopping a job',
    posts: 'panel upgrades, finished installs, safety tips and open slots', video: 'short install and safety clips',
    features: [
      { icon: 'image', title: 'Clean installs', body: 'A tidy panel or a lighting job is the best proof of your work. Attach the photos and pick a time.' },
      SEASON('generator checks, holiday lighting safety and storm season reminders'),
      { icon: 'send', title: 'Short clips to TikTok and YouTube', body: 'Explain one thing a homeowner should never do. Clips like that get shared.' },
      TEAM,
    ],
    notThis: 'SocialMate does not book jobs, send quotes or take payments.',
    faq: [{ q: 'What should an electrician post on social media?', a: 'Finished installs, panel upgrades, safety tips, EV charger and generator jobs, and open slots this week.' }],
    related: [HOME, { href: '/for/plumbers', label: 'SocialMate for plumbers' }, SMB],
  }),
  local({
    slug: 'hvac', noun: 'HVAC Companies', one: 'an HVAC company', eyebrow: 'For HVAC companies',
    h1: 'Be booked before the first heat wave and the first cold snap',
    posts: 'tune-up reminders, finished installs, maintenance tips and open slots', video: 'short maintenance and install clips',
    features: [
      SEASON('spring A/C tune-ups and fall furnace checks'),
      { icon: 'image', title: 'Finished installs', body: 'New units and clean ductwork, with the town named, posted at the times homeowners scroll.' },
      { icon: 'send', title: 'Short clips to TikTok and YouTube', body: 'How to change a filter, what that noise means. Short answers bring calls.' },
      TEAM,
    ],
    notThis: 'SocialMate does not book jobs, send quotes or take payments.',
    faq: [{ q: 'When should an HVAC company post tune-up reminders?', a: 'A few weeks before each season turns: spring for air conditioning, early fall for heating. Schedule them ahead so they go out on time.' }],
    related: [HOME, { href: '/for/plumbers', label: 'SocialMate for plumbers' }, SMB],
  }),
  local({
    slug: 'landscapers', noun: 'Landscapers', one: 'a landscaping or lawn care business', eyebrow: 'For landscapers and lawn care',
    h1: 'Post the yards you transform while you are out transforming them',
    posts: 'before and after yards, seasonal reminders and open spots on the route', video: 'short transformation clips',
    features: [
      { icon: 'image', title: 'Before and after yards', body: 'Overgrown to clean edges is the most convincing post a landscaper can make.' },
      SEASON('spring cleanups, mulch, fall leaf removal and snow service sign-ups'),
      { icon: 'globe', title: 'Your route', body: 'Post which neighborhoods you are in this week so neighbors ask for a quote.' },
      TEAM,
    ],
    notThis: 'SocialMate does not schedule crews, send quotes or take payments.',
    faq: [{ q: 'What should a landscaper post in winter?', a: 'Snow service sign-ups, spring booking reminders, and your best before and after yards from the season.' }],
    related: [HOME, { href: '/for/cleaning-services', label: 'SocialMate for cleaning services' }, SMB],
  }),
  local({
    slug: 'cleaning-services', noun: 'Cleaning Services', one: 'a cleaning business', eyebrow: 'For cleaning services',
    h1: 'Keep your schedule full with posts that go out while you clean',
    posts: 'before and after rooms, move-out specials, cleaning tips and open slots', video: 'short cleaning clips',
    features: [
      { icon: 'image', title: 'Before and after', body: 'A kitchen or a move-out clean, attached and scheduled for the evening.' },
      { icon: 'send', title: 'Satisfying clips to TikTok and YouTube', body: 'Cleaning videos are some of the most watched short videos online.' },
      SEASON('spring cleaning, move-out season and holiday deep cleans'),
      TEAM,
    ],
    notThis: 'SocialMate does not book cleanings or take payments.',
    faq: [{ q: 'Do cleaning videos work on TikTok?', a: 'Yes, they are one of its most watched kinds of video. Film vertically, keep it under a minute, and schedule it in Studio.' }],
    related: [HOME, { href: '/for/landscapers', label: 'SocialMate for landscapers' }, SMB],
  }),
  local({
    slug: 'dentists', noun: 'Dental Practices', one: 'a dental practice', eyebrow: 'For dentists and dental offices',
    h1: 'Stay in front of patients between cleanings',
    posts: 'checkup reminders, office news, team introductions and oral care tips', video: 'short tip and office tour clips',
    features: [
      SEASON('six-month checkup and back-to-school reminders'),
      { icon: 'users', title: 'Meet the team', body: 'Introduce a hygienist or a new dentist. Nervous patients like to see who they will meet.' },
      { icon: 'send', title: 'Tips to TikTok and YouTube', body: 'Short answers to common questions, like how often to replace a toothbrush.' },
      TEAM,
    ],
    notThis: 'SocialMate does not book appointments or store patient information. Never post patient details or photos without written consent.',
    faq: [{ q: 'Can a dental office post patient photos?', a: 'Only with the patient\'s written consent, and never with health details. Most offices post tips, team news and office updates instead.' }],
    related: [{ href: '/for/chiropractors', label: 'SocialMate for chiropractors' }, SMB, { href: '/for/coaches', label: 'SocialMate for coaches' }],
  }),
  local({
    slug: 'chiropractors', noun: 'Chiropractors', one: 'a chiropractic or wellness practice', eyebrow: 'For chiropractors and wellness practices',
    h1: 'Post helpful tips on a schedule, not between adjustments',
    posts: 'posture tips, office news, open appointments and team introductions', video: 'short stretch and tip clips',
    features: [
      { icon: 'send', title: 'Stretch and posture clips', body: 'Short videos people save and share, scheduled to TikTok and YouTube.' },
      { icon: 'calendar', title: 'A week planned at once', body: 'Write tips and office news on a slow afternoon and let them go out through the week.' },
      SEASON('new patient specials and holiday hours'),
      TEAM,
    ],
    notThis: 'SocialMate does not book appointments or store patient information.',
    faq: [{ q: 'What should a chiropractor post?', a: 'Stretching and posture tips, desk setup advice, office hours, new patient offers and introductions to the team.' }],
    related: [{ href: '/for/dentists', label: 'SocialMate for dentists' }, { href: '/for/fitness-coaches', label: 'SocialMate for fitness coaches' }, SMB],
  }),
  local({
    slug: 'gyms', noun: 'Gyms', one: 'a gym or fitness studio', eyebrow: 'For gyms and fitness studios',
    h1: 'Fill classes and keep members coming back',
    posts: 'class schedules, member shout-outs, challenges and holiday hours', video: 'short workout and class clips',
    features: [
      { icon: 'calendar', title: 'The week\'s classes', body: 'Post each day\'s schedule the morning of, written once on Sunday.' },
      SEASON('New Year sign-ups, summer challenges and holiday hours'),
      { icon: 'send', title: 'Workout clips to TikTok and YouTube', body: 'A move of the week or a class highlight, scheduled ahead.' },
      { icon: 'users', title: 'Members\' group chats', body: 'Post schedule changes to a Discord server or Telegram channel your members follow.' },
    ],
    notThis: 'SocialMate does not book classes or manage memberships.',
    faq: [{ q: 'How often should a gym post?', a: 'Daily works well: the day\'s classes, plus a few clips and member shout-outs a week. Writing them ahead makes daily possible.' }],
    related: [{ href: '/for/fitness-coaches', label: 'SocialMate for fitness coaches' }, { href: '/for/yoga-studios', label: 'SocialMate for yoga studios' }, SMB],
  }),
  local({
    slug: 'yoga-studios', noun: 'Yoga Studios', one: 'a yoga or pilates studio', eyebrow: 'For yoga and pilates studios',
    h1: 'Share the week\'s classes and workshops ahead of time',
    posts: 'class schedules, workshops, teacher introductions and retreat dates', video: 'short pose and flow clips',
    features: [
      { icon: 'calendar', title: 'The week\'s schedule', body: 'Each day\'s classes posted the morning of, written once.' },
      SEASON('workshop, teacher training and retreat reminders'),
      { icon: 'send', title: 'Flow clips to TikTok and YouTube', body: 'A short pose breakdown or a calm flow, scheduled ahead.' },
      { icon: 'users', title: 'Meet the teachers', body: 'Introduce each teacher so new students know who they will practice with.' },
    ],
    notThis: 'SocialMate does not book classes or take payments.',
    faq: [{ q: 'Can I schedule workshop reminders?', a: 'Yes. Campaign mode rotates reminders on the days you pick until the workshop date.' }],
    related: [{ href: '/for/gyms', label: 'SocialMate for gyms' }, { href: '/for/fitness-coaches', label: 'SocialMate for fitness coaches' }, SMB],
  }),
  local({
    slug: 'wedding-vendors', noun: 'Wedding Vendors', one: 'a wedding planner, venue, florist, DJ or caterer', eyebrow: 'For wedding vendors',
    h1: 'Book next season while this season keeps you busy',
    posts: 'real weddings, open dates, styled shoots and booking reminders', video: 'short highlight clips',
    features: [
      { icon: 'image', title: 'Real weddings', body: 'Space one wedding\'s photos out over a week of posts, with the couple\'s permission.' },
      SEASON('open dates and engagement season (December to February) booking posts'),
      { icon: 'send', title: 'Highlight clips to TikTok and YouTube', body: 'Setup, first dance, the send-off: short clips couples share.' },
      TEAM,
    ],
    notThis: 'SocialMate does not book dates, send contracts or take deposits.',
    faq: [{ q: 'When do couples book wedding vendors?', a: 'Many get engaged between December and February and book soon after, so have booking posts scheduled before then.' }],
    related: [{ href: '/for/photographers', label: 'SocialMate for photographers' }, { href: '/for/florists', label: 'SocialMate for florists' }, { href: '/for/event-organizers', label: 'SocialMate for event organizers' }],
  }),
  local({
    slug: 'florists', noun: 'Florists', one: 'a florist or flower shop', eyebrow: 'For florists',
    h1: 'Get ahead of every flower holiday',
    posts: 'arrangements, holiday pre-order reminders, wedding work and seasonal stems', video: 'short arranging clips',
    features: [
      SEASON('Valentine\'s Day, Mother\'s Day and prom pre-order reminders'),
      { icon: 'image', title: 'Today\'s arrangements', body: 'Photos of the day\'s work, scheduled for the hours people order.' },
      { icon: 'send', title: 'Arranging clips to TikTok and YouTube', body: 'Watching a bouquet come together is short video people stop for.' },
      TEAM,
    ],
    notThis: 'SocialMate does not take orders or deliveries.',
    faq: [{ q: 'When should a florist post Valentine\'s reminders?', a: 'Start about three weeks ahead and post more often in the last week. Schedule them all in January.' }],
    related: [{ href: '/for/wedding-vendors', label: 'SocialMate for wedding vendors' }, { href: '/for/etsy-sellers', label: 'SocialMate for Etsy sellers' }, SMB],
  }),
  local({
    slug: 'bakeries', noun: 'Bakeries', one: 'a bakery', eyebrow: 'For bakeries',
    h1: 'Tell people what is fresh before it sells out',
    posts: 'today\'s bakes, pre-order deadlines, holiday menus and custom cake work', video: 'short baking clips',
    features: [
      { icon: 'clock', title: 'Out of the oven, on time', body: 'Schedule "fresh this morning" posts for when you open, written the night before.' },
      SEASON('holiday pre-order deadlines and seasonal menus'),
      { icon: 'send', title: 'Baking clips to TikTok and YouTube', body: 'Decorating and pulling bread are made for short video.' },
      { icon: 'image', title: 'Custom work', body: 'Cakes and orders become a portfolio people scroll before ordering.' },
    ],
    notThis: 'SocialMate does not take orders or payments.',
    faq: [{ q: 'Can I schedule a post for when we open?', a: 'Yes. Pick any time, like 7 AM, and it goes out then.' }],
    related: [{ href: '/for/coffee-shops', label: 'SocialMate for coffee shops' }, { href: '/for/restaurants', label: 'SocialMate for restaurants' }, { href: '/for/food-trucks', label: 'SocialMate for food trucks' }],
  }),
  local({
    slug: 'coffee-shops', noun: 'Coffee Shops', one: 'a coffee shop or cafe', eyebrow: 'For coffee shops and cafes',
    h1: 'Bring regulars back for the new seasonal drink',
    posts: 'seasonal drinks, events, new beans and holiday hours', video: 'short latte art and behind-the-bar clips',
    features: [
      SEASON('seasonal drink launches and holiday hours'),
      { icon: 'calendar', title: 'Events', body: 'Open mics, trivia and live music, with reminders the day before and the morning of.' },
      { icon: 'send', title: 'Clips to TikTok and YouTube', body: 'Latte art and a pour are short video people watch twice.' },
      TEAM,
    ],
    notThis: 'SocialMate does not take orders or run a loyalty program.',
    faq: [{ q: 'What should a coffee shop post?', a: 'New and seasonal drinks, events, staff, new beans, and any change in hours.' }],
    related: [{ href: '/for/bakeries', label: 'SocialMate for bakeries' }, { href: '/for/restaurants', label: 'SocialMate for restaurants' }, SMB],
  }),
  local({
    slug: 'breweries', noun: 'Breweries', one: 'a brewery, taproom or winery', eyebrow: 'For breweries and taprooms',
    h1: 'Announce every release and event without leaving the brewhouse',
    posts: 'new releases, tap lists, food truck schedules and events', video: 'short brew day and pour clips',
    features: [
      { icon: 'calendar', title: 'The week\'s lineup', body: 'Tap list, food trucks and events, written once and posted day by day.' },
      SEASON('release day and event reminders'),
      { icon: 'users', title: 'Regulars\' group chats', body: 'Post release news to a Discord server or Telegram channel your regulars follow.' },
      { icon: 'send', title: 'Clips to TikTok and YouTube', body: 'Brew days and canning runs, scheduled ahead.' },
    ],
    notThis: 'SocialMate does not sell tickets or take orders. Follow each platform\'s rules on alcohol content and age limits.',
    faq: [{ q: 'Can I post about alcohol on these platforms?', a: 'Generally yes for a licensed business, but each platform has its own rules, and some limit who sees it. Check them before posting.' }],
    related: [{ href: '/for/food-trucks', label: 'SocialMate for food trucks' }, { href: '/for/restaurants', label: 'SocialMate for restaurants' }, { href: '/for/event-organizers', label: 'SocialMate for event organizers' }],
  }),
  local({
    slug: 'daycares', noun: 'Daycares', one: 'a daycare or preschool', eyebrow: 'For daycares and preschools',
    h1: 'Keep parents in the loop and fill open spots',
    posts: 'enrollment openings, closures, events and activity highlights', video: 'short activity clips without children\'s faces',
    features: [
      SEASON('enrollment openings and fall registration'),
      { icon: 'calendar', title: 'Closures and events', body: 'Holiday closures and family nights scheduled ahead, so no parent is surprised.' },
      { icon: 'users', title: 'Parents\' group chat', body: 'Post updates to a Telegram channel or Discord server for enrolled families.' },
      TEAM,
    ],
    notThis: 'SocialMate does not handle enrollment, billing or check-in. Only post children with written parental permission.',
    faq: [{ q: 'Can a daycare post photos of children?', a: 'Only with written permission from each parent. Many post crafts, rooms and activities without faces instead.' }],
    related: [{ href: '/for/educators', label: 'SocialMate for educators' }, { href: '/for/churches', label: 'SocialMate for churches' }, SMB],
  }),
  local({
    slug: 'lawyers', noun: 'Law Firms', one: 'a law firm or solo attorney', eyebrow: 'For lawyers and law firms',
    h1: 'Post useful legal basics on a schedule, between cases',
    posts: 'plain-language explainers, firm news, community involvement and office hours', video: 'short explainer clips',
    features: [
      { icon: 'calendar', title: 'A month of explainers in one sitting', body: 'Write a series of short "what to do after..." posts and space them out.' },
      { icon: 'send', title: 'Explainers to TikTok, YouTube and LinkedIn', body: 'Short clips answering common questions build trust before a consultation.' },
      { icon: 'users', title: 'Review before it posts', body: 'Give a paralegal the Editor role to draft, and you approve.' },
      { icon: 'globe', title: 'LinkedIn for referrals', body: 'Post firm news and wins to LinkedIn, where referral partners are.' },
    ],
    notThis: 'SocialMate does not review posts for compliance. Follow your bar\'s advertising rules, and never give individual legal advice in a post.',
    faq: [{ q: 'Can lawyers advertise on social media?', a: 'Generally yes, within their state bar\'s advertising rules. Keep posts general and add any disclaimers your bar requires.' }],
    related: [{ href: '/for/accountants', label: 'SocialMate for accountants' }, { href: '/for/linkedin-creators', label: 'SocialMate for LinkedIn creators' }, SMB],
  }),
  local({
    slug: 'accountants', noun: 'Accountants', one: 'an accounting or bookkeeping firm', eyebrow: 'For accountants and bookkeepers',
    h1: 'Have tax season reminders written before tax season',
    posts: 'deadline reminders, plain-language tax tips, firm news and open client spots', video: 'short tip clips',
    features: [
      SEASON('quarterly estimated tax and filing deadline reminders'),
      { icon: 'calendar', title: 'Write it in the slow months', body: 'Schedule January to April posts in December, before the rush.' },
      { icon: 'globe', title: 'LinkedIn for business clients', body: 'Post tips and firm news where small business owners read.' },
      TEAM,
    ],
    notThis: 'SocialMate does not file taxes or keep books. Keep tips general and not individual advice.',
    faq: [{ q: 'When should an accountant post tax reminders?', a: 'A few weeks before each deadline: quarterly estimates and the April filing date. Schedule them all ahead.' }],
    related: [{ href: '/for/lawyers', label: 'SocialMate for law firms' }, { href: '/for/insurance-agents', label: 'SocialMate for insurance agents' }, SMB],
  }),
  local({
    slug: 'insurance-agents', noun: 'Insurance Agents', one: 'an insurance agent or agency', eyebrow: 'For insurance agents',
    h1: 'Stay top of mind before people need you',
    posts: 'coverage explainers, seasonal reminders, enrollment dates and agency news', video: 'short explainer clips',
    features: [
      SEASON('open enrollment, storm season and new driver reminders'),
      { icon: 'send', title: 'Explainers to TikTok, YouTube and LinkedIn', body: 'What a deductible is, what renters insurance covers. Short and useful.' },
      { icon: 'globe', title: 'LinkedIn for business clients', body: 'Reach business owners where they read.' },
      TEAM,
    ],
    notThis: 'SocialMate does not quote or sell policies. Follow your carrier\'s and state\'s rules on advertising.',
    faq: [{ q: 'What should an insurance agent post?', a: 'Plain explainers of coverage, seasonal reminders, enrollment dates, community involvement and agency news.' }],
    related: [{ href: '/for/accountants', label: 'SocialMate for accountants' }, { href: '/for/real-estate', label: 'SocialMate for real estate agents' }, SMB],
  }),
  local({
    slug: 'car-dealerships', noun: 'Car Dealerships', one: 'a car dealership', eyebrow: 'For car dealerships',
    h1: 'Post new inventory as fast as it hits the lot',
    posts: 'new arrivals, sales events, service specials and customer deliveries', video: 'short walkaround clips',
    features: [
      { icon: 'image', title: 'New arrivals', body: 'Photos of each car as it arrives, spaced out through the week.' },
      { icon: 'send', title: 'Walkarounds to TikTok and YouTube', body: 'A 45-second walkaround does more than a listing photo.' },
      SEASON('sales events and service specials'),
      { icon: 'users', title: 'The sales team', body: 'The free plan has 2 seats; Pro has 5 so more of the team can draft.' },
    ],
    notThis: 'SocialMate does not list inventory or handle leads. Follow advertising rules for prices and financing terms.',
    faq: [{ q: 'Can a dealership schedule walkaround videos?', a: 'Yes. Upload them to Video Studio or YouTube in SocialMate and pick a time for each.' }],
    related: [{ href: '/for/mechanics', label: 'SocialMate for mechanics' }, { href: '/for/auto-detailers', label: 'SocialMate for auto detailers' }, SMB],
  }),
  local({
    slug: 'djs', noun: 'DJs', one: 'a DJ', eyebrow: 'For DJs',
    h1: 'Promote every gig and mix without living on your phone',
    posts: 'upcoming gigs, new mixes, booking openings and event recaps', video: 'short set clips',
    features: [
      { icon: 'calendar', title: 'Every gig, announced', body: 'A post a week before, the day before and the night of, all written at once.' },
      { icon: 'send', title: 'Set clips to TikTok and YouTube', body: 'A 30-second drop from last weekend, scheduled for midweek.' },
      { icon: 'users', title: 'Your crowd\'s group chat', body: 'Post gigs to a Discord server or Telegram channel your fans follow.' },
      SEASON('booking openings for weddings, parties and the holiday season'),
    ],
    notThis: 'SocialMate does not sell tickets or host mixes.',
    faq: [{ q: 'Can I post the same gig reminder on several platforms?', a: 'Yes. Write it once, pick the platforms, and it goes to each at the time you set.' }],
    related: [{ href: '/for/musicians', label: 'SocialMate for musicians' }, { href: '/for/wedding-vendors', label: 'SocialMate for wedding vendors' }, { href: '/for/event-organizers', label: 'SocialMate for event organizers' }],
  }),
]

/**
 * Creator audience pages (Dec 14, 2026), built the same way as the local ones:
 * the shared facts once, each niche's own headline, post ideas and question.
 */
type Niche = {
  slug: string
  noun: string
  eyebrow: string
  h1: string
  /** What they post, for the answer and description. */
  posts: string
  features: { icon: FeatureIcon; title: string; body: string }[]
  faq: { q: string; a: string }[]
  related: { href: string; label: string }[]
}

function creator(o: Niche): Audience {
  return {
    slug: o.slug,
    title: `Free Social Media Scheduler for ${o.noun}`,
    description: `Schedule ${o.posts} to TikTok, YouTube, Bluesky, LinkedIn and more. Free plan; X needs Pro.`,
    eyebrow: o.eyebrow,
    h1: o.h1,
    answer: `SocialMate lets ${o.noun.toLowerCase()} plan a week of content in one sitting: ${o.posts}, scheduled to TikTok, YouTube, Bluesky, X, Mastodon, Discord, Telegram and LinkedIn. TikTok and YouTube are free on every plan. The free plan covers 250 posts a month; X needs Pro.`,
    features: o.features,
    steps: [
      'Create a free SocialMate account.',
      'Connect TikTok, YouTube and the other platforms you post to.',
      'Upload videos in Video Studio or Compose, write captions and pick times.',
      'Check the Calendar to see your week across every platform.',
    ],
    limits: [
      'Instagram and Facebook are not available yet. They need Meta\'s app review, which SocialMate has not passed.',
      'YouTube uploads are limited to 3 a day and 30 a month. Free TikTok scheduling covers 20 videos a month; a $1.99 pack adds 20 more.',
      'Posting to X needs the Pro plan.',
    ],
    faq: [
      { q: `Is there a free scheduler for ${o.noun.toLowerCase()}?`, a: 'Yes. SocialMate\'s free plan schedules up to 250 posts a month to Bluesky, Discord, Telegram, Mastodon and LinkedIn, plus TikTok videos and YouTube uploads. X needs Pro, $8 a month.' },
      ...o.faq,
      { q: 'Does it post to Instagram Reels?', a: 'Not yet. Instagram needs Meta\'s app review, which SocialMate has not passed.' },
    ],
    related: o.related,
  }
}

const TT = { href: '/for/tiktok-creators', label: 'Schedule TikToks free' }
const YT = { href: '/for/youtubers', label: 'SocialMate for YouTubers' }
const CC = { href: '/for/content-creators', label: 'SocialMate for content creators' }
const ONE_UPLOAD: { icon: FeatureIcon; title: string; body: string } = { icon: 'send', title: 'One video, TikTok and YouTube', body: 'Schedule the same vertical clip to TikTok and as a YouTube Short, each at its own time.' }
const BATCH: { icon: FeatureIcon; title: string; body: string } = { icon: 'calendar', title: 'Batch a week in one sitting', body: 'Film on one day, then schedule the clips across the week so you post daily without being online daily.' }

const CREATOR_AUDIENCES: Audience[] = [
  creator({
    slug: 'gaming-creators', noun: 'Gaming Creators', eyebrow: 'For gaming creators',
    h1: 'Post your clips every day without leaving the game',
    posts: 'gameplay clips, stream announcements, highlights and patch takes',
    features: [ONE_UPLOAD, { icon: 'calendar', title: 'Stream schedule posts', body: 'Post your week\'s stream times to Bluesky, X, Discord and Telegram, written once.' }, { icon: 'users', title: 'Your Discord server', body: 'Schedule updates and clip drops to your community\'s server.' }, BATCH],
    faq: [{ q: 'Can I schedule gaming clips to TikTok and YouTube Shorts?', a: 'Yes. Upload a vertical clip and pick a time for each. Clips under three minutes post to YouTube as Shorts.' }],
    related: [{ href: '/for/streamers', label: 'SocialMate for streamers' }, { href: '/for/clippers', label: 'SocialMate for clippers' }, TT],
  }),
  creator({
    slug: 'beauty-creators', noun: 'Beauty Creators', eyebrow: 'For beauty and makeup creators',
    h1: 'Post your looks on schedule, not mid-glam',
    posts: 'tutorials, get-ready-with-me videos, product reviews and looks',
    features: [ONE_UPLOAD, BATCH, { icon: 'image', title: 'Looks as photo posts', body: 'Post finished looks with photos to Bluesky, X and Mastodon.' }, { icon: 'sparkles', title: 'Captions with AI', body: 'Write a hook or caption with AI credits, 50 a month on the free plan.' }],
    faq: [{ q: 'Do I need to disclose sponsored beauty posts?', a: 'Yes. Mark paid posts as ads, and on TikTok use its branded content toggle, which SocialMate shows when you post.' }],
    related: [{ href: '/for/fashion-creators', label: 'SocialMate for fashion creators' }, { href: '/for/ugc-creators', label: 'SocialMate for UGC creators' }, TT],
  }),
  creator({
    slug: 'fashion-creators', noun: 'Fashion Creators', eyebrow: 'For fashion creators',
    h1: 'Keep the outfits coming, even on the days you do not film',
    posts: 'outfit videos, try-ons, hauls and styling tips',
    features: [ONE_UPLOAD, BATCH, { icon: 'image', title: 'Outfit photos', body: 'Photo posts to Bluesky, X and Mastodon, scheduled with your videos.' }, { icon: 'chart', title: 'Best times', body: 'The usual good hours for each platform, beside when your own posts go out.' }],
    faq: [{ q: 'How often should a fashion creator post?', a: 'Many post daily on TikTok. Filming several outfits in one session and scheduling them makes that possible.' }],
    related: [{ href: '/for/beauty-creators', label: 'SocialMate for beauty creators' }, { href: '/for/ugc-creators', label: 'SocialMate for UGC creators' }, TT],
  }),
  creator({
    slug: 'travel-creators', noun: 'Travel Creators', eyebrow: 'For travel creators',
    h1: 'Keep posting from home after the trip ends',
    posts: 'destination clips, itineraries, tips and trip recaps',
    features: [{ icon: 'calendar', title: 'One trip, weeks of posts', body: 'Edit the footage when you are back and space it out over the weeks after.' }, ONE_UPLOAD, { icon: 'globe', title: 'Your time zone, not theirs', body: 'Schedule for your audience\'s evening wherever you are.' }, { icon: 'thread', title: 'Itinerary threads', body: 'Post a day-by-day itinerary as a Bluesky or X thread.' }],
    faq: [{ q: 'Can I schedule posts while traveling?', a: 'Yes. Schedule before you go, or from your phone on the road. Posts go out at the times you set wherever you are.' }],
    related: [{ href: '/for/video-creators', label: 'SocialMate for video creators' }, YT, TT],
  }),
  creator({
    slug: 'food-creators', noun: 'Food Creators', eyebrow: 'For food and recipe creators',
    h1: 'Cook once, post all week',
    posts: 'recipe videos, cooking clips, restaurant reviews and meal ideas',
    features: [BATCH, ONE_UPLOAD, { icon: 'thread', title: 'Recipes as threads', body: 'Post the ingredients and steps as a Bluesky or X thread alongside the video.' }, { icon: 'users', title: 'A recipe channel', body: 'Send each new recipe to a Telegram channel your followers join.' }],
    faq: [{ q: 'What time should food creators post?', a: 'Late afternoon, when people decide what to cook, works for many. SocialMate shows which times worked for your own posts.' }],
    related: [{ href: '/for/restaurants', label: 'SocialMate for restaurants' }, { href: '/for/bakeries', label: 'SocialMate for bakeries' }, TT],
  }),
  creator({
    slug: 'parenting-creators', noun: 'Parenting Creators', eyebrow: 'For parenting and family creators',
    h1: 'Post on nap-time energy, not all day',
    posts: 'family moments, parenting tips, product picks and routines',
    features: [{ icon: 'calendar', title: 'Write it during nap time', body: 'Schedule the week in one quiet hour and let it post itself.' }, ONE_UPLOAD, { icon: 'users', title: 'A partner can help', body: 'The free plan has 2 seats.' }, { icon: 'sparkles', title: 'Captions with AI', body: 'Turn a quick note into a caption with AI credits.' }],
    faq: [{ q: 'Should I show my kids\' faces?', a: 'That is your call, and many parenting creators choose not to. Plan what you share before you post it.' }],
    related: [CC, { href: '/for/ugc-creators', label: 'SocialMate for UGC creators' }, TT],
  }),
  creator({
    slug: 'book-creators', noun: 'Book Creators', eyebrow: 'For BookTok and book reviewers',
    h1: 'Share every book you finish, on a schedule',
    posts: 'reviews, monthly wrap-ups, recommendations and reading vlogs',
    features: [ONE_UPLOAD, { icon: 'thread', title: 'Reviews as threads', body: 'Longer reviews post as threads on Bluesky and X.' }, { icon: 'users', title: 'A book club server', body: 'Schedule discussion prompts to your Discord server.' }, BATCH],
    faq: [{ q: 'Can I schedule monthly wrap-up posts?', a: 'Yes. Write them ahead and pick the first of the month, or any time you choose.' }],
    related: [{ href: '/for/authors', label: 'SocialMate for authors' }, { href: '/for/bloggers', label: 'SocialMate for bloggers' }, TT],
  }),
  creator({
    slug: 'faith-creators', noun: 'Faith Creators', eyebrow: 'For faith creators',
    h1: 'Post a daily verse or reflection, written a week ahead',
    posts: 'daily verses, devotionals, sermon clips and reflections',
    features: [{ icon: 'calendar', title: 'A daily verse, every day', body: 'Write a week or a month of verses and give each its morning.' }, ONE_UPLOAD, { icon: 'users', title: 'Telegram and Discord', body: 'Send each devotional to a channel or server your community follows.' }, { icon: 'repeat', title: 'Upload a month at once', body: 'Import a CSV of posts on the Bulk tab.' }],
    faq: [{ q: 'Can I schedule a month of daily verses at once?', a: 'Yes. Upload them as a CSV on the Bulk tab, each with its date and time.' }],
    related: [{ href: '/for/churches', label: 'SocialMate for churches' }, { href: '/for/telegram-channels', label: 'Schedule Telegram posts' }, TT],
  }),
  creator({
    slug: 'comedy-creators', noun: 'Comedy Creators', eyebrow: 'For comedians and sketch creators',
    h1: 'Keep the bits coming on a schedule',
    posts: 'sketches, stand-up clips, show dates and jokes',
    features: [ONE_UPLOAD, { icon: 'calendar', title: 'Show dates', body: 'Announce shows a week ahead, the day before and the night of.' }, { icon: 'reply', title: 'Text jokes too', body: 'Schedule one-liners to Bluesky, X and Mastodon.' }, BATCH],
    faq: [{ q: 'Can I promote my stand-up shows?', a: 'Yes. Schedule the announcement and reminders, and campaign mode can rotate them until the show date.' }],
    related: [{ href: '/for/event-organizers', label: 'SocialMate for event organizers' }, CC, TT],
  }),
  creator({
    slug: 'tech-reviewers', noun: 'Tech Reviewers', eyebrow: 'For tech reviewers',
    h1: 'Spread one review across every platform',
    posts: 'reviews, unboxings, quick takes and setup tours',
    features: [ONE_UPLOAD, { icon: 'thread', title: 'Spec threads', body: 'Post the key specs and your verdict as a thread on Bluesky and X.' }, { icon: 'globe', title: 'LinkedIn for industry takes', body: 'Post longer opinions where the industry reads.' }, BATCH],
    faq: [{ q: 'Can I upload full YouTube reviews?', a: 'Yes, MP4 or MOV up to 50 MB, with title, visibility and the made-for-kids choice. 3 uploads a day and 30 a month.' }],
    related: [YT, { href: '/for/video-creators', label: 'SocialMate for video creators' }, TT],
  }),
  creator({
    slug: 'diy-creators', noun: 'DIY Creators', eyebrow: 'For DIY, craft and maker creators',
    h1: 'Turn one project into a week of posts',
    posts: 'project builds, how-tos, before and afters and finished pieces',
    features: [{ icon: 'calendar', title: 'One project, many posts', body: 'Post the start, the middle and the reveal on different days.' }, ONE_UPLOAD, { icon: 'image', title: 'Progress photos', body: 'Photo posts to Bluesky, X and Mastodon between videos.' }, { icon: 'store', title: 'Sell what you make', body: 'Point posts at your Etsy or Shopify shop.' }],
    faq: [{ q: 'Can I post the same project to TikTok and YouTube?', a: 'Yes. Schedule the clip to each at its own time.' }],
    related: [{ href: '/for/etsy-sellers', label: 'SocialMate for Etsy sellers' }, { href: '/for/artists', label: 'SocialMate for artists' }, TT],
  }),
  creator({
    slug: 'pet-creators', noun: 'Pet Creators', eyebrow: 'For pet accounts',
    h1: 'Your pet posts every day, you post once a week',
    posts: 'pet clips, photos, daily routines and funny moments',
    features: [BATCH, ONE_UPLOAD, { icon: 'image', title: 'Photo days', body: 'Photo posts to Bluesky, X and Mastodon between videos.' }, { icon: 'chart', title: 'Best times', body: 'The usual good hours for each platform, beside when your own posts go out.' }],
    faq: [{ q: 'How do pet accounts post daily?', a: 'They film when the moment happens and schedule the clips across the week.' }],
    related: [{ href: '/for/pet-groomers', label: 'SocialMate for pet groomers' }, CC, TT],
  }),
]

export const AUDIENCES: Audience[] = [...BASE_AUDIENCES, ...LOCAL_AUDIENCES, ...CREATOR_AUDIENCES]

export function audienceFor(slug: string): Audience | undefined {
  return AUDIENCES.find(a => a.slug === slug)
}

// ── The /for hub ─────────────────────────────────────────────────────────────
// Every audience page in one place, grouped, so crawlers and people can reach
// all of them from one link. The hand-built pages live in app/for/<slug>/;
// scripts/test-audiences.mjs fails if a folder is missing from this list.

export type AudienceGroup = 'Creators' | 'Streaming and video' | 'Writers' | 'Communities' | 'Businesses and teams' | 'Fan platforms'

export const AUDIENCE_GROUP_ORDER: AudienceGroup[] = ['Creators', 'Streaming and video', 'Fan platforms', 'Writers', 'Communities', 'Businesses and teams']

export const HANDBUILT_AUDIENCES: { slug: string; label: string; group: AudienceGroup }[] = [
  { slug: 'content-creators',  label: 'Content creators',             group: 'Creators' },
  { slug: 'musicians',         label: 'Musicians and artists',        group: 'Creators' },
  { slug: 'podcasters',        label: 'Podcasters',                   group: 'Creators' },
  { slug: 'fitness-coaches',   label: 'Fitness coaches',              group: 'Creators' },
  { slug: 'linkedin-creators', label: 'LinkedIn creators',            group: 'Creators' },
  { slug: 'tiktok-creators',   label: 'TikTok creators',              group: 'Streaming and video' },
  { slug: 'streamers',         label: 'Streamers',                    group: 'Streaming and video' },
  { slug: 'video-creators',    label: 'Video creators',               group: 'Streaming and video' },
  { slug: 'bloggers',          label: 'Bloggers',                     group: 'Writers' },
  { slug: 'nonprofits',        label: 'Nonprofits',                   group: 'Communities' },
  { slug: 'agencies',          label: 'Agencies',                     group: 'Businesses and teams' },
  { slug: 'small-business',    label: 'Small businesses',             group: 'Businesses and teams' },
  { slug: 'coaches',           label: 'Coaches and consultants',      group: 'Businesses and teams' },
  { slug: 'real-estate',       label: 'Real estate agents',           group: 'Businesses and teams' },
  { slug: 'restaurants',       label: 'Restaurants',                  group: 'Businesses and teams' },
]

/** Group for each page in AUDIENCES. */
export const AUDIENCE_GROUPS: Record<string, AudienceGroup> = {
  'discord-communities': 'Communities',
  'telegram-channels': 'Communities',
  'telegram-and-discord': 'Communities',
  'bluesky-creators': 'Creators',
  'mastodon-users': 'Communities',
  'shopify-stores': 'Businesses and teams',
  'indie-hackers': 'Businesses and teams',
  'onlyfans-creators': 'Fan platforms',
  'patreon-creators': 'Fan platforms',
  'clippers': 'Streaming and video',
  'vtubers': 'Streaming and video',
  'fansly-creators': 'Fan platforms',
  'fanvue-creators': 'Fan platforms',
  'ko-fi-creators': 'Fan platforms',
  'cosplayers': 'Creators',
  'virtual-assistants': 'Businesses and teams',
  'artists': 'Creators',
  'authors': 'Writers',
  'newsletter-writers': 'Writers',
  'open-source-maintainers': 'Communities',
  'educators': 'Communities',
  'event-organizers': 'Communities',
  'journalists': 'Writers',
  'game-developers': 'Creators',
  'youtubers': 'Streaming and video',
  'youtube-shorts': 'Streaming and video',
  'faceless-creators': 'Streaming and video',
  'ugc-creators': 'Creators',
  'affiliate-marketers': 'Businesses and teams',
  'course-creators': 'Businesses and teams',
  'linkedin-ghostwriters': 'Writers',
  'esports-teams': 'Communities',
  'buy-me-a-coffee-creators': 'Fan platforms',
  'churches': 'Communities',
  'photographers': 'Creators',
  'salons-and-barbers': 'Businesses and teams',
  'home-services': 'Businesses and teams',
  'etsy-sellers': 'Businesses and teams',
  'mechanics': 'Businesses and teams',
  'auto-detailers': 'Businesses and teams',
  'food-trucks': 'Businesses and teams',
  'tattoo-artists': 'Businesses and teams',
  'pet-groomers': 'Businesses and teams',
  'plumbers': 'Businesses and teams',
  'electricians': 'Businesses and teams',
  'hvac': 'Businesses and teams',
  'landscapers': 'Businesses and teams',
  'cleaning-services': 'Businesses and teams',
  'dentists': 'Businesses and teams',
  'chiropractors': 'Businesses and teams',
  'gyms': 'Businesses and teams',
  'yoga-studios': 'Businesses and teams',
  'wedding-vendors': 'Businesses and teams',
  'florists': 'Businesses and teams',
  'bakeries': 'Businesses and teams',
  'coffee-shops': 'Businesses and teams',
  'breweries': 'Businesses and teams',
  'daycares': 'Businesses and teams',
  'lawyers': 'Businesses and teams',
  'accountants': 'Businesses and teams',
  'insurance-agents': 'Businesses and teams',
  'car-dealerships': 'Businesses and teams',
  'djs': 'Businesses and teams',
  'gaming-creators': 'Creators',
  'beauty-creators': 'Creators',
  'fashion-creators': 'Creators',
  'travel-creators': 'Creators',
  'food-creators': 'Creators',
  'parenting-creators': 'Creators',
  'book-creators': 'Creators',
  'faith-creators': 'Creators',
  'comedy-creators': 'Creators',
  'tech-reviewers': 'Creators',
  'diy-creators': 'Creators',
  'pet-creators': 'Creators',
}

/** "For indie game developers" -> "Indie game developers". */
export function audienceLabel(a: Audience): string {
  const t = a.eyebrow.replace(/^For\s+/i, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function audienceHub(): { group: AudienceGroup; pages: { href: string; label: string }[] }[] {
  const all = [
    ...HANDBUILT_AUDIENCES.map(h => ({ href: `/for/${h.slug}`, label: h.label, group: h.group })),
    ...AUDIENCES.map(a => ({ href: `/for/${a.slug}`, label: audienceLabel(a), group: AUDIENCE_GROUPS[a.slug] ?? 'Creators' })),
  ]
  return AUDIENCE_GROUP_ORDER.map(group => ({
    group,
    pages: all.filter(p => p.group === group).map(({ href, label }) => ({ href, label })).sort((a, b) => a.label.localeCompare(b.label)),
  })).filter(g => g.pages.length > 0)
}
