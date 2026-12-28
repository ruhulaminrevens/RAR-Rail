import { Icon, type IconName } from './Icon';

export function CardHead({ icon, tone, title, note }: { icon: IconName; tone: 'b' | 'g' | 'a' | 'r'; title: string; note: string }) {
  return (
    <div className="row">
      <span className={`ch-i ${tone}`}>
        <Icon name={icon} />
      </span>
      <div className="gr">
        <h2>{title}</h2>
        <p className="mu sm">{note}</p>
      </div>
    </div>
  );
}
