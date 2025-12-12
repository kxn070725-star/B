import React, { useState, useEffect } from 'react';
import ParticleCanvas from './components/ParticleCanvas';
import ImageUploader from './components/ImageUploader';
import { Sparkles, ArrowLeft, Wand2, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { generateAIImage } from './services/gemini';
import { generateAbstractPattern } from './utils/patternGenerator';
import { audioService } from './services/audioService';

const App: React.FC = () => {
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Music State
  const [isPlaying, setIsPlaying] = useState(false);

  // Initialize with a generated pattern immediately
  useEffect(() => {
    const pattern = generateAbstractPattern(window.innerWidth, window.innerHeight);
    setCurrentImage(pattern);
    
    // Attempt to init audio service (will just set up context, waiting for gesture to play)
    audioService.init();
  }, []);

  const toggleMusic = async () => {
    // Ensure initialized on first user click
    await audioService.init();
    const playing = audioService.toggle();
    setIsPlaying(playing);
  };

  const handleRegeneratePattern = () => {
    setCurrentImage(null);
    // Tiny timeout to force re-mount/re-init of canvas
    setTimeout(() => {
        const pattern = generateAbstractPattern(window.innerWidth, window.innerHeight);
        setCurrentImage(pattern);
    }, 50);
  };

  const handleImageSelect = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setCurrentImage(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDemoSelect = (url: string) => {
    setCurrentImage(url);
  };

  const handleGenerate = async () => {
    if (!process.env.API_KEY) {
        alert("API Key not found in environment. Feature disabled.");
        return;
    }
    setIsGenerating(true);
    const prompt = "A futuristic digital fabric weave, abstract geometric patterns, vibrant neon colors, 4k high definition";
    const base64 = await generateAIImage(prompt);
    if (base64) {
        setCurrentImage(base64);
    } else {
        alert("Failed to generate image. Please try again or check API limits.");
    }
    setIsGenerating(false);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#0f172a] text-white">
      {/* Header */}
      <header className="flex-none h-16 border-b border-slate-700 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg shadow-lg shadow-blue-500/20">
             <Sparkles size={20} className="text-white" />
          </div>
          <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
            Kinetic Particle Weave
          </h1>
        </div>
        
        <div className="flex items-center gap-2">
            {/* Music Toggle */}
            <button
                onClick={toggleMusic}
                className={`p-2 rounded-lg transition-colors mr-2 border ${isPlaying ? 'bg-slate-800 border-slate-600 text-green-400' : 'bg-transparent border-slate-700 text-slate-400 hover:text-white'}`}
                title={isPlaying ? "Mute Music" : "Play Music"}
            >
                {isPlaying ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>

            {currentImage && (
                <button 
                    onClick={handleRegeneratePattern}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-600 transition-colors mr-2"
                >
                    <RefreshCw size={14} />
                    New Pattern
                </button>
            )}
            {currentImage && (
                <button 
                    onClick={() => setCurrentImage(null)}
                    className="flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
                >
                    <ArrowLeft size={16} />
                    Upload Photo
                </button>
            )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden relative">
        {currentImage ? (
          <div className="w-full h-full p-0">
             <ParticleCanvas imageSrc={currentImage} />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center relative">
             <div className="absolute top-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900 pointer-events-none" />
             
             <div className="z-10 bg-slate-900/80 backdrop-blur-xl border border-slate-700 rounded-3xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden">
                <ImageUploader onImageSelect={handleImageSelect} onDemoSelect={handleDemoSelect} />
                
                {/* Optional GenAI Integration */}
                <div className="bg-slate-800/50 p-6 border-t border-slate-700 flex flex-col items-center text-center">
                    <p className="text-slate-400 text-sm mb-4">Don't have an image? Let AI dream one up for you.</p>
                    <button 
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-400 hover:to-purple-500 transition-all font-semibold shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isGenerating ? (
                            <span className="animate-pulse">Dreaming...</span>
                        ) : (
                            <>
                                <Wand2 size={18} />
                                <span>Generate Abstract Art (Gemini)</span>
                            </>
                        )}
                    </button>
                </div>
             </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;