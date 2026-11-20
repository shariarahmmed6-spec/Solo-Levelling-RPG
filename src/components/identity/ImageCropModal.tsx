import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  Check,
  X,
  Shield,
  Move,
  Eye,
  Edit3,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { playSound } from '../../utils/sound';

interface ImageCropModalProps {
  imageSrc: string;
  isOpen: boolean;
  onClose: () => void;
  onCropComplete: (croppedDataUrl: string) => Promise<void> | void;
  soundEnabled?: boolean;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  isOpen,
  onClose,
  onCropComplete,
  soundEnabled = true
}) => {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [initialDistance, setInitialDistance] = useState<number | null>(null);
  const [initialZoom, setInitialZoom] = useState(1);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setIsPreviewMode(false);
      setPreviewDataUrl(null);
      setIsSaving(false);
      setSaveError(null);
    }
  }, [isOpen, imageSrc]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setNaturalSize({ width: img.naturalWidth || 600, height: img.naturalHeight || 800 });
  };

  const isRotatedQuarter = rotation % 180 !== 0;
  const effectiveWidth = (isRotatedQuarter ? naturalSize.height : naturalSize.width) || 600;
  const effectiveHeight = (isRotatedQuarter ? naturalSize.width : naturalSize.height) || 800;

  const boxWidth = 255;
  const boxHeight = 340;

  const baseScale = effectiveWidth && effectiveHeight
    ? Math.max(boxWidth / effectiveWidth, boxHeight / effectiveHeight)
    : 1;

  const currentScale = baseScale * zoom;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y
      });
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      setInitialDistance(dist);
      setInitialZoom(zoom);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging) {
      setPosition({
        x: e.touches[0].clientX - dragStart.x,
        y: e.touches[0].clientY - dragStart.y
      });
    } else if (e.touches.length === 2 && initialDistance !== null) {
      const currentDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = currentDist / initialDistance;
      const nextZoom = Math.min(Math.max(initialZoom * ratio, 0.6), 4.0);
      setZoom(nextZoom);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setInitialDistance(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom(prev => Math.min(Math.max(prev + delta, 0.6), 4.0));
  };

  const handleRotate = () => {
    playSound('click', soundEnabled);
    setRotation(prev => (prev + 90) % 360);
  };

  const handleZoomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setZoom(parseFloat(e.target.value));
  };

  const generateCroppedCanvasDataUrl = useCallback((): string | null => {
    const img = imageRef.current;
    if (!img) return previewDataUrl || null;

    try {
      const canvas = document.createElement('canvas');
      const TARGET_WIDTH = 450;
      const TARGET_HEIGHT = 600;
      canvas.width = TARGET_WIDTH;
      canvas.height = TARGET_HEIGHT;
      const ctx = canvas.getContext('2d');

      if (!ctx) return null;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.fillStyle = '#08080A';
      ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      const scaleToCanvas = TARGET_WIDTH / boxWidth;

      ctx.save();
      ctx.translate(TARGET_WIDTH / 2, TARGET_HEIGHT / 2);
      ctx.translate(position.x * scaleToCanvas, position.y * scaleToCanvas);
      ctx.rotate((rotation * Math.PI) / 180);
      const totalCanvasScale = currentScale * scaleToCanvas;
      ctx.scale(totalCanvasScale, totalCanvasScale);

      const natW = naturalSize.width || img.naturalWidth || 600;
      const natH = naturalSize.height || img.naturalHeight || 800;

      ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
      ctx.restore();

      return canvas.toDataURL('image/jpeg', 0.86);
    } catch (err) {
      console.error('Failed to generate 3:4 cropped image', err);
      return null;
    }
  }, [previewDataUrl, boxWidth, position, rotation, currentScale, naturalSize]);

  const handleTogglePreview = () => {
    playSound('click', soundEnabled);
    if (!isPreviewMode) {
      const previewUrl = generateCroppedCanvasDataUrl();
      if (previewUrl) {
        setPreviewDataUrl(previewUrl);
        setIsPreviewMode(true);
      }
    } else {
      setIsPreviewMode(false);
    }
  };

  const handleConfirmCrop = async () => {
    if (isSaving) return;
    setSaveError(null);

    let croppedUrl = previewDataUrl;
    if (!croppedUrl) {
      croppedUrl = generateCroppedCanvasDataUrl();
    }

    if (!croppedUrl) {
      setSaveError('Could not process the selected image. Please adjust and try again.');
      playSound('failure', soundEnabled);
      return;
    }

    try {
      setIsSaving(true);
      playSound('click', soundEnabled);
      await onCropComplete(croppedUrl);
      playSound('achievement', soundEnabled);
      onClose();
    } catch (err: any) {
      console.error('[ImageCropModal] Save failed:', err);
      setSaveError(err?.message || 'Failed to save profile picture. Please try again.');
      playSound('failure', soundEnabled);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="image-crop-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 animate-fadeIn select-none"
    >
      <div
        id="image-crop-modal-container"
        className="relative w-full max-w-md bg-[#121216] border border-[#383844] rounded-[2px] shadow-[0_24px_48px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[95vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#24242C] bg-[#0B0B0E]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-red-500" />
            <div>
              <h3 className="text-xs font-display tracking-wider text-white">
                Calibrate 3:4 Portrait
              </h3>
              <p className="text-[11px] text-zinc-400">
                450×600 Aspect Lock
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-[2px] text-zinc-400 hover:text-white hover:bg-[#19191F] transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Close Crop Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative p-5 flex flex-col items-center justify-center bg-[#08080A] overflow-hidden">
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onWheel={handleWheel}
            style={{
              width: `${boxWidth}px`,
              height: `${boxHeight}px`,
              aspectRatio: '3 / 4'
            }}
            className="relative rounded-[2px] overflow-hidden border border-red-600 cursor-grab active:cursor-grabbing flex items-center justify-center bg-[#08080A]"
          >
            <img
              ref={imageRef}
              src={imageSrc}
              alt="Crop Target"
              onLoad={handleImageLoad}
              draggable={false}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: naturalSize.width ? `${naturalSize.width}px` : 'auto',
                height: naturalSize.height ? `${naturalSize.height}px` : 'auto',
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(-50%, -50%) translate(${position.x}px, ${position.y}px) rotate(${rotation}deg) scale(${currentScale})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.05s ease-out',
                pointerEvents: 'none',
                userSelect: 'none'
              }}
            />

            {!isPreviewMode && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-r border-b border-white/15" />
                  <div className="border-b border-white/15" />
                  <div className="border-r border-white/15" />
                  <div className="border-r border-white/15" />
                  <div />
                </div>
              </div>
            )}

            {isPreviewMode && previewDataUrl && (
              <div className="absolute inset-0 z-20 pointer-events-none bg-[#08080A]">
                <img
                  src={previewDataUrl}
                  alt="3:4 Portrait Preview"
                  style={{ aspectRatio: '3 / 4', objectFit: 'cover' }}
                  className="w-full h-full object-cover select-none"
                />
              </div>
            )}

            {!isPreviewMode && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-[2px] bg-[#060608]/90 border border-[#24242C] text-[10px] font-display text-zinc-300 pointer-events-none flex items-center gap-1.5 whitespace-nowrap z-30">
                <Move className="w-3 h-3 text-red-500" />
                <span>Drag · Pinch to zoom</span>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between w-full max-w-[255px] text-[11px] font-display text-zinc-400 tabular-nums">
            <span>3:4 Frame</span>
            <span>Zoom {Math.round(zoom * 100)}%</span>
            <span>{rotation}°</span>
          </div>

          {saveError && (
            <div className="mt-2.5 px-3 py-2 rounded-[2px] bg-red-950/60 border border-red-600/50 text-red-200 text-xs flex items-center gap-2 max-w-[280px]">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
        </div>

        {!isPreviewMode && (
          <div className="px-5 py-3 bg-[#0B0B0E] border-t border-[#24242C]">
            <div className="flex items-center gap-3">
              <ZoomOut className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="range"
                min="0.6"
                max="3.5"
                step="0.05"
                value={zoom}
                onChange={handleZoomChange}
                disabled={isSaving}
                className="w-full cursor-pointer disabled:opacity-40"
              />
              <ZoomIn className="w-4 h-4 text-zinc-400 shrink-0" />

              <button
                type="button"
                onClick={handleRotate}
                disabled={isSaving}
                title="Rotate 90 Degrees"
                className="p-2 rounded-[2px] bg-[#19191F] border border-[#383844] text-zinc-200 hover:text-white hover:border-red-600/60 transition-colors cursor-pointer ml-1 disabled:opacity-40"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="px-5 py-3.5 border-t border-[#24242C] bg-[#0B0B0E] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleTogglePreview}
            disabled={isSaving}
            className={`px-3 py-2 rounded-[2px] border text-xs font-display flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
              isPreviewMode
                ? 'bg-[#19191F] border-red-600 text-white'
                : 'border-[#24242C] bg-[#121216] text-zinc-300 hover:text-white'
            }`}
          >
            {isPreviewMode ? (
              <>
                <Edit3 className="w-3.5 h-3.5 text-red-500" />
                <span>Adjust</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-red-500" />
                <span>Preview</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-3.5 py-2 rounded-[2px] border border-[#24242C] text-xs font-display text-zinc-400 hover:text-white hover:bg-[#19191F] transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              id="btn-save-and-change"
              onClick={handleConfirmCrop}
              disabled={isSaving}
              className="px-4 py-2 rounded-[2px] bg-red-600 hover:bg-red-500 text-white font-display text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Portrait</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
