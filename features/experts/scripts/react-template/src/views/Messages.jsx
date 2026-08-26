import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState } from '../lib/useApi.jsx';
import Portrait from '../components/Portrait.jsx';
import { Empty } from '../components/atoms.jsx';
import { useToast } from '../components/Toast.jsx';
import { timeAgo } from '../lib/format.js';

export default function Messages() {
  const { mentorId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { state, reload } = useAppState();

  const threads = state.threads;
  const [selected, setSelected] = useState(mentorId ?? threads[0]?.mentorId ?? null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const streamRef = useRef(null);

  const thread = threads.find(t => t.mentorId === selected) ?? null;
  const mentorById = id => state.mentors.find(m => m.id === id);

  useEffect(() => { if (mentorId) setSelected(mentorId); }, [mentorId]);

  useEffect(() => {
    if (!thread?.unread) return;
    api.markRead(thread.mentorId).then(reload).catch(() => {});
  }, [thread?.mentorId, thread?.unread, reload]);

  useEffect(() => {
    const node = streamRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread?.msgs.length, selected]);

  if (!threads.length) return <>
    <h1>Messages</h1>
    <p className="sub">Direct conversations with your mentors — before the meeting to share context,
      after it to follow up.</p>
    <Empty icon="💬">
      No conversations yet.
      <div className="help" style={{ maxWidth: 400, margin: '8px auto 12px' }}>
        A conversation opens automatically when you request a meeting with a mentor.
      </div>
      <button className="btn p" onClick={() => navigate('/match')}>Find a mentor</button>
    </Empty>
  </>;

  const send = async () => {
    const text = draft.trim();
    if (!text || !thread) return;
    setDraft('');
    setSending(true);
    try {
      await api.sendMessage(thread.mentorId, text);
      await reload();
    } catch (err) { toast(err.message); setDraft(text); }
    finally { setSending(false); }
  };

  const mentor = thread ? mentorById(thread.mentorId) : null;
  const liveBookings = thread
    ? state.bookings.filter(b => b.mentorId === thread.mentorId && ['pending', 'confirmed'].includes(b.status))
    : [];

  return <>
    <h1>Messages</h1>
    <p className="sub">Direct conversations with your mentors — before the meeting to share context,
      after it to follow up. Full history, no message caps.</p>

    <div className="msgwrap">
      <div className="card thlist">
        {threads.map(t => {
          const m = mentorById(t.mentorId);
          const last = [...t.msgs].reverse().find(x => x.who !== 'sys');
          return (
            <button key={t.id} className={`thread${t.mentorId === selected ? ' on' : ''}`}
              onClick={() => { setSelected(t.mentorId); navigate(`/messages/${t.mentorId}`, { replace: true }); }}>
              {m && <Portrait person={m} size={38} round/>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="nm">{m?.name ?? 'Mentor'}</div>
                <div className="pv">{last ? `${last.who === 'me' ? 'You: ' : ''}${last.t}` : 'No messages yet'}</div>
              </div>
              {!!t.unread && <span className="unread">{t.unread}</span>}
            </button>
          );
        })}
      </div>

      <div className="card">
        {!thread ? <div className="empty"><span className="ico">💬</span>Pick a conversation.</div> : <>
          <div className="panehd">
            {mentor && <Portrait person={mentor} size={40} round/>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ttl">{mentor?.name ?? 'Mentor'}</div>
              <div className="meta">{mentor ? `${mentor.occupation} · ${mentor.tz}` : 'Conversation'}</div>
            </div>
            {mentor && <button className="btn sm" onClick={() => navigate(`/mentor/${mentor.id}`)}>
              View profile</button>}
          </div>

          {!!liveBookings.length && <div className="pad" style={{ paddingBottom: 0 }}>
            {liveBookings.map(b => (
              <div className="meetbox" key={b.id} style={{ marginTop: 0, marginBottom: 10 }}>
                <span className="gmk">📹</span>
                <div style={{ flex: 1, minWidth: 150 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>{b.topic}</div>
                  <div className="meetlink">{b.meetUrl}</div>
                </div>
                <a className="btn sm meet" href={b.status === 'confirmed' ? b.meetUrl : undefined}
                  target="_blank" rel="noopener noreferrer"
                  style={b.status === 'confirmed' ? undefined : { pointerEvents: 'none', opacity: .5 }}>
                  {b.status === 'confirmed' ? 'Join Google Meet ↗' : 'Awaiting confirmation'}
                </a>
              </div>
            ))}
          </div>}

          <div className="stream" ref={streamRef}>
            {!thread.msgs.length && <div className="bub sys">No messages yet — say hello.</div>}
            {thread.msgs.map(x => (
              <div key={x.id} className={`bub ${x.who}`}>
                {x.t}
                {x.who !== 'sys' && <div className="stamp">{timeAgo(x.at)}</div>}
              </div>
            ))}
          </div>

          <div className="sendrow">
            <textarea value={draft} onChange={e => setDraft(e.target.value)}
              placeholder={`Message ${mentor ? mentor.name.split(' ')[0] : 'your mentor'}…`}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}/>
            <button className="btn p" disabled={!draft.trim() || sending} onClick={send}>Send</button>
          </div>
        </>}
      </div>
    </div>
  </>;
}
