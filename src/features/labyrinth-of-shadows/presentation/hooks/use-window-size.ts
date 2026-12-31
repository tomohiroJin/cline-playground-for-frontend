import { useEffect, useState } from 'react';

const readSize = () => ({ width: window.innerWidth, height: window.innerHeight });

/** 窓の大きさ。変わると描画し直す */
export const useWindowSize = (): { width: number; height: number } => {
  const [size, setSize] = useState(readSize);
  useEffect(() => {
    const onResize = () => setSize(readSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};
