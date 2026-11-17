'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, Clock, ArrowRight, Sparkles } from 'lucide-react';
import { formatPrice } from '@/lib/money';

interface SearchResultItem {
  id: string;
  title: string;
  slug: string;
  image: string;
  category: string;
  price: number;
  compareAtPrice?: number | null;
  inStock: boolean;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const POPULAR_SEARCHES = [
  'Kamal Talai Pichwai',
  'Shreenathji Sanctum Portrait',
  '24K Gold Leaf Miniature',
  'Shrinathji Cow & Gopi Art',
  'Yamunaji Miniature',
];

export function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    if (isOpen) {
      try {
        const saved = localStorage.getItem('saw_recent_searches');
        if (saved) {
          const parsed = JSON.parse(saved);
          queueMicrotask(() => setRecentSearches(parsed));
        }
      } catch {
        // ignore
      }
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Debounced search (250ms)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      const resetTimer = setTimeout(() => {
        setResults([]);
        setLoading(false);
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (res.ok && data.results) {
          setResults(data.results);
        }
      } catch (err) {
        console.error('Live search error:', err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const saveToRecent = (searchTerm: string) => {
    try {
      const updated = [searchTerm, ...recentSearches.filter((s) => s !== searchTerm)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('saw_recent_searches', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleSelectQuery = (term: string) => {
    saveToRecent(term);
    onClose();
    router.push(`/catalog?search=${encodeURIComponent(term)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      handleSelectQuery(query.trim());
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Artworks"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#1A1613]/70 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-2xl bg-white rounded-md border border-[#D9CDB8] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <form onSubmit={handleSubmit} className="flex items-center px-4 py-3.5 border-b border-[#EDE6DA] gap-3">
          <Search className="w-5 h-5 text-[#B58A3C] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by deity, motif, medium (e.g. Pichwai, Gold Leaf, Shreenathji)..."
            className="flex-1 text-sm sm:text-base text-[#1A1613] placeholder:text-[#8A8175] bg-transparent border-none outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[#8A8175] hover:text-[#1A1613]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#8A8175] hover:text-[#1A1613] px-2 py-1 rounded-xs bg-[#EDE6DA] font-mono"
          >
            ESC
          </button>
        </form>

        {/* Content Body */}
        <div className="max-h-[60vh] overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Live Search Results */}
          {loading ? (
            <div className="py-8 text-center text-xs text-[#8A8175]">
              <div className="w-5 h-5 border-2 border-[#B58A3C] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <span>Searching gallery archives...</span>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8A8175]">
                Matching Paintings ({results.length})
              </span>
              <div className="divide-y divide-[#EDE6DA]">
                {results.map((product) => (
                  <Link
                    key={product.id}
                    href={`/product/${product.slug}`}
                    onClick={() => {
                      saveToRecent(product.title);
                      onClose();
                    }}
                    className="flex items-center gap-4 py-2.5 px-2 hover:bg-[#FBF8F3] rounded-xs transition-colors group"
                  >
                    <div className="w-12 h-14 bg-[#FAF7EE] border border-[#D9CDB8] rounded-xs overflow-hidden relative shrink-0">
                      <Image
                        src={product.image}
                        alt={product.title}
                        fill
                        className="object-contain p-0.5"
                        sizes="48px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1A1613] group-hover:text-[#B58A3C] truncate">
                        {product.title}
                      </p>
                      <p className="text-[11px] text-[#8A8175]">{product.category}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-[#1A1613] font-mono">
                        {formatPrice(product.price)}
                      </p>
                      <span className="text-[10px] text-[#4F6B57]">In Stock</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : query.trim().length >= 2 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-serif text-[#1A1613]">No artworks found matching &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-[#8A8175]">
                Try searching for broader keywords like &ldquo;Pichwai&rdquo;, &ldquo;Shreenathji&rdquo;, or &ldquo;Miniature&rdquo;.
              </p>
            </div>
          ) : null}

          {/* Recent Searches */}
          {query.trim().length < 2 && recentSearches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#8A8175]">
                <span className="font-semibold uppercase tracking-wider">Recent Searches</span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentSearches([]);
                    localStorage.removeItem('saw_recent_searches');
                  }}
                  className="hover:text-[#1A1613] text-[11px]"
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleSelectQuery(term)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FBF8F3] hover:bg-[#EDE6DA] border border-[#D9CDB8] text-xs text-[#1A1613] rounded-xs transition-colors"
                  >
                    <Clock className="w-3 h-3 text-[#8A8175]" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popular Curated Searches */}
          {query.trim().length < 2 && (
            <div className="space-y-2.5 pt-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8A8175] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#B58A3C]" />
                <span>Popular Gallery Motifs</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {POPULAR_SEARCHES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSelectQuery(item)}
                    className="px-3 py-1 bg-[#FBF8F3] hover:bg-[#EDE6DA] border border-[#D9CDB8] text-xs text-[#1A1613] rounded-xs transition-colors"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Link to Full Catalog */}
        <div className="p-3 bg-[#FBF8F3] border-t border-[#EDE6DA] flex justify-between items-center text-xs text-[#5C554C]">
          <span>Press ESC to exit</span>
          <button
            type="button"
            onClick={() => handleSelectQuery(query || 'all')}
            className="flex items-center gap-1 text-[#B58A3C] hover:text-[#8C6A2A] font-medium"
          >
            <span>View All Artwork in Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
