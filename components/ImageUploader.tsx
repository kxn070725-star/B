import React, { useCallback } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';

interface ImageUploaderProps {
  onImageSelect: (file: File) => void;
  onDemoSelect: (url: string) => void;
}

const DEMO_IMAGES = [
  'https://picsum.photos/id/237/800/600',
  'https://picsum.photos/id/28/800/600',
  'https://picsum.photos/id/64/800/600',
];

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageSelect, onDemoSelect }) => {
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageSelect(e.target.files[0]);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onImageSelect(e.dataTransfer.files[0]);
    }
  }, [onImageSelect]);

  return (
    <div className="flex flex-col h-full p-8 items-center justify-center text-center space-y-8">
      <div 
        className="w-full max-w-xl border-2 border-dashed border-slate-600 rounded-2xl p-12 bg-slate-800/50 hover:bg-slate-800/80 hover:border-blue-500 transition-all duration-300 cursor-pointer group"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => document.getElementById('fileInput')?.click()}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-slate-700 rounded-full group-hover:scale-110 transition-transform">
             <Upload className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-white">Upload an Image</h3>
            <p className="text-slate-400 mt-2 text-sm">Drag & drop or click to browse</p>
          </div>
        </div>
        <input 
            type="file" 
            id="fileInput" 
            accept="image/*" 
            className="hidden" 
            onChange={handleFileChange}
        />
      </div>

      <div className="w-full max-w-xl">
         <p className="text-sm text-slate-500 mb-4 uppercase tracking-wider font-semibold">Or try a demo</p>
         <div className="grid grid-cols-3 gap-4">
            {DEMO_IMAGES.map((url, i) => (
                <button 
                    key={i}
                    onClick={() => onDemoSelect(url)}
                    className="relative aspect-video rounded-lg overflow-hidden border border-slate-700 hover:border-blue-400 transition-all group"
                >
                    <img src={url} alt="Demo" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                </button>
            ))}
         </div>
      </div>
    </div>
  );
};

export default ImageUploader;
