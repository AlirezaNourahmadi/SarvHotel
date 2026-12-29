'use client'
import Operations from './operations'
import {useEffect,useState} from 'react'

export default function Hotel(){
  const [en,language]=useState(false), [rooms,setRooms]=useState([]), [stays,setStays]=useState([])
  const [profile,setProfile]=useState(null)
  const [session,signIn]=useState(null), [message,notice]=useState(''), [busy,working]=useState(false)
  const [selected,select]=useState(null), [register,join]=useState(false), [loaded,ready]=useState(false)
  const t=(fa,english)=>en?english:fa
  useEffect(()=>{document.documentElement.dir=en?'ltr':'rtl';document.documentElement.lang=en?'en':'fa'},[en])
  async function api(path,body,access=session?.access){
    const res=await fetch('/api/v1/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'})
    const data=await res.json()
    if(!res.ok) throw Error(Object.values(data).flat().join(' · '))
    return data
  }
  async function run(action){working(true);notice('');try{await action()}catch(error){notice(error.message)}finally{working(false)}}
  useEffect(()=>{run(async()=>{setRooms(await api('rooms/'));ready(true)})},[])
  async function auth(event){
    event.preventDefault()
    const {username,password}=Object.fromEntries(new FormData(event.currentTarget))
    await run(async()=>{if(register)await api('register/',{username,password});const pair=await api('token/',{username,password});signIn(pair);setProfile(await api('me/',null,pair.access));setStays(await api('bookings/',null,pair.access))})
  }
  async function book(event){
    event.preventDefault()
    const dates=Object.fromEntries(new FormData(event.currentTarget))
    await run(async()=>{await api('bookings/',{room:selected,...dates});setStays(await api('bookings/'));select(null);notice(t('رزرو ثبت شد','Reservation confirmed'))})
  }
  async function change(stay,pay){
    await run(async()=>{await api('bookings/'+stay.id+'/'+(pay?'simulated-payment/':'cancel/'),pay?{request_id:crypto.randomUUID(),outcome:'paid'}:{});setStays(await api('bookings/'));notice(pay?t('پرداخت آزمایشی ثبت شد','Simulated payment recorded'):t('رزرو لغو شد','Reservation cancelled'))})
  }
  return <><header><strong>{t('خانه سرو','Sarv House')}</strong><nav><a href="#rooms">{t('اتاق‌ها','Rooms')}</a><a href="#account">{t('حساب من','My account')}</a><button onClick={()=>language(!en)}>{en?'فارسی':'English'}</button></nav></header>
  <main><section className="hero"><img src="/courtyard.jpg" alt={t('حیاط هتل داد در یزد','Courtyard of Dad Hotel in Yazd')}/><div><h1>{t('خانه سرو','Sarv House')}</h1><a className="primary" href="#rooms">{t('انتخاب اتاق','Explore rooms')}</a></div></section>
  <p role="status">{message}</p><section id="rooms"><h2>{t('اتاق‌ها و سوئیت‌ها','Rooms & suites')}</h2>{!loaded&&!message&&t('در حال بارگذاری…','Loading…')}{loaded&&!rooms.length&&t('اتاقی ثبت نشده است','No rooms listed yet.')}
  <div className="grid">{rooms.map(r=><article key={r.id}><h3>{r.title}</h3><p>{r.description}</p><p>{new Intl.NumberFormat(en?'en':'fa').format(r.price_per_night)} {t('تومان / شب','toman per night')}</p><button disabled={busy} onClick={()=>select(r.id)}>{t('انتخاب','Select')}</button></article>)}</div></section>
  {selected&&<section><h2>{rooms.find(r=>r.id===selected)?.title}</h2><form onSubmit={book}><label>{t('ورود','Arrival')}<input type="date" name="check_in" required/></label><label>{t('خروج','Departure')}<input type="date" name="check_out" required/></label><button disabled={!session||busy}>{t('ثبت رزرو','Confirm stay')}</button></form>{!session&&<a href="#account">{t('برای رزرو وارد شوید','Sign in to reserve')}</a>}</section>}
  <section id="account"><h2>{session?t('رزروهای من','My stays'):register?t('ثبت نام','Register'):t('ورود','Sign in')}</h2>{!session?<><form onSubmit={auth}><label>{t('نام کاربری','Username')}<input name="username" required autoComplete="username"/></label><label>{t('رمز عبور','Password')}<input name="password" type="password" required autoComplete={register?'new-password':'current-password'}/></label><button disabled={busy}>{register?t('ثبت نام','Register'):t('ورود','Sign in')}</button></form><button className="link" onClick={()=>join(!register)}>{register?t('ورود به حساب','Sign in instead'):t('ایجاد حساب','Create account')}</button></>:<>{!stays.length&&<p>{t('هنوز رزروی ندارید','No reservations yet.')}</p>}{stays.map(s=><article key={s.id}><h3>{rooms.find(r=>r.id===s.room)?.title}</h3><p>{s.check_in} — {s.check_out}</p>{s.cancelled_at?t('لغو شده','Cancelled'):<><button disabled={busy} onClick={()=>change(s,true)}>{t('پرداخت آزمایشی','Simulate payment')}</button> <button disabled={busy} onClick={()=>change(s,false)}>{t('لغو رزرو','Cancel stay')}</button></>}</article>)}<button onClick={()=>run(async()=>{try{await api('token/logout/',{refresh:session.refresh})}finally{signIn(null);setProfile(null);setStays([])}})}>{t('خروج','Sign out')}</button></>}</section>{profile&&(profile.is_staff||profile.is_supplier)&&<Operations api={api} run={run} t={t} profile={profile}/>}</main>
  <footer>Sarv House · <a href="https://commons.wikimedia.org/wiki/File:971117-DadHotel-Yazd-Pan02.jpg">Safa Daneshvar</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></footer></>
}
