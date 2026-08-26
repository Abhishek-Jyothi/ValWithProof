import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAppState, useAction } from '../lib/useApi.jsx';
import Portrait from '../components/Portrait.jsx';
import { MentorTag, Modal } from '../components/atoms.jsx';
import { useToast } from '../components/Toast.jsx';
import { atOffset, dateLabel } from '../lib/format.js';

export default function Meetings() {
  const { state } = useAppState();
  const navigate = useNavigate();
  const [rating, setRating] = useState(null);

  const live = state.bookings.filter(b => ['pending', 'confirmed'].includes(b.status));
  const past = state.bookings.filter(b => ['done', 'cancelled'].includes(b.status));
  const mentorById = id => state.mentors.find(m => m.id === id);

  return <>
    <h1>My meetings</h1>
    <p className="sub">
      Every meeting gets its own Google Meet room, created the moment you send the request.
      Credits stay in escrow until you mark the meeting complete.
    </p>

    <div className="card" style={{ marginBottom: 16 }}>
      {live.length
        ? live.map(b => <BookingCard key={b.id} booking={b} mentor={mentorById(b.mentorId)}
            account={state.account} onRate={setRating}/>)
        : <div className="empty">
            <span className="ico">📅</span>Nothing scheduled.
            <div style={{ marginTop: 12 }}>
              <button className="btn p" onClick={() => navigate('/match')}>Find a mentor</button>
            </div>
          </div>}
    </div>

    {!!past.length && <>
      <h3 style={{ marginTop: 20 }}>Past</h3>
      <div className="card">
        {past.map(b => {
          const m = mentorById(b.mentorId);
          return (
            <div className="item" key={b.id}>
              {m && <Portrait person={m} size={40}/>}
              <div className="grow">
                <div className="ttl">{m?.name ?? 'Mentor'}</div>
                <div className="meta">
                  {b.status === 'cancelled' ? 'Cancelled — credits refunded' : `Completed · ${b.credits} credits`}
                  {b.rated ? ` · rated ${b.myRating}★` : ''}
                </div>
              </div>
              {b.status === 'done' && !b.rated &&
                <button className="btn p sm" onClick={() => setRating(b)}>Rate</button>}
            </div>
          );
        })}
      </div>
    </>}

    {rating && <RateModal booking={rating} mentor={mentorById(rating.mentorId)}
      onClose={() => setRating(null)}/>}
  </>;
}

function BookingCard({ booking: b, mentor: m, account, onRate }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { busy, run } = useAction();
  const [copied, setCopied] = useState(false);

  const confirmed = b.status === 'confirmed';
  const mine = atOffset(b.utcHour, account.tzOff ?? 5.5);
  const theirs = m ? atOffset(b.utcHour, m.tzOff ?? 0) : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(b.meetUrl);
      setCopied(true);
      toast('Meet link copied');
      setTimeout(() => setCopied(false), 1800);
    } catch { toast('Copy failed — select the link manually'); }
  };

  const act = (fn, message, after) => () =>
    run(fn, () => { toast(message); after?.(); }).catch(err => toast(err.message));

  return (
    <div className="item" style={{ alignItems: 'flex-start' }}>
      {m && <Portrait person={m} size={46}/>}
      <div className="grow">
        <div className="row wrap" style={{ gap: 7 }}>
          <button className="ttl" style={{ border: 0, background: 0, padding: 0, cursor: 'pointer' }}
            onClick={() => m && navigate(`/mentor/${m.id}`)}>{m?.name ?? 'Mentor'}</button>
          <MentorTag/>
        </div>
        <div className="meta">
          {confirmed
            ? `${dateLabel(b.date)} · ${mine.t} your time${theirs ? ` · ${theirs.t} theirs` : ''}`
            : `Awaiting confirmation · ${b.options.length} slot${b.options.length > 1 ? 's' : ''} offered`}
        </div>
        <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
          <span className="tag g">📹 Google Meet · 45 min</span>
          <span className="tag">◆ {b.credits} credits held</span>
          {confirmed ? <span className="tag g">Confirmed</span> : <span className="tag w">Pending</span>}
        </div>

        <div className={`meetbox${confirmed ? '' : ' pending-meet'}`}>
          <span className="gmk">📹</span>
          <div style={{ flex: 1, minWidth: 170 }}>
            <div className="meetlink">{b.meetUrl}</div>
            <div className="help" style={{ marginTop: 2 }}>
              {confirmed
                ? 'Room is live — the same link works for both of you.'
                : 'Room reserved. It opens once the mentor confirms a slot.'}
            </div>
          </div>
          <button className="btn sm" onClick={copy}>{copied ? '✓ Copied' : 'Copy link'}</button>
          {confirmed && b.calendarUrl &&
            <a className="btn sm" href={b.calendarUrl} target="_blank" rel="noopener noreferrer">
              Add to Calendar</a>}
          <a className="btn sm meet" href={confirmed ? b.meetUrl : undefined}
            target="_blank" rel="noopener noreferrer"
            style={confirmed ? undefined : { pointerEvents: 'none', opacity: .5 }}>
            Join Google Meet ↗</a>
        </div>

        <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" onClick={() => navigate(`/messages/${b.mentorId}`)}>
            💬 Message mentor</button>
          {!confirmed && <button className="btn sm" disabled={busy}
            onClick={act(() => api.confirm(b.id), 'Mentor confirmed · Google Meet link is live')}>
            Simulate confirmation</button>}
          {confirmed && <button className="btn sm" disabled={busy}
            onClick={act(() => api.complete(b.id), 'Meeting completed · credits released',
              () => onRate({ ...b, status: 'done' }))}>
            Mark completed</button>}
          <button className="btn sm dg" disabled={busy}
            onClick={act(() => api.cancel(b.id), `Cancelled · ${b.credits} credits returned`)}>
            Cancel</button>
        </div>
      </div>
    </div>
  );
}

function RateModal({ booking, mentor, onClose }) {
  const toast = useToast();
  const { busy, run } = useAction();
  const [overall, setOverall] = useState(0);
  const [analysis, setAnalysis] = useState(0);

  if (!mentor) return null;

  const submit = () => run(() => api.rate(booking.id, { overall, analysis }),
    () => { toast('Rating published'); onClose(); }).catch(err => toast(err.message));

  const Row = ({ value, onPick }) => (
    <div className="bigstars">
      {[1, 2, 3, 4, 5].map(i => (
        <button key={i} className={i <= value ? 'on' : ''} onClick={() => onPick(i)}>★</button>
      ))}
    </div>
  );

  return (
    <Modal onClose={onClose}>
      <div style={{ textAlign: 'center' }}>
        <Portrait person={mentor} size={64} round/>
        <h2 style={{ marginTop: 11 }}>Rate your meeting with {mentor.name.split(' ')[0]}</h2>
        <p className="help">Ratings are public. They are the main trust signal other founders use.</p>
      </div>
      <div style={{ marginTop: 12, fontSize: 12.5, fontWeight: 700, textAlign: 'center' }}>Overall</div>
      <Row value={overall} onPick={setOverall}/>
      <div style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'center' }}>Quality of business analysis</div>
      <Row value={analysis} onPick={setAnalysis}/>
      <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Later</button>
        <button className="btn p" disabled={!overall || !analysis || busy} onClick={submit}>
          Publish rating</button>
      </div>
    </Modal>
  );
}
