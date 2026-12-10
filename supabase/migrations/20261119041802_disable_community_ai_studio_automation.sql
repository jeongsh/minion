-- Retire AI community engagement automation while preserving published content.
do $$
declare
  studio_job record;
begin
  for studio_job in
    select jobid from cron.job
    where jobname in ('community-ai-studio-comments', 'community-ai-studio-auto-replies')
       or command ~* '(public[.]community_ai_studio_tick|private[.]invoke_community_ai_replies)[[:space:]]*[(]'
  loop
    perform cron.unschedule(studio_job.jobid);
  end loop;
end;
$$;

update public.community_ai_studio_settings
set watch_enabled = false
where singleton;

update public.community_ai_studio_campaigns
set state = 'cancelled', auto_reply_enabled = false, updated_at = now()
where state <> 'cancelled' or auto_reply_enabled;

update public.community_ai_studio_queue
set status = 'cancelled'
where status in ('scheduled', 'paused', 'failed');

update public.community_ai_studio_inbox
set status = 'dismissed', generation_token = null, lease_until = null
where status in ('pending', 'drafted');
