import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import SceneBackdrop from './SceneBackdrop.jsx';
import Toast from './Toast.jsx';

/**
 * A 2:1 frame that fits any window. Everything inside is laid out at 1440x720
 * (the same size as the design) and scaled with one CSS transform.
 */
export default function Stage({ children }) {
  const ref = useRef(null);
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const el = ref.current;
    const fit = () => el.style.setProperty('--k', String(el.clientWidth / 1440));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const inGame = pathname === '/play';
  const ownScene = ['/signin', '/welcome', '/account'].includes(pathname); // these pages draw their own animated scene
  return (
    <div className="stage" ref={ref}>
      <div className="ui">
        {!inGame && !ownScene && <SceneBackdrop />}
        {!inGame && !ownScene && <div className={`scene-fade ${pathname === '/' ? 'menu' : 'page'}`} />}
        {children}
        <Toast />
      </div>
    </div>
  );
}
