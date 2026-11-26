import { channelMeta } from '../../config/leadChannels.js';
import { cn } from '../../lib/cn.js';

const SIZES = {
  sm: 'h-[22px] w-[22px] rounded-md text-[10.5px]',
  md: 'h-[30px] w-[30px] rounded-lg text-[13px]',
  lg: 'h-11 w-11 rounded-xl text-[17px]',
};

/** The coloured square that stands for a channel. Used on cards, table rows and the drawer so
 *  one colour always means one channel wherever it appears. */
export function ChannelIcon({ channel, size = 'md', className }) {
  const meta = channelMeta(channel);
  return (
    <span
      className={cn('grid shrink-0 place-items-center font-bold text-white', SIZES[size] || SIZES.md, className)}
      style={{ background: meta.color }}
      aria-hidden="true"
    >
      {meta.icon}
    </span>
  );
}

/** Icon plus the channel's name, for table cells and inline references. */
export default function ChannelBadge({ channel, size = 'sm', className, showLabel = true }) {
  const meta = channelMeta(channel);
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap font-medium', className)}>
      <ChannelIcon channel={channel} size={size} />
      {showLabel && meta.label}
    </span>
  );
}
