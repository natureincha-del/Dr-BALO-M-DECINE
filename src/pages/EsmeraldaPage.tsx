import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Clock,
  Coins,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Power,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { EsmeraldaVisualCard } from '../components/EsmeraldaVisualCard.tsx';
import { useApp } from '../context/AppContext.tsx';
import {
  beaconCloseEsmeraldaSession,
  closeEsmeraldaSessionApi,
  downloadEsmeraldaSessionPdf,
  fetchEsmeraldaSessionDetail,
  fetchEsmeraldaStatus,
  openEsmeraldaSession,
  sendEsmeraldaMessageStream,
} from '../lib/api.ts';
import { db } from '../lib/firebase.ts';
import {
  ACADEMIC_YEAR_LABELS,
  AcademicYear,
  EsmeraldaMessage,
  EsmeraldaReference,
  EsmeraldaSession,
} from '../types.ts';

const QUICK_PROMPTS = [
  'Explique-moi le raisonnement diagnostique devant une dyspnée aiguë fébrile',
  'Quels sont les critères Sepsis-3 et la prise en charge de la 1re heure ?',
  'Compare maladie de Crohn et rectocolite hémorragique (RCH)',
  'Comment interpréter un gaz du sang avec acidose respiratoire ?',
];

const REFERENCE_KIND_LABELS: Record<EsmeraldaReference['kind'], string> = {
  guideline: 'Recommandation officielle',
  study: 'Étude scientifique',
  textbook: 'Ouvrage / Manuel',
  other: 'Source médicale',
};

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatInlineBold(safeHtml: string): string {
  return safeHtml.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-[#0A2351]">$1</strong>');
}

function renderFormattedLines(content: string) {
  return content.split('\n').map((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) return <div key={i} className="h-2" />;
    if (line.startsWith('### ')) {
      return (
        <h4 key={i} className="text-sm font-extrabold text-[#0A2351] mt-3 mb-1">
          {line.slice(4)}
        </h4>
      );
    }
    if (line.startsWith('## ')) {
      return (
        <h3 key={i} className="text-[15px] font-extrabold text-[#0F5C4D] mt-3 mb-1">
          {line.slice(3)}
        </h3>
      );
    }
    if (/^[-*•]\s+/.test(line.trim())) {
      const text = line.trim().replace(/^[-*•]\s+/, '');
      return (
        <div key={i} className="flex items-start gap-2 pl-1 text-sm leading-relaxed">
          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
          <span dangerouslySetInnerHTML={{ __html: formatInlineBold(escapeHtml(text)) }} />
        </div>
      );
    }
    return (
      <p
        key={i}
        className="text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: formatInlineBold(escapeHtml(line)) }}
      />
    );
  });
}

function formatSessionLabel(sess: { sessionNumber?: number; id: string }) {
  return sess.sessionNumber ? `Session #${sess.sessionNumber}` : `Session ${sess.id.slice(-5).toUpperCase()}`;
}

function formatDateTimeFr(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimeOnlyFr(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function ReferencesBlock({
  references,
  notice,
}: {
  references?: EsmeraldaReference[];
  notice?: string;
}) {
  const hasRefs = Array.isArray(references) && references.length > 0;
  if (!hasRefs && !notice) return null;

  return (
    <div className="mt-3 pt-2.5 border-t border-emerald-200/80 space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#0A2351]">
        <FileText className="w-3.5 h-3.5 text-[#1557B0] shrink-0" />
        <span>Références médicales</span>
      </div>

      {!hasRefs ? (
        <p className="text-[11px] italic text-slate-600 leading-relaxed">
          {notice || 'Aucune source externe vérifiable n’a été retournée pour cette réponse.'}
        </p>
      ) : (
        <ol className="space-y-1.5 text-[11px] text-slate-700 leading-snug">
          {references.map((ref, idx) => (
            <li
              key={ref.id || idx}
              className={`rounded-lg px-2.5 py-2 border ${
                ref.isOlderOrUnverified
                  ? 'bg-amber-50/90 border-amber-200'
                  : 'bg-white/90 border-slate-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-bold text-[#0A2351]">
                  {idx + 1}. {ref.sourceOrAuthors}
                </span>
                <span className="text-[10px] font-semibold text-[#1557B0]">
                  · {REFERENCE_KIND_LABELS[ref.kind] || 'Source'}
                </span>
                {ref.year && (
                  <span className="text-[10px] font-semibold text-slate-500">({ref.year})</span>
                )}
              </div>
              <p className="text-slate-700 mt-0.5">{ref.title}</p>
              {ref.isOlderOrUnverified && (
                <p className="text-[10px] font-semibold text-amber-800 inline-flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Source antérieure à 2018 ou nécessitant vérification actualisée</span>
                </p>
              )}
              {ref.note && <p className="text-[10px] italic text-slate-500 mt-0.5">{ref.note}</p>}
              {ref.url && (
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1557B0] hover:underline mt-1 break-all"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span>Consulter la source</span>
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function MessageBubble({
  message,
  isStreaming = false,
}: {
  message: EsmeraldaMessage;
  isStreaming?: boolean;
}) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[94%] sm:max-w-[85%] rounded-2xl px-4 py-3 space-y-1 ${
          isUser
            ? 'bg-[#0A2351] text-white rounded-br-sm'
            : 'bg-[#F0FAF7] border border-emerald-200/80 text-slate-800 rounded-bl-sm'
        }`}
      >
        {!isUser && (
          <div className="flex items-center gap-2 mb-1">
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#0F5C4D]">
              Esmeralda
            </p>
            {isStreaming && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                En direct
              </span>
            )}
          </div>
        )}
        {isUser ? (
          <p className="text-sm leading-relaxed whitespace-pre-line">{message.content}</p>
        ) : (
          <div className="space-y-1">
            {renderFormattedLines(message.content)}
            {isStreaming && (
              <span
                className="inline-block w-2 h-4 bg-[#0F5C4D] rounded-[2px] animate-pulse align-middle"
                aria-hidden="true"
              />
            )}
          </div>
        )}

        {!isUser && Array.isArray(message.visuals) && message.visuals.length > 0 && (
          <div className="space-y-2">
            {message.visuals.map((vis, idx) => (
              <EsmeraldaVisualCard key={vis.id || idx} visual={vis} />
            ))}
          </div>
        )}

        {!isUser && (message.references?.length || message.referencesNotice) && (
          <ReferencesBlock references={message.references} notice={message.referencesNotice} />
        )}

        <p className={`text-[10px] text-right pt-1 ${isUser ? 'text-blue-200' : 'text-slate-400'}`}>
          {formatTimeOnlyFr(message.createdAt)}
        </p>
      </div>
    </div>
  );
}

type HistoryEntry = Omit<EsmeraldaSession, 'messages'> & {
  hasFullArchive?: boolean;
};

export function EsmeraldaPage() {
  const { user, economy, getIdToken, applyEconomySnapshot, navigate, showToast } = useApp();

  const [sessionCost, setSessionCost] = useState(100);
  const [isFreeAdmin, setIsFreeAdmin] = useState(false);
  const [coins, setCoins] = useState(economy?.coins ?? 0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [firestoreSessionsMap, setFirestoreSessionsMap] = useState<Record<string, EsmeraldaSession>>({});
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Free read-only archive viewer state (NEVER reopens a paid session!)
  const [viewingSession, setViewingSession] = useState<EsmeraldaSession | null>(null);
  const [loadingViewerId, setLoadingViewerId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const [activeSession, setActiveSession] = useState<EsmeraldaSession | null>(null);
  const closeTokenRef = useRef<string | null>(null);
  const activeSessionRef = useRef<EsmeraldaSession | null>(null);

  const [messages, setMessages] = useState<EsmeraldaMessage[]>([]);
  const [input, setInput] = useState('');
  const [yearLevel, setYearLevel] = useState<AcademicYear>(5);
  const [specialtyHint, setSpecialtyHint] = useState('');

  const [opening, setOpening] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    if (typeof economy?.coins === 'number') setCoins(economy.coins);
  }, [economy?.coins]);

  // Automatic silent persistence into Firestore (strictly owner-isolated: userId == user.uid)
  const syncSessionToFirestore = useCallback(
    async (sessionData: EsmeraldaSession, overrideMessages?: EsmeraldaMessage[]) => {
      if (!user || !sessionData?.id) return;
      const msgs = (overrideMessages ?? sessionData.messages ?? []).slice(0, 500);
      const firstUserMsg = msgs.find((m) => m.role === 'user');
      const inferredTitle =
        sessionData.title ||
        (firstUserMsg ? firstUserMsg.content.trim().replace(/\s+/g, ' ').slice(0, 90) : undefined);

      const docPayload = stripUndefinedDeep({
        id: sessionData.id,
        userId: user.uid,
        ...(sessionData.sessionNumber ? { sessionNumber: Math.max(1, Math.floor(sessionData.sessionNumber)) } : {}),
        ...(inferredTitle ? { title: inferredTitle.slice(0, 200) } : {}),
        status: sessionData.status,
        costCoins: Number(sessionData.costCoins) || 0,
        isFreeAdmin: Boolean(sessionData.isFreeAdmin),
        openedAt: sessionData.openedAt,
        ...(sessionData.closedAt ? { closedAt: sessionData.closedAt } : {}),
        ...(sessionData.closedReason ? { closedReason: sessionData.closedReason } : {}),
        messageCount: msgs.length,
        messages: msgs,
        updatedAt: new Date().toISOString(),
      });

      try {
        await setDoc(doc(db, 'esmeraldaSessions', sessionData.id), docPayload, { merge: true });
        const normalized: EsmeraldaSession = {
          ...sessionData,
          uid: user.uid,
          ...(inferredTitle ? { title: inferredTitle } : {}),
          messageCount: msgs.length,
          messages: msgs,
        };
        setFirestoreSessionsMap((prev) => ({ ...prev, [normalized.id]: normalized }));
      } catch (err) {
        console.warn('Firestore auto-save Esmeralda warning:', err);
      }
    },
    [user],
  );

  const loadStatus = useCallback(async () => {
    if (!user) return;
    setLoadingStatus(true);
    try {
      const token = await getIdToken();
      const [serverRes, fsSnap] = await Promise.allSettled([
        token ? fetchEsmeraldaStatus(token) : Promise.reject(new Error('No token')),
        getDocs(query(collection(db, 'esmeraldaSessions'), where('userId', '==', user.uid))),
      ]);

      const mergedMap = new Map<string, HistoryEntry>();
      const localFsFull: Record<string, EsmeraldaSession> = {};

      if (fsSnap.status === 'fulfilled') {
        fsSnap.value.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const id = String(data.id || d.id);
          const msgs = Array.isArray(data.messages) ? (data.messages as EsmeraldaMessage[]) : [];
          const full: EsmeraldaSession = {
            id,
            uid: String(data.userId || user.uid),
            sessionNumber: typeof data.sessionNumber === 'number' ? data.sessionNumber : undefined,
            title: typeof data.title === 'string' ? data.title : undefined,
            status: data.status === 'open' ? 'open' : 'closed',
            costCoins: Number(data.costCoins) || 0,
            isFreeAdmin: Boolean(data.isFreeAdmin),
            openedAt: String(data.openedAt || new Date().toISOString()),
            closedAt: typeof data.closedAt === 'string' ? data.closedAt : undefined,
            closedReason:
              data.closedReason === 'manual' ||
              data.closedReason === 'auto_disconnect' ||
              data.closedReason === 'replaced'
                ? data.closedReason
                : undefined,
            messageCount: msgs.length,
            messages: msgs,
          };
          localFsFull[id] = full;
          mergedMap.set(id, {
            id: full.id,
            uid: full.uid,
            sessionNumber: full.sessionNumber,
            title: full.title,
            // Past reloaded sessions are never presented as active/open here
            status: activeSessionRef.current?.id === full.id ? activeSessionRef.current.status : 'closed',
            costCoins: full.costCoins,
            isFreeAdmin: full.isFreeAdmin,
            openedAt: full.openedAt,
            closedAt: full.closedAt,
            closedReason: full.closedReason,
            messageCount: full.messageCount,
            hasFullArchive: true,
          });
        });
        setFirestoreSessionsMap(localFsFull);
      }

      if (serverRes.status === 'fulfilled') {
        const st = serverRes.value;
        setCoins(st.coins);
        setSessionCost(st.sessionCostCoins);
        setIsFreeAdmin(st.isFreeAdmin);
        for (const s of st.sessions || []) {
          const prev = mergedMap.get(s.id);
          mergedMap.set(s.id, {
            ...prev,
            ...s,
            messageCount: Math.max(prev?.messageCount || 0, s.messageCount || 0),
            hasFullArchive: Boolean(prev?.hasFullArchive || true),
          });
        }
      }

      // Sort descending and assign stable sequential session numbers if missing
      const sorted = Array.from(mergedMap.values()).sort((a, b) =>
        a.openedAt.localeCompare(b.openedAt),
      );
      const numbered = sorted.map((entry, idx) => ({
        ...entry,
        sessionNumber: entry.sessionNumber || idx + 1,
      }));
      numbered.reverse();
      setHistory(numbered);
    } catch (err) {
      console.warn('Esmeralda status error:', err);
    } finally {
      setLoadingStatus(false);
    }
  }, [user, getIdToken]);

  // Never restore an open session across page reloads — always start closed!
  useEffect(() => {
    setViewingSession(null);
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  // Auto-close session permanently on pagehide, beforeunload, or leaving the Esmeralda view
  useEffect(() => {
    const closeImmediately = () => {
      const sess = activeSessionRef.current;
      const token = closeTokenRef.current;
      if (sess && sess.status === 'open' && token) {
        beaconCloseEsmeraldaSession(sess.id, token);
        const closedCopy: EsmeraldaSession = {
          ...sess,
          status: 'closed',
          closedAt: new Date().toISOString(),
          closedReason: 'auto_disconnect',
        };
        syncSessionToFirestore(closedCopy).catch(() => {});
        activeSessionRef.current = null;
        closeTokenRef.current = null;
      }
    };

    window.addEventListener('pagehide', closeImmediately);
    window.addEventListener('beforeunload', closeImmediately);

    return () => {
      window.removeEventListener('pagehide', closeImmediately);
      window.removeEventListener('beforeunload', closeImmediately);
      closeImmediately();
    };
  }, [syncSessionToFirestore]);

  useEffect(() => {
    if (activeSession?.status === 'open') {
      scrollEndRef.current?.scrollIntoView({
        behavior: streamingMsgId ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [messages, sending, streamingMsgId, activeSession?.status]);

  const handleOpenSession = async () => {
    if (!user || opening) return;
    setErrorMsg(null);
    setViewingSession(null);
    setOpening(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session utilisateur expirée. Reconnectez-vous.');
      const idemKey = `esm_open_${user.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await openEsmeraldaSession(token, idemKey);

      const nextNum =
        res.session.sessionNumber ||
        history.reduce((mx, h) => Math.max(mx, h.sessionNumber || 0), 0) + 1;
      const welcomeMsg: EsmeraldaMessage = {
        id: 'welcome',
        role: 'assistant',
        content:
          'Bonjour ! Je suis **Esmeralda**, votre assistante médicale universitaire.\n\nPosez-moi librement vos questions en sémiologie, physiopathologie, diagnostic, biologie, examens complémentaires, urgences ou conduite à tenir. Chaque réponse inclut des **références médicales** vérifiées et, lorsque c’est utile, un **schéma pédagogique** ou tableau comparatif. Votre conversation est enregistrée automatiquement dans votre historique privé.',
        createdAt: new Date().toISOString(),
      };
      const enrichedSession: EsmeraldaSession = {
        ...res.session,
        sessionNumber: nextNum,
        messages: [welcomeMsg],
        messageCount: 1,
      };

      setActiveSession(enrichedSession);
      activeSessionRef.current = enrichedSession;
      closeTokenRef.current = res.closeToken;
      setMessages([welcomeMsg]);
      applyEconomySnapshot(res.economy);
      setCoins(res.economy.coins);

      await syncSessionToFirestore(enrichedSession, [welcomeMsg]);

      showToast(
        'success',
        res.session.isFreeAdmin ? 'Session ouverte (SUPER_ADMIN gratuit)' : `Session #${nextNum} ouverte`,
        res.session.isFreeAdmin ? '0 pièce débitée.' : `${res.session.costCoins} pièces débitées.`,
      );
      await loadStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’ouvrir une session.');
    } finally {
      setOpening(false);
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession || closing) return;
    setClosing(true);
    try {
      const token = await getIdToken();
      let closedRecord: EsmeraldaSession | null = null;
      if (token) {
        const res = await closeEsmeraldaSessionApi(token, activeSession.id, 'manual');
        closedRecord = res.session;
      } else if (closeTokenRef.current) {
        beaconCloseEsmeraldaSession(activeSession.id, closeTokenRef.current);
      }
      const finalMsgs = messages.length >= (closedRecord?.messages?.length || 0)
        ? messages
        : closedRecord?.messages || messages;
      const updatedSession: EsmeraldaSession = {
        ...(closedRecord || activeSession),
        sessionNumber: activeSession.sessionNumber,
        status: 'closed',
        closedAt: closedRecord?.closedAt || new Date().toISOString(),
        closedReason: 'manual',
        messages: finalMsgs,
        messageCount: finalMsgs.length,
      };

      setActiveSession(updatedSession);
      activeSessionRef.current = null;
      closeTokenRef.current = null;
      await syncSessionToFirestore(updatedSession, finalMsgs);
      showToast('info', 'Session fermée', 'Elle reste consultable gratuitement dans votre historique.');
      await loadStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la fermeture.');
    } finally {
      setClosing(false);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || !activeSession || activeSession.status !== 'open' || sending) return;
    setErrorMsg(null);
    setSending(true);
    if (!overrideText) setInput('');

    const optimisticUserId = `tmp_u_${Date.now()}`;
    const streamAssistantId = `tmp_a_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const baseMessages = [...messages];
    const optimisticUserMsg: EsmeraldaMessage = {
      id: optimisticUserId,
      role: 'user',
      content: text,
      createdAt: nowIso,
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    let currentUserId = optimisticUserId;
    let streamCreated = false;
    let streamedText = '';

    const ensureAssistantBubble = (patch?: Partial<EsmeraldaMessage>) => {
      if (!streamCreated) {
        streamCreated = true;
        setStreamingMsgId(streamAssistantId);
        setMessages((prev) => [
          ...prev,
          {
            id: streamAssistantId,
            role: 'assistant',
            content: streamedText,
            createdAt: new Date().toISOString(),
            ...patch,
          },
        ]);
      } else if (patch) {
        setMessages((prev) =>
          prev.map((m) => (m.id === streamAssistantId ? { ...m, ...patch } : m)),
        );
      }
    };

    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');

      const res = await sendEsmeraldaMessageStream(
        token,
        activeSession.id,
        {
          content: text,
          yearLevel,
          specialty: specialtyHint.trim() || undefined,
        },
        {
          onUserSaved: (savedUser) => {
            currentUserId = savedUser.id;
            setMessages((prev) =>
              prev.map((m) => (m.id === optimisticUserId ? savedUser : m)),
            );
          },
          onDelta: (chunk) => {
            if (!chunk) return;
            streamedText += chunk;
            if (!streamCreated) {
              ensureAssistantBubble({ content: streamedText });
            } else {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamAssistantId ? { ...m, content: streamedText } : m,
                ),
              );
            }
          },
          onReferences: ({ references, referencesNotice }) => {
            ensureAssistantBubble({ references, referencesNotice });
          },
          onVisuals: (visuals) => {
            ensureAssistantBubble({ visuals });
          },
        },
      );

      const nextMessages = [
        ...baseMessages,
        res.userMessage,
        res.assistantMessage,
      ];
      setMessages(nextMessages);
      setStreamingMsgId(null);

      const mergedSession: EsmeraldaSession = {
        ...res.session,
        sessionNumber: activeSession.sessionNumber || res.session.sessionNumber,
        messages: nextMessages,
        messageCount: nextMessages.length,
      };
      setActiveSession(mergedSession);
      activeSessionRef.current = mergedSession;

      // Auto-save full exchange (with references & visuals) into Firestore immediately
      await syncSessionToFirestore(mergedSession, nextMessages);
    } catch (err) {
      setStreamingMsgId(null);
      setMessages((prev) =>
        prev.filter((m) => m.id !== optimisticUserId && m.id !== currentUserId && m.id !== streamAssistantId),
      );
      const msg = err instanceof Error ? err.message : 'Erreur lors de l’envoi.';
      setErrorMsg(msg);
      if (msg.includes('définitivement fermée')) {
        const closedCopy: EsmeraldaSession = {
          ...activeSession,
          status: 'closed',
          closedAt: new Date().toISOString(),
        };
        setActiveSession(closedCopy);
        activeSessionRef.current = null;
        closeTokenRef.current = null;
        syncSessionToFirestore(closedCopy, baseMessages).catch(() => {});
      }
    } finally {
      setStreamingMsgId(null);
      setSending(false);
    }
  };

  // Free read-only consultation of a past session — NEVER reopens or charges coins!
  const handleViewPastSession = async (entry: HistoryEntry) => {
    setErrorMsg(null);
    setLoadingViewerId(entry.id);
    try {
      let full: EsmeraldaSession | null = firestoreSessionsMap[entry.id] || null;
      const token = await getIdToken();
      if (token) {
        try {
          const res = await fetchEsmeraldaSessionDetail(token, entry.id);
          if (res?.session) {
            // Prefer whichever copy has more messages (protects welcome message / Firestore archive)
            if (!full || res.session.messages.length >= full.messages.length) {
              full = {
                ...res.session,
                sessionNumber: entry.sessionNumber || res.session.sessionNumber,
                title: entry.title || res.session.title,
              };
            }
          }
        } catch {
          // If server restarted and doesn't have the session, Firestore archive still opens cleanly
        }
      }
      if (!full) {
        throw new Error('Archive complète indisponible pour cette ancienne session.');
      }
      setViewingSession({
        ...full,
        sessionNumber: entry.sessionNumber || full.sessionNumber,
        status: 'closed',
      });
      setShowHistory(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’ouvrir cette archive.');
    } finally {
      setLoadingViewerId(null);
    }
  };

  const handleDownloadPdf = async (entryOrSession: HistoryEntry | EsmeraldaSession) => {
    if (!user || downloadingPdfId) return;
    setErrorMsg(null);
    setDownloadingPdfId(entryOrSession.id);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Reconnectez-vous pour télécharger le PDF.');

      let snapshot: EsmeraldaSession | undefined = undefined;
      if ('messages' in entryOrSession && Array.isArray(entryOrSession.messages)) {
        snapshot = entryOrSession;
      } else if (firestoreSessionsMap[entryOrSession.id]) {
        snapshot = {
          ...firestoreSessionsMap[entryOrSession.id],
          sessionNumber:
            entryOrSession.sessionNumber || firestoreSessionsMap[entryOrSession.id].sessionNumber,
        };
      } else if (activeSession && activeSession.id === entryOrSession.id) {
        snapshot = { ...activeSession, messages };
      }

      await downloadEsmeraldaSessionPdf(token, entryOrSession.id, snapshot);
      showToast('success', 'PDF téléchargé', 'La session Esmeralda a été exportée en format A4.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Échec de l’export PDF.');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const isSessionOpen = activeSession?.status === 'open';
  const hasEnoughCoins = isFreeAdmin || coins >= sessionCost;

  if (!user) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-12">
        <div className="surface-glass-strong border border-emerald-200/80 rounded-3xl p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0F5C4D] to-[#0A2351] text-white flex items-center justify-center mx-auto shadow-md">
            <Stethoscope className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">Esmeralda · Assistante médicale IA</h1>
          <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            Connectez-vous pour ouvrir une session d’échange médical universitaire illimitée (100 pièces par session, gratuit pour le SUPER_ADMIN), avec historique privé automatique, références vérifiées, schémas pédagogiques et export PDF.
          </p>
          <button
            type="button"
            onClick={() => navigate('account')}
            className="min-h-[46px] px-6 py-3 rounded-xl bg-[#0F5C4D] hover:bg-[#0A473B] text-white text-sm font-bold cursor-pointer transition-colors"
          >
            Se connecter / Créer un compte
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-4">
      {/* Header identity bar */}
      <div className="bg-gradient-to-r from-[#0A2351] via-[#0E3F4B] to-[#0F5C4D] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 text-emerald-200" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-200">
              Assistante médicale universitaire · DR BALO MÉDECINE
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">Esmeralda</h1>
            <p className="text-xs text-emerald-50/90 mt-1">
              Références médicales vérifiées · Schémas pédagogiques · Historique privé · Export PDF A4
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-white/12 border border-white/20 text-xs tabular-nums">
            <span className="text-emerald-100 block text-[10px]">Solde disponible</span>
            <span className="font-extrabold inline-flex items-center gap-1.5 text-sm">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              {coins.toLocaleString('fr-FR')} pièces
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowHistory((v) => {
                const next = !v;
                if (!next) setViewingSession(null);
                return next;
              });
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-semibold cursor-pointer transition-colors"
          >
            <History className="w-4 h-4" />
            <span>Historique ({history.length})</span>
          </button>
        </div>
      </div>

      {/* Session status & controls bar */}
      <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
          <span className="font-extrabold text-[#0A2351] inline-flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${isSessionOpen ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {isSessionOpen ? `${formatSessionLabel(activeSession!)} active` : 'Session fermée'}
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-600 font-medium inline-flex items-center gap-1.5">
            {isFreeAdmin ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#1557B0]" />
                <strong className="text-[#1557B0]">Gratuit — SUPER_ADMIN</strong>
              </>
            ) : (
              <>
                <Coins className="w-4 h-4 text-amber-600" />
                <span>Coût d’ouverture : <strong>{sessionCost} pièces</strong> (questions illimitées)</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSession && messages.length > 0 && (
            <button
              type="button"
              disabled={downloadingPdfId === activeSession.id}
              onClick={() => handleDownloadPdf({ ...activeSession, messages })}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0A2351] text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {downloadingPdfId === activeSession.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4 text-[#0F5C4D]" />
              )}
              <span>Télécharger en PDF</span>
            </button>
          )}

          {isSessionOpen ? (
            <button
              type="button"
              disabled={closing}
              onClick={handleCloseSession}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {closing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Power className="w-4 h-4" />}
              <span>Terminer la session</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={opening || !hasEnoughCoins}
              onClick={handleOpenSession}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0F5C4D] hover:bg-[#0A473B] disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {opening ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-emerald-200" />}
              <span>
                {isFreeAdmin ? 'Ouvrir une session (Gratuit)' : `Ouvrir une session (${sessionCost} pièces)`}
              </span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Historique des conversations */}
      {showHistory && (
        <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#0A2351] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0F5C4D]" />
                <span>Historique des conversations</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Consultation et téléchargement PDF gratuits · Strictement privé (visible uniquement par vous).
              </p>
            </div>
            {loadingStatus && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
          </div>

          {viewingSession ? (
            <div className="space-y-4">
              {/* Read-only session header */}
              <div className="rounded-xl bg-[#F4FAF8] border border-emerald-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setViewingSession(null)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0F5C4D] hover:underline cursor-pointer mb-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Retour à la liste des sessions</span>
                  </button>
                  <p className="text-sm font-extrabold text-[#0A2351]">
                    {formatSessionLabel(viewingSession)} — Consultation gratuite (lecture seule)
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Ouverture : {formatDateTimeFr(viewingSession.openedAt)}
                    {' · '}Clôture : {viewingSession.closedAt ? formatDateTimeFr(viewingSession.closedAt) : 'Clôturée'}
                    {' · '}{viewingSession.isFreeAdmin ? 'Gratuit (SUPER_ADMIN)' : `${viewingSession.costCoins} pièces débitées`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingPdfId === viewingSession.id}
                  onClick={() => handleDownloadPdf(viewingSession)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A2351] hover:bg-[#15346E] text-white text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors shrink-0"
                >
                  {downloadingPdfId === viewingSession.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>Télécharger en PDF</span>
                </button>
              </div>

              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {viewingSession.messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    Aucun message enregistré dans cette session.
                  </p>
                ) : (
                  viewingSession.messages.map((m) => <MessageBubble key={m.id} message={m} />)
                )}
              </div>
            </div>
          ) : history.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Aucune conversation enregistrée pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {history.map((h) => {
                const userCount = firestoreSessionsMap[h.id]?.messages.filter((m) => m.role === 'user').length;
                const exchanges = typeof userCount === 'number' ? userCount : Math.floor(h.messageCount / 2);
                return (
                  <div key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs sm:text-sm font-extrabold text-[#0A2351]">
                        {formatSessionLabel(h)} · {formatDateTimeFr(h.openedAt)}
                      </p>
                      {h.title && (
                        <p className="text-xs text-slate-700 font-medium truncate">{h.title}</p>
                      )}
                      <p className="text-[11px] text-slate-500">
                        Ouverte à {formatTimeOnlyFr(h.openedAt)}
                        {h.closedAt ? ` · Fermée à ${formatTimeOnlyFr(h.closedAt)}` : ''}
                        {' · '}{exchanges} question(s)
                        {' · '}{h.isFreeAdmin ? 'Gratuit (SUPER_ADMIN)' : `${h.costCoins} pièces`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={loadingViewerId === h.id}
                        onClick={() => handleViewPastSession(h)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F0FAF7] hover:bg-emerald-100 border border-emerald-200 text-[#0F5C4D] text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {loadingViewerId === h.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                        <span>Consulter</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingPdfId === h.id}
                        onClick={() => handleDownloadPdf(h)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#0A2351] text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {downloadingPdfId === h.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Closed state notice OR active chat area */}
      {!isSessionOpen ? (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0F5C4D] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-[#0A2351]">
            {activeSession?.status === 'closed' ? 'Session définitivement fermée' : 'Prêt à échanger avec Esmeralda ?'}
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            L’ouverture d’une session débite{' '}
            <strong>{isFreeAdmin ? '0 pièce (accès privilégié SUPER_ADMIN)' : `${sessionCost} pièces`}</strong>.
            Pendant toute la durée de la session, posez vos questions en illimité. Chaque conversation est enregistrée automatiquement dans votre <strong>Historique des conversations</strong> et reste consultable et exportable en PDF gratuitement.
          </p>
          {!hasEnoughCoins && (
            <p className="text-xs font-semibold text-amber-700">
              Solde insuffisant ({coins} pièces). Validez des leçons dans les spécialités pour gagner des pièces.
            </p>
          )}
          <div className="grid sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto pt-2 text-left">
            {QUICK_PROMPTS.map((q) => (
              <div key={q} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <BookOpen className="w-3.5 h-3.5 text-[#0F5C4D] shrink-0 mt-0.5" />
                <span>{q}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="surface-glass-strong border border-slate-200/80 rounded-2xl flex flex-col overflow-hidden">
          {/* Optional context selectors */}
          <div className="px-4 py-3 bg-[#F4FAF8] border-b border-emerald-100 flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 font-semibold text-[#0F5C4D]">
              <span>Niveau :</span>
              <select
                value={yearLevel}
                onChange={(e) => setYearLevel(Number(e.target.value) as AcademicYear)}
                className="px-2 py-1.5 rounded-lg border border-emerald-200 bg-white text-[#0A2351] font-semibold"
              >
                {([4, 5, 6, 7, 8] as AcademicYear[]).map((y) => (
                  <option key={y} value={y}>{ACADEMIC_YEAR_LABELS[y].shortFr}</option>
                ))}
              </select>
            </label>
            <input
              type="text"
              value={specialtyHint}
              onChange={(e) => setSpecialtyHint(e.target.value)}
              placeholder="Discipline (optionnel : ex. Pneumologie, Urgences...)"
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-emerald-200 bg-white text-xs focus:outline-none focus:border-[#0F5C4D]"
            />
          </div>

          {/* Messages */}
          <div className="p-4 sm:p-5 space-y-4 max-h-[60vh] min-h-[300px] overflow-y-auto bg-white/70">
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                isStreaming={Boolean(streamingMsgId && m.id === streamingMsgId)}
              />
            ))}

            {sending && !streamingMsgId && (
              <div className="flex justify-start">
                <div className="bg-[#F0FAF7] border border-emerald-200 rounded-2xl px-4 py-3 inline-flex items-center gap-2 text-xs font-semibold text-[#0F5C4D]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Esmeralda réfléchit...</span>
                </div>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Quick prompts when fresh */}
          {messages.length <= 1 && (
            <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSend(q)}
                  className="text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0F5C4D] text-[#0A2351] cursor-pointer text-left transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-end gap-2.5"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Posez votre question médicale à Esmeralda..."
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F5C4D] focus:bg-white"
            />
            <button
              type="submit"
              disabled={sending || input.trim().length < 2}
              className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-xl bg-[#0F5C4D] hover:bg-[#0A473B] disabled:opacity-40 text-white cursor-pointer transition-colors px-4"
              aria-label="Envoyer la question"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </div>
      )}

      <p className="text-[11px] text-slate-500 text-center leading-relaxed">
        Usage exclusivement pédagogique : les réponses d’Esmeralda et ses schémas synthétiques ne constituent ni un diagnostic médical réel, ni une imagerie clinique réelle, ni une prescription thérapeutique. Référez-vous toujours aux protocoles hospitaliers actualisés.
      </p>
    </div>
  );
}
