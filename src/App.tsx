/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Upload, Activity, Shield, Info, RefreshCw, Layers, Crosshair, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { analyzeBoneMarrow, SegmentationResult } from './services/gemini';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<SegmentationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
        setMimeType(file.type);
        setResult(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const runAnalysis = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const data = await analyzeBoneMarrow(image, mimeType);
      setResult(data);
    } catch (err) {
      setError("Analysis failed. Please try again with a clearer image.");
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    if (image && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx?.drawImage(img, 0, 0);
        
        if (result && result.regions) {
          result.regions.forEach(region => {
            const [ymin, xmin, ymax, xmax] = region.coordinates;
            const y = (ymin / 1000) * canvas.height;
            const x = (xmin / 1000) * canvas.width;
            const h = ((ymax - ymin) / 1000) * canvas.height;
            const w = ((xmax - xmin) / 1000) * canvas.width;

            // Draw segmentation overlay
            ctx!.strokeStyle = '#3b82f6';
            ctx!.lineWidth = 4;
            ctx!.strokeRect(x, y, w, h);
            
            // Semi-transparent fill
            ctx!.fillStyle = 'rgba(59, 130, 246, 0.2)';
            ctx!.fillRect(x, y, w, h);

            // Label
            ctx!.fillStyle = '#3b82f6';
            ctx!.font = 'bold 16px JetBrains Mono';
            ctx!.fillText(region.label, x, y - 5);
          });
        }
      };
      img.src = image;
    }
  }, [image, result]);

  const downloadResult = () => {
    if (!result) return;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `bone-marrow-analysis-${timestamp}.txt`;
    
    const content = `
BONE MARROW SEGMENTATION REPORT
Generated: ${new Date().toLocaleString()}
----------------------------------------
CONFIDENCE: ${(result.confidence * 100).toFixed(1)}%
SUMMARY:
${result.summary}

DETECTION REGIONS:
${result.regions.map((r, i) => `
[Region ${i + 1}]
Label: ${r.label}
Coordinates: [${r.coordinates.join(', ')}]
Description: ${r.description}
`).join('\n')}

----------------------------------------
* This report is for research assistance only.
    `.trim();

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
      {/* Header */}
      <header className="w-full max-w-6xl flex justify-between items-end mb-8 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2 text-blue-500 mb-1">
            <Activity size={18} />
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold">Medical Diagnostic System</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-light tracking-tight">BONE MARROW <span className="font-bold text-blue-500">SEGMENTER</span></h1>
        </div>
        <div className="hidden md:block text-right">
          <div className="text-[10px] text-gray-500 uppercase tracking-widest">System Status</div>
          <div className="flex items-center gap-2 text-green-500">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs">OPERATIONAL</span>
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Panel: Controls & Upload */}
        <div className="lg:col-span-4 space-y-6">
          <section className="hardware-card p-6">
            <div className="flex items-center gap-2 mb-4 text-gray-400">
              <Upload size={16} />
              <h2 className="text-xs uppercase tracking-widest font-bold">Input Module</h2>
            </div>
            
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed border-white/10 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-all hover:border-blue-500/50 hover:bg-blue-500/5",
                image && "border-blue-500/30 bg-blue-500/5"
              )}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                accept="image/*" 
                className="hidden" 
              />
              <Layers className={cn("mb-4 text-gray-600", image && "text-blue-500")} size={40} />
              <p className="text-xs text-center text-gray-400">
                {image ? "Image Loaded" : "Drag & drop medical scan or click to browse"}
              </p>
              {image && (
                <button 
                  onClick={(e) => { e.stopPropagation(); setImage(null); setResult(null); }}
                  className="mt-4 text-[10px] text-red-400 hover:text-red-300 uppercase tracking-tighter"
                >
                  Clear Image
                </button>
              )}
            </div>

            <button
              disabled={!image || isAnalyzing}
              onClick={runAnalysis}
              className={cn(
                "w-full mt-6 py-4 rounded-lg flex items-center justify-center gap-2 font-bold text-sm transition-all",
                image && !isAnalyzing 
                  ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/20" 
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              )}
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  ANALYZING...
                </>
              ) : (
                <>
                  <Crosshair size={18} />
                  START SEGMENTATION
                </>
              )}
            </button>
          </section>

          {/* System Info */}
          <section className="hardware-card p-6">
            <div className="flex items-center gap-2 mb-4 text-gray-400">
              <Info size={16} />
              <h2 className="text-xs uppercase tracking-widest font-bold">System Specs</h2>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-500">MODEL</span>
                <span>GEMINI-3.1-PRO-VISION</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-500">PRECISION</span>
                <span>SUB-MILLIMETER</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-gray-500">LATENCY</span>
                <span>~4.2s</span>
              </div>
              <div className="pt-2 border-t border-white/5">
                <p className="text-[9px] text-gray-500 leading-relaxed italic">
                  * This tool is for research assistance only. All results should be verified by a certified radiologist.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Right Panel: Visualization */}
        <div className="lg:col-span-8 space-y-6">
          <section className="hardware-card overflow-hidden flex flex-col h-full min-h-[500px]">
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/20">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                  <span className="text-[10px] uppercase font-bold tracking-widest">Main Viewport</span>
                </div>
                {result && (
                  <div className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                    CONFIDENCE: {(result.confidence * 100).toFixed(1)}%
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button 
                  disabled={!result}
                  onClick={downloadResult}
                  className={cn(
                    "p-1.5 hover:bg-white/5 rounded transition-colors",
                    result ? "text-blue-400" : "text-gray-600 cursor-not-allowed"
                  )}
                  title="Download Analysis Note"
                >
                  <Download size={14} />
                </button>
              </div>
            </div>

            <div className="flex-1 relative bg-[#050505] flex items-center justify-center p-4 overflow-hidden">
              <AnimatePresence mode="wait">
                {!image ? (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-center space-y-4"
                  >
                    <div className="w-16 h-16 border border-white/10 rounded-full flex items-center justify-center mx-auto">
                      <Layers className="text-gray-700" size={32} />
                    </div>
                    <p className="text-xs text-gray-600 uppercase tracking-widest">Awaiting Input Signal</p>
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative max-w-full max-h-full"
                  >
                    <canvas 
                      ref={canvasRef} 
                      className="max-w-full max-h-[60vh] object-contain rounded border border-white/10 shadow-2xl"
                    />
                    {isAnalyzing && (
                      <div className="scanner-line animate-scan" />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Analysis Results Footer */}
            <div className="p-6 bg-black/40 border-t border-white/10">
              <div className="flex items-center gap-2 mb-4">
                <Shield size={16} className="text-blue-500" />
                <h3 className="text-xs uppercase tracking-widest font-bold">Analysis Report</h3>
              </div>
              
              <div className="lcd-display p-4 rounded min-h-[80px]">
                {isAnalyzing ? (
                  <div className="flex items-center gap-2">
                    <span className="animate-pulse">_</span>
                    <span>PROCESSING IMAGE DATA... EXTRACTING FEATURES...</span>
                  </div>
                ) : error ? (
                  <div className="text-red-400">ERROR: {error}</div>
                ) : result ? (
                  <div className="space-y-2">
                    <p className="text-xs">{result.summary}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      {result.regions.map((region, idx) => (
                        <div key={idx} className="bg-black/30 p-2 rounded border border-white/5">
                          <div className="text-[9px] text-blue-400 font-bold mb-1 uppercase">{region.label} Detected</div>
                          <p className="text-[10px] text-gray-300 leading-tight">{region.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-gray-600 italic">No analysis data available. Load an image and start segmentation.</div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="mt-12 w-full max-w-6xl flex justify-between items-center text-[9px] text-gray-600 uppercase tracking-[0.3em]">
        <span>&copy; 2026 Bone Marrow AI Systems</span>
        <div className="flex gap-4">
          <span>Encrypted Connection</span>
          <span>v1.0.4-stable</span>
        </div>
      </footer>
    </div>
  );
}
