import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveSession, Modality, LiveServerMessage, Blob } from '@google/genai';
import ErrorAlert from './ErrorAlert';

// Audio Encoding/Decoding helpers - MUST be defined at module level
function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}


const AudioTranscriber: React.FC = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const stopRecording = useCallback(async () => {
    if (sessionPromiseRef.current) {
        try {
            const session = await sessionPromiseRef.current;
            session.close();
        } catch(e) {
            console.error("Error closing session", e);
        }
    }
    
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }

    if (mediaStreamSourceRef.current) {
      mediaStreamSourceRef.current.disconnect();
      mediaStreamSourceRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      await audioContextRef.current.close();
      audioContextRef.current = null;
    }

    sessionPromiseRef.current = null;
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setIsRecording(true);
    setError(null);
    setTranscription('');

    try {
      if (!process.env.API_KEY) {
        throw new Error("API 密钥未配置。");
      }
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash',
        callbacks: {
          onopen: () => {
            console.log('Gemini Live session opened.');
            if (!audioContextRef.current || !mediaStreamRef.current) return;
            mediaStreamSourceRef.current = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              if (sessionPromiseRef.current) {
                 sessionPromiseRef.current.then((session) => {
                    session.sendRealtimeInput({ media: pcmBlob });
                 });
              }
            };
            
            mediaStreamSourceRef.current.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContextRef.current.destination);
          },
          onmessage: (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              setTranscription(prev => prev + text);
            }
             if (message.serverContent?.turnComplete) {
                setTranscription(prev => prev + ' ');
             }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Gemini Live error:', e);
            setError('转录服务发生错误。');
            stopRecording();
          },
          onclose: (e: CloseEvent) => {
            console.log('Gemini Live session closed.');
            stopRecording();
          },
        },
        config: {
          inputAudioTranscription: {},
        },
      });

    } catch (err) {
      console.error(err);
      if (err instanceof Error) {
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
              setError('麦克风权限被拒绝。请在浏览器设置中允许使用麦克风。');
          } else {
              setError(`无法开始录音: ${err.message}`);
          }
      } else {
        setError('无法开始录音，发生未知错误。');
      }
      setIsRecording(false);
    }
  }, [stopRecording]);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);


  return (
    <div className="flex flex-col gap-6 h-full">
      <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50">
        <h2 className="text-2xl font-bold mb-2">实时音频转录器</h2>
        <p className="text-dark-text-secondary mb-4">点击“开始录音”并对着麦克风说话。您的语音将使用 Gemini 进行实时转录。</p>
        
        <button 
          onClick={isRecording ? stopRecording : startRecording} 
          className={`w-full sm:w-48 py-3 text-white font-semibold rounded-md transition-colors flex items-center justify-center gap-2 ${
            isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-success hover:bg-brand-success/90'
          }`}
        >
          {isRecording ? (
            <>
              <span className="w-3 h-3 bg-white rounded-full animate-pulse"></span>
              停止录音
            </>
          ) : (
            '开始录音'
          )}
        </button>
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
      </div>
      <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50 flex-1 min-h-[200px]">
        <h3 className="text-xl font-bold mb-4">转录内容</h3>
        <p className="text-dark-text-secondary whitespace-pre-wrap">
          {transcription || "转录内容将显示在此处..."}
        </p>
      </div>
    </div>
  );
};

export default AudioTranscriber;