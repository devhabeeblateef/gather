import React,{createContext,useContext,useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {BrowserRouter,Routes,Route,Link,useNavigate,useParams,useLocation,Navigate} from "react-router-dom";
import {api,setAccessToken} from "./api";
import "./styles.css";

const Auth=createContext(null);

function ConfirmDialog({open,title,description,confirmLabel="Confirm",danger=false,onCancel,onConfirm,busy=false}){
 if(!open)return null;
 return <div className="dialog-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel?.();}}>
  <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
   <h2 id="dialog-title">{title}</h2>
   <p>{description}</p>
   <div className="dialog-actions">
    <button type="button" className="button" onClick={onCancel} disabled={busy}>Cancel</button>
    <button type="button" className={`button ${danger?"danger":"primary"}`} onClick={onConfirm} disabled={busy}>{busy?"Please wait…":confirmLabel}</button>
   </div>
  </div>
 </div>
}

function Avatar({name,size="medium"}){
 const initials=(name||"Gather").split(/\s+/).slice(0,2).map(v=>v[0]).join("").toUpperCase();
 return <span className={`avatar avatar-${size}`} aria-hidden="true">{initials}</span>;
}

async function copyText(text){
 if(navigator.clipboard?.writeText){
  try{await navigator.clipboard.writeText(text);return true;}catch(error){}
 }
 const textarea=document.createElement("textarea");
 textarea.value=text;
 textarea.setAttribute("readonly","");
 textarea.style.position="fixed";
 textarea.style.opacity="0";
 document.body.appendChild(textarea);
 textarea.select();
 const copied=document.execCommand?.("copy")||false;
 document.body.removeChild(textarea);
 return copied;
}

async function shareText({title,text,url}) {
 if(navigator.share){
  try{await navigator.share({title,text,url});return "shared";}catch(error){
   if(error?.name==="AbortError") return "cancelled";
  }
 }
 const copied=await copyText(url);
 return copied?"copied":"copy-failed";
}

function AuthProvider({children}){
 const [state,setState]=useState({initializing:true,user:null,guest:null});
 useEffect(()=>{
  let active=true;
  api("/auth/refresh",{method:"POST"}).then(async data=>{
   setAccessToken(data.accessToken);
   const me=await api("/auth/me");
   if(active)setState({initializing:false,user:me.user,guest:null});
  }).catch(()=>{
   if(active)setState({initializing:false,user:null,guest:null});
  });
  return()=>{active=false};
 },[]);
 async function login(values){
  const data=await api("/auth/login",{method:"POST",body:JSON.stringify(values)});
  setAccessToken(data.accessToken);
  const me=await api("/auth/me");
  setState({initializing:false,user:me.user,guest:null});
 }
 async function logout(){
  try{await api("/auth/logout",{method:"POST",body:"{}"});}catch(error){}
  setAccessToken(null);
  setState({initializing:false,user:null,guest:null});
 }
 async function register(values){await api("/auth/register",{method:"POST",body:JSON.stringify(values)});}
 function setGuest(guest){setState({initializing:false,user:null,guest});}
 return <Auth.Provider value={{...state,login,logout,register,setGuest}}>{children}</Auth.Provider>;
}
function useAuth(){return useContext(Auth);}

function Protected({children}){const auth=useAuth();if(auth.initializing)return <Loading/>;if(!auth.user)return <Navigate to="/login" replace/>;return children;}
function Loading(){return <div className="page"><p className="muted" role="status">Loading Gather…</p></div>}
function ErrorBox({message}){return message?<p className="error" role="alert">{message}</p>:null}

function Shell({children,app=false}){
 const auth=useAuth();
 const location=useLocation();
 return <><header className="nav"><Link className="brand" to="/">Gather</Link>
 <nav aria-label="Main navigation">
 {auth.user?<><Link className={location.pathname.startsWith("/dashboard")?"active":""} to="/dashboard">Dashboard</Link><Link className={location.pathname.startsWith("/events")?"active":""} to="/events">Discover</Link><Link className={location.pathname.startsWith("/profile")?"active":""} to="/profile">Profile</Link><button className="nav-button" onClick={auth.logout}>Sign out</button></>:<><Link className={location.pathname.startsWith("/events")?"active":""} to="/events">Discover</Link><Link className={location.pathname=== "/login"?"active":""} to="/login">Sign in</Link><Link className="nav-cta" to="/register">Create account</Link></>}
 </nav></header><main>{children}</main></>;
}

function Landing(){
 return <Shell><section className="landing"><p className="eyebrow">Professional event networking</p>
 <h1>Meet the people<br/>you came to meet.</h1><p className="lede">Gather gives hosts a useful picture of their attendees and helps people find relevant connections at every event.</p>
 <div className="actions"><Link className="button primary" to="/register">Create account</Link><Link className="button" to="/events">Discover events</Link></div></section>
 <section className="how"><p className="eyebrow">How Gather works</p><div className="steps"><article><span>01</span><h2>Create or join</h2><p>Hosts create public or private events and share a clear invitation.</p></article><article><span>02</span><h2>Find people</h2><p>Search the attendee directory by name, occupation or skills.</p></article><article><span>03</span><h2>Stay in the loop</h2><p>Join confirmed or waitlisted, with predictable capacity updates.</p></article></div></section></Shell>;
}

function AuthPage({mode}){
 const auth=useAuth(),navigate=useNavigate(),location=useLocation();
 const [form,setForm]=useState({displayName:"",email:"",password:"",confirm:""});
 const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{setForm({displayName:"",email:"",password:"",confirm:""});setShow(false);setBusy(false);setError("");},[mode]);
 async function submit(e){
  e.preventDefault();setError("");
  if(mode==="register"&&form.password!==form.confirm)return setError("Passwords do not match");
  setBusy(true);
  try{if(mode==="register"){await auth.register(form);navigate("/login",{state:{registered:true}});}else{await auth.login(form);navigate(location.state?.from||"/dashboard",{replace:true});}}catch(err){setError(err.message);}finally{setBusy(false);}
 }
 return <Shell><section className="auth"><form onSubmit={submit}>
 <p className="eyebrow">{mode==="register"?"Get started":"Welcome back"}</p><h2>{mode==="register"?"Create your account":"Sign in"}</h2>
 {mode==="register"&&<label>Display name<input required maxLength="100" value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})}/></label>}
 <label>Email<input type="email" required autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
 <label>Password<div className="password"><input type={show?"text":"password"} required minLength="8" autoComplete={mode==="login"?"current-password":"new-password"} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/><button type="button" onClick={()=>setShow(!show)}>{show?"Hide":"Show"}</button></div></label>
 {mode==="register"&&<label>Confirm password<input type={show?"text":"password"} required minLength="8" value={form.confirm} onChange={e=>setForm({...form,confirm:e.target.value})}/></label>}
 <ErrorBox message={error}/><button className="button primary full" disabled={busy}>{busy?"Please wait…":mode==="register"?"Create account":"Sign in"}</button>
 <p className="switch">{mode==="register"?<>Already have an account? <Link to="/login">Sign in</Link></>:<>New to Gather? <Link to="/register">Create account</Link></>}</p>
 </form></section></Shell>;
}

function Events(){const [events,setEvents]=useState([]),[search,setSearch]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let active=true;api("/events").then(d=>active&&setEvents(d.events)).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false));return()=>{active=false}},[]);
 const shown=events.filter(e=>`${e.title} ${e.location||""}`.toLowerCase().includes(search.toLowerCase()));
 return <Shell app><section className="page"><div className="page-heading"><div><p className="eyebrow">Discover</p><h1>Find your next event</h1></div><Link className="button primary" to="/events/create">Create event</Link></div>
 <div className="discovery-toolbar"><label className="search-control"><span>Search</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name or location"/></label></div>
 {loading&&<div className="card-grid-skeleton" role="status" aria-label="Loading events"><div/><div/><div/></div>}<ErrorBox message={error}/>{!loading&&!error&&!shown.length&&<div className="empty"><h2>No events found</h2><p>Try another search or create the first event for this community.</p><Link className="button" to="/events/create">Create event</Link></div>}
 <div className="event-grid">{shown.map(e=>{const date=new Date(e.startsAt);return <Link className="event-card" key={e.id} to={`/events/${e.id}`}><div className="event-card-top"><span className="meta">{e.eventType}</span><span className="visibility-label">{e.visibility}</span></div><h2>{e.title}</h2><p className="event-location">{e.location||"Online event"}</p><div className="event-card-footer"><time>{date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time><span>{date.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</span></div></Link>})}</div></section></Shell>;
}

function Dashboard(){
 const [events,setEvents]=useState([]),[me,setMe]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{Promise.all([api("/events/mine"),api("/auth/me")]).then(([e,m])=>{setEvents(e.events);setMe(m.user)}).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);
 const now=Date.now();
 const hosted=me?events.filter(e=>String(e.ownerIdentityId)===String(me.identityId)):[];
 const attending=me?events.filter(e=>String(e.ownerIdentityId)!==String(me.identityId)):[];
 const upcoming=events.filter(e=>new Date(e.startsAt).getTime()>=now);
 return <Protected><Shell app><section className="page"><div className="page-heading"><div><p className="eyebrow">Dashboard</p><h1>Welcome{me?.displayName?`, ${me.displayName}`:""}</h1></div><Link className="button primary" to="/events/create">Create event</Link></div>
 {loading&&<p>Loading…</p>}<ErrorBox message={error}/><div className="dashboard-grid">
 <section><div className="title-row"><h2>Upcoming events</h2><Link to="/events/create">Create event</Link></div>{upcoming.length?upcoming.map(e=><Link className="line-row" key={e.id} to={`/events/${e.id}`}><span>{e.title}</span><time>{new Date(e.startsAt).toLocaleDateString()}</time></Link>):<p className="muted">No upcoming events.</p>}</section>
 <section><h2>My events</h2>{hosted.length?hosted.map(e=><Link className="line-row" key={e.id} to={`/events/${e.id}/manage`}><span>{e.title}</span><span>Manage</span></Link>):<p className="muted">You haven't hosted an event yet.</p>}</section>
 <section><h2>Attending</h2>{attending.length?attending.map(e=><Link className="line-row" key={e.id} to={`/events/${e.id}`}><span>{e.title}</span><span>{e.status}</span></Link>):<p className="muted">You haven't joined an event yet.</p>}</section>
 </div></section></Shell></Protected>;
}

function EventCreate(){
 const [form,setForm]=useState({title:"",description:"",visibility:"public",eventType:"physical",location:"",meetingUrl:"",startsAt:"",endsAt:"",capacity:"50",published:false});
 const [busy,setBusy]=useState(false),[error,setError]=useState("");const navigate=useNavigate();
 function update(k,v){setForm({...form,[k]:v})}
 async function submit(e){e.preventDefault();setError("");
  if(!form.startsAt||!form.endsAt||new Date(form.startsAt)>=new Date(form.endsAt))return setError("The end date must be later than the start date");
  setBusy(true);try{const d=await api("/events",{method:"POST",body:JSON.stringify({...form,capacity:Number(form.capacity),startsAt:new Date(form.startsAt).toISOString(),endsAt:new Date(form.endsAt).toISOString()})});navigate(`/events/${d.event.id}/manage`);}catch(err){setError(err.message);}finally{setBusy(false);}
 }
 return <Protected><Shell app><section className="page narrow"><p className="eyebrow">New event</p><h1>Create event</h1><form onSubmit={submit} className="stack">
 <label>Title<input required maxLength="1200" value={form.title} onChange={e=>update("title",e.target.value)}/></label>
 <label>Description<textarea value={form.description} onChange={e=>update("description",e.target.value)}/></label>
 <div className="field-row"><label>Visibility<select value={form.visibility} onChange={e=>update("visibility",e.target.value)}><option value="public">Public</option><option value="private">Private</option></select></label><label>Event type<select value={form.eventType} onChange={e=>update("eventType",e.target.value)}><option value="physical">Physical</option><option value="virtual">Virtual</option><option value="hybrid">Hybrid</option></select></label></div>
 <label>Location<input value={form.location} onChange={e=>update("location",e.target.value)} placeholder="Venue or city"/></label><label>Meeting URL<input type="url" value={form.meetingUrl} onChange={e=>update("meetingUrl",e.target.value)} placeholder="https://"/></label>
 <div className="field-row"><label>Starts<input type="datetime-local" required value={form.startsAt} onChange={e=>update("startsAt",e.target.value)}/></label><label>Ends<input type="datetime-local" required value={form.endsAt} onChange={e=>update("endsAt",e.target.value)}/></label></div>
 <label className="check"><input type="checkbox" checked={form.published} onChange={e=>update("published",e.target.checked)}/>Publish immediately</label>
 <label>Capacity<input type="number" min="1" required value={form.capacity} onChange={e=>update("capacity",e.target.value)}/></label><ErrorBox message={error}/><button className="button primary full" disabled={busy}>{busy?"Creating…":"Create event"}</button></form></section></Shell></Protected>;
}

function EventDetail(){
 const {eventId}=useParams(),auth=useAuth();const [event,setEvent]=useState(null),[participants,setParticipants]=useState([]),[participation,setParticipation]=useState(null),[isManager,setIsManager]=useState(false),[search,setSearch]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[leaveDialog,setLeaveDialog]=useState(false),[guestLeaveDialog,setGuestLeaveDialog]=useState(false);
 async function load(){
  setError("");try{const d=await api(`/events/${eventId}`);setEvent(d.event);const p=await api(`/events/${eventId}/participants${search?`?search=${encodeURIComponent(search)}`:""}`);setParticipants(p.participants);if(auth.user){const s=await api(`/events/${eventId}/participation`).catch(()=>null);setParticipation(s?.participation||null);const owner=String(d.event.ownerIdentityId)===String(auth.user.identityId);if(owner){setIsManager(true);}else{const role=await api(`/events/${eventId}/roles`).catch(()=>null);setIsManager(Boolean(role));}}else{setIsManager(false)}}catch(e){setError(e.message)}
 }
 useEffect(()=>{load()},[eventId,search]);
 async function join(){setBusy(true);setMessage("");setError("");try{const d=await api(`/events/${eventId}/join`,{method:"POST",body:"{}"});setMessage(d.status==="confirmed"?"You're confirmed for this event.":"You've joined the waitlist.");await load();}catch(e){setError(e.message);}finally{setBusy(false)}}
 async function leave(){setBusy(true);try{await api(`/events/${eventId}/leave`,{method:"POST",body:"{}"});setLeaveDialog(false);setMessage("You left the event.");await load();}catch(e){setError(e.message);}finally{setBusy(false)}}
 async function leaveGuest(){setBusy(true);try{await api(`/events/${eventId}/guest-leave`,{method:"POST",body:"{}"});setGuestLeaveDialog(false);setMessage("Guest left the event.");await load();}catch(e){setError(e.message);}finally{setBusy(false)}}
 if(error&&!event)return <Shell><section className="page"><ErrorBox message={error}/></section></Shell>;if(!event)return <Shell><Loading/></Shell>;
 const shareUrl=`${window.location.origin}/invite/${eventId}`;
 return <Shell app={!!auth.user}><section className="page event-detail"><p className="eyebrow">{event.eventType} · {event.visibility}</p><h1>{event.title}</h1><p className="lede">{event.description||"A Gather event."}</p>
 <div className="details"><span>{event.location||"Online"}</span><time>{new Date(event.startsAt).toLocaleString()}</time><span>Capacity {event.capacity}</span></div>
 {auth.user?<>{!participation&&<button className="button primary" disabled={busy} onClick={join}>{busy?"Joining…":"Join event"}</button>}{participation?.status==="waitlisted"&&<><p className="status waitlist">Waitlisted{participation.waitlistPosition?` · position ${participation.waitlistPosition}`:""}</p><button className="button" disabled={busy} onClick={()=>setLeaveDialog(true)}>Leave waitlist</button></>}{participation?.status==="confirmed"&&<><p className="status confirmed">Confirmed attendee</p><button className="button" disabled={busy} onClick={()=>setLeaveDialog(true)}>Leave event</button></>}<Link className="button" to={`/events/${eventId}/profile`}>Event profile</Link>{isManager&&<Link className="button" to={`/events/${eventId}/manage`}>Manage event</Link>}</>:auth.guest?<><p className="status confirmed">Guest participant</p><button className="button" disabled={busy} onClick={()=>setGuestLeaveDialog(true)}>Leave event</button></>:<div className="actions"><Link className="button primary" to={`/invite/${eventId}`}>View invitation</Link><Link className="button" to="/login" state={{from:`/events/${eventId}`}}>Sign in to join</Link></div>}
 <p className="success" role="status">{message}</p><ErrorBox message={error}/>
 <div className="directory"><div className="title-row"><h2>Attendees</h2><input aria-label="Search attendees" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, occupation or skill"/></div>{participants.length?participants.map(p=><Link className="person" key={p.identityId} to={`/events/${eventId}/people/${p.identityId}`}><div><strong>{p.displayName||"Gather member"}</strong><p>{p.occupation||"Attendee"}</p></div><span>View profile</span></Link>):<p className="muted">No matching confirmed attendees.</p>}</div>
 {isManager&&<aside className="share"><h3>Share invitation</h3><a href={shareUrl}>{shareUrl}</a><img alt="QR code for this event invitation" src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(shareUrl)}`}/><div className="share-actions"><button type="button" className="button full" onClick={async()=>{const result=await shareText({title:event.title,text:`Join ${event.title} on Gather`,url:shareUrl});if(result==="copied")setMessage("Invitation link copied.");else if(result==="shared")setMessage("Invitation shared.");else if(result==="cancelled")setMessage("");else setError("Could not copy the invitation link.");}}>Share link</button><button type="button" className="button full" onClick={async()=>{const copied=await copyText(shareUrl);setMessage(copied?"Invitation link copied.":"Could not copy the invitation link.");}}>Copy link</button></div></aside>}
 <ConfirmDialog open={leaveDialog} title="Leave this event?" description="You will lose your confirmed place. If capacity is full, you may need to join the waitlist again." confirmLabel="Leave event" danger busy={busy} onCancel={()=>setLeaveDialog(false)} onConfirm={leave}/>
 <ConfirmDialog open={guestLeaveDialog} title="Leave as guest?" description="This guest participation will be removed from the event." confirmLabel="Leave event" danger busy={busy} onCancel={()=>setGuestLeaveDialog(false)} onConfirm={leaveGuest}/>
 </section></Shell>;
}

function EventManage(){
 const {eventId}=useParams();const [event,setEvent]=useState(null),[invites,setInvites]=useState([]),[roles,setRoles]=useState([]),[waitlist,setWaitlist]=useState([]),[error,setError]=useState(""),[message,setMessage]=useState(""),[roleForm,setRoleForm]=useState({identityId:"",role:"co-host"}),[inviteForm,setInviteForm]=useState({email:""}),[qr,setQr]=useState(""),[invitationUrl,setInvitationUrl]=useState(""),[invitationBusy,setInvitationBusy]=useState(false),[confirmDialog,setConfirmDialog]=useState(null),[busy,setBusy]=useState(false);
 async function load(){try{const [e,i,r,w]=await Promise.all([api(`/events/${eventId}`),api(`/events/${eventId}/invitations`),api(`/events/${eventId}/roles`),api(`/events/${eventId}/waitlist`).catch(()=>({waitlist:[]}))]);setEvent(e.event);setInvites(i.invitations);setRoles(r.roles);setWaitlist(w.waitlist);}catch(err){setError(err.message)}}
 useEffect(()=>{load()},[eventId]);
 async function save(e){e.preventDefault();setError("");try{await api(`/events/${eventId}`,{method:"PATCH",body:JSON.stringify({title:event.title,description:event.description,capacity:event.capacity,location:event.location,status:event.status})});setMessage("Event updated.");}catch(err){setError(err.message)}}
 async function remove(){setBusy(true);try{await api(`/events/${eventId}`,{method:"DELETE"});setConfirmDialog(null);setMessage("Event deleted.");}catch(err){setError(err.message)}finally{setBusy(false)}}
 async function createInvite(e){e.preventDefault();if(invitationBusy)return;setInvitationBusy(true);setError("");try{const d=await api(`/events/${eventId}/invitations`,{method:"POST",body:JSON.stringify({email:inviteForm.email.trim()||undefined,days:7})});const url=d.url||`${window.location.origin}/invite/${eventId}?token=${d.token}`;setInvitationUrl(url);setQr(d.qrDataUrl||"");await navigator.clipboard?.writeText(url).catch(()=>{});setMessage("Invitation created. The secure link is ready to copy.");await load();}catch(err){setError(err.message)}finally{setInvitationBusy(false)}}
 async function addRole(e){e.preventDefault();try{await api(`/events/${eventId}/roles`,{method:"POST",body:JSON.stringify({identityId:Number(roleForm.identityId),role:roleForm.role})});setMessage("Role updated.");await load();}catch(err){setError(err.message)}}
 async function removeRole(identityId){setBusy(true);try{await api(`/events/${eventId}/roles/${identityId}`,{method:"DELETE"});setConfirmDialog(null);await load();}catch(err){setError(err.message)}finally{setBusy(false)}}
 async function revokeInvitation(invitationId){setBusy(true);try{await api(`/events/${eventId}/invitations/${invitationId}`,{method:"DELETE"});setConfirmDialog(null);setMessage("Invitation revoked.");await load();}catch(err){setError(err.message)}finally{setBusy(false)}}
 async function shareInvitation(){
  setError("");
  let url=invitationUrl;
  try{
   if(!url){
    const d=await api(`/events/${eventId}/invitations`,{method:"POST",body:JSON.stringify({days:7})});
    url=d.url||`${window.location.origin}/invite/${eventId}?token=${d.token}`;
    setInvitationUrl(url);
    setQr(d.qrDataUrl||"");
    await load();
   }
   const result=await shareText({title:event.title,text:`Join ${event.title} on Gather`,url});
   if(result==="shared")setMessage("Invitation shared.");
   else if(result==="copied")setMessage("Invitation link copied.");
   else if(result==="cancelled")setMessage("");
   else setError("Could not copy the invitation link.");
  }catch(err){setError(err.message)}
 }
 if(!event)return <Protected><Shell app><Loading/></Shell></Protected>;
 return <Protected><Shell app><section className="page"><Link className="back" to={`/events/${eventId}`}>← Event</Link><p className="eyebrow">Management</p><h1>{event.title}</h1><ErrorBox message={error}/><p className="success" role="status">{message}</p>
 <div className="manage-grid"><section><h2>Event details</h2><form onSubmit={save} className="stack"><label>Title<input maxLength="1200" value={event.title} onChange={e=>setEvent({...event,title:e.target.value})}/></label><label>Description<textarea value={event.description||""} onChange={e=>setEvent({...event,description:e.target.value})}/></label><label>Capacity<input type="number" min="1" value={event.capacity} onChange={e=>setEvent({...event,capacity:Number(e.target.value)})}/></label><label>Location<input value={event.location||""} onChange={e=>setEvent({...event,location:e.target.value})}/></label><label>Status<select value={event.status} onChange={e=>setEvent({...event,status:e.target.value})}><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="ongoing">Ongoing</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label><button className="button primary">Save changes</button></form></section>
 <section><h2>Invitations</h2><form onSubmit={createInvite} className="stack"><label>Recipient email <span className="muted">(optional)</span><input type="email" value={inviteForm.email} onChange={e=>setInviteForm({email:e.target.value})} placeholder="Leave blank for a share link"/></label><button className="button" disabled={invitationBusy}>{invitationBusy?"Creating…":"Create invitation"}</button></form><button type="button" className="button" onClick={shareInvitation}>Share link</button>{invites.length?invites.map(i=><div className="line-row" key={i.id}><span>{i.recipientEmail?.endsWith("@gather.invalid")?"Share link":i.recipientEmail||"Share link"}</span>{i.status==="pending"?<button type="button" className="link-button" onClick={()=>setConfirmDialog({kind:"revoke",invitationId:i.id,title:"Revoke this invitation?",description:"The existing link will stop working immediately."})}>Revoke</button>:<span>{i.status}</span>}</div>):<p className="muted">No invitations yet.</p>}</section>
 {qr&&<section><h2>Invitation QR</h2><img className="qr" src={qr} alt="Invitation QR code"/>{invitationUrl&&<><a className="invitation-url" href={invitationUrl} target="_blank" rel="noopener noreferrer">{invitationUrl}</a><button type="button" className="button" onClick={async()=>{const copied=await copyText(invitationUrl);setMessage(copied?"Invitation link copied.":"Could not copy the invitation link.");}}>Copy link</button></>}</section>}
 <section><h2>Waitlist</h2>{waitlist.length?waitlist.map(person=><div className="line-row" key={person.participationId}><span>{person.displayName||`Identity ${person.identityId}`}</span><span>Position {person.waitlistPosition}</span></div>):<p className="muted">No participants are waitlisted.</p>}</section>
 <section><h2>Co-hosts and moderators</h2> <form onSubmit={addRole} className="role-form"><input required type="number" placeholder="Identity ID" value={roleForm.identityId} onChange={e=>setRoleForm({...roleForm,identityId:e.target.value})}/><select value={roleForm.role} onChange={e=>setRoleForm({...roleForm,role:e.target.value})}><option value="co-host">Co-host</option><option value="moderator">Moderator</option></select><button className="button">Add</button></form>{roles.map(r=><div className="line-row" key={r.identityId}><span>{r.displayName||`Identity ${r.identityId}`}</span><button className="link-button" onClick={()=>setConfirmDialog({kind:"role",identityId:r.identityId,title:"Remove event role?",description:"This person will lose event management permissions."})}>Remove</button></div>)}</section>
 </div><button className="button danger" onClick={()=>setConfirmDialog({kind:"delete",title:"Delete this event?",description:"The event will be soft-deleted. Its records remain available for history."})}>Delete event</button>
 <ConfirmDialog open={Boolean(confirmDialog)} title={confirmDialog?.title} description={confirmDialog?.description} confirmLabel={confirmDialog?.kind==="delete"?"Delete event":confirmDialog?.kind==="revoke"?"Revoke invitation":"Remove role"} danger busy={busy} onCancel={()=>setConfirmDialog(null)} onConfirm={()=>{if(confirmDialog?.kind==="delete")remove();else if(confirmDialog?.kind==="revoke")revokeInvitation(confirmDialog.invitationId);else if(confirmDialog?.kind==="role")removeRole(confirmDialog.identityId);}}/>
 </section></Shell></Protected>;
}

function Profile(){
 const [profile,setProfile]=useState({displayName:"",occupation:"",bio:"",location:"",avatarUrl:""});
 const [skills,setSkills]=useState([]),[skillText,setSkillText]=useState(""),[links,setLinks]=useState([]),[error,setError]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>{Promise.all([api("/auth/me"),api("/profile/skills"),api("/profile/social-links")]).then(([m,s,l])=>{setProfile({displayName:m.user.displayName||"",occupation:m.user.occupation||"",bio:m.user.bio||"",location:m.user.location||"",avatarUrl:m.user.avatarUrl||""});setSkills(s.skills.map(x=>x.name));setLinks(l.socialLinks.map(x=>({platform:x.platform,url:x.url})))}).catch(e=>setError(e.message));},[]);
 async function save(e){e.preventDefault();setError("");setMessage("");try{await api("/profile",{method:"PATCH",body:JSON.stringify(profile)});await api("/profile/skills",{method:"PUT",body:JSON.stringify({skills})});await api("/profile/social-links",{method:"PUT",body:JSON.stringify({socialLinks:links})});setMessage("Profile saved.");}catch(err){setError(err.message)}}
 function addSkill(e){e.preventDefault();const value=skillText.trim();if(value&&!skills.includes(value))setSkills([...skills,value]);setSkillText("")}
 function updateLink(i,key,value){setLinks(links.map((link,n)=>n===i?{...link,[key]:value}:link))}
 return <Protected><Shell app><section className="page profile-layout"><div><p className="eyebrow">Profile</p><h1>Global profile</h1><p className="lede">This is your default across Gather. Event-specific changes are kept separate.</p></div>
 <form onSubmit={save} className="profile-form"><div className="field-row"><label>Display name<input required value={profile.displayName} onChange={e=>setProfile({...profile,displayName:e.target.value})}/></label><label>Occupation<input value={profile.occupation} onChange={e=>setProfile({...profile,occupation:e.target.value})}/></label></div>
 <label>Biography<textarea value={profile.bio} onChange={e=>setProfile({...profile,bio:e.target.value})}/></label><div className="field-row"><label>Location<input value={profile.location} onChange={e=>setProfile({...profile,location:e.target.value})}/></label><label>Avatar URL<input type="url" value={profile.avatarUrl} onChange={e=>setProfile({...profile,avatarUrl:e.target.value})}/></label></div>
 <fieldset><legend>Skills</legend><div className="chip-list">{skills.map(skill=><button type="button" className="chip" key={skill} onClick={()=>setSkills(skills.filter(s=>s!==skill))}>{skill} ×</button>)}</div><div className="inline-form"><input value={skillText} onChange={e=>setSkillText(e.target.value)} placeholder="Add a skill"/><button type="button" className="button" onClick={addSkill}>Add</button></div></fieldset>
 <fieldset><legend>Social links</legend>{links.map((link,i)=><div className="field-row" key={i}><label>Platform<input value={link.platform} onChange={e=>updateLink(i,"platform",e.target.value)}/></label><label>URL<input type="url" value={link.url} onChange={e=>updateLink(i,"url",e.target.value)}/></label><button type="button" className="link-button" onClick={()=>setLinks(links.filter((_,n)=>n!==i))}>Remove</button></div>)}<button type="button" className="button" onClick={()=>setLinks([...links,{platform:"",url:""}])}>Add social link</button></fieldset>
 <ErrorBox message={error}/><p className="success" role="status">{message}</p><button className="button primary">Save profile</button></form></section></Shell></Protected>;
}

function EventProfile(){
 const {eventId}=useParams();const [data,setData]=useState(null),[message,setMessage]=useState(""),[error,setError]=useState("");
 useEffect(()=>{api(`/events/${eventId}/profile`).then(d=>setData(d.profile)).catch(e=>setError(e.message));},[eventId]);
 async function save(e){e.preventDefault();setError("");try{await api(`/events/${eventId}/profile`,{method:"PUT",body:JSON.stringify({profile:data.profile,hiddenSkillIds:data.skills.filter(s=>!s.isVisible).map(s=>s.profileSkillId||s.skillId||s.id),hiddenSocialLinkIds:data.socialLinks.filter(s=>!s.isVisible).map(s=>s.id)})});setMessage("Event profile saved.");}catch(err){setError(err.message)}}
 if(error&&!data)return <Protected><Shell app><ErrorBox message={error}/></Shell></Protected>;if(!data)return <Protected><Shell app><Loading/></Shell></Protected>;
 const profile=data.profile||{};
 return <Protected><Shell app><section className="page narrow"><Link className="back" to={`/events/${eventId}`}>← Event</Link><p className="eyebrow">Event-specific profile</p><h1>Your profile for this event</h1><p className="lede">Overrides apply only here.</p>
 <form onSubmit={save} className="stack"><div className="field-row"><label>Display name<div className="inline-form"><input value={profile.displayName??""} onChange={e=>setData({...data,profile:{...profile,displayName:e.target.value}})} placeholder="Use global default"/><button type="button" className="button" onClick={()=>setData({...data,profile:{...profile,displayName:null}})}>Inherit</button></div></label><label>Occupation<div className="inline-form"><input value={profile.occupation??""} onChange={e=>setData({...data,profile:{...profile,occupation:e.target.value}})} placeholder="Use global default"/><button type="button" className="button" onClick={()=>setData({...data,profile:{...profile,occupation:null}})}>Inherit</button></div></label></div><label>Biography<textarea value={profile.bio??""} onChange={e=>setData({...data,profile:{...profile,bio:e.target.value}})}/></label><div className="field-row"><label>Location<input value={profile.location??""} onChange={e=>setData({...data,profile:{...profile,location:e.target.value}})} placeholder="Use global default"/></label><label>Avatar URL<input type="url" maxLength="500" value={profile.avatarUrl??""} onChange={e=>setData({...data,profile:{...profile,avatarUrl:e.target.value}})} placeholder="Use global default"/></label></div>
 <fieldset><legend>Visible global skills</legend>{data.skills.map(skill=>{const skillKey=skill.profileSkillId||skill.skillId||skill.id;return <label className="check" key={skillKey}><input type="checkbox" checked={skill.isVisible!==false} onChange={e=>setData({...data,skills:data.skills.map(s=>(s.profileSkillId||s.skillId||s.id)===skillKey?{...s,isVisible:e.target.checked}:s)})}/>{skill.name}</label>})}</fieldset>
 <fieldset><legend>Visible global social links</legend>{data.socialLinks.map(link=><label className="check" key={link.id}><input type="checkbox" checked={link.isVisible!==false} onChange={e=>setData({...data,socialLinks:data.socialLinks.map(s=>s.id===link.id?{...s,isVisible:e.target.checked}:s)})}/>{link.platform}: {link.url}</label>)}</fieldset>
 <ErrorBox message={error}/><p className="success" role="status">{message}</p><button className="button primary">Save event profile</button></form></section></Shell></Protected>;
}

function AttendeeProfile(){
 const {eventId,identityId}=useParams();const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{api(`/events/${eventId}/participants/${identityId}/profile`).then(d=>setData(d.profile)).catch(e=>setError(e.message));},[eventId,identityId]);
 if(error)return <Shell><section className="page narrow"><ErrorBox message={error}/></section></Shell>;if(!data)return <Shell><Loading/></Shell>;
 return <Shell><section className="page narrow profile-view"><Link className="back" to={`/events/${eventId}`}>← Attendees</Link><p className="eyebrow">Attendee</p><h1>{data.profile?.displayName||"Gather member"}</h1><p className="lede">{data.profile?.occupation||"Attendee"}</p>{data.profile?.bio&&<p>{data.profile.bio}</p>}
 {!!data.skills.length&&<section><h2>Skills</h2><div className="chip-list">{data.skills.map(s=><span className="chip" key={s.id}>{s.name}</span>)}</div></section>}
 {!!data.socialLinks.length&&<section><h2>Links</h2>{data.socialLinks.map((link,i)=><a className="person-link" rel="noopener noreferrer" target="_blank" href={link.url} key={i}>{link.platform}</a>)}</section>}</section></Shell>;
}

function Invitation(){
 const {eventId}=useParams();const location=useLocation(),navigate=useNavigate(),auth=useAuth();
 const token=new URLSearchParams(location.search).get("token");
 const [preview,setPreview]=useState(null),[guestName,setGuestName]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{api(`/events/${eventId}${token?`?token=${encodeURIComponent(token)}`:""}`).then(d=>setPreview(d.event)).catch(e=>setError(e.message));if(token)api(`/events/${eventId}/invitations/validate?token=${encodeURIComponent(token)}`).catch(e=>setError(e.message));},[eventId,token]);
 async function guestJoin(e){e.preventDefault();setBusy(true);setError("");try{const d=await api(`/events/${eventId}/guest-session`,{method:"POST",body:JSON.stringify({displayName:guestName})});auth.setGuest(d.guest);const joined=await api(`/events/${eventId}/guest-join`,{method:"POST",body:JSON.stringify({invitationToken:token})});navigate(`/events/${eventId}`,{state:{joined:joined.status}});}catch(err){setError(err.message);}finally{setBusy(false)}}
 if(error&&!preview)return <Shell><section className="page narrow"><ErrorBox message={error}/></section></Shell>;if(!preview)return <Shell><Loading/></Shell>;
 return <Shell><section className="page narrow"><p className="eyebrow">Invitation</p><h1>{preview.title}</h1><p className="lede">{preview.description||"A Gather event."}</p><div className="details"><span>{preview.location||"Online"}</span><time>{new Date(preview.startsAt).toLocaleString()}</time></div>
 {auth.user?<Link className="button primary" to={`/events/${eventId}`}>Continue to event</Link>:<><div className="actions"><Link className="button primary" to="/login" state={{from:`/invite/${eventId}?token=${token||""}`}}>Sign in</Link><Link className="button" to="/register" state={{from:`/invite/${eventId}?token=${token||""}`}}>Create account</Link></div>
 <form onSubmit={guestJoin} className="guest-form"><h2>Continue as guest</h2><label>Display name<input required maxLength="100" value={guestName} onChange={e=>setGuestName(e.target.value)}/></label><ErrorBox message={error}/><button className="button" disabled={busy}>{busy?"Joining…":"Join as guest"}</button></form></>}
 </section></Shell>;
}

function Settings(){
 return <Protected><Shell app><section className="page narrow"><p className="eyebrow">Account</p><h1>Settings</h1><div className="settings-list"><Link to="/profile">Edit global profile</Link><button className="link-button" onClick={()=>window.location.reload()}>Refresh session</button></div></section></Shell></Protected>;
}

function NotFound(){
 return <Shell><section className="page narrow"><p className="eyebrow">404</p><h1>Page not found</h1><Link className="button" to="/">Return home</Link></section></Shell>;
}

function App(){
 return <BrowserRouter><AuthProvider><Routes>
 <Route path="/" element={<Landing/>}/><Route path="/events" element={<Events/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/>
 <Route path="/dashboard" element={<Protected><Dashboard/></Protected>}/><Route path="/events/create" element={<EventCreate/>}/><Route path="/events/:eventId" element={<EventDetail/>}/><Route path="/events/:eventId/manage" element={<EventManage/>}/><Route path="/events/:eventId/profile" element={<EventProfile/>}/><Route path="/events/:eventId/people/:identityId" element={<AttendeeProfile/>}/>
 <Route path="/profile" element={<Profile/>}/><Route path="/settings" element={<Settings/>}/><Route path="/invite/:eventId" element={<Invitation/>}/><Route path="*" element={<NotFound/>}/>
 </Routes></AuthProvider></BrowserRouter>;
}

const rootElement=document.getElementById("root");
if(!rootElement.__gatherRoot) rootElement.__gatherRoot=createRoot(rootElement);
rootElement.__gatherRoot.render(<App/>);
