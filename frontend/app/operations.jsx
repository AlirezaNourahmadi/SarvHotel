'use client'
import {useEffect,useState} from 'react'
export default function Operations({api,run,t,profile}){
  const [tasks,setTasks]=useState([]),[orders,setOrders]=useState([]),[summary,report]=useState(null),[days,period]=useState(1)
  async function load(){
    if(profile.is_staff)setTasks(await api('tasks/'))
    if(profile.is_manager||profile.is_supplier)setOrders(await api('purchase-orders/'))
    if(profile.is_manager)report(await api('management/dashboard/?days='+days))
  }
  useEffect(()=>{run(load)},[days,profile.username])
  const submit=(path,transform)=>e=>{
    e.preventDefault()
    const form=e.currentTarget, values=Object.fromEntries(new FormData(form))
    run(async()=>{await api(path,transform?transform(values):values);await load();form.reset()})
  }
  return <section><h2>{t('میز کار هتل','Hotel operations')}</h2>{summary&&<>
  <label>{t('بازه گزارش','Report period')}<select value={days} onChange={e=>period(+e.target.value)}>{[1,7,30].map(n=><option key={n} value={n}>{n} {t('روز','days')}</option>)}</select></label>
  <div className="grid">{[[t('ورودهای پیش رو','Upcoming arrivals'),summary.arrivals],[t('خروج‌های پیش رو','Upcoming departures'),summary.departures],[t('کارهای عقب افتاده','Overdue tasks'),summary.overdue],[t('تأییدهای اخیر','Recent approvals'),summary.approvals]].map(([label,n])=><article key={label}>{label}<h3>{n}</h3></article>)}</div>
  <h3>{t('واگذاری کار','Assign work')}</h3><form onSubmit={submit('tasks/',v=>({...v,due_at:new Date(v.due_at).toISOString()}))}><label>{t('عنوان','Title')}<input name="title" required/></label><label>{t('شرح کار','Description')}<input name="description" required/></label>{[['assignee',t('کارمند','Assignee')],['reviewer',t('ناظر','Reviewer')]].map(([name,label])=><label key={name}>{label}<select name={name}>{summary.staff.map(s=><option value={s.id} key={s.id}>{s.username}</option>)}</select></label>)}<label>{t('مهلت','Due')}<input type="datetime-local" name="due_at" required/></label><button>{t('ثبت','Assign')}</button></form>
  <h3>{t('سفارش خرید','Issue purchase order')}</h3><form onSubmit={submit('purchase-orders/')}><label>{t('تأمین‌کننده','Supplier')}<select name="supplier">{summary.suppliers.map(s=><option key={s.id} value={s.id}>{s.company}</option>)}</select></label><label>{t('شرح سفارش','Description')}<input required name="description"/></label><label>{t('مبلغ (تومان)','Amount (toman)')}<input required name="amount_toman" type="number" min="1"/></label><button>{t('ثبت سفارش','Issue order')}</button></form></>}
  {profile.is_staff&&<><h3>{t('کارها','Tasks')}</h3>{!tasks.length&&t('کاری ثبت نشده است','No assigned tasks.')}{tasks.map(task=><article key={task.id}><h3>{task.title}</h3><p>{task.description} · {task.state}</p>{task.state!=='approved'&&<form onSubmit={submit('tasks/'+task.id+'/decision/')}><label>{t('اقدام','Action')}<select name="action">{(task.state==='submitted'?['approve','return']:['submit']).map(a=><option key={a}>{a}</option>)}</select></label><label>{t('گزارش یا دلیل','Evidence or reason')}<input name="note" maxLength="1000"/></label><button>{t('ثبت','Save')}</button></form>}</article>)}</>}
  {(profile.is_supplier||profile.is_manager)&&<><h3>{t('سفارش‌ها','Orders')}</h3>{!orders.length&&t('سفارشی وجود ندارد','No orders.')}{orders.map(o=><article key={o.id}>{o.description} · {o.amount_toman} · {o.status} {((profile.is_manager&&o.status==='delivered')||(profile.is_supplier&&['issued','accepted'].includes(o.status)))&&<button onClick={()=>run(async()=>{await api('purchase-orders/'+o.id+'/advance/',{status:{issued:'accepted',accepted:'delivered',delivered:'received'}[o.status]});await load()})}>{t('ثبت مرحله بعد','Confirm next step')}</button>}</article>)}</>}</section>
}
