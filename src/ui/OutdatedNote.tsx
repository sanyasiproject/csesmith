import { useEffect, useState } from 'react';
import { isOutdated } from '../storage/store';
import { Icon } from './common';
import { usePageTheme } from './hooks';

const CHECK_EVERY_MS = 1000;

// Shown when the extension was updated while this page was open.
export function OutdatedNote() {
  const theme = usePageTheme();
  const [isShown, setShown] = useState(false);

  useEffect(() => {
    if (isShown) return;
    const check = setInterval(() => setShown(isOutdated()), CHECK_EVERY_MS);
    return () => clearInterval(check);
  }, [isShown]);

  if (!isShown) return null;
  return (
    <div className="smith outdated" data-theme={theme} role="alert">
      <p className="grow">
        <strong>CSESmith was updated.</strong> This page can no longer save. Copy what you typed since the update, then reload.
      </p>
      <button className="primary" onClick={() => location.reload()}>
        <Icon name="reset" /> Reload
      </button>
    </div>
  );
}
