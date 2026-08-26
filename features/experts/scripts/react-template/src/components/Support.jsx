import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAppState } from '../lib/useApi.jsx';
import { useToast } from './Toast.jsx';

const KB = [
  { k: ['credit', 'refund', 'escrow', 'money', 'charge'],
    a: 'Credits are held in escrow the moment you request a meeting and released only after it happens. If a mentor declines, cancels or no-shows, the full amount returns to your balance automatically.' },
  { k: ['unlock', 'investor', 'pitch', '100', 'lock'],
    a: 'Investor Pitch unlocks once you have purchased 100 credits in total. Unlocking does not consume them.' },
  { k: ['meet', 'google', 'video', 'link', 'join', 'call'],
    a: 'Meetings run on Google Meet. A room is reserved the moment you request a meeting and goes live once the mentor confirms a slot. The link is on the meeting card and inside the conversation.' },
  { k: ['chat', 'message', 'dm', 'conversation'],
    a: 'Every mentor you book gets a conversation in Messages. Full history, no message or character caps.' },
  { k: ['complete', 'completed', 'finish', 'release'],
    a: 'Because meetings run on Google Meet, you confirm completion yourself. Hit Mark completed on the meeting card — that releases the escrowed credits and opens the rating form.' },
  { k: ['tier', 'cost', 'expensive', 'price', 'pricing'],
    a: 'Credit cost follows verified experience: Associate 2, Practitioner 3, Senior 4, Expert 6, Principal 8 per 45-minute meeting. Nobody sets their own price.' },
  { k: ['verify', 'verification', 'trust', 'background', 'safe'],
    a: 'Every mentor passes government ID, LinkedIn and company checks plus references before going live.' },
  { k: ['match', 'recommend', 'rank', 'score', 'fit'],
    a: 'Your brief runs through our analysis pipeline, which infers domain, stage and market from the text, then scores every mentor on skill match, domain, experience, session quality, reliability and schedule overlap.' },
  { k: ['reschedule', 'cancel', 'no show', 'late'],
    a: 'You can cancel any time before the meeting for a full credit refund.' }
];

const QUICK = ['How do I join the meeting?', 'How do refunds work?', 'Why is Investor Pitch locked?'];

export default function Support() {
  const { state } = useAppState();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [tickets, setTickets] = useState([]);
  const misses = useRef(0);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open || messages.length) return;
    setMessages([{ id: 'w', role: 'bot',
      text: `Hi — ValwithProof support. Ask me about credits, mentors, meetings or the investor pitch.${
        state.unlocked ? '' : ` You've purchased ${state.wallet.purchased} of the 100 credits needed to unlock Investor Pitch.`}` }]);
  }, [open, messages.length, state]);

  useEffect(() => { endRef.current?.scrollIntoView?.({ behavior: 'smooth' }); }, [messages]);

  const ask = text => {
    const t = (text ?? '').trim();
    if (!t) return;
    setDraft('');
    setMessages(m => [...m, { id: Math.random(), role: 'user', text: t }]);
    setTimeout(() => {
      const low = t.toLowerCase();
      const hit = KB.find(k => k.k.some(w => low.includes(w)));
      if (hit) misses.current = 0; else misses.current += 1;
      setMessages(m => [...m, { id: Math.random(), role: 'bot',
        text: hit ? hit.a : misses.current >= 2
          ? "I don't have a good answer for that. Tap 'Escalate to admin' and a person will pick it up."
          : "I'm not sure I follow — try rephrasing, or escalate to a human below." }]);
    }, 500);
  };

  const escalate = async () => {
    try {
      const ticket = await api.escalate(messages.map(m => `${m.role}: ${m.text}`));
      setTickets(t => [...t, ticket.id]);
      setMessages(m => [...m, { id: Math.random(), role: 'bot',
        text: `Escalated. Ticket ${ticket.id} is open and your transcript is attached.` }]);
      toast(`Ticket ${ticket.id} opened`);
    } catch (err) { toast(err.message); }
  };

  if (!open) return <button className="fab" onClick={() => setOpen(true)}>💬 Support</button>;

  return (
    <div className="chatwin">
      <div className="cwh">
        <span style={{ fontSize: 17 }}>🛟</span>
        <div style={{ flex: 1 }}>
          <div className="t">ValwithProof Support</div>
          <div className="s">Answers instantly · escalates to a human</div>
        </div>
        <button className="x" style={{ background: 'rgba(255,255,255,.2)', color: '#fff' }}
          onClick={() => setOpen(false)}>✕</button>
      </div>
      <div className="cwb">
        {messages.map(m => <div key={m.id} className={`bmsg ${m.role === 'bot' ? 'bot' : 'usr'}`}>{m.text}</div>)}
        {!!tickets.length && <div className="bmsg bot" style={{ borderColor: 'var(--g500)' }}>
          Open tickets: {tickets.join(', ')}</div>}
        <div ref={endRef}/>
      </div>
      <div className="quick">
        {QUICK.map(q => <button key={q} onClick={() => ask(q)}>{q}</button>)}
        <button style={{ borderColor: 'var(--g500)', color: 'var(--g700)', fontWeight: 700 }}
          onClick={escalate}>Escalate to admin</button>
      </div>
      <div className="cwf">
        <input value={draft} onChange={e => setDraft(e.target.value)}
          placeholder="Type your question…"
          onKeyDown={e => e.key === 'Enter' && ask(draft)}/>
        <button className="btn p sm" onClick={() => ask(draft)}>Send</button>
      </div>
    </div>
  );
}
