'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { DoctorCard } from '@/components/patient/DoctorCard';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { LoadingState } from '@/components/ui/LoadingState';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { listClinicians, listSpecialties } from '@/services/clinician.service';
import type { ApiMeta, Clinician } from '@/types/api';

function DoctorsPageContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const initialSpecialty = searchParams.get('specialty') ?? '';
  const { isDemoSession } = useAuth();

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpecialty);
  const [page, setPage] = useState(1);

  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [meta, setMeta] = useState<ApiMeta | undefined>(undefined);
  const [source, setSource] = useState<'api' | 'mock'>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void listSpecialties({
      useMockOnly: isDemoSession,
      signal: controller.signal,
    })
      .then((res) => {
        if (!controller.signal.aborted) {
          setSpecialties(res.data);
        }
      })
      .catch(() => {
        // Specialty dropdown failure should not block directory search.
      });

    return () => controller.abort();
  }, [isDemoSession]);

  const loadClinicians = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listClinicians(
          {
            search: appliedSearch || undefined,
            specialty: selectedSpecialty || undefined,
            page,
            limit: 12,
          },
          {
            useMockOnly: isDemoSession,
            signal,
          }
        );
        if (signal?.aborted) return;
        setClinicians(res.data);
        setMeta(res.meta);
        setSource(res.source);
        if (res.meta && res.meta.totalPages > 0 && page > res.meta.totalPages) {
          setPage(1);
        }
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Unable to load the clinician directory right now.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [appliedSearch, selectedSpecialty, page, isDemoSession]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadClinicians(controller.signal);
    return () => controller.abort();
  }, [loadClinicians]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  function handleClearFilters() {
    setSearchInput('');
    setAppliedSearch('');
    setSelectedSpecialty('');
    setPage(1);
  }

  const hasFilters = Boolean(appliedSearch || selectedSpecialty);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
          Clinician Directory
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Find a Doctor
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search active clinicians by name, specialty, or outpatient department
          and check available time slots.
        </p>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-6">
            <Input
              label="Search clinicians"
              type="search"
              placeholder="Search by doctor name, specialty, or department"
              value={searchInput}
              onChange={(e) => {
                const value = e.target.value;
                setSearchInput(value);
                if (value.trim() === '' && appliedSearch !== '') {
                  setAppliedSearch('');
                  setPage(1);
                }
              }}
            />
          </div>

          <div className="md:col-span-4">
            <Select
              label="Filter by specialty"
              placeholder="All specialties"
              value={selectedSpecialty}
              onChange={(e) => {
                setSelectedSpecialty(e.target.value);
                setPage(1);
              }}
              options={specialties.map((spec) => ({ value: spec, label: spec }))}
            />
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit" className="w-full md:w-auto">
              Search
            </Button>
            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={handleClearFilters}
              >
                Reset
              </Button>
            )}
          </div>
        </form>
      </section>

      {source === 'mock' && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Showing fictional clinician directory records aligned with the API
            contract while directory endpoints are unavailable.
          </p>
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Unable to load clinicians"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadClinicians()}
            >
              Retry
            </Button>
          }
        >
          <p>{error}</p>
        </Alert>
      )}

      <div aria-live="polite" className="text-sm text-slate-600">
        {!loading &&
          !error &&
          `Showing ${clinicians.length}${
            meta && meta.total > clinicians.length ? ` of ${meta.total}` : ''
          } ${
            (meta?.total ?? clinicians.length) === 1 ? 'clinician' : 'clinicians'
          }${selectedSpecialty ? ` in ${selectedSpecialty}` : ''}${
            appliedSearch ? ` matching "${appliedSearch}"` : ''
          }.`}
      </div>

      {loading ? (
        <LoadingState label="Searching clinician directory..." />
      ) : clinicians.length === 0 ? (
        <EmptyState
          title="No clinicians found"
          description="Try clearing your search terms or selecting a different specialty."
          action={
            hasFilters ? (
              <Button variant="outline" onClick={handleClearFilters}>
                Clear all filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {clinicians.map((clinician) => (
            <DoctorCard key={clinician.id} clinician={clinician} />
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <nav
          aria-label="Clinician directory pagination"
          className="flex items-center justify-between border-t border-slate-200 pt-4"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="text-sm text-slate-700">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= meta.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}

export default function DoctorsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading clinician directory..." />}>
      <DoctorsPageContent />
    </Suspense>
  );
}
