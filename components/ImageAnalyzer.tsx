import React, { useState } from 'react';
import { analyzeImage } from '../services/geminiService';
import { fileToBase64 } from '../utils/fileUtils';
import ErrorAlert from './ErrorAlert';

declare const marked: any;

const MAX_IMAGE_SIZE_MB = 10;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const ImageAnalyzer: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string>('详细描述这张图片。');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string>('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(null);
      setImagePreview(null);
      setResult('');
      setError(null);

      if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        setError(`图片格式无效。请上传 JPEG, PNG, 或 WebP 格式的图片。`);
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        setError(`图片过大。请上传小于 ${MAX_IMAGE_SIZE_MB}MB 的图片。`);
        return;
      }
      
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!imageFile) {
      setError('请先选择一个图片文件。');
      return;
    }
    if (!prompt.trim()) {
      setError('提示不能为空白。');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult('');

    try {
      const base64Image = await fileToBase64(imageFile);
      const analysisResult = await analyzeImage(base64Image, imageFile.type, prompt);
      setResult(analysisResult);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : '分析过程中发生未知错误。');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full">
      <div className="lg:w-1/2 flex flex-col gap-6">
        <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50">
          <h2 className="text-2xl font-bold mb-2">图像分析器</h2>
          <p className="text-dark-text-secondary mb-4">上传一张图片，向 Gemini 提问任何关于它的问题。</p>
          
          <div className="space-y-4">
            <label className="w-full px-4 py-2 bg-gray-700 hover:bg-gray-600/80 rounded-md cursor-pointer transition-colors text-center block">
              <span>{imageFile ? '更换图片' : '选择图片'}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="输入您的提示..."
              className="w-full p-3 bg-dark-bg border border-gray-600 rounded-md focus:ring-2 focus:ring-brand-primary focus:outline-none transition"
              rows={3}
            />
            <button onClick={handleSubmit} disabled={isLoading || !imageFile} className="w-full px-6 py-3 bg-brand-primary text-white font-semibold rounded-md disabled:bg-brand-primary/50 disabled:cursor-not-allowed hover:bg-brand-primary/90 transition-colors">
              {isLoading ? '分析中...' : '分析图片'}
            </button>
             <ErrorAlert message={error} onDismiss={() => setError(null)} />
          </div>
        </div>
        {imagePreview && (
          <div className="bg-dark-card p-4 rounded-lg border border-gray-700/50">
            <img src={imagePreview} alt="Selected preview" className="rounded-md max-h-96 w-full object-contain" />
          </div>
        )}
      </div>
      <div className="lg:w-1/2 flex">
        <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50 w-full">
          <h3 className="text-xl font-bold mb-4">分析结果</h3>
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-8 h-8 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div
              className="prose prose-invert max-w-none text-dark-text-secondary"
              dangerouslySetInnerHTML={{ __html: result ? marked.parse(result) : '<p>分析结果将显示在此处。</p>' }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageAnalyzer;