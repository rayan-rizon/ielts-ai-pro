import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  resolve('supabase/migrations/20261206163545_incremental_practice_library_cache_refresh.sql'),
  'utf8'
);
const code = migration.replace(/--[^\n]*/g, '');

describe('Practice Lab incremental cache refresh', () => {
  it('derives the catalogue version from the cache, keeping its signature and access', () => {
    const start = code.indexOf(
      'create or replace function public.practice_library_catalogue_version(p_auth uuid)'
    );
    expect(start).toBeGreaterThan(-1);
    const body = code.slice(start, code.indexOf('$function$;', start));
    expect(body).toContain('returns jsonb');
    expect(body).toMatch(/\bvolatile\b/);
    expect(body).toContain('security definer');
    expect(body).toContain("'tier', l.tier");
    expect(body).toContain("'version', md5(");
    expect(body).toContain('from skill_lab_private.practice_library_catalogue_cache cache');
    expect(body).not.toContain('public.passages');
    expect(body).not.toContain('public.questions');
    expect(code).not.toMatch(/(grant|revoke)[^;]*practice_library_catalogue_version/);
    expect(code).toMatch(/v_include_explanations, v_payload, clock_timestamp\(\)/);
  });

  it('leaves every other learner-facing reader untouched', () => {
    for (const reader of [
      'public.practice_library_catalogue_static',
      'public.practice_library_dashboard_groups',
      'public.practice_library_dashboard_groups_v2',
      'public.practice_library_dashboard_groups_uncached(',
    ]) {
      expect(code).not.toMatch(
        new RegExp(`create or replace function ${reader.replace(/[.(]/g, '\\$&')}`)
      );
    }
    expect(code).not.toContain('cron.schedule');
    expect(code).not.toContain('cron.unschedule');
  });

  it('captures changed passages per statement instead of bumping one global counter', () => {
    for (const table of ['passages', 'questions']) {
      for (const event of ['insert', 'update', 'delete']) {
        expect(code).toMatch(new RegExp(`after ${event} on public\\.${table}\\s+referencing`));
      }
      expect(code).toContain(`after truncate on public.${table}`);
    }
    expect(code).toContain(
      'drop trigger if exists practice_library_refresh_passage_cache on public.passages'
    );
    expect(code).toContain(
      'drop trigger if exists practice_library_refresh_question_cache on public.questions'
    );
  });

  it('debounces, skips overlapping runs and only consumes the marks it saw', () => {
    expect(code).toContain("interval '30 seconds'");
    expect(code).toContain("interval '3 minutes'");
    expect(code).toContain('pg_try_advisory_xact_lock');
    expect(code).toMatch(/dirty\.generation = consumed\.generation/);
  });

  it('writes caches only when a payload actually changed', () => {
    expect(code).toContain('where cache.payload is distinct from excluded.payload');
    expect(code).toMatch(/if v_full or v_changed > 0 then/);
  });

  it('keeps the new private objects out of client roles', () => {
    for (const object of [
      'table skill_lab_private.practice_library_passage_fragment',
      'table skill_lab_private.practice_library_dirty_passage',
      'function skill_lab_private.mark_practice_library_passages_dirty(uuid[])',
      'function skill_lab_private.rebuild_practice_library_fragments(uuid[])',
      'function skill_lab_private.write_practice_library_catalogue_cache()',
      'function skill_lab_private.refresh_practice_library_caches_if_dirty()',
    ]) {
      expect(code).toContain(`revoke all on ${object}\n  from public, anon, authenticated`);
    }
  });
});
