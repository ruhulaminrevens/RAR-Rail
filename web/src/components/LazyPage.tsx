import { useEffect, useState, type ComponentType } from 'react';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

/**
 * A page or map whose code is fetched on its own, so that the first page opens sooner. `ready` fetches it ahead of time.
 * One with an `onFail` is told when its code cannot be fetched, so that its page can show something else.
 */
export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>, Waiting?: ComponentType) {
  let Page: ComponentType<P> | null = null;
  const ready = async () => {
    Page ??= await load();
  };
  function Lazy(props: P) {
    const { T } = useUi();
    const [state, setState] = useState<'wait' | 'done' | 'failed'>('wait');
    useEffect(() => {
      if (state === 'wait')
        ready().then(
          () => setState('done'),
          () => {
            setState('failed');
            if ('onFail' in props && typeof props.onFail === 'function') props.onFail();
          },
        );
    }, [state]);
    if (Page) return <Page {...props} />;
    if (state !== 'failed') return Waiting ? <Waiting /> : null;
    return (
      <div className="note a">
        <Icon name="offline" />
        <div className="gr">{T('এই page নামানো যায়নি। Internet দেখে আবার চাপুন।', 'This page could not be loaded. Check the internet and try again.')}</div>
        <button type="button" className="b2" onClick={() => window.location.reload()}>
          {T('আবার', 'Retry')}
        </button>
      </div>
    );
  }
  return Object.assign(Lazy, { ready, isReady: () => Page !== null });
}
