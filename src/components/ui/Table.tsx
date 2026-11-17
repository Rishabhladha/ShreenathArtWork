'use client';

import React, { useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Loader2, AlertCircle } from 'lucide-react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  className?: string;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  error = null,
  emptyMessage = 'No records found.',
  onSort,
  className = '',
}: TableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [density, setDensity] = useState<'compact' | 'comfortable'>('comfortable');

  const handleSort = (key: string) => {
    let nextDir: 'asc' | 'desc' = 'asc';
    if (sortKey === key) {
      nextDir = sortDir === 'asc' ? 'desc' : 'asc';
    }
    setSortKey(key);
    setSortDir(nextDir);
    if (onSort) onSort(key, nextDir);
  };

  const padY = density === 'compact' ? 'py-2' : 'py-3.5';

  return (
    <div className={`w-full space-y-2 ${className}`}>
      {/* Density Toggle */}
      <div className="flex justify-end text-[11px] text-[#5C554C]">
        <div className="inline-flex items-center gap-1 bg-[#EDE6DA] p-0.5 rounded-gallery">
          <button
            type="button"
            onClick={() => setDensity('compact')}
            className={`px-2 py-0.5 rounded-xs transition-colors ${
              density === 'compact' ? 'bg-white font-semibold text-[#1A1613] shadow-xs' : 'text-[#5C554C]'
            }`}
          >
            Compact
          </button>
          <button
            type="button"
            onClick={() => setDensity('comfortable')}
            className={`px-2 py-0.5 rounded-xs transition-colors ${
              density === 'comfortable' ? 'bg-white font-semibold text-[#1A1613] shadow-xs' : 'text-[#5C554C]'
            }`}
          >
            Comfortable
          </button>
        </div>
      </div>

      <div className="border border-[#D9CDB8] rounded-card bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#FBF8F3] text-[#1A1613] border-b border-[#D9CDB8] sticky top-0 z-10">
              <tr>
                {columns.map((col) => {
                  const isSorted = sortKey === col.key;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-4 py-3 font-semibold uppercase tracking-wider text-[11px] ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1.5 hover:text-[#B58A3C] transition-colors focus-ring"
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="w-3.5 h-3.5 text-[#B58A3C]" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5 text-[#B58A3C]" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-[#8A8175]" />
                          )}
                        </button>
                      ) : (
                        <span>{col.header}</span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#EDE6DA]">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center text-[#8A8175]">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#B58A3C]" />
                      <span>Loading records...</span>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={columns.length} className="py-8 text-center text-[#A63A2B]">
                    <div className="flex items-center justify-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      <span>{error}</span>
                    </div>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center text-[#8A8175]">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                data.map((row) => (
                  <tr
                    key={keyExtractor(row)}
                    className="hover:bg-[#FBF8F3] transition-colors"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 ${padY} text-[#1A1613] ${
                          col.align === 'right'
                            ? 'text-right font-medium'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        } ${col.className || ''}`}
                      >
                        {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key] as React.ReactNode}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
