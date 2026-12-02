begin;

-- Only the application fields belong to a self-service submitter.
-- Approval and audit writes continue through the existing admin RPCs.
revoke insert on public.provider_verifications from public, authenticated;
grant insert (user_id, provider_type, status)
on public.provider_verifications to authenticated;

-- Identity evidence is replaced by a new submission, never by changing a
-- reviewed record or replacing the private object underneath its review.
revoke update on public.driver_documents from public, authenticated;

create policy "Drivers cannot overwrite submitted identity files"
on storage.objects as restrictive for update to authenticated
using (
  bucket_id <> 'tripmate-private-documents'
  or not exists (
    select 1 from public.driver_documents d
    where d.driver_id = auth.uid() and d.storage_path = storage.objects.name
  )
)
with check (
  bucket_id <> 'tripmate-private-documents'
  or not exists (
    select 1 from public.driver_documents d
    where d.driver_id = auth.uid() and d.storage_path = storage.objects.name
  )
);

create policy "Drivers cannot remove files referenced by submitted evidence"
on storage.objects as restrictive for delete to authenticated
using (
  bucket_id <> 'tripmate-private-documents'
  or not exists (
    select 1 from public.driver_documents d
    where d.driver_id = auth.uid() and d.storage_path = storage.objects.name
  )
);

commit;
