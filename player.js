const API_KEY = 'f305b99acf35fac4288303dfe41169d9';
  let currentMode = 'movie', activeId = null, currentS = 1, currentE = 1, currentPage = 1, totalPages = 1;
  let userData = { pfp: '', name: 'GUEST', history: [] };
  let streamingSources = [];
  let dom = {};
  const WALLPAPER_PRESETS = {
    tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deceeaf7?auto=format&fit=crop&w=1920&q=80',
    shrine: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1920&q=80',
    studio: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=1920&q=80'
  };
  async function initApp() {
   dom = {
    grid: document.getElementById('iconGrid'),
    pageLabel: document.getElementById('pageNumber'),
    prevBtn: document.querySelector("button[onclick='changePage(-1)']"),
    nextBtn: document.querySelector("button[onclick='changePage(1)']"),
    sidebar: document.getElementById('sidebar'),
    search: document.getElementById('movieSearch'),
    genre: document.getElementById('genreSelect'),
    age: document.getElementById('ageSelect'),
    sort: document.getElementById('sortSelect'),
    year: document.getElementById('yearSelect'),
    rating: document.getElementById('ratingSelect'),
    runtime: document.getElementById('runtimeSelect'),
    provider: document.getElementById('providerSelect'),
    pageSize: document.getElementById('pageSize'),
    player: document.getElementById('moviePlayer'),
    playerWrapper: document.getElementById('playerWrapper'),
    playerBox: document.getElementById('playerBox'),
    serverSelect: document.getElementById('serverSelect'),
    detailModal: document.getElementById('detailModal'),
    detailContent: document.getElementById('detailContent'),
    tvBrowser: document.getElementById('tvBrowser'),
    seasonChips: document.getElementById('seasonChips'),
    episodeChips: document.getElementById('episodeChips'),
    recommendGrid: document.getElementById('recommendGrid'),
    wallpaper: document.getElementById('bg-wallpaper'),
    wallSelect: document.getElementById('wallSelect'),
    localSection: document.getElementById('localSection'),
    pfpInput: document.getElementById('pfp-input'),
    pfpDisplay: document.getElementById('pfp-display'),
    usernameDisplay: document.getElementById('username-display'),
    usernameInput: document.getElementById('username-input'),
    customWallInput: document.getElementById('custom-wall-input'),
    pageControls: document.getElementById('pageControls'),
    modeMovie: document.getElementById('modeMovie'),
    modeTv: document.getElementById('modeTv'),
    navHistory: document.getElementById('navHistory')
   };
   dom.usernameDisplay.addEventListener('click', () => {
    dom.usernameDisplay.style.display = 'none';
    dom.usernameInput.style.display = 'inline-block';
    dom.usernameInput.value = userData.name;
    dom.usernameInput.focus();
   });
   dom.usernameInput.addEventListener('blur', saveNewName);
   dom.usernameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') saveNewName();
   });
   const saved = localStorage.getItem('cinemaHubData');
   if(saved) userData = JSON.parse(saved);
   if(userData.pfp) dom.pfpDisplay.src = userData.pfp;
   dom.usernameDisplay.innerText = userData.name;
   const savedWall = localStorage.getItem('ch_wallpaper') || 'none';
   dom.wallSelect.value = savedWall;
   applyThemeWallpaper(savedWall);
   updateAgeMenu();
   await updateGenreList();
   await Promise.all([loadCustomSources(), loadPopular()]);
   document.addEventListener('click', (e) => {
    if (dom.sidebar.classList.contains('open') && !dom.sidebar.contains(e.target) && e.target.id !== 'menuToggle') {
     dom.sidebar.classList.remove('open');
    }
   });
   dom.sidebar.querySelectorAll('select, input, button').forEach(el => {
    el.addEventListener('click', (e) => e.stopPropagation());
   });
   setTimeout(checkCloudflareDomain, 2000);
  }
  function saveNewName() {
   const newName = dom.usernameInput.value.trim();
   if (newName) {
    userData.name = newName;
    dom.usernameDisplay.innerText = newName;
    localStorage.setItem('cinemaHubData', JSON.stringify(userData));
   }
   dom.usernameInput.style.display = 'none';
   dom.usernameDisplay.style.display = 'inline-block';
  }
  function applyThemeWallpaper(preset) {
    dom.localSection.style.display = preset === 'local' ? 'block' : 'none';
    if (preset === 'local') {
      const savedLocal = localStorage.getItem('ch_local_wallpaper');
      if (savedLocal) {
        setAndLoadWallpaper(savedLocal);
        document.body.classList.add('has-wallpaper');
      } else {
        dom.wallpaper.style.backgroundImage = 'none';
        document.body.classList.remove('has-wallpaper');
      }
    } else if (preset === 'none') {
      dom.wallpaper.style.backgroundImage = 'none';
      document.body.classList.remove('has-wallpaper');
    } else {
      const url = WALLPAPER_PRESETS[preset];
      if (url) {
        setAndLoadWallpaper(url);
        document.body.classList.add('has-wallpaper');
      }
    }
  }
  function setAndLoadWallpaper(url) {
    const img = new Image();
    img.src = url;
    img.onload = () => {
      dom.wallpaper.style.backgroundImage = `url('${url}')`;
    };
  }
  function changeWallpaperPreset(val) {
    localStorage.setItem('ch_wallpaper', val);
    applyThemeWallpaper(val);
  }
  function uploadLocalWallpaper(e) {
    const file = e.target.files[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setAndLoadWallpaper(objectUrl);
    document.body.classList.add('has-wallpaper');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        localStorage.setItem('ch_local_wallpaper', reader.result);
      } catch (err) {
        console.warn("File is too large to cache in LocalStorage. It will remain active during this browser session.");
      }
    };
    reader.readAsDataURL(file);
  }
  async function loadCustomSources() {
    const fallbackSources = [
      { "name": "Source 1", "movie": "https://www.vidcore.org/embed/movie/{id}", "tv": "https://www.vidcore.org/embed/tv/{id}/{s}/{e}?autoPlay=true&nextEpisode=true" },
      { "name": "Source 2", "movie": "https://vidlink.pro/movie/{id}?primaryColor=ffffff", "tv": "https://vidlink.pro/tv/{id}/{s}/{e}?primaryColor=ffffff" },
      { "name": "Source 3", "movie": "https://vidsrc-embed.ru/embed/movie/{id}", "tv": "https://vidsrc-embed.ru/embed/tv/{id}&sea={s}&epi={e}" },
      { "name": "Source 4", "movie": "https://www.2embed.cc/embed/{id}", "tv": "https://www.2embed.cc/embedtv/{id}/{s}/{e}" },
      { "name": "Source 5", "movie": "https://www.NontonGo.win/embed/movie/{id}", "tv": "https://www.NontonGo.win/embed/tv/{id}&s={s}&e={e}" }
    ];
   try {
    const response = await fetch(`https://api.npoint.io/2a5e993236e190ce47f6?t=${Date.now()}`);
    if (!response.ok) throw new Error(`${response.status}`);
    const data = await response.json();
    streamingSources = (data && Array.isArray(data.sources) && data.sources.length > 0) ? data.sources : fallbackSources;
   } catch (err) {
    console.error("Custom sources fallback:", err);
    streamingSources = fallbackSources;
   }
   buildServerDropdown();
  }
  const buildServerDropdown = () => {
   if (!dom.serverSelect) return;
   dom.serverSelect.innerHTML = streamingSources.map((src, i) => `<option value="${i}">${src.name || `Source ${i + 1}`}</option>`).join('');
  };
  function playSource() {
   const source = streamingSources[dom.serverSelect.value];
   if (!source) return;
   dom.player.src = (currentMode === 'movie' ? source.movie : source.tv)
    .replace('{id}', activeId).replace('{s}', currentS).replace('{e}', currentE);
  }
  function checkCloudflareDomain() {
   const testScript = document.createElement('script');
   testScript.src = 'https://static.cloudflareinsights.com/beacon.min.js';
   testScript.async = true;
   testScript.onerror = () => testScript.remove();
   testScript.onload = () => showAdBlockWarning();
   document.head.appendChild(testScript);
  }
  function showAdBlockWarning() {
   const ua = navigator.userAgent.toLowerCase();
   const link = ua.includes("firefox") ? "https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/"
              : ua.includes("chrome") ? "https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh"
              : ua.includes("safari") ? "https://apps.apple.com/us/app/ublock-origin-lite/id6745342698"
              : ua.includes("edg/") ? "https://microsoftedge.microsoft.com/addons/detail/ublock-origin/odfafbhnmimhpciafoekclompfbgmbee"
              : "https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh";
   const overlay = document.createElement('div');
   overlay.id = "ab-overlay";
   overlay.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); z-index:9998; display:flex; align-items:center; justify-content:center;";
   overlay.innerHTML = `
    <div style="background:#111; border:1px solid #333; padding:40px; border-radius:20px; width:90%; max-width:450px; text-align:center; box-shadow:0 25px 50px rgba(0,0,0,0.5);">
     <div style="font-size:2rem; margin-bottom:20px;">🛡️</div>
     <h2 style="margin:0 0 10px 0; font-family:sans-serif; letter-spacing:1px; color:#fff;">AdBlock Recommendation</h2>
     <p style="color:#888; font-size:14px; line-height:1.6; margin-bottom:25px;">Some of the Sources have Ads and Redirects. <br>To remove Ads and Redirects from the sources, we recommend the usage of <b>uBlock Origin</b>.</p>
     <div style="display:flex; flex-direction:column; gap:12px;">
      <a href="${link}" target="_blank" style="background:#fff; color:#000; text-decoration:none; padding:12px; border-radius:8px; font-weight:bold; font-size:13px; text-transform:uppercase;">Get Extension</a>
      <button onclick="document.getElementById('ab-overlay').remove()" style="background:transparent; border:none; color:#555; cursor:pointer; font-size:12px; text-decoration:underline;">Continue without protection</button>
     </div>
    </div>`;
   document.body.appendChild(overlay);
  }
  const updateAgeMenu = () => {
   if(!dom.age) return;
   dom.age.innerHTML = currentMode === 'movie'
    ? '<option value="">Age Rating</option><option value="G">G</option><option value="PG">PG</option><option value="PG-13">PG-13</option><option value="R">R</option>'
    : '<option value="">Age Rating</option><option value="TV-G">TV-G</option><option value="TV-PG">TV-PG</option><option value="TV-14">TV-14</option><option value="TV-MA">TV-MA</option>';
  };
  async function loadPopular() {
   if(!dom.grid) return;
   const q = dom.search.value;
   const multiplier = parseInt(dom.pageSize.value);
   dom.grid.innerHTML = "";
   dom.pageLabel.innerText = currentPage;
   dom.prevBtn.disabled = (currentPage === 1);
   const fetchList = [];
   for(let i=0; i < multiplier; i++) {
    let apiPage = (currentPage - 1) * multiplier + (i + 1);
    let url, params = new URLSearchParams({ api_key: API_KEY, page: apiPage });
    if(q) {
     url = `https://api.themoviedb.org/3/search/${currentMode}`;
     params.append('query', q);
    } else {
     url = `https://api.themoviedb.org/3/discover/${currentMode}`;
     let sortVal = dom.sort.value;
     if(sortVal === 'newest') sortVal = currentMode === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc';
     if(sortVal === 'revenue') sortVal = currentMode === 'movie' ? 'revenue.desc' : 'popularity.desc';
     params.append('sort_by', sortVal);
     if(dom.genre.value) params.append('with_genres', dom.genre.value);
     if(dom.age.value) { params.append('certification_country', 'US'); params.append('certification', dom.age.value); }
     if(dom.rating.value) { params.append('vote_average.gte', dom.rating.value); params.append('vote_count.gte', '200'); }
     if(dom.runtime.value) params.append('with_runtime.lte', dom.runtime.value);
     if(dom.provider.value) { params.append('with_watch_providers', dom.provider.value); params.append('watch_region', 'US'); }
     let year = dom.year.value;
     if(year) {
      if(year.includes('s')) {
       let start = year.replace('s', '');
       let field = currentMode === 'movie' ? 'primary_release_date' : 'first_air_date';
       params.append(`${field}.gte`, `${start}-01-01`);
       params.append(`${field}.lte`, `${parseInt(start) + 9}-12-31`);
      } else {
       params.append(currentMode === 'movie' ? 'primary_release_year' : 'first_air_date_year', year);
      }
     }
    }
    fetchList.push(fetch(`${url}?${params.toString()}`).then(r => r.json()));
   }
   try {
    const results = await Promise.all(fetchList);
    if(results[0]?.total_pages) totalPages = Math.floor(results[0].total_pages / multiplier);
    dom.nextBtn.disabled = (currentPage >= totalPages);
    const fragment = document.createDocumentFragment();
    results.forEach(data => {
     if(!data.results) return;
     data.results.forEach(item => {
      if(!item.poster_path) return;
      const div = document.createElement('div');
      div.className = 'movie-card';
      div.onclick = () => openDetail(item.id, currentMode);
      div.innerHTML = `<img class="movie-icon" loading="lazy" src="https://image.tmdb.org/t/p/w342${item.poster_path}">`;
      fragment.appendChild(div);
     });
    });
    dom.grid.appendChild(fragment);
   } catch(e) { console.error(e); }
  }
  function changePage(dir) {
   let nextStep = currentPage + dir;
   if(nextStep > 0 && nextStep <= totalPages) { currentPage = nextStep; loadPopular(); window.scrollTo(0,0); }
  }
  const resetAndLoad = () => { currentPage = 1; loadPopular(); };
  async function openDetail(id, mode) {
   activeId = id; currentMode = mode;
   const res = await fetch(`https://api.themoviedb.org/3/${currentMode}/${id}?api_key=${API_KEY}&append_to_response=release_dates,content_ratings,recommendations`);
   const data = await res.json();
   const rec = userData.history.find(h => h.id === id);
   currentS = rec?.lastS || 1; currentE = rec?.lastE || 1;
   const release = currentMode === 'movie' ? data.release_dates?.results.find(i => i.iso_3166_1 === "US") : data.content_ratings?.results.find(i => i.iso_3166_1 === "US");
   const cert = release ? (currentMode === 'movie' ? release.release_dates[0].certification : release.rating) : "NR";
   dom.detailContent.innerHTML = `
    <div class="detail-header">
     <img src="https://image.tmdb.org/t/p/w500${data.poster_path}" class="detail-poster">
     <div class="detail-info">
      <h1 style="font-size:3rem; margin:0;">${data.title || data.name}</h1>
      <div style="margin:15px 0;"><span class="rating-badge">${cert || 'NR'}</span> ⭐ ${data.vote_average.toFixed(1)}</div>
      <p style="color:#888;">${data.overview}</p>
      <button id="mainPlayBtn" onclick="startStream(${currentS},${currentE})" style="background:#fff; color:#000; border:none; padding:15px 45px; border-radius:30px; font-weight:900; cursor:pointer;">${currentMode === 'tv' ? 'PLAY S'+currentS+' E'+currentE : 'PLAY MOVIE'}</button>
     </div>
    </div>`;
   dom.tvBrowser.style.display = currentMode === 'tv' ? 'block' : 'none';
   if(currentMode === 'tv') loadSeasons(data.seasons);
   dom.recommendGrid.innerHTML = "";
   if(data.recommendations?.results) {
    const recFragment = document.createDocumentFragment();
    data.recommendations.results.slice(0, 6).forEach(s => {
     if(s.poster_path) {
      const img = document.createElement('img');
      img.src = `https://image.tmdb.org/t/p/w200${s.poster_path}`;
      img.style.cssText = "width:100%; border-radius:12px; cursor:pointer;";
      img.onclick = () => openDetail(s.id, currentMode);
      recFragment.appendChild(img);
     }
    });
    dom.recommendGrid.appendChild(recFragment);
   }
   dom.detailModal.style.display = 'flex';
  }
  function loadSeasons(seasons) {
   dom.seasonChips.innerHTML = "";
   const fragment = document.createDocumentFragment();
   seasons.filter(s => s.season_number > 0).forEach(s => {
    const btn = document.createElement('div');
    btn.className = 'selector-chip' + (s.season_number === currentS ? ' active' : '');
    btn.innerText = `Season ${s.season_number}`;
    btn.onclick = () => {
     document.querySelectorAll('#seasonChips .selector-chip').forEach(c => c.classList.remove('active'));
     btn.classList.add('active');
     loadEpisodes(s.season_number);
    };
    fragment.appendChild(btn);
   });
   dom.seasonChips.appendChild(fragment);
   loadEpisodes(currentS);
  }
  async function loadEpisodes(sNum) {
   const res = await fetch(`https://api.themoviedb.org/3/tv/${activeId}/season/${sNum}?api_key=${API_KEY}`);
   const data = await res.json();
   dom.episodeChips.innerHTML = "";
   const fragment = document.createDocumentFragment();
   data.episodes.forEach(e => {
    const btn = document.createElement('div');
    btn.className = 'selector-chip' + (e.episode_number === currentE ? ' active' : '');
    btn.innerText = `E${e.episode_number}`;
    btn.onclick = () => {
     currentS = sNum; currentE = e.episode_number;
     document.getElementById('mainPlayBtn').innerText = `PLAY S${currentS} E${currentE}`;
     startStream(currentS, currentE);
    };
    fragment.appendChild(btn);
   });
   dom.episodeChips.appendChild(fragment);
  }
  function startStream(s, e) {
   currentS = s; currentE = e;
   const title = document.querySelector('h1').innerText;
   const poster = document.querySelector('.detail-poster').getAttribute('src').split('w500')[1];
   userData.history = userData.history.filter(h => h.id !== activeId);
   userData.history.unshift({id: activeId, lastS: s, lastE: e, title: title, poster_path: poster, mode: currentMode});
   localStorage.setItem('cinemaHubData', JSON.stringify(userData));
   closeDetail();
   dom.playerWrapper.style.display = 'flex';
   buildServerDropdown();
   playSource();
  }
  function toggleFullScreen() {
   if (!document.fullscreenElement) dom.playerBox.requestFullscreen().catch(err => console.error(err.message));
   else document.exitFullscreen();
  }
  function setMode(m) {
   currentMode = m; currentPage = 1;
   document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
   document.getElementById(m === 'movie' ? 'modeMovie' : 'modeTv').classList.add('active');
   dom.pageControls.style.display = 'flex';
   updateAgeMenu(); updateGenreList(); loadPopular(); toggleSidebar();
  }
  function showHistory() {
   toggleSidebar();
   document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
   dom.navHistory.classList.add('active');
   dom.pageControls.style.display = 'none';
   dom.grid.innerHTML = "";
   const fragment = document.createDocumentFragment();
   userData.history.forEach(item => {
    const div = document.createElement('div');
    div.className = 'movie-card';
    div.onclick = () => openDetail(item.id, item.mode);
    div.innerHTML = `<img class="movie-icon" src="https://image.tmdb.org/t/p/w342${item.poster_path}">`;
    fragment.appendChild(div);
   });
   dom.grid.appendChild(fragment);
  }
  const toggleSidebar = (e) => { if(e) e.stopPropagation(); dom.sidebar.classList.toggle('open'); };
  const closeDetail = () => dom.detailModal.style.display = 'none';
  const closePlayer = () => {
   dom.playerWrapper.style.display = 'none';
   dom.player.src = 'about:blank';
  };
  async function updateGenreList() {
   if(!dom.genre) return;
   const res = await fetch(`https://api.themoviedb.org/3/genre/${currentMode}/list?api_key=${API_KEY}`);
   const data = await res.json();
   dom.genre.innerHTML = '<option value="">All Genres</option>' + data.genres.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
  }
  function updatePFP(e) {
   const r = new FileReader();
   r.onload = () => {
    userData.pfp = r.result;
    dom.pfpDisplay.src = r.result;
    localStorage.setItem('cinemaHubData', JSON.stringify(userData));
   };
   r.readAsDataURL(e.target.files[0]);
  }