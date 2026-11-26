// Standard entry-ticket prices for well-known Maldives excursions.
// Mirrors server/src/pdf/quotationHtml.js's STD_TICKETS (kept in sync by
// hand — the server copy drives the PDF's default-ticket chip, this one
// drives auto-adding a real priced ticket row in the Quote Builder when a
// matching Transport Service is picked and nothing already covers it).
// minAge: travellers below this age don't need (or aren't charged for) the
// ticket — 0 means everyone, including infants, is counted.
export const STD_TICKETS = [
  { svc: /sandbank/i, act: /sandbank|picnic/i, label: 'Sandbank Permit', price: 350, minAge: 0, ageNote: '' },
  { svc: /marine\s*park|protected\s*area/i, act: /marine\s*park|conservation|protected\s*area/i, label: 'Marine Park Fee', price: 600, minAge: 5, ageNote: 'above 5 yrs' },
  { svc: /snorkel/i, act: /snorkel|mask\s*&\s*fin/i, label: 'Snorkel Gear Hire', price: 450, minAge: 3, ageNote: 'above 3 yrs' },
  { svc: /dolphin|sunset\s*cruise/i, act: /dolphin|sunset\s*cruise/i, label: 'Cruise Ticket', price: 1200, minAge: 2, ageNote: 'above 2 yrs' },
  { svc: /submarine|underwater\s*observ/i, act: /submarine|underwater/i, label: 'Submarine Ticket', price: 1800, minAge: 2, ageNote: 'above 2 yrs' },
  { svc: /whale\s*shark|manta/i, act: /whale\s*shark|manta|excursion/i, label: 'Excursion Permit', price: 800, minAge: 2, ageNote: 'above 2 yrs' },
];
