import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle, CheckCircle2, Loader2, LogOut, RefreshCw, Smartphone, Trash2, X,
} from 'lucide-react';
import { ownerApi } from '../../api/owner.js';
import { cn } from '../../lib/cn.js';

// WhatsApp rotates the code every ~20s, so a slower poll would leave a dead one on screen.
const QR_POLL_MS = 4000;

// Keyed by the gateway's own session statuses (disconnected / initializing / qr_ready /
// authenticating / ready / action_required / failed), plus the few this side adds. The
// gateway's `initializing` and `disconnected` were missing, so the state the dialog shows for
// the first seconds after Connect — and after a drop — had no label at all.
const STATUS_TEXT = {
  none: 'Not connected',
  created: 'Starting…',
  starting: 'Starting…',
  initializing: 'Starting…',
  qr_ready: 'Waiting for the scan',
  authenticating: 'Linking…',
  ready: 'Connected',
  action_required: 'Check your phone',
  disconnected: 'Disconnected',
  stopped: 'Disconnected',
  failed: 'Connection failed',
  not_configured: 'Gateway not set up',
};

function prettyPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : '';
}

/**
 * Link one company's own WhatsApp number from the owner panel.
 *
 * The company's staff scan the code, not the platform owner's phone — whichever handset scans
 * becomes the number every guest of that company hears from.
 */
export default function OrgWhatsappModal({ org, onClose }) {
  const queryClient = useQueryClient();
  const [showQr, setShowQr] = useState(false);
  const orgId = org?._id;

  const { data: state, isLoading, error } = useQuery({
    queryKey: ['owner-whatsapp', orgId],
    queryFn: () => ownerApi.getWhatsapp(orgId),
    enabled: !!orgId,
    refetchInterval: 15000,
  });

  const connected = state?.status === 'ready';
  // `initializing` belongs here: it is the gateway's state for the seconds between Connect and
  // the code appearing. Leaving it out disabled the QR poll during exactly that window, so the
  // dialog sat blank until the 15s status poll happened to notice `qr_ready`.
  const awaitingScan = ['created', 'starting', 'initializing', 'qr_ready', 'authenticating']
    .includes(state?.status);

  const { data: qr } = useQuery({
    queryKey: ['owner-whatsapp', orgId, 'qr'],
    queryFn: () => ownerApi.getWhatsappQr(orgId),
    enabled: !!orgId && showQr && awaitingScan && !connected,
    refetchInterval: QR_POLL_MS,
    gcTime: 0,
  });

  // Close the code the moment the link takes, and name the number that took it.
  useEffect(() => {
    if ((qr?.status === 'ready' || state?.status === 'ready') && showQr) {
      setShowQr(false);
      toast.success(`${org?.name || 'Company'} connected on WhatsApp`);
      queryClient.invalidateQueries({ queryKey: ['owner-whatsapp', orgId] });
    }
  }, [qr?.status, state?.status, showQr, orgId, org?.name, queryClient]);

  // Written out rather than built by a helper: a helper that calls useMutation would be a hook
  // call inside a plain function, which the rules of hooks forbid.
  const onMutationError = (e) =>
    toast.error(e.response?.data?.message || e.message || 'Something went wrong');

  const connectMutation = useMutation({
    mutationFn: () => ownerApi.connectWhatsapp(orgId),
    onSuccess: (data) => {
      queryClient.setQueryData(['owner-whatsapp', orgId], data);
      if (data.status === 'ready') toast.success('Already connected');
      else setShowQr(true);
    },
    onError: onMutationError,
  });

  const disconnectMutation = useMutation({
    mutationFn: () => ownerApi.disconnectWhatsapp(orgId),
    onSuccess: (data) => {
      queryClient.setQueryData(['owner-whatsapp', orgId], data);
      setShowQr(false);
      toast.success('Disconnected');
    },
    onError: onMutationError,
  });

  const removeMutation = useMutation({
    mutationFn: () => ownerApi.removeWhatsapp(orgId),
    onSuccess: (data) => {
      queryClient.setQueryData(['owner-whatsapp', orgId], data);
      setShowQr(false);
      toast.success('Connection removed');
    },
    onError: onMutationError,
  });

  const busy = connectMutation.isPending || disconnectMutation.isPending || removeMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">WhatsApp &mdash; {org?.name}</h2>
            <p className="mt-0.5 text-sm text-gray-500">
              The number linked here sends every message to this company&rsquo;s guests.
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-gray-500">
              <Loader2 size={18} className="mr-2 animate-spin" /> Loading…
            </div>
          ) : error ? (
            <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{error.response?.data?.message || error.message}</span>
            </div>
          ) : state?.configured === false ? (
            <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>The WhatsApp gateway is not set up on this server, so no number can be linked yet.</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-full',
                      connected ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    )}
                  >
                    {connected ? <CheckCircle2 size={20} /> : <Smartphone size={20} />}
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">
                      {STATUS_TEXT[state?.status] || state?.status || 'Not connected'}
                    </div>
                    <div className="text-sm text-gray-500">
                      {connected && state?.phone
                        ? `${prettyPhone(state.phone)}${state.pushName ? ` · ${state.pushName}` : ''}`
                        : 'No number linked yet'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!connected && (
                    <button className="btn-primary text-sm" disabled={busy} onClick={() => connectMutation.mutate()}>
                      {connectMutation.isPending
                        ? <Loader2 size={15} className="animate-spin" />
                        : <Smartphone size={15} />}
                      {state?.hasSession ? 'Reconnect' : 'Connect'}
                    </button>
                  )}
                  {connected && (
                    <button className="btn-secondary text-sm" disabled={busy} onClick={() => disconnectMutation.mutate()}>
                      <LogOut size={15} /> Disconnect
                    </button>
                  )}
                  {state?.hasSession && !connected && (
                    <button
                      className="btn-secondary text-sm text-red-600"
                      disabled={busy}
                      onClick={() => removeMutation.mutate()}
                      title="Remove this session from the gateway"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              {state?.lastError && (
                <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>{state.lastError}</span>
                </div>
              )}

              {showQr && !connected && (
                <div className="rounded-lg border border-gray-200 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm text-gray-600">
                      On <strong>{org?.name}</strong>&rsquo;s phone: WhatsApp &rarr; Linked devices &rarr; Link a device
                    </p>
                    <button
                      className="btn-secondary text-xs"
                      onClick={() => queryClient.invalidateQueries({ queryKey: ['owner-whatsapp', orgId, 'qr'] })}
                    >
                      <RefreshCw size={14} /> Refresh
                    </button>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    {/* White plate: a scanner wants dark-on-light whatever the page does. */}
                    <div className="rounded-lg bg-white p-3 ring-1 ring-gray-200">
                      {qr?.qrCode ? (
                        <img
                          src={qr.qrCode}
                          alt="WhatsApp QR code"
                          className="h-56 w-56"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <div className="flex h-56 w-56 items-center justify-center text-sm text-gray-400">
                          <Loader2 size={18} className="mr-2 animate-spin" /> Generating a code…
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">The code refreshes by itself.</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
