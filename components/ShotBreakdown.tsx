import React, { useState, useCallback, useRef } from 'react';
import { analyzeVideoFrames, rewriteContent } from '../services/geminiService';
import { Download, Copy, Wand, Upload } from './Icons';
import ErrorAlert from './ErrorAlert';

const MAX_FRAMES = 60;
const FRAME_CAPTURE_INTERVAL_MS = 1000;
const MAX_VIDEO_SIZE_MB = 100;
const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
const GENRES = ['剧情', '喜剧', '科幻', '恐怖', '动作', '爱情', '纪录片', '动画'];


const CsvTable: React.FC<{ csvContent: string; frames?: string[]; shotData?: any[]; }> = ({ csvContent, frames, shotData }) => {
    const reliableParseCsvRow = (row: string): string[] => {
         const regex = /(?:"((?:[^"]|"")*)"|([^,]*))(?:,|$)/g;
         const matches = Array.from(row.matchAll(regex));
         if (matches.length > 0) matches.pop();
         return matches.map(match => {
             return match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2];
         });
    };

    const lines = csvContent.trim().split('\n').filter(line => line.trim() !== '');
    if (lines.length < 1) return <p className="p-4 text-dark-text-secondary">无数据显示。</p>;

    const header = reliableParseCsvRow(lines[0]);
    const rows = lines.length > 1 ? lines.slice(1).map(line => reliableParseCsvRow(line)) : [];
    
    const hasFrameData = frames && shotData && frames.length > 0 && shotData.length > 0;
    if (hasFrameData) {
        header.push('关键帧画面');
    }

    return (
        <div className="overflow-auto h-96 relative">
            <table className="w-full text-sm text-left text-dark-text-secondary">
                <thead className="text-xs text-dark-text uppercase bg-gray-900/50 sticky top-0 z-10">
                    <tr>
                        {header.map((h, i) => (
                            <th key={i} scope="col" className="px-4 py-3 whitespace-nowrap">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => {
                        let frameImages: React.ReactNode = null;
                        if (hasFrameData && shotData && shotData[i]) {
                            const { firstFrameIndex, keyFrameIndex, lastFrameIndex } = shotData[i];
                            const frameIndices = [firstFrameIndex, keyFrameIndex, lastFrameIndex];
                            
                            frameImages = (
                                <td className="px-4 py-3">
                                    <div className="flex gap-2">
                                        {frameIndices.map((frameIndex, idx) => {
                                            if (frames && frameIndex !== undefined && frames[frameIndex]) {
                                                return <img key={idx} src={`data:image/jpeg;base64,${frames[frameIndex]}`} alt={`Frame ${frameIndex}`} className="h-16 w-auto rounded-md object-contain bg-black" />
                                            }
                                            return null;
                                        })}
                                    </div>
                                </td>
                            );
                        }

                        return (
                            <tr key={i} className="border-b border-gray-700/50 hover:bg-dark-card transition-colors">
                                {row.map((cell, j) => (
                                    <td key={j} className="px-4 py-3 whitespace-pre-wrap align-top">{cell}</td>
                                ))}
                                {frameImages}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

const ResultCard: React.FC<{ title: string; content: string; frames?: string[]; shotData?: any[]; critiqueSuggestions?: any[]; }> = ({ title, content, frames, shotData, critiqueSuggestions }) => {
    const [copied, setCopied] = useState(false);

    const isShotList = title.includes('分镜头脚本');
    const isScreenplay = title.includes('电影剧本');

    const cleanScreenplayForExport = (text: string) => {
        return text.replace(/<critique id="\d+">[\s\S]*?<\/critique>\n?/g, '');
    }

    const handleCopy = () => {
        const textToCopy = isScreenplay ? cleanScreenplayForExport(content) : content;
        navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const filename = isShotList
            ? `${title.toLowerCase().replace(/ /g, '_')}.csv`
            : `${title.toLowerCase().replace(/ /g, '_')}.txt`;
        const mimeType = isShotList ? 'text/csv;charset=utf-8;' : 'text/plain;charset=utf-8';
        
        let fileContent = isScreenplay ? cleanScreenplayForExport(content) : content;
        
        const blobContent = isShotList ? '\uFEFF' + fileContent : fileContent;
        const blob = new Blob([blobContent], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const renderScreenplay = () => {
        const formattedContent = content.replace(
          /<critique id="\d+">([\s\S]*?)<\/critique>/g,
          (match, critiqueText) => `<span class="text-red-400 font-semibold">${critiqueText}</span>`
        );
    
        return (
          <div className="font-mono overflow-auto h-96">
            <div className="p-4 text-sm whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: formattedContent }} />
            {critiqueSuggestions && critiqueSuggestions.length > 0 && (
              <div className="mt-6 border-t border-gray-700/50 pt-4 font-sans text-dark-text-secondary">
                <h4 className="font-bold text-lg text-dark-text mb-4 px-4">修改建议摘要</h4>
                <div className="px-4">
                    {critiqueSuggestions.map((critique) => (
                    <div key={critique.critiqueId} className="mb-6 p-4 bg-dark-bg rounded-lg">
                        <p className="font-semibold text-red-400 mb-2">【问题 {critique.critiqueId}】 {critique.issue}</p>
                        <ul className="list-disc list-inside space-y-2 mb-3 pl-2">
                        {critique.suggestions.map((suggestion: string, index: number) => (
                            <li key={index}>{suggestion}</li>
                        ))}
                        </ul>
                        <p className="p-3 bg-gray-900/50 rounded-md"><strong className="text-brand-success">【推荐方案】</strong> {critique.recommendation}</p>
                    </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        );
    };

    return (
        <div className="bg-dark-bg rounded-lg overflow-hidden w-full">
            <div className="flex justify-between items-center p-4 bg-gray-900/50">
                <h3 className="font-semibold text-lg">{title}</h3>
                <div className="flex gap-2">
                    <button onClick={handleCopy} className="text-sm bg-gray-700/60 hover:bg-gray-600/60 p-2 rounded-md transition-colors flex items-center gap-1.5">
                        <Copy /> {copied ? '已复制!' : '复制'}
                    </button>
                    <button onClick={handleDownload} className="text-sm bg-gray-700/60 hover:bg-gray-600/60 p-2 rounded-md transition-colors flex items-center gap-1.5">
                        <Download /> 下载
                    </button>
                </div>
            </div>
            {isShotList && content ? (
                <CsvTable csvContent={content} frames={frames} shotData={shotData} />
            ) : isScreenplay && content ? (
                renderScreenplay()
            ) : (
                <pre className="p-4 text-sm whitespace-pre-wrap font-mono overflow-auto h-96">{content}</pre>
            )}
        </div>
    );
};


const ShotBreakdown: React.FC = () => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [frames, setFrames] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [progressMessage, setProgressMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [screenplay, setScreenplay] = useState<string>('');
  const [shotList, setShotList] = useState<string>('');
  const [shotData, setShotData] = useState<any[]>([]);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [critiqueSuggestions, setCritiqueSuggestions] = useState<any[]>([]);


  const [rewriteTemplate, setRewriteTemplate] = useState<string>('');
  const [rewriteFileName, setRewriteFileName] = useState<string>('');
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [rewrittenScreenplay, setRewrittenScreenplay] = useState<string>('');
  const [rewrittenShotList, setRewrittenShotList] = useState<string>('');
  const [rewrittenShotData, setRewrittenShotData] = useState<any[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(null);
      setError(null);
      setScreenplay('');
      setShotList('');
      setShotData([]);
      setFrames([]);
      setSelectedGenre(null);
      setCritiqueSuggestions([]);
      setRewriteTemplate('');
      setRewriteFileName('');
      setRewrittenScreenplay('');
      setRewrittenShotList('');
      setRewrittenShotData([]);
      setRewriteError(null);

      if (!ACCEPTED_VIDEO_TYPES.includes(file.type)) {
        setError(`文件类型无效。请上传 MP4, WebM, Ogg, 或 QuickTime 格式的视频。`);
        return;
      }

      if (file.size > MAX_VIDEO_SIZE_MB * 1024 * 1024) {
        setError(`文件过大。请上传小于 ${MAX_VIDEO_SIZE_MB}MB 的视频。`);
        return;
      }

      setVideoFile(file);
    }
  };

  const extractFrames = useCallback(async (): Promise<string[]> => {
    return new Promise((resolve, reject) => {
      if (!videoRef.current || !canvasRef.current || !videoFile) {
        return reject(new Error("视频或画布元素未准备好。"));
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) {
        return reject(new Error("无法获取画布上下文。"));
      }
      
      const frames: string[] = [];
      video.src = URL.createObjectURL(videoFile);
      
      video.onloadeddata = () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const duration = video.duration;
        const interval = duration > MAX_FRAMES ? duration / MAX_FRAMES : FRAME_CAPTURE_INTERVAL_MS / 1000;
        let currentTime = 0;

        const captureFrame = () => {
          if (currentTime <= duration && frames.length < MAX_FRAMES) {
            setProgressMessage(`正在提取帧... ${frames.length + 1}/${MAX_FRAMES}`);
            video.currentTime = currentTime;
          } else {
            resolve(frames);
          }
        };

        video.onseeked = () => {
          context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
          const base64Data = canvas.toDataURL('image/jpeg').split(',')[1];
          frames.push(base64Data);
          currentTime += interval;
          captureFrame();
        };
        
        captureFrame();
      };
      
      video.onerror = (e) => reject(new Error("加载视频文件时出错。"));
    });
  }, [videoFile]);

  const handleSubmit = async () => {
    if (!videoFile) {
      setError('请先选择一个视频文件。');
      return;
    }
    if (!selectedGenre) {
        setError('请先选择一个视频类型以获得更精准的分析。');
        return;
    }
    setIsLoading(true);
    setError(null);
    setScreenplay('');
    setShotList('');
    setShotData([]);
    setCritiqueSuggestions([]);
    setRewrittenScreenplay('');
    setRewrittenShotList('');
    setRewrittenShotData([]);
    try {
      const extractedFrames = await extractFrames();
      setFrames(extractedFrames);

      setProgressMessage('正在使用 Gemini Pro 分析帧。这可能需要一些时间...');
      const result = await analyzeVideoFrames(extractedFrames, selectedGenre);
      
      const screenplayMatch = result.match(/---SCREENPLAY---([\s\S]*?)---CRITIQUE_SUGGESTIONS---/);
      const critiqueSuggestionsMatch = result.match(/---CRITIQUE_SUGGESTIONS---([\s\S]*?)---SHOTLIST_CSV---/);
      const shotListCsvMatch = result.match(/---SHOTLIST_CSV---([\s\S]*?)---SHOTLIST_DATA---/);
      const shotListDataMatch = result.match(/---SHOTLIST_DATA---([\s\S]*)/);


      setScreenplay(screenplayMatch ? screenplayMatch[1].trim() : '无法从响应中解析电影剧本。');
      setShotList(shotListCsvMatch ? shotListCsvMatch[1].trim() : '无法从响应中解析分镜头脚本 CSV。');
      
      if(critiqueSuggestionsMatch) {
        try {
            const jsonData = JSON.parse(critiqueSuggestionsMatch[1].trim());
            setCritiqueSuggestions(jsonData);
        } catch(e) {
            console.error("Failed to parse critique suggestions JSON:", e);
            setCritiqueSuggestions([]);
        }
      } else {
        setCritiqueSuggestions([]);
      }

      if (shotListDataMatch) {
          try {
              const jsonData = JSON.parse(shotListDataMatch[1].trim());
              setShotData(jsonData);
          } catch(e) {
              console.error("Failed to parse shot data JSON:", e);
              setShotData([]);
              setError('无法解析分镜头脚本的帧数据。表格将不显示图片。');
          }
      } else {
          setShotData([]);
          setError('未找到分镜头脚本的帧数据。表格将不显示图片。');
      }


    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : '发生未知错误。');
    } finally {
      setIsLoading(false);
      setProgressMessage('');
    }
  };

  const handleRewrite = async () => {
    if (!screenplay || !shotList || !rewriteTemplate.trim()) {
        setRewriteError('请在上方输入框中提供再创作的内容或上传模板文件。');
        return;
    }
    setIsRewriting(true);
    setRewriteError(null);
    setRewrittenScreenplay('');
    setRewrittenShotList('');
    setRewrittenShotData([]);

    try {
        const result = await rewriteContent(screenplay, shotList, shotData, rewriteTemplate);
        const screenplayMatch = result.match(/---SCREENPLAY---([\s\S]*?)---SHOTLIST_CSV---/);
        const shotListCsvMatch = result.match(/---SHOTLIST_CSV---([\s\S]*?)---SHOTLIST_DATA---/);
        const shotListDataMatch = result.match(/---SHOTLIST_DATA---([\s\S]*)/);

        setRewrittenScreenplay(screenplayMatch ? screenplayMatch[1].trim() : '无法从响应中解析改写后的电影剧本。');
        setRewrittenShotList(shotListCsvMatch ? shotListCsvMatch[1].trim() : '无法从响应中解析改写后的分镜头脚本 CSV。');
        
        if (shotListDataMatch) {
             try {
                const jsonData = JSON.parse(shotListDataMatch[1].trim());
                setRewrittenShotData(jsonData);
            } catch(e) {
                console.error("Failed to parse rewritten shot data JSON:", e);
                setRewrittenShotData([]);
            }
        } else {
            setRewrittenShotData([]);
        }


    } catch (err) {
        console.error(err);
        setRewriteError(err instanceof Error ? err.message : '再创作过程中发生未知错误。');
    } finally {
        setIsRewriting(false);
    }
  };

  const handleRewriteFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRewriteError(null);

    if (file.type !== 'text/plain' && file.type !== 'text/markdown') {
        setRewriteError('文件类型无效。请上传 .txt 或 .md 文件。');
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const text = event.target?.result as string;
        setRewriteTemplate(text);
        setRewriteFileName(file.name);
    };
    reader.onerror = () => {
        setRewriteError('读取文件时出错。');
    };
    reader.readAsText(file);
    e.target.value = ''; 
  };
  
  return (
    <div className="flex flex-col gap-6 h-full">
      <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50">
        <h2 className="text-2xl font-bold mb-2">AI 视频拉片分析</h2>
        <p className="text-dark-text-secondary mb-4">上传一个短视频片段。Gemini Pro 将对其进行分析，生成电影剧本和详细的分镜头脚本。</p>
        
        <div className="flex flex-col sm:flex-row gap-4 items-center">
            <label className="w-full sm:w-auto px-4 py-2 bg-gray-700 hover:bg-gray-600/80 rounded-md cursor-pointer transition-colors text-center">
                <span>{videoFile ? '更换视频' : '选择视频'}</span>
                <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
            </label>
            {videoFile && <span className="text-sm text-dark-text-secondary">{videoFile.name}</span>}
            <button onClick={handleSubmit} disabled={isLoading || !videoFile || !selectedGenre} className="w-full sm:w-auto px-6 py-2 bg-brand-primary text-white font-semibold rounded-md disabled:bg-brand-primary/50 disabled:cursor-not-allowed hover:bg-brand-primary/90 transition-colors">
                {isLoading ? '处理中...' : '分析'}
            </button>
        </div>
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
      </div>

      {videoFile && !isLoading && !screenplay && (
        <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50">
            <h3 className="text-lg font-bold mb-2">选择视频类型</h3>
            <p className="text-dark-text-secondary mb-4">选择最贴切的类型，以便 AI 提供更专业的分析和建议。</p>
            <div className="flex flex-wrap gap-3">
            {GENRES.map(genre => (
                <button
                key={genre}
                onClick={() => setSelectedGenre(genre)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    selectedGenre === genre
                    ? 'bg-brand-primary text-white'
                    : 'bg-gray-700 hover:bg-gray-600/80 text-dark-text-secondary'
                }`}
                >
                {genre}
                </button>
            ))}
            </div>
        </div>
      )}

      <video ref={videoRef} style={{ display: 'none' }}></video>
      <canvas ref={canvasRef} style={{ display: 'none' }}></canvas>

      {isLoading && (
        <div className="flex flex-col items-center justify-center gap-4 p-6 bg-dark-card rounded-lg border border-gray-700/50">
          <div className="w-8 h-8 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-dark-text-secondary">{progressMessage}</p>
        </div>
      )}

      {(screenplay || shotList) && !isLoading && (
         <div className="flex flex-col gap-6">
            <div className="flex flex-col xl:flex-row gap-6">
                {screenplay && <ResultCard title="电影剧本" content={screenplay} critiqueSuggestions={critiqueSuggestions} />}
                {shotList && <ResultCard title="分镜头脚本" content={shotList} frames={frames} shotData={shotData} />}
            </div>
            
            <div className="bg-dark-card p-6 rounded-lg border border-gray-700/50">
                <h2 className="text-2xl font-bold mb-2 flex items-center gap-2">
                    <Wand className="w-6 h-6 text-brand-accent" />
                    仿写再创作
                </h2>
                <p className="text-dark-text-secondary mb-4">在这里详细描述您的再创作要求，或上传一个包含新剧本、角色设定、风格指示或故事大纲的 .txt/.md 文件。AI 将严格参照上方分析出的镜头结构，生成全新的内容。</p>
                <div className="flex flex-col gap-4">
                    <textarea
                        value={rewriteTemplate}
                        onChange={(e) => setRewriteTemplate(e.target.value)}
                        placeholder="输入您的创意指令... 例如：&#10;- 将主角换成一位寻找失落宝藏的年迈侦探。&#10;- 整体风格改为黑色电影，增加悬疑和阴影。&#10;- 将对话改写得更加 witty 和快节奏。"
                        className="w-full p-3 bg-dark-bg border border-gray-600 rounded-md focus:ring-2 focus:ring-brand-primary focus:outline-none transition"
                        rows={5}
                        disabled={isRewriting}
                    />
                     <div className="flex flex-col sm:flex-row gap-4 items-center">
                        <label className="w-full sm:w-auto px-4 py-2 bg-gray-700 hover:bg-gray-600/80 rounded-md cursor-pointer transition-colors text-center flex items-center gap-2 justify-center">
                            <Upload className="w-5 h-5"/>
                            <span>上传模板</span>
                            <input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={handleRewriteFileChange} className="hidden" />
                        </label>
                        {rewriteFileName && <span className="text-sm text-dark-text-secondary flex-1 truncate">{rewriteFileName}</span>}
                        <button onClick={handleRewrite} disabled={isRewriting} className="w-full sm:w-auto px-6 py-2 bg-brand-accent text-black font-semibold rounded-md disabled:bg-brand-accent/50 disabled:cursor-not-allowed hover:bg-brand-accent/90 transition-colors flex items-center gap-2">
                            <Wand className="w-5 h-5"/>
                            {isRewriting ? '正在生成...' : '生成改写版本'}
                        </button>
                    </div>
                    <ErrorAlert message={rewriteError} onDismiss={() => setRewriteError(null)} />
                </div>
            </div>

            {isRewriting && (
                <div className="flex flex-col items-center justify-center gap-4 p-6 bg-dark-card rounded-lg border border-gray-700/50">
                    <div className="w-8 h-8 border-4 border-brand-accent border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-dark-text-secondary">正在进行再创作，请稍候...</p>
                </div>
            )}

            {(rewrittenScreenplay || rewrittenShotList) && !isRewriting && (
                 <div className="flex flex-col xl:flex-row gap-6">
                    {rewrittenScreenplay && <ResultCard title="改写后的电影剧本" content={rewrittenScreenplay} />}
                    {rewrittenShotList && <ResultCard title="改写后的分镜头脚本" content={rewrittenShotList} frames={frames} shotData={rewrittenShotData} />}
                 </div>
            )}

         </div>
      )}
    </div>
  );
};

export default ShotBreakdown;