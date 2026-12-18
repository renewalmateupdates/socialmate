import { inngest } from '@/lib/inngest'
import { stripe } from '@/lib/stripe'
import { endPassRenewal, PASS_SEARCH_QUERY } from '@/lib/pro-pass'

// Daily backstop for the one-month Pro pass (lib/pro-pass.ts): any pass still
// set to renew has renewal turned off. A pass renews after 30 days, so a
// daily sweep always runs well before that. One step a day.
export const endProPassRenewals = inngest.createFunction(
  { id: 'end-pro-pass-renewals', name: 'End Pro pass renewals', retries: 2 },
  { cron: '30 7 * * *' },
  async ({ step }) => {
    return step.run('sweep-passes', async () => {
      let ended = 0, seen = 0
      for await (const sub of stripe.subscriptions.search({ query: PASS_SEARCH_QUERY, limit: 100 })) {
        seen++
        if ((await endPassRenewal(stripe, sub)) === 'ended') ended++
      }
      if (ended) console.warn(`[pro-pass] sweep turned off renewal on ${ended} pass(es) the dashboard missed`)
      return { seen, ended }
    })
  },
)
