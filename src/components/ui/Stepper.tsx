'use client';

import React from 'react';
import { Check } from 'lucide-react';

export interface StepItem {
  id: number | string;
  title: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  activeStep: number; // 0-indexed
  onStepClick?: (stepIndex: number) => void;
  className?: string;
}

export function Stepper({
  steps,
  activeStep,
  onStepClick,
  className = '',
}: StepperProps) {
  return (
    <nav aria-label="Progress" className={`w-full select-none ${className}`}>
      <ol className="flex items-center justify-between w-full">
        {steps.map((step, idx) => {
          const isCompleted = idx < activeStep;
          const isCurrent = idx === activeStep;
          const isClickable = onStepClick && idx <= activeStep;

          return (
            <li
              key={step.id}
              className={`relative flex-1 ${
                idx !== steps.length - 1 ? 'pr-4 sm:pr-8' : ''
              }`}
            >
              <div className="flex items-center">
                {/* Step Circle / Check */}
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => onStepClick && onStepClick(idx)}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-mono text-xs font-semibold transition-colors focus-ring shrink-0 ${
                    isCompleted
                      ? 'bg-[#1A1613] text-[#FBF8F3] hover:bg-[#B58A3C]'
                      : isCurrent
                      ? 'border-2 border-[#B58A3C] text-[#B58A3C] bg-white'
                      : 'border border-[#D9CDB8] text-[#8A8175] bg-[#FBF8F3]'
                  } ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 text-white" strokeWidth={2.5} />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </button>

                {/* Step Title on desktop */}
                <div className="ml-3 hidden sm:block text-left">
                  <p
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      isCurrent
                        ? 'text-[#1A1613]'
                        : isCompleted
                        ? 'text-[#5C554C]'
                        : 'text-[#8A8175]'
                    }`}
                  >
                    {step.title}
                  </p>
                  {step.description && (
                    <p className="text-[11px] text-[#8A8175]">{step.description}</p>
                  )}
                </div>

                {/* Connecting Line */}
                {idx !== steps.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 ml-4 sm:ml-6 transition-colors ${
                      isCompleted ? 'bg-[#1A1613]' : 'bg-[#D9CDB8]'
                    }`}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
