const { ipcRenderer } = require('electron');
const TMDB_KEY = "c3515fdc674ea2bd7b514f4bc3616a4a"; 
const TMDB_BASE = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p/";

let currentMedia = { id: null, type: null, title: null };
let homeDataCache = null;

window.onload = async () => {
    await fetchHomeData();
    document.getElementById('search-box').addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && e.target.value.trim() !== '') searchTMDB(e.target.value.trim());
    });
    setupImmersivePlayer();
};

function toggleAppFullscreen() {
    ipcRenderer.send('toggle-fullscreen');
}

function scrollToSection(id) {
    document.getElementById(id).scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function fetchHomeData() {
    try {
        const[trending, netflix, prime, disney, apple, topMovies, topTv] = await Promise.all([
            fetch(`${TMDB_BASE}/trending/all/week?api_key=${TMDB_KEY}`).then(r => r.json()),
            fetch(`${TMDB_BASE}/discover/tv?api_key=${TMDB_KEY}&with_networks=213&sort_by=popularity.desc`).then(r => r.json()), 
            fetch(`${TMDB_BASE}/discover/tv?api_key=${TMDB_KEY}&with_networks=1024&sort_by=popularity.desc`).then(r => r.json()), 
            fetch(`${TMDB_BASE}/discover/movie?api_key=${TMDB_KEY}&with_companies=2&sort_by=popularity.desc`).then(r => r.json()), 
            fetch(`${TMDB_BASE}/discover/tv?api_key=${TMDB_KEY}&with_networks=3186&sort_by=popularity.desc`).then(r => r.json()), 
            fetch(`${TMDB_BASE}/movie/top_rated?api_key=${TMDB_KEY}&region=US`).then(r => r.json()),
            fetch(`${TMDB_BASE}/tv/top_rated?api_key=${TMDB_KEY}&region=US`).then(r => r.json())
        ]);
        
        homeDataCache = { trending: trending.results, netflix: netflix.results, prime: prime.results, disney: disney.results, apple: apple.results, topMovies: topMovies.results, topTv: topTv.results };
        if(trending.results.length > 0) updateHero(trending.results[0]);
        
        buildRow('row-trending', trending.results);
        buildRow('row-netflix', netflix.results);
        buildRow('row-prime', prime.results);
        buildRow('row-disney', disney.results);
        buildRow('row-apple', apple.results);
        buildRow('row-movies', topMovies.results);
        buildRow('row-tv', topTv.results);
    } catch (e) { console.error(e); }
}

function goHome() {
    document.getElementById('search-box').value = '';
    document.getElementById('btn-back').style.display = 'none';
    document.getElementById('row-1-section').style.display = 'none';
    
    const homeSections =['row-trending-section', 'row-netflix-section', 'row-prime-section', 'row-disney-section', 'row-apple-section', 'row-movies-section', 'row-tv-section'];
    homeSections.forEach(id => { document.getElementById(id).style.display = 'block'; });
    
    if(homeDataCache && homeDataCache.trending.length > 0) {
        updateHero(homeDataCache.trending[0]);
    }
}

async function searchTMDB(query) {
    document.getElementById('btn-back').style.display = 'block';
    try {
        const res = await fetch(`${TMDB_BASE}/search/multi?api_key=${TMDB_KEY}&query=${encodeURIComponent(query)}`);
        const data = await res.json();
        
        if(data.results.length > 0) {
            updateHero(data.results[0]);
            document.getElementById('row-1-section').style.display = 'block';
            document.getElementById('row-1-title').innerText = `Search Results for "${query}"`;
            buildRow('row-1', data.results);
            
            const homeSections =['row-trending-section', 'row-netflix-section', 'row-prime-section', 'row-disney-section', 'row-apple-section', 'row-movies-section', 'row-tv-section'];
            homeSections.forEach(id => { document.getElementById(id).style.display = 'none'; });
        }
    } catch (err) { console.error(err); }
}

async function loadDetails(id, type) {
    document.getElementById('main-scroll').scrollTop = 0; 
    document.getElementById('btn-back').style.display = 'block';
    try {
        const res = await fetch(`${TMDB_BASE}/${type}/${id}?api_key=${TMDB_KEY}&append_to_response=recommendations`);
        const info = await res.json();
        updateHero(info, type);
        
        if(info.recommendations && info.recommendations.results.length > 0) {
            document.getElementById('row-1-section').style.display = 'block';
            document.getElementById('row-1-title').innerText = "More Like This";
            buildRow('row-1', info.recommendations.results);
        } else {
            document.getElementById('row-1-section').style.display = 'none';
        }
        
        const homeSections =['row-trending-section', 'row-netflix-section', 'row-prime-section', 'row-disney-section', 'row-apple-section', 'row-movies-section', 'row-tv-section'];
        homeSections.forEach(id => { document.getElementById(id).style.display = 'none'; });
    } catch (err) { console.error(err); }
}

function updateHero(item, forcedType = null) {
    const type = forcedType || item.media_type || (item.first_air_date ? 'tv' : 'movie');
    currentMedia = { id: item.id, type: type, title: item.title || item.name };
    const backdrop = item.backdrop_path ? `${IMG_BASE}original${item.backdrop_path}` : '';
    document.getElementById('hero-section').style.backgroundImage = `url('${backdrop}')`;
    
    const elements =['hero-title', 'hero-desc', 'hero-meta', 'btn-play'];
    elements.forEach(id => {
        const el = document.getElementById(id);
        if(el) { el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); }
    });

    document.getElementById('hero-title').innerText = currentMedia.title;
    document.getElementById('hero-desc').innerText = item.overview || 'No description available.';

    const year = (item.release_date || item.first_air_date || 'N/A').substring(0,4);
    const rating = item.vote_average ? item.vote_average.toFixed(1) + ' ★' : '';
    let metaHtml = `<span class="meta-badge meta-accent">${type === 'movie' ? 'MOVIE' : 'TV SERIES'}</span>`;
    if(year !== 'N/A') metaHtml += `<span class="meta-badge">${year}</span>`;
    if(rating) metaHtml += `<span class="meta-badge" style="color:#fde047; border-color: rgba(253, 224, 71, 0.3);">${rating}</span>`;
    
    document.getElementById('hero-meta').innerHTML = metaHtml;

    const tvControls = document.getElementById('tv-controls');
    if (type === 'tv') {
        tvControls.style.display = 'flex';
        document.getElementById('season-num').value = 1;
        document.getElementById('ep-num').value = 1;
    } else {
        tvControls.style.display = 'none';
    }
    document.getElementById('btn-play').onclick = () => launchPlayer();
}

function buildRow(containerId, items) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    items.forEach(item => {
        if (item.media_type === 'person') return;
        const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
        const card = document.createElement('div');
        card.className = 'card';
        card.onclick = () => loadDetails(item.id, type);
        
        const poster = item.poster_path ? `${IMG_BASE}w500${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster';
        const year = (item.release_date || item.first_air_date || '').substring(0,4);
        
        card.innerHTML = `
            <div class="poster-wrapper">
                <img src="${poster}" loading="lazy">
                <div class="play-icon"><span>▶</span></div>
            </div>
            <div class="card-info">
                <div class="card-title">${item.title || item.name}</div>
                <div class="card-year">${year}</div>
            </div>
        `;
        container.appendChild(card);
    });
}

function launchPlayer() {
    let finalUrl = '';
    let displayTitle = currentMedia.title;
    if (currentMedia.type === 'tv') {
        const s = document.getElementById('season-num').value || 1;
        const e = document.getElementById('ep-num').value || 1;
        finalUrl = `https://vidlink.pro/tv/${currentMedia.id}/${s}/${e}`;
        displayTitle += ` - Season ${s} Episode ${e}`;
    } else {
        finalUrl = `https://vidlink.pro/movie/${currentMedia.id}`;
    }

    document.getElementById('player-title').innerText = displayTitle;
    
    // We use webview to ensure flawless clicking/fullscreen, with CSS injections to kill ad-overlays
    document.getElementById('webview-container').innerHTML = `
        <webview id="cinema-view" src="${finalUrl}" allowpopups="false" allowfullscreen="true"></webview>
    `;
    
    const webview = document.getElementById('cinema-view');
    
    webview.addEventListener('dom-ready', () => {
        webview.executeJavaScript(`
            try {
                window.open = function() { return null; }; 
                const style = document.createElement('style');
                style.innerHTML = 'div[style*="z-index: 2147483647"], div[style*="position: absolute; width: 100%; height: 100%"] { pointer-events: none !important; display: none !important; }';
                document.head.appendChild(style);
            } catch(e) {}
        `);
    });

    const modal = document.getElementById('player-modal');
    modal.style.display = 'flex';
    setTimeout(() => { modal.style.opacity = '1'; }, 50);
}

function closePlayer() {
    const modal = document.getElementById('player-modal');
    modal.style.opacity = '0';
    setTimeout(() => {
        modal.style.display = 'none';
        document.getElementById('webview-container').innerHTML = ''; 
    }, 300);
}

function setupImmersivePlayer() {
    let hideTimeout;
    const playerModal = document.getElementById('player-modal');
    const playerHeader = document.getElementById('player-header');

    playerModal.addEventListener('mousemove', () => {
        playerHeader.classList.remove('hidden');
        clearTimeout(hideTimeout);
        hideTimeout = setTimeout(() => { playerHeader.classList.add('hidden'); }, 3000); 
    });
}
