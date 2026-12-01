-- Allow EZRA to mark a memory approved only when the user explicitly asks it to remember.
-- Manual suggestions still use pending and require approval in the Memory Center.
drop policy if exists "Owner can propose own memories" on public.memories;
create policy "Owner can insert own approved or pending memories"
  on public.memories for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and approval_status in ('pending', 'approved')
  );
