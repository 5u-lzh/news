import { useEffect, useMemo, useState } from 'react';
import {
  Bell, Bookmark, Bot, CalendarDays, ChartNoAxesColumn, ChevronLeft, Clock,
  ExternalLink, Flame, Gamepad2, HeartPulse, Home, Loader2, Plus, RefreshCcw,
  Search, Settings, ShieldCheck, Sparkles, Trash2, ThumbsDown, ThumbsUp, Zap
} from 'lucide-react';

const domainOptions = [
  { id: 'ai', name: 'AI', icon: Bot, weight: 90, color: '#5b6ee1' },
  { id: 'tech', name: '科技', icon: Zap, weight: 80, color: '#13a381' },
  { id: 'game', name: '游戏', icon: Gamepad2, weight: 70, color: '#2fbf71' },
  { id: 'finance', name: '财经', icon: ChartNoAxesColumn, weight: 40, color: '#f59e0b' },
  { id: 'politics', name: '政治', icon: Bell, weight: 34, color: '#748ffc' },
  { id: 'sports', name: '体育', icon: HeartPulse, weight: 28, color: '#ef476f' },
  { id: 'entertainment', name: '娱乐', icon: Sparkles, weight: 22, color: '#d946ef' },
  { id: 'world', name: '国际', icon: Home, weight: 48, color: '#06b6d4' }
];

const defaultEntities = ['ChatGPT', 'DeepSeek', '英伟达', '特斯拉', '黑神话：悟空', 'OpenAI', '微软', '比特币'];
const defaultSettings = { pushTime: '08:00', summaryLength: 'standard', enableBreaking: true, provider: 'auto' };

const demoBrief = {
  provider: 'waiting',
  dateLabel: '今日',
  mood: { label: '偏正面', positive: 45, neutral: 38, negative: 17 },
  briefs: [{ title: '点击生成日报后会连接新闻源', source: 'AI 简报', time: '刚刚', url: 'https://example.com' }],
  stories: [{
    id: 'demo', section: 'headline', domainId: 'ai', domain: 'AI', tag: 'AI',
    title: '等待生成第一份日报',
    summary: '选择兴趣后，系统会抓取新闻源并生成两级摘要。',
    detail: '这里会展示详细摘要、原文链接和推荐原因。配置 DeepSeek 或 OpenAI key 后，摘要会由大模型生成；没有 key 时使用本地抽取式摘要兜底。',
    source: 'AI 简报', time: '刚刚', image: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=420&q=80', url: 'https://example.com', why: '用于初始状态展示。'
  }]
};

function useStoredState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const setStoredValue = (nextValue) => {
    setValue(nextValue);
    localStorage.setItem(key, JSON.stringify(nextValue));
  };
  return [value, setStoredValue];
}

export default function App() {
  const [selectedDomains, setSelectedDomains] = useStoredState('brief:selectedDomains', []);
  const [domainWeights, setDomainWeights] = useStoredState('brief:domainWeights', Object.fromEntries(domainOptions.map((d) => [d.id, d.weight])));
  const [entities, setEntities] = useStoredState('brief:entities', defaultEntities);
  const [settings, setSettings] = useStoredState('brief:settings', defaultSettings);
  const [feedback, setFeedback] = useStoredState('brief:feedback', {});
  const [likedHistory, setLikedHistory] = useStoredState('brief:likedHistory', []);
  const [corrections, setCorrections] = useStoredState('brief:corrections', []);
  const [brief, setBrief] = useStoredState('brief:lastBrief:v2-cn', null);
  const [readAlerts, setReadAlerts] = useStoredState('brief:readAlerts', []);
  const [activeView, setActiveView] = useState('daily');
  const [activeStoryId, setActiveStoryId] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false);
  const [error, setError] = useState('');

  const hasOnboarded = selectedDomains.length > 0;
  const liveBrief = brief || demoBrief;
  const stories = liveBrief.stories?.length ? liveBrief.stories : demoBrief.stories;
  const allReadableStories = [...stories, ...(liveBrief.radar || [])];
  const activeStory = allReadableStories.find((story) => story.id === activeStoryId) || stories[0];

  useEffect(() => { if (hasOnboarded && !brief) refreshBrief(selectedDomains); }, [hasOnboarded]);
  useEffect(() => { if (stories.length && !stories.some((story) => story.id === activeStoryId)) setActiveStoryId(stories[0].id); }, [stories, activeStoryId]);
  useEffect(() => { if (hasOnboarded && activeView === 'alerts' && alerts.length === 0) refreshAlerts(); }, [activeView, hasOnboarded]);

  const visibleStories = useMemo(() => stories.filter((story) => story.section === 'headline' || selectedDomains.includes(story.domainId)), [stories, selectedDomains]);
  const unreadAlerts = alerts.filter((item) => !readAlerts.includes(item.id)).length;

  function commitDomains(nextDomains) {
    const domains = nextDomains.length ? nextDomains : ['ai', 'tech', 'game'];
    setSelectedDomains(domains);
    refreshBrief(domains);
  }

  function toggleDomain(domainId) {
    const exists = selectedDomains.includes(domainId);
    const nextDomains = exists ? selectedDomains.filter((id) => id !== domainId) : [...selectedDomains, domainId];
    setSelectedDomains(nextDomains.length ? nextDomains : ['ai']);
  }

  async function refreshBrief(domains = selectedDomains) {
    setIsRefreshing(true);
    setError('');
    try {
      const query = encodeURIComponent((domains.length ? domains : ['ai', 'tech', 'game']).join(','));
      const response = await fetch(`/api/brief?domains=${query}`);
      if (!response.ok) throw new Error('日报生成失败');
      const data = await response.json();
      setBrief(data);
      setActiveStoryId(data.stories?.[0]?.id || null);
    } catch (requestError) {
      setError(requestError.message || '日报生成失败');
    } finally {
      setIsRefreshing(false);
    }
  }

  async function refreshAlerts() {
    setIsLoadingAlerts(true);
    try {
      const query = encodeURIComponent(selectedDomains.join(','));
      const response = await fetch(`/api/alerts?domains=${query}`);
      if (!response.ok) throw new Error('快讯加载失败');
      const data = await response.json();
      setAlerts(data.alerts || []);
    } catch {
      setAlerts(buildLocalAlerts(stories));
    } finally {
      setIsLoadingAlerts(false);
    }
  }

  function submitFeedback(storyId, value) {
    const nextValue = feedback[storyId] === value ? null : value;
    setFeedback({ ...feedback, [storyId]: nextValue });
    const story = stories.find((item) => item.id === storyId);
    if (!story) return;
    if (nextValue === 'up') {
      const snapshot = { id: story.id, title: story.title, summary: story.summary, source: story.source, time: story.time, url: story.url, domain: story.domain, domainId: story.domainId, likedAt: new Date().toISOString() };
      setLikedHistory([snapshot, ...likedHistory.filter((item) => item.id !== story.id)].slice(0, 50));
    } else {
      setLikedHistory(likedHistory.filter((item) => item.id !== story.id));
    }
  }

  function markAlertRead(id) { setReadAlerts(readAlerts.includes(id) ? readAlerts.filter((item) => item !== id) : [...readAlerts, id]); }
  function addCorrection(story, type) {
    const label = type === 'more' ? '类似多一点' : '这类少一点';
    const record = { id: story.id + '-' + type + '-' + Date.now(), storyId: story.id, title: story.title, domain: story.domain, domainId: story.domainId, type, label, createdAt: new Date().toISOString() };
    setCorrections([record, ...corrections].slice(0, 40));
  }
  function updateWeight(domainId, value) { setDomainWeights({ ...domainWeights, [domainId]: Number(value) }); }
  function addEntity(entity) { const clean = entity.trim(); if (clean && !entities.includes(clean)) setEntities([...entities, clean]); }
  function removeEntity(entity) { setEntities(entities.filter((item) => item !== entity)); }
  function resetProduct() { localStorage.clear(); window.location.reload(); }

  if (!hasOnboarded) return <Onboarding commitDomains={commitDomains} />;

  return (
    <main className="app-shell">
      <Sidebar activeView={activeView} setActiveView={setActiveView} unreadAlerts={unreadAlerts} />
      <section className="brief-column wide-column">
        {activeView === 'daily' && <DailyPage brief={liveBrief} error={error} stories={visibleStories} radar={liveBrief.radar || []} activeStoryId={activeStoryId} setActiveStoryId={setActiveStoryId} feedback={feedback} submitFeedback={submitFeedback} addCorrection={addCorrection} onRefresh={() => refreshBrief()} isRefreshing={isRefreshing} />}
        {activeView === 'alerts' && <AlertsPage alerts={alerts} readAlerts={readAlerts} markAlertRead={markAlertRead} refreshAlerts={refreshAlerts} isLoading={isLoadingAlerts} />}
        {activeView === 'interests' && <InterestManagePage selectedDomains={selectedDomains} toggleDomain={toggleDomain} domainWeights={domainWeights} updateWeight={updateWeight} entities={entities} addEntity={addEntity} removeEntity={removeEntity} onRegenerate={() => refreshBrief()} />}
        {activeView === 'profile' && <ProfilePage selectedDomains={selectedDomains} entities={entities} feedback={feedback} likedHistory={likedHistory} stories={stories} setActiveView={setActiveView} />}
        {activeView === 'settings' && <SettingsPage settings={settings} setSettings={setSettings} provider={liveBrief.provider} resetProduct={resetProduct} />}
      </section>
      <aside className="insight-column">
        {activeView === 'daily' ? <StoryDetail story={activeStory} feedback={feedback[activeStory.id]} submitFeedback={submitFeedback} /> : <RightSummary activeView={activeView} selectedDomains={selectedDomains} entities={entities} settings={settings} unreadAlerts={unreadAlerts} />}
      </aside>
    </main>
  );
}

function Onboarding({ commitDomains }) {
  const [draft, setDraft] = useState(['ai', 'tech', 'game']);
  const toggleDraft = (id) => setDraft((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  return <main className="onboarding"><section className="onboarding-card"><div className="brand-mark"><Bot size={24} /> AI 简报</div><p className="eyebrow">首次设置</p><h1>选出你每天真正想看的信息。</h1><p className="intro">系统会基于兴趣生成日报、快讯，并沉淀你的历史点赞记录。</p><div className="domain-grid">{domainOptions.map((domain) => { const Icon = domain.icon; const active = draft.includes(domain.id); return <button key={domain.id} className={`domain-choice ${active ? 'active' : ''}`} onClick={() => toggleDraft(domain.id)}><Icon size={18} /><span>{domain.name}</span></button>; })}</div><div className="onboarding-actions"><button className="primary-action" disabled={draft.length === 0} onClick={() => commitDomains(draft)}>生成我的日报</button><button className="secondary-action" onClick={() => commitDomains(['ai', 'tech', 'game'])}>先随便看看</button></div></section></main>;
}

function Sidebar({ activeView, setActiveView, unreadAlerts }) {
  const nav = [[Home, 'daily', '今日日报'], [Zap, 'alerts', '快讯'], [HeartPulse, 'interests', '兴趣管理'], [Bot, 'profile', '历史点赞'], [Settings, 'settings', '设置']];
  return <nav className="sidebar"><div className="logo"><Bot size={22} /><span>AI 简报</span></div><span className="version">产品功能版</span><div className="nav-list">{nav.map(([Icon, id, label]) => <button key={id} className={`nav-item ${activeView === id ? 'active' : ''}`} onClick={() => setActiveView(id)}><Icon size={17} />{label}{id === 'alerts' && unreadAlerts ? <b>{unreadAlerts}</b> : null}</button>)}</div></nav>;
}

function DailyPage({ brief, error, stories, radar, activeStoryId, setActiveStoryId, feedback, submitFeedback, addCorrection, onRefresh, isRefreshing }) {
  const [mode, setMode] = useState('brief');
  const [radarDomain, setRadarDomain] = useState('all');
  const headline = stories.filter((story) => story.section === 'headline');
  const ai = stories.filter((story) => story.domainId === 'ai' && story.section !== 'headline');
  const game = stories.filter((story) => story.domainId === 'game' && story.section !== 'headline');
  const other = stories.filter((story) => story.section !== 'headline' && !['ai', 'game'].includes(story.domainId));
  const radarItems = radarDomain === 'all' ? radar : radar.filter((item) => item.domainId === radarDomain);
  const radarDomains = Array.from(new Set(radar.map((item) => item.domainId))).filter(Boolean);

  return <><Header brief={brief} error={error} onRefresh={onRefresh} isRefreshing={isRefreshing} /><div className="daily-switch"><button className={mode === 'brief' ? 'active' : ''} onClick={() => setMode('brief')}>精选简报</button><button className={mode === 'radar' ? 'active' : ''} onClick={() => setMode('radar')}>新闻雷达 <span>{radar.length}</span></button></div>{mode === 'brief' ? <div className="brief-stack"><SectionCard title="今日头条" icon={Flame} count={headline.length} tone="hot">{headline.map((story) => <StoryRow key={story.id} story={story} active={activeStoryId === story.id} onOpen={setActiveStoryId} feedback={feedback[story.id]} submitFeedback={submitFeedback} addCorrection={addCorrection} />)}</SectionCard><SectionCard title="AI" icon={Bot} count={ai.length}>{ai.map((story) => <StoryRow key={story.id} story={story} active={activeStoryId === story.id} onOpen={setActiveStoryId} feedback={feedback[story.id]} submitFeedback={submitFeedback} addCorrection={addCorrection} />)}</SectionCard>{game.length ? <SectionCard title="游戏" icon={Gamepad2} count={game.length}>{game.map((story) => <StoryRow key={story.id} story={story} active={activeStoryId === story.id} onOpen={setActiveStoryId} feedback={feedback[story.id]} submitFeedback={submitFeedback} addCorrection={addCorrection} />)}</SectionCard> : null}{other.length ? <SectionCard title="关注领域" icon={Sparkles} count={other.length}>{other.map((story) => <StoryRow key={story.id} story={story} active={activeStoryId === story.id} onOpen={setActiveStoryId} feedback={feedback[story.id]} submitFeedback={submitFeedback} addCorrection={addCorrection} />)}</SectionCard> : null}<HotList briefs={brief.briefs || []} /><MoodIndex mood={brief.mood || demoBrief.mood} /></div> : <section className="section-card radar-panel"><div className="section-title"><span><Search size={18} />新闻雷达</span><em>{radarItems.length} 条候选</em></div><p className="radar-note">这里展示系统抓到但未必进入精选简报的候选新闻。精选不够时，可以从这里继续扫。</p><div className="radar-filters"><button className={radarDomain === 'all' ? 'active' : ''} onClick={() => setRadarDomain('all')}>全部</button>{radarDomains.map((domainId) => { const domain = domainOptions.find((item) => item.id === domainId); return <button key={domainId} className={radarDomain === domainId ? 'active' : ''} onClick={() => setRadarDomain(domainId)}>{domain?.name || domainId}</button>; })}</div><div className="radar-list">{radarItems.map((story) => <StoryRow key={story.id} story={story} active={activeStoryId === story.id} onOpen={setActiveStoryId} feedback={feedback[story.id]} submitFeedback={submitFeedback} addCorrection={addCorrection} compact />)}{radarItems.length === 0 ? <EmptyState title="暂无候选新闻" text="重新生成日报后，新闻雷达会显示更多未入选内容。" /> : null}</div></section>}</>;
}
function Header({ brief, error, onRefresh, isRefreshing }) {
  return <header className="topbar"><div><h1>早安，小明！</h1><p><CalendarDays size={14} /> {brief?.dateLabel || '今日'} · 今天有 {brief?.stories?.length || 0} 条新闻值得你看 · 摘要引擎 {brief?.provider || 'waiting'}</p>{error ? <p className="error-line">{error}，请确认后端服务和网络。</p> : null}</div><button className="refresh-button" onClick={onRefresh} disabled={isRefreshing}>{isRefreshing ? <Loader2 className="spin" size={16} /> : <RefreshCcw size={16} />}生成日报</button></header>;
}

function AlertsPage({ alerts, readAlerts, markAlertRead, refreshAlerts, isLoading }) {
  return <><PageTitle title="快讯" subtitle="重大新闻实时聚合，按重要性和相关性排序。" action={<button className="refresh-button" onClick={refreshAlerts}>{isLoading ? <Loader2 className="spin" size={16} /> : <RefreshCcw size={16} />}刷新快讯</button>} /><div className="module-grid">{alerts.map((alert) => <article key={alert.id} className={`module-card alert-card ${readAlerts.includes(alert.id) ? 'read' : ''}`}><div className="alert-head"><span className={`severity ${alert.severity}`}>{alert.severityLabel}</span><em>{alert.time}</em></div><h3>{alert.title}</h3><p>{alert.summary}</p><div className="module-actions"><button onClick={() => markAlertRead(alert.id)}>{readAlerts.includes(alert.id) ? '标为未读' : '标为已读'}</button><a href={alert.url} target="_blank" rel="noreferrer">原文 <ExternalLink size={14} /></a></div></article>)}{alerts.length === 0 ? <EmptyState title="暂无快讯" text="点击刷新快讯，系统会从新闻池判断重大事件。" /> : null}</div></>;
}

function InterestManagePage({ selectedDomains, toggleDomain, domainWeights, updateWeight, entities, addEntity, removeEntity, onRegenerate }) {
  const [draftEntity, setDraftEntity] = useState('');
  return <><PageTitle title="兴趣管理" subtitle="控制日报、快讯和画像的输入，不让推荐变成黑盒。" action={<button className="refresh-button" onClick={onRegenerate}><RefreshCcw size={16} />按新兴趣生成</button>} /><section className="module-card"><h3>领域权重</h3><div className="settings-list">{domainOptions.map((domain) => { const Icon = domain.icon; const enabled = selectedDomains.includes(domain.id); return <div className="setting-row" key={domain.id}><button className={`domain-toggle ${enabled ? 'active' : ''}`} onClick={() => toggleDomain(domain.id)}><Icon size={17} />{domain.name}</button><input type="range" min="0" max="100" value={domainWeights[domain.id] || 0} onChange={(event) => updateWeight(domain.id, event.target.value)} /><strong>{domainWeights[domain.id] || 0}%</strong></div>; })}</div></section><section className="module-card"><h3>实体关注</h3><div className="entity-input"><input value={draftEntity} onChange={(event) => setDraftEntity(event.target.value)} placeholder="添加 ChatGPT、某家公司或游戏" /><button onClick={() => { addEntity(draftEntity); setDraftEntity(''); }}><Plus size={16} />添加</button></div><div className="chips editable">{entities.map((entity) => <span key={entity}>{entity}<button onClick={() => removeEntity(entity)}><Trash2 size={13} /></button></span>)}</div></section></>;
}

function ProfilePage({ selectedDomains, entities, feedback, likedHistory, stories, setActiveView }) {
  const signals = Object.values(feedback).filter(Boolean).length;
  const likedDomains = likedHistory.reduce((acc, item) => { const key = item.domainId || item.domain || 'other'; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
  const topLiked = Object.entries(likedDomains).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const confidence = Math.min(96, 50 + selectedDomains.length * 5 + likedHistory.length * 4 + signals * 2);
  return <><PageTitle title="历史点赞" subtitle="这里主要沉淀你点赞过的新闻，并把它们转成可解释的偏好线索。" action={<button className="refresh-button" onClick={() => setActiveView('interests')}><HeartPulse size={16} />调整兴趣</button>} /><section className="profile-hero module-card"><div><span>画像置信度</span><strong>{confidence}%</strong><p>基于 {likedHistory.length} 条点赞新闻、{signals} 次显式反馈和 {entities.length} 个实体关注生成。</p></div><div className="profile-rings">{topLiked.length ? topLiked.map(([domainId, count]) => { const domain = domainOptions.find((item) => item.id === domainId); return <i key={domainId} style={{ '--size': `${Math.min(100, count * 28)}%`, '--color': domain?.color || '#5b6ee1' }}>{domain?.name || domainId} · {count}</i>; }) : <i style={{ '--size': '35%', '--color': '#5b6ee1' }}>等待点赞新闻</i>}</div></section><section className="module-card"><h3>历史点赞新闻</h3>{likedHistory.length ? <div className="liked-list">{likedHistory.map((item) => <a key={item.id} className="liked-item" href={item.url} target="_blank" rel="noreferrer"><span>{item.domain}</span><strong>{item.title}</strong><p>{item.summary}</p><em>{item.source} · {formatLocalTime(item.likedAt)} 点赞</em></a>)}</div> : <EmptyState title="还没有点赞记录" text="在今日日报里点喜欢后，这里会自动保存历史新闻。" />}</section><div className="module-grid two"><section className="module-card"><h3>偏好线索</h3><p>{likedHistory.length ? `你最近更容易点赞 ${topLiked.map(([id]) => domainOptions.find((item) => item.id === id)?.name || id).join('、')} 相关内容。` : '系统还没有足够点赞样本，先从日报里给几条新闻点赞。'}</p><p>当前实体关注：{entities.slice(0, 6).join('、')}</p><p>最近日报新闻数：{stories.length}</p></section><section className="module-card"><h3>可执行建议</h3><div className="suggestion-list"><button onClick={() => setActiveView('interests')}>把点赞多的领域权重调高</button><button onClick={() => setActiveView('daily')}>回到日报继续反馈</button><button onClick={() => setActiveView('alerts')}>查看同类快讯</button></div></section></div></>;
}

function SettingsPage({ settings, setSettings, provider, resetProduct }) {
  function update(key, value) { setSettings({ ...settings, [key]: value }); }
  return <><PageTitle title="设置" subtitle="控制推送节奏、摘要偏好和 API 接入方式。" /><section className="module-card"><h3>推送设置</h3><div className="settings-list"><label className="setting-row"><span>日报时间</span><input type="time" value={settings.pushTime} onChange={(event) => update('pushTime', event.target.value)} /></label><label className="setting-row"><span>重大快讯</span><input type="checkbox" checked={settings.enableBreaking} onChange={(event) => update('enableBreaking', event.target.checked)} /></label><label className="setting-row"><span>摘要长度</span><select value={settings.summaryLength} onChange={(event) => update('summaryLength', event.target.value)}><option value="short">短摘要</option><option value="standard">标准</option><option value="deep">详细</option></select></label></div></section><section className="module-card"><h3>API 接入</h3><p>当前摘要引擎：{provider || 'waiting'}</p><p>后续需要你提供：推送通道 API、用户登录和云端用户画像存储 API。现在系统会用 NewsAPI、公开 RSS 和本地摘要兜底。</p><div className="api-list"><span>DEEPSEEK_API_KEY</span><span>OPENAI_API_KEY</span><span>NEWS_API_KEY</span><span>PUSH_WEBHOOK_URL</span></div></section><section className="module-card danger-zone"><h3>本地数据</h3><p>清除 localStorage 中的兴趣、反馈、设置和缓存日报。</p><button onClick={resetProduct}>重置产品数据</button></section></>;
}

function RightSummary({ activeView, selectedDomains, entities, settings, unreadAlerts }) { const titleMap = { alerts: '快讯概览', interests: '兴趣输入', profile: '历史点赞', settings: '系统状态' }; return <section className="detail-panel"><span className="detail-tag">{titleMap[activeView]}</span><h2>{titleMap[activeView]}</h2><p className="detail-text">当前关注 {selectedDomains.length} 个领域、{entities.length} 个实体；日报推送时间为 {settings.pushTime}。</p><div className="summary-list"><p><ShieldCheck size={16} /> 快讯未读：{unreadAlerts}</p><p><Clock size={16} /> 摘要长度：{settings.summaryLength}</p><p><Bot size={16} /> 后续可接入真实 API 替换当前实现。</p></div></section>; }
function PageTitle({ title, subtitle, action }) { return <header className="topbar"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</header>; }
function SectionCard({ title, icon: Icon, count, children, tone }) { return <section className={`section-card ${tone || ''}`}><div className="section-title"><span><Icon size={18} />{title}</span><em>{count} 条</em></div><div className="story-list">{children}</div></section>; }
function StoryRow({ story, active, onOpen, feedback, submitFeedback, addCorrection, compact }) { return <article className={`story-row ${active ? 'active' : ''} ${compact ? 'compact-row' : ''}`} onClick={() => onOpen(story.id)}><div className="story-copy"><div className="story-headline"><h3>{story.title}</h3><span>{story.tag || story.domain}</span></div><p>{story.summary}</p><div className="story-meta"><span>{story.source}</span><span>{story.time}</span></div><div className="feedback-mini" onClick={(event) => event.stopPropagation()}><button className={feedback === 'up' ? 'chosen' : ''} onClick={() => submitFeedback(story.id, 'up')} aria-label="有帮助"><ThumbsUp size={15} /></button><button className={feedback === 'down' ? 'chosen' : ''} onClick={() => submitFeedback(story.id, 'down')} aria-label="没帮助"><ThumbsDown size={15} /></button>{addCorrection ? <button onClick={() => addCorrection(story, 'more')} aria-label="类似多一点">多</button> : null}{addCorrection ? <button onClick={() => addCorrection(story, 'less')} aria-label="这类少一点">少</button> : null}</div></div>{compact ? null : <img src={story.image} alt="" />}</article>; }function HotList({ briefs }) { return <section className="section-card compact"><div className="section-title"><span><Zap size={18} />热点速览</span><em>{briefs.length} 条</em></div><div className="hot-grid">{briefs.map((item) => <a className="hot-item" key={`${item.title}-${item.source}`} href={item.url || '#'} target="_blank" rel="noreferrer"><strong>{item.title}</strong><span>{item.source} · {item.time}</span></a>)}</div></section>; }
function MoodIndex({ mood }) { return <section className="section-card mood-card"><div className="section-title"><span><ChartNoAxesColumn size={18} />今日情绪指数</span></div><div className="mood-content"><div><strong>{mood.label}</strong><p>正面 {mood.positive}% · 中性 {mood.neutral}% · 负面 {mood.negative}%</p></div><div className="sparkline" aria-hidden="true"><span /><span /><span /><span /><span /><span /><span /></div></div></section>; }
function StoryDetail({ story, feedback, submitFeedback }) { return <section className="detail-panel"><div className="detail-toolbar"><button><ChevronLeft size={17} /> 返回</button><div><Bookmark size={17} /><Search size={17} /></div></div><span className="detail-tag">{story.tag}</span><h2>{story.title}</h2><div className="story-meta detail-meta"><span>{story.source}</span><span>{story.time}</span></div><div className="why-box"><strong>一句话摘要</strong><p>{story.summary}</p></div><h3>详细摘要</h3><p className="detail-text">{story.detail}</p><h3>原文链接</h3><a className="source-link" href={story.url} target="_blank" rel="noreferrer">{story.url}<ExternalLink size={16} /></a><p className="reason-line">推荐原因：{story.why}</p><div className="detail-feedback"><span>这条新闻对你有帮助吗？</span><div><button className={feedback === 'up' ? 'chosen' : ''} onClick={() => submitFeedback(story.id, 'up')}><ThumbsUp size={17} /></button><button className={feedback === 'down' ? 'chosen' : ''} onClick={() => submitFeedback(story.id, 'down')}><ThumbsDown size={17} /></button></div></div></section>; }
function formatLocalTime(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '刚刚' : `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`; }
function EmptyState({ title, text }) { return <section className="module-card empty-state"><h3>{title}</h3><p>{text}</p></section>; }
function buildLocalAlerts(stories) { return stories.slice(0, 5).map((story, index) => ({ id: `local-alert-${story.id}`, title: story.title, summary: story.summary, url: story.url, time: story.time, severity: index < 2 ? 'high' : 'medium', severityLabel: index < 2 ? '重大' : '关注' })); }
