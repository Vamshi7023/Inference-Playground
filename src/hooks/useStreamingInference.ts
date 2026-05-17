import { useState, useCallback, useRef } from 'react';
import { useTokenMetrics, INITIAL_TOKEN_METRICS } from './useTokenMetrics';

export type ErrorType = 'network' | 'timeout' | 'interrupted' | 'server' | 'unknown';

export interface StreamingState {
  response: string;
  isStreaming: boolean;
  error: string | null;
  errorType: ErrorType | null;
  tokenCount: number;
  tokensPerSecond: number;
  elapsedTime: number;
}

interface UseStreamingInferenceOptions {
  /** API endpoint URL for text inference */
  textEndpoint?: string;
  /** API endpoint URL for audio inference */
  audioEndpoint?: string;
  /** Called on each new token */
  onToken?: (token: string) => void;
  /** Called when streaming completes */
  onComplete?: (fullResponse: string) => void;
  /** Called on error */
  onError?: (error: Error) => void;
  /** Enable simulated mid-stream failure for testing */
  simulateFailure?: 'network' | 'timeout' | null;
}

const DEFAULT_TEXT_ENDPOINT = '/api/inference/text';
const DEFAULT_AUDIO_ENDPOINT = '/api/inference/audio';


function categorizeError(err: Error): ErrorType {
  const msg = err.message.toLowerCase();
  if (err.name === 'AbortError' || msg.includes('abort')) return 'interrupted';
  if (msg.includes('networkerror') || msg.includes('failed to fetch') || msg.includes('network')) return 'network';
  if (msg.includes('timeout') || msg.includes('timed out')) return 'timeout';
  if (msg.includes('server error') || msg.includes('status')) return 'server';
  return 'unknown';
}


export function getErrorMessage(type: ErrorType, raw: string): string {
  switch (type) {
    case 'network':
      return 'Network connection lost — partial output has been preserved above.';
    case 'timeout':
      return 'Model timed out — partial output has been preserved above.';
    case 'interrupted':
      return 'Stream was interrupted — partial output has been preserved above.';
    case 'server':
      return `Server error — ${raw}`;
    default:
      return `Something went wrong — ${raw}`;
  }
}

async function* simulateStream(
  input: string | Blob,
  _endpoint: string,
  signal: AbortSignal,
  simulateFailure: 'network' | 'timeout' | null = null
): AsyncGenerator<string> {
  const isAudio = input instanceof Blob;
  const responses = isAudio
    ? [
        'Transcribing audio input...\n\n',
        'I detected the following speech:\n\n',
        '> "',
        'Hello, ',
        'this is ',
        'a test ',
        'of the ',
        'audio ',
        'inference ',
        'system.',
        '"\n\n',
        'The audio was ',
        'approximately ',
        `${((input as Blob).size / 1024).toFixed(1)}KB `,
        'in size. ',
        'The speech ',
        'appears to be ',
        'in English ',
        'with a ',
        'neutral accent.\n\n',
        '**Analysis:**\n',
        '- Sentiment: Neutral\n',
        '- Confidence: 94.2%\n',
        '- Language: English\n',
        '- Duration: ~3.2s\n',
      ]
    : [
        'Processing your query: ',
        `"${typeof input === 'string' ? input.slice(0, 60) : '...'}"\n\n`,
        'Let me ',
        'think about ',
        'this ',
        'step by step.\n\n',
        '**Understanding:**\n',
        'Your question ',
        'touches on ',
        'an interesting ',
        'topic. ',
        'Here are ',
        'my thoughts:\n\n',
        '1. **First**, ',
        'we need to ',
        'consider the ',
        'context and ',
        'implications.\n',
        '2. **Second**, ',
        'the underlying ',
        'mechanisms ',
        'suggest that ',
        'this is a ',
        'nuanced issue.\n',
        '3. **Third**, ',
        'practical ',
        'applications ',
        'include several ',
        'real-world ',
        'scenarios.\n\n',
        '> The key insight ',
        'is that ',
        'streaming responses ',
        'provide a ',
        'significantly ',
        'better user ',
        'experience ',
        'compared to ',
        'waiting for ',
        'the full response.\n\n',
        'I hope ',
        'this helps! ',
        'Feel free ',
        'to ask ',
        'follow-up ',
        'questions.',
      ];

  const failAt = simulateFailure ? Math.floor(responses.length * 0.6) : -1;

  for (let i = 0; i < responses.length; i++) {
    if (signal.aborted) return;

    if (i === failAt && simulateFailure) {
      if (simulateFailure === 'network') {
        throw new Error('NetworkError: Failed to fetch — connection reset');
      } else {
        throw new Error('Timeout: Model inference timed out after 30s');
      }
    }

    await new Promise((r) => setTimeout(r, 40 + Math.random() * 80));
    yield responses[i];
  }
}


async function* fetchStream(
  input: string | Blob,
  endpoint: string,
  signal: AbortSignal
): AsyncGenerator<string> {
  const isAudio = input instanceof Blob;

  let body: BodyInit;
  const headers: Record<string, string> = {};

  if (isAudio) {
    const formData = new FormData();
    formData.append('audio', input as Blob, 'recording.webm');
    body = formData;
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify({ prompt: input });
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body,
    signal,
  });

  if (!res.ok) {
    throw new Error(`Server error: ${res.status} ${res.statusText}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('ReadableStream not supported');

  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    yield text;
  }
}

export function useStreamingInference(options: UseStreamingInferenceOptions = {}) {
  const {
    textEndpoint = DEFAULT_TEXT_ENDPOINT,
    audioEndpoint = DEFAULT_AUDIO_ENDPOINT,
    onToken,
    onComplete,
    onError,
    simulateFailure = null,
  } = options;

  const [state, setState] = useState<StreamingState>({
    response: '',
    isStreaming: false,
    error: null,
    errorType: null,
    ...INITIAL_TOKEN_METRICS,
  });

  const abortRef = useRef<AbortController | null>(null);
  const lastInputRef = useRef<string | Blob | null>(null);
  const metrics = useTokenMetrics();

  const startStreaming = useCallback(
    async (input: string | Blob) => {
      // Abort any existing stream
      abortRef.current?.abort();

      const controller = new AbortController();
      abortRef.current = controller;
      lastInputRef.current = input;

      metrics.start();

      setState({
        response: '',
        isStreaming: true,
        error: null,
        errorType: null,
        ...INITIAL_TOKEN_METRICS,
      });

      const isAudio = input instanceof Blob;
      const endpoint = isAudio ? audioEndpoint : textEndpoint;

      
      const useDemoMode = true;

      const generator = useDemoMode
        ? simulateStream(input, endpoint, controller.signal, simulateFailure)
        : fetchStream(input, endpoint, controller.signal);

      let fullResponse = '';

      metrics.startSmoothUpdates(
        (snap) => setState((prev) => ({ ...prev, ...snap })),
        controller.signal
      );

      try {
        for await (const token of generator) {
          if (controller.signal.aborted) break;

          fullResponse += token;
          const snap = metrics.recordToken();

          setState({
            response: fullResponse,
            isStreaming: true,
            error: null,
            errorType: null,
            ...snap,
          });

          onToken?.(token);
        }

        const finalSnap = metrics.finalize();

        if (!controller.signal.aborted) {
          setState((prev) => ({
            ...prev,
            isStreaming: false,
            ...finalSnap,
          }));
          onComplete?.(fullResponse);
        }
      } catch (err) {
        const errSnap = metrics.finalize();
        const error = err as Error;

        if (error.name !== 'AbortError') {
          const errType = categorizeError(error);

          setState((prev) => ({
            ...prev,
            isStreaming: false,
            error: error.message,
            errorType: errType,
            ...errSnap,
          }));
          onError?.(error);
        }
      }
    },
    [textEndpoint, audioEndpoint, onToken, onComplete, onError, simulateFailure, metrics]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    const snap = metrics.finalize();
    setState((prev) => ({
      ...prev,
      isStreaming: false,
      ...snap,
    }));
  }, [metrics]);

  const resetState = useCallback(() => {
    abortRef.current?.abort();
    metrics.reset();
    lastInputRef.current = null;
    setState({
      response: '',
      isStreaming: false,
      error: null,
      errorType: null,
      ...INITIAL_TOKEN_METRICS,
    });
  }, [metrics]);


  const retry = useCallback(() => {
    if (lastInputRef.current) {
      startStreaming(lastInputRef.current);
    }
  }, [startStreaming]);

  return {
    ...state,
    startStreaming,
    stopStreaming,
    resetState,
    retry,
  };
}
