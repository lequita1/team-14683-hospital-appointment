'use client';

import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import {
  formatDateKeyLabel,
  formatTimeRange,
  isFutureIso,
  toLocalDateKey,
} from '@/lib/date';
import type { Slot } from '@/types/api';

export interface SlotPickerProps {
  slots: Slot[];
  selectedSlotId: string;
  onSelectSlot: (slot: Slot) => void;
  onClearSelection?: () => void;
  loading?: boolean;
  excludeSlotId?: string;
}

export function SlotPicker({
  slots,
  selectedSlotId,
  onSelectSlot,
  onClearSelection,
  loading = false,
  excludeSlotId,
}: SlotPickerProps) {
  const availableSlots = useMemo(
    () =>
      slots.filter(
        (slot) =>
          slot.status === 'available' &&
          slot.id !== excludeSlotId &&
          isFutureIso(slot.startAt)
      ),
    [slots, excludeSlotId]
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of availableSlots) {
      const key = toLocalDateKey(slot.startAt);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(slot);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [availableSlots]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>('');

  useEffect(() => {
    if (groupedByDate.length === 0) {
      setSelectedDateKey('');
      return;
    }

    if (selectedSlotId) {
      const matched = availableSlots.find((s) => s.id === selectedSlotId);
      if (matched) {
        setSelectedDateKey(toLocalDateKey(matched.startAt));
        return;
      }
    }

    setSelectedDateKey((prev) =>
      prev && groupedByDate.some(([k]) => k === prev) ? prev : groupedByDate[0][0]
    );
  }, [groupedByDate, selectedSlotId, availableSlots]);

  if (loading) {
    return <LoadingState label="Loading available appointment dates and time slots..." />;
  }

  if (groupedByDate.length === 0) {
    return (
      <EmptyState
        title="No open slots available"
        description="This clinician currently has no available upcoming time slots. Please check back later or choose another clinician."
      />
    );
  }

  const activeSlots =
    groupedByDate.find(([dateKey]) => dateKey === selectedDateKey)?.[1] ??
    groupedByDate[0][1];

  return (
    <div className="space-y-5">
      <div>
        <p
          id="slot-date-heading"
          className="mb-2.5 text-sm font-medium text-slate-800"
        >
          1. Choose an available date
        </p>
        <div
          role="group"
          aria-labelledby="slot-date-heading"
          className="flex flex-wrap gap-2"
        >
          {groupedByDate.map(([dateKey, daySlots]) => {
            const isSelected = dateKey === selectedDateKey;
            return (
              <button
                key={dateKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedDateKey(dateKey);
                  if (selectedSlotId) {
                    const currentSlot = availableSlots.find(
                      (s) => s.id === selectedSlotId
                    );
                    if (
                      !currentSlot ||
                      toLocalDateKey(currentSlot.startAt) !== dateKey
                    ) {
                      onClearSelection?.();
                    }
                  }
                }}
                className={`rounded-xl border px-3.5 py-2 text-left text-sm transition-colors ${
                  isSelected
                    ? 'border-[#0f4c81] bg-[#0f4c81] font-semibold text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span className="block">{formatDateKeyLabel(dateKey)}</span>
                <span
                  className={`block text-xs ${
                    isSelected ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {daySlots.length} {daySlots.length === 1 ? 'slot' : 'slots'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p
          id="slot-time-heading"
          className="mb-2.5 text-sm font-medium text-slate-800"
        >
          2. Choose an available time slot
        </p>
        <div
          role="group"
          aria-labelledby="slot-time-heading"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3"
        >
          {activeSlots.map((slot) => {
            const isSelected = slot.id === selectedSlotId;
            return (
              <button
                key={slot.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectSlot(slot)}
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'border-[#0f4c81] bg-blue-50 text-[#0f4c81] ring-2 ring-[#0f4c81]'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                {formatTimeRange(slot.startAt, slot.endAt)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
