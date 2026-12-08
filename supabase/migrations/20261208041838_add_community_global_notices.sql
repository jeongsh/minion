alter table public.community_posts
  add column is_global_notice boolean not null default false,
  add constraint community_posts_global_notice_requires_notice
    check (not is_global_notice or is_notice is true);

create index community_posts_global_notice_created_at_idx
  on public.community_posts (created_at desc)
  where is_global_notice and is_notice and deleted_at is null;

-- Only the server's privileged client can publish or change a global notice.
create policy "direct inserts cannot publish global notices"
  on public.community_posts as restrictive for insert
  to anon, authenticated
  with check (not is_global_notice);

create policy "direct updates cannot change global notices"
  on public.community_posts as restrictive for update
  to anon, authenticated
  using (not is_global_notice)
  with check (not is_global_notice);
