import { useState } from 'react';

function formatRelativeDate(value) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Saved';

  const seconds = Math.round((timestamp - Date.now()) / 1000);
  if (Math.abs(seconds) < 60) return 'Just now';

  const units = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  const [unit, unitSeconds] = units.find(([, size]) => Math.abs(seconds) >= size);
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(
    Math.round(seconds / unitSeconds),
    unit,
  );
}
function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function HistorySidebar({
  items,
  activeId,
  collapsed,
  mobileOpen,
  loading,
  error,
  onToggle,
  onClose,
  onNewQuestion,
  onSelect,
  onRetry,
  onDelete,
}) {
  const isCollapsed = collapsed && !mobileOpen;
  const [search, setSearch] = useState('');
  const visibleItems = items.filter((item) => (
    String(item.question || '').toLowerCase().includes(search.toLowerCase())
  ));

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="history-sidebar-backdrop"
          onClick={onClose}
          aria-label="Close history sidebar"
        />
      )}
      <aside
        id="workspace-history-sidebar"
        className={`history-sidebar${isCollapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="Saved question history"
      >
        <div className="history-sidebar-heading">
          {!isCollapsed && (
            <div>
              <p className="history-eyebrow">YOUR LIBRARY</p>
              <h2>History</h2>
            </div>
          )}
          <button
            type="button"
            className="history-sidebar-toggle"
            onClick={mobileOpen ? onClose : onToggle}
            aria-label={mobileOpen ? 'Close history sidebar' : isCollapsed ? 'Expand history sidebar' : 'Collapse history sidebar'}
            title={mobileOpen ? 'Close history' : isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {mobileOpen ? (
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path
                  d={isCollapsed ? 'm8 4 6 6-6 6' : 'm12 4-6 6 6 6'}
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>
        </div>

        <button
          type="button"
          className="history-new-question"
          onClick={() => {
            onNewQuestion();
            onClose();
          }}
          title={isCollapsed ? 'New Question' : undefined}
        >
          <PlusIcon />
          {!isCollapsed && <span>New Question</span>}
        </button>

        {!isCollapsed && items.length > 0 && (
          <label className="sr-only" htmlFor="history-search">Search saved questions</label>
        )}
        {!isCollapsed && items.length > 0 && (
          <input
            id="history-search"
            className="history-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search history"
          />
        )}

        {error && !isCollapsed && (
          <div className="history-load-error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={onRetry}>Retry</button>
          </div>
        )}

        <div className="history-list" aria-label="Past questions">
          {loading && !isCollapsed && (
            <p className="history-empty">Loading saved questions...</p>
          )}
          {!loading && !items.length && !error && !isCollapsed && (
            <p className="history-empty">Your saved questions will appear here.</p>
          )}
          {!loading && items.length > 0 && !visibleItems.length && !isCollapsed && (
            <p className="history-empty">No saved questions match your search.</p>
          )}
          {visibleItems.map((item, index) => {
            const itemId = item._id || `${item.createdAt || 'saved'}-${index}`;
            const isActive = Boolean(activeId && item._id && activeId === item._id);
            const question = typeof item.question === 'string' && item.question.trim()
              ? item.question
              : 'Untitled question';

            return (
              <div key={itemId} className="history-item-row">
                <button
                  type="button"
                  className={`history-item${isActive ? ' is-active' : ''}`}
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  title={question}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {isCollapsed ? (
                    <span className="history-collapsed-index">{String(index + 1).padStart(2, '0')}</span>
                  ) : (
                    <>
                      <span className="history-item-question">{question}</span>
                      <span className="history-item-meta">
                        <time dateTime={item.createdAt || undefined} title={item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}>
                          {formatRelativeDate(item.createdAt)}
                        </time>
                        <span className="history-mode-badge">{item.mode === 'code' ? 'Code' : 'Explain'}</span>
                      </span>
                    </>
                  )}
                </button>
                {!isCollapsed && item._id && (
                  <button
                    type="button"
                    className="history-item-delete"
                    aria-label={`Delete saved question: ${question}`}
                    onClick={() => onDelete(item)}
                  >
                    Delete
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}
