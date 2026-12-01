-- Raise private EZRA chat attachment limits to match app-side validation (50 MiB).
-- Includes video and document MIME types currently accepted by the app.
alter table public.chat_messages
  drop constraint if exists chat_messages_attachment_size_bytes_check;

alter table public.chat_messages
  add constraint chat_messages_attachment_size_bytes_check
  check (
    attachment_size_bytes is null
    or attachment_size_bytes between 0 and 52428800
  );

update storage.buckets
set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/json',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]::text[]
where id = 'ezra-chat-attachments';
