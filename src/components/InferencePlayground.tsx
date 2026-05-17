import { useState, useRef, useEffect, useCallback } from 'react';
import TextInputPanel from './TextInputPanel';
import AudioInputPanel from './AudioInputPanel';
import { FailureSimToggle, MetricsBar, ErrorDisplay } from './PerformanceMetrics';
import { useStreamingInference } from '../hooks/useStreamingInference';

type InputMode = 'text' | 'audio';

export default function InferencePlayground() {
  const [mode, setMode] = useState<InputMode>('text');
  const [textInput, setTextInput] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [simulateFailure, setSimulateFailure] = useState<'network' | 'timeout' | null>(null);
  const responseRef = useRef<HTMLDivElement>(null);

  const {
    response, isStreaming, error, errorType,
    tokenCount, tokensPerSecond, elapsedTime,
    startStreaming, stopStreaming, resetState, retry,
  } = useStreamingInference({
    simulateFailure,
    onToken: () => {
      if (responseRef.current) responseRef.current.scrollTop = responseRef.current.scrollHeight;
    },
  });

  useEffect(() => {
    if (responseRef.current && isStreaming) responseRef.current.scrollTop = responseRef.current.scrollHeight;
  }, [response, isStreaming]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && isStreaming) stopStreaming(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isStreaming, stopStreaming]);

  const handleSubmit = useCallback(() => {
    if (mode === 'text') { if (!textInput.trim()) return; startStreaming(textInput.trim()); }
    else { if (!audioBlob) return; startStreaming(audioBlob); }
  }, [mode, textInput, audioBlob, startStreaming]);

  const handleReset = useCallback(() => { resetState(); setTextInput(''); setAudioBlob(null); }, [resetState]);

  const canSubmit = !isStreaming && ((mode === 'text' && textInput.trim().length > 0) || (mode === 'audio' && audioBlob !== null));

  const renderResponse = (text: string) => {
    if (!text) return null;
    return text.split('\n').map((line, i, arr) => {
      const processed = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      if (line.startsWith('> ')) return <blockquote key={i} dangerouslySetInnerHTML={{ __html: processed.slice(2) }} />;
      if (line.startsWith('- ')) return <div key={i} className="response-list-item" dangerouslySetInnerHTML={{ __html: '• ' + processed.slice(2) }} />;
      return <span key={i}><span dangerouslySetInnerHTML={{ __html: processed }} />{i < arr.length - 1 && <br />}</span>;
    });
  };

  return (
    <div className="playground" id="inference-playground" role="main" aria-label="Inference Playground">
      <header className="playground-header" id="playground-header">
        <div className="header-left">
          <div className="header-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <h1>Inference Playground</h1>
            <p className="header-subtitle">Multi-modal AI inference with streaming responses</p>
          </div>
        </div>
        <div className="header-right-group">
          <FailureSimToggle simulateFailure={simulateFailure} onSimulateFailureChange={setSimulateFailure} />
          <div className="header-badge" aria-label="Streaming capability active">
            <span className="badge-dot" aria-hidden="true" /><span>Streaming</span>
          </div>
        </div>
      </header>

      <div className="playground-body" id="playground-body">
        <div className="input-panel" id="input-panel">
          <div className="panel-label" id="input-panel-label">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <span>Input</span>
          </div>

          <div className="mode-toggle" id="mode-toggle" role="tablist" aria-label="Input mode selection">
            <button className={`toggle-btn ${mode === 'text' ? 'active' : ''}`} id="text-mode-btn" role="tab"
              aria-selected={mode === 'text'} aria-controls="text-input-area" tabIndex={mode === 'text' ? 0 : -1}
              onClick={() => setMode('text')} disabled={isStreaming}
              onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setMode(mode === 'text' ? 'audio' : 'text'); } }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>Text</span>
            </button>
            <button className={`toggle-btn ${mode === 'audio' ? 'active' : ''}`} id="audio-mode-btn" role="tab"
              aria-selected={mode === 'audio'} aria-controls="audio-input-area" tabIndex={mode === 'audio' ? 0 : -1}
              onClick={() => setMode('audio')} disabled={isStreaming}
              onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setMode(mode === 'text' ? 'audio' : 'text'); } }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              <span>Audio</span>
            </button>
            <div className="toggle-slider" style={{ transform: `translateX(${mode === 'audio' ? '100%' : '0'})` }} aria-hidden="true" />
          </div>

          {mode === 'text' && <TextInputPanel textInput={textInput} onTextInputChange={setTextInput} onSubmit={handleSubmit} isStreaming={isStreaming} />}
          {mode === 'audio' && <AudioInputPanel audioBlob={audioBlob} onAudioBlobChange={setAudioBlob} isStreaming={isStreaming} />}

          <div className="action-bar" id="action-bar">
            <button className="reset-btn" id="reset-btn" onClick={handleReset} disabled={isStreaming && !response} aria-label="Reset playground">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              <span>Reset</span>
            </button>
            {isStreaming ? (
              <button className="stop-stream-btn" id="stop-stream-btn" onClick={stopStreaming} aria-label="Stop streaming (Escape)">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1" /></svg>
                <span>Stop</span><kbd className="kbd-hint">Esc</kbd>
              </button>
            ) : (
              <button className="submit-btn" id="submit-btn" onClick={handleSubmit} disabled={!canSubmit} aria-label="Run inference">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                <span>Run Inference</span>
              </button>
            )}
          </div>
        </div>

        <div className="response-panel" id="response-panel" aria-busy={isStreaming}>
          <div className="panel-label">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Response</span>
            {isStreaming && <span className="streaming-indicator" aria-hidden="true" />}
          </div>

          <MetricsBar tokenCount={tokenCount} tokensPerSecond={tokensPerSecond} elapsedTime={elapsedTime} isStreaming={isStreaming} />

          <div className="response-content" id="response-content" ref={responseRef} role="log" aria-live="polite" aria-label="Model response output">
            {!response && !isStreaming && !error && (
              <div className="empty-state" id="empty-state">
                <div className="empty-icon" aria-hidden="true">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <p>Enter a prompt or record audio to begin inference</p>
                <p className="empty-hint">Responses will stream here token by token</p>
              </div>
            )}
            {response && (
              <div className="response-text" id="response-text">
                {renderResponse(response)}
                {isStreaming && <span className="cursor-blink" aria-hidden="true" />}
              </div>
            )}
            {error && <ErrorDisplay error={error} errorType={errorType} onRetry={retry} />}
          </div>
        </div>
      </div>
    </div>
  );
}
