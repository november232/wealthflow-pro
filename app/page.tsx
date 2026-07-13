"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type AssetType = "VND" | "USD" | "BTC" | "ETH" | "SOL" | "BNB" | "OTHER";
type Asset = { id: string; name: string; type: AssetType; amount: number; manualPrice?: number };
type Goal = { id: string; name: string; target: number; saved: number; deadline: string };
type Task = { id: string; text: string; done: boolean; priority: "Thấp" | "Vừa" | "Cao" };
type Rates = { USD: number; BTC: number; ETH: number; SOL: number; BNB: number };

const defaultRates: Rates = { USD: 26000, BTC: 60000, ETH: 3000, SOL: 140, BNB: 600 };
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
const vnd = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n || 0);
const usd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n || 0);
const num = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 8 }).format(n || 0);

export default function Home() {
  const [view, setView] = useState("overview");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [rates, setRates] = useState<Rates>(defaultRates);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Đang tải thị trường…");
  const [updatedAt, setUpdatedAt] = useState("");
  const [assetModal, setAssetModal] = useState(false);
  const [goalModal, setGoalModal] = useState(false);

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("wealthflow-v1") || "{}");
      setAssets(data.assets || []); setGoals(data.goals || []); setTasks(data.tasks || []);
      setRates({ ...defaultRates, ...(data.rates || {}) }); setUpdatedAt(data.updatedAt || "");
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("wealthflow-v1", JSON.stringify({ assets, goals, tasks, rates, updatedAt }));
  }, [assets, goals, tasks, rates, updatedAt, ready]);

  async function refreshRates() {
    setStatus("Đang cập nhật…");
    try {
      const [fxRes, coinRes] = await Promise.all([
        fetch("https://api.frankfurter.dev/v2/rate/USD/VND", { cache: "no-store" }),
        fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin&vs_currencies=usd", { cache: "no-store" }),
      ]);
      if (!fxRes.ok || !coinRes.ok) throw new Error();
      const fx = await fxRes.json(); const coin = await coinRes.json();
      setRates({ USD: +fx.rate || rates.USD, BTC: +coin.bitcoin.usd, ETH: +coin.ethereum.usd, SOL: +coin.solana.usd, BNB: +coin.binancecoin.usd });
      setUpdatedAt(new Date().toISOString()); setStatus("Giá thị trường mới nhất");
    } catch { setStatus("Đang dùng giá đã lưu"); }
  }

  useEffect(() => { if (!ready) return; refreshRates(); const t = setInterval(refreshRates, 300000); return () => clearInterval(t); }, [ready]);

  function assetValue(a: Asset) {
    if (a.type === "VND") return a.amount;
    if (a.type === "OTHER") return a.amount * (a.manualPrice || 0);
    return a.amount * rates[a.type] * rates.USD;
  }

  const total = useMemo(() => assets.reduce((s, a) => s + assetValue(a), 0), [assets, rates]);
  const crypto = useMemo(() => assets.filter(a => ["BTC","ETH","SOL","BNB"].includes(a.type)).reduce((s,a)=>s+assetValue(a),0), [assets, rates]);
  const allocation = useMemo(() => {
    const map: Record<string, number> = {}; assets.forEach(a => map[a.type] = (map[a.type] || 0) + assetValue(a));
    return Object.entries(map).sort((a,b)=>b[1]-a[1]);
  }, [assets, rates]);
  const pie = useMemo(() => {
    const colors=["#7b8cff","#35d3a7","#f6bd55","#ff7185","#4db5ff","#a879ff"]; let start=0;
    const parts=allocation.map(([,v],i)=>{const size=total?v/total*100:0;const p=`${colors[i%colors.length]} ${start}% ${start+size}%`;start+=size;return p});
    return parts.length?`conic-gradient(${parts.join(",")})`:"conic-gradient(#26344a 0 100%)";
  }, [allocation,total]);

  function addAsset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f=new FormData(e.currentTarget);
    setAssets(x=>[...x,{id:uid(),name:String(f.get("name")),type:String(f.get("type")) as AssetType,amount:+String(f.get("amount")),manualPrice:+String(f.get("manualPrice")||0)}]);
    e.currentTarget.reset(); setAssetModal(false);
  }
  function addGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f=new FormData(e.currentTarget);
    setGoals(x=>[...x,{id:uid(),name:String(f.get("name")),target:+String(f.get("target")),saved:+String(f.get("saved")||0),deadline:String(f.get("deadline")||"")}]);
    e.currentTarget.reset(); setGoalModal(false);
  }
  function addTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f=new FormData(e.currentTarget);
    setTasks(x=>[...x,{id:uid(),text:String(f.get("text")),priority:String(f.get("priority")) as Task["priority"],done:false}]); e.currentTarget.reset();
  }

  const titles: Record<string,string>={overview:"Tổng quan tài chính",assets:"Danh mục tài sản",goals:"Mục tiêu tài chính",tasks:"Kế hoạch hành động"};
  const nav=[["overview","⌂","Tổng quan"],["assets","◇","Tài sản"],["goals","◎","Mục tiêu"],["tasks","✓","Kế hoạch"]];

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><span>W</span><div><strong>WealthFlow</strong><small>Personal Finance OS</small></div></div>
      <nav>{nav.map(([id,icon,label])=><button key={id} className={view===id?"active":""} onClick={()=>setView(id)}><i>{icon}</i>{label}</button>)}</nav>
      <div className="save"><i></i><strong>Lưu trên thiết bị</strong><small>Tự động lưu sau mỗi thay đổi.</small></div>
    </aside>
    <main>
      <header><div><small>{new Date().toLocaleDateString("vi-VN",{weekday:"long",day:"2-digit",month:"long",year:"numeric"})}</small><h1>{titles[view]}</h1></div><div className="actions"><span className="market"><i></i>{status}</span><button className="primary" onClick={()=>setAssetModal(true)}>＋ Thêm tài sản</button></div></header>
      <div className="content">
        {view==="overview"&&<>
          <section className="heroGrid"><article className="hero"><div className="heroHead"><div><label>TỔNG GIÁ TRỊ RÒNG</label><h2>{vnd(total)}</h2><p>≈ {usd(total/rates.USD)}</p></div><span className="live">● Live portfolio</span></div><div className="heroStats"><div><small>Tiền pháp định</small><strong>{vnd(total-crypto)}</strong></div><div><small>Crypto</small><strong>{vnd(crypto)}</strong></div><div><small>Cập nhật</small><strong>{updatedAt?new Date(updatedAt).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}):"--:--"}</strong></div></div></article>
          <article className="panel"><div className="panelTitle"><div><label>THỊ TRƯỜNG</label><h3>Giá hiện tại</h3></div><button className="ghost" onClick={refreshRates}>↻ Làm mới</button></div>{(["USD","BTC","ETH","SOL","BNB"] as const).map(s=><div className="ticker" key={s}><span>{s==="USD"?"$":s[0]}</span><div><strong>{s==="USD"?"USD / VND":s}</strong><small>{s==="USD"?"Tỷ giá tham chiếu":"Giá theo USD"}</small></div><b>{s==="USD"?vnd(rates.USD):usd(rates[s])}</b></div>)}</article></section>
          <section className="metrics"><article><small>Tài sản đang theo dõi</small><strong>{assets.length}</strong><span>khoản trong danh mục</span></article><article><small>Mục tiêu đang chạy</small><strong>{goals.length}</strong><span>{goals.filter(g=>g.saved>=g.target).length} đã hoàn thành</span></article><article><small>Việc chưa hoàn thành</small><strong>{tasks.filter(t=>!t.done).length}</strong><span>{tasks.filter(t=>t.done).length} việc đã xong</span></article><article><small>Tỷ trọng crypto</small><strong>{total?(crypto/total*100).toFixed(1):0}%</strong><span>trên tổng tài sản</span></article></section>
          <section className="dashGrid"><article className="panel"><div className="panelTitle"><div><label>PHÂN BỔ</label><h3>Cơ cấu tài sản</h3></div></div><div className="allocation"><div className="donut" style={{background:pie}}><div><strong>{assets.length}</strong><small>tài sản</small></div></div><div className="legend">{allocation.length?allocation.map(([t,v],i)=><div key={t}><i style={{background:["#7b8cff","#35d3a7","#f6bd55","#ff7185","#4db5ff","#a879ff"][i%6]}}></i><span>{t}</span><strong>{total?(v/total*100).toFixed(1):0}%</strong></div>):<p className="empty">Chưa có dữ liệu phân bổ.</p>}</div></div></article>
          <article className="panel"><div className="panelTitle"><div><label>DANH MỤC</label><h3>Tài sản lớn nhất</h3></div><button className="ghost" onClick={()=>setView("assets")}>Xem tất cả →</button></div><div className="compactList">{[...assets].sort((a,b)=>assetValue(b)-assetValue(a)).slice(0,5).map(a=><div className="compact" key={a.id}><span>{a.type[0]}</span><div><strong>{a.name}</strong><small>{a.type} · {num(a.amount)}</small></div><b>{vnd(assetValue(a))}</b></div>)}{!assets.length&&<p className="empty">Thêm tài sản đầu tiên để bắt đầu.</p>}</div></article></section>
        </>}
        {view==="assets"&&<section className="panel pagePanel"><div className="panelTitle"><div><label>DANH MỤC</label><h3>Tất cả tài sản</h3></div><button className="primary" onClick={()=>setAssetModal(true)}>＋ Thêm tài sản</button></div><div className="tableWrap"><table><thead><tr><th>Tài sản</th><th>Loại</th><th>Số lượng</th><th>Giá trị hiện tại</th><th>Tỷ trọng</th><th></th></tr></thead><tbody>{assets.map(a=><tr key={a.id}><td><strong>{a.name}</strong></td><td><span className="tag">{a.type}</span></td><td>{num(a.amount)}</td><td>{vnd(assetValue(a))}</td><td>{total?(assetValue(a)/total*100).toFixed(1):0}%</td><td><button className="delete" onClick={()=>setAssets(x=>x.filter(y=>y.id!==a.id))}>Xóa</button></td></tr>)}</tbody></table>{!assets.length&&<p className="empty">Danh mục hiện đang trống.</p>}</div></section>}
        {view==="goals"&&<><div className="toolbar"><p>Theo dõi từng bước tiến tới mục tiêu tài chính.</p><button className="primary" onClick={()=>setGoalModal(true)}>＋ Tạo mục tiêu</button></div><section className="goalGrid">{goals.map(g=>{const p=Math.min(100,g.saved/g.target*100);return <article className="goalCard" key={g.id}><span className="goalIcon">◎</span><h3>{g.name}</h3><div className="goalMeta"><span>{vnd(g.saved)} / {vnd(g.target)}</span><strong>{p.toFixed(0)}%</strong></div><div className="progress"><i style={{width:`${p}%`}}></i></div><div className="goalMeta"><span>{g.deadline?new Date(g.deadline+"T00:00").toLocaleDateString("vi-VN"):"Không giới hạn"}</span><span>Còn {vnd(Math.max(0,g.target-g.saved))}</span></div><div className="goalButtons"><button onClick={()=>{const n=Number(prompt("Nhập số tiền muốn nạp thêm (VND):","1000000"));if(n)setGoals(x=>x.map(y=>y.id===g.id?{...y,saved:Math.min(y.target,y.saved+n)}:y))}}>＋ Nạp tiền</button><button className="delete" onClick={()=>setGoals(x=>x.filter(y=>y.id!==g.id))}>Xóa</button></div></article>})}{!goals.length&&<p className="empty wide">Chưa có mục tiêu. Hãy tạo mục tiêu đầu tiên.</p>}</section></>}
        {view==="tasks"&&<section className="taskGrid"><article className="panel"><div className="panelTitle"><div><label>KẾ HOẠCH</label><h3>Thêm việc cần làm</h3></div></div><form className="form" onSubmit={addTask}><label>Nội dung<input required name="text" placeholder="Ví dụ: Chuyển tiền vào quỹ tiết kiệm"/></label><label>Mức ưu tiên<select name="priority"><option>Vừa</option><option>Cao</option><option>Thấp</option></select></label><button className="primary">Thêm vào kế hoạch</button></form></article><article className="panel"><div className="panelTitle"><div><label>DANH SÁCH</label><h3>Việc cần làm</h3></div></div><div className="taskList">{tasks.map(t=><div className="task" key={t.id}><input type="checkbox" checked={t.done} onChange={()=>setTasks(x=>x.map(y=>y.id===t.id?{...y,done:!y.done}:y))}/><div><strong className={t.done?"done":""}>{t.text}</strong><small>Ưu tiên {t.priority}</small></div><button className="delete" onClick={()=>setTasks(x=>x.filter(y=>y.id!==t.id))}>Xóa</button></div>)}{!tasks.length&&<p className="empty">Chưa có công việc nào.</p>}</div></article></section>}
      </div>
    </main>
    {assetModal&&<div className="modal" onMouseDown={e=>e.target===e.currentTarget&&setAssetModal(false)}><form className="modalCard form" onSubmit={addAsset}><div className="modalTitle"><div><label>TÀI SẢN MỚI</label><h3>Thêm vào danh mục</h3></div><button type="button" onClick={()=>setAssetModal(false)}>×</button></div><label>Tên tài sản<input name="name" required placeholder="Ví dụ: Tiền mặt, Bitcoin"/></label><div className="formRow"><label>Loại<select name="type"><option>VND</option><option>USD</option><option>BTC</option><option>ETH</option><option>SOL</option><option>BNB</option><option>OTHER</option></select></label><label>Số lượng<input name="amount" type="number" step="any" min="0" required/></label></div><label>Giá mỗi đơn vị (VND, chỉ dùng cho OTHER)<input name="manualPrice" type="number" step="any" min="0"/></label><button className="primary">Lưu tài sản</button></form></div>}
    {goalModal&&<div className="modal" onMouseDown={e=>e.target===e.currentTarget&&setGoalModal(false)}><form className="modalCard form" onSubmit={addGoal}><div className="modalTitle"><div><label>MỤC TIÊU MỚI</label><h3>Tạo mục tiêu tài chính</h3></div><button type="button" onClick={()=>setGoalModal(false)}>×</button></div><label>Tên mục tiêu<input name="name" required placeholder="Ví dụ: Quỹ khẩn cấp"/></label><div className="formRow"><label>Mục tiêu (VND)<input name="target" type="number" min="1" required/></label><label>Đã tiết kiệm<input name="saved" type="number" min="0" defaultValue="0"/></label></div><label>Hạn hoàn thành<input name="deadline" type="date"/></label><button className="primary">Tạo mục tiêu</button></form></div>}
  </div>;
}
