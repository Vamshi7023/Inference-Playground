import { type ErrorType, getErrorMessage } from '../hooks/useStreamingInference';

interface PerformanceMetricsProps {
  tokenCount: number;
  tokensPerSecond: number;
  elapsedTime: number;
  isStreaming: boolean;
  error: string | null;
  errorType: ErrorType | null;
  onRetry: () => void;
  simulateFailure: 'network' | 'timeout' | null;
  onSimulateFailureChange: (value: 'network' | 'timeout' | null) => void;
}

function formatTime(seconds: number) {
  if (seconds < 1) return '0.0s';
  return `${seconds.toFixed(1)}s`;
}

export default function PerformanceMetrics({
  tokenCount: _tokenCount,
  tokensPerSecond: _tokensPerSecond,
  elapsedTime: _elapsedTime,
  isStreaming: _isStreaming,
  error: _error,
  errorType: _errorType,
  onRetry: _onRetry,
  simulateFailure,
  onSimulateFailureChange,
}: PerformanceMetricsProps) {
  void _tokenCount; void _tokensPerSecond; void _elapsedTime;
  void _isStreaming; void _error; void _errorType; void _onRetry;
  return (
    <>
      {/* Failure Simulation Toggle (header widget) */}
      <FailureSimToggle
        simulateFailure={simulateFailure}
        onSimulateFailureChange={onSimulateFailureChange}
      />
    </>
  );
}

/* ---- Sub-components ---- */

interface FailureSimToggleProps {
  simulateFailure: 'network' | 'timeout' | null;
  onSimulateFailureChange: (value: 'network' | 'timeout' | null) => void;
}

export function FailureSimToggle({ simulateFailure, onSimulateFailureChange }: FailureSimToggleProps) {
  return (
    <div className="failure-sim" id="failure-sim">
      <label className="failure-sim-label" htmlFor="sim-failure-select">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        Test
      </label>
      <select
        id="sim-failure-select"
        className="failure-sim-select"
        value={simulateFailure || ''}
        onChange={(e) =>
          onSimulateFailureChange(e.target.value ? (e.target.value as 'network' | 'timeout') : null)
        }
        aria-label="Simulate failure mode"
      >
        <option value="">No failure</option>
        <option value="network">Network drop</option>
        <option value="timeout">Model timeout</option>
      </select>
    </div>
  );
}

interface MetricsBarProps {
  tokenCount: number;
  tokensPerSecond: number;
  elapsedTime: number;
  isStreaming: boolean;
}

export function MetricsBar({ tokenCount, tokensPerSecond, elapsedTime, isStreaming }: MetricsBarProps) {
  if (tokenCount <= 0 && !isStreaming) return null;

  return (
    <div
      className="metrics-bar"
      id="metrics-bar"
      role="status"
      aria-live="polite"
      aria-label={`${tokenCount} tokens, ${tokensPerSecond.toFixed(1)} tokens per second, ${formatTime(elapsedTime)} elapsed`}
    >
      <div className="metric" id="metric-tokens">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
        <span className="metric-value">{tokenCount}</span>
        <span className="metric-label">tokens</span>
      </div>
      <div className="metric-divider" aria-hidden="true" />
      <div className="metric" id="metric-tps">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
        <span className="metric-value">{tokensPerSecond.toFixed(1)}</span>
        <span className="metric-label">tok/s</span>
      </div>
      <div className="metric-divider" aria-hidden="true" />
      <div className="metric" id="metric-time">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        <span className="metric-value">{formatTime(elapsedTime)}</span>
        <span className="metric-label">elapsed</span>
      </div>
    </div>
  );
}

interface ErrorDisplayProps {
  error: string;
  errorType: ErrorType | null;
  onRetry: () => void;
}

export function ErrorDisplay({ error, errorType, onRetry }: ErrorDisplayProps) {
  return (
    <div className="error-display" id="error-display" role="alert">
      <div className="error-icon-wrap" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="error-content">
        <span className="error-message">
          {errorType ? getErrorMessage(errorType, error) : error}
        </span>
        <button
          className="retry-btn"
          id="retry-btn"
          onClick={onRetry}
          aria-label="Retry inference"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <polyline points="1 4 1 10 7 10" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
          Retry
        </button>
      </div>
    </div>
  );
}
