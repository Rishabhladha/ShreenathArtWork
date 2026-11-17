'use client';

import React, { useState, useEffect } from 'react';
import { HelpCircle, MessageSquare, Plus, CheckCircle2, AlertCircle } from 'lucide-react';

interface QuestionItem {
  id: string;
  question: string;
  askedByName?: string | null;
  answer?: string | null;
  createdAt: string;
}

interface ProductQASectionProps {
  productId: string;
  artworkTitle: string;
}

export function ProductQASection({ productId, artworkTitle }: ProductQASectionProps) {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [askedByName, setAskedByName] = useState('');
  const [askedByEmail, setAskedByEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    fetch(`/api/questions?productId=${productId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.questions) setQuestions(data.questions);
      })
      .catch((err) => console.error('Failed to load questions', err))
      .finally(() => setLoading(false));
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim() || !askedByName.trim() || !askedByEmail.trim()) {
      setFeedback({ type: 'error', message: 'Please complete all required fields.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          question: questionText.trim(),
          askedByName: askedByName.trim(),
          askedByEmail: askedByEmail.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: data.message || 'Thank you! Your inquiry was sent to the curator.',
        });
        setQuestionText('');
        setFormOpen(false);
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to submit inquiry.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error. Please try again later.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="pt-8 border-t border-[#D9CDB8] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Collector Inquiries & Provenance
          </span>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1A1613] mt-1">
            Questions & Answers ({questions.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(!formOpen)}
          className="btn-secondary text-xs py-2 px-4 flex items-center gap-2 self-start sm:self-center"
        >
          <Plus className="w-4 h-4 text-[#B58A3C]" />
          <span>Ask Curator About This Piece</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-sm border text-xs flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-[#4F6B57]/10 border-[#4F6B57] text-[#4F6B57]'
              : 'bg-[#A63A2B]/10 border-[#A63A2B] text-[#A63A2B]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Ask Question Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-5 bg-white border border-[#D9CDB8] rounded-md space-y-4 animate-in fade-in duration-200"
        >
          <h3 className="font-serif text-sm font-semibold text-[#1A1613]">
            Submit a Question to Nathdwara Curators for &ldquo;{artworkTitle}&rdquo;
          </h3>

          <div>
            <label className="block text-xs font-medium text-[#1A1613] mb-1">
              Your Question (materials, authentication, auspicious placement, custom sizes) *
            </label>
            <textarea
              rows={3}
              required
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="e.g. Is the gold leaf 24-karat genuine foil? Can this be consecrated before dispatch?"
              className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={askedByName}
                onChange={(e) => setAskedByName(e.target.value)}
                placeholder="Collector Name"
                className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                Your Email Address (for curator response) *
              </label>
              <input
                type="email"
                required
                value={askedByEmail}
                onChange={(e) => setAskedByEmail(e.target.value)}
                placeholder="collector@example.com"
                className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EDE6DA]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-6 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Send Question'}
            </button>
          </div>
        </form>
      )}

      {/* Questions List */}
      {loading ? (
        <div className="py-6 text-xs text-[#8A8175]">Loading questions...</div>
      ) : questions.length === 0 ? (
        <div className="p-6 bg-[#FBF8F3] border border-[#D9CDB8] rounded-sm text-center text-xs text-[#8A8175] space-y-1">
          <HelpCircle className="w-5 h-5 mx-auto text-[#B58A3C]" />
          <p className="font-semibold text-[#1A1613]">No questions yet for this artwork.</p>
          <p>Have an inquiry about sizing, wood framing or iconography? Ask our curators above.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <div key={q.id} className="p-4 bg-white border border-[#D9CDB8] rounded-sm space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="font-bold font-mono text-xs text-[#B58A3C]">Q:</span>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#1A1613]">{q.question}</p>
                  {q.askedByName && (
                    <span className="text-[11px] text-[#8A8175]">Asked by {q.askedByName}</span>
                  )}
                </div>
              </div>

              {q.answer && (
                <div className="flex items-start gap-2.5 pl-5 pt-2 border-t border-[#EDE6DA] text-xs">
                  <span className="font-bold font-mono text-xs text-[#4F6B57]">A:</span>
                  <div className="space-y-0.5 text-[#5C554C]">
                    <p className="leading-relaxed">{q.answer}</p>
                    <span className="text-[10px] text-[#8A8175] block">
                      — Nathdwara Gallery Curator
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
