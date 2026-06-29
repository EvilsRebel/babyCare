import { ReactNode, useEffect, useState } from 'react';

import { LoadingView } from '@/components/LoadingView';

interface StartupGateProps {
  children: ReactNode;
}

export function StartupGate({ children }: StartupGateProps) {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsBootstrapping(false);
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  if (isBootstrapping) {
    return <LoadingView />;
  }

  return <>{children}</>;
}
