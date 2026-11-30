import { api } from './client.js';

// Address lookup. The Google key lives on the server, so these go through our own API.
export const placesApi = {
  /** Suggestions as the agent types. Shaped for AsyncSelect's loadOptions. */
  search: (q, { country } = {}) =>
    api.get('/places/search', { params: { q, ...(country ? { country } : {}) } }).then((r) => r.data.data),
  /** The chosen place broken into city / state / country / pin / street. */
  get: (placeId) => api.get(`/places/${encodeURIComponent(placeId)}`).then((r) => r.data.data),
};
