import { useEffect, useState } from 'react';

export interface ImgDim {
  w: number;
  h: number;
}

/** อ่านขนาดพิกเซลของภาพจากที่อยู่ภาพ (โหลดครั้งเดียว) */
export function useImageSize(url?: string | null): ImgDim | null {
  const [dim, setDim] = useState<ImgDim | null>(null);
  useEffect(() => {
    setDim(null);
    if (!url) return;
    let live = true;
    const img = new Image();
    img.onload = () => live && setDim({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return dim;
}

/** อ่านขนาดพิกเซลของไฟล์ที่เลือกก่อนอัปโหลด */
export function readFileSize(file: File): Promise<ImgDim> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('อ่านไฟล์ภาพไม่ได้ — ใช้ได้เฉพาะ JPG, PNG, WebP'));
    };
    img.src = objectUrl;
  });
}

/** ข้อความขนาดภาพจริงใต้รูปย่อ เช่น "1200×1800 px" */
export function ImgSize({ url }: { url?: string | null }) {
  const dim = useImageSize(url);
  return <small className="img-size">{dim ? `${dim.w}×${dim.h} px` : '…'}</small>;
}

export const fmtMB = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
