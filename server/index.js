import 'dotenv/config';
import express from 'express';
import Parser from 'rss-parser';

const app = express();
const parser = new Parser({ timeout: 6000 });
const PORT = process.env.PORT || 8787;

app.use(express.json());

const domainMap = {
  ai: { name: 'AI', queries: ['人工智能 OR AI OR 大模型 OR OpenAI OR DeepSeek'], weight: 0.95 },
  tech: { name: '科技', queries: ['科技 OR 芯片 OR 苹果 OR 微软 OR 英伟达'], weight: 0.82 },
  game: { name: '游戏', queries: ['游戏 OR 黑神话悟空 OR 任天堂 OR PlayStation'], weight: 0.72 },
  finance: { name: '财经', queries: ['财经 OR 股票 OR 比特币 OR 美联储'], weight: 0.48 },
  politics: { name: '政治', queries: ['政策 OR 政府 OR 国际关系'], weight: 0.42 },
  sports: { name: '体育', queries: ['体育 OR 足球 OR NBA'], weight: 0.32 },
  entertainment: { name: '娱乐', queries: ['电影 OR 音乐 OR 综艺'], weight: 0.28 },
  world: { name: '国际', queries: ['国际 OR 全球 OR 美国 OR 欧洲'], weight: 0.58 }
};

const newsApiQueries = {
  ai: 'artificial intelligence OR OpenAI OR DeepSeek OR large language model',
  tech: 'technology OR chips OR Nvidia OR Microsoft OR Apple',
  game: 'gaming OR PlayStation OR Nintendo OR Steam',
  finance: 'business OR bitcoin OR stock market OR Federal Reserve',
  politics: 'policy OR government OR election',
  sports: 'sports OR football OR NBA',
  entertainment: 'entertainment OR movie OR music',
  world: 'world OR global OR international'
};
const fallbackImages = {
  ai: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=420&q=80',
  tech: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=420&q=80',
  game: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=420&q=80',
  finance: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=420&q=80',
  world: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=420&q=80'
};

const sourceImage = fallbackImages.ai;

const rssSources = [
  { url: 'https://techcrunch.com/feed/', domainId: 'ai', section: 'ai', source: 'TechCrunch' },
  { url: 'https://hnrss.org/frontpage', domainId: 'tech', section: 'tech', source: 'Hacker News' },
  { url: 'https://hnrss.org/newest', domainId: 'tech', section: 'tech', source: 'Hacker News' },
  { url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', domainId: 'finance', section: 'finance', source: 'CoinDesk' },
  { url: 'https://www.gamespot.com/feeds/mashup/', domainId: 'game', section: 'game', source: 'GameSpot' },
  { url: 'https://www.polygon.com/rss/index.xml', domainId: 'game', section: 'game', source: 'Polygon' }
];

const seedItems = [
  { title: 'OpenAI 推出新的 Agent 工具链，强化网页任务执行能力', content: 'OpenAI 发布新的 Agent 工具链，面向浏览器任务、资料整理和多步骤执行场景，强调可控性和安全边界。', source: 'Seed News', url: 'https://example.com/openai-agent', domainId: 'ai', section: 'ai', isoDate: new Date().toISOString() },
  { title: '英伟达公布新一代推理芯片路线图，主打低延迟和低功耗', content: '英伟达更新推理芯片路线图，重点覆盖企业私有化部署、边缘推理和多模态应用。', source: 'Seed News', url: 'https://example.com/nvidia-inference', domainId: 'tech', section: 'tech', isoDate: new Date().toISOString() },
  { title: '《黑神话：悟空》资料片传出新进展，社区关注度升温', content: '多家游戏媒体关注国产动作游戏资料片进展，玩家社区围绕新地图和 Boss 机制展开讨论。', source: 'Seed News', url: 'https://example.com/wukong-update', domainId: 'game', section: 'game', isoDate: new Date().toISOString() },
  { title: '比特币价格波动加剧，市场关注美联储利率信号', content: '加密资产市场波动扩大，投资者继续关注宏观流动性和监管政策变化。', source: 'Seed News', url: 'https://example.com/bitcoin-market', domainId: 'finance', section: 'finance', isoDate: new Date().toISOString() }
];

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, llm: getLlmProvider() || 'fallback' });
});

app.get('/api/brief', async (request, response) => {
  try {
    const domains = parseDomains(request.query.domains);
    const brief = await generateBrief(domains);
    response.json(brief);
  } catch (error) {
    console.error(error);
    response.status(500).json({ message: '日报生成失败', detail: error.message });
  }
});

app.get('/api/alerts', async (request, response) => {
  try {
    const domains = parseDomains(request.query.domains);
    const rawItems = await fetchNewsPool(domains);
    const ranked = dedupeByTitle(rawItems).sort((a, b) => scoreNews(b, domains) - scoreNews(a, domains));
    const alerts = ranked.slice(0, 8).map((item, index) => ({
      id: `alert-${item.id}`,
      title: item.title,
      summary: fallbackSummary(item),
      source: item.source,
      url: item.url,
      time: formatTime(item.isoDate),
      domain: item.domain,
      severity: index < 2 ? 'high' : index < 5 ? 'medium' : 'low',
      severityLabel: index < 2 ? '重大' : index < 5 ? '关注' : '普通'
    }));
    response.json({ generatedAt: new Date().toISOString(), alerts });
  } catch (error) {
    console.error(error);
    response.status(500).json({ message: '快讯生成失败', detail: error.message });
  }
});
async function generateBrief(domainIds) {
  const rawItems = await fetchNewsPool(domainIds);
  const deduped = dedupeByTitle(rawItems);
  const ranked = deduped.sort((a, b) => scoreNews(b, domainIds) - scoreNews(a, domainIds));
  const selected = selectStories(ranked, domainIds);
  const summarized = await summarizeStories(selected);
  const briefs = ranked
    .filter((item) => !selected.some((story) => story.id === item.id))
    .slice(0, 8)
    .map((item) => ({ title: item.title, source: item.source, time: formatTime(item.isoDate), url: item.url, domain: item.domain, content: item.content }));
  const localizedBriefs = await localizeBriefs(briefs);
  const radarRaw = ranked
    .filter((item) => !selected.some((story) => story.id === item.id))
    .slice(0, 30)
    .map((item) => attachFallbackSummary(item));
  const radar = await localizeRadarItems(radarRaw);

  return {
    generatedAt: new Date().toISOString(),
    dateLabel: formatDateLabel(new Date()),
    domains: domainIds,
    stories: summarized,
    briefs: localizedBriefs,
    radar,
    mood: calculateMood([...summarized, ...briefs]),
    provider: getLlmProvider() || 'extractive-fallback'
  };
}

function parseDomains(value) {
  const requested = String(value || 'ai,tech,game').split(',').map((item) => item.trim()).filter(Boolean);
  const valid = requested.filter((id) => domainMap[id]);
  return valid.length ? valid : ['ai', 'tech', 'game'];
}

async function fetchNewsPool(domainIds) {
  const selectedSources = rssSources.filter((source) => domainIds.includes(source.domainId) || ['ai', 'tech'].includes(source.domainId));
  const tasks = selectedSources.map((source) => fetchRssSource(source));
  for (const domainId of domainIds) tasks.push(fetchNewsApi(domainId));
  tasks.push(fetchGoogleNews('AI OR OpenAI OR DeepSeek', 'headline', 'ai'));
  const results = await Promise.allSettled(tasks);
  const liveItems = results.flatMap((result) => result.status === 'fulfilled' ? result.value : []);
  const seeds = seedItems.filter((item) => domainIds.includes(item.domainId) || item.domainId === 'ai').map((item, index) => normalizeSeed(item, index));
  return [...liveItems, ...seeds];
}

async function fetchNewsApi(domainId) {
  if (!process.env.NEWS_API_KEY) return [];
  const query = newsApiQueries[domainId] || newsApiQueries.tech;
  const url = new URL('https://newsapi.org/v2/everything');
  url.searchParams.set('q', query);
  url.searchParams.set('language', 'en');
  url.searchParams.set('sortBy', 'publishedAt');
  url.searchParams.set('pageSize', '12');
  url.searchParams.set('apiKey', process.env.NEWS_API_KEY);
  const result = await fetch(url, { headers: { 'User-Agent': 'ai-briefing-mvp/1.0' } });
  if (!result.ok) throw new Error(`NewsAPI request failed: ${result.status}`);
  const data = await result.json();
  return (data.articles || []).filter((item) => item.title && item.url).map((item, index) => ({
    id: stableId(`newsapi-${domainId}-${item.url}-${index}`),
    title: cleanText(item.title),
    rawTitle: item.title || '',
    content: cleanText(item.description || item.content || item.title || ''),
    source: item.source?.name || 'NewsAPI',
    url: item.url,
    isoDate: item.publishedAt || new Date().toISOString(),
    section: domainId,
    domainId,
    domain: domainMap[domainId]?.name || '热点',
    tag: domainMap[domainId]?.name || '热点',
    image: item.urlToImage || fallbackImages[domainId] || sourceImage
  }));
}

async function fetchRssSource(source) {
  const feed = await parser.parseURL(source.url);
  return feed.items.slice(0, 12).map((item, index) => normalizeRssItem(item, source, index));
}

async function fetchGoogleNews(query, section, domainId) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`;
  const feed = await parser.parseURL(url);
  return feed.items.slice(0, 10).map((item, index) => ({
    id: stableId(`${section}-${item.link || item.title}-${index}`),
    title: cleanText(item.title || '未命名新闻'),
    rawTitle: item.title || '',
    content: cleanText(item.contentSnippet || item.content || item.summary || ''),
    source: extractSource(item),
    url: item.link || '#',
    isoDate: item.isoDate || item.pubDate || new Date().toISOString(),
    section,
    domainId,
    domain: domainMap[domainId]?.name || '热点',
    tag: domainMap[domainId]?.name || '热点',
    image: fallbackImages[domainId] || sourceImage
  }));
}

function normalizeRssItem(item, source, index) {
  return {
    id: stableId(`${source.url}-${item.link || item.title}-${index}`),
    title: cleanText(item.title || '未命名新闻'),
    rawTitle: item.title || '',
    content: cleanText(item.contentSnippet || item.content || item.summary || ''),
    source: extractSource(item) || source.source,
    url: item.link || '#',
    isoDate: item.isoDate || item.pubDate || new Date().toISOString(),
    section: source.section,
    domainId: source.domainId,
    domain: domainMap[source.domainId]?.name || '热点',
    tag: domainMap[source.domainId]?.name || '热点',
    image: fallbackImages[source.domainId] || sourceImage
  };
}

function normalizeSeed(item, index) {
  return {
    id: stableId(`seed-${item.title}-${index}`),
    rawTitle: item.title,
    domain: domainMap[item.domainId]?.name || '热点',
    tag: domainMap[item.domainId]?.name || '热点',
    image: fallbackImages[item.domainId] || sourceImage,
    ...item
  };
}

function selectStories(items, domainIds) {
  const headlines = items.slice(0, 3).map((item) => ({ ...item, section: 'headline' }));
  const rest = items.filter((item) => !headlines.some((headline) => headline.id === item.id));
  const domainStories = domainIds.flatMap((domainId) => rest.filter((item) => item.domainId === domainId).slice(0, 3));
  return dedupeByTitle([...headlines, ...domainStories]).slice(0, 12);
}

async function summarizeStories(stories) {
  const provider = getLlmProvider();
  if (!provider) return stories.map((story) => attachFallbackSummary(story));
  const summarized = [];
  for (const story of stories) {
    summarized.push(await summarizeWithLlm(story).catch(() => attachFallbackSummary(story)));
  }
  return summarized;
}

async function summarizeWithLlm(story) {
  const provider = getLlmProvider();
  const apiKey = provider === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.OPENAI_API_KEY;
  const baseURL = provider === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
  const model = provider === 'deepseek' ? (process.env.DEEPSEEK_MODEL || 'deepseek-chat') : (process.env.OPENAI_MODEL || 'gpt-4o-mini');
  const prompt = `请基于新闻标题和正文生成严格 JSON，不要添加原文没有的信息。字段：title 中文新闻标题 12-28 字，summary 中文一句话摘要 15-30 字，detail 中文详细摘要 100-180 字，why 中文推荐原因 20-40 字。\n标题：${story.title}\n正文：${story.content || story.rawTitle}`;
  const result = await fetch(baseURL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
  });
  if (!result.ok) throw new Error(`LLM request failed: ${result.status}`);
  const data = await result.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  const parsed = JSON.parse(content);
  return { ...story, originalTitle: story.title, title: parsed.title || fallbackTitle(story), summary: parsed.summary || fallbackSummary(story), detail: parsed.detail || fallbackDetail(story), why: parsed.why || fallbackWhy(story), time: formatTime(story.isoDate) };
}



async function localizeRadarItems(items) {
  const provider = getLlmProvider();
  if (!provider || items.length === 0) return items.map((item) => ({ ...item, title: fallbackTitle(item), summary: fallbackSummary(item) }));
  try {
    const apiKey = provider === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.OPENAI_API_KEY;
    const baseURL = provider === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const model = provider === 'deepseek' ? (process.env.DEEPSEEK_MODEL || 'deepseek-chat') : (process.env.OPENAI_MODEL || 'gpt-4o-mini');
    const compact = items.map((item, index) => `${index + 1}. 标题：${item.originalTitle || item.title}\n内容：${item.content || item.summary || ''}`).join('\n');
    const prompt = `把下面新闻候选改写成中文，保留事实，不要扩写。返回严格 JSON：{"items":[{"title":"中文标题","summary":"中文一句话摘要"}]}。\n${compact}`;
    const result = await fetch(baseURL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
    });
    if (!result.ok) throw new Error(`LLM radar request failed: ${result.status}`);
    const data = await result.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    return items.map((item, index) => ({
      ...item,
      originalTitle: item.originalTitle || item.title,
      title: parsed.items?.[index]?.title || fallbackTitle(item),
      summary: parsed.items?.[index]?.summary || fallbackSummary(item)
    }));
  } catch {
    return items.map((item) => ({ ...item, title: fallbackTitle(item), summary: fallbackSummary(item) }));
  }
}
async function localizeBriefs(briefs) {
  const provider = getLlmProvider();
  if (!provider || briefs.length === 0) return briefs.map((item) => ({ ...item, title: fallbackTitle(item) }));
  try {
    const apiKey = provider === 'deepseek' ? process.env.DEEPSEEK_API_KEY : process.env.OPENAI_API_KEY;
    const baseURL = provider === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const model = provider === 'deepseek' ? (process.env.DEEPSEEK_MODEL || 'deepseek-chat') : (process.env.OPENAI_MODEL || 'gpt-4o-mini');
    const prompt = `把下面热点新闻标题改写成中文新闻标题，保留事实，不要扩写。返回严格 JSON：{"items":[{"title":"..."}]}。\n${briefs.map((item, index) => `${index + 1}. ${item.title}`).join('\n')}`;
    const result = await fetch(baseURL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
    });
    if (!result.ok) throw new Error(`LLM brief title request failed: ${result.status}`);
    const data = await result.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    return briefs.map((item, index) => ({ ...item, originalTitle: item.title, title: parsed.items?.[index]?.title || fallbackTitle(item) }));
  } catch {
    return briefs.map((item) => ({ ...item, title: fallbackTitle(item) }));
  }
}
function attachFallbackSummary(story) {
  return { ...story, originalTitle: story.title, title: fallbackTitle(story), summary: fallbackSummary(story), detail: fallbackDetail(story), why: fallbackWhy(story), time: formatTime(story.isoDate) };
}

function fallbackTitle(story) {
  const title = cleanText(story.title || '未命名新闻');
  if (/[^\x00-\x7F]/.test(title)) return trimSentence(title, 34);
  const dictionary = [
    ['OpenAI', 'OpenAI'], ['DeepSeek', 'DeepSeek'], ['AI', 'AI'], ['iPhone', 'iPhone'], ['Siri', 'Siri'],
    ['gaming', '游戏'], ['games', '游戏'], ['Bitcoin', '比特币'], ['stock', '股市'], ['Nvidia', '英伟达'],
    ['reported', '被曝'], ['launches', '发布'], ['coming', '即将推出'], ['wants', '希望'], ['bug', '漏洞']
  ];
  let translated = title;
  for (const [from, to] of dictionary) translated = translated.replace(new RegExp(from, 'gi'), to);
  return trimSentence(translated, 34);
}

function fallbackSummary(story) {
  const source = story.content || story.title;
  return trimSentence(source, 58) || story.title;
}

function fallbackDetail(story) {
  const text = `${story.content || story.title}。来源显示，这条新闻与${story.domain}领域相关，适合放入今日简报快速了解。建议点击原文核对完整上下文和最新进展。`;
  return trimSentence(text, 180);
}

function fallbackWhy(story) {
  return `与你选择的${story.domain}领域相关，且发布时间较新。`;
}

function scoreNews(item, domainIds) {
  const freshnessHours = Math.max(1, (Date.now() - new Date(item.isoDate).getTime()) / 36e5);
  const freshness = 16 / freshnessHours;
  const interest = domainIds.includes(item.domainId) ? (domainMap[item.domainId]?.weight || 0.5) * 10 : 2;
  const title = item.title.toLowerCase();
  const hotWords = ['发布', '宣布', '突破', '上涨', '下跌', 'openai', 'deepseek', '英伟达', 'ai'];
  const hot = hotWords.reduce((sum, word) => sum + (title.includes(word.toLowerCase()) ? 4 : 0), 0);
  return freshness + interest + hot;
}

function calculateMood(items) {
  const joined = JSON.stringify(items);
  const positive = ['增长', '突破', '发布', '成功', '提升', '上涨'].reduce((sum, word) => sum + countWord(joined, word), 0);
  const negative = ['下跌', '风险', '失败', '裁员', '下降', '争议'].reduce((sum, word) => sum + countWord(joined, word), 0);
  const positiveRate = Math.min(58, 38 + positive * 3);
  const negativeRate = Math.min(30, 14 + negative * 3);
  return { label: positiveRate >= 42 ? '偏正面' : '中性', positive: positiveRate, neutral: 100 - positiveRate - negativeRate, negative: negativeRate };
}

function getLlmProvider() {
  if (process.env.DEEPSEEK_API_KEY) return 'deepseek';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return null;
}

function extractSource(item) {
  return item.source?.['#'] || item.creator || 'Google News';
}

function dedupeByTitle(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = item.title.replace(/[\s｜|_-]/g, '').slice(0, 32);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cleanText(text) {
  return String(text || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function trimSentence(text, length) {
  const clean = cleanText(text);
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '刚刚';
  const hours = Math.max(0, Math.round((Date.now() - date.getTime()) / 36e5));
  if (hours < 1) return '刚刚';
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.round(hours / 24)} 天前`;
}

function formatDateLabel(date) {
  return `${date.getMonth() + 1}月${date.getDate()}日 星期${'日一二三四五六'[date.getDay()]}`;
}

function stableId(input) {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) hash = ((hash << 5) - hash + input.charCodeAt(index)) | 0;
  return `news-${Math.abs(hash)}`;
}

function countWord(text, word) {
  return text.split(word).length - 1;
}

app.listen(PORT, () => {
  console.log(`AI briefing API listening on http://localhost:${PORT}`);
});
