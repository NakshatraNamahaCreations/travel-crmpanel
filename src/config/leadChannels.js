// Mirror of server/src/config/leadChannels.js — colours, icons and labels for the lead
// acquisition channels. Kept client-side so a chart can paint itself without waiting on a
// round trip; the server remains the authority on which channel a lead actually belongs to.
export const LEAD_CHANNELS = [
  { key: 'google_ads', label: 'Google Ads', description: 'Search and Performance Max ads', icon: 'G', color: '#2a78d6', paid: true },
  { key: 'meta_ads', label: 'Facebook & Instagram', description: 'Meta ads, instant forms, WhatsApp ads', icon: 'f', color: '#eb6834', paid: true },
  { key: 'organic', label: 'Google Search (free)', description: 'SEO: the guest found your website', icon: 'S', color: '#1baf7a' },
  { key: 'blog', label: 'Blog articles', description: 'Readers of your travel blog', icon: 'B', color: '#eda100' },
  { key: 'referral', label: 'Referrals', description: 'Other websites and partners', icon: 'R', color: '#e87ba4' },
  { key: 'offline', label: 'WhatsApp, SMS & Offline', description: 'Broadcasts, flyers, QR codes', icon: 'W', color: '#6250d6' },
  { key: 'import', label: 'Excel / Google Sheet', description: 'Uploaded file or a linked Google Sheet', icon: 'X', color: '#0f9d58' },
  { key: 'direct', label: 'Direct / Unknown', description: 'Typed your URL, or no tracking', icon: 'D', color: '#64748b' },
];

export const LEAD_CHANNEL_KEYS = LEAD_CHANNELS.map((c) => c.key);

const FALLBACK = { key: 'direct', label: 'Direct / Unknown', icon: 'D', color: '#64748b', description: '' };

export const channelMeta = (key) => LEAD_CHANNELS.find((c) => c.key === key) || FALLBACK;

export const LINK_DESTINATIONS = [
  { key: 'meta', label: 'Facebook / Instagram ad', icon: 'f', color: '#eb6834', autoTemplate: true },
  { key: 'google', label: 'Google ad', icon: 'G', color: '#2a78d6', autoTemplate: true },
  { key: 'whatsapp', label: 'WhatsApp message', icon: 'W', color: '#128C7E' },
  { key: 'email', label: 'Email', icon: '@', color: '#0D1B3E' },
  { key: 'qr', label: 'Flyer / hoarding QR', icon: 'Q', color: '#6250d6' },
  { key: 'partner', label: 'Influencer / partner', icon: '★', color: '#e87ba4' },
];

// Reasons the engine gives for leaving a lead unassigned, in the words a manager needs.
export const UNASSIGNED_REASONS = {
  auto_off: 'Automatic assignment is switched off',
  held_after_hours: 'Arrived after hours and is held till morning',
  no_night_shift: 'Nobody is on the night shift',
  nobody_available: 'Nobody in the target group was available',
  no_rule: 'No rule matched and there is no catch-all',
};
