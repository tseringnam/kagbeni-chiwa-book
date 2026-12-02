import { useEffect, useMemo, useState } from 'react';
import { generateClient } from 'aws-amplify/data';
import { getUrl, remove, uploadData } from 'aws-amplify/storage';
import type { Schema } from '../amplify/data/resource';

const client = generateClient<Schema>();
type Tab = 'overview' | 'photos' | 'finance' | 'members' | 'chiwas' | 'activities';
type Member = Schema['Member']['type'];
type LedgerEntry = Schema['LedgerEntry']['type'];
type EventPhoto = Schema['EventPhoto']['type'];
type Activity = Schema['EventActivity']['type'];
type Assignment = Schema['ChiwaAssignment']['type'];
type EventYear = Schema['EventYear']['type'];

const nav: { id: Tab; title: string; symbol: string }[] = [
  { id: 'overview', title: 'Overview', symbol: '◫' },
  { id: 'photos', title: 'Photo album', symbol: '▧' },
  { id: 'finance', title: 'Income & expenses', symbol: '＄' },
  { id: 'members', title: 'Members', symbol: '♧' },
  { id: 'chiwas', title: 'Yearly Chiwas', symbol: '✳' },
  { id: 'activities', title: 'Activities', symbol: '☷' },
];
const money = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount || 0);

export default function App({ signOut, userName }: { signOut?: () => void; userName: string }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [year, setYear] = useState(new Date().getFullYear());
  const [eventYears, setEventYears] = useState<EventYear[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [photos, setPhotos] = useState<EventPhoto[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const currentEvent = eventYears.find((item) => item.year === year);

  async function refresh() {
    const results = await Promise.all([
      client.models.EventYear.list({ limit: 500 }),
      client.models.Member.list({ limit: 1000 }),
      client.models.LedgerEntry.list({ limit: 1000 }),
      client.models.EventPhoto.list({ limit: 1000 }),
      client.models.EventActivity.list({ limit: 1000 }),
      client.models.ChiwaAssignment.list({ limit: 1000 }),
    ]);
    setEventYears(results[0].data);
    setMembers(results[1].data);
    setEntries(results[2].data);
    setPhotos(results[3].data);
    setActivities(results[4].data);
    setAssignments(results[5].data);
  }

  useEffect(() => { refresh().catch(() => setNotice('Could not load community records. Check your AWS connection and sign-in.')); }, []);
  const yearEntries = useMemo(() => entries.filter((row) => row.eventYear === year), [entries, year]);
  const yearPhotos = useMemo(() => photos.filter((row) => row.eventYear === year), [photos, year]);
  const yearActivities = useMemo(() => activities.filter((row) => row.eventYear === year), [activities, year]);
  const yearAssignments = useMemo(() => assignments.filter((row) => row.eventYear === year), [assignments, year]);
  const expenses = yearEntries.filter((row) => row.kind === 'expense').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const income = yearEntries.filter((row) => row.kind === 'income').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const balance = income - expenses;
  const adults = members.filter((member) => member.active !== false && isAdult(member.dateOfBirth, currentEvent?.startDate));
  const perAdult = adults.length ? Math.max(0, expenses - income) / adults.length : 0;

  useEffect(() => {
    let cancelled = false;
    Promise.all(yearPhotos.map(async (photo) => {
      try { const result = await getUrl({ path: photo.fileKey }); return [photo.id, result.url.toString()] as const; }
      catch { return [photo.id, ''] as const; }
    })).then((pairs) => { if (!cancelled) setPhotoUrls(Object.fromEntries(pairs)); });
    return () => { cancelled = true; };
  }, [yearPhotos]);

  async function run(action: () => Promise<unknown>, success = 'Saved') {
    setBusy(true); setNotice('');
    try { await action(); await refresh(); setNotice(success); }
    catch (error) { console.error(error); setNotice('Could not save. Confirm you are in the CommunityAdmins Cognito group.'); }
    finally { setBusy(false); }
  }

  async function createEvent(form: HTMLFormElement) {
    const data = new FormData(form);
    await run(async () => {
      const startDate = String(data.get('startDate'));
      const endDate = String(data.get('endDate'));
      const result = await client.models.EventYear.create({ year, title: String(data.get('title')), startDate, endDate, location: String(data.get('location') || '') });
      if (result.errors?.length) throw new Error(result.errors[0].message);
    }, 'Event details saved');
  }

  const changeYear = (value: number) => setYear(value);
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">क</div><div><strong>Community<br />Chiwa Book</strong><span>GATHER • REMEMBER • SHARE</span></div></div>
      <div className="side-label">YOUR COMMUNITY</div>
      <div className="community"><span className="community-dot">K</span><span><b>Kagbeni Chiwa</b><small>Community archive</small></span><span className="chevron">⌄</span></div>
      <div className="side-label section-label">EVENT YEAR</div>
      <select aria-label="Event year" className="year-select" value={year} onChange={(e) => changeYear(Number(e.target.value))}>
        {Array.from(new Set([...Array.from({ length: 16 }, (_, i) => new Date().getFullYear() + 5 - i), ...eventYears.map((item) => item.year)])).sort((a, b) => b - a).map((n) => <option key={n} value={n}>{n} event</option>)}
      </select>
      <nav className="nav">{nav.map((item) => <button className={`nav-item ${tab === item.id ? 'active' : ''}`} key={item.id} onClick={() => setTab(item.id)}><span className="nav-symbol">{item.symbol}</span>{item.title}{item.id === 'activities' && yearActivities.length > 0 && <span className="nav-count">{yearActivities.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><span>✦</span><p>Every gathering<br />becomes a memory.</p></div><div className="user-card"><div className="avatar">{userName.slice(0, 1).toUpperCase()}</div><div className="user-info"><b>{userName}</b><small>Signed in</small></div><button className="icon-button" title="Sign out" onClick={signOut}>↪</button></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">Kagbeni Chiwa <span>/</span> {nav.find((item) => item.id === tab)?.title}</div><div className="top-actions"><span className="secure"><i /> Private community space</span><button className="button button-primary top-add" onClick={() => setTab(tab === 'photos' ? 'photos' : tab === 'finance' ? 'finance' : tab === 'members' ? 'members' : tab === 'chiwas' ? 'chiwas' : 'activities')}>＋ Add {tab === 'finance' ? 'transaction' : tab === 'members' ? 'member' : tab === 'chiwas' ? 'Chiwa' : tab === 'photos' ? 'photos' : 'activity'}</button></div></header>
      <section className="content">
        <div className="page-heading"><div><div className="eyebrow">COMMUNITY GATHERING · {year}</div><h1>{tab === 'overview' ? 'A year worth remembering' : nav.find((item) => item.id === tab)?.title}</h1><p>{tab === 'overview' ? 'The people, moments, and shared effort behind this year’s gathering.' : tabDescription(tab, year)}</p></div><div className="year-chip"><span>◷</span> {year}</div></div>
        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {tab === 'overview' && <Overview year={year} event={currentEvent} entries={yearEntries} photos={yearPhotos} photoUrls={photoUrls} members={members} expenses={expenses} income={income} balance={balance} perAdult={perAdult} adultCount={adults.length} activities={yearActivities} onCreateEvent={createEvent} onNavigate={setTab} />}
        {tab === 'photos' && <Photos year={year} photos={yearPhotos} photoUrls={photoUrls} busy={busy} onAdd={(files, day, caption) => run(async () => {
          for (const file of Array.from(files)) {
            const key = `events/${year}/${crypto.randomUUID()}-${safeName(file.name)}`;
            await uploadData({ path: key, data: file, options: { contentType: file.type } }).result;
            const saved = await client.models.EventPhoto.create({ eventYear: year, dayNumber: day ? Number(day) : undefined, caption, fileKey: key, takenAt: new Date(file.lastModified).toISOString() });
            if (saved.errors?.length) throw new Error(saved.errors[0].message);
          }
        }, 'Photos added to the album')} onDelete={(photo) => run(async () => { await remove({ path: photo.fileKey }); await client.models.EventPhoto.delete({ id: photo.id }); }, 'Photo removed')} />}
        {tab === 'finance' && <Finance year={year} entries={yearEntries} members={members} adults={adults} expenses={expenses} income={income} balance={balance} perAdult={perAdult} eventDate={currentEvent?.startDate} busy={busy} onAdd={(payload) => run(async () => { const result = await client.models.LedgerEntry.create({ ...payload, eventYear: year }); if (result.errors?.length) throw new Error(result.errors[0].message); }, 'Transaction added')} onDelete={(id) => run(async () => { await client.models.LedgerEntry.delete({ id }); }, 'Transaction removed')} />}
        {tab === 'members' && <Members members={members} eventDate={currentEvent?.startDate} busy={busy} onAdd={(payload) => run(async () => { const result = await client.models.Member.create(payload); if (result.errors?.length) throw new Error(result.errors[0].message); }, 'Member added')} onUpdate={(member, active) => run(async () => { await client.models.Member.update({ id: member.id, active }); }, 'Member status updated')} />}
        {tab === 'chiwas' && <Chiwas year={year} assignments={yearAssignments} members={members} busy={busy} onAdd={(payload) => run(async () => { const result = await client.models.ChiwaAssignment.create({ ...payload, eventYear: year }); if (result.errors?.length) throw new Error(result.errors[0].message); }, 'Chiwa assignment saved')} onDelete={(id) => run(async () => { await client.models.ChiwaAssignment.delete({ id }); }, 'Assignment removed')} />}
        {tab === 'activities' && <Activities year={year} activities={yearActivities} busy={busy} onAdd={(payload) => run(async () => { const result = await client.models.EventActivity.create({ ...payload, eventYear: year }); if (result.errors?.length) throw new Error(result.errors[0].message); }, 'Activity added')} onToggle={(item) => run(async () => { await client.models.EventActivity.update({ id: item.id, done: !item.done }); }, 'Activity updated')} onDelete={(id) => run(async () => { await client.models.EventActivity.delete({ id }); }, 'Activity removed')} />}
        <footer className="footer">Made for community, with care <span>•</span> Kagbeni Chiwa Book</footer>
      </section>
    </main>
  </div>;
}

function isAdult(dob?: string | null, eventDate?: string | null) {
  if (!dob) return false;
  const birth = new Date(`${dob}T00:00:00`);
  const event = new Date(`${(eventDate || `${new Date().getFullYear()}-12-31`)}T00:00:00`);
  let age = event.getFullYear() - birth.getFullYear();
  const beforeBirthday = event.getMonth() < birth.getMonth() || (event.getMonth() === birth.getMonth() && event.getDate() < birth.getDate());
  if (beforeBirthday) age--;
  return age >= 18;
}
function safeName(name: string) { return name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100); }
function tabDescription(tab: Tab, year: number) {
  const descriptions: Record<Tab, string> = { overview: '', photos: `Photos and moments from the ${year} gathering, grouped by event day.`, finance: `Keep a clear record of money received and spent for ${year}.`, members: 'The people who make our community and gathering possible.', chiwas: `Who is taking responsibility for organizing the ${year} event.`, activities: `Plan the schedule and keep track of activities for ${year}.` };
  return descriptions[tab];
}

function Overview({ year, event, entries, photos, photoUrls, members, expenses, income, balance, perAdult, adultCount, activities, onCreateEvent, onNavigate }: { year: number; event?: EventYear; entries: LedgerEntry[]; photos: EventPhoto[]; photoUrls: Record<string, string>; members: Member[]; expenses: number; income: number; balance: number; perAdult: number; adultCount: number; activities: Activity[]; onCreateEvent: (form: HTMLFormElement) => void; onNavigate: (tab: Tab) => void }) {
  const remaining = activities.filter((a) => !a.done).length;
  return <>
    {!event && <section className="panel setup-event"><div className="setup-icon">✳</div><div className="setup-copy"><h2>Set up the {year} gathering</h2><p>Add the event dates to organize the schedule and calculate adult shares using ages on the first day.</p></div><form className="event-form" onSubmit={(e) => { e.preventDefault(); onCreateEvent(e.currentTarget); }}><input name="title" placeholder="Event name" required defaultValue={`${year} Community Gathering`} /><input name="startDate" type="date" required aria-label="First event date" /><input name="endDate" type="date" required aria-label="Last event date" /><input name="location" placeholder="Location (optional)" /><button className="button button-primary">Save event</button></form></section>}
    {event && <section className="event-banner"><div className="event-art"><span>❋</span><i>✦</i><b>✷</b></div><div className="event-details"><span className="pill">{daysBetween(event.startDate, event.endDate)} DAY GATHERING</span><h2>{event.title}</h2><p>{dateRange(event.startDate, event.endDate)}{event.location ? ` · ${event.location}` : ''}</p></div><div className="event-year">{year}<small>THE GATHERING</small></div></section>}
    <section className="stats-grid">
      <Stat label="TOTAL EXPENSES" value={money(expenses)} icon="↗" tone="rose" foot={`${entries.filter((x) => x.kind === 'expense').length} recorded expenses`} />
      <Stat label="TOTAL INCOME" value={money(income)} icon="↙" tone="mint" foot="Donations and contributions" />
      <Stat label="BALANCE" value={money(balance)} icon="＝" tone="blue" foot={balance >= 0 ? 'Income remaining after expenses' : 'Additional amount to cover'} />
      <Stat label="SHARE PER ADULT" value={money(perAdult)} icon="♧" tone="gold" foot={`Split between ${adultCount} adults · age 18+`} />
    </section>
    <section className="overview-grid"><div className="panel photo-panel"><div className="panel-head"><div><h2>Gathering moments</h2><p>Little snapshots of being together</p></div><button className="text-link" onClick={() => onNavigate('photos')}>View album <span>›</span></button></div>
      {photos.length ? <div className="photo-strip">{photos.slice(0, 3).map((photo) => <button className="photo-tile" key={photo.id} onClick={() => onNavigate('photos')}>{photoUrls[photo.id] ? <img src={photoUrls[photo.id]} alt={photo.caption || `${year} gathering`} /> : <span className="photo-placeholder">▧</span>}<span className="photo-caption">Day {photo.dayNumber || '—'} · {photo.caption || 'Community memory'}</span></button>)}</div> : <div className="empty-photo"><div className="empty-photo-icon">▧</div><b>Your {year} album starts here</b><span>Upload photos from each day of the gathering.</span><button className="button button-soft" onClick={() => onNavigate('photos')}>Add first photos</button></div>}
    </div><div className="panel side-panel"><div className="panel-head"><div><h2>Community at a glance</h2><p>Your people make the gathering</p></div><button className="round-link" onClick={() => onNavigate('members')}>›</button></div><div className="people-stat"><div className="people-icon">♧</div><div><b>{members.filter((m) => m.active !== false).length}</b><span>active members</span></div><div className="people-adults">{adultCount} adults<br /><small>in {year}</small></div></div><div className="quick-links"><button onClick={() => onNavigate('chiwas')}><span className="quick-icon purple">✳</span><span><b>Yearly Chiwas</b><small>{year} organizing team</small></span><span className="arrow">›</span></button><button onClick={() => onNavigate('activities')}><span className="quick-icon orange">☷</span><span><b>Activity plan</b><small>{remaining} items to prepare</small></span><span className="arrow">›</span></button></div></div></section>
    <section className="panel ledger-preview"><div className="panel-head"><div><h2>Event finances</h2><p>Latest income and expenses</p></div><button className="text-link" onClick={() => onNavigate('finance')}>Open ledger <span>›</span></button></div>{entries.length ? <div className="recent-list">{entries.slice(0, 4).map((row) => <div className="recent-row" key={row.id}><span className={`entry-icon ${row.kind === 'income' ? 'income-icon' : 'expense-icon'}`}>{row.kind === 'income' ? '↙' : '↗'}</span><span className="entry-title"><b>{row.description}</b><small>{row.category || row.kind} · {formatDate(row.date)}</small></span><strong className={row.kind === 'income' ? 'income-amount' : ''}>{row.kind === 'income' ? '+' : '−'}{money(Number(row.amount))}</strong></div>)}</div> : <div className="empty-inline">No transactions entered for {year} yet. <button onClick={() => onNavigate('finance')}>Add one</button></div>}</section>
  </>;
}
function Stat({ label, value, icon, tone, foot }: { label: string; value: string; icon: string; tone: string; foot: string }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div><b>{value}</b><small>{foot}</small></div>; }
function daysBetween(start: string, end: string) { return Math.max(1, Math.round((new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime()) / 86400000) + 1); }
function dateRange(start: string, end: string) { return `${formatDate(start)} – ${formatDate(end)}`; }
function formatDate(date?: string | null) { return date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Date not set'; }

function Photos({ year, photos, photoUrls, busy, onAdd, onDelete }: { year: number; photos: EventPhoto[]; photoUrls: Record<string, string>; busy: boolean; onAdd: (files: FileList, day: string, caption: string) => void; onDelete: (photo: EventPhoto) => void }) {
  const [day, setDay] = useState('1'); const [caption, setCaption] = useState('');
  const grouped = [1, 2, 3, 4].map((d) => [d, photos.filter((p) => p.dayNumber === d)] as const).filter(([, list]) => list.length);
  return <><section className="panel upload-panel"><div className="upload-copy"><div className="upload-symbol">▧</div><div><h2>Add photos to {year}</h2><p>Choose the event day so everyone can browse the memories in order.</p></div></div><div className="upload-controls"><label>Event day<select value={day} onChange={(e) => setDay(e.target.value)}>{[1,2,3,4].map((d) => <option key={d} value={d}>Day {d}</option>)}</select></label><label>Caption<input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add a short caption" /></label><label className="button button-primary upload-button">{busy ? 'Uploading…' : 'Choose photos'}<input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { if (e.target.files?.length) { onAdd(e.target.files, day, caption); e.target.value = ''; } }} /></label></div></section>{grouped.length ? grouped.map(([d, list]) => <section className="day-section" key={d}><div className="day-heading"><div><span className="day-dot">0{d}</span><h2>Day {d}</h2></div><span>{list.length} {list.length === 1 ? 'photo' : 'photos'}</span></div><div className="gallery-grid">{list.map((photo) => <article className="gallery-card" key={photo.id}>{photoUrls[photo.id] ? <img src={photoUrls[photo.id]} alt={photo.caption || `Day ${d} community party`} /> : <div className="gallery-placeholder">▧</div>}<div className="gallery-info"><div><b>{photo.caption || `Day ${d} memory`}</b><small>{formatDate(photo.takenAt)}</small></div><button className="delete-button" title="Delete photo" onClick={() => onDelete(photo)}>×</button></div></article>)}</div></section>) : <div className="panel empty-state"><span>▧</span><h2>No photos for {year} yet</h2><p>Upload photos from up to four days of your community party.</p></div>}</>;
}

function Finance({ year, entries, members, adults, expenses, income, balance, perAdult, eventDate, busy, onAdd, onDelete }: { year: number; entries: LedgerEntry[]; members: Member[]; adults: Member[]; expenses: number; income: number; balance: number; perAdult: number; eventDate?: string | null; busy: boolean; onAdd: (payload: { kind: 'expense' | 'income'; date: string; description: string; category?: string; amount: number; paidBy?: string; notes?: string }) => void; onDelete: (id: string) => void }) {
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  return <><div className="finance-summary"><div><span>Income</span><b className="positive">{money(income)}</b></div><div><span>Expenses</span><b>{money(expenses)}</b></div><div><span>Net balance</span><b className={balance >= 0 ? 'positive' : 'negative'}>{money(balance)}</b></div><div><span>Each adult pays</span><b>{money(perAdult)}</b><small>{adults.length} eligible adults (18+)</small></div></div><section className="panel rule-note"><span>ⓘ</span><div><b>How the adult share is calculated</b><p>(Total expenses − total income) ÷ active members aged 18 or older on the event start date. If no event date is set, members’ ages are calculated as of December 31 of {year}. Members without a date of birth are not counted.</p></div></section><div className="finance-layout"><section className="panel form-panel"><div className="panel-head"><div><h2>Record a transaction</h2><p>Keep every contribution and cost in one place</p></div></div><div className="segmented"><button className={kind === 'expense' ? 'selected' : ''} onClick={() => setKind('expense')}>Expense</button><button className={kind === 'income' ? 'selected income-selected' : ''} onClick={() => setKind('income')}>Income</button></div><form className="stack-form" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); onAdd({ kind, date: String(form.get('date')), description: String(form.get('description')), category: String(form.get('category') || ''), amount: Number(form.get('amount')), paidBy: String(form.get('paidBy') || ''), notes: String(form.get('notes') || '') }); e.currentTarget.reset(); }}><label>Description<input name="description" required placeholder={kind === 'expense' ? 'e.g. Food and supplies' : 'e.g. Member contributions'} /></label><div className="form-two"><label>Amount ($)<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" /></label><label>Date<input name="date" type="date" required defaultValue={new Date().toISOString().slice(0,10)} /></label></div><div className="form-two"><label>Category<input name="category" placeholder={kind === 'expense' ? 'Food, venue, transport…' : 'Donation, dues…'} /></label><label>{kind === 'expense' ? 'Paid by' : 'Received from'}<select name="paidBy"><option value="">Choose member (optional)</option>{members.map((m) => <option key={m.id} value={m.fullName}>{m.fullName}</option>)}</select></label></div><label>Notes<input name="notes" placeholder="Optional details" /></label><button disabled={busy} className="button button-primary full-button">{busy ? 'Saving…' : `Save ${kind}`}</button></form></section><section className="panel ledger-panel"><div className="panel-head"><div><h2>{year} ledger</h2><p>{entries.length} transactions recorded</p></div></div>{entries.length ? <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Date</th><th>Category</th><th>Amount</th><th>Manage</th></tr></thead><tbody>{[...entries].sort((a,b) => (b.date || '').localeCompare(a.date || '')).map((row) => <tr key={row.id}><td><span className={`mini-kind ${row.kind === 'income' ? 'mini-income' : ''}`}>{row.kind === 'income' ? '↙' : '↗'}</span><b>{row.description}</b><small>{row.paidBy || row.kind}</small></td><td>{formatDate(row.date)}</td><td>{row.category || '—'}</td><td className={row.kind === 'income' ? 'income-amount' : ''}>{row.kind === 'income' ? '+' : '−'}{money(Number(row.amount))}</td><td><button className="delete-text" onClick={() => onDelete(row.id)}>Remove</button></td></tr>)}</tbody></table></div> : <div className="empty-inline">Your ledger is ready for the first entry.</div>}</section></div><section className="panel share-panel"><div className="panel-head"><div><h2>Adult contribution estimate</h2><p>Based on event date {eventDate ? formatDate(eventDate) : '(set an event date to improve age accuracy)'}</p></div><span className="share-amount">{money(perAdult)} <small>per adult</small></span></div><div className="share-members">{adults.length ? adults.map((member) => <div className="share-person" key={member.id}><span className="avatar small-avatar">{member.fullName.slice(0,1).toUpperCase()}</span><span><b>{member.fullName}</b><small>{member.dateOfBirth ? `Age ${ageAt(member.dateOfBirth, eventDate)}` : 'Age not recorded'}</small></span><strong>{money(perAdult)}</strong></div>) : <p className="muted">Add member dates of birth to calculate the adult contribution list.</p>}</div></section></>;
}
function ageAt(dob: string, date?: string | null) { const end = new Date(`${date || `${new Date().getFullYear()}-12-31`}T00:00:00`); const birth = new Date(`${dob}T00:00:00`); let age = end.getFullYear() - birth.getFullYear(); if (end.getMonth() < birth.getMonth() || (end.getMonth() === birth.getMonth() && end.getDate() < birth.getDate())) age--; return age; }

function Members({ members, eventDate, busy, onAdd, onUpdate }: { members: Member[]; eventDate?: string | null; busy: boolean; onAdd: (payload: { fullName: string; email?: string; phone?: string; dateOfBirth?: string; household?: string; active: boolean }) => void; onUpdate: (member: Member, active: boolean) => void }) {
  const activeCount = members.filter((m) => m.active !== false).length;
  return <><section className="panel member-add-panel"><div className="panel-head"><div><h2>Add a community member</h2><p>Birth date helps calculate event contributions for adults aged 18+.</p></div></div><form className="member-form" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); onAdd({ fullName: String(d.get('fullName')), email: String(d.get('email') || ''), phone: String(d.get('phone') || ''), dateOfBirth: String(d.get('dateOfBirth') || '') || undefined, household: String(d.get('household') || ''), active: true }); e.currentTarget.reset(); }}><label>Full name<input name="fullName" required placeholder="Member name" /></label><label>Date of birth<input name="dateOfBirth" type="date" /></label><label>Household<input name="household" placeholder="Family or household" /></label><label>Email<input name="email" type="email" placeholder="Optional" /></label><label>Phone<input name="phone" type="tel" placeholder="Optional" /></label><button disabled={busy} className="button button-primary">＋ Add member</button></form></section><div className="list-toolbar"><div><h2>Community members</h2><p>{activeCount} active · {members.length - activeCount} inactive</p></div><span className="soft-badge">{eventDate ? `Ages as of ${formatDate(eventDate)}` : 'Age check uses Dec 31'}</span></div>{members.length ? <section className="panel member-list">{members.slice().sort((a,b)=>a.fullName.localeCompare(b.fullName)).map((m) => <div className="member-row" key={m.id}><span className="avatar member-avatar">{m.fullName.slice(0,1).toUpperCase()}</span><div className="member-main"><b>{m.fullName}</b><small>{m.household || m.email || m.phone || 'Community member'}</small></div><div className="member-age">{m.dateOfBirth ? <><b>{ageAt(m.dateOfBirth, eventDate)} years</b><small>{isAdult(m.dateOfBirth, eventDate) ? 'Adult · included in event share' : 'Under 18 · not included'}</small></> : <><b>Age not set</b><small>Not included in adult share</small></>}</div><span className={`active-badge ${m.active === false ? 'inactive-badge' : ''}`}>{m.active === false ? 'Inactive' : 'Active'}</span><button className="small-action" disabled={busy} onClick={() => onUpdate(m, m.active === false)}>Set {m.active === false ? 'active' : 'inactive'}</button></div>)}</section> : <div className="panel empty-state"><span>♧</span><h2>No members added</h2><p>Add community members to build the roster and calculate adult shares.</p></div>}</>;
}

function Chiwas({ year, assignments, members, busy, onAdd, onDelete }: { year: number; assignments: Assignment[]; members: Member[]; busy: boolean; onAdd: (payload: { memberId: string; role: string; notes?: string }) => void; onDelete: (id: string) => void }) {
  return <><section className="panel chiwa-intro"><div className="chiwa-badge">✳</div><div><h2>People carrying the gathering forward</h2><p>Record the Chiwas responsible for organizing the event in {year}. Add more than one person or role as needed.</p></div></section><section className="panel form-panel assignment-form"><h2>Assign a Chiwa</h2><form className="stack-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onAdd({ memberId: String(f.get('memberId')), role: String(f.get('role')), notes: String(f.get('notes') || '') }); e.currentTarget.reset(); }}><div className="form-two"><label>Community member<select name="memberId" required defaultValue=""><option value="" disabled>Select member</option>{members.filter((m)=>m.active !== false).map((m)=><option key={m.id} value={m.id}>{m.fullName}</option>)}</select></label><label>Responsibility<input name="role" required placeholder="e.g. Event coordinator" /></label></div><label>Notes<input name="notes" placeholder="Optional details" /></label><button disabled={busy || !members.some((m)=>m.active !== false)} className="button button-primary">＋ Add to {year} team</button></form></section><div className="list-toolbar"><div><h2>{year} Chiwa team</h2><p>{assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}</p></div></div>{assignments.length ? <section className="chiwa-grid">{assignments.map((a) => { const member = members.find((m)=>m.id === a.memberId); return <article className="panel chiwa-card" key={a.id}><div className="chiwa-card-top"><span className="avatar member-avatar">{member?.fullName?.slice(0,1).toUpperCase() || '?'}</span><span className="soft-badge">{year} Chiwa</span></div><h3>{member?.fullName || 'Former member'}</h3><div className="role-line">{a.role}</div>{a.notes && <p>{a.notes}</p>}<button className="delete-text" disabled={busy} onClick={()=>onDelete(a.id)}>Remove assignment</button></article>; })}</section> : <div className="panel empty-state"><span>✳</span><h2>No Chiwas assigned yet</h2><p>Add the member or members responsible for this year’s gathering.</p></div>}</>;
}

function Activities({ year, activities, busy, onAdd, onToggle, onDelete }: { year: number; activities: Activity[]; busy: boolean; onAdd: (payload: { title: string; dayNumber?: number; date?: string; startTime?: string; location?: string; details?: string; done: boolean }) => void; onToggle: (a: Activity) => void; onDelete: (id: string) => void }) {
  const pending = activities.filter((a)=>!a.done).length;
  return <><section className="panel activity-add-panel"><div className="panel-head"><div><h2>Plan the gathering</h2><p>Add the activities and tasks to complete during the {year} event.</p></div><span className="soft-badge">{pending} remaining</span></div><form className="activity-form" onSubmit={(e)=>{e.preventDefault();const f=new FormData(e.currentTarget);onAdd({title:String(f.get('title')),dayNumber:Number(f.get('dayNumber'))||undefined,date:String(f.get('date'))||undefined,startTime:String(f.get('startTime'))||undefined,location:String(f.get('location'))||undefined,details:String(f.get('details'))||undefined,done:false});e.currentTarget.reset();}}><label>Activity or task<input name="title" required placeholder="e.g. Welcome dinner" /></label><label>Event day<select name="dayNumber"><option value="">Any day</option>{[1,2,3,4].map((d)=><option key={d} value={d}>Day {d}</option>)}</select></label><label>Date<input name="date" type="date" /></label><label>Time<input name="startTime" type="time" /></label><label>Location<input name="location" placeholder="Optional" /></label><label className="wide-field">Details<input name="details" placeholder="Notes, supplies, or who is coordinating" /></label><button disabled={busy} className="button button-primary">＋ Add activity</button></form></section>{activities.length ? <section className="activity-list">{activities.slice().sort((a,b)=>(a.dayNumber||9)-(b.dayNumber||9)).map((a)=> <article className={`panel activity-row ${a.done?'activity-done':''}`} key={a.id}><button className={`check-button ${a.done?'checked':''}`} onClick={()=>onToggle(a)} aria-label={a.done?'Mark incomplete':'Mark complete'}>{a.done?'✓':''}</button><div className="activity-main"><b>{a.title}</b><p>{a.details || a.location || 'Gathering plan'}</p></div><div className="activity-meta"><span>{a.dayNumber ? `Day ${a.dayNumber}` : 'Any day'}</span>{a.startTime && <span>{a.startTime}</span>}{a.date && <span>{formatDate(a.date)}</span>}</div><button className="delete-button" disabled={busy} title="Remove activity" onClick={()=>onDelete(a.id)}>×</button></article>)}</section>:<div className="panel empty-state"><span>☷</span><h2>No activities planned</h2><p>Start a checklist for the days of your community gathering.</p></div>}</>;
}
