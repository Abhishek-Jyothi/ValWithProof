/* Investor pitch. Open to everyone — it used to unlock at 100 purchased
   credits, and there are no credits any more. */

import { el, mount } from '../dom.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { state, refresh } from '../store.js';
import { toast } from '../ui.js';

export function pitchView(root) {
  const { config, pitches } = state;
  const { rules } = config;

  mount(root, dashboard());

  /* `dashboard(preview)` used to render twice: once blurred behind the lock
     screen as a teaser, once for real. There is no lock, so there is no
     teaser, and the preview branches are gone with it. */
  function dashboard() {
    let showForm = false;
    const wrap = el('div');

    const paint = () => {
      const kids = [
        el('div',
          el('h1', 'Investor Pitch'),
          el('p.sub', 'Register your idea, attach your validation report, and it goes to matched investors. ',
            'Your contact details stay hidden until you approve a meeting.')),
        el('div.grid.g3', { style: { marginBottom: '18px' } },
          statCard(pitches.length, 'Your pitches', 'registered'),
          statCard('4 days', 'Avg. first response', 'across the platform'),
          statCard('74/100', 'Proof score', 'attached to every pitch')),
        el('div.row', { style: { marginBottom: '11px' } },
          el('h2', { style: { margin: 0 } }, 'Register a pitch'),
          el('div', { style: { flex: 1 } }),
          !showForm
            ? el('button.btn.p', { onclick: () => { showForm = true; paint(); } }, '+ New pitch')
            : null),
        showForm ? pitchForm(() => { showForm = false; paint(); }) : null,
        !showForm && !pitches.length
          ? el('div.card.empty', icon('trend', 28), 'No pitch registered yet.',
              el('div', { style: { marginTop: '12px' } },
                el('button.btn.p', { onclick: () => { showForm = true; paint(); } }, 'Register your idea')))
          : null,
        !showForm && pitches.length
          ? el('div.card', { style: { marginBottom: '20px' } }, pitches.map(pitchRow))
          : null
      ];
      mount(wrap, kids);
    };
    paint();
    return wrap;
  }

  function pitchForm(onDone) {
    const f = { name: state.account?.company ?? '', phone: state.account?.phone ?? '', line1: '', line2: '', stage: config.taxonomy.stages[2],
      sector: config.taxonomy.domains[0], ask: '$250k', equity: '8', customers: '3',
      mrr: '₹7,200', geo: 'India' };
    let file = null;

    const strip = v => v.replace(/[\r\n]/g, '').slice(0, rules.ideaLineMax);
    const counter1 = el('span.help', { style: { marginTop: '2px' } }, `0/${rules.ideaLineMax}`);
    const counter2 = el('span.help', { style: { marginTop: '2px' } }, `0/${rules.ideaLineMax}`);
    const submit = el('button.btn.p', { disabled: true }, 'Register pitch');
    const fileSlot = el('div');

    /* Mobile number is required (2 Oct 2026): 10–15 digits, optional +. */
    const phoneOk = () => /^\+?\d{10,15}$/.test(String(f.phone ?? '').replace(/[\s().-]/g, ''));
    const phoneHelp = el('div.help', { style: { marginTop: '4px' } }, '10-digit mobile, or with country code (+91…).');
    const sync = () => {
      const typed = String(f.phone ?? '').trim().length > 0;
      phoneHelp.style.color = typed && !phoneOk() ? 'var(--danger)' : 'var(--muted)';
      phoneHelp.textContent = typed && !phoneOk()
        ? 'Enter a valid mobile number — 10 digits, or with country code.'
        : '10-digit mobile, or with country code (+91…).';
      submit.disabled = !(f.name.trim() && phoneOk() && f.line1.trim() && f.line2.trim() && file && !file.err);
    };

    const line = (key, placeholder, counter) => el('input.inp', {
      style: { marginTop: '5px' }, placeholder,
      oninput: e => {
        e.target.value = strip(e.target.value);
        f[key] = e.target.value;
        counter.textContent = `${e.target.value.length}/${rules.ideaLineMax}`;
        counter.style.color = e.target.value.length >= rules.ideaLineMax ? 'var(--warn)' : 'var(--muted)';
        sync();
      }
    });

    const renderFile = () => {
      if (file && !file.err) {
        mount(fileSlot, el('div.drop.has', el('div.filerow',
          el('span.pdfic', 'PDF'),
          el('div', { style: { flex: 1, minWidth: 0 } },
            el('div', { style: { fontWeight: 700, fontSize: '13px' } }, file.name),
            el('div.help', { style: { marginTop: '1px' } }, `${file.size} · uploaded · scanned ✓`)),
          el('button.btn.sm.dg', { onclick: () => { file = null; renderFile(); sync(); } }, 'Remove'))));
      } else {
        const input = el('input', { type: 'file', accept: 'application/pdf,.pdf',
          style: { display: 'none' },
          onchange: e => {
            const picked = e.target.files?.[0];
            if (!picked) return;
            if (!/\.pdf$/i.test(picked.name)) file = { err: 'Only PDF files are accepted.' };
            else if (picked.size > 15 * 1024 * 1024) file = { err: 'File must be under 15 MB.' };
            else file = { name: picked.name, size: `${(picked.size / 1024 / 1024).toFixed(1)} MB` };
            renderFile(); sync();
          } });
        mount(fileSlot,
          el('label.drop', { style: { display: 'block', cursor: 'pointer' } }, input,
            icon('doc', 26),
            el('div', { style: { fontWeight: 700, fontSize: '13px', marginTop: '6px' } },
              'Click to upload your report'),
            el('div.help', 'PDF only · up to 15 MB')),
          file?.err ? el('div.help', { style: { color: 'var(--danger)', fontWeight: 600 } }, file.err) : null);
      }
    };
    renderFile();

    submit.onclick = async () => {
      submit.disabled = true;
      try {
        await api.addPitch({ ...f, file });
        await refresh();
        toast('Pitch registered and sent to matched investors');
        onDone();
        pitchView(root);
      } catch (err) { toast(err.message); submit.disabled = false; }
    };

    const field = (label, key, opts) => el('div',
      el('label.f', label),
      opts
        ? el('select.inp', { onchange: e => { f[key] = e.target.value; } },
            opts.map(o => el('option', { value: o, selected: f[key] === o }, o)))
        : el('input.inp', { value: f[key], oninput: e => { f[key] = e.target.value; sync(); } }));

    return el('div.card.pad', { style: { marginBottom: '20px' } },
      el('h2', 'Register your idea'),
      el('p.help', { style: { marginBottom: '15px' } },
        'Investors see this card, your two-line description and your uploaded report.'),
      el('div.grid.g2', { style: { gap: '12px' } },
        field('Product / startup name', 'name'),
        field('Stage', 'stage', config.taxonomy.stages)),
      el('div', { style: { marginTop: '12px' } },
        el('label.f', { for: 'pitch-phone' }, 'Mobile number'),
        el('input.inp', { id: 'pitch-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel',
          placeholder: '98765 43210', value: f.phone, maxlength: 20,
          oninput: e => { f.phone = e.target.value; sync(); } }),
        phoneHelp),
      el('div', { style: { marginTop: '15px' } },
        el('label.f', 'Describe the idea — exactly two lines'),
        line('line1', "Line 1 — what it does and who it's for.", counter1),
        el('div.row', el('div', { style: { flex: 1 } }), counter1),
        line('line2', "Line 2 — the proof it works and what you're raising for.", counter2),
        el('div.row', el('div', { style: { flex: 1 } }), counter2),
        el('div.help', `Two lines only — ${rules.ideaLineMax} characters each.`)),
      el('div', { style: { marginTop: '15px' } },
        el('label.f', 'Validation / pitch report (PDF)'), fileSlot),
      el('div.grid.g4', { style: { gap: '12px', marginTop: '15px' } },
        field('Sector', 'sector', config.taxonomy.domains),
        field('Raising', 'ask'), field('Equity offered %', 'equity'), field('Current MRR', 'mrr')),
      el('div.grid.g2', { style: { gap: '12px', marginTop: '12px' } },
        field('Paying customers', 'customers'),
        field('Primary market', 'geo', config.taxonomy.geos)),
      el('div.row', { style: { marginTop: '18px', justifyContent: 'flex-end' } },
        el('button.btn', { onclick: onDone }, 'Cancel'), submit));
  }
}

const statCard = (n, label, detail) =>
  el('div.card.stat', el('div.n', n), el('div.l', label),
    el('div.d', { style: { color: 'var(--muted)' } }, detail));

const pitchRow = p => el('div.item', { style: { alignItems: 'flex-start' } },
  el('div.grow',
    el('div.row.wrap', { style: { gap: '8px' } },
      el('span.ttl', p.name), el('span.tag.g', p.stage), el('span.tag', p.sector)),
    el('div', { style: { fontSize: '12.5px', marginTop: '5px', color: 'var(--ink2)' } },
      p.line1, el('br'), p.line2),
    el('div.meta', { style: { marginTop: '5px' } },
      'Raising ', el('b', p.ask), ` for ${p.equity}% · ${p.customers} paying · ${p.mrr} MRR`,
      p.phone ? ` · ${p.phone}` : ''),
    p.file?.name ? el('div.row', { style: { marginTop: '9px', gap: '9px' } },
      el('span.pdfic', 'PDF'),
      el('div',
        el('div', { style: { fontSize: '12.5px', fontWeight: 600 } }, p.file.name),
        el('div.help', { style: { marginTop: '1px' } }, `${p.file.size} · attached to every investor view`))) : null,
    el('div.pipe', ['Registered', 'In review', 'Shortlisted', 'Meeting'].map((s, i) =>
      el('span', {},
        i > 0 ? el('span.arrow', ' › ') : null,
        el('span', { class: `step ${i === 0 ? 'done' : i === 1 ? 'cur' : ''}` }, s))))));
