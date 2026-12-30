import { useMemo, useState } from 'react';
import { ActivityLogEntry } from '../../types';

interface AdminActivityLogProps {
  logs: ActivityLogEntry[];
}

export function AdminActivityLog({ logs }: AdminActivityLogProps) {
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (entityFilter !== 'all' && entry.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.entityId.toLowerCase().includes(q)
      );
    });
  }, [logs, entityFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-[#111111]/14 pb-5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search action, actor email, or summary…"
          className="h-10 min-w-[220px] flex-1 border border-[#111111]/25 bg-transparent px-3.5 text-sm text-[#111111] placeholder-[#6B665F] outline-none focus:border-[#111111]"
        />
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="h-10 border border-[#111111]/25 bg-[#F2F0EB] px-3 text-xs uppercase tracking-[0.14em] text-[#111111] outline-none"
        >
          <option value="all">All Entities</option>
          <option value="product">Products</option>
          <option value="collection">Collections</option>
          <option value="campaign">Campaigns</option>
          <option value="inventory">Inventory</option>
          <option value="order">Orders</option>
          <option value="promotion">Promotions</option>
          <option value="settings">Settings</option>
          <option value="admin">Admins</option>
          <option value="seed">Seeds</option>
        </select>
        {(search || entityFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setEntityFilter('all');
            }}
            className="h-10 border border-[#111111]/25 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#4B4742] hover:border-[#111111] hover:text-[#111111]"
          >
            Reset
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#111111]/12 py-14 text-center text-sm text-[#595651]">
          No audit log entries match your filter.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#111111]/12">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#111111]/12 bg-[#EAE6DE] font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#595651]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-[#595651]">
                    {entry.createdAt || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="border border-[#111111]/20 px-2 py-0.5 font-mono-tabular text-[10px] uppercase">
                      {entry.entityType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#111111]">{entry.summary}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-[#595651]">
                    {entry.actorEmail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
