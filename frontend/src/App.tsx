import React, { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Bot, FileText, GitCompareArrows, LayoutDashboard, LogOut, Menu, Sparkles, UploadCloud, UserRound, X } from 'lucide-react'
import { isAxiosError } from 'axios'
import { api } from './api'

type User = { id: string; name: string; email: string }

function apiErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback
  const body: unknown = error.response?.data
  const detail = typeof body === 'object' && body !== null && 'detail' in body ? body.detail : undefined
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail.flatMap(item =>
      typeof item === 'object' && item !== null && 'msg' in item && typeof item.msg === 'string' ? [item.msg] : [],
    )
    return messages.join('; ') || fallback
  }
  return fallback
}

async function openPdf(documentId: string, pageNumber: number, onError: (message: string) => void) {
  const viewer = window.open('about:blank', '_blank')
  if (!viewer) {
    onError('Allow pop-ups to open this private PDF.')
    return
  }
  try {
    const { data } = await api.get(`/documents/${documentId}/file`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    viewer.location.href = `${url}#page=${pageNumber}`
    window.setTimeout(() => URL.revokeObjectURL(url), 120000)
  } catch (error) {
    viewer.close()
    onError(apiErrorMessage(error, 'Could not open the private PDF.'))
  }
}

function Protected({ children }: { children: React.ReactElement }) {
  return localStorage.getItem('hyundai_token') ? children : <Navigate to="/login" replace />
}

function Shell({ children }: { children: React.ReactElement }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('hyundai_user') || '{}') as User
  const links = [
    ['/dashboard', LayoutDashboard, 'Overview'],
    ['/documents', FileText, 'Documents'],
    ['/assistant', Bot, 'AI Assistant'],
    ['/compare', GitCompareArrows, 'Compare'],
    ['/recommend', Sparkles, 'Recommendations'],
  ]
  const logout = () => { localStorage.clear(); navigate('/login') }
  return (
    <div className="app-shell">
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <div className="brand"><span className="brand-mark">H</span><div><strong>HYUNDAI</strong><small>Intelligence</small></div></div>
        <button className="close-nav" onClick={() => setOpen(false)} aria-label="Close navigation"><X /></button>
        <nav>{links.map(([path, Icon, label]) => {
          const LinkIcon = Icon as React.ElementType
          return <NavLink key={path as string} to={path as string} onClick={() => setOpen(false)}><LinkIcon size={19} /><span>{label as string}</span></NavLink>
        })}</nav>
        <div className="sidebar-bottom">
          <NavLink to="/profile"><UserRound size={19} /><span>Profile</span></NavLink>
          <button onClick={logout}><LogOut size={19} /><span>Sign out</span></button>
        </div>
      </aside>
      {open && <button className="backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <main>
        <header className="topbar"><button className="menu-button" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu /></button><div className="topbar-title">Hyundai Automotive Intelligence</div><div className="avatar" title={user.email}>{user.name?.charAt(0)?.toUpperCase() || 'U'}</div></header>
        <div className="content">{children}</div>
      </main>
    </div>
  )
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError('')
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register'
      const body = mode === 'login' ? { email, password } : { name, email, password }
      const { data } = await api.post(path, body)
      localStorage.setItem('hyundai_token', data.access_token)
      localStorage.setItem('hyundai_user', JSON.stringify(data.user))
      navigate('/dashboard')
    } catch (err: unknown) { setError(apiErrorMessage(err, 'Unable to connect to the server')) }
    finally { setLoading(false) }
  }
  return (
    <div className="auth-page">
      <div className="auth-visual">
        <div className="brand auth-brand"><span className="brand-mark">H</span><div><strong>HYUNDAI</strong><small>Intelligence</small></div></div>
        <div className="auth-hero"><span className="eyebrow">Evidence-led mobility</span><h1>Every answer,<br />grounded in your brochure.</h1><p>Explore specifications, compare vehicles, and discover recommendations from verified document evidence.</p></div>
      </div>
      <div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}>
        <span className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Create workspace'}</span>
        <h2>{mode === 'login' ? 'Sign in to your account' : 'Start your workspace'}</h2>
        {mode === 'register' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} required placeholder="Alex Morgan" /></label>}
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="alex@company.com" /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters" /></label>
        {error && <div className="form-error">{error}</div>}
        <button className="primary" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="auth-switch">{mode === 'login' ? 'New here?' : 'Already have an account?'} <button type="button" onClick={() => navigate(mode === 'login' ? '/register' : '/login')}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></p>
      </form></div>
    </div>
  )
}

function Dashboard() {
  const navigate = useNavigate()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = () => {
    setLoading(true)
    setError('')
    api.get('/dashboard')
      .then(r => setData(r.data))
      .catch((err: unknown) => setError(apiErrorMessage(err, 'Could not load your workspace.')))
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Workspace overview</span><h1>Good morning</h1><p>Track your vehicle intelligence workspace.</p></div><button className="primary" onClick={() => navigate('/documents')}><UploadCloud size={18} />Upload brochure</button></div>
    {error && <div className="form-error" role="alert">{error}<button className="text-button" onClick={load}>Try again</button></div>}
    {loading ? <div className="loading-grid"><div /><div /><div /><div /></div> : data ? <>
      <div className="stat-grid">
        {[['Uploaded documents', data.documents, FileText], ['Successfully indexed', data.indexed, LayoutDashboard], ['Processing', data.processing, Bot], ['Failed jobs', data.failed, X]].map(([label, value, Icon]: any) => <div className="stat-card" key={label}><div className="stat-icon"><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong></div></div>)}
      </div>
      <div className="dashboard-grid">
        <section className="panel"><div className="panel-heading"><div><span className="eyebrow">Library</span><h3>Recent uploads</h3></div><button className="text-button" onClick={() => navigate('/documents')}>View all</button></div>
          {data.recent_documents.length ? data.recent_documents.map((d: any) => <div className="document-row" key={d.id}><div className="file-icon"><FileText /></div><div className="row-main"><strong>{d.filename}</strong><span>{new Date(d.created_at).toLocaleDateString()}</span></div><span className={`status ${d.status}`}>{d.status}</span></div>) : <div className="empty-state"><FileText /><h3>No brochures yet</h3><p>Upload a Hyundai brochure to begin.</p></div>}
        </section>
        <section className="panel quick-panel"><span className="eyebrow">Quick actions</span><h3>Start with intelligence</h3><button onClick={() => navigate('/assistant')}><Bot /><div><strong>Ask the assistant</strong><span>Use your uploaded brochures</span></div></button><button onClick={() => navigate('/compare')}><GitCompareArrows /><div><strong>Compare vehicles</strong><span>Review evidence side by side</span></div></button></section>
      </div>
    </> : null}
  </div>
}

function Documents() {
  const [docs, setDocs] = useState<any[]>([])
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')
  const load = async () => {
    try {
      const { data } = await api.get('/documents')
      setDocs(data)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load your documents.'))
    }
  }
  useEffect(() => { load() }, [])
  const upload = async (file?: File) => {
    if (!file) return
    setUploading(true); setError('')
    const form = new FormData(); form.append('file', file)
    try {
      const { data } = await api.post('/documents/upload', form)
      if (data.status !== 'completed') setError(data.error || 'The brochure could not be processed.')
      await load()
    }
    catch (err: unknown) {
      setError(apiErrorMessage(err, 'Upload failed'))
      await load()
    }
    finally { setUploading(false) }
  }
  const remove = async (id: string) => {
    setDeleting(id); setError('')
    try {
      await api.delete(`/documents/${id}`)
      await load()
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not delete the brochure.'))
    } finally {
      setDeleting(null)
    }
  }
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">Document library</span><h1>Brochures</h1><p>Secure PDFs with page-level source references.</p></div></div>
    <label className="upload-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void upload(event.dataTransfer.files[0]) }}>
      {uploading ? <span className="spinner" /> : <UploadCloud />}
      <strong>{uploading ? 'Processing brochure…' : 'Drop a PDF or browse'}</strong><span>PDF only · maximum 25 MB</span>
      <input className="file-input" type="file" accept="application/pdf" disabled={uploading} onChange={event => { void upload(event.target.files?.[0]); event.currentTarget.value = '' }} />
    </label>
    {error && <div className="form-error" role="alert">{error}</div>}
    <section className="panel documents-list">{docs.length ? docs.map(d => <div className="document-row" key={d.id}><div className="file-icon"><FileText /></div><div className="row-main"><strong>{d.filename}</strong><span>{d.page_count} pages · {new Date(d.created_at).toLocaleDateString()}</span>{d.error && <small className="document-warning">{d.error}</small>}</div><span className={`status ${d.status}`}>{d.status}</span><button className="icon-action" onClick={() => openPdf(d.id, 1, setError)}>View</button><button className="icon-action danger" disabled={deleting === d.id} onClick={() => remove(d.id)}>{deleting === d.id ? 'Deleting…' : 'Delete'}</button></div>) : <div className="empty-state"><FileText /><h3>No documents</h3><p>Your indexed brochures will appear here.</p></div>}</section>
  </div>
}

function Assistant() {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<any[]>([])
  const [conversationId, setConversationId] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [conversations, setConversations] = useState<any[]>([])
  const [error, setError] = useState('')
  const loadConversations = () => api.get('/conversations').then(r => setConversations(r.data)).catch((err: unknown) => setError(apiErrorMessage(err, 'Could not load conversation history.')))
  useEffect(() => { loadConversations() }, [])
  const openConversation = async (id: string) => {
    try {
      const { data } = await api.get(`/conversations/${id}`)
      setConversationId(data.id)
      setMessages(data.messages)
      setError('')
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not open this conversation.'))
    }
  }
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); if (!question.trim()) return
    const text = question; setQuestion(''); setLoading(true)
    setMessages(m => [...m, { role: 'user', content: text }])
    try {
      const { data } = await api.post('/chat', { question: text, conversation_id: conversationId })
      setConversationId(data.conversation_id)
      setMessages(m => [...m, { role: 'assistant', content: data.answer, sources: data.sources }])
      loadConversations()
    } catch (err: unknown) { setMessages(m => [...m, { role: 'assistant', content: apiErrorMessage(err, 'The request could not be completed.') }]) }
    finally { setLoading(false) }
  }
  const hasSources = messages.some(message => message.role === 'assistant' && message.sources?.length)
  return <div className="chat-page"><aside className="chat-history"><div className="chat-history-head"><div><span className="eyebrow">Workspace</span><h3>Conversations</h3></div><button aria-label="New conversation" onClick={() => { setMessages([]); setConversationId(undefined); setError('') }}>+</button></div>{conversations.map(c => <button className={`history-item ${conversationId === c.id ? 'active' : ''}`} key={c.id} onClick={() => openConversation(c.id)}><Bot size={16}/><span>{c.title}</span></button>)}</aside>
    <section className="chat-main"><div className="chat-heading"><div><span className="eyebrow">Grounded assistant</span><h1>Vehicle questions</h1></div><span className={`source-count ${messages.length && !hasSources ? 'no-sources' : ''}`}>{hasSources ? 'Sources available' : messages.length ? 'No sources attached' : 'Ready'}</span></div>
      <div className="messages">{error && <div className="form-error" role="alert">{error}</div>}{messages.length === 0 && <div className="chat-empty"><div className="chat-symbol"><Bot /></div><h2>What would you like to know?</h2><p>Ask about specifications from your uploaded brochures.</p><div className="suggestions">{['What engine options are available?','Which variant has the most safety features?','Compare the fuel specifications'].map(s => <button key={s} onClick={() => setQuestion(s)}>{s}</button>)}</div></div>}
        {messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role === 'assistant' ? <Bot /> : 'You'}</div><div className="message-body"><p>{m.content}</p>{m.sources?.length > 0 && <div className="sources">{m.sources.map((s: any) => <button className="source" key={s.chunk_id} onClick={() => openPdf(s.document_id, s.page_number, setError)}><FileText /><div><strong>{s.document_name}</strong><span>Open page {s.page_number}</span></div></button>)}</div>}</div></div>)}
        {loading && <div className="message assistant"><div className="message-avatar"><Bot /></div><div className="typing"><i /><i /><i /></div></div>}
      </div>
      <form className="chat-input" onSubmit={send}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask a question about your brochures…" /><button disabled={loading || !question.trim()} aria-label="Send">↗</button></form>
    </section>
  </div>
}

function Compare() {
  const [vehicles, setVehicles] = useState<any[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get('/vehicles')
      .then(r => setVehicles(r.data))
      .catch((err: unknown) => setError(apiErrorMessage(err, 'Could not load available brochures.')))
  }, [])
  const run = async () => {
    setLoading(true); setError('')
    try {
      const { data } = await api.post('/compare', { vehicles: selected })
      setResult(data)
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not compare the selected brochures.'))
    } finally {
      setLoading(false)
    }
  }
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">Evidence comparison</span><h1>Compare vehicles</h1><p>Select uploaded brochures to compare independently.</p></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="selector-panel">{vehicles.length ? vehicles.map(v => <button className={selected.includes(v.name) ? 'selected' : ''} aria-pressed={selected.includes(v.name)} onClick={() => setSelected(s => s.includes(v.name) ? s.filter(x => x !== v.name) : [...s, v.name])} key={v.id}>{v.name}</button>) : <p>Upload a brochure to create comparison options.</p>}<button className="primary" disabled={loading || selected.length < 2 || selected.length > 6} onClick={run}>{loading ? 'Comparing…' : 'Compare selected'}</button></div>
    {result && <div className="comparison-grid">{result.comparisons.map((v: any) => <section className="panel" key={v.vehicle}><span className="eyebrow">{v.status}</span><h3>{v.vehicle}</h3>{Object.entries(v.specifications).map(([k, val]) => <div className="spec-row" key={k}><strong>{k}</strong><span>{String(val)}</span></div>)}<div className="sources">{v.sources.map((s: any) => <button className="source" key={s.chunk_id} onClick={() => openPdf(s.document_id, s.page_number, setError)}><FileText /><div><strong>{s.document_name}</strong><span>Open page {s.page_number}</span></div></button>)}</div></section>)}</div>}
  </div>
}

function Recommend() {
  const [form, setForm] = useState<any>({ budget: '', usage: '', family_size: 4, fuel: '', transmission: '', safety_priority: true, comfort_priority: false, technology_priority: false })
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError('')
    try {
      const { data } = await api.post('/recommendations', form)
      setResult(data)
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not generate recommendations.'))
    } finally {
      setLoading(false)
    }
  }
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">Personalized intelligence</span><h1>Recommendation studio</h1><p>Match your priorities against verified brochure evidence.</p></div></div>
    <div className="recommend-layout"><form className="panel preference-form" onSubmit={submit}>
      <h3>Your requirements</h3><label>Budget context<input value={form.budget} onChange={e => setForm({...form,budget:e.target.value})} placeholder="e.g. 15–20 lakh" /></label>
      <label>Primary usage<input value={form.usage} onChange={e => setForm({...form,usage:e.target.value})} placeholder="Daily commute, family travel…" /></label>
      <div className="form-two"><label>Family size<input type="number" min="1" value={form.family_size} onChange={e => setForm({...form,family_size:Number(e.target.value)})} /></label><label>Fuel<input value={form.fuel} onChange={e => setForm({...form,fuel:e.target.value})} placeholder="Petrol / Diesel / EV" /></label></div>
      <label>Transmission<select value={form.transmission} onChange={e => setForm({...form,transmission:e.target.value})}><option value="">No preference</option><option>Automatic</option><option>Manual</option></select></label>
      {[['safety_priority','Safety is important'],['comfort_priority','Comfort is important'],['technology_priority','Technology is important']].map(([key,label]) => <label className="check" key={key}><input type="checkbox" checked={form[key]} onChange={e => setForm({...form,[key]:e.target.checked})}/>{label as string}</label>)}
      {error && <div className="form-error" role="alert">{error}</div>}
      <button className="primary" disabled={loading}>{loading ? 'Evaluating brochures…' : 'Generate evidence-based results'}</button>
    </form><section className="recommend-results">{result ? result.candidates.length ? result.candidates.map((c: any, i: number) => <div className="recommend-card" key={c.model}><div className="rank">{i + 1}</div><div><span className="eyebrow">{c.score} evidence points</span><h3>{c.model}</h3><p><strong>Matched:</strong> {c.matched_requirements.join(', ') || 'No explicit preference matched'}</p><p><strong>Unknown:</strong> {c.unknown_requirements.join(', ') || 'No critical unknowns recorded'}</p><small>{c.trade_offs.join(' ')}</small><div className="sources">{c.sources.map((source: any) => <button className="source" key={source.chunk_id} onClick={() => openPdf(source.document_id, source.page_number, setError)}><FileText /><div><strong>{source.document_name}</strong><span>Open page {source.page_number}</span></div></button>)}</div></div></div>) : <div className="empty-state recommendation-empty"><Sparkles /><h3>No matching brochures</h3><p>Upload and index a brochure to receive evidence-based recommendations.</p></div> : <div className="empty-state recommendation-empty"><Sparkles /><h3>Evidence before advice</h3><p>Submit your requirements to match uploaded brochures.</p></div>}</section></div>
  </div>
}

function Profile() {
  const [user, setUser] = useState<User>(JSON.parse(localStorage.getItem('hyundai_user') || '{}'))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setSaved(false)
    try {
      const { data } = await api.put('/profile', { name: user.name })
      localStorage.setItem('hyundai_user', JSON.stringify(data)); setUser(data); setSaved(true)
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not save your profile.'))
    } finally {
      setSaving(false)
    }
  }
  return <div className="page"><div className="page-heading"><div><span className="eyebrow">Account</span><h1>Profile settings</h1></div></div><form className="panel profile-form" onSubmit={save}><div className="profile-avatar">{user.name?.charAt(0)?.toUpperCase() || 'U'}</div>{error && <div className="form-error" role="alert">{error}</div>}{saved && <div className="success-message" role="status">Profile updated.</div>}<label>Full name<input value={user.name || ''} onChange={e => setUser({...user,name:e.target.value})} required /></label><label>Email address<input value={user.email || ''} disabled /></label><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></form></div>
}

export default function App() {
  return <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/dashboard" element={<Protected><Shell><Dashboard /></Shell></Protected>} />
    <Route path="/documents" element={<Protected><Shell><Documents /></Shell></Protected>} />
    <Route path="/assistant" element={<Protected><Shell><Assistant /></Shell></Protected>} />
    <Route path="/compare" element={<Protected><Shell><Compare /></Shell></Protected>} />
    <Route path="/recommend" element={<Protected><Shell><Recommend /></Shell></Protected>} />
    <Route path="/profile" element={<Protected><Shell><Profile /></Shell></Protected>} />
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>
}
