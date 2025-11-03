
import React, { useState, useCallback } from 'react';
import ShotBreakdown from './components/ShotBreakdown';
import ImageAnalyzer from './components/ImageAnalyzer';
import AudioTranscriber from './components/AudioTranscriber';
import ChatAssistant from './components/ChatAssistant';
import { Camera, Image, Mic, MessageSquare } from './components/Icons';

type Tab = 'video' | 'image' | 'audio' | 'chat';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('video');

  const renderTabContent = useCallback(() => {
    switch (activeTab) {
      case 'video':
        return <ShotBreakdown />;
      case 'image':
        return <ImageAnalyzer />;
      case 'audio':
        return <AudioTranscriber />;
      case 'chat':
        return <ChatAssistant />;
      default:
        return null;
    }
  }, [activeTab]);
  
  const TabButton: React.FC<{ tabName: Tab; label: string; icon: React.ReactNode }> = ({ tabName, label, icon }) => (
    <button
      onClick={() => setActiveTab(tabName)}
      className={`flex items-center justify-center sm:justify-start gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-colors duration-200 ${
        activeTab === tabName
          ? 'bg-brand-primary text-white'
          : 'bg-dark-card hover:bg-gray-700/50 text-dark-text-secondary'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-dark-bg text-dark-text font-sans">
      <header className="md:w-64 bg-dark-card p-4 flex flex-col border-b md:border-b-0 md:border-r border-gray-700/50">
        <div className="flex items-center gap-3 mb-8">
          <svg className="w-8 h-8 text-brand-primary" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14.43 2.83L21.17 9.57L9.57 21.17L2.83 14.43L14.43 2.83M14.43 1L2 13.43L10.57 22L23 9.57L14.43 1Z" fill="#4285F4"/><path d="M1.41 12.02L12.02 1.41L13.43 2.83L2.83 13.43L1.41 12.02Z" fill="#F4B400"/><path d="M10.57 22L12.02 20.59L5.66 14.22L4.24 15.64L10.57 22Z" fill="#0F9D58"/></svg>
          <h1 className="text-xl font-bold text-dark-text">多模态工作室</h1>
        </div>
        <nav className="flex md:flex-col gap-2 justify-around md:justify-start">
          <TabButton tabName="video" label="拉片分析" icon={<Camera />} />
          <TabButton tabName="image" label="图像分析" icon={<Image />} />
          <TabButton tabName="audio" label="音频转录" icon={<Mic />} />
          <TabButton tabName="chat" label="聊天助手" icon={<MessageSquare />} />
        </nav>
      </header>
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-auto">
        {renderTabContent()}
      </main>
    </div>
  );
};

export default App;