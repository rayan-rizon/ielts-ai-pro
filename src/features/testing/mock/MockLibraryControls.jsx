import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Input } from '@/components/ui/input';
import { NUM, TILE } from '@/features/dashboard/components/primitives';

export default function MockLibraryControls({
  searchQuery,
  setSearchQuery,
  activeTab,
  setActiveTab,
  tabs,
  counts,
  placeholder = 'Find a mock set...',
}) {
  return (
    <div
      className={cn(
        TILE,
        'flex flex-col gap-2 p-2 sm:flex-row sm:items-center sm:justify-between sm:p-2.5'
      )}
    >
      <div className="group relative w-full sm:max-w-xs">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 transition-colors duration-150 group-focus-within:text-[#5a63df] dark:group-focus-within:text-[#afb5ff]"
        />
        <Input
          type="search"
          aria-label="Search mock test sets"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-9 rounded-lg border-[#e2e5f2] bg-white pl-9 pr-8 text-xs font-semibold placeholder:text-slate-400 focus-visible:border-[#5a63df]/50 focus-visible:ring-[#5a63df]/20 dark:border-white/10 dark:bg-[#131315] dark:placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-[color,transform] duration-150 hover:text-slate-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:text-slate-500 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      <div
        role="tablist"
        aria-label="Filter mock test sets"
        className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg border border-[#e2e5f2] bg-white p-0.5 dark:border-white/10 dark:bg-white/4"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const count = counts?.[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
                isActive
                  ? 'bg-[#5a63df] text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white'
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof count === 'number' ? (
                <span
                  className={cn(
                    NUM,
                    'rounded px-1 py-px text-[10px] font-bold leading-none',
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#f4f3fb] text-slate-500 dark:bg-white/[0.07] dark:text-slate-400'
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
