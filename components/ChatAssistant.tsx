
import React, { useState, useRef, useEffect } from 'react';
import { Chat, GenerateContentResponse } from '@google/genai';
import { createChat } from '../services/geminiService';
import { ChatMessage } from '../types';

const ChatAssistant: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatRef.current = createChat();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading || !chatRef.current) return;

    const userMessage: ChatMessage = { role: 'user', parts: [{ text: input }] };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response: GenerateContentResponse = await chatRef.current.sendMessage({ message: input });
      const modelMessage: ChatMessage = { role: 'model', parts: [{ text: response.text }] };
      setMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      console.error(error);
      const errorMessage: ChatMessage = { role: 'model', parts: [{ text: "抱歉，我遇到了一个错误。请重试。" }] };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-dark-card rounded-lg border border-gray-700/50 overflow-hidden">
      <div className="p-4 border-b border-gray-700/50">
        <h2 className="text-xl font-bold">聊天助手</h2>
        <p className="text-sm text-dark-text-secondary">向我询问关于电影制作、创意想法或任何其他事情！</p>
      </div>
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="space-y-4">
          {messages.map((msg, index) => (
            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-xl ${
                  msg.role === 'user' ? 'bg-brand-primary text-white' : 'bg-gray-700/70 text-dark-text'
                }`}
              >
                {msg.parts[0].text}
              </div>
            </div>
          ))}
          {isLoading && (
             <div className="flex justify-start">
                <div className="px-4 py-2 rounded-xl bg-gray-700/70 text-dark-text">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-dark-text-secondary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <div className="w-2 h-2 bg-dark-text-secondary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="w-2 h-2 bg-dark-text-secondary rounded-full animate-bounce"></div>
                    </div>
                </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      <div className="p-4 border-t border-gray-700/50">
        <form onSubmit={sendMessage} className="flex gap-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入您的消息..."
            className="flex-1 p-3 bg-dark-bg border border-gray-600 rounded-md focus:ring-2 focus:ring-brand-primary focus:outline-none transition"
            disabled={isLoading}
          />
          <button type="submit" disabled={isLoading || !input.trim()} className="px-6 py-2 bg-brand-primary text-white font-semibold rounded-md disabled:bg-brand-primary/50 disabled:cursor-not-allowed hover:bg-brand-primary/90 transition-colors">
            发送
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatAssistant;