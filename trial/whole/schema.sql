SET client_min_messages = warning;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public."link_in_bio" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "slug" text NOT NULL,
  "title" text,
  "bio" text,
  "avatar_url" text,
  "background" text DEFAULT 'white',
  "button_style" text DEFAULT 'rounded',
  "links" jsonb,
  "socials" jsonb,
  "published" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."workspaces" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "name" text NOT NULL,
  "client_name" text,
  "slug" text,
  "logo_url" text,
  "is_personal" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "description" text,
  "industry" text,
  "plan" text,
  "website" text,
  "notes" text,
  "default_platforms" text[],
  "soma_credits_monthly" integer DEFAULT 0,
  "soma_credits_used" integer DEFAULT 0,
  "soma_credits_purchased" integer DEFAULT 0,
  "soma_credits_reset_at" timestamptz DEFAULT now(),
  "soma_autopilot_enabled" boolean DEFAULT false,
  "soma_mode" text DEFAULT 'safe',
  "soma_full_send_enabled" boolean DEFAULT false,
  "tiktok_videos_this_month" integer DEFAULT 0,
  "tiktok_booster_credits" integer DEFAULT 0,
  "tiktok_quota_reset_at" date DEFAULT CURRENT_DATE,
  "soma_addon_subscription_id" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."monetize_waitlist" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."stax_daily_stats" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "listing_id" uuid NOT NULL,
  "stat_date" date DEFAULT CURRENT_DATE NOT NULL,
  "views" integer DEFAULT 0 NOT NULL,
  "clicks" integer DEFAULT 0 NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."user_settings" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "display_name" text,
  "username" text,
  "avatar_url" text,
  "timezone" text DEFAULT 'UTC',
  "push_notifications" boolean DEFAULT true,
  "ai_credits_remaining" integer DEFAULT 50,
  "ai_credits_total" integer DEFAULT 50,
  "plan" text DEFAULT 'free',
  "plan_expires_at" timestamptz,
  "referral_code" text,
  "onboarding_completed" boolean DEFAULT false,
  "onboarding_step" integer DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "ai_credits_used" integer DEFAULT 0 NOT NULL,
  "ai_credits_reset_at" timestamptz DEFAULT now(),
  "stripe_customer_id" text,
  "stripe_subscription_id" text,
  "white_label_active" boolean DEFAULT false,
  "white_label_tier" text,
  "white_label_brand_name" text,
  "white_label_logo_url" text,
  "white_label_brand_color" text DEFAULT '#000000',
  "white_label_custom_domain" text,
  "custom_domain_unlocked" boolean DEFAULT false,
  "theme_mode" text DEFAULT 'light',
  "theme_accent" text DEFAULT 'default',
  "welcome_email_sent" boolean DEFAULT false,
  "current_streak" integer DEFAULT 0,
  "longest_streak" integer DEFAULT 0,
  "last_post_date" date,
  "notification_prefs" jsonb,
  "permanent_credits" integer DEFAULT 0 NOT NULL,
  "monthly_credits_remaining" integer DEFAULT 50,
  "monthly_credits_reset_at" timestamptz,
  "credit_source_preference" text DEFAULT 'monthly_first',
  "paid_credits" integer DEFAULT 0,
  "earned_credits" integer DEFAULT 0,
  "first_tour_completed" boolean DEFAULT false,
  "is_admin" boolean DEFAULT false NOT NULL,
  "twitter_booster_balance" integer DEFAULT 0 NOT NULL,
  "brand_voice" jsonb,
  "iris_opt_in" boolean DEFAULT true,
  "white_label_status" text,
  "white_label_requested_at" timestamptz,
  "locale" text DEFAULT 'en',
  "scheduling_window_start" text DEFAULT '09:00',
  "scheduling_window_end" text DEFAULT '21:00',
  "dnd_enabled" boolean DEFAULT false,
  "dnd_start" text DEFAULT '22:00',
  "dnd_end" text DEFAULT '08:00',
  "onboarding_goal" text,
  "white_label_remove_branding" boolean DEFAULT false,
  "signup_source" text,
  "signup_medium" text,
  "signup_campaign" text,
  "signup_referrer" text,
  "login_count" integer DEFAULT 0,
  "last_active" timestamptz,
  "default_platforms" text[],
  "hermes_active" boolean DEFAULT false,
  "hermes_tier" text,
  "hermes_subscription_id" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."creator_tips" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "creator_monetization_id" uuid,
  "amount" integer NOT NULL,
  "message" text,
  "supporter_name" text,
  "supporter_email" text,
  "stripe_payment_intent_id" text,
  "stripe_checkout_session_id" text,
  "status" text DEFAULT 'pending',
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."referrals" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "referral_code" text NOT NULL,
  "status" text DEFAULT 'pending',
  "credits_awarded" integer DEFAULT 0,
  "converted_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_project_memory" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL,
  "workspace_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "topics_covered" jsonb,
  "angles_used" jsonb,
  "running_summary" text,
  "total_posts_generated" integer DEFAULT 0,
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."push_subscriptions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "endpoint" text NOT NULL,
  "p256dh" text NOT NULL,
  "auth_key" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."inbox_agent_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "tone_hint" text DEFAULT '',
  "last_ran_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."hermes_campaigns" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "goal" text,
  "persona_description" text,
  "channels" text[],
  "status" text DEFAULT 'active',
  "sequence_days" integer[],
  "mode" text DEFAULT 'draft',
  "created_at" timestamptz DEFAULT now(),
  "apollo_query" text,
  "auto_discover_enabled" boolean DEFAULT false,
  "prospects_per_run" integer DEFAULT 10,
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_tax_forms" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_id" uuid NOT NULL,
  "form_type" text DEFAULT 'W-9' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "legal_name" text,
  "tax_id_last4" text,
  "address" text,
  "city" text,
  "state" text,
  "zip" text,
  "storage_path" text,
  "submitted_at" timestamptz,
  "reviewed_at" timestamptz,
  "reviewed_by" text,
  "rejection_reason" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_weekly_ingestion" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "week_label" text,
  "raw_input" text,
  "diff_summary" jsonb,
  "extracted_insights" jsonb,
  "generated_posts_count" integer DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  "project_id" uuid,
  "is_diff" boolean DEFAULT false,
  "metadata" jsonb,
  PRIMARY KEY ("id")
);
CREATE TABLE public."usage_events" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "event_type" text NOT NULL,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."empire_events" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "product" text NOT NULL,
  "event_type" text NOT NULL,
  "payload" jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."beta_testers" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."hermes_messages" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "campaign_id" uuid NOT NULL,
  "prospect_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "channel" text NOT NULL,
  "subject" text,
  "body" text NOT NULL,
  "step" integer DEFAULT 0,
  "status" text DEFAULT 'draft',
  "sent_at" timestamptz,
  "error_message" text,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_identity_profiles" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "tone_profile" jsonb,
  "writing_style_rules" jsonb,
  "behavioral_traits" jsonb,
  "voice_examples" text[],
  "interview_completed" boolean DEFAULT false,
  "last_updated" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now(),
  "personality_tier" text DEFAULT 'none',
  "personality_answers" jsonb,
  "personality_summary" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."ai_scan_results" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "tool" text NOT NULL,
  "niche" text,
  "result" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."workspace_members" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "user_id" uuid,
  "role" text DEFAULT 'editor',
  "accepted_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."discord_welcome_configs" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "guild_id" text NOT NULL,
  "channel_id" text NOT NULL,
  "message" text DEFAULT 'Welcome to the server, {{username}}! 🎉' NOT NULL,
  "enabled" boolean DEFAULT true,
  "last_member_id" text,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."short_links" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "slug" text NOT NULL,
  "original_url" text NOT NULL,
  "title" text,
  "clicks" integer DEFAULT 0 NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."platform_account_registry" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "platform" text NOT NULL,
  "platform_account_id" text NOT NULL,
  "connected_to_user" uuid,
  "status" text DEFAULT 'active' NOT NULL,
  "disconnected_at" timestamptz,
  "cooling_until" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."competitor_posts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "competitor_id" uuid,
  "user_id" uuid,
  "platform" text NOT NULL,
  "post_url" text,
  "content" text,
  "posted_at" timestamptz,
  "fetched_at" timestamptz DEFAULT now(),
  "engagement" jsonb,
  PRIMARY KEY ("id")
);
CREATE TABLE public."enterprise_inquiries" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "company" text,
  "team_size" text,
  "message" text,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."creator_post_unlocks" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "post_id" uuid NOT NULL,
  "stripe_session_id" text NOT NULL,
  "buyer_email" text,
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'pending',
  "paid_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_pdt_records" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "symbol" text NOT NULL,
  "traded_at" timestamptz DEFAULT now(),
  "week_start" date NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."coupon_redemptions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "coupon_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "stripe_customer_id" text,
  "stripe_subscription_id" text,
  "redeemed_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."user_achievements" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "achievement_key" text NOT NULL,
  "earned_at" timestamptz DEFAULT now(),
  "credits_awarded" integer DEFAULT 0,
  PRIMARY KEY ("id")
);
CREATE TABLE public."post_templates" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "content" text,
  "platforms" text[],
  "media_urls" text[],
  "hashtags" text[],
  "category" text,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "is_system" boolean DEFAULT false,
  PRIMARY KEY ("id")
);
CREATE TABLE public."feature_flags" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "flag" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "description" text,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "updated_by" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."hermes_discover_runs" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "campaign_id" uuid,
  "source" text DEFAULT 'manual' NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."shop_orders" (
  "shopify_order_id" text NOT NULL,
  "order_name" text,
  "financial_status" text,
  "subtotal_cents" integer DEFAULT 0 NOT NULL,
  "total_cents" integer DEFAULT 0 NOT NULL,
  "currency" text,
  "test" boolean DEFAULT false NOT NULL,
  "cancelled" boolean DEFAULT false NOT NULL,
  "ordered_at" timestamptz NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "source" text DEFAULT 'webhook' NOT NULL,
  PRIMARY KEY ("shopify_order_id")
);
CREATE TABLE public."delivery_checks" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "post_id" uuid NOT NULL,
  "user_id" uuid,
  "platform" text NOT NULL,
  "remote_id" text NOT NULL,
  "result" text NOT NULL,
  "checked_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_master_docs" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid,
  "workspace_id" uuid,
  "user_id" uuid,
  "version" integer DEFAULT 1 NOT NULL,
  "content" text NOT NULL,
  "filename" text,
  "input_method" text DEFAULT 'text' NOT NULL,
  "source_url" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."profiles" (
  "id" uuid NOT NULL,
  "email" text,
  "full_name" text,
  "avatar_url" text,
  "username" text,
  "bio" text,
  "website" text,
  "plan" text DEFAULT 'free',
  "ai_credits" integer DEFAULT 50,
  "referral_code" text,
  "referred_by" uuid,
  "onboarding_completed" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "display_name" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."curated_listings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "name" text NOT NULL,
  "tagline" text NOT NULL,
  "description" text NOT NULL,
  "url" text NOT NULL,
  "logo_url" text,
  "category" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "applicant_name" text NOT NULL,
  "applicant_email" text NOT NULL,
  "mission_statement" text,
  "why_apply" text,
  "admin_notes" text,
  "smgive_donated_cents" integer DEFAULT 0 NOT NULL,
  "consecutive_featured_months" integer DEFAULT 0 NOT NULL,
  "checkout_token" text,
  "checkout_token_expires" timestamptz,
  "chosen_billing_type" text,
  "stripe_payment_intent_id" text,
  "admin_featured" boolean DEFAULT false,
  "admin_featured_note" text,
  "free_until" timestamptz,
  "renewal_date" timestamptz,
  "plan_tier" text DEFAULT 'founding',
  "is_nsfw" boolean DEFAULT false NOT NULL,
  "nsfw_reason" text,
  "featured" boolean DEFAULT false,
  "featured_until" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."blog_posts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL,
  "title" text NOT NULL,
  "excerpt" text,
  "content" text NOT NULL,
  "category" text DEFAULT 'studio-stax',
  "author" text DEFAULT 'SocialMate AI',
  "listing_id" uuid,
  "published_at" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "tags" text[],
  "reading_time_minutes" integer DEFAULT 5,
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_projects" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "name" text NOT NULL,
  "description" text,
  "platforms" text[] NOT NULL,
  "posts_per_day" integer DEFAULT 2 NOT NULL,
  "content_window_days" integer DEFAULT 7 NOT NULL,
  "mode" text DEFAULT 'safe' NOT NULL,
  "auto_collect_enabled" boolean DEFAULT false NOT NULL,
  "auto_collect_url" text,
  "runs_this_month" integer DEFAULT 0 NOT NULL,
  "last_generated_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "platform_schedule" jsonb,
  "paused" boolean DEFAULT false,
  "campaign_theme" text,
  "campaign_start" date,
  "campaign_end" date,
  "include_media" boolean DEFAULT false NOT NULL,
  "include_video_url" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."repurpose_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "formats" jsonb,
  "mode" text DEFAULT 'draft',
  "last_ran_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_summary" (
  "id" uuid,
  "email" text,
  "full_name" text,
  "status" text,
  "commission_rate" numeric,
  "active_referral_count" integer,
  "w9_required" boolean,
  "w9_submitted" boolean,
  "onboarding_completed" boolean,
  "stripe_account_status" text,
  "created_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."rate_limit_counters" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "window_start" timestamptz NOT NULL,
  "count" integer DEFAULT 0,
  PRIMARY KEY ("id")
);
CREATE TABLE public."creator_paywalled_posts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "creator_monetization_id" uuid NOT NULL,
  "title" text NOT NULL,
  "preview" text NOT NULL,
  "content" text NOT NULL,
  "unlock_price_cents" integer,
  "is_active" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."sm_give_allocations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "source" text NOT NULL,
  "gross_cents" integer NOT NULL,
  "give_cents" integer NOT NULL,
  "stripe_session_id" text,
  "user_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_cloud_runners" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "worker_id" text,
  "region" text DEFAULT 'us-east-1',
  "status" text DEFAULT 'provisioning',
  "last_heartbeat" timestamptz,
  "last_trade_at" timestamptz,
  "restart_count" integer DEFAULT 0,
  "provisioned_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."community_replies" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "post_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "content" text NOT NULL,
  "author_name" text,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."bio_link_clicks" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "link_id" uuid NOT NULL,
  "clicked_at" timestamptz DEFAULT now(),
  "referrer" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."posts" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "content" text,
  "media_urls" text[],
  "platforms" text[],
  "status" text DEFAULT 'draft',
  "scheduled_at" timestamptz,
  "published_at" timestamptz,
  "platform_post_ids" jsonb,
  "analytics" jsonb,
  "hashtags" text[],
  "is_template" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "workspace_id" uuid,
  "evergreen" boolean DEFAULT false,
  "approval_status" text,
  "destinations" jsonb,
  "approval_note" text,
  "bluesky_stats" jsonb,
  "mastodon_stats" jsonb,
  "is_recurring" boolean DEFAULT false,
  "recurrence_rule" text,
  "recurrence_end_date" timestamptz,
  "recurrence_parent_id" uuid,
  "rejection_reason" text,
  "submitted_by_email" text,
  "ab_test_id" uuid,
  "ab_variant" text,
  "platform_errors" jsonb,
  "evergreen_last_queued_at" timestamptz,
  "evergreen_queue_count" integer DEFAULT 0,
  "metadata" jsonb,
  "tags" text[],
  "poll_data" jsonb,
  "publish_claimed_at" timestamptz,
  "thread_index" integer,
  "thread_length" integer,
  PRIMARY KEY ("id")
);
CREATE TABLE public."connected_accounts" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "account_name" text,
  "account_id" text,
  "access_token" text,
  "refresh_token" text,
  "profile_image_url" text,
  "is_active" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "workspace_id" uuid,
  "expires_at" timestamptz,
  "scope" text,
  "platform_user_id" text,
  "metadata" jsonb,
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_notifications" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "type" text NOT NULL,
  "title" text,
  "message" text,
  "data" jsonb,
  "is_read" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_doctrines" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "config" jsonb NOT NULL,
  "is_active" boolean DEFAULT true,
  "is_public" boolean DEFAULT false,
  "is_template" boolean DEFAULT false,
  "backtest_result" jsonb,
  "copies_count" integer DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."discord_role_configs" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "guild_id" text NOT NULL,
  "role_id" text NOT NULL,
  "role_name" text,
  "trigger" text DEFAULT 'member_join',
  "enabled" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."hashtag_collections" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "hashtags" text[],
  "platform" text,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "workspace_id" uuid,
  PRIMARY KEY ("id")
);
CREATE TABLE public."creator_monetization" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "stripe_account_id" text,
  "stripe_onboarding_complete" boolean DEFAULT false,
  "page_handle" text,
  "page_title" text,
  "page_bio" text,
  "avatar_url" text,
  "tip_enabled" boolean DEFAULT false,
  "tip_min" integer DEFAULT 100,
  "tip_max" integer DEFAULT 10000,
  "subscription_enabled" boolean DEFAULT false,
  "subscription_price" integer DEFAULT 500,
  "subscription_name" text DEFAULT 'Supporter',
  "subscription_description" text DEFAULT 'Support my work and get access to exclusive content.',
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_profiles" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "email" text NOT NULL,
  "full_name" text,
  "status" text DEFAULT 'pending' NOT NULL,
  "commission_rate" numeric DEFAULT 0.3 NOT NULL,
  "active_referral_count" integer DEFAULT 0 NOT NULL,
  "total_earnings_cents" integer DEFAULT 0 NOT NULL,
  "available_balance_cents" integer DEFAULT 0 NOT NULL,
  "paid_out_cents" integer DEFAULT 0 NOT NULL,
  "lifetime_earnings_cents" integer DEFAULT 0 NOT NULL,
  "stripe_account_id" text,
  "stripe_account_status" text,
  "w9_required" boolean DEFAULT false NOT NULL,
  "w9_submitted" boolean DEFAULT false NOT NULL,
  "w9_submitted_at" timestamptz,
  "w9_withholding_started_at" timestamptz,
  "w9_forfeiture_deadline" timestamptz,
  "w9_funds_forfeited" boolean DEFAULT false NOT NULL,
  "tos_agreed" boolean DEFAULT false NOT NULL,
  "tos_agreed_at" timestamptz,
  "onboarding_completed" boolean DEFAULT false NOT NULL,
  "invited_by" text,
  "invite_token" text,
  "notes" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "yearly_earnings_cents" integer DEFAULT 0 NOT NULL,
  "tour_completed" boolean DEFAULT false NOT NULL,
  "leaderboard_opt_in" boolean DEFAULT false NOT NULL,
  "leaderboard_anonymous" boolean DEFAULT true NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_promo_codes" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_id" uuid NOT NULL,
  "code" text NOT NULL,
  "discount_type" text NOT NULL,
  "discount_value" numeric NOT NULL,
  "duration_months" integer,
  "description" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "times_used" integer DEFAULT 0 NOT NULL,
  "stripe_coupon_id" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "code_template" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."media_files" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "file_name" text NOT NULL,
  "file_path" text NOT NULL,
  "file_url" text NOT NULL,
  "file_type" text,
  "file_size" bigint DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."inbox_messages" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "type" text DEFAULT 'mention',
  "author" text,
  "content" text,
  "post_url" text,
  "external_id" text,
  "read" boolean DEFAULT false,
  "received_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_invites" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "token" text DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text) NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "sent_by" text NOT NULL,
  "sent_at" timestamptz DEFAULT now() NOT NULL,
  "expires_at" timestamptz DEFAULT (now() + '7 days'::interval) NOT NULL,
  "responded_at" timestamptz,
  "affiliate_profile_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."admin_promo_codes" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL,
  "label" text NOT NULL,
  "discount_pct" integer NOT NULL,
  "duration" text NOT NULL,
  "duration_months" integer,
  "max_redemptions" integer,
  "stripe_coupon_id" text,
  "stripe_promo_id" text,
  "note" text,
  "active" boolean DEFAULT true NOT NULL,
  "created_by" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."feedback" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "type" text NOT NULL,
  "message" text NOT NULL,
  "email" text,
  "created_at" timestamptz DEFAULT now(),
  "replied_at" timestamptz,
  "reply_message" text,
  "replied_by" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."tiktok_posts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "workspace_id" uuid,
  "video_storage_path" text,
  "video_url" text,
  "video_size_bytes" bigint,
  "video_duration_seconds" numeric,
  "post_caption" text DEFAULT '',
  "hashtags" text[],
  "caption_overlay" text DEFAULT '',
  "caption_position" text DEFAULT 'bottom',
  "caption_color" text DEFAULT '#ffffff',
  "active_filter" text DEFAULT 'None',
  "sound_id" text,
  "sound_name" text,
  "privacy_level" text DEFAULT 'PUBLIC_TO_EVERYONE' NOT NULL,
  "disable_duet" boolean DEFAULT false,
  "disable_comment" boolean DEFAULT false,
  "disable_stitch" boolean DEFAULT false,
  "scheduled_at" timestamptz,
  "status" text DEFAULT 'draft' NOT NULL,
  "tiktok_post_id" text,
  "tiktok_account_open_id" text,
  "error_message" text,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "brand_content_toggle" boolean DEFAULT false,
  "brand_organic_toggle" boolean DEFAULT false,
  "synced_post_id" uuid,
  "used_pack_video" boolean DEFAULT false NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."caption_agent_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "feed_urls" jsonb,
  "platforms" jsonb,
  "max_per_day" integer DEFAULT 3,
  "tone_hint" text DEFAULT '',
  "mode" text DEFAULT 'draft',
  "last_ran_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."community_posts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "content" text NOT NULL,
  "category" text DEFAULT 'General' NOT NULL,
  "reactions" jsonb NOT NULL,
  "author_name" text,
  "author_handle" text,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_truth_strategy_stats" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "strategy" text NOT NULL,
  "total_trades" integer DEFAULT 0 NOT NULL,
  "wins" integer DEFAULT 0 NOT NULL,
  "losses" integer DEFAULT 0 NOT NULL,
  "win_rate" numeric DEFAULT 0 NOT NULL,
  "gross_win_pct" numeric DEFAULT 0 NOT NULL,
  "gross_loss_pct" numeric DEFAULT 0 NOT NULL,
  "avg_win_pct" numeric DEFAULT 0 NOT NULL,
  "avg_loss_pct" numeric DEFAULT 0 NOT NULL,
  "profit_factor" numeric,
  "total_pnl_pct" numeric DEFAULT 0 NOT NULL,
  "high_conf_trades" integer DEFAULT 0 NOT NULL,
  "high_conf_wins" integer DEFAULT 0 NOT NULL,
  "medium_conf_trades" integer DEFAULT 0 NOT NULL,
  "medium_conf_wins" integer DEFAULT 0 NOT NULL,
  "congress_trades" integer DEFAULT 0 NOT NULL,
  "congress_wins" integer DEFAULT 0 NOT NULL,
  "max_consecutive_losses" integer DEFAULT 0 NOT NULL,
  "current_consecutive_losses" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."campaigns" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "workspace_id" uuid,
  "name" text NOT NULL,
  "status" text DEFAULT 'active' NOT NULL,
  "platforms" text[] NOT NULL,
  "days" smallint[] NOT NULL,
  "times" text[] NOT NULL,
  "timezone" text NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "messages" jsonb NOT NULL,
  "reworded" boolean DEFAULT false NOT NULL,
  "materialized_until" timestamptz,
  "last_note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_payouts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_id" uuid NOT NULL,
  "amount_cents" integer NOT NULL,
  "status" text DEFAULT 'requested' NOT NULL,
  "stripe_transfer_id" text,
  "stripe_account_id" text,
  "requested_at" timestamptz DEFAULT now() NOT NULL,
  "approved_at" timestamptz,
  "approved_by" text,
  "paid_at" timestamptz,
  "rejected_at" timestamptz,
  "rejection_reason" text,
  "notes" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."studio_stax_slots" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "listing_id" uuid,
  "buyer_email" text NOT NULL,
  "buyer_name" text NOT NULL,
  "billing_type" text NOT NULL,
  "slot_quarter" text NOT NULL,
  "amount_paid_cents" integer NOT NULL,
  "stripe_payment_id" text,
  "status" text DEFAULT 'active' NOT NULL,
  "starts_at" timestamptz NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "renewal_email_30_sent" boolean DEFAULT false,
  "renewal_email_14_sent" boolean DEFAULT false,
  "renewal_email_7_sent" boolean DEFAULT false,
  "blog_article_generated" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "tier" text DEFAULT 'founding',
  "reclaim_offer_sent" boolean DEFAULT false,
  "blog_articles_count" integer DEFAULT 0,
  "last_blog_at" timestamptz,
  "renewal_token" text,
  "renewal_token_expires" timestamptz,
  "renewal_email_30_sent_at" timestamptz,
  "renewal_email_14_sent_at" timestamptz,
  "renewal_email_7_sent_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."guide_waitlist" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "guide" text DEFAULT 'volume-1' NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."invite_tokens" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "token" text NOT NULL,
  "owner_id" uuid,
  "email" text NOT NULL,
  "role" text DEFAULT 'editor' NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."iris_dispatches" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "edition" integer NOT NULL,
  "subject" text NOT NULL,
  "intro" text,
  "what_shipped" text,
  "real_numbers" text,
  "whats_next" text,
  "closing" text,
  "body_html" text,
  "recipient_count" integer DEFAULT 0,
  "sent_at" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_trades" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "doctrine_id" uuid,
  "broker" text NOT NULL,
  "symbol" text NOT NULL,
  "side" text NOT NULL,
  "qty" numeric NOT NULL,
  "price" numeric NOT NULL,
  "reason" text,
  "signals_json" jsonb,
  "confidence" numeric,
  "paper" boolean DEFAULT false,
  "broker_order_id" text,
  "status" text DEFAULT 'executed',
  "created_at" timestamptz DEFAULT now(),
  "executed_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."client_report_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "recipient_emails" jsonb,
  "last_sent_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_waitlist" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text,
  "email" text NOT NULL,
  "tier_interest" text,
  "source" text DEFAULT 'website' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."discord_automations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "guild_id" text NOT NULL,
  "automation_type" text NOT NULL,
  "config" jsonb,
  "is_active" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."trend_scout_results" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "trends" jsonb NOT NULL,
  "generated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."user_survey_responses" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "question_key" text NOT NULL,
  "answer" text NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."processed_events" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "event_id" text NOT NULL,
  "type" text NOT NULL,
  "user_id" uuid,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."coupons" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL,
  "affiliate_id" uuid,
  "discount_type" text NOT NULL,
  "discount_value" numeric NOT NULL,
  "max_redemptions" integer,
  "current_redemptions" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamptz,
  "stripe_coupon_id" text,
  "stripe_promo_id" text,
  "active" boolean DEFAULT true NOT NULL,
  "note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."merch_waitlist" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."newsletter_sends" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "subject" text NOT NULL,
  "content_html" text,
  "subscriber_count" integer DEFAULT 0,
  "mode" text DEFAULT 'draft',
  "sent_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."post_destinations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "label" text NOT NULL,
  "destination_id" text NOT NULL,
  "webhook_url" text,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now(),
  "workspace_id" uuid,
  PRIMARY KEY ("id")
);
CREATE TABLE public."competitors" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "handle" text NOT NULL,
  "platform" text NOT NULL,
  "display_name" text,
  "last_checked" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."competitor_accounts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "platform" text NOT NULL,
  "handle" text NOT NULL,
  "notes" text,
  "created_at" timestamptz DEFAULT now(),
  "last_checked_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."media_items" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "filename" text NOT NULL,
  "storage_path" text NOT NULL,
  "url" text NOT NULL,
  "mime_type" text,
  "size_bytes" bigint DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."bio_pages" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "username" text NOT NULL,
  "display_name" text,
  "bio" text,
  "avatar_url" text,
  "theme" text DEFAULT 'default',
  "background_color" text DEFAULT '#ffffff',
  "button_style" text DEFAULT 'rounded',
  "is_published" boolean DEFAULT false,
  "view_count" integer DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "slug" text,
  "btn_style" text DEFAULT 'rounded',
  "links" jsonb,
  "socials" jsonb,
  "custom_domain" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_conversions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_id" uuid NOT NULL,
  "referred_user_id" uuid,
  "referred_user_email" text,
  "referral_code" text,
  "promo_code" text,
  "event_type" text NOT NULL,
  "plan" text,
  "amount_cents" integer DEFAULT 0 NOT NULL,
  "commission_cents" integer DEFAULT 0 NOT NULL,
  "commission_rate" numeric NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "hold_until" timestamptz,
  "payout_id" uuid,
  "stripe_payment_intent_id" text,
  "stripe_invoice_id" text,
  "converted_at" timestamptz DEFAULT now() NOT NULL,
  "available_at" timestamptz,
  "paid_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "conversion_type" text DEFAULT 'subscription',
  "stripe_session_id" text,
  PRIMARY KEY ("id")
);
CREATE TABLE public."gils_guide_subscribers" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "name" text,
  "download_sent" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_profiles" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "tier" text DEFAULT 'citizen' NOT NULL,
  "cloud_runner" boolean DEFAULT false,
  "alpha_packs" text[],
  "guardian_mode" text DEFAULT 'approval',
  "alpaca_connected" boolean DEFAULT false,
  "coinbase_connected" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  "risk_preset" text DEFAULT 'balanced' NOT NULL,
  "alpaca_key_id" text,
  "alpaca_secret" text,
  "alpaca_paper" boolean,
  "coinbase_key_id" text,
  "coinbase_secret" text,
  "stripe_customer_id" text,
  "stripe_subscription_id" text,
  "cloud_runner_sub_id" text,
  "truth_mode_enabled" boolean DEFAULT false NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."schedule_templates" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "slots" jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."referral_conversions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_user_id" uuid,
  "referred_user_id" uuid,
  "referral_code" text NOT NULL,
  "status" text DEFAULT 'pending',
  "converted_at" timestamptz DEFAULT now(),
  "lock_expires_at" timestamptz DEFAULT (now() + '60 days'::interval),
  "stripe_subscription_id" text,
  "total_earned" numeric DEFAULT 0,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."roadmap_votes" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "feature_key" text NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."creator_fan_subscriptions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "creator_monetization_id" uuid,
  "subscriber_email" text NOT NULL,
  "subscriber_name" text,
  "stripe_subscription_id" text,
  "stripe_customer_id" text,
  "status" text DEFAULT 'active',
  "created_at" timestamptz DEFAULT now(),
  "cancelled_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_credit_ledger" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "action_type" text NOT NULL,
  "credits_used" integer NOT NULL,
  "balance_after" integer NOT NULL,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."inbox_reply_drafts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "platform" text NOT NULL,
  "mention_id" text NOT NULL,
  "mention_text" text,
  "mention_author" text,
  "mention_url" text,
  "suggested_reply" text,
  "reply_metadata" jsonb,
  "status" text DEFAULT 'pending',
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."workspace_activity" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "user_id" uuid,
  "actor_email" text,
  "action" text NOT NULL,
  "entity_type" text,
  "entity_id" uuid,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_trailing_stops" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "broker" text NOT NULL,
  "symbol" text NOT NULL,
  "highest_price" numeric NOT NULL,
  "stop_pct" numeric DEFAULT 5,
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."feature_requests" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "request" text NOT NULL,
  "email" text,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_copilots" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_user_id" uuid NOT NULL,
  "copilot_user_id" uuid,
  "copilot_email" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "invited_at" timestamptz DEFAULT now() NOT NULL,
  "accepted_at" timestamptz,
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_truth_trades" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "symbol" text NOT NULL,
  "strategy" text NOT NULL,
  "confidence" text NOT NULL,
  "congressional_boost" boolean DEFAULT false NOT NULL,
  "adx_at_entry" numeric,
  "rsi_at_entry" numeric,
  "atr_at_entry" numeric NOT NULL,
  "spy_price_at_entry" numeric,
  "entry_price" numeric NOT NULL,
  "entry_time" timestamptz DEFAULT now() NOT NULL,
  "qty" numeric NOT NULL,
  "remaining_qty" numeric NOT NULL,
  "position_size_pct" numeric NOT NULL,
  "position_usd" numeric NOT NULL,
  "kelly_pct_used" numeric,
  "stop_price" numeric NOT NULL,
  "highest_price_seen" numeric NOT NULL,
  "tp1_price" numeric NOT NULL,
  "tp2_price" numeric NOT NULL,
  "tp1_hit" boolean DEFAULT false NOT NULL,
  "tp1_exit_price" numeric,
  "tp1_exit_time" timestamptz,
  "tp2_hit" boolean DEFAULT false NOT NULL,
  "tp2_exit_price" numeric,
  "tp2_exit_time" timestamptz,
  "exit_price" numeric,
  "exit_time" timestamptz,
  "exit_reason" text,
  "stop_loss_hit" boolean DEFAULT false NOT NULL,
  "trailing_stop_hit" boolean DEFAULT false NOT NULL,
  "pnl_dollar" numeric,
  "pnl_pct" numeric,
  "win" boolean,
  "is_open" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."hermes_prospects" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "campaign_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "email" text,
  "bluesky_handle" text,
  "mastodon_handle" text,
  "company" text,
  "notes" text,
  "status" text DEFAULT 'pending',
  "sequence_step" integer DEFAULT 0,
  "last_contacted_at" timestamptz,
  "next_contact_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."clip_connections" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "channel_id" text NOT NULL,
  "channel_name" text,
  "channel_avatar" text,
  "access_token" text,
  "refresh_token" text,
  "expires_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."user_webhooks" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "workspace_id" uuid,
  "url" text NOT NULL,
  "events" text[] NOT NULL,
  "secret" text NOT NULL,
  "active" boolean DEFAULT true,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_snapshots" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "broker" text NOT NULL,
  "cash" numeric,
  "equity" numeric,
  "portfolio_value" numeric,
  "daily_pnl" numeric,
  "total_pnl" numeric,
  "open_positions" integer DEFAULT 0,
  "snapshot_date" date DEFAULT CURRENT_DATE,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."live_alerts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "workspace_id" uuid,
  "twitch_user_id" text NOT NULL,
  "twitch_login" text NOT NULL,
  "twitch_name" text NOT NULL,
  "platforms" text[] NOT NULL,
  "template" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "eventsub_id" text,
  "last_stream_id" text,
  "last_alert_at" timestamptz,
  "last_error" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."enki_leaderboard" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "display_name" text NOT NULL,
  "avatar_url" text,
  "tier" text DEFAULT 'citizen' NOT NULL,
  "trading_mode" text DEFAULT 'paper' NOT NULL,
  "total_pnl_pct" numeric DEFAULT 0,
  "conquest_streak" integer DEFAULT 0,
  "best_streak" integer DEFAULT 0,
  "total_trades" integer DEFAULT 0,
  "win_rate" numeric DEFAULT 0,
  "doctrine_rank" text DEFAULT 'Initiate',
  "badges" text[],
  "is_visible" boolean DEFAULT true,
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliate_notifications" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "affiliate_id" uuid NOT NULL,
  "type" text NOT NULL,
  "subject" text,
  "sent_at" timestamptz DEFAULT now() NOT NULL,
  "read_at" timestamptz,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("id")
);
CREATE TABLE public."trend_scout_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "last_ran_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."newsletter_settings" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "enabled" boolean DEFAULT false,
  "mode" text DEFAULT 'draft',
  "subscriber_emails" jsonb,
  "subject_prefix" text DEFAULT '',
  "custom_intro" text DEFAULT '',
  "last_sent_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."soma_voice_feedback" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "project_id" uuid,
  "question_key" text NOT NULL,
  "question_text" text NOT NULL,
  "answer" text NOT NULL,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."affiliates" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid,
  "status" text DEFAULT 'pending_review',
  "commission_rate" numeric DEFAULT 0.3,
  "total_earnings" numeric DEFAULT 0,
  "unpaid_earnings" numeric DEFAULT 0,
  "active_referral_count" integer DEFAULT 0,
  "full_name" text,
  "website_url" text,
  "platforms" text[],
  "audience_size" text,
  "promotion_plan" text,
  "why_good_fit" text,
  "applied_at" timestamptz DEFAULT now(),
  "reviewed_at" timestamptz,
  "reviewed_by" text,
  "rejection_reason" text,
  "joined_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  "content_type" text,
  "social_handles" text,
  "monthly_reach" text,
  "engagement_rate" text,
  "can_reapply_at" timestamptz,
  "auto_rejected" boolean DEFAULT false,
  "meets_minimum" boolean DEFAULT false,
  PRIMARY KEY ("id")
);
CREATE TABLE public."notifications" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "type" text NOT NULL,
  "title" text NOT NULL,
  "message" text,
  "data" jsonb,
  "is_read" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now(),
  "read" boolean DEFAULT false,
  PRIMARY KEY ("id")
);
CREATE TABLE public."team_members" (
  "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
  "owner_id" uuid NOT NULL,
  "member_id" uuid,
  "email" text NOT NULL,
  "role" text DEFAULT 'viewer',
  "status" text DEFAULT 'pending',
  "invite_token" text,
  "invited_at" timestamptz DEFAULT now(),
  "joined_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);
CREATE TABLE public."studio_stax_quarter_counts" (
  "slot_quarter" text,
  "slot_count" bigint,
  "founding_full" boolean,
  "slots_remaining" bigint
);
CREATE TABLE public."agent_email_drafts" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid,
  "user_id" uuid,
  "target_name" text NOT NULL,
  "goal" text NOT NULL,
  "subject" text NOT NULL,
  "body" text NOT NULL,
  "credits_used" integer DEFAULT 5,
  "created_at" timestamptz DEFAULT now(),
  PRIMARY KEY ("id")
);

ALTER TABLE public."link_in_bio" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."stax_daily_stats" ADD FOREIGN KEY ("listing_id") REFERENCES public."curated_listings"("id") ON DELETE CASCADE;
ALTER TABLE public."user_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."creator_tips" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."creator_tips" ADD FOREIGN KEY ("creator_monetization_id") REFERENCES public."creator_monetization"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_project_memory" ADD FOREIGN KEY ("project_id") REFERENCES public."soma_projects"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_project_memory" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_project_memory" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."push_subscriptions" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."inbox_agent_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."inbox_agent_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hermes_campaigns" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_tax_forms" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_weekly_ingestion" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_weekly_ingestion" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."soma_weekly_ingestion" ADD FOREIGN KEY ("project_id") REFERENCES public."soma_projects"("id") ON DELETE CASCADE;
ALTER TABLE public."usage_events" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."empire_events" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hermes_messages" ADD FOREIGN KEY ("campaign_id") REFERENCES public."hermes_campaigns"("id") ON DELETE CASCADE;
ALTER TABLE public."hermes_messages" ADD FOREIGN KEY ("prospect_id") REFERENCES public."hermes_prospects"("id") ON DELETE CASCADE;
ALTER TABLE public."hermes_messages" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."soma_identity_profiles" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_identity_profiles" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."ai_scan_results" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."workspace_members" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."workspace_members" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."discord_welcome_configs" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."short_links" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."competitor_posts" ADD FOREIGN KEY ("competitor_id") REFERENCES public."competitor_accounts"("id") ON DELETE CASCADE;
ALTER TABLE public."competitor_posts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."creator_post_unlocks" ADD FOREIGN KEY ("post_id") REFERENCES public."creator_paywalled_posts"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_pdt_records" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."coupon_redemptions" ADD FOREIGN KEY ("coupon_id") REFERENCES public."coupons"("id") ON DELETE CASCADE;
ALTER TABLE public."coupon_redemptions" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."user_achievements" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."post_templates" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hermes_discover_runs" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hermes_discover_runs" ADD FOREIGN KEY ("campaign_id") REFERENCES public."hermes_campaigns"("id") ON DELETE CASCADE;
ALTER TABLE public."delivery_checks" ADD FOREIGN KEY ("post_id") REFERENCES public."posts"("id") ON DELETE CASCADE;
ALTER TABLE public."delivery_checks" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."soma_master_docs" ADD FOREIGN KEY ("project_id") REFERENCES public."soma_projects"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_master_docs" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_master_docs" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."profiles" ADD FOREIGN KEY ("referred_by") REFERENCES public."profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."blog_posts" ADD FOREIGN KEY ("listing_id") REFERENCES public."curated_listings"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_projects" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_projects" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."repurpose_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."repurpose_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."rate_limit_counters" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."creator_paywalled_posts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."creator_paywalled_posts" ADD FOREIGN KEY ("creator_monetization_id") REFERENCES public."creator_monetization"("id") ON DELETE CASCADE;
ALTER TABLE public."sm_give_allocations" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_cloud_runners" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."community_replies" ADD FOREIGN KEY ("post_id") REFERENCES public."community_posts"("id") ON DELETE CASCADE;
ALTER TABLE public."community_replies" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."bio_link_clicks" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."posts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."posts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."connected_accounts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."connected_accounts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_notifications" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_doctrines" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."discord_role_configs" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hashtag_collections" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hashtag_collections" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."creator_monetization" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."creator_monetization" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_profiles" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_promo_codes" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."media_files" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."inbox_messages" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_invites" ADD FOREIGN KEY ("affiliate_profile_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."feedback" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."tiktok_posts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."tiktok_posts" ADD FOREIGN KEY ("synced_post_id") REFERENCES public."posts"("id") ON DELETE CASCADE;
ALTER TABLE public."caption_agent_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."caption_agent_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."community_posts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_truth_strategy_stats" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."campaigns" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."campaigns" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."affiliate_payouts" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."studio_stax_slots" ADD FOREIGN KEY ("listing_id") REFERENCES public."curated_listings"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_trades" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_trades" ADD FOREIGN KEY ("doctrine_id") REFERENCES public."enki_doctrines"("id") ON DELETE CASCADE;
ALTER TABLE public."client_report_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."client_report_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."discord_automations" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."trend_scout_results" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."trend_scout_results" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."user_survey_responses" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."processed_events" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."coupons" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliates"("id") ON DELETE CASCADE;
ALTER TABLE public."newsletter_sends" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."newsletter_sends" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."post_destinations" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."post_destinations" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."competitors" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."competitor_accounts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."media_items" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."bio_pages" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_conversions" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_profiles" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."schedule_templates" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."roadmap_votes" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."creator_fan_subscriptions" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."creator_fan_subscriptions" ADD FOREIGN KEY ("creator_monetization_id") REFERENCES public."creator_monetization"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_credit_ledger" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_credit_ledger" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."inbox_reply_drafts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."inbox_reply_drafts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."workspace_activity" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_trailing_stops" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."enki_truth_trades" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."hermes_prospects" ADD FOREIGN KEY ("campaign_id") REFERENCES public."hermes_campaigns"("id") ON DELETE CASCADE;
ALTER TABLE public."hermes_prospects" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."clip_connections" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."user_webhooks" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."user_webhooks" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_snapshots" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."live_alerts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."live_alerts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."enki_leaderboard" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."affiliate_notifications" ADD FOREIGN KEY ("affiliate_id") REFERENCES public."affiliate_profiles"("id") ON DELETE CASCADE;
ALTER TABLE public."trend_scout_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."trend_scout_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."newsletter_settings" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."newsletter_settings" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."soma_voice_feedback" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."soma_voice_feedback" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."soma_voice_feedback" ADD FOREIGN KEY ("project_id") REFERENCES public."soma_projects"("id") ON DELETE CASCADE;
ALTER TABLE public."affiliates" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."notifications" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."agent_email_drafts" ADD FOREIGN KEY ("workspace_id") REFERENCES public."workspaces"("id") ON DELETE CASCADE;
ALTER TABLE public."agent_email_drafts" ADD FOREIGN KEY ("user_id") REFERENCES auth.users(id) ON DELETE CASCADE;

-- One row per what each upsert names, as the live database has.
CREATE UNIQUE INDEX IF NOT EXISTS "affiliate_tax_forms_affiliate_id_form_type_key" ON public."affiliate_tax_forms" ("affiliate_id", "form_type");
CREATE UNIQUE INDEX IF NOT EXISTS "beta_testers_email_key" ON public."beta_testers" ("email");
CREATE UNIQUE INDEX IF NOT EXISTS "blog_posts_slug_key" ON public."blog_posts" ("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "caption_agent_settings_workspace_id_key" ON public."caption_agent_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "client_report_settings_workspace_id_key" ON public."client_report_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "clip_connections_user_id_platform_key" ON public."clip_connections" ("user_id", "platform");
CREATE UNIQUE INDEX IF NOT EXISTS "competitor_posts_competitor_id_post_url_key" ON public."competitor_posts" ("competitor_id", "post_url");
CREATE UNIQUE INDEX IF NOT EXISTS "creator_fan_subscriptions_stripe_subscription_id_key" ON public."creator_fan_subscriptions" ("stripe_subscription_id");
CREATE UNIQUE INDEX IF NOT EXISTS "creator_monetization_workspace_id_key" ON public."creator_monetization" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "delivery_checks_post_id_platform_key" ON public."delivery_checks" ("post_id", "platform");
CREATE UNIQUE INDEX IF NOT EXISTS "discord_automations_user_id_guild_id_automation_type_key" ON public."discord_automations" ("user_id", "guild_id", "automation_type");
CREATE UNIQUE INDEX IF NOT EXISTS "discord_role_configs_user_id_guild_id_key" ON public."discord_role_configs" ("user_id", "guild_id");
CREATE UNIQUE INDEX IF NOT EXISTS "discord_welcome_configs_user_id_guild_id_key" ON public."discord_welcome_configs" ("user_id", "guild_id");
CREATE UNIQUE INDEX IF NOT EXISTS "enki_profiles_user_id_key" ON public."enki_profiles" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "feature_flags_flag_key" ON public."feature_flags" ("flag");
CREATE UNIQUE INDEX IF NOT EXISTS "gils_guide_subscribers_email_key" ON public."gils_guide_subscribers" ("email");
CREATE UNIQUE INDEX IF NOT EXISTS "inbox_agent_settings_workspace_id_key" ON public."inbox_agent_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "monetize_waitlist_email_key" ON public."monetize_waitlist" ("email");
CREATE UNIQUE INDEX IF NOT EXISTS "newsletter_settings_workspace_id_key" ON public."newsletter_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "platform_account_registry_platform_platform_account_id_key" ON public."platform_account_registry" ("platform", "platform_account_id");
CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_endpoint_key" ON public."push_subscriptions" ("endpoint");
CREATE UNIQUE INDEX IF NOT EXISTS "referral_conversions_referred_user_id_key" ON public."referral_conversions" ("referred_user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "repurpose_settings_workspace_id_key" ON public."repurpose_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "roadmap_votes_user_id_feature_key_key" ON public."roadmap_votes" ("user_id", "feature_key");
CREATE UNIQUE INDEX IF NOT EXISTS "shop_orders_shopify_order_id_key" ON public."shop_orders" ("shopify_order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "soma_identity_profiles_workspace_id_key" ON public."soma_identity_profiles" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "soma_project_memory_project_id_key" ON public."soma_project_memory" ("project_id");
CREATE UNIQUE INDEX IF NOT EXISTS "trend_scout_settings_workspace_id_key" ON public."trend_scout_settings" ("workspace_id");
CREATE UNIQUE INDEX IF NOT EXISTS "user_settings_user_id_key" ON public."user_settings" ("user_id");
