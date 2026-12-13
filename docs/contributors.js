// 贡献者页：实时读 GitHub；直连限流时走 ungh 代理，再退到本地缓存与内嵌快照。
(() => {
  const repo = document.body.dataset.repo;
  const wall = document.getElementById('wall');
  const meta = document.getElementById('contrib-meta');
  const teaserWall = document.getElementById('teaser-wall');
  const teaserMeta = document.getElementById('teaser-meta');
  const cacheKey = 'lakelight-contrib-' + repo;
  // 内嵌快照：抓取时 GitHub 的真实数据，仅在所有网络来源失败时使用。
  const SNAPSHOT = {
    'PCL.Swift': [['AnemoFlower', 169, 124678228], ['functy23', 120, 232149530], ['functy', 5, 124149170], ['wunanc', 2, 151381686], ['Zach677', 1, 104423295], ['yuanmua', 1, 113842379]],
    'BetterFI': [['huiyadanli', 2516, 15783049], ['functy23', 165, 232149530], ['mfkvfhpdx', 100, 6139062], ['physligl', 92, 181079228], ['emako', 83, 24737061], ['1004452714', 79, 28773469], ['zaodonganqi', 73, 131591012], ['FishmanTheMurloc', 70, 162452111], ['Ayu0K', 54, 152470574], ['kaedelcb', 51, 57870068], ['JamisHoo', 38, 6903080], ['Takaranoao', 38, 20073620], ['ShadowLemoon', 37, 119576779], ['ddaodan', 37, 40017293], ['Bedrockx', 33, 208377985], ['xytoki', 33, 7547189], ['Mr-Quin', 30, 8700123], ['Lightczx', 26, 36357191], ['MualaniMarine', 24, 25520958], ['lwh9346', 24, 58882256], ['haokaiyang', 20, 10895490], ['jbcaaa', 18, 131173089], ['atiasn', 18, 25135479], ['Scarlet1ssimo', 15, 6814555], ['guamian1337', 14, 92618050], ['shatyuka', 13, 31368738], ['iris10086', 13, 93846901], ['breadgrocery', 12, 175570155], ['RRRR623', 11, 200630921], ['Patrick-Ze', 10, 19711799]],
  };

  function render(list, source) {
    const label = source === 'snapshot'
      ? `${list.length} 位贡献者 · 正在同步 GitHub…`
      : source === 'dead'
        ? `${list.length} 位贡献者 · 离线缓存`
        : source === 'proxy'
          ? `${list.length} 位贡献者 · 数据来自 GitHub（代理）`
          : `${list.length} 位贡献者 · 数据来自 GitHub`;
    if (meta) meta.textContent = label;
    if (teaserMeta) teaserMeta.textContent = label;
    if (teaserWall) {
      teaserWall.textContent = '';
      list.slice(0, 8).forEach(person => {
        const link = document.createElement('a');
        link.className = 'teaser-card';
        link.href = person.url || `https://github.com/${person.login}`;
        link.title = `${person.login} · ${person.contributions} 次提交`;
        const avatar = document.createElement('img');
        avatar.src = person.avatar || `https://github.com/${person.login}.png?size=96`;
        avatar.alt = '';
        avatar.loading = 'eager';
        avatar.width = 44;
        avatar.height = 44;
        avatar.addEventListener('error', () => {
          avatar.remove();
          const letter = document.createElement('span');
          letter.className = 'letter letter-sm';
          letter.textContent = person.login.charAt(0).toUpperCase();
          link.prepend(letter);
        });
        const name = document.createElement('span');
        name.textContent = person.login;
        link.append(avatar, name);
        teaserWall.append(link);
      });
    }
    if (!wall) return;
    wall.textContent = '';
    list.forEach((person, index) => {
      const link = document.createElement('a');
      link.className = 'contrib-card';
      link.href = person.url || `https://github.com/${person.login}`;
      link.style.setProperty('--i', Math.min(index, 11));
      const avatar = document.createElement('img');
      avatar.src = person.avatar || `https://github.com/${person.login}.png?size=160`;
      avatar.alt = '';
      avatar.loading = index < 12 ? 'eager' : 'lazy';
      avatar.width = 72;
      avatar.height = 72;
      avatar.addEventListener('error', () => {
        if (avatar.dataset.retry) {
          avatar.remove();
          const letter = document.createElement('span');
          letter.className = 'letter';
          letter.textContent = person.login.charAt(0).toUpperCase();
          link.prepend(letter);
          return;
        }
        avatar.dataset.retry = '1';
        avatar.src = `https://github.com/${person.login}.png?size=160`;
      });
      const name = document.createElement('strong');
      name.textContent = person.login;
      const count = document.createElement('span');
      count.textContent = `${person.contributions} 次提交`;
      link.append(avatar, name, count);
      wall.append(link);
    });
  }

  function readCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey));
      return cached && Array.isArray(cached.list) ? cached : null;
    } catch {
      return null;
    }
  }
  function writeCache(list) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), list }));
    } catch { /* 隐私模式下忽略 */ }
  }
  const fromApi = people => people
    .filter(person => person.type !== 'Bot' && !person.login.endsWith('[bot]'))
    .map(person => ({ login: person.login, contributions: person.contributions, id: person.id, avatar: person.avatar_url, url: person.html_url }));
  const fromUngh = people => people.map(person => ({ login: person.username, contributions: person.contributions, id: person.id }));
  const fromSnapshot = rows => rows.map(([login, contributions, id]) => ({ login, contributions, id }));

  async function load() {
    const cached = readCache();
    if (cached && Date.now() - cached.t < 6 * 3600 * 1000) render(cached.list, 'cache');
    else render(fromSnapshot(SNAPSHOT[repo]), 'snapshot');
    try {
      const response = await fetch(`https://api.github.com/repos/LakelightLily-Studio/${repo}/contributors?per_page=100`);
      if (response.ok) {
        const list = fromApi(await response.json());
        writeCache(list);
        render(list, 'live');
        return;
      }
    } catch { /* 直连失败走代理 */ }
    try {
      const response = await fetch(`https://ungh.cc/repos/LakelightLily-Studio/${repo}/contributors`);
      if (response.ok) {
        const list = fromUngh((await response.json()).contributors);
        writeCache(list);
        render(list, 'proxy');
        return;
      }
    } catch { /* 代理失败走缓存 */ }
    if (cached) render(cached.list, 'cache');
    else render(fromSnapshot(SNAPSHOT[repo]), 'dead');
  }
  load();
})();
