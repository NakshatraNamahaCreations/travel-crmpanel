// Indian GST states and union territories with their GST state codes (the first two
// digits of a GSTIN). Place of Supply on a tax invoice is one of these, written
// "Jammu and Kashmir (01)".

export const GST_STATES = [
  { code: '01', name: 'Jammu and Kashmir', alias: ['j&k', 'jammu', 'kashmir', 'srinagar'] },
  { code: '02', name: 'Himachal Pradesh', alias: ['shimla', 'manali'] },
  { code: '03', name: 'Punjab', alias: [] },
  { code: '04', name: 'Chandigarh', alias: [] },
  { code: '05', name: 'Uttarakhand', alias: ['uttaranchal', 'dehradun'] },
  { code: '06', name: 'Haryana', alias: ['gurgaon', 'gurugram'] },
  { code: '07', name: 'Delhi', alias: ['new delhi', 'ncr'] },
  { code: '08', name: 'Rajasthan', alias: ['jaipur'] },
  { code: '09', name: 'Uttar Pradesh', alias: ['lucknow', 'noida'] },
  { code: '10', name: 'Bihar', alias: ['patna'] },
  { code: '11', name: 'Sikkim', alias: ['gangtok'] },
  { code: '12', name: 'Arunachal Pradesh', alias: [] },
  { code: '13', name: 'Nagaland', alias: [] },
  { code: '14', name: 'Manipur', alias: [] },
  { code: '15', name: 'Mizoram', alias: [] },
  { code: '16', name: 'Tripura', alias: [] },
  { code: '17', name: 'Meghalaya', alias: ['shillong'] },
  { code: '18', name: 'Assam', alias: ['guwahati'] },
  { code: '19', name: 'West Bengal', alias: ['kolkata', 'darjeeling'] },
  { code: '20', name: 'Jharkhand', alias: ['ranchi'] },
  { code: '21', name: 'Odisha', alias: ['orissa', 'bhubaneswar'] },
  { code: '22', name: 'Chhattisgarh', alias: ['raipur'] },
  { code: '23', name: 'Madhya Pradesh', alias: ['bhopal', 'indore'] },
  { code: '24', name: 'Gujarat', alias: ['ahmedabad', 'surat'] },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu', alias: ['daman', 'diu', 'silvassa'] },
  { code: '27', name: 'Maharashtra', alias: ['mumbai', 'pune'] },
  { code: '29', name: 'Karnataka', alias: ['bengaluru', 'bangalore'] },
  { code: '30', name: 'Goa', alias: [] },
  { code: '31', name: 'Lakshadweep', alias: [] },
  { code: '32', name: 'Kerala', alias: ['kochi', 'cochin', 'trivandrum'] },
  { code: '33', name: 'Tamil Nadu', alias: ['chennai', 'madras', 'coimbatore'] },
  { code: '34', name: 'Puducherry', alias: ['pondicherry'] },
  { code: '35', name: 'Andaman and Nicobar Islands', alias: ['andaman', 'port blair'] },
  { code: '36', name: 'Telangana', alias: ['hyderabad'] },
  { code: '37', name: 'Andhra Pradesh', alias: ['vijayawada', 'visakhapatnam', 'vizag'] },
  { code: '38', name: 'Ladakh', alias: ['leh'] },
  { code: '97', name: 'Other Territory', alias: [] },
  { code: '99', name: 'Centre Jurisdiction', alias: [] },
];

/** "Jammu and Kashmir (01)" */
export const gstStateLabel = (s) => (s ? `${s.name} (${s.code})` : '');

/** The state whose label, name or code this saved Place of Supply is, if any. */
export function gstStateOf(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return null;
  const code = v.match(/\((\d{2})\)\s*$/)?.[1] || (/^\d{2}$/.test(v) ? v : null);
  if (code) return GST_STATES.find((s) => s.code === code) || null;
  return GST_STATES.find((s) => s.name.toLowerCase() === v) || null;
}

/** The state named somewhere in free text ("Lal Chowk, Srinagar"), aliases included. */
export function gstStateFromText(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-z&]+/g, ' ')} `;
  if (!t.trim()) return null;
  // Longest names first, so "West Bengal" wins over a shorter match inside it.
  const byLength = [...GST_STATES].sort((a, b) => b.name.length - a.name.length);
  return byLength.find((s) => t.includes(` ${s.name.toLowerCase()} `))
    || byLength.find((s) => s.alias.some((a) => t.includes(` ${a} `)))
    || null;
}

/** The state a GSTIN is registered in, from its first two digits. */
export function gstStateFromGstin(gstin) {
  const code = String(gstin || '').trim().slice(0, 2);
  return /^\d{2}$/.test(code) ? GST_STATES.find((s) => s.code === code) || null : null;
}

/** AsyncSelect loader: the state list filtered by name, alias or code. */
export function searchGstStates(search = '') {
  const q = String(search || '').trim().toLowerCase();
  const rows = GST_STATES.filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.startsWith(q) || s.alias.some((a) => a.includes(q)));
  return Promise.resolve(rows.map((s) => ({ _id: gstStateLabel(s), name: gstStateLabel(s) })));
}
