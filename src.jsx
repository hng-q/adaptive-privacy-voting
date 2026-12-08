import {castAnonymous,castSecret,requestCredential} from './anonymous.js';
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const modes={public:'Công khai',anonymous:'Ẩn danh',secret:'Bỏ phiếu kín (thử nghiệm)'};
const stages=['Bản nháp','Đang mở','Đã đóng','Kiểm phiếu','Đã công bố'];
async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Yêu cầu thất bại');return data;
}
function Editor({e,students,submit}){
 const date=n=>new Date(n*1000).toISOString().slice(0,16);
 return <form onSubmit={ev=>{ev.preventDefault();const f=new FormData(ev.target);
 submit({action:e?'save':'create',address:e?.address,config:{title:f.get('title'),mode:e?.mode||f.get('mode'),names:f.get('names').split('\n').map(x=>x.trim()).filter(Boolean),roster:f.getAll('student'),from:Date.parse(f.get('from')+'Z')/1000,until:Date.parse(f.get('until')+'Z')/1000}})}}>
 <label>Tên cuộc bầu cử<input name="title" required readOnly={!!e} defaultValue={e?.title}/></label>
 <label>Chế độ<select name="mode" defaultValue={e?.mode} disabled={!!e}><option value="public">Công khai</option><option value="anonymous">Ẩn danh</option><option value="secret">Bỏ phiếu kín (thử nghiệm)</option></select></label>
 <label>Ứng viên · mỗi dòng một tên<textarea required name="names" defaultValue={e?.names.join('\n')}/></label>
 <fieldset><legend>Cử tri đủ điều kiện</legend>{students.map(n=><label className="inline" key={n}><input type="checkbox" name="student" value={n} defaultChecked={e?e.roster.includes(n):true}/>{n}</label>)}</fieldset>
 {['from','until'].map((k,i)=><label key={k}>{i?'Kết thúc':'Bắt đầu'} (UTC)<input required name={k} type="datetime-local" defaultValue={date(e?.[k]??(Date.now()/1000+i*86400))}/></label>)}
 <button>Lưu bản nháp</button></form>
}
function App(){
 const [data,set]=useState({elections:[]}),[msg,notice]=useState(''),[busy,lock]=useState(false),[selected,select]=useState(null);
 async function refresh(){set(await api('register'))}
 useEffect(()=>{refresh().catch(e=>notice(e.message))},[]);
 async function run(path,body){lock(true);notice('');try{const x=path==='secret'?await castSecret(e,body.choice):path==='anonymous'?await castAnonymous(e,body.choice):path==='issue'?(await requestCredential(e),{}):await api(path,body);if(path==='logout')Object.keys(sessionStorage).filter(k=>k.startsWith('credential:')).forEach(k=>sessionStorage.removeItem(k));await refresh();notice(x.hash?'Đã xác nhận tại khối '+x.block+' · '+x.hash:'Đã cập nhật');if(x.address)select(x.address)}catch(e){notice(e.message)}finally{lock(false)}}
 const submit=b=>run('action',b),e=data.elections.find(x=>x.address===selected);
 return <><header><div className="brand"><span className="logo">✓</span><div><strong>APVS<span className="brand-dot">.</span></strong><small>ADAPTIVE PRIVACY VOTING</small></div></div><span className="header-caption">Hệ thống bầu cử học đường</span><span className="network">◆ Blockchain voting</span></header><main>
 <nav><button className="nav-home" onClick={()=>select(null)}>Sổ bầu cử</button>{data.user?<><span className="account">● {data.user}</span><button disabled={busy} onClick={()=>run('logout',{})}>Đăng xuất</button></>:<button onClick={()=>select('login')}>Đăng nhập</button>}</nav>
 <p role="status">{busy?'Đang xử lý…':msg}</p><fieldset disabled={busy} className="surface">
 {selected==='login'&&!data.user?<><h1>Đăng nhập</h1><form onSubmit={ev=>{ev.preventDefault();run('login',Object.fromEntries(new FormData(ev.target)))}}><label>Tài khoản<input name="name" required autoComplete="username"/></label><label>Mật khẩu<input name="password" required type="password" autoComplete="current-password"/></label><button>Đăng nhập</button></form></>:selected==='new'&&data.user==='admin'?<><h1>Tạo cuộc bầu cử</h1><Editor students={data.students} submit={submit}/></>:e?<><small className="eyebrow">{stages[e.stage]} · {e.mode==='secret'?'Bỏ phiếu kín (thử nghiệm)':e.mode==='anonymous'?'Ẩn danh':'Công khai'}</small><h1>{e.title}</h1><p>{e.mode==='secret'?'Lá phiếu được mã hóa trên trình duyệt. Kết quả được công bố sau khi kiểm phiếu có chứng minh. Đơn vị giữ khóa có thể giải mã từng lá phiếu và xem kết quả sớm.':'Lựa chọn và số phiếu hiển thị ngay trên blockchain.'} {e.mode!=='public'?'Chữ ký mù tách lần cấp quyền khỏi lá phiếu. Giữ nguyên tab và phiên đăng nhập đến khi bỏ phiếu xong.':'Dịch vụ xác thực có thể liên kết tài khoản với lá phiếu.'}</p>
 <div className="timeline">{stages.map((stage,i)=><span key={stage} className={i<=e.stage?"done":""}>{i+1}. {stage}</span>)}</div><p className="date-range">{new Date(e.from*1000).toLocaleString()} — {new Date(e.until*1000).toLocaleString()}</p>
 {e.stage===0&&<p role="note">Cuộc bầu cử đang là bản nháp. Quản trị viên cần mở bầu cử để sinh viên chọn ứng viên.</p>}
 {e.stage>1&&<p role="note">Cuộc bầu cử đã kết thúc nhận phiếu.</p>}
 {e.stage===1&&!data.user&&<p role="note">Đăng nhập tài khoản sinh viên để bỏ phiếu.</p>}
 {e.stage===1&&data.user&&data.user!=='admin'&&!e.eligible&&<p role="note">Tài khoản này chưa nằm trong danh sách cử tri của cuộc bầu cử.</p>}
 <h2>{e.stage===4?'Kết quả chính thức':'Số phiếu hiện tại'}</h2>
  {e.mode!=='public'&&e.eligible&&e.stage===1&&<button onClick={()=>run('issue',{})}>Nhận chứng thư ẩn danh</button>}
 <form onSubmit={ev=>{ev.preventDefault();const choice=Number(new FormData(ev.target).get('choice'));if(e.mode==='secret')return run('secret',{choice});if(e.mode==='anonymous')return run('anonymous',{choice});submit({action:'vote',address:e.address,choice:Number(new FormData(ev.target).get('choice'))})}}>
 {e.names.map((name,i)=><label className="row" key={i}>{e.eligible&&e.stage===1&&<input type="radio" name="choice" value={i} required/>}<span className="candidate-avatar">{String(i+1).padStart(2,"0")}</span><span className="candidate-name">{name}{e.totals[i]!==null&&<span className="result-track"><span style={{width:`${100*Number(e.totals[i])/(e.totals.reduce((a,b)=>a+Number(b||0),0)||1)}%`}}/></span>}</span><b>{e.totals[i]===null?'Đang giữ kín':e.totals[i]+' phiếu'}</b></label>)}{e.eligible&&e.stage===1&&<button>Xác nhận bỏ phiếu</button>}</form>
 {data.user==='admin'&&<section>{e.stage===0&&<details><summary>Sửa ứng viên, cử tri và thời gian</summary><Editor e={e} students={data.students} submit={submit}/></details>}{e.stage<4&&<button onClick={()=>submit({action:e.stage===0?'activate':'advance',address:e.address,expectedStage:e.stage})}>{['Mở bầu cử','Đóng bầu cử','Bắt đầu kiểm phiếu','Công bố kết quả'][e.stage]}</button>}</section>}
 <h2>Nhật ký blockchain</h2><code>{e.address}</code>{e.records.length===0&&<p>Chưa có sự kiện bỏ phiếu hoặc chuyển trạng thái.</p>}{e.records.map(r=><article key={r.hash}><strong>{r.event==='EncryptedBallot'?'Lá phiếu đã mã hóa':r.event==='Ballot'?e.names[r.value]:stages[r.value]}</strong> · Khối {r.block}<code>{r.hash}</code></article>)}<button onClick={()=>refresh().catch(err=>notice(err.message))}>Cập nhật nhật ký</button></>:<><div className="hero"><small>APVS / ELECTION PORTAL</small><h1>Sổ bầu cử</h1><p>Tra cứu cuộc bầu cử, kết quả và giao dịch xác nhận.</p><div className="hero-tags"><span>◆ Blockchain</span><span>◈ Quyền riêng tư linh hoạt</span></div></div><div className="stats">{[["Tổng cuộc bầu cử",data.elections.length],["Đang mở",data.elections.filter(x=>x.stage===1).length],["Đã công bố",data.elections.filter(x=>x.stage===4).length]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div><h2>Danh sách cuộc bầu cử</h2>{data.user==='admin'&&<button onClick={()=>select('new')}>Tạo cuộc bầu cử</button>}<div className="entries">{!data.elections.length&&<p className="empty">Chưa có cuộc bầu cử nào.</p>}{data.elections.map(x=><button className="entry" key={x.address} onClick={()=>select(x.address)}><small className={"stage stage-"+x.stage}>{stages[x.stage]}{x.eligible?' · Bạn có quyền bỏ phiếu':''}</small><strong>{x.title}</strong><span className="mode">{modes[x.mode]}</span><span className="entry-footer">{x.names.length} ứng viên <span>→</span></span></button>)}</div></>}
 </fieldset></main></>
}
createRoot(document.getElementById('root')).render(<App/>);
