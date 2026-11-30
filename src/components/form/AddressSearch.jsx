import { useState } from 'react';
import toast from 'react-hot-toast';
import AsyncSelect from './AsyncSelect.jsx';
import { placesApi } from '../../api/places.js';

/**
 * Search an address on Google and hand the parts back.
 *
 * Every address in the app used to be typed free-hand, which is how one company ends up with
 * "Mumbai", "mumbai" and "Bombay" in the same column and the filters that group by city stop
 * grouping. This is the one place that lookup lives, so each form just says where to put the
 * result.
 *
 * @param {function} onPick   (details) => void — { formattedAddress, city, state, country,
 *                            pin, street, locality, lat, lng }. Called with null when cleared.
 * @param {string}  [value]   what to show in the box (usually the address already saved)
 * @param {string}  [label]   field label; pass null to render the control alone
 * @param {string}  [hint]    help text under the control
 */
export default function AddressSearch({
  onPick,
  value = '',
  label = 'Search address',
  hint = 'Pick a place and the address fills in below. You can still type it yourself.',
  placeholder = 'Search an address, hotel or landmark…',
}) {
  const [loading, setLoading] = useState(false);

  const handle = async (opt) => {
    if (!opt) { onPick?.(null); return; }
    // Typed rather than chosen — there is no Google place to expand, so pass the text through
    // and let the form keep whatever the agent wrote.
    if (!opt._id || opt._id === opt.name) {
      onPick?.({ formattedAddress: opt.name, typed: true });
      return;
    }
    setLoading(true);
    try {
      onPick?.(await placesApi.get(opt._id));
    } catch (err) {
      toast.error(err.message || 'Could not fetch that address');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {label && <label className="label">{label}</label>}
      <AsyncSelect
        loadOptions={(q) => placesApi.search(q)}
        value={value ? { _id: value, name: value } : null}
        onChange={handle}
        creatable
        onCreate={(name) => ({ _id: name, name })}
        placeholder={placeholder}
      />
      {(hint || loading) && (
        <p className="mt-1 text-xs text-slate-400">{loading ? 'Fetching address details…' : hint}</p>
      )}
    </div>
  );
}
