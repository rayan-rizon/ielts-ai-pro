import { Checkbox } from '@/components/ui/checkbox';
import {
  Archive,
  ArchiveRestore,
  ArrowDownCircle,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Edit,
  Eye,
  LockKeyhole,
  FileText,
  GraduationCap,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getQuestionCount, formatTestTitle, cn } from '@/lib/utils';
import { NUM, MICRO, PILL_BASE, pillTone } from '../../ui/primitives';
import { isMockPaper } from '@/features/testing/mock/mockLibrary';

// Paid tiers all read as "accent" — the point is free vs. gated, not which
// paid tier, so one tone for pro+premium keeps the table from turning into
// a color-per-value legend.
const tierTone = (tier) => (tier && tier !== 'free' ? pillTone('accent') : pillTone('neutral'));

const ARCHIVE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// Days until the purge removes an archived test, or why it is kept.
function archiveNote(test, hasStudentRecords) {
  if (hasStudentRecords) return 'Kept, has results';
  const archivedAt = new Date(test.archived_at).getTime();
  if (!Number.isFinite(archivedAt)) return '';
  const daysLeft = Math.ceil((archivedAt + ARCHIVE_DAYS * DAY_MS - Date.now()) / DAY_MS);
  return `${Math.max(daysLeft, 0)}d left`;
}

const SortHeader = ({ column, label, className, sortConfig, onSort }) => {
  const active = sortConfig?.key === column;
  return (
    <th
      aria-sort={active ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn(MICRO, 'px-3 py-2.5 select-none', className)}
    >
      <button
        type="button"
        onClick={() => onSort?.(column)}
        className={cn(
          'group inline-flex items-center gap-1 uppercase transition-colors',
          active
            ? 'text-stone-900 dark:text-stone-50'
            : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
        )}
      >
        {label}
        <ArrowUpDown
          className={cn(
            'w-2.5 h-2.5',
            active
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-50 group-focus-visible:opacity-50'
          )}
        />
      </button>
    </th>
  );
};

const TestTable = ({
  tests,
  questions,
  onEdit,
  onPreview,
  changesLocked = true,
  archiveView = false,
  archiveDetails = {},
  onArchive,
  onRestore,
  onDeleteForever,
  onDuplicate,
  selectedIds,
  onSelectionChange,
  onSort,
  sortConfig,
  onExport,
  loading = false,
}) => {
  const calculateTotalQuestions = (testId) =>
    questions
      .filter((q) => q.passage_id === testId)
      .reduce((acc, q) => acc + getQuestionCount(q), 0);

  const hasExplanations = (testId) => {
    const testQuestions = questions.filter((q) => q.passage_id === testId);
    if (testQuestions.length === 0) return false;
    return testQuestions.some((q) => {
      if (!q?.explanation_data) return false;
      if (typeof q.explanation_data === 'object') {
        const keys = Object.keys(q.explanation_data);
        if (keys.length === 0) return false;
        if (
          keys.length === 1 &&
          keys[0] === 'blanks' &&
          Object.keys(q.explanation_data.blanks).length === 0
        ) {
          return false;
        }
        return true;
      }
      return false;
    });
  };

  const getAnswerCount = (testId) => {
    const testQuestions = questions.filter((q) => q.passage_id === testId);
    if (testQuestions.length === 0) return 0;

    let totalCount = 0;
    testQuestions.forEach((q) => {
      let qCount = 0;
      const countArrayAnswers = (items, key = 'answer') => {
        if (!items || !Array.isArray(items)) return 0;
        return items.filter((item) => item && item[key] && String(item[key]).trim()).length;
      };
      const countObjectAnswers = (answers) => {
        if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return 0;
        return Object.values(answers).filter((a) => a && String(a).trim()).length;
      };

      if (q.matching_features) {
        const mf = q.matching_features;
        const mode = mf.mode;
        if (mode === 'paragraph' && mf.answers && typeof mf.answers === 'object') {
          qCount += countObjectAnswers(mf.answers);
        } else if (mf.questions && Array.isArray(mf.questions) && mf.questions.length > 0) {
          qCount += countArrayAnswers(mf.questions);
        } else if (
          mf.answers &&
          typeof mf.answers === 'object' &&
          Object.keys(mf.answers).length > 0
        ) {
          qCount += countObjectAnswers(mf.answers);
        } else if (mf.items && Array.isArray(mf.items)) {
          qCount += countArrayAnswers(mf.items);
        }
      }

      if (qCount === 0 && q.gap_fill) {
        if (
          q.gap_fill.answers &&
          typeof q.gap_fill.answers === 'object' &&
          !Array.isArray(q.gap_fill.answers)
        ) {
          qCount += countObjectAnswers(q.gap_fill.answers);
        } else if (q.gap_fill.items) {
          qCount += countArrayAnswers(q.gap_fill.items);
        }
      }

      if (qCount === 0 && q.table_data) {
        const tableBlanks =
          q.table_data.blanks || q.table_data.blank_positions || q.table_data.items;
        if (tableBlanks) {
          qCount += countArrayAnswers(tableBlanks);
        } else if (q.table_data.rows) {
          q.table_data.rows.forEach((row) => {
            if (row.cells) qCount += countArrayAnswers(row.cells);
          });
        }
      }

      if (qCount === 0 && q.flowchart) {
        if (
          q.flowchart.answers &&
          typeof q.flowchart.answers === 'object' &&
          !Array.isArray(q.flowchart.answers)
        ) {
          qCount += countObjectAnswers(q.flowchart.answers);
        } else if (q.flowchart.items) {
          qCount += countArrayAnswers(q.flowchart.items);
        }
      }

      if (qCount === 0 && q.map_labeling) {
        const mapItems = q.map_labeling.questions || q.map_labeling.items;
        qCount += countArrayAnswers(
          mapItems,
          mapItems === q.map_labeling.questions ? 'correct_answer' : 'answer'
        );
      }

      if (qCount === 0 && q.matching_data) {
        if (q.matching_data.questions && Array.isArray(q.matching_data.questions)) {
          qCount += countArrayAnswers(q.matching_data.questions, 'correct_answer');
        } else if (q.matching_data.answers && typeof q.matching_data.answers === 'object') {
          qCount += countObjectAnswers(q.matching_data.answers);
        } else if (q.matching_data.items) {
          qCount += countArrayAnswers(q.matching_data.items);
        }
      }

      if (qCount === 0) {
        if (q.correct_answers) qCount += countObjectAnswers(q.correct_answers);
        if (qCount === 0 && q.correct_answer) {
          if (Array.isArray(q.correct_answer)) {
            qCount += q.correct_answer.filter((a) => a && String(a).trim()).length;
          } else if (typeof q.correct_answer === 'string' && q.correct_answer.trim()) {
            const isMultiType =
              q.type === 'multiple_choice' ||
              q.type === 'matching_sentence_endings' ||
              q.type === 'matching_features';
            const isRange = q.question_number && String(q.question_number).includes('-');
            if ((isMultiType && q.allow_multiple) || isRange) {
              qCount += q.correct_answer.split(',').filter((a) => a.trim()).length;
            } else {
              qCount += 1;
            }
          }
        }
      }

      totalCount += qCount;
    });
    return totalCount;
  };

  const toggleAll = () =>
    onSelectionChange(selectedIds.length === tests.length ? [] : tests.map((t) => t.id));
  const toggleOne = (id) =>
    onSelectionChange(
      selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id]
    );

  return (
    <div
      aria-busy={loading}
      className={cn(
        'overflow-x-auto transition-opacity duration-200 ease-out',
        loading && 'opacity-50 pointer-events-none'
      )}
    >
      <table className="w-full min-w-[800px] text-left border-collapse">
        <thead>
          <tr className="border-b border-stone-200 dark:border-white/[0.07]">
            <th className="w-10 px-4 py-2">
              <Checkbox
                aria-label="Select all tests on this page"
                checked={tests.length > 0 && tests.every((t) => selectedIds.includes(t.id))}
                onCheckedChange={toggleAll}
              />
            </th>
            <SortHeader
              column="title"
              label="Test"
              className="w-[340px]"
              sortConfig={sortConfig}
              onSort={onSort}
            />
            <SortHeader
              column="is_active"
              label="Status"
              className="text-center"
              sortConfig={sortConfig}
              onSort={onSort}
            />
            <SortHeader
              column="access_tier"
              label="Tier"
              className="text-center"
              sortConfig={sortConfig}
              onSort={onSort}
            />
            <th
              className={cn(
                MICRO,
                'px-3 py-2 text-stone-500 dark:text-stone-400 text-center whitespace-nowrap min-w-[130px]'
              )}
            >
              Content
            </th>
            <th
              className={cn(
                MICRO,
                'px-3 py-2 text-stone-500 dark:text-stone-400 text-right pr-4 min-w-[140px]'
              )}
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {tests.length > 0 ? (
            tests.map((test) => {
              const answerCount = getAnswerCount(test.id);
              const totalQuestions = calculateTotalQuestions(test.id);
              const testHasExplanations = hasExplanations(test.id);
              const note = archiveView ? archiveNote(test, archiveDetails[test.id]) : '';

              return (
                <tr
                  key={test.id}
                  className={cn(
                    'group border-b border-stone-100 dark:border-white/5 hover:bg-stone-50/70 dark:hover:bg-white/2 transition-colors last:border-0',
                    selectedIds.includes(test.id) && 'bg-stone-50 dark:bg-white/2'
                  )}
                >
                  <td className="px-4 py-2.5">
                    <Checkbox
                      aria-label={`Select ${formatTestTitle(test)}`}
                      checked={selectedIds.includes(test.id)}
                      onCheckedChange={() => toggleOne(test.id)}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          'w-8 h-8 rounded-md grid place-items-center shrink-0',
                          test.is_active
                            ? 'bg-[rgb(var(--signal-ok)/0.08)] text-[rgb(var(--signal-ok))]'
                            : 'bg-[rgb(var(--signal-warn)/0.08)] text-[rgb(var(--signal-warn))]'
                        )}
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onPreview?.(test)}
                            className="text-[11px] font-extrabold text-stone-900 dark:text-stone-50 hover:underline underline-offset-2 truncate text-left"
                          >
                            {formatTestTitle(test)}
                          </button>
                          {test.is_official_cambridge && (
                            <span className={cn(PILL_BASE, pillTone('accent'), 'shrink-0')}>
                              <GraduationCap className="w-2 h-2" />
                              Cambridge
                            </span>
                          )}
                          {isMockPaper(test) && (
                            <span
                              className={cn(PILL_BASE, pillTone('accent'), 'shrink-0')}
                              title="Listed on the learner Mock Tests page while Active"
                            >
                              Mock
                            </span>
                          )}
                        </div>
                        <p
                          className={cn(
                            NUM,
                            'text-[10px] text-stone-500 dark:text-stone-400 mt-0.5'
                          )}
                        >
                          {String(test.id || '').substring(0, 8)}
                          {test.created_at &&
                            ` · ${new Date(test.created_at).toLocaleDateString()}`}
                          {note && ` · ${note}`}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className={cn(
                        PILL_BASE,
                        pillTone(test.archived_at ? 'warn' : test.is_active ? 'ok' : 'neutral')
                      )}
                    >
                      {test.archived_at ? 'Archived' : test.is_active ? 'Active' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span className={cn(PILL_BASE, tierTone(test.access_tier), 'capitalize')}>
                      {test.access_tier || 'free'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center whitespace-nowrap">
                    <div className="flex flex-col items-center justify-center">
                      <span
                        className={cn(
                          NUM,
                          'text-[11px] font-bold text-stone-900 dark:text-stone-100 tracking-tight'
                        )}
                      >
                        {totalQuestions} {totalQuestions === 1 ? 'Question' : 'Questions'}
                      </span>
                      <div className="inline-flex items-center gap-1.5 mt-0.5 text-[10px] leading-tight">
                        {totalQuestions === 0 ? (
                          <span className="text-stone-400 dark:text-stone-500 font-medium">
                            Empty
                          </span>
                        ) : answerCount === totalQuestions ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[rgb(var(--signal-ok))]">
                            <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                            Answered
                          </span>
                        ) : answerCount > 0 ? (
                          <span className="font-semibold text-[rgb(var(--signal-warn))]">
                            {answerCount}/{totalQuestions} ans
                          </span>
                        ) : (
                          <span className="font-medium text-stone-400 dark:text-stone-500">
                            No answers
                          </span>
                        )}
                        {testHasExplanations && (
                          <>
                            <span className="text-stone-300 dark:text-stone-700 select-none">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                              <Sparkles className="w-2.5 h-2.5 shrink-0" />
                              Explained
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex justify-end items-center gap-0.5 opacity-100 transition-opacity">
                      {[
                        {
                          icon: Eye,
                          title: 'Full preview',
                          onClick: () => onPreview?.(test),
                          tone: 'default',
                        },
                        ...(archiveView
                          ? [
                              {
                                icon: changesLocked ? LockKeyhole : ArchiveRestore,
                                title: changesLocked
                                  ? 'Restore locked — unlock changes first'
                                  : 'Restore as draft',
                                onClick: () => onRestore?.(test),
                                disabled: changesLocked,
                                tone: 'default',
                              },
                              {
                                icon: ArrowDownCircle,
                                title: 'Export JSON',
                                onClick: () => onExport?.(test.id),
                                tone: 'default',
                              },
                              {
                                icon: Trash2,
                                title: changesLocked
                                  ? 'Delete forever locked — unlock changes first'
                                  : 'Delete forever',
                                onClick: () => onDeleteForever?.(test),
                                disabled: changesLocked,
                                tone: 'fault',
                              },
                            ]
                          : [
                              {
                                icon: changesLocked ? LockKeyhole : Edit,
                                title: changesLocked
                                  ? 'Edit locked — unlock changes first'
                                  : 'Edit',
                                onClick: () => onEdit?.(test),
                                disabled: changesLocked,
                                tone: 'default',
                              },
                              {
                                icon: Copy,
                                title: 'Duplicate',
                                onClick: () => onDuplicate?.(test),
                                tone: 'default',
                              },
                              {
                                icon: ArrowDownCircle,
                                title: 'Export JSON',
                                onClick: () => onExport?.(test.id),
                                tone: 'default',
                              },
                              {
                                icon: Archive,
                                title: changesLocked
                                  ? 'Archive locked — unlock changes first'
                                  : 'Archive',
                                onClick: () => onArchive?.(test),
                                disabled: changesLocked,
                                tone: 'fault',
                              },
                            ]),
                      ].map(({ icon: Icon, title, onClick, tone, disabled }) => (
                        <button
                          key={title}
                          onClick={onClick}
                          title={title}
                          aria-label={title}
                          disabled={disabled}
                          className={cn(
                            'h-7 w-7 grid place-items-center rounded-md transition-colors duration-150 disabled:opacity-35 disabled:cursor-not-allowed active:scale-90',
                            tone === 'fault'
                              ? 'text-stone-500 dark:text-stone-400 hover:text-[rgb(var(--signal-fault))] hover:bg-[rgb(var(--signal-fault)/0.08)]'
                              : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/5'
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={6} className="py-20 text-center">
                <FileText className="w-8 h-8 mx-auto mb-3 text-stone-300 dark:text-stone-600" />
                <p className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                  {archiveView ? 'Nothing archived' : 'No tests found'}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
                  {archiveView
                    ? 'Archived tests stay here for 30 days.'
                    : 'Adjust your filters or create a new test to get started.'}
                </p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TestTable;
