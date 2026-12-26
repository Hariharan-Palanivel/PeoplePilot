import React, {useState,useEffect,useRef} from "react"
import {createRoot} from "react-dom/client"
import {Send, LayoutDashboard, Users, Building2, CalendarCheck, Wallet, LogOut, Plus, Search, ArrowRight, X, Pencil, Trash2, Menu, LockKeyhole, ChevronRight} from "lucide-react"
import "./style.css"
import {snapshot} from "./demo.js"

const sections = {
  overview:["Overview",LayoutDashboard],
  employees:["Employees",Users,"employee"],
  departments:["Departments",Building2,"department"],
  attendance:["Attendance",CalendarCheck,"attendance record"],
  payroll:["Payroll",Wallet,"payroll record"]
}
const fields = {
  employees:{name:"Full name",title:"Job title",department_id:"Department",email:"Demo email",status:"Status"},
  departments:{name:"Department",location:"Location"},
  attendance:{employee_id:"Employee",work_date:"Date",status:"Status"},
  payroll:{employee_id:"Employee",pay_month:"Month",amount_cents:"Amount (USD)",status:"Status"}
}
const statuses = {employees:["Active","On leave","Inactive"],attendance:["Present","Absent","Leave"],payroll:["Pending","Paid"]}
const links = {employee_id:"employees",department_id:"departments"}
const types = {email:"email",work_date:"date",pay_month:"month",amount_cents:"number"}
const money = cents => (cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"})
const initials = name => name.split(/\s+/).slice(0,2).map(s=>s[0]).join("")
const brand = <strong className="brand"><Send size={28}/>PeoplePilot</strong>

async function api(path,token,method="GET",body){
  if(__DEMO__) throw new Error("Read-only demo")
  const response = await fetch("/api/"+path,{method, headers:{
    "Content-Type":"application/json", ...(token && {Authorization:"Bearer "+token})
  }, body:JSON.stringify(body)})
  if(response.status===204) return
  const result = await response.json().catch(()=>null)
  if(!response.ok || !result) throw Object.assign(new Error(result?.detail || "Service unavailable. Check the API."),{status:response.status})
  return result
}

function Login({start,message}){
  const [error,setError]=useState(message)
  const [busy,setBusy]=useState(false)
  async function submit(e){
    e.preventDefault()
    setBusy(true)
    try{start(await api("login",null,"POST",Object.fromEntries(new FormData(e.target))))}
    catch(err){setError(err.message); setBusy(false)}
  }
  return <main className="login">
    <section className="sky">{brand}
      <div><small>PEOPLE OPERATIONS</small><h1>Your team,<br/>in clear view.</h1>
      <p>One workspace for people, attendance and payroll.</p></div>
      <div className="orbit"><Send size={72}/></div>
      <small>01 / PORTFOLIO DEMO</small>
    </section>
    {__DEMO__ ? <div className="chooser">
      <small>READ-ONLY PORTFOLIO DEMO</small>
      <h2>Explore PeoplePilot</h2>
      <p>Choose a simulated view. All records are fictional. No sign-in or changes are possible.</p>
      <button onClick={()=>start({role:"admin"})}>Preview Admin <ArrowRight size={17}/></button>
      <p>Explore the dashboard, directory, attendance and sample payroll.</p>
      <button className="staff" onClick={()=>start({role:"staff"})}>Preview Staff <ArrowRight size={17}/></button>
      <p>Browse the same team without the payroll tab.</p>
      <p>For demonstration only. Never enter personal data.</p>
    </div> : <form onSubmit={submit}><LockKeyhole color="#147567"/><h2>Welcome back</h2><p>Sign in to the PeoplePilot demo.</p>
      <label>Account<select name="account"><option value="admin">Admin</option><option value="staff">Staff</option></select></label>
      <label>Password<input type="password" autoComplete="current-password" name="password" maxLength={256} required/></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy?"Signing in…":"Sign in"} <ArrowRight size={17}/></button>
      <p>Synthetic data only. Use your locally configured password.</p>
    </form>}
  </main>
}

function Editor({mode,row,table,data,close,save}){
  const dialog=useRef()
  const [error,setError]=useState("")
  const [busy,setBusy]=useState(false)
  useEffect(()=>{dialog.current.showModal()},[])
  async function submit(e){
    e.preventDefault()
    const values=Object.fromEntries(new FormData(e.target))
    for(const key in values){
      if(links[key]) values[key]=Number(values[key])
      else if(key==="amount_cents") values[key]=Math.round(Number(values[key])*100)
      else values[key]=values[key].trim()
    }
    setBusy(true)
    try{await save(mode==="Delete"?undefined:values)}
    catch(err){setError(err.message);setBusy(false)}
  }
  return <dialog ref={dialog} onCancel={e=>busy?e.preventDefault():close()}>
    <form onSubmit={submit}>
      <header><h2>{mode} {sections[table][2]}</h2><button type="button" className="icon" aria-label="Close" disabled={busy} onClick={close}><X/></button></header>
      {mode==="Delete"?<p>Delete {row.name||data.employees.find(r=>r.id===row.employee_id)?.name} · #{row.id}? This cannot be undone.</p>:
        Object.entries(fields[table]).map(([key,label])=>{
          const options=links[key]?data[links[key]].map(r=>[r.id,r.name+" · #"+r.id]):key==="status"?statuses[table].map(s=>[s,s]):null
          return <label key={key}>{label}
            {options?<select name={key} defaultValue={row[key]??""} required>
              <option value="" disabled>{options.length?"Select…":"Create a "+sections[links[key]][2]+" first"}</option>
              {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>:
              <input name={key} type={types[key]||"text"} required defaultValue={key==="amount_cents" && row.id?row[key]/100:row[key]}
                {...(key==="amount_cents"?{min:0.01,max:1000000,step:0.01}:key==="email"?{placeholder:"alias@example.invalid",pattern:"[a-z0-9_\\-]+@example\\.invalid",maxLength:100}:key==="work_date"?{min:"2000-01-01",max:"2099-12-31"}:key==="pay_month"?{min:"2000-01",max:"2099-12"}:{minLength:2,maxLength:60})}/>}
          </label>
        })}
      {error && <p role="alert">{error}</p>}
      <footer><button disabled={busy} type="button" className="plain" onClick={close}>Cancel</button>
      <button disabled={busy} className={mode==="Delete"?"danger":""}>{busy?"Working…":mode==="Delete"?"Delete":"Save"}</button></footer>
    </form>
  </dialog>
}

function Workspace({session,logout}){
  const admin=session.role==="admin"
  const writable=!__DEMO__ && admin
  const tables=Object.keys(fields).filter(k=>admin||k!=="payroll")
  const [page,setPage]=useState("overview")
  const [data,setData]=useState(null)
  const [error,setError]=useState("")
  const [editor,edit]=useState(null)
  const [query,search]=useState("")
  const [filter,setFilter]=useState("")
  const [open,toggle]=useState(false)
  const overview=page==="overview"
  const table=overview?"employees":page
  const now=new Date()
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-")
  function go(key){setPage(key);search("");setFilter("");toggle(false)}
  async function load(){
    if(__DEMO__) return setData(snapshot(today,admin))
    setError("")
    try{
      const entries=await Promise.all(tables.map(async k=>[k,await api(k,session.token)]))
      setData(Object.fromEntries(entries))
    }catch(err){if(err.status===401) logout("Session expired.");else setError(err.message)}
  }
  useEffect(()=>{load()},[])
  async function save(values){
    const id=editor.row.id
    try{await api(table+(id?"/"+id:""),session.token,id?(values?"PUT":"DELETE"):"POST",values)}
    catch(err){if(err.status===401) logout("Session expired.");else throw err;return}
    edit(null);setData(null);await load()
  }
  function display(row,key){
    if(links[key]) return data[links[key]].find(r=>r.id===row[key])?.name||"Unknown"
    return key==="amount_cents"?money(row[key]):row[key]
  }
  const rows=data?.[table].filter(row=>(!filter||(row.status||row.location)===filter) &&
    Object.keys(fields[table]).some(key=>display(row,key).toLowerCase().includes(query.trim().toLowerCase())))
  const daily=data?.attendance.filter(r=>r.work_date===today)||[]
  const count=status=>daily.filter(r=>r.status===status).length
  const rate=daily.length?Math.round(100*count("Present")/daily.length):0
  return <div className="shell">
    {open&&<div className="shade" onClick={()=>toggle(false)}/>}
    <aside className={open?"open":""}>{brand}<small>WORKSPACE</small>
      {["overview",...tables].map(k=>{
        const [title,Icon]=sections[k]
        return <button key={k} className={page===k?"selected":""} onClick={()=>go(k)}><Icon size={19}/>{title}</button>
      })}
      <div className="user"><b>{admin?"A":"S"}</b><div>{admin?"Admin":"Staff"}<br/><span>Demo workspace</span></div>
      <button aria-label={__DEMO__?"Switch view":"Sign out"} onClick={()=>logout("")}>{__DEMO__?"Switch":<LogOut size={18}/>}</button></div>
    </aside>
    <main className="content">
      <header className="top"><button className="icon mobile" aria-label="Navigation" onClick={()=>toggle(true)}><Menu/></button>
        Workspace <ChevronRight size={15}/> <strong>{sections[page][0]}</strong><span>{__DEMO__?"Read-only demo":"Synthetic data only"}</span></header>
      <article>
        <header><div><h1>{overview?"Team overview":sections[page][0]}</h1>
          <p>{overview?now.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"}):data ? data[table].length+" records · "+(writable?"Admin access":"Read only") : ""}</p></div>
          {data&&writable&&<button onClick={()=>edit({mode:"Add",row:{}})}><Plus size={17}/>Add {sections[table][2]}</button>}
        </header>
        {error?<p role="alert">{error} <button onClick={load}>Retry</button></p>:!data?<p>Loading workspace…</p>:<>
          {overview&&<div className="stats">
            <section className="hero"><Users/><span>Total employees</span><strong>{data.employees.length}</strong>
              <button onClick={()=>go("employees")}>View directory <ArrowRight size={16}/></button></section>
            <section><span>Attendance today</span><div className="attendance">
              <div className="ring" style={{"--rate":rate+"%"}}><b>{daily.length?rate+"%":"—"}</b></div>
              <div>{statuses.attendance.map(s=><div key={s} className={"line "+s}>{s}<b>{count(s)}</b></div>)}</div></div></section>
            <section className="breakdown"><span>Employees by department</span>
              {data.departments.map(d=>{
                const n=data.employees.filter(r=>r.department_id===d.id).length
                return <div className="line" key={d.id}><span>{d.name}</span><meter min="0" max={data.employees.length||1} value={n}/>{n}</div>
              })}{!data.departments.length&&<p>No departments yet.</p>}</section>
          </div>}
          <section className="panel">
            <header>{overview?<><h2>Recent employees</h2><button className="plain" onClick={()=>go("employees")}>View all <ArrowRight size={16}/></button></>:
              <><div className="search"><Search size={17}/><input type="search" aria-label="Search records" autoComplete="off" placeholder={__DEMO__?"Search fictional data…":"Search "+page+"…"} value={query} onChange={e=>search(e.target.value)}/></div>
              <select aria-label="Filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All {statuses[table]?"statuses":"locations"}</option>
              {(statuses[table]||[...new Set(data.departments.map(r=>r.location))]).map(s=><option key={s}>{s}</option>)}</select></>}
            </header>
            <div className="scroll"><table><thead><tr>{Object.values(fields[table]).map(f=><th key={f}>{f}</th>)}{writable&&<th>Actions</th>}</tr></thead>
            <tbody>{rows.slice(0,overview?5:rows.length).map(row=><tr key={row.id}>
              {Object.keys(fields[table]).map(key=>{
                const value=display(row,key)
                return <td key={key}>{key==="status"?<span className={"pill "+value}>{value}</span>:
                  key==="employee_id"||key==="name"&&table==="employees"?<div className="person"><b className={"color"+(row.id%4)}>{initials(value)}</b>{value}</div>:value}</td>
              })}
              {writable&&<td>{[["Edit",Pencil],["Delete",Trash2]].map(([mode,Icon])=><button className="icon" key={mode} aria-label={mode+" record "+row.id} onClick={()=>edit({row,mode})}><Icon size={16}/></button>)}</td>}
            </tr>)}</tbody></table></div>
            {!rows.length&&<p className="empty">No matching records.</p>}
          </section>
        </>}
      </article>
    </main>
    {writable&&editor&&<Editor {...editor} table={table} data={data} close={()=>edit(null)} save={save}/>}
  </div>
}

function App(){
  const [session,start]=useState(null)
  const [message,setMessage]=useState("")
  return session?<Workspace session={session} logout={msg=>{setMessage(msg);start(null)}}/>:<Login start={start} message={message}/>
}
createRoot(document.getElementById("root")).render(<App/>)

