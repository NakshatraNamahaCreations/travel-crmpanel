import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle, CheckCircle2, Loader2, LogOut, RefreshCw, Smartphone, Trash2,
} from 'lucide-react';
import { whatsappConnectionApi } from '../../api/whatsappConnection.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';

// How often the page asks the server for a fresh QR while a scan is pending. WhatsApp rotates
// the code every ~20s, so a slower poll would leave a dead code on screen.
const QR_POLL_MS = 4000;

const STATUS_TEXT = {
  none: 'Not connected',
  created: 'Starting…',
  starting: 'Starting…',
  qr_ready: 'Waiting for you to scan',
  authenticating: 'Linking…',
  ready: 'Connected',
  stopped: 'Disconnected',
  failed: 'Connection failed',
  not_configured: 'Not available',
};

/** Digits only, grouped the way an Indian mobile is usually written. */
function prettyPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : '';
}

/**
 * The admin links a team member's number for them: Connect starts that person's session, and this
 * window shows the QR to scan with their phone until the link completes.
 */
function MemberQrModal({ member, onClose }) {
  const queryClient = useQueryClient();
  const { data: state } = useQuery({
    queryKey: ['whatsapp-connection', 'member', member.id],
    queryFn: () => whatsappConnectionApi.get(member.id),
    refetchInterval: QR_POLL_MS,
  });
  const connected = state?.status === 'ready';
  const { data: qr } = useQuery({
    queryKey: ['whatsapp-connection', 'member-qr', member.id],
    queryFn: () => whatsappConnectionApi.qr(member.id),
    enabled: !connected,
    refetchInterval: QR_POLL_MS,
    gcTime: 0,
  });
  useEffect(() => {
    if (connected || qr?.status === 'ready') {
      toast.success(`${member.name}'s WhatsApp connected`);
      queryClient.invalidateQueries({ queryKey: ['whatsapp-connection'] });
      onClose();
    }
  }, [connected, qr?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="font-medium text-gray-900">Link {member.name}&rsquo;s WhatsApp</div>
        <p className="mt-1 text-sm text-gray-500">On {member.name}&rsquo;s phone: WhatsApp &rarr; Linked devices &rarr; Link a device, then scan.</p>
        <div className="mt-4 flex justify-center">
          <div className="rounded-lg bg-white p-3 shadow-sm ring-1 ring-gray-200">
            {qr?.qrCode
              ? <img src={qr.qrCode} alt="WhatsApp QR code" className="h-60 w-60" style={{ imageRendering: 'pixelated' }} />
              : <div className="flex h-60 w-60 items-center justify-center text-sm text-gray-400"><Loader2 size={18} className="mr-2 animate-spin" /> Generating a code…</div>}
          </div>
        </div>
        <div className="mt-4 flex justify-end"><button className="btn-secondary text-sm" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

export default function WhatsappConnectionPage() {
  const { user, organization, can } = useAuth();
  const queryClient = useQueryClient();
  // Admins link the company number (needs whatsapp.edit); every other user links their own.
  const isAdmin = user?.role === 'admin' || user?.role === 'owner';
  const canEdit = !isAdmin || user?.role === 'owner' || can('whatsapp.edit');
  const [showQr, setShowQr] = useState(false);
  const [memberQr, setMemberQr] = useState(null);
  const memberConnect = useMutation({
    mutationFn: (m) => whatsappConnectionApi.connect(m.id).then((d) => ({ d, m })),
    onSuccess: ({ d, m }) => {
      if (d.status === 'ready') { toast.success(`${m.name} is already connected`); queryClient.invalidateQueries({ queryKey: ['whatsapp-connection'] }); }
      else setMemberQr(m);
    },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not start a connection'),
  });
  const memberDisconnect = useMutation({
    mutationFn: (m) => whatsappConnectionApi.disconnect(m.id),
    onSuccess: () => { toast.success('Disconnected'); queryClient.invalidateQueries({ queryKey: ['whatsapp-connection'] }); },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not disconnect'),
  });

  const { data: state, isLoading, error } = useQuery({
    queryKey: ['whatsapp-connection'],
    queryFn: () => whatsappConnectionApi.get(),
    // Kept fresh even without the QR open: a handset can unlink the device at any time, and an
    // admin reading "Connected" while sends are failing is the worst thing this page could do.
    refetchInterval: 15000,
  });

  const connected = state?.status === 'ready';
  const awaitingScan = ['created', 'starting', 'qr_ready', 'authenticating'].includes(state?.status);

  // The QR is only fetched while a scan is actually pending, so a connected tenant's page makes
  // no needless calls to the gateway.
  const { data: qr } = useQuery({
    queryKey: ['whatsapp-connection', 'qr'],
    queryFn: () => whatsappConnectionApi.qr(),
    enabled: showQr && awaitingScan && !connected,
    refetchInterval: QR_POLL_MS,
    gcTime: 0,
  });

  // Close the QR panel the moment the link completes, and tell the admin which number took.
  useEffect(() => {
    if (qr?.status === 'ready' || state?.status === 'ready') {
      if (showQr) {
        setShowQr(false);
        toast.success('WhatsApp connected');
      }
      queryClient.invalidateQueries({ queryKey: ['whatsapp-connection'] });
    }
  }, [qr?.status, state?.status, showQr, queryClient]);

  const connectMutation = useMutation({
    mutationFn: () => whatsappConnectionApi.connect(),
    onSuccess: (data) => {
      queryClient.setQueryData(['whatsapp-connection'], data);
      if (data.status === 'ready') toast.success('Already connected');
      else setShowQr(true);
    },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not start a connection'),
  });

  const disconnectMutation = useMutation({
    mutationFn: () => whatsappConnectionApi.disconnect(),
    onSuccess: (data) => {
      queryClient.setQueryData(['whatsapp-connection'], data);
      setShowQr(false);
      toast.success('WhatsApp disconnected');
    },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not disconnect'),
  });

  const removeMutation = useMutation({
    mutationFn: () => whatsappConnectionApi.remove(),
    onSuccess: (data) => {
      queryClient.setQueryData(['whatsapp-connection'], data);
      setShowQr(false);
      toast.success('Connection removed');
    },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not remove the connection'),
  });

  const personal = state?.scope === 'personal';
  const busy = connectMutation.isPending || disconnectMutation.isPending || removeMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-500">
        <Loader2 size={20} className="mr-2 animate-spin" /> Loading…
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>{error.response?.data?.message || error.message || 'Could not read the connection state'}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">{personal ? 'Your WhatsApp' : 'Company WhatsApp'}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {personal
            ? <>Link your own WhatsApp number. Messages you send to guests from the CRM will go from this number.</>
            : <>Link {organization?.name || 'your company'}&rsquo;s WhatsApp number. Automatic messages, and messages from any user who has not linked their own number, go from this number.</>}
        </p>
      </div>

      {state?.configured === false ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            The WhatsApp gateway is not set up on this server yet, so a number cannot be linked.
            Contact support.
          </div>
        </div>
      ) : (
        <div className="max-w-2xl space-y-4">
          {/* Current state */}
          <div className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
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
                {!connected && canEdit && (
                  <button
                    className="btn-primary text-sm"
                    disabled={busy}
                    onClick={() => connectMutation.mutate()}
                  >
                    {connectMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Smartphone size={15} />}
                    {state?.hasSession ? 'Reconnect' : 'Connect WhatsApp'}
                  </button>
                )}
                {connected && canEdit && (
                  <button
                    className="btn-secondary text-sm"
                    disabled={busy}
                    onClick={() => disconnectMutation.mutate()}
                  >
                    <LogOut size={15} /> Disconnect
                  </button>
                )}
                {state?.hasSession && !connected && canEdit && (
                  <button
                    className="btn-secondary text-sm text-red-600"
                    disabled={busy}
                    onClick={() => removeMutation.mutate()}
                    title="Remove this session from the gateway"
                  >
                    <Trash2 size={15} /> Remove
                  </button>
                )}
              </div>
            </div>

            {state?.lastError && (
              <div className="mt-4 flex items-start gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{state.lastError}</span>
              </div>
            )}

            {!canEdit && (
              <p className="mt-4 text-sm text-gray-500">
                You can see the company connection but not change it. Ask an administrator to link or unlink the company number.
              </p>
            )}
          </div>

          {personal && !connected && (
            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
              <Smartphone size={16} className="mt-0.5 shrink-0" />
              <span>
                {state?.company?.connected
                  ? <>Until you link your number, your messages go from the company number{state.company.phone ? <> ({prettyPhone(state.company.phone)})</> : null}.</>
                  : <>No number is linked yet, for you or the company. Link yours to send messages.</>}
              </span>
            </div>
          )}

          {!personal && state?.team?.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="font-medium text-gray-900">Team members&rsquo; WhatsApp</div>
              <p className="mb-3 mt-0.5 text-sm text-gray-500">Link a number for a team member by scanning the QR with their phone. Their messages then go from their own number.</p>
              <ul className="divide-y divide-gray-100">
                {state.team.map((m) => (
                  <li key={m.id || m.name} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-gray-900">{m.name} <span className="text-gray-400 capitalize">· {m.role}</span></span>
                    <span className="flex items-center gap-3">
                      <span className={m.connected ? 'text-green-700' : 'text-gray-400'}>
                        {m.connected ? prettyPhone(m.phone) || 'Connected' : 'Not connected'}
                      </span>
                      {canEdit && m.id && (m.connected
                        ? <button className="btn-secondary text-xs" disabled={memberDisconnect.isPending} onClick={() => memberDisconnect.mutate(m)}><LogOut size={13} /> Disconnect</button>
                        : <button className="btn-primary text-xs" disabled={memberConnect.isPending} onClick={() => memberConnect.mutate(m)}>
                            {memberConnect.isPending && memberConnect.variables?.id === m.id ? <Loader2 size={13} className="animate-spin" /> : <Smartphone size={13} />} Connect
                          </button>)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* QR panel */}
          {showQr && !connected && (
            <div className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="font-medium text-gray-900">Scan with WhatsApp</div>
                  <p className="text-sm text-gray-500">
                    On the phone: WhatsApp &rarr; Linked devices &rarr; Link a device
                  </p>
                </div>
                <button
                  className="btn-secondary text-sm"
                  onClick={() => queryClient.invalidateQueries({ queryKey: ['whatsapp-connection', 'qr'] })}
                >
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              <div className="flex flex-col items-center gap-3">
                {/* White plate: a scanner wants dark-on-light whatever the page theme does. */}
                <div className="rounded-lg bg-white p-4 shadow-sm ring-1 ring-gray-200">
                  {qr?.qrCode ? (
                    <img
                      src={qr.qrCode}
                      alt="WhatsApp QR code"
                      className="h-64 w-64"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <div className="flex h-64 w-64 items-center justify-center text-sm text-gray-400">
                      <Loader2 size={18} className="mr-2 animate-spin" /> Generating a code…
                    </div>
                  )}
                </div>
                <p className="text-sm text-gray-500">
                  The code refreshes by itself &mdash; if it expires, wait for the next one.
                </p>
              </div>
            </div>
          )}

          <p className="text-sm text-gray-500">
            Linking uses your own WhatsApp account rather than Meta&rsquo;s paid Business API, so there is no
            per-message fee and no template approval. Keep the phone online, and only message guests who
            expect to hear from you &mdash; a number that sends unwanted messages can be blocked by WhatsApp.
          </p>
        </div>
      )}
      {memberQr && <MemberQrModal member={memberQr} onClose={() => setMemberQr(null)} />}
    </div>
  );
}
