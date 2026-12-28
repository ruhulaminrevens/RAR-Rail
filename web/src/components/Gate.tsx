import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import type { Translate } from '../i18n';
import { SCENE_HTML } from '../lib/scene';
import { Icon, type IconName } from './Icon';

const scene = { __html: SCENE_HTML };

/** The page around signing in: the railway scene on one side, the form on the other. */
export function Gate({
  side = 'left',
  moved = false,
  left,
  right,
  corner,
  children,
}: {
  /** Where the scene stands on wide screens. */
  side?: 'left' | 'right';
  /** True once the person has switched, so the page does not open with the sweep. */
  moved?: boolean;
  left: ReactNode;
  right?: ReactNode;
  corner?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rr gate" data-side={side} data-moved={moved || undefined}>
      <div className="gate-card">
        <div className="gate-scene">
          <div className="gate-rs" dangerouslySetInnerHTML={scene} />
          <div className="gate-copy l" inert={side !== 'left'}>
            <GateBrand />
            {left}
          </div>
          {right && (
            <div className="gate-copy r" inert={side !== 'right'}>
              <GateBrand />
              {right}
            </div>
          )}
        </div>
        <main className="gate-form">{children}</main>
      </div>
      {corner && <div className="gate-corner">{corner}</div>}
    </div>
  );
}

function GateBrand() {
  return (
    <div className="brand">
      <span className="mark">
        <Icon name="train" />
      </span>
      RAR Rail
    </div>
  );
}

type GateFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  T: Translate;
  label: string;
  icon: IconName;
  value: string;
  onChange: (value: string) => void;
};

export function GateField({ T, label, icon, value, onChange, type, ...rest }: GateFieldProps) {
  const [shown, setShown] = useState(false);
  const secret = type === 'password';
  return (
    <div className="gf">
      <label className="f">
        <span>{label}</span>
        <span className="gf-in">
          <Icon name={icon} size={19} />
          <input {...rest} type={secret && shown ? 'text' : type} value={value} onChange={(e) => onChange(e.target.value)} />
        </span>
      </label>
      {secret && (
        <button
          type="button"
          className="gf-eye"
          aria-pressed={shown}
          aria-label={T('পাসওয়ার্ড দেখুন', 'Show password')}
          onClick={() => setShown(!shown)}
        >
          <Icon name={shown ? 'eyeOff' : 'eye'} size={19} />
        </button>
      )}
    </div>
  );
}
