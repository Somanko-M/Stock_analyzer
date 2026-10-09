// import { useEffect, useState } from 'react';
// import { api } from './api.js';

// const fallbackStocks = [
//   { ticker: 'RELIANCE', name: 'Reliance Industries', price: '₹1,496.40', change: '+1.34%', tone: 'up', state: 'Trend building', score: 'High', volatility: 'Medium', alert: 'MACD crossover condition detected' },
//   { ticker: 'TCS', name: 'Tata Consultancy Services', price: '₹3,214.80', change: '+0.62%', tone: 'up', state: 'Steady trend', score: 'Medium', volatility: 'Low', alert: 'Price remains above 20-day average' },
//   { ticker: 'HDFCBANK', name: 'HDFC Bank', price: '₹956.15', change: '−0.41%', tone: 'down', state: 'Range-bound', score: 'Medium', volatility: 'Low', alert: 'Volume near recent average' },
//   { ticker: 'INFY', name: 'Infosys', price: '₹1,427.20', change: '+2.08%', tone: 'up', state: 'Momentum improving', score: 'High', volatility: 'Medium', alert: 'Unusual volume detected' },
//   { ticker: 'ICICIBANK', name: 'ICICI Bank', price: '₹1,388.30', change: '+0.27%', tone: 'up', state: 'Steady trend', score: 'Medium', volatility: 'Medium', alert: 'RSI is in the neutral range' },
//   { ticker: 'ITC', name: 'ITC', price: '₹416.70', change: '−0.19%', tone: 'down', state: 'Cooling off', score: 'Low', volatility: 'Low', alert: 'RSI entered oversold range' },
// ];

// // Reassigned with API data once it becomes available. Fallback fixtures keep the
// // first paint usable when the local API is not running.
// let stocks = fallbackStocks;
// async function loadLivePrices() {
//   let list;
//   try {
//     list = await api.getQuotes(stocks.map((s) => s.ticker));
//   } catch {
//     return false;
//   }
//   let any = false;
//   stocks = stocks.map((s) => {
//     const hit = list.find((r) => r.ticker === s.ticker);
//     if (!hit || typeof hit.price !== 'number' || typeof hit.changePercent !== 'number') return s;
//     any = true;
//     return {
//       ...s,
//       price: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(hit.price),
//       change: `${hit.changePercent >= 0 ? '+' : '−'}${Math.abs(hit.changePercent).toFixed(2)}%`,
//       tone: hit.changePercent >= 0 ? 'up' : 'down',
//     };
//   });
//   return any;
// }

// const Icon = ({ name, size = 18 }) => {
//   const paths = {
//     grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
//     search: 'm21 21-4.2-4.2M10.8 18a7.2 7.2 0 1 0 0-14.4 7.2 7.2 0 0 0 0 14.4Z',
//     bookmark: 'M6 3.8A1.8 1.8 0 0 1 7.8 2h8.4A1.8 1.8 0 0 1 18 3.8V22l-6-3.5L6 22V3.8Z',
//     user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
//     arrow: 'M5 12h14m-6-6 6 6-6 6',
//     chevron: 'm7 10 5 5 5-5',
//     check: 'm5 12 4.2 4.2L19 6.5',
//     plus: 'M12 5v14M5 12h14',
//     bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 22h4',
//     close: 'M6 6l12 12M18 6 6 18',
//     info: 'M12 17v-5m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
//   };
//   return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
// };

// function PriceChart({ large = false }) {
//   const points = large ? '0,178 18,168 35,172 52,154 70,162 88,141 105,148 122,119 140,130 158,112 175,121 193,101 210,110 227,86 245,96 263,70 280,77 298,50 315,63 333,35 350,42' : '0,106 18,101 36,104 54,92 72,96 90,83 108,88 126,67 144,73 162,54 180,63 198,40 216,45 234,27 252,35 270,15 288,23';
//   return <svg className="price-chart" viewBox={large ? '0 0 350 200' : '0 0 288 120'} preserveAspectRatio="none" aria-label="Illustrative price chart">
//     <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#2a8b68" stopOpacity=".19"/><stop offset="1" stopColor="#2a8b68" stopOpacity="0"/></linearGradient></defs>
//     <line x1="0" x2="100%" y1={large ? '50' : '30'} y2={large ? '50' : '30'} className="grid-line"/><line x1="0" x2="100%" y1={large ? '110' : '65'} y2={large ? '110' : '65'} className="grid-line"/><line x1="0" x2="100%" y1={large ? '170' : '100'} y2={large ? '170' : '100'} className="grid-line"/>
//     <polyline points={`${points} ${large ? '350,200 0,200' : '288,120 0,120'}`} fill="url(#fill)" stroke="none"/><polyline points={points} fill="none" stroke="#25815f" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/>
//   </svg>;
// }

// function Brand() { return <div className="brand"><span className="brand-mark">m</span><span>market lens</span></div>; }

// function Disclaimer() { return <div className="disclaimer"><Icon name="info" size={16}/><span>This platform provides research and analytical information only. It is not investment advice.</span></div>; }

// function Landing({ begin }) { return <main className="landing"><nav><Brand/><button className="text-button" onClick={begin}>Log in <Icon name="arrow" size={15}/></button></nav><section className="landing-hero"><div className="eyebrow">NSE market research, made human</div><h1>Start understanding<br/>the market, <em>one signal</em><br/>at a time.</h1><p>Simple, calm research tools for people learning how to read market data. No tips. No noise. Just context.</p><button className="primary-button" onClick={begin}>Explore your market <Icon name="arrow"/></button><small>Research tools only. Never investment advice.</small></section><div className="landing-art"><div className="floating-card fc-one"><span>Market condition</span><strong>Trend building</strong><i className="positive">● Stable</i></div><div className="floating-card fc-two"><span>Setup quality</span><strong>High historical similarity</strong><div className="meter"><b/></div></div><div className="orbit"/><div className="orb orb-a"/><div className="orb orb-b"/></div></main>; }

// function Auth({ onContinue }) { const [mode, setMode] = useState('signup'); return <main className="auth-page"><div className="auth-aside"><Brand/><div><div className="eyebrow">A quieter way to learn</div><h1>Market research<br/>with <em>context.</em></h1><p>Follow a small set of stocks and see what the numbers are saying in plain language.</p></div><Disclaimer/></div><section className="auth-card"><Brand/><div className="auth-tabs"><button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button><button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Log in</button></div><h2>{mode === 'signup' ? 'Make research personal.' : 'Welcome back.'}</h2><p className="muted">{mode === 'signup' ? 'Start by building a watchlist around the stocks you care about.' : 'Continue with your research dashboard.'}</p><label>Email address<input placeholder="you@example.com" type="email" /></label><label>Password<input placeholder="••••••••" type="password" /></label>{mode === 'signup' && <label className="check-line"><input type="checkbox" defaultChecked/> I understand this is a research tool, not financial advice.</label>}<button className="primary-button full" onClick={onContinue}>{mode === 'signup' ? 'Create placeholder account' : 'Log in'} <Icon name="arrow"/></button><p className="placeholder-note">Placeholder authentication for this prototype</p></section></main>; }

// function Onboarding({ done }) { const [selected, setSelected] = useState(['RELIANCE', 'TCS', 'HDFCBANK']); const toggle = (ticker) => setSelected(s => s.includes(ticker) ? s.filter(x => x !== ticker) : [...s, ticker]); return <main className="onboarding"><header><Brand/><span className="step-count">Step 1 of 1</span></header><section><div className="eyebrow">Set up your research space</div><h1>Which stocks would you<br/>like to follow?</h1><p>Choose a few familiar names to begin. You can change these anytime.</p><div className="stock-picks">{stocks.map(stock => <button key={stock.ticker} className={selected.includes(stock.ticker) ? 'stock-pick selected' : 'stock-pick'} onClick={() => toggle(stock.ticker)}><span className="stock-avatar">{stock.ticker.slice(0, 1)}</span><span><strong>{stock.ticker}</strong><small>{stock.name}</small></span>{selected.includes(stock.ticker) && <span className="picked"><Icon name="check" size={15}/></span>}</button>)}</div><button className="primary-button" onClick={done} disabled={!selected.length}>Continue with {selected.length} stock{selected.length !== 1 ? 's' : ''} <Icon name="arrow"/></button><Disclaimer/></section></main>; }

// function Sidebar({ page, setPage, watchlistCount }) { const items = [['dashboard', 'grid', 'Overview'], ['watchlist', 'bookmark', `Watchlist · ${watchlistCount}`], ['profile', 'user', 'Profile']]; return <aside className="sidebar"><Brand/><div className="side-label">YOUR SPACE</div><div className="side-nav">{items.map(([id, icon, label]) => <button className={page === id ? 'selected' : ''} key={id} onClick={() => setPage(id)}><Icon name={icon}/>{label}</button>)}</div><div className="sidebar-bottom"><div className="beginner-card"><span>NEW TO INVESTING?</span><strong>Learn the words we use</strong><p>Plain-English explanations, always.</p><button>Open glossary <Icon name="arrow" size={14}/></button></div><div className="profile-mini"><div className="avatar">AS</div><span><strong>Arjun Sharma</strong><small>Researcher</small></span><Icon name="chevron" size={16}/></div></div></aside>; }

// function Topbar({ title, subtitle }) { return <header className="topbar"><div><div className="mobile-brand"><Brand/></div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="top-actions"><button className="icon-button"><Icon name="bell"/></button><button className="avatar">AS</button></div></header>; }

// const Pill = ({ children, tone = 'neutral' }) => <span className={`pill ${tone}`}>{children}</span>;

// function Dashboard({ chooseStock, openWatchlist }) { const [active, setActive] = useState('RELIANCE'); const stock = stocks.find(s => s.ticker === active); return <div className="content"><Topbar title="Good evening, Arjun." subtitle="Here’s a calm view of the stocks you follow."/><Disclaimer/><section className="market-status"><span className="status-dot"/> Market closed <span>•</span> Last updated 30 Aug, 3:30 PM IST <button>How does this work? <Icon name="arrow" size={14}/></button></section><section className="dashboard-grid"><article className="hero-card"><div className="card-top"><div><span className="section-kicker">YOUR FOCUS</span><div className="stock-select"><select value={active} onChange={e => setActive(e.target.value)}>{stocks.slice(0, 4).map(s => <option key={s.ticker}>{s.ticker}</option>)}</select><span>{stock.name}</span></div></div><button className="more-button">•••</button></div><div className="price-line"><strong>{stock.price}</strong><Pill tone={stock.tone}>{stock.change} today</Pill></div><div className="chart-wrap"><PriceChart/><div className="chart-axis"><span>Aug 4</span><span>Aug 11</span><span>Aug 18</span><span>Aug 25</span><span>Aug 30</span></div></div><button className="text-button card-link" onClick={() => chooseStock(stock.ticker)}>View full analysis <Icon name="arrow" size={15}/></button></article><article className="insight-card"><span className="section-kicker">TODAY’S RESEARCH INSIGHT</span><div className="insight-symbol">✦</div><h2>The trend is<br/><em>building gradually.</em></h2><p>Price is holding above its recent average while momentum is improving. This describes current conditions—not a prediction.</p><button className="soft-button" onClick={() => chooseStock(active)}>See what this means <Icon name="arrow" size={15}/></button></article></section><section className="section-heading"><div><span className="section-kicker">YOUR WATCHLIST</span><h2>At a glance</h2></div><button className="text-button" onClick={openWatchlist}>Open watchlist <Icon name="arrow" size={15}/></button></section><div className="overview-cards"><Metric title="Market condition" value={stock.state} helper="Based on price trend & momentum" symbol="↗"/><Metric title="Setup quality" value={`${stock.score} historical similarity`} helper="Compared with past setups" symbol="◒"/><Metric title="Risk estimate" value={`${stock.volatility} volatility`} helper="Based on recent price movement" symbol="⌁"/></div><section className="recent"><div className="section-heading"><div><span className="section-kicker">RECENTLY RESEARCHED</span><h2>Pick up where you left off</h2></div></div><div className="recent-list">{stocks.slice(0, 3).map(s => <button key={s.ticker} onClick={() => chooseStock(s.ticker)}><span className="stock-avatar">{s.ticker[0]}</span><span className="recent-name"><strong>{s.ticker}</strong><small>{s.name}</small></span><span className="recent-state">{s.state}</span><span className={s.tone}>{s.change}</span><Icon name="arrow" size={16}/></button>)}</div></section></div>; }

// function Metric({ title, value, helper, symbol }) { return <article className="metric"><span className="metric-symbol">{symbol}</span><span className="section-kicker">{title}</span><strong>{value}</strong><p>{helper}</p></article>; }

// function Analysis({ ticker, back, toggleWatch, watching }) { const stock = stocks.find(s => s.ticker === ticker) || stocks[0]; const [expanded, setExpanded] = useState(false); const [range, setRange] = useState('1M'); const [indicators, setIndicators] = useState(['SMA', 'RSI']); const [analysis, setAnalysis] = useState(null); const [indicatorData, setIndicatorData] = useState(null); useEffect(() => { let current = true; Promise.all([api.getAnalysis(ticker), api.getIndicators(ticker)]).then(([nextAnalysis, nextIndicators]) => { if (current) { setAnalysis(nextAnalysis); setIndicatorData(nextIndicators); } }).catch(() => { if (current) { setAnalysis(null); setIndicatorData(null); } }); return () => { current = false; }; }, [ticker]); const flip = x => setIndicators(s => s.includes(x) ? s.filter(i => i !== x) : [...s, x]); const conditions = indicatorData?.conditions || [{ label: 'Price trend', state: 'Above recent averages', detail: 'Price is above its 20-day and 50-day averages, which can indicate an upward trend.' }, { label: 'Momentum', state: 'Improving', detail: 'MACD is above its signal line. RSI is neutral, meaning it is not in an extreme zone.' }, { label: 'Volatility', state: 'Within normal range', detail: 'Recent price swings are close to this stock’s usual level.' }, { label: 'Volume', state: 'Above recent average', detail: 'More shares traded today than the 20-day average.' }]; const factors = analysis?.topFactors || ['MACD is above its signal line.', 'Price is above its 20-day and 50-day moving averages.', 'Volume is above its recent average.', 'Volatility remains within its normal range.']; const stats = analysis?.historicalStats || { similarPeriods: 38, winRate: 57, averageReturn: 3.8, maximumDrawdown: -6.2, profitFactor: 1.34, averageHoldingPeriodDays: 12 }; const score = analysis?.setupQualityScore || 74; const band = analysis?.setupQualityBand || 'high'; return <div className="content analysis"><Topbar title="Stock analysis" subtitle="Research data explained in everyday language."/><Disclaimer/><button className="back-button" onClick={back}>← Back to overview</button><section className="analysis-head"><div><div className="analysis-title"><span className="stock-avatar large">{stock.ticker[0]}</span><div><h2>{stock.ticker}</h2><p>{stock.name} · NSE</p></div></div><div className="price-line"><strong>{stock.price}</strong><Pill tone={stock.tone}>{stock.change} today</Pill></div></div><button className={watching ? 'watch-button watching' : 'watch-button'} onClick={() => toggleWatch(stock.ticker)}><Icon name="bookmark" size={16}/>{watching ? 'In your watchlist' : 'Add to watchlist'}</button></section><section className="analysis-layout"><article className="chart-card"><div className="card-top"><div><h3>Price movement</h3><p>Each candle represents one trading day.</p></div><div className="range-tabs">{['1W','1M','3M','1Y'].map(x => <button key={x} className={range === x ? 'active' : ''} onClick={() => setRange(x)}>{x}</button>)}</div></div><PriceChart large/><div className="chart-axis wide"><span>Aug 1</span><span>Aug 8</span><span>Aug 15</span><span>Aug 22</span><span>Aug 30</span></div><div className="indicators"><span>Show on chart</span>{['SMA', 'EMA', 'RSI', 'MACD', 'Bollinger'].map(x => <button className={indicators.includes(x) ? 'active' : ''} key={x} onClick={() => flip(x)}>{indicators.includes(x) && '✓ '}{x}</button>)}</div></article><aside className="ohlcv"><h3>Latest market data</h3><p>As of 30 Aug, 3:30 PM IST</p>{[['Open','₹1,478.20'],['High','₹1,503.90'],['Low','₹1,472.65'],['Close',stock.price],['Volume','1.84 Cr']].map(([k,v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</aside></section><section className="condition-section"><div><span className="section-kicker">WHAT THE DATA IS SHOWING</span><h2>Current market conditions</h2><p>These are observations from technical indicators, not instructions to act.</p></div><div className="conditions">{conditions.map(condition => <Condition key={condition.label} label={condition.label} state={condition.state} text={condition.detail}/>)}</div></section><section className="score-panel"><div className="score-main"><span className="section-kicker">HISTORICAL SETUP QUALITY</span><div className="score-value">{score}<span>/100</span></div><Pill tone="up">{band[0].toUpperCase() + band.slice(1)} historical similarity</Pill><p>This setup resembles past periods that had similar trend, momentum, and volume conditions.</p></div><div className="score-info"><h3>Why this score?</h3><p>Our model compares today’s research inputs with historical setups. It does not predict outcomes or provide advice.</p><button className="soft-button" onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide details' : 'See contributing factors'} <Icon name="chevron" size={15}/></button>{expanded && <ul>{factors.map(factor => <li key={factor}>{factor}</li>)}</ul>}</div></section><section className="history-section"><div><span className="section-kicker">HISTORICAL CONTEXT</span><h2>Similar setups in the past</h2><p>This section describes recorded outcomes. Past performance does not guarantee future results.</p></div><div className="stat-grid">{[['Similar periods',stats.similarPeriods],['Historical win rate',`${stats.winRate}%`],['Average return',`${stats.averageReturn}%`],['Maximum drawdown',`${stats.maximumDrawdown}%`],['Profit factor',stats.profitFactor],['Average holding period',`${stats.averageHoldingPeriodDays} days`]].map(([l,v]) => <div key={l}><strong>{v}</strong><span>{l}</span></div>)}</div></section></div>; }

// function Condition({ label, state, text }) { return <article className="condition"><div><span>{label}</span><Pill tone="up">{state}</Pill></div><p>{text}</p></article>; }

// function Watchlist({ watchlist, chooseStock, addStock }) { const selected = stocks.filter(x => watchlist.includes(x.ticker)); return <div className="content"><Topbar title="Your watchlist" subtitle="Stocks you chose to keep an eye on."/><Disclaimer/><section className="watchlist-intro"><div><span className="section-kicker">PERSONAL RESEARCH LIST</span><h2>Follow the signals, not the noise.</h2><p>These are research snapshots for your selected stocks. They are not recommendations.</p></div><button className="primary-button small" onClick={addStock}><Icon name="plus" size={17}/> Add a stock</button></section><div className="watch-table"><div className="watch-header"><span>STOCK</span><span>LAST PRICE</span><span>MARKET CONDITION</span><span>SETUP QUALITY</span><span>RISK</span><span/></div>{selected.map(stock => <button className="watch-row" key={stock.ticker} onClick={() => chooseStock(stock.ticker)}><span className="watch-name"><i className="stock-avatar">{stock.ticker[0]}</i><span><strong>{stock.ticker}</strong><small>{stock.name}</small></span></span><span><strong>{stock.price}</strong><small className={stock.tone}>{stock.change} today</small></span><span><Pill>{stock.state}</Pill></span><span><Pill tone={stock.score === 'High' ? 'up' : 'neutral'}>{stock.score}</Pill></span><span><Pill tone={stock.volatility === 'Low' ? 'up' : 'warn'}>{stock.volatility}</Pill></span><Icon name="arrow" size={17}/></button>)}</div><section className="alerts"><div><span className="section-kicker">RESEARCH ALERTS</span><h2>Worth understanding</h2></div>{selected.slice(0,3).map(s => <article key={s.ticker}><span className="alert-icon">✦</span><p><strong>{s.ticker}</strong> — {s.alert}</p><button onClick={() => chooseStock(s.ticker)}>Explore <Icon name="arrow" size={14}/></button></article>)}</section></div>; }

// function Profile({ watchlist, setPage }) { return <div className="content"><Topbar title="Your profile" subtitle="Manage your research space and preferences."/><Disclaimer/><section className="profile-hero"><div className="profile-avatar">AS</div><div><h2>Arjun Sharma</h2><p>arjun@example.com</p><span>Researcher since August 2026</span></div><button className="soft-button">Edit profile</button></section><div className="profile-layout"><section className="profile-card"><span className="section-kicker">YOUR RESEARCH ACTIVITY</span><h3>A focused learning space</h3><div className="profile-stats"><div><strong>{watchlist.length}</strong><span>Stocks followed</span></div><div><strong>8</strong><span>Stocks researched</span></div><div><strong>14</strong><span>Research visits</span></div></div><button className="text-button" onClick={() => setPage('watchlist')}>Manage your watchlist <Icon name="arrow" size={15}/></button></section><section className="profile-card"><span className="section-kicker">PREFERENCES</span><h3>Make it feel familiar</h3><div className="preference"><span><strong>Simple explanations</strong><small>Show plain-English context with indicators</small></span><div className="toggle on"/></div><div className="preference"><span><strong>Research alerts</strong><small>Highlight meaningful condition changes</small></span><div className="toggle on"/></div><div className="preference"><span><strong>Default view</strong><small>Dashboard overview</small></span><Icon name="chevron" size={16}/></div></section></div></div>; }

// function AppShell({ page, setPage, selectedTicker, chooseStock, watchlist, toggleWatch, isLive }) { const addStock = () => { const next = stocks.find(s => !watchlist.includes(s.ticker)); if (next) toggleWatch(next.ticker); }; return <main className="app-shell"><Sidebar page={page} setPage={setPage} watchlistCount={watchlist.length}/><div className="main-view"><div style={{ fontSize: 12, padding: '8px 20px', color: '#6b7280' }}>{isLive ? '● Live prices' : '● Demo data'}</div>{page === 'dashboard' && <Dashboard chooseStock={chooseStock} openWatchlist={() => setPage('watchlist')}/>} {page === 'analysis' && <Analysis ticker={selectedTicker} back={() => setPage('dashboard')} watching={watchlist.includes(selectedTicker)} toggleWatch={toggleWatch}/>} {page === 'watchlist' && <Watchlist watchlist={watchlist} chooseStock={chooseStock} addStock={addStock}/>} {page === 'profile' && <Profile watchlist={watchlist} setPage={setPage}/>}</div></main>; }

// export default function App() { const [stage, setStage] = useState('landing'); const [page, setPage] = useState('dashboard'); const [watchlist, setWatchlist] = useState(['RELIANCE','TCS','HDFCBANK']); const [selectedTicker, setSelectedTicker] = useState('RELIANCE'); const [, setDataVersion] = useState(0); const [isLive, setIsLive] = useState(false); useEffect(() => { let current = true; Promise.all([api.getStocks(), api.getWatchlist()]).then(([stockResponse, watchlistResponse]) => { if (!current) return; stocks = stockResponse.data.map(stock => ({ ...stock, price: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(stock.price), change: `${stock.changePercent >= 0 ? '+' : '−'}${Math.abs(stock.changePercent).toFixed(2)}%`, tone: stock.changePercent >= 0 ? 'up' : 'down', state: stock.condition, score: stock.setupQualityBand[0].toUpperCase() + stock.setupQualityBand.slice(1) })); setWatchlist(watchlistResponse.tickers); setDataVersion(version => version + 1); }).catch(() => { /* Local fixture fallback keeps the prototype usable without the API. */ }).finally(() => { loadLivePrices().then(any => { if (current && any) { setIsLive(true); setDataVersion(v => v + 1); } }); }); return () => { current = false; }; }, []);; const chooseStock = (ticker) => { setSelectedTicker(ticker); setPage('analysis'); window.scrollTo({ top: 0, behavior: 'smooth' }); }; const toggleWatch = async (ticker) => { const exists = watchlist.includes(ticker); const previous = watchlist; const optimistic = exists ? watchlist.filter(item => item !== ticker) : [...watchlist, ticker]; setWatchlist(optimistic); try { const response = exists ? await api.removeFromWatchlist(ticker) : await api.addToWatchlist(ticker); setWatchlist(response.tickers); } catch { setWatchlist(previous); } }; if (stage === 'landing') return <Landing begin={() => setStage('auth')}/>; if (stage === 'auth') return <Auth onContinue={() => setStage('onboarding')}/>; if (stage === 'onboarding') return <Onboarding done={() => setStage('app')}/>; return <AppShell {...{ page, setPage, selectedTicker, chooseStock, watchlist, toggleWatch, isLive }}/>;}




import React, { useState, useEffect } from 'react';
import { stockApi } from './api';

export default function App() {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStock, setSelectedStock] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [loadingQuote, setLoadingQuote] = useState(false);

  // 1. Fetch watchlist from backend database on load
  useEffect(() => {
    fetchWatchlist();
  }, []);

  async function fetchWatchlist() {
    try {
      const res = await stockApi.getWatchlist();
      setWatchlist(res.data || []);
    } catch (err) {
      console.error('Failed to load watchlist:', err.message);
    }
  }

  // 2. Search stocks via backend
  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;

    try {
      const res = await stockApi.searchStocks(query.trim());
      setSearchResults(res.data || []);
    } catch (err) {
      alert(`Search failed: ${err.message}`);
    }
  }

  // 3. View live quote for a symbol
  async function handleSelectStock(symbol) {
    try {
      setLoadingQuote(true);
      const res = await stockApi.getQuote(symbol);
      setSelectedStock(res.data);
    } catch (err) {
      alert(`Failed to fetch quote for ${symbol}: ${err.message}`);
    } finally {
      setLoadingQuote(false);
    }
  }

  // 4. Add stock to watchlist in database
  async function handleAddToWatchlist(symbol) {
    try {
      await stockApi.addToWatchlist(symbol);
      fetchWatchlist(); // Refresh watchlist from DB
    } catch (err) {
      alert(`Failed to add ${symbol}: ${err.message}`);
    }
  }

  // 5. Remove stock from watchlist in database
  async function handleRemoveFromWatchlist(symbol) {
    try {
      await stockApi.removeFromWatchlist(symbol);
      fetchWatchlist(); // Refresh watchlist from DB
    } catch (err) {
      alert(`Failed to remove ${symbol}: ${err.message}`);
    }
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>Stock Analyzer Dashboard</h1>

      {/* SEARCH SECTION */}
      <section style={{ marginBottom: '30px', padding: '15px', border: '1px solid #ccc', borderRadius: '8px' }}>
        <h2>Search Market Tickers</h2>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            placeholder="Search symbol (e.g. RELIANCE, TCS)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, padding: '8px' }}
          />
          <button type="submit" style={{ padding: '8px 16px' }}>Search</button>
        </form>

        {searchResults.length > 0 && (
          <ul style={{ marginTop: '15px', listStyle: 'none', padding: 0 }}>
            {searchResults.map((item) => (
              <li
                key={item.instrument_key || item.symbol}
                style={{ padding: '8px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span>
                  <strong>{item.symbol}</strong> — {item.name} ({item.exchange})
                </span>
                <div>
                  <button onClick={() => handleSelectStock(item.symbol)} style={{ marginRight: '8px' }}>
                    View Quote
                  </button>
                  <button onClick={() => handleAddToWatchlist(item.symbol)}>
                    + Add to Watchlist
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* LIVE QUOTE DISPLAY */}
      {loadingQuote && <p>Loading stock details...</p>}
      {selectedStock && !loadingQuote && (
        <section style={{ marginBottom: '30px', padding: '15px', background: '#f9f9f9', borderRadius: '8px' }}>
          <h2>Quote: {selectedStock.name} ({selectedStock.symbol})</h2>
          <p><strong>Price:</strong> ₹{selectedStock.close}</p>
          <p><strong>Change:</strong> {selectedStock.change} ({selectedStock.percent_change}%)</p>
          <p><strong>Day Range:</strong> Low ₹{selectedStock.low} — High ₹{selectedStock.high}</p>
          <p><strong>Volume:</strong> {selectedStock.volume}</p>
        </section>
      )}

      {/* DATABASE WATCHLIST */}
      <section style={{ padding: '15px', border: '1px solid #ccc', borderRadius: '8px' }}>
        <h2>My Saved Watchlist (PostgreSQL DB)</h2>
        {watchlist.length === 0 ? (
          <p>No symbols in your watchlist yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {watchlist.map((item) => (
              <li
                key={item.id}
                style={{ padding: '8px 0', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between' }}
              >
                <span><strong>{item.symbol}</strong></span>
                <div>
                  <button onClick={() => handleSelectStock(item.symbol)} style={{ marginRight: '8px' }}>
                    Check Price
                  </button>
                  <button onClick={() => handleRemoveFromWatchlist(item.symbol)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}