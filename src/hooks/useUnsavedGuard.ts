import { useEffect, useRef } from 'react';
import { useNavGuard } from '../store/navGuardStore';

// dirty=true 인 동안, 사이드바로 다른 페이지로 이동하려 하면 App이 확인 팝업을 띄운다.
// 저장 안 한 편집이 있는 화면(전체 화면 편집기, 인라인 편집 등)에서 호출한다.
export function useUnsavedGuard(dirty: boolean) {
  const register = useNavGuard((s) => s.register);
  const key = useRef({});
  useEffect(() => {
    register(key.current, dirty);
    return () => register(key.current, false);
  }, [dirty, register]);
}
