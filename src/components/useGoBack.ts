import { useLocation, useNavigate } from 'react-router';

/** Goes back, or to a fallback when the page was opened directly. */
export function useGoBack(fallback: string) {
  const navigate = useNavigate();
  const { key } = useLocation();
  return () => {
    if (key === 'default') void navigate(fallback, { replace: true });
    else void navigate(-1);
  };
}
