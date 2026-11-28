import { supabase } from '../lib/supabase';

export type GeminiLiveCallbacks = {
  onOpen?: () => void;
  onMessage?: (message: any) => void;
  onError?: (message: string) => void;
  onClose?: (code: number, reason: string) => void;
};

export type GeminiLiveConnection = {
  readonly socket: WebSocket;
  readonly expiresAt: number;
  sendAudio: (base64Pcm: string) => void;
  endAudioStream: () => void;
  sendText: (text: string) => void;
  resume: (handle: string) => Promise<void>;
  close: () => void;
};

const LIVE_MODEL = 'models/gemini-2.5-flash-native-audio-preview-12-2025';
const LIVE_SOCKET_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained';

export async function connectEzraGeminiLive(
  responseLanguage: 'ar' | 'en',
  voiceName = 'Charon',
  callbacks: GeminiLiveCallbacks = {},
): Promise<GeminiLiveConnection> {
  const { data, error } = await supabase.functions.invoke('gemini-live-token', {
    body: { responseLanguage },
  });
  if (error || typeof data?.token !== 'string' || !data.token) {
    throw new Error(data?.error || error?.message || 'تعذر الحصول على تصريح الاتصال الصوتي.');
  }

  const token = data.token as string;
  const systemInstruction = typeof data.systemInstruction === 'string' ? data.systemInstruction : '';
  const expiresAt = typeof data.expiresAt === 'string'
    ? new Date(data.expiresAt).getTime()
    : Date.now() + 30 * 60 * 1000;
  let socket!: WebSocket;
  let intentionallyClosed = false;

  const openSocket = (resumptionHandle?: string) => new Promise<void>((resolve, reject) => {
    const nextSocket = new WebSocket(
      `${LIVE_SOCKET_URL}?access_token=${encodeURIComponent(token)}`,
    );
    socket = nextSocket;
    let setupCompleted = false;
    let settled = false;
    let setupTimer: ReturnType<typeof setTimeout> | null = null;

    const failSetup = (message: string) => {
      if (settled) return;
      settled = true;
      if (setupTimer) clearTimeout(setupTimer);
      nextSocket.close();
      reject(new Error(message));
    };

    const connectionTimer = setTimeout(() => {
      failSetup('انتهت مهلة الاتصال بخدمة Gemini Live.');
    }, 20000);

    nextSocket.onopen = () => {
      setupTimer = setTimeout(() => {
        failSetup('لم تكتمل تهيئة جلسة Gemini Live في الوقت المحدد.');
      }, 15000);
      try {
        nextSocket.send(JSON.stringify({
          setup: {
            model: LIVE_MODEL,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
            systemInstruction: { parts: [{ text: systemInstruction }] },
            // Match the sessionResumption constraint bound into the ephemeral token.
            // An empty object starts a resumable session; a handle resumes an existing one.
            sessionResumption: resumptionHandle ? { handle: resumptionHandle } : {},
            contextWindowCompression: { slidingWindow: {} },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        }));
      } catch {
        clearTimeout(connectionTimer);
        failSetup('تعذّر إرسال إعدادات جلسة Gemini Live.');
      }
    };

    nextSocket.onerror = () => {
      if (!setupCompleted) {
        clearTimeout(connectionTimer);
        failSetup('تعذر الاتصال بخدمة Gemini Live.');
      } else {
        callbacks.onError?.('انقطع الاتصال بخدمة Gemini Live.');
      }
    };

    nextSocket.onclose = event => {
      clearTimeout(connectionTimer);
      if (setupTimer) clearTimeout(setupTimer);
      if (!setupCompleted) {
        failSetup(event.reason || 'رفض Gemini Live إعداد الجلسة.');
      } else if (!intentionallyClosed) {
        callbacks.onClose?.(event.code, event.reason || '');
      }
    };

    nextSocket.onmessage = event => {
      let parsed: any;
      try {
        parsed = JSON.parse(String(event.data));
      } catch {
        callbacks.onError?.('وصلت رسالة من Gemini Live بتنسيق غير مفهوم.');
        return;
      }

      if (parsed.setupComplete) {
        setupCompleted = true;
        settled = true;
        clearTimeout(connectionTimer);
        if (setupTimer) clearTimeout(setupTimer);
        callbacks.onOpen?.();
        resolve();
      } else if (parsed.error) {
        const message = parsed.error.message || 'حدث خطأ أثناء إعداد جلسة Gemini Live.';
        if (!setupCompleted) failSetup(message);
        else callbacks.onError?.(message);
      } else {
        callbacks.onMessage?.(parsed);
      }
    };
  });

  await openSocket();

  const send = (payload: unknown) => {
    if (intentionallyClosed || !socket || socket.readyState !== WebSocket.OPEN) {
      throw new Error('اتصال Gemini Live غير متاح.');
    }
    socket.send(JSON.stringify(payload));
  };

  return {
    get socket() { return socket; },
    expiresAt,
    sendAudio: base64Pcm => send({
      realtimeInput: {
        audio: { data: base64Pcm, mimeType: 'audio/pcm;rate=16000' },
      },
    }),
    endAudioStream: () => send({ realtimeInput: { audioStreamEnd: true } }),
    sendText: text => send({ realtimeInput: { text } }),
    resume: async handle => {
      if (intentionallyClosed) throw new Error('تم إغلاق جلسة Gemini Live.');
      if (!handle) throw new Error('لا يوجد رمز لاستئناف جلسة Gemini Live.');
      await openSocket(handle);
    },
    close: () => {
      intentionallyClosed = true;
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close(1000, 'EZRA voice session ended');
      }
    },
  };
}
