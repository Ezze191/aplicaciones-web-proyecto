'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { compressImageToWebP } from '../lib/imageUtils';

interface CameraCaptureModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  onCapture: (result: {
    file: File;
    previewUrl: string;
    sizeLabel: string;
  }) => void | Promise<void>;
}

export function CameraCaptureModal({
  open,
  title = 'Tomar fotografía con cámara',
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMsg(null);
    stopStream();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMsg(
        'Tu navegador no permite acceder a la cámara en este contexto (verifica que estés usando HTTPS o localhost).',
      );
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setErrorMsg(
        'No se pudo encender la cámara. Verifica los permisos del navegador o que tengas una cámara conectada.',
      );
    }
  }, [stopStream]);

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }
    void startCamera();
    return () => {
      stopStream();
    };
  }, [open, startCamera, stopStream]);

  const handleCapture = async () => {
    if (!videoRef.current || capturing) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    setCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('No se pudo inicializar la captura.');
      }
      ctx.drawImage(video, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!blob) {
        throw new Error('No se pudo generar la fotografía.');
      }

      const rawFile = new File([blob], `camara-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      const compressed = await compressImageToWebP(rawFile);
      stopStream();
      await onCapture(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error al capturar la fotografía.',
      );
    } finally {
      setCapturing(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#dce4ed] overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-[#eef2f6] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#0e315a]">
            <Camera className="size-4 text-[#155ead]" />
            <h3 className="font-bold text-sm">{title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Cerrar cámara"
            className="p-1 rounded-lg text-[#5e7085] hover:bg-slate-100 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-3">
          {errorMsg ? (
            <div className="bg-[#fdeef0] border border-[#f5c6cb] rounded-xl p-5 flex flex-col items-center text-center gap-3">
              <ShieldAlert className="size-9 text-[#be313b]" />
              <p className="text-xs text-[#172b43] leading-relaxed">
                {errorMsg}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="px-4 py-2 rounded-xl bg-[#155ead] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Reintentar cámara</span>
              </button>
            </div>
          ) : (
            <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                stopStream();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border border-[#dce4ed] text-xs font-semibold text-[#5e7085] cursor-pointer"
            >
              Cancelar
            </button>
            {!errorMsg && (
              <button
                type="button"
                disabled={capturing}
                onClick={() => void handleCapture()}
                className="flex-1 py-2.5 rounded-xl bg-[#155ead] hover:bg-[#0f4a8a] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Camera className="size-4" />
                <span>{capturing ? 'Capturando...' : 'Capturar foto'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
