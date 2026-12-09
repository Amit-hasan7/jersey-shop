import React, { useEffect, useState, createContext, useContext } from 'react'
import { Routes, Route, Link, useNavigate, useParams, Navigate } from 'react-router-dom'
import { supabase, taka } from './lib'

const Ctx = createContext()
const useApp = () => useContext(Ctx)
const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

export default function App() {
  const [user, setUser] = useState(null)
  const [isAdmin, setAdmin] = useState(false)
  const [ready, setReady] = useState(false)
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('cart') || '[]'))
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart])
  useEffect(() => {
    const load = async s => {
      setUser(s?.user ?? null)
      if (s?.user) { const { data } = await supabase.from('profiles').select('is_admin').eq('id', s.user.id).single(); setAdmin(!!data?.is_admin) } else setAdmin(false)
      setReady(true)
    }
    supabase.auth.getSession().then(({ data }) => load(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => load(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  const add = (p, size, color) => setCart(c => {
    const key = `${p.id}-${size}-${color}`, f = c.find(i => i.key === key)
    return f ? c.map(i => i.key === key ? { ...i, qty: i.qty + 1 } : i) : [...c, { key, id: p.id, name: p.name, price: p.price, image_url: p.image_url, size, color, qty: 1 }]
  })
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0)
  return (
    <Ctx.Provider value={{ user, isAdmin, cart, setCart, add, total }}>
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-8 min-h-[70vh]">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/admin" element={!ready ? <p className="text-sm">Loading…</p> : isAdmin ? <Admin /> : <Navigate to="/" />} />
        </Routes>
      </main>
      <footer className="bg-ink text-white/70 text-center py-6 text-sm">© Jersey Shop · Dhaka</footer>
    </Ctx.Provider>
  )
}

function Header() {
  const { user, isAdmin, cart } = useApp()
  return (
    <header className="bg-turf text-white">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="font-display text-3xl font-extrabold">JERSEY<span className="text-kit">.</span>SHOP</Link>
        <nav className="flex gap-5 items-center text-sm font-semibold">
          {isAdmin && <Link to="/admin">Admin</Link>}
          {user && <Link to="/orders">My orders</Link>}
          {user ? <button onClick={() => supabase.auth.signOut()}>Log out</button> : <Link to="/login">Log in</Link>}
          <Link to="/cart" className="bg-kit px-3 py-1">Cart ({cart.reduce((s, i) => s + i.qty, 0)})</Link>
        </nav>
      </div>
    </header>
  )
}

function Home() {
  const [products, setProducts] = useState(null)
  const [cat, setCat] = useState('All')
  useEffect(() => { supabase.from('products').select('*').eq('active', true).order('created_at', { ascending: false }).then(({ data }) => setProducts(data || [])) }, [])
  if (!products) return <p>Loading…</p>
  const cats = ['All', ...new Set(products.map(p => p.category))]
  const list = cat === 'All' ? products : products.filter(p => p.category === cat)
  return (
    <>
      <section className="bg-turf text-white p-8 md:p-14 mb-8">
        <h1 className="text-5xl md:text-7xl leading-none">Match day,<br />every day.</h1>
        <p className="mt-4 max-w-md text-white/80">Club, country and custom jerseys. Delivery across Bangladesh, pay by bKash or on delivery.</p>
      </section>
      <div className="flex gap-2 flex-wrap mb-6">
        {cats.map(c => <button key={c} onClick={() => setCat(c)} className={`px-4 py-2 border font-semibold ${cat === c ? 'bg-ink text-white border-ink' : 'border-ink/30 bg-white'}`}>{c}</button>)}
      </div>
      {list.length === 0 && <p>No jerseys here yet. Add products from the admin dashboard.</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {list.map(p => (
          <Link key={p.id} to={`/product/${p.id}`} className="bg-white block">
            <img src={p.image_url} alt={p.name} className="aspect-square object-cover w-full bg-ink/10" />
            <div className="p-3"><h3 className="text-xl leading-tight">{p.name}</h3><p className="font-semibold text-kit">{taka(p.price)}</p></div>
          </Link>
        ))}
      </div>
    </>
  )
}

function Product() {
  const { id } = useParams(); const { add } = useApp(); const nav = useNavigate()
  const [p, setP] = useState(null); const [size, setSize] = useState(''); const [color, setColor] = useState('')
  useEffect(() => { supabase.from('products').select('*').eq('id', id).single().then(({ data }) => { setP(data); setSize(data?.sizes?.[0] || ''); setColor(data?.colors?.[0] || '') }) }, [id])
  if (!p) return <p>Loading…</p>
  const Opt = ({ list, val, set }) => <div className="flex gap-2 flex-wrap">{list.map(o => <button key={o} onClick={() => set(o)} className={`px-3 py-1 border ${val === o ? 'bg-ink text-white' : 'bg-white'}`}>{o}</button>)}</div>
  return (
    <div className="grid md:grid-cols-2 gap-8">
      <img src={p.image_url} alt={p.name} className="w-full bg-ink/10" />
      <div className="space-y-4">
        <h1 className="text-5xl">{p.name}</h1><p className="text-3xl font-semibold text-kit">{taka(p.price)}</p>
        <div><p className="font-semibold mb-1">Size</p><Opt list={p.sizes} val={size} set={setSize} /></div>
        {p.colors?.length > 0 && <div><p className="font-semibold mb-1">Color</p><Opt list={p.colors} val={color} set={setColor} /></div>}
        <p className="text-sm">{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</p>
        <button className="btn" disabled={p.stock < 1} onClick={() => { add(p, size, color); nav('/cart') }}>Add to cart</button>
      </div>
    </div>
  )
}

function Cart() {
  const { cart, setCart, total } = useApp()
  const chg = (key, d) => setCart(c => c.map(i => i.key === key ? { ...i, qty: Math.max(1, i.qty + d) } : i))
  if (!cart.length) return <p>Your cart is empty. <Link to="/" className="underline">Browse jerseys</Link></p>
  return (
    <div className="space-y-3">
      <h1 className="text-4xl">Your cart</h1>
      {cart.map(i => (
        <div key={i.key} className="bg-white p-3 flex gap-4 items-center">
          <img src={i.image_url} alt="" className="w-20 h-20 object-cover" />
          <div className="flex-1"><b>{i.name}</b><p className="text-sm">{i.size} {i.color}</p></div>
          <div className="flex items-center gap-2"><button onClick={() => chg(i.key, -1)}>−</button>{i.qty}<button onClick={() => chg(i.key, 1)}>+</button></div>
          <b className="w-20 text-right">{taka(i.price * i.qty)}</b>
          <button onClick={() => setCart(c => c.filter(x => x.key !== i.key))} aria-label="Remove">✕</button>
        </div>
      ))}
      <p className="text-right text-2xl font-display font-extrabold">Total {taka(total)}</p>
      <div className="text-right"><Link to="/checkout" className="btn inline-block">Checkout</Link></div>
    </div>
  )
}

function Auth() {
  const nav = useNavigate(); const [mode, setMode] = useState('login'); const [f, setF] = useState({}); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const submit = async e => {
    e.preventDefault(); setErr(''); setMsg('')
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      return error ? setErr(error.message) : nav('/')
    }
    const { data, error } = await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name, phone: f.phone } } })
    if (error) return setErr(error.message)
    if (!data.session) return setMsg('Account created. Check your email inbox to confirm it, then log in.')
    nav('/')
  }
  return (
    <form onSubmit={submit} className="max-w-sm mx-auto space-y-3">
      <h1 className="text-4xl">{mode === 'login' ? 'Log in' : 'Create account'}</h1>
      {mode === 'signup' && <><input className="inp" placeholder="Full name" required onChange={set('name')} /><input className="inp" placeholder="Phone (01XXXXXXXXX)" required onChange={set('phone')} /></>}
      <input className="inp" type="email" placeholder="Email" required onChange={set('email')} />
      <input className="inp" type="password" placeholder="Password (min 6)" minLength={6} required onChange={set('password')} />
      {err && <p className="text-kit text-sm">{err}</p>}
      {msg && <p className="text-turf text-sm">{msg}</p>}
      <button className="btn w-full">{mode === 'login' ? 'Log in' : 'Sign up'}</button>
      <button type="button" className="underline text-sm" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}</button>
    </form>
  )
}

function Checkout() {
  const { user, cart, setCart, total } = useApp(); const nav = useNavigate()
  const [f, setF] = useState({ method: 'cod' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  if (!user) return <p>Please <Link to="/login" className="underline">log in</Link> to checkout.</p>
  if (!cart.length) return <Navigate to="/cart" />
  const ship = f.city === 'Dhaka' ? 80 : 130
  const place = async e => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.from('orders').insert({
      user_id: user.id, items: cart, total: total + ship, name: f.name, phone: f.phone,
      address: `${f.address}, ${f.city}`, payment_method: f.method, bkash_trx_id: f.method === 'bkash' ? f.trx : null,
    })
    setBusy(false)
    if (error) return setErr(error.message)
    setCart([]); nav('/orders')
  }
  return (
    <form onSubmit={place} className="max-w-lg mx-auto space-y-3">
      <h1 className="text-4xl">Delivery & payment</h1>
      <input className="inp" placeholder="Full name" required onChange={set('name')} />
      <input className="inp" placeholder="Phone" required pattern="01[0-9]{9}" title="01XXXXXXXXX" onChange={set('phone')} />
      <input className="inp" placeholder="Address" required onChange={set('address')} />
      <select className="inp" required onChange={set('city')} defaultValue=""><option value="" disabled>City</option><option>Dhaka</option><option>Chattogram</option><option>Sylhet</option><option>Rajshahi</option><option>Khulna</option><option>Other</option></select>
      <label className="flex gap-2"><input type="radio" name="m" checked={f.method === 'cod'} onChange={() => setF({ ...f, method: 'cod' })} />Cash on delivery</label>
      <label className="flex gap-2"><input type="radio" name="m" checked={f.method === 'bkash'} onChange={() => setF({ ...f, method: 'bkash' })} />bKash</label>
      {f.method === 'bkash' && <div className="bg-white p-3 text-sm space-y-2"><p>Send {taka(total + ship)} to <b>{import.meta.env.VITE_BKASH_NUMBER}</b> (Send Money), then enter the TrxID.</p><input className="inp" placeholder="bKash TrxID" required onChange={set('trx')} /></div>}
      <p>Subtotal {taka(total)} · Delivery {taka(ship)} · <b>Total {taka(total + ship)}</b></p>
      {err && <p className="text-kit text-sm">{err}</p>}
      <button className="btn w-full" disabled={busy}>Place order</button>
    </form>
  )
}

function MyOrders() {
  const { user } = useApp(); const [o, setO] = useState([])
  useEffect(() => { if (user) supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setO(data || [])) }, [user])
  return (
    <div className="space-y-3"><h1 className="text-4xl">My orders</h1>
      {o.length === 0 && <p>No orders yet.</p>}
      {o.map(x => (
        <div key={x.id} className="bg-white p-4"><div className="flex justify-between"><b>Order #{x.id}</b><b className="text-kit">{x.status}</b></div>
          <p className="text-sm">{x.items.map(i => `${i.name} (${i.size}) ×${i.qty}`).join(', ')}</p>
          <p className="text-sm">{taka(x.total)} · {x.payment_method === 'cod' ? 'Cash on delivery' : `bKash ${x.payment_status}`}</p>
          <div className="flex gap-1 mt-2">{STATUSES.slice(0, 4).map((s, i) => <div key={s} className={`h-1 flex-1 ${i <= STATUSES.indexOf(x.status) ? 'bg-turf' : 'bg-ink/15'}`} />)}</div></div>
      ))}
    </div>
  )
}

function Admin() {
  const [tab, setTab] = useState('orders'); const [orders, setOrders] = useState([]); const [products, setProducts] = useState([])
  const [f, setF] = useState({ sizes: 'S,M,L,XL' }); const [file, setFile] = useState(null); const [msg, setMsg] = useState('')
  const [editing, setEditing] = useState(null); const [ef, setEf] = useState({}); const [efile, setEfile] = useState(null); const [emsg, setEmsg] = useState(''); const [busyEdit, setBusyEdit] = useState(false)
  const load = () => { supabase.from('orders').select('*').order('created_at', { ascending: false }).then(({ data }) => setOrders(data || [])); supabase.from('products').select('*').order('created_at', { ascending: false }).then(({ data }) => setProducts(data || [])) }
  useEffect(load, [])
  const setStatus = async (id, status, extra = {}) => { await supabase.from('orders').update({ status, ...extra }).eq('id', id); load() }
  const addProduct = async e => {
    e.preventDefault(); setMsg('Uploading…'); let image_url = null
    if (file) {
      const path = `${Date.now()}-${file.name.replace(/[^\w.]/g, '_')}`
      const { error } = await supabase.storage.from('products').upload(path, file)
      if (error) return setMsg(error.message)
      image_url = supabase.storage.from('products').getPublicUrl(path).data.publicUrl
    }
    const { error } = await supabase.from('products').insert({ name: f.name, category: f.category, price: +f.price, stock: +f.stock, image_url, sizes: f.sizes.split(',').map(s => s.trim()), colors: (f.colors || '').split(',').map(s => s.trim()).filter(Boolean) })
    setMsg(error ? error.message : 'Product added'); if (!error) { e.target.reset(); setFile(null); load() }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const setE = k => e => setEf({ ...ef, [k]: e.target.value })
  const startEdit = p => {
    setEditing(p); setEfile(null); setEmsg('')
    setEf({ name: p.name, category: p.category, price: p.price, stock: p.stock, sizes: (p.sizes || []).join(', '), colors: (p.colors || []).join(', '), image_url: p.image_url || null })
  }
  const cancelEdit = () => { setEditing(null); setEfile(null); setEmsg('') }
  const saveEdit = async e => {
    e.preventDefault(); setBusyEdit(true); setEmsg('')
    let image_url = ef.image_url || null
    if (efile) {
      const path = `${Date.now()}-${efile.name.replace(/[^\w.]/g, '_')}`
      const { error } = await supabase.storage.from('products').upload(path, efile)
      if (error) { setBusyEdit(false); return setEmsg(error.message) }
      image_url = supabase.storage.from('products').getPublicUrl(path).data.publicUrl
    }
    const { error } = await supabase.from('products').update({
      name: ef.name, category: ef.category, price: +ef.price, stock: +ef.stock,
      sizes: (ef.sizes || '').split(',').map(s => s.trim()).filter(Boolean),
      colors: (ef.colors || '').split(',').map(s => s.trim()).filter(Boolean),
      image_url,
    }).eq('id', editing.id)
    setBusyEdit(false)
    if (error) return setEmsg(error.message)
    cancelEdit(); load()
  }
  const revenue = orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)
  return (
    <div className="space-y-4">
      <h1 className="text-4xl">Admin</h1>
      <div className="grid grid-cols-3 gap-3 text-center">{[['Orders', orders.length], ['Pending', orders.filter(o => o.status === 'pending').length], ['Revenue', taka(revenue)]].map(([a, b]) => <div key={a} className="bg-white p-3"><p className="text-sm">{a}</p><p className="font-display text-3xl font-extrabold">{b}</p></div>)}</div>
      <div className="flex gap-2">{['orders', 'products'].map(t => <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 border ${tab === t ? 'bg-ink text-white' : 'bg-white'}`}>{t}</button>)}</div>
      {tab === 'orders' && orders.map(o => (
        <div key={o.id} className="bg-white p-4 text-sm space-y-1">
          <div className="flex justify-between"><b>#{o.id} · {o.name} · {o.phone}</b><b>{taka(o.total)}</b></div>
          <p>{o.address}</p><p>{o.items.map(i => `${i.name} (${i.size}${i.color ? '/' + i.color : ''}) ×${i.qty}`).join(', ')}</p>
          <p>{o.payment_method === 'cod' ? 'COD' : `bKash TrxID ${o.bkash_trx_id} (${o.payment_status})`}</p>
          <div className="flex gap-2 items-center">
            <select className="inp w-auto" value={o.status} onChange={e => setStatus(o.id, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
            {o.payment_method === 'bkash' && o.payment_status !== 'paid' && <button className="btn !py-1" onClick={() => setStatus(o.id, o.status, { payment_status: 'paid' })}>Mark paid</button>}
          </div>
        </div>
      ))}
      {tab === 'products' && <>
        <form onSubmit={addProduct} className="bg-white p-4 grid md:grid-cols-2 gap-2">
          <input className="inp" placeholder="Name" required onChange={set('name')} /><input className="inp" placeholder="Category (Club, Country…)" required onChange={set('category')} />
          <input className="inp" type="number" placeholder="Price" required onChange={set('price')} /><input className="inp" type="number" placeholder="Stock" required onChange={set('stock')} />
          <input className="inp" placeholder="Sizes: S,M,L,XL" defaultValue="S,M,L,XL" onChange={set('sizes')} /><input className="inp" placeholder="Colors: Red,Blue" onChange={set('colors')} />
          <input type="file" accept="image/*" onChange={e => setFile(e.target.files[0])} /><button className="btn">Add product</button>{msg && <p className="text-sm md:col-span-2">{msg}</p>}
        </form>
        {products.map(p => <React.Fragment key={p.id}>
          <div className="bg-white p-2 flex items-center gap-3 text-sm flex-wrap">
            <img src={p.image_url} alt="" className="w-12 h-12 object-cover" /><span className="flex-1">{p.name} · {taka(p.price)} · stock {p.stock}{!p.active && <span className="text-ink/50"> · hidden</span>}</span>
            <button onClick={() => startEdit(p)}>Edit</button>
            <button onClick={async () => { await supabase.from('products').update({ active: !p.active }).eq('id', p.id); load() }}>{p.active ? 'Hide' : 'Show'}</button>
            <button className="text-kit" onClick={async () => { if (confirm('Delete this product?')) { await supabase.from('products').delete().eq('id', p.id); load() } }}>Delete</button>
          </div>
          {editing?.id === p.id && <form onSubmit={saveEdit} className="bg-white p-4 grid md:grid-cols-2 gap-2 border-l-4 border-turf">
            <input className="inp" placeholder="Name" required value={ef.name || ''} onChange={setE('name')} />
            <input className="inp" placeholder="Category (Club, Country…)" required value={ef.category || ''} onChange={setE('category')} />
            <input className="inp" type="number" min="0" placeholder="Price" required value={ef.price ?? ''} onChange={setE('price')} />
            <input className="inp" type="number" min="0" placeholder="Stock" required value={ef.stock ?? ''} onChange={setE('stock')} />
            <input className="inp" placeholder="Sizes: S,M,L,XL" value={ef.sizes || ''} onChange={setE('sizes')} />
            <input className="inp" placeholder="Colors: Red,Blue" value={ef.colors || ''} onChange={setE('colors')} />
            <div className="md:col-span-2 flex items-center gap-3 flex-wrap">
              {ef.image_url && <img src={ef.image_url} alt="" className="w-12 h-12 object-cover bg-ink/10" />}
              <input type="file" accept="image/*" onChange={e => setEfile(e.target.files[0])} />
              <span className="text-xs text-ink/60">Leave empty to keep the current image</span>
            </div>
            <div className="md:col-span-2 flex items-center gap-3 flex-wrap">
              <button className="btn" disabled={busyEdit}>{busyEdit ? 'Saving…' : 'Save changes'}</button>
              <button type="button" className="underline text-sm" onClick={cancelEdit}>Cancel</button>
              {emsg && <p className="text-kit text-sm">{emsg}</p>}
            </div>
          </form>}
        </React.Fragment>)}
      </>}
    </div>
  )
}
