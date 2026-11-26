import { api } from './client.js';

// Lead Sources & Assignment module. One file per concern below, all under /api/leads/*
// except the public ingest routes, which the website calls directly and no logged-in page
// ever touches.

// ── Reporting: the Lead Sources page ────────────────────────────────────────
export const leadReportApi = {
  // Channel cards, summary, weekly series and insights for a date range.
  // credit: 'last' | 'first' — which visit gets the credit when there were several.
  report: (params) => api.get('/leads/report', { params }).then((r) => r.data.data),
  // Recent leads table; pass channel to filter to one card.
  recent: (params) => api.get('/leads/recent', { params }).then((r) => r.data.data),
  // Per-campaign rows under a channel.
  campaigns: (params) => api.get('/leads/campaigns', { params }).then((r) => r.data.data),
  // One lead's full multi-touch journey, for the drawer.
  journey: (id) => api.get(`/leads/${id}/journey`).then((r) => r.data.data),
  // Setup-page health figure: how many leads have a known source, and what is losing them.
  health: (params) => api.get('/leads/health', { params }).then((r) => r.data.data),
};

// ── UTM capture settings ────────────────────────────────────────────────────
export const leadCaptureApi = {
  get: () => api.get('/leads/capture').then((r) => r.data.data),
  update: (payload) => api.patch('/leads/capture', payload).then((r) => r.data.data),
  // Dry-run the classifier on a URL + referrer; returns the channel and every field that
  // would be stored. Same code path the real ingest uses.
  test: (payload) => api.post('/leads/capture/test', payload).then((r) => r.data.data),
  // Install snippets for each stack, already filled with this tenant's token and settings.
  install: () => api.get('/leads/capture/install').then((r) => r.data.data),
  rotateToken: () => api.post('/leads/capture/rotate-token').then((r) => r.data.data),
};

// ── Tracking links ──────────────────────────────────────────────────────────
export const trackingLinkApi = {
  list: (params) => api.get('/leads/tracking-links', { params }).then((r) => r.data.data),
  // Preview without saving — drives the live builder output as the agent types.
  preview: (payload) => api.post('/leads/tracking-links/preview', payload).then((r) => r.data.data),
  create: (payload) => api.post('/leads/tracking-links', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/leads/tracking-links/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/leads/tracking-links/${id}`).then((r) => r.data.data),
};

// ── Ad spend (cost per lead / return on ad spend) ───────────────────────────
export const adSpendApi = {
  list: (params) => api.get('/leads/ad-spend', { params }).then((r) => r.data.data),
  save: (payload) => api.put('/leads/ad-spend', payload).then((r) => r.data.data),
};

// ── Automatic assignment ────────────────────────────────────────────────────
export const assignmentApi = {
  settings: () => api.get('/leads/assignment/settings').then((r) => r.data.data),
  updateSettings: (payload) => api.patch('/leads/assignment/settings', payload).then((r) => r.data.data),

  rules: () => api.get('/leads/assignment/rules').then((r) => r.data.data),
  createRule: (payload) => api.post('/leads/assignment/rules', payload).then((r) => r.data.data),
  updateRule: (id, payload) => api.patch(`/leads/assignment/rules/${id}`, payload).then((r) => r.data.data),
  removeRule: (id) => api.delete(`/leads/assignment/rules/${id}`).then((r) => r.data.data),
  reorderRules: (ids) => api.patch('/leads/assignment/rules/reorder', { ids }).then((r) => r.data.data),

  // Runs the real engine against a sample lead and returns { assignee, reasons[], ruleId }.
  simulate: (payload) => api.post('/leads/assignment/simulate', payload).then((r) => r.data.data),

  // Team with live load: open leads, capacity, availability, conversion rate.
  team: () => api.get('/leads/assignment/team').then((r) => r.data.data),
  updateRep: (userId, payload) => api.patch(`/leads/assignment/team/${userId}`, payload).then((r) => r.data.data),

  log: (params) => api.get('/leads/assignment/log', { params }).then((r) => r.data.data),
  reassign: (queryId, payload) => api.post(`/leads/assignment/reassign/${queryId}`, payload).then((r) => r.data.data),
  // Options the rule builder needs: condition fields, operators, methods, channels.
  meta: () => api.get('/leads/assignment/meta').then((r) => r.data.data),
};

// ── Setup checklist ─────────────────────────────────────────────────────────
export const leadSetupApi = {
  checklist: () => api.get('/leads/setup').then((r) => r.data.data),
};
