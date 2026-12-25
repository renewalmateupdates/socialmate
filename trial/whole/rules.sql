-- Who may read and change what, from this repo's own SQL files. A table none of them covers gets
-- "own rows only". The live database's rules are not copied here, and don't change in a move.
SET client_min_messages = warning;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
ALTER TABLE public."admin_promo_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_conversions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_payouts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_promo_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_summary" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliate_tax_forms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."affiliates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."agent_email_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ai_scan_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."beta_testers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."bio_link_clicks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."bio_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."blog_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."caption_agent_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."client_report_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."clip_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."community_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."community_replies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."competitor_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."competitor_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."competitors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."connected_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."coupon_redemptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."coupons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."creator_fan_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."creator_monetization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."creator_paywalled_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."creator_post_unlocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."creator_tips" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."curated_listings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."delivery_checks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."discord_automations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."discord_role_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."discord_welcome_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."empire_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_cloud_runners" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_copilots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_doctrines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_leaderboard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_pdt_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_trades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_trailing_stops" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_truth_strategy_stats" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_truth_trades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enki_waitlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."enterprise_inquiries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."feature_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."gils_guide_subscribers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."guide_waitlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."hashtag_collections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."hermes_campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."hermes_discover_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."hermes_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."hermes_prospects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inbox_agent_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inbox_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inbox_reply_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."invite_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."iris_dispatches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."link_in_bio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."live_alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."media_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."media_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."merch_waitlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."monetize_waitlist" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."newsletter_sends" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."newsletter_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."platform_account_registry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."post_destinations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."post_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."processed_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."rate_limit_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."referral_conversions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."referrals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."repurpose_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."roadmap_votes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."schedule_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."shop_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."short_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."sm_give_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_credit_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_identity_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_master_docs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_project_memory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_voice_feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."soma_weekly_ingestion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."stax_daily_stats" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."studio_stax_quarter_counts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."studio_stax_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."team_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tiktok_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."trend_scout_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."trend_scout_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."usage_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_achievements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_survey_responses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."user_webhooks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."workspace_activity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."workspace_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."workspaces" ENABLE ROW LEVEL SECURITY;

create policy "Public can read blog posts" on blog_posts for select using (true);
create policy "Users manage own push subscriptions" on public.push_subscriptions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Public read feature flags" on public.feature_flags for select using (true);
create policy "Users can read own media" on media_items for select using (auth.uid() = user_id);
create policy "Users can insert own media" on media_items for insert with check (auth.uid() = user_id);
create policy "Users can delete own media" on media_items for delete using (auth.uid() = user_id);
create policy "Users manage own clip connections" on clip_connections for all using (auth.uid() = user_id);
create policy "Users insert own feedback" on feedback for insert with check (auth.uid() = user_id);
create policy "Users read own feedback" on feedback for select using (auth.uid() = user_id);
CREATE POLICY "Users manage own hashtag collections" ON hashtag_collections FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
create policy "Users can view own enki profile" on enki_profiles for select using (auth.uid() = user_id);
create policy "Users can update own enki profile" on enki_profiles for update using (auth.uid() = user_id);
create policy "Users can insert own enki profile" on enki_profiles for insert with check (auth.uid() = user_id);
create policy "Users can manage own doctrines" on enki_doctrines for all using (auth.uid() = user_id);
create policy "Public can view public doctrines" on enki_doctrines for select using (is_public = true);
create policy "Users can view own trades" on enki_trades for select using (auth.uid() = user_id);
create policy "Users can insert own trades" on enki_trades for insert with check (auth.uid() = user_id);
create policy "Users can view own snapshots" on enki_snapshots for select using (auth.uid() = user_id);
create policy "Users can insert own snapshots" on enki_snapshots for insert with check (auth.uid() = user_id);
create policy "Public can view visible leaderboard entries" on enki_leaderboard for select using (is_visible = true);
create policy "Users can update own leaderboard entry" on enki_leaderboard for all using (auth.uid() = user_id);
create policy "Users can manage own PDT records" on enki_pdt_records for all using (auth.uid() = user_id);
create policy "Users can manage own trailing stops" on enki_trailing_stops for all using (auth.uid() = user_id);
create policy "Users can manage own enki notifications" on enki_notifications for all using (auth.uid() = user_id);
create policy "Users can view own cloud runner" on enki_cloud_runners for select using (auth.uid() = user_id);
create policy "Users can view own empire events" on empire_events for select using (auth.uid() = user_id);
CREATE POLICY "public insert waitlist" ON enki_waitlist FOR INSERT WITH CHECK (true);
CREATE POLICY "Users see own truth trades" ON enki_truth_trades FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role manages truth trades" ON enki_truth_trades FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Users see own truth stats" ON enki_truth_strategy_stats FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role manages truth stats" ON enki_truth_strategy_stats FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role manages coupons" ON coupons FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role manages coupon_redemptions" ON coupon_redemptions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role manages sm_give_allocations" ON sm_give_allocations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role manages merch_waitlist" ON merch_waitlist FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "users_read_own" ON platform_account_registry FOR SELECT USING (connected_to_user = auth.uid());
CREATE POLICY "admin_all" ON platform_account_registry FOR ALL USING ( auth.jwt() ->> 'email' = 'socialmatehq@gmail.com' );
CREATE POLICY "Users manage own welcome configs" ON discord_welcome_configs FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own role configs" ON discord_role_configs FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "users_own" ON discord_automations FOR ALL USING (user_id = auth.uid());
CREATE POLICY "service_role_only" ON gils_guide_subscribers USING (false) WITH CHECK (false);
CREATE POLICY "Users manage own push subs" ON push_subscriptions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users access own soma_identity_profiles" ON soma_identity_profiles FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users access own soma_weekly_ingestion" ON soma_weekly_ingestion FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users access own soma_credit_ledger" ON soma_credit_ledger FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users see own clicks" ON bio_link_clicks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone can insert" ON bio_link_clicks FOR INSERT WITH CHECK (true);
CREATE POLICY "Workspace members see activity" ON workspace_activity FOR SELECT USING ( workspace_id IN ( SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid() ) OR workspace_id IN ( SELECT id FROM workspaces WHERE owner_id = auth.uid() ) );
CREATE POLICY "Service role inserts activity" ON workspace_activity FOR INSERT WITH CHECK (true);
CREATE POLICY "Users manage own short links" ON short_links FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own schedule templates" ON schedule_templates FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users see own email drafts" ON agent_email_drafts FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own newsletter settings" ON newsletter_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users see own newsletter sends" ON newsletter_sends FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own client report settings" ON client_report_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own repurpose settings" ON repurpose_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own caption agent settings" ON caption_agent_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own trend scout settings" ON trend_scout_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users see own trend scout results" ON trend_scout_results FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own inbox agent settings" ON inbox_agent_settings FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own inbox reply drafts" ON inbox_reply_drafts FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Users manage own creator settings" ON creator_monetization FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Public read creator page" ON creator_monetization FOR SELECT USING (page_handle IS NOT NULL AND stripe_onboarding_complete = true);
CREATE POLICY "Creators see own tips" ON creator_tips FOR SELECT USING (workspace_id IN (SELECT id FROM workspaces WHERE owner_id = auth.uid()));
CREATE POLICY "Creators see own fan subscriptions" ON creator_fan_subscriptions FOR SELECT USING (workspace_id IN (SELECT id FROM workspaces WHERE owner_id = auth.uid()));
CREATE POLICY "Owners manage their paywalled posts" ON creator_paywalled_posts FOR ALL USING (workspace_id IN (SELECT id FROM workspaces WHERE owner_id = auth.uid())) WITH CHECK (workspace_id IN (SELECT id FROM workspaces WHERE owner_id = auth.uid()));
CREATE POLICY "Public can read active paywalled posts" ON creator_paywalled_posts FOR SELECT USING (is_active = true);
CREATE POLICY "Owners see their post unlocks" ON creator_post_unlocks FOR SELECT USING (post_id IN ( SELECT id FROM creator_paywalled_posts WHERE workspace_id IN (SELECT id FROM workspaces WHERE owner_id = auth.uid()) ));
CREATE POLICY "Anyone can insert an unlock record" ON creator_post_unlocks FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update unlock status" ON creator_post_unlocks FOR UPDATE USING (true);
CREATE POLICY "Users manage own tiktok posts" ON tiktok_posts FOR ALL USING (user_id = auth.uid());
CREATE POLICY "No public access" ON iris_dispatches FOR ALL USING (false);
CREATE POLICY "Users manage own copilot" ON enki_copilots FOR ALL USING (auth.uid() = owner_user_id);
CREATE POLICY "Copilot can read their row" ON enki_copilots FOR SELECT USING (auth.uid() = copilot_user_id);
CREATE POLICY "Users manage own webhooks" ON user_webhooks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own usage events" ON usage_events FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own usage events" ON usage_events FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own discord automations" ON discord_automations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Applicant reads own listing" ON curated_listings FOR SELECT TO authenticated USING (lower(applicant_email) = lower(auth.jwt() ->> 'email'));
CREATE POLICY "Users read their own referral rows" ON referral_conversions FOR SELECT TO authenticated USING (affiliate_user_id = auth.uid() OR referred_user_id = auth.uid());
CREATE POLICY "Anyone reads blog posts" ON blog_posts FOR SELECT USING (true);
CREATE POLICY "Users manage their own campaigns" ON campaigns FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own live alerts" ON live_alerts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "own rows" ON public."affiliate_profiles" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."affiliates" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."ai_scan_results" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."bio_pages" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."community_posts" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."community_replies" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."competitor_accounts" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."competitor_posts" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."competitors" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."connected_accounts" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."delivery_checks" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."hermes_campaigns" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."hermes_discover_runs" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."hermes_messages" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."hermes_prospects" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."inbox_messages" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."invite_tokens" FOR ALL TO authenticated USING ("owner_id" = auth.uid()) WITH CHECK ("owner_id" = auth.uid());
CREATE POLICY "own rows" ON public."link_in_bio" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."media_files" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."notifications" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."post_destinations" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."post_templates" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."posts" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."processed_events" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."profiles" FOR ALL TO authenticated USING ("id" = auth.uid()) WITH CHECK ("id" = auth.uid());
CREATE POLICY "own rows" ON public."rate_limit_counters" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."roadmap_votes" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."soma_master_docs" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."soma_project_memory" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."soma_projects" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."soma_voice_feedback" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."team_members" FOR ALL TO authenticated USING ("owner_id" = auth.uid()) WITH CHECK ("owner_id" = auth.uid());
CREATE POLICY "own rows" ON public."user_achievements" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."user_settings" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."user_survey_responses" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."workspace_members" FOR ALL TO authenticated USING ("user_id" = auth.uid()) WITH CHECK ("user_id" = auth.uid());
CREATE POLICY "own rows" ON public."workspaces" FOR ALL TO authenticated USING ("owner_id" = auth.uid()) WITH CHECK ("owner_id" = auth.uid());

CREATE OR REPLACE FUNCTION public.deduct_ai_credits(
  p_user_id uuid,
  p_cost    integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_monthly_raw integer;
  v_monthly     integer;
  v_earned      integer;
  v_paid        integer;
  v_legacy      integer;
  v_pref        text;
  v_total       integer;
  v_remaining   integer;
  v_m_take      integer := 0;
  v_e_take      integer := 0;
  v_p_take      integer := 0;
BEGIN
  -- Lock the row so concurrent deductions serialize (kills the double-spend race).
  SELECT monthly_credits_remaining,
         COALESCE(monthly_credits_remaining, ai_credits_remaining, 0),
         COALESCE(earned_credits, 0),
         COALESCE(paid_credits, 0),
         COALESCE(ai_credits_remaining, 0),
         COALESCE(credit_source_preference, 'monthly_first')
    INTO v_monthly_raw, v_monthly, v_earned, v_paid, v_legacy, v_pref
    FROM user_settings
   WHERE user_id = p_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_settings', 'total', 0);
  END IF;

  v_total := v_monthly + v_earned + v_paid;
  IF v_total < p_cost THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient', 'total', v_total);
  END IF;

  v_remaining := p_cost;
  IF v_pref = 'earned_first' THEN
    v_e_take := LEAST(v_remaining, v_earned);  v_remaining := v_remaining - v_e_take;
    v_m_take := LEAST(v_remaining, v_monthly); v_remaining := v_remaining - v_m_take;
    v_p_take := LEAST(v_remaining, v_paid);    v_remaining := v_remaining - v_p_take;
  ELSIF v_pref = 'paid_first' THEN
    v_p_take := LEAST(v_remaining, v_paid);    v_remaining := v_remaining - v_p_take;
    v_m_take := LEAST(v_remaining, v_monthly); v_remaining := v_remaining - v_m_take;
    v_e_take := LEAST(v_remaining, v_earned);  v_remaining := v_remaining - v_e_take;
  ELSE -- monthly_first (default)
    v_m_take := LEAST(v_remaining, v_monthly); v_remaining := v_remaining - v_m_take;
    v_e_take := LEAST(v_remaining, v_earned);  v_remaining := v_remaining - v_e_take;
    v_p_take := LEAST(v_remaining, v_paid);    v_remaining := v_remaining - v_p_take;
  END IF;

  UPDATE user_settings
     SET ai_credits_remaining      = GREATEST(0, v_legacy - p_cost),
         monthly_credits_remaining = CASE WHEN v_monthly_raw IS NOT NULL
                                          THEN v_monthly - v_m_take
                                          ELSE monthly_credits_remaining END,
         earned_credits            = v_earned - v_e_take,
         paid_credits              = v_paid - v_p_take
   WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'monthly_deduct', v_m_take,
    'earned_deduct',  v_e_take,
    'paid_deduct',    v_p_take,
    'new_monthly',    v_monthly - v_m_take,
    'new_earned',     v_earned - v_e_take,
    'new_paid',       v_paid - v_p_take,
    'new_total',      v_total - p_cost
  );
END;
$$;

-- Add credits back (used when the AI call fails after a successful deduction).
CREATE OR REPLACE FUNCTION public.refund_ai_credits(
  p_user_id uuid,
  p_monthly integer,
  p_earned  integer,
  p_paid    integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  UPDATE user_settings
     SET ai_credits_remaining      = COALESCE(ai_credits_remaining, 0) + p_monthly + p_earned + p_paid,
         monthly_credits_remaining = CASE WHEN monthly_credits_remaining IS NOT NULL
                                          THEN monthly_credits_remaining + p_monthly
                                          ELSE monthly_credits_remaining END,
         earned_credits            = COALESCE(earned_credits, 0) + p_earned,
         paid_credits              = COALESCE(paid_credits, 0) + p_paid
   WHERE user_id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.deduct_ai_credits(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_credits(uuid, integer, integer, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.increment_short_link_clicks(p_slug text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE short_links
     SET clicks = clicks + 1
   WHERE slug = p_slug
  RETURNING original_url;
$$;

REVOKE ALL ON FUNCTION public.increment_short_link_clicks(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_short_link_clicks(text) TO service_role;


CREATE OR REPLACE FUNCTION public.increment_login_count(p_user_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ UPDATE user_settings SET login_count = coalesce(login_count, 0) + 1 WHERE user_id = p_user_id $$;
CREATE OR REPLACE FUNCTION public.increment_coupon_redemptions(coupon_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ UPDATE coupons SET current_redemptions = coalesce(current_redemptions, 0) + 1 WHERE id = coupon_id $$;
REVOKE ALL ON FUNCTION public.increment_login_count(uuid), public.increment_coupon_redemptions(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_login_count(uuid), public.increment_coupon_redemptions(uuid) TO service_role;

INSERT INTO storage.buckets (id, name, public) VALUES ('media', 'media', true), ('affiliate-tax-docs', 'affiliate-tax-docs', false) ON CONFLICT DO NOTHING;
CREATE POLICY "own files in" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own files out" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);
