'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiClientError, checkApiHealth, getApiBaseUrl } from '@/lib/api';
import type { HealthStatusData } from '@/types/api';

type CheckState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: HealthStatusData; message?: string }
  | { kind: 'error'; code: string; message: string };

export function ApiStatusCard() {
  const [state, setState] = useState<CheckState>({ kind: 'loading' });
  const apiBaseUrl = getApiBaseUrl();

  const runCheck = useCallback(async (signal?: AbortSignal) => {
    setState({ kind: 'loading' });
    try {
      const response = await checkApiHealth(signal);
      if (signal?.aborted) return;
      setState({
        kind: 'ok',
        data: response.data,
        message: response.message,
      });
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof ApiClientError) {
        setState({ kind: 'error', code: err.code, message: err.message });
      } else {
        setState({
          kind: 'error',
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the API service right now.',
        });
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void runCheck(controller.signal);
    return () => controller.abort();
  }, [runCheck]);

  const badgeStyles =
    state.kind === 'ok'
      ? state.data.dbStatus === 'connected'
        ? {
            backgroundColor: 'var(--status-ok-bg)',
            color: 'var(--status-ok-text)',
            borderColor: 'var(--status-ok-border)',
          }
        : {
            backgroundColor: 'var(--status-warn-bg)',
            color: 'var(--status-warn-text)',
            borderColor: 'var(--status-warn-border)',
          }
      : state.kind === 'error'
        ? {
            backgroundColor: 'var(--status-err-bg)',
            color: 'var(--status-err-text)',
            borderColor: 'var(--status-err-border)',
          }
        : {
            backgroundColor: 'var(--surface-subtle)',
            color: 'var(--brand-primary)',
            borderColor: 'var(--border-default)',
          };

  const badgeLabel =
    state.kind === 'loading'
      ? 'Checking...'
      : state.kind === 'ok'
        ? state.data.dbStatus === 'connected'
          ? 'API & Database Connected'
          : `API Online (DB: ${state.data.dbStatus})`
        : 'API Offline / Unreachable';

  return (
    <section
      aria-labelledby="api-status-heading"
      className="rounded-xl border border-slate-300 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="api-status-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Backend Service Status
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Endpoint:{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
              {apiBaseUrl}/health
            </code>
          </p>
        </div>

        <span
          role="status"
          aria-live="polite"
          style={badgeStyles}
          className="inline-flex w-fit items-center rounded-full border px-3 py-1 text-xs font-semibold"
        >
          {badgeLabel}
        </span>
      </div>

      <div className="mt-4 text-sm text-slate-700" aria-live="polite">
        {state.kind === 'loading' && (
          <p>Contacting the backend health check endpoint...</p>
        )}

        {state.kind === 'ok' && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium text-slate-500">API Status</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {state.data.status}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium text-slate-500">Database</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {state.data.dbStatus}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs font-medium text-slate-500">Checked At</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-900">
                {state.data.timestamp}
              </dd>
            </div>
          </dl>
        )}

        {state.kind === 'error' && (
          <div
            className="rounded-lg border p-3 text-sm"
            style={{
              backgroundColor: 'var(--status-err-bg)',
              color: 'var(--status-err-text)',
              borderColor: 'var(--status-err-border)',
            }}
          >
            <p className="font-semibold">Error ({state.code})</p>
            <p className="mt-1">{state.message}</p>
          </div>
        )}
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={state.kind === 'loading'}
          className="inline-flex items-center rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0b3a63] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state.kind === 'loading' ? 'Checking status...' : 'Retry status check'}
        </button>
      </div>
    </section>
  );
}
