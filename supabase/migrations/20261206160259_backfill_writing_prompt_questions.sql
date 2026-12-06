-- Writing tests saved from the admin editor get one `writing_prompt` question
-- row per task (Task 1 = question 1 / section 1, Task 2 = question 2 /
-- section 2). The Writing mock tests imported on 2026-12-02 only filled
-- passages.content, so the platform health check counted them as broken once
-- they were made Active. Students were unaffected: the Writing test page reads
-- the prompts from passages.content.
--
-- Add the missing rows in the editor's shape, for Writing tests that have no
-- question rows yet. Re-running inserts nothing.

insert into public.questions (passage_id, question_text, type, question_number, section)
select p.id, task.prompt, 'writing_prompt', task.n, task.n
from public.passages p
cross join lateral (
  values
    (1, p.content::jsonb -> 'Task 1' ->> 'prompt'),
    (2, p.content::jsonb -> 'Task 2' ->> 'prompt')
) as task(n, prompt)
where p.test_type = 'writing'
  and p.content is not null
  and left(btrim(p.content), 1) = '{'
  and not exists (select 1 from public.questions q where q.passage_id = p.id)
  and nullif(btrim(task.prompt), '') is not null;
