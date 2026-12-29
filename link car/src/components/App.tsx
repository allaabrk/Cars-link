'use client'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Cpu, Droplets, Wrench } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { BentoCard, BentoGrid } from '@/components/ui/bento-grid'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Spotlight } from '@/components/ui/spotlight'
import { CITIES, TEXT, TYPES, type Lang, type Type } from '@/data'
import { supabase } from '@/lib/supabase'

type Role = 'customer' | 'owner'
type User = { id: string; name: string; role: Role }
type Service = { id: string; shop: string; type: string; city: string; name: string; price: number; owner: string }
type Status = 'pending' | 'accepted' | 'rejected'
type Booking = { id: string; service_id: string; label: string; car: string; date: string; customer: string; customer_name: string; status: Status }

const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
const select = 'h-9 rounded-md border border-input bg-card px-3 text-sm'
const icons = { repair: Wrench, wash: Droplets, programming: Cpu }

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('gl-lang') as Lang) || 'en')
  const [services, setServices] = useState<Service[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [recovering, setRecovering] = useState(false)
  const [page, setPage] = useState<'home' | 'login' | 'register' | 'account'>('home')
  const [q, setQ] = useState('')
  const [cheap, setCheap] = useState(false)
  const [type, setType] = useState('')
  const [city, setCity] = useState('')
  const [message, setMessage] = useState('')
  const t = (k: string) => TEXT[lang][k] ?? k

  const load = useCallback(async () => {
    const [s, b, p] = await Promise.all([
      supabase.from('services').select('*').order('name'),
      userId ? supabase.from('bookings').select('*').order('date') : null,
      userId ? supabase.from('profiles').select('*').eq('id', userId).single() : null,
    ])
    const error = s.error ?? b?.error ?? p?.error
    if (error) setMessage(error.message)
    setServices(s.data ?? []); setBookings(b?.data ?? []); setUser(p?.data ?? null)
  }, [userId])
  useEffect(() => { void load() }, [load, page])
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user.id ?? null)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  async function run(query: PromiseLike<{ error: { message: string } | null }>, ok = '') {
    const { error } = await query
    setMessage(error ? error.message : ok)
    if (!error) await load()
    return !error
  }

  useEffect(() => {
    localStorage.setItem('gl-lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => {
    const onHash = () => {
      const picked = location.hash.replace('#type-', '') as Type
      if (TYPES.includes(picked)) setType(picked)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  async function register(e: FormEvent<HTMLFormElement>) {
    const d = fields(e)
    const { error } = await supabase.auth.signUp({ email: d.email, password: d.password, options: { data: { name: d.name, role: d.role }, emailRedirectTo: location.origin + location.pathname } })
    setMessage(error ? error.message : 'checkEmail')
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    const d = fields(e)
    if (await run(supabase.auth.signInWithPassword({ email: d.email, password: d.password }))) setPage('home')
  }
  async function forgot(e: FormEvent<HTMLFormElement>) {
    const d = fields(e)
    await run(supabase.auth.resetPasswordForEmail(d.email, { redirectTo: location.origin + location.pathname }), 'checkEmail')
  }
  async function newPassword(e: FormEvent<HTMLFormElement>) {
    const d = fields(e)
    if (await run(supabase.auth.updateUser({ password: d.password }), 'saved')) setRecovering(false)
  }
  async function book(e: FormEvent<HTMLFormElement>, s: Service) {
    const d = fields(e), form = e.currentTarget
    if (user?.role !== 'customer') return setMessage('need')
    if (await run(supabase.from('bookings').insert({ service_id: s.id, car: d.car, date: d.date }), 'sent')) form.reset()
  }
  async function addService(e: FormEvent<HTMLFormElement>) {
    const d = fields(e), form = e.currentTarget
    if (await run(supabase.from('services').insert({ name: d.name, type: d.type, city: d.city, price: Number(d.price) }))) form.reset()
  }

  const found = services.filter(s => (!type || s.type === type) && (!city || s.city === city) && `${s.name} ${s.shop}`.toLowerCase().includes(q.toLowerCase()))
  if (cheap) found.sort((x, y) => x.price - y.price)
  const mine = services.filter(s => s.owner === userId)
  const shown = bookings.filter(b => user?.role === 'owner' ? mine.some(s => s.id === b.service_id) : b.customer === userId)
  const typeOptions = TYPES.map(v => <option key={v} value={v}>{t(v)}</option>)
  const cityOptions = CITIES.map(v => <option key={v}>{v}</option>)

  return (
    <div className="min-h-screen">
      <header className="glass sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-full px-4 py-2 [&_button]:rounded-full">
        <strong className="display me-auto flex items-center gap-2 text-2xl"><span className="grid size-9 place-items-center rounded-lg bg-secondary text-secondary-foreground"><Wrench className="size-5" /></span>Garage Link</strong>
        <Button className="bg-transparent text-foreground" onClick={() => setPage('home')}>{t('home')}</Button>
        {user ? <>
          <Button className="bg-transparent text-foreground" onClick={() => setPage('account')}>{t(user.role === 'owner' ? 'shop' : 'bookings')}</Button>
          <Button className="bg-transparent text-foreground" onClick={() => { void supabase.auth.signOut(); setPage('home') }}>{t('logout')}</Button>
        </> : <Button className="bg-transparent text-foreground" onClick={() => setPage('login')}>{t('login')}</Button>}
        <select aria-label="Language" className={`${select} text-foreground`} value={lang} onChange={e => setLang(e.target.value as Lang)}>
          <option value="en">English</option><option value="fr">Français</option><option value="ar">العربية</option>
        </select>
      </header>
      <p role="status" className="text-center font-medium">{message && t(message)}</p>

      <main className="mx-auto max-w-6xl space-y-8 p-4 pb-16">
        {recovering && <form className="flex flex-wrap gap-2" onSubmit={newPassword}>
          <Input name="password" type="password" minLength={8} required className="max-w-xs" aria-label={t('newPassword')} placeholder={t('newPassword')} />
          <Button>{t('newPassword')}</Button>
        </form>}
        {page === 'home' && <>
          <section className="hero relative left-1/2 -mt-32 flex min-h-screen w-screen -translate-x-1/2 flex-col items-center justify-start overflow-hidden px-5 pt-32 pb-12 text-center">
            <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/hero.jpg`} alt="" className="absolute inset-0 hero-photo size-full object-cover object-[62%_center]" onError={e => { e.currentTarget.style.display = 'none' }} />
            <Spotlight className="-top-40 left-0" fill="#ff5a36" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent" />
            <div className="relative">
              <h1 className="display text-4xl text-white md:text-7xl">{t('lead')} <span className="block text-secondary">{t('accent')}</span></h1>
              <p className="mx-auto mt-4 max-w-md text-white/75">{t('sub')}</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <a href="#browse" className="cut bg-secondary px-9 py-3 font-semibold text-secondary-foreground">{t('search')}</a>
                {!user && <button className="cursor-pointer border border-white/60 px-9 py-3 text-white" onClick={() => { setMessage(''); setPage('register') }}>{t('register')}</button>}
              </div>
            </div>
          </section>
          <section className="showcase relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-black">
            <picture>
              <source media="(max-width: 640px)" srcSet={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/show-tall.jpg`} />
              <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/show.jpg`} alt="" loading="lazy" className="max-h-[90vh] w-full object-cover" />
            </picture>
          </section>
          <section className="reveal rounded-[2rem] bg-primary p-6 text-primary-foreground md:p-10">
            <h2 className="display text-3xl md:text-4xl">{t('how')}</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {['step1', 'step2', 'step3'].map((k, n) => <li key={k} className="tilt rounded-2xl bg-white/10 p-5"><span className="display text-4xl text-secondary">{n + 1}</span><p className="mt-2">{t(k)}</p></li>)}
            </ol>
          </section>
          <div id="browse" className="grid scroll-mt-24 gap-2 rounded-2xl border border-border bg-card p-3 shadow-xl md:grid-cols-[2fr_1fr_1fr]">
            <Input className="bg-card" aria-label={t('search')} placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} />
            <select aria-label={t('allTypes')} className={select} value={type} onChange={e => setType(e.target.value)}><option value="">{t('allTypes')}</option>{typeOptions}</select>
            <select aria-label={t('allCities')} className={select} value={city} onChange={e => setCity(e.target.value)}><option value="">{t('allCities')}</option>{cityOptions}</select>
          </div>
          <BentoGrid className="reveal auto-rows-[20rem]">
            {TYPES.map(v => <BentoCard key={v} name={t(v)} className="col-span-3 bg-card md:col-span-1 " Icon={icons[v]}
              background={<div className={`art art-${v}`}>{(() => { const Big = icons[v]; return <Big aria-hidden /> })()}</div>}
              description={`${services.filter(s => s.type === v).length}`} href={`#type-${v}`} cta={t('search')} />)}
          </BentoGrid>
          <div className="flex flex-wrap items-center gap-2">
            {['', ...TYPES].map(v => <button key={v} aria-pressed={type === v} onClick={() => setType(v)} className={`cursor-pointer border-b-2 px-4 py-2 ${type === v ? 'border-secondary text-foreground' : 'border-transparent text-muted-foreground'}`}>{v ? t(v) : t('allTypes')}</button>)}
            <label className="ms-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={cheap} onChange={e => setCheap(e.target.checked)} />{t('cheap')}</label>
          </div>
          {!found.length && <p>{t('none')}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {found.map(s => { const Icon = icons[s.type as Type]; return <Card key={s.id} className="tilt reveal overflow-hidden !pt-0">
              <div aria-hidden className={`art art-${s.type} !relative h-32`}><Icon /></div>
              <CardHeader>
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Icon className="size-5" /></span>
                  <div className="min-w-0 flex-1"><CardTitle>{s.name}</CardTitle><p className="text-sm text-muted-foreground">{s.shop}, {s.city}</p></div>
                  <p className="display text-2xl whitespace-nowrap">{s.price} <span className="text-sm">DZD</span></p>
                </div>
              </CardHeader>
              <CardContent>
                <details>
                  <summary className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-center font-medium text-primary-foreground">{t('book')}</summary>
                  <form className="mt-3 grid gap-2" onSubmit={e => book(e, s)}>
                    <Input name="car" required aria-label={t('car')} placeholder={t('car')} />
                    <Input name="date" type="date" required aria-label={t('date')} min={new Date().toLocaleDateString('en-CA')} />
                    <Button>{t('book')}</Button>
                  </form>
                </details>
              </CardContent>
            </Card> })}
          </div>
          <section>
            <h2 className="display mb-4 text-3xl">{t('faq')}</h2>
            {[1, 2, 3].map(n => <details key={n} className="border-b border-border py-4"><summary className="cursor-pointer font-medium">{t(`q${n}`)}</summary><p className="mt-2 text-muted-foreground">{t(`a${n}`)}</p></details>)}
          </section>
        </>}

        {page === 'login' && <div className="mx-auto max-w-md space-y-4 [&>form]:rounded-2xl [&>form]:border [&>form]:border-border [&>form]:bg-card [&>form]:p-6 [&_input]:w-full [&_select]:w-full">
          <form className="space-y-3" onSubmit={login}>
            <h2 className="text-2xl font-bold">{t('login')}</h2>
            <Input name="email" type="email" required aria-label={t('email')} placeholder={t('email')} />
            <Input name="password" type="password" required aria-label={t('password')} placeholder={t('password')} />
            <Button>{t('login')}</Button>
          </form>
          <details><summary className="cursor-pointer text-center underline">{t('forgot')}</summary><div className="mt-3">
          <form className="space-y-3" onSubmit={forgot}>
            <h2 className="text-xl font-bold">{t('forgot')}</h2>
            <Input name="email" type="email" required aria-label={t('email')} placeholder={t('email')} />
            <Button>{t('forgot')}</Button>
          </form>
          </div></details>
          <button className="block w-full cursor-pointer text-center underline" onClick={() => { setMessage(''); setPage('register') }}>{t('register')}</button>
        </div>}

        {page === 'register' && <div className="mx-auto max-w-md space-y-4 [&>form]:rounded-2xl [&>form]:border [&>form]:border-border [&>form]:bg-card [&>form]:p-6 [&_input]:w-full [&_select]:w-full">
          <form className="space-y-3" onSubmit={register}>
            <h2 className="text-2xl font-bold">{t('register')}</h2>
            <Input name="name" required aria-label={t('name')} placeholder={t('name')} />
            <Input name="email" type="email" required aria-label={t('email')} placeholder={t('email')} />
            <Input name="password" type="password" minLength={8} required aria-label={t('password')} placeholder={t('password')} />
            <select name="role" aria-label={t('role')} className={select}><option value="customer">{t('customer')}</option><option value="owner">{t('owner')}</option></select>
            <Button>{t('register')}</Button>
          </form>
          <button className="block w-full cursor-pointer text-center underline" onClick={() => { setMessage(''); setPage('login') }}>{t('login')}</button>
        </div>}

        {page === 'account' && user && <>
          {user.role === 'owner' && <>
            <form className="flex flex-wrap gap-2" onSubmit={addService}>
              <Input name="name" required className="max-w-xs bg-card" aria-label={t('service')} placeholder={t('service')} />
              <select name="type" className={select}>{typeOptions}</select>
              <select name="city" className={select}>{cityOptions}</select>
              <Input name="price" type="number" min="0" required className="w-32 bg-card" aria-label={t('price')} placeholder={t('price')} />
              <Button>{t('add')}</Button>
            </form>
            {mine.map(s => <Card key={s.id}><CardContent className="flex justify-between gap-2">
              <span>{s.name}, {s.price} DZD</span>
              <Button variant="destructive" onClick={() => void run(supabase.from('services').delete().eq('id', s.id))}>{t('remove')}</Button>
            </CardContent></Card>)}
          </>}
          <h2 className="text-2xl font-bold">{t(user.role === 'owner' ? 'requests' : 'bookings')}</h2>
          {!shown.length && <p>{t('none')}</p>}
          {shown.map(b => <Card key={b.id}>
            <CardHeader><CardTitle>{b.label}</CardTitle><p>{b.car}, {b.date}{user.role === 'owner' && `, ${b.customer_name}`}</p></CardHeader>
            <CardContent className="flex gap-2">
              <Badge variant={b.status === 'rejected' ? 'destructive' : 'secondary'}>{t(b.status)}</Badge>
              {user.role === 'customer' && b.status === 'pending' && <Button variant="destructive" onClick={() => void run(supabase.from('bookings').delete().eq('id', b.id))}>{t('cancel')}</Button>}
              {user.role === 'owner' && b.status === 'pending' && (['accepted', 'rejected'] as const).map(status =>
                <Button key={status} onClick={() => void run(supabase.from('bookings').update({ status }).eq('id', b.id))}>{t(status === 'accepted' ? 'accept' : 'reject')}</Button>)}
            </CardContent>
          </Card>)}
        </>}
      </main>
      <footer className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground"><p className="display text-lg text-foreground">Garage Link</p><p>{t('sub')}</p></footer>
    </div>
  )
}
