const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const screenshotPath = process.env.BLENDBASE_SMOKE_SCREENSHOT || path.join(root, 'release', 'smart-playlist-smoke.png');
const docsScreenshotDir = path.join(root, 'docs', 'screenshots');
const smokeProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'blendbase-smoke-'));
app.setPath('userData', smokeProfile);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function wavBase64(frequency) {
  const rate = 8000, seconds = 1.2, samples = Math.floor(rate * seconds);
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + samples * 2, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) buffer.writeInt16LE(Math.round(Math.sin(2 * Math.PI * frequency * i / rate) * 5000), 44 + i * 2);
  return buffer.toString('base64');
}

function aiffBase64(frequency) {
  const rate = 8000, seconds = 1.2, samples = Math.floor(rate * seconds), dataSize = samples * 2;
  const buffer = Buffer.alloc(54 + dataSize);
  buffer.write('FORM', 0); buffer.writeUInt32BE(46 + dataSize, 4); buffer.write('AIFF', 8);
  buffer.write('COMM', 12); buffer.writeUInt32BE(18, 16); buffer.writeUInt16BE(1, 20);
  buffer.writeUInt32BE(samples, 22); buffer.writeUInt16BE(16, 26);
  buffer.writeUInt16BE(0x400b, 28); buffer.writeUInt32BE(0xfa000000, 30); buffer.writeUInt32BE(0, 34);
  buffer.write('SSND', 38); buffer.writeUInt32BE(8 + dataSize, 42); buffer.writeUInt32BE(0, 46); buffer.writeUInt32BE(0, 50);
  for (let i = 0; i < samples; i++) buffer.writeInt16BE(Math.round(Math.sin(2 * Math.PI * frequency * i / rate) * 5000), 54 + i * 2);
  return buffer.toString('base64');
}

async function run() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
      preload: path.join(root, 'empty-preload.js')
    }
  });
  await win.loadFile(path.join(root, 'index.html'));
  if (process.env.BLENDBASE_CAPTURE_DOCS === '1') {
    fs.mkdirSync(docsScreenshotDir, { recursive: true });
    win.setContentSize(1280, 720);
    await win.webContents.executeJavaScript(`(() => {
      document.getElementById('bg-canvas').style.display = 'none';
      navigateTo('library');
    })()`);
    await new Promise(resolve => setTimeout(resolve, 150));
    fs.writeFileSync(path.join(docsScreenshotDir, 'library.png'), (await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`navigateTo('health')`);
    await new Promise(resolve => setTimeout(resolve, 100));
    fs.writeFileSync(path.join(docsScreenshotDir, 'library-health.png'), (await win.webContents.capturePage()).toPNG());
    win.setContentSize(1280, 800);
  }
  const opened = await win.webContents.executeJavaScript(`(() => {
    navigateTo('playlists');
    createNewPlaylist('smart');
    document.getElementById('bg-canvas').style.display = 'none';
    document.getElementById('playlist-modal').style.backdropFilter = 'none';
    return {
      modalVisible: !document.getElementById('playlist-modal').classList.contains('hidden'),
      editorVisible: !document.getElementById('smart-playlist-editor').classList.contains('hidden'),
      ruleCount: document.querySelectorAll('.smart-rule-row').length,
      preview: document.getElementById('smart-preview').textContent,
      addFilesButtons: [document.getElementById('add-files-btn'), document.getElementById('browse-files-btn')].filter(Boolean).length,
      syncControl: Boolean(document.getElementById('sync-local-btn')),
      playlistImportControl: Boolean(document.getElementById('playlist-file-input')),
      brand: document.querySelector('.app-logo')?.textContent.trim(),
      aiffSupported: BlendBaseLocalLibrary.isAudioFileName('smoke.aiff'),
      errors: []
    };
  })()`);
  if (!opened.modalVisible || !opened.editorVisible || opened.ruleCount !== 1 || !/matching track/.test(opened.preview) || opened.addFilesButtons !== 2 || !opened.syncControl || !opened.playlistImportControl || opened.brand !== 'BlendBase' || !opened.aiffSupported) throw new Error(`App controls smoke failed: ${JSON.stringify(opened)}`);
  const compactEq = await win.webContents.executeJavaScript(`(() => {
    openPanelTab('eq');
    const container = document.getElementById('eq-sliders-container').getBoundingClientRect();
    const sliders = [...document.querySelectorAll('.eq-slider')].map(slider => slider.getBoundingClientRect());
    return {
      containerHeight:container.height,
      sliderMaxHeight:Math.max(...sliders.map(rect => rect.height)),
      contained:sliders.every(rect => rect.top >= container.top && rect.bottom <= container.bottom)
    };
  })()`);
  if (compactEq.containerHeight > 152 || compactEq.sliderMaxHeight > 98 || !compactEq.contained) throw new Error(`Compact EQ smoke failed: ${JSON.stringify(compactEq)}`);
  const settingsLayout = await win.webContents.executeJavaScript(`(() => {
    navigateTo('settings');
    const content = document.getElementById('content');
    content.scrollTop = content.scrollHeight;
    const main = document.getElementById('main').getBoundingClientRect();
    const player = document.getElementById('player').getBoundingClientRect();
    const backup = document.querySelector('#view-settings .settings-section:last-child').getBoundingClientRect();
    const viewport = content.getBoundingClientRect();
    return {
      mainAbovePlayer:main.bottom <= player.top + 1,
      backupFullyVisible:backup.bottom <= viewport.bottom + 1,
      bottomGap:Math.round(viewport.bottom - backup.bottom)
    };
  })()`);
  if (!settingsLayout.mainAbovePlayer || !settingsLayout.backupFullyVisible) throw new Error(`Settings layout smoke failed: ${JSON.stringify(settingsLayout)}`);
  const aiffSource = aiffBase64(220);
  const playableAiff = await win.webContents.executeJavaScript(`(async () => {
    const bytes = Uint8Array.from(atob(${JSON.stringify(aiffSource)}), char => char.charCodeAt(0));
    const file = new File([bytes], 'smoke.aiff', { type:'audio/aiff', lastModified:1 });
    const track = await buildLocalTrack(file, 'Smoke AIFF', 'smoke.aiff', null);
    const playable = await new Promise(resolve => {
      const audio = new Audio();
      const timer = setTimeout(() => resolve(false), 3000);
      audio.oncanplay = () => { clearTimeout(timer); resolve(true); };
      audio.onerror = () => { clearTimeout(timer); resolve(false); };
      audio.src = track.fileUrl;
      audio.load();
    });
    URL.revokeObjectURL(track.fileUrl);
    return { format:track.playbackFormat, duration:track.secs, playable };
  })()`);
  if (playableAiff.format !== 'wav' || playableAiff.duration !== 1 || !playableAiff.playable) throw new Error(`AIFF playback smoke failed: ${JSON.stringify(playableAiff)}`);
  await new Promise(resolve => setTimeout(resolve, 150));
  fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
  fs.writeFileSync(screenshotPath, (await win.webContents.capturePage()).toPNG());
  const created = await win.webContents.executeJavaScript(`(() => {
    document.getElementById('pl-name-input').value = 'Fast House';
    document.querySelector('.smart-field').value = 'source';
    document.querySelector('.smart-field').dispatchEvent(new Event('change'));
    document.querySelector('.smart-operator').value = 'equals';
    document.querySelector('.smart-value').value = 'demo';
    submitPlaylistModal();
    const playlist = S.myPlaylists.find(item => item.name === 'Fast House');
    openPlaylist(playlist.id);
    return {
      type: playlist.type,
      storedTrackCount: playlist.trackIds.length,
      resolvedTrackCount: resolvePlaylistTrackIds(playlist).length,
      renderedRows: document.querySelectorAll('#track-list tr').length,
      preloadEligible: BlendBasePreload.isEligible({ autoCrossfade:false, repeat:'none', shuffle:false, nextTrack:{src:'demo'}, src:'https://example.test/audio.mp3' })
    };
  })()`);
  if (created.type !== 'smart' || created.storedTrackCount !== 0 || created.resolvedTrackCount !== 5 || created.renderedRows !== 5 || !created.preloadEligible) throw new Error(`Smart playlist smoke failed: ${JSON.stringify(created)}`);
  const mixed = await win.webContents.executeJavaScript(`(() => {
    const mood = (r,g,b) => Array.from({length:1000}, (_, index) => [r + index % 3, g, b]);
    S.tracks = [
      {id:'mix-a',title:'Seed A',artist:'Test',src:'local',key:'Am',bpm:120,moodBar:mood(30,40,80),analysisStatus:'complete'},
      {id:'mix-b',title:'Seed B',artist:'Test',src:'local',key:'Em',bpm:122,moodBar:mood(34,44,84),analysisStatus:'complete'},
      {id:'mix-c',title:'Parallel C',artist:'Test',src:'local',key:'C',bpm:121,moodBar:mood(32,42,82),analysisStatus:'complete'},
      {id:'mix-d',title:'Neighbor D',artist:'Test',src:'local',key:'Dm',bpm:118,moodBar:mood(26,34,65),analysisStatus:'complete'}
    ];
    S.myPlaylists = [{id:'seed-playlist',name:'Night Set',description:'',art:'',type:'manual',smartRules:null,trackIds:['mix-a','mix-b'],createdAt:1,updatedAt:1}];
    renderMyPlaylists();
    const exportControl = Boolean(document.querySelector('.playlist-export-btn'));
    openMixSuggestions(null, 'seed-playlist');
    const optionCount = document.querySelectorAll('#mix-suggestion-list > div').length;
    createSuggestedMix('harmonic');
    const playlist = S.myPlaylists.find(item => item.smartRules?.kind === 'harmonicMix');
    const result = {
      optionCount,
      type:playlist?.type,
      strategy:playlist?.smartRules?.strategy,
      resolved:resolvePlaylistTrackIds(playlist).length,
      readOnly:BlendBasePlaylists.addTrack(S.myPlaylists, playlist.id, 'mix-d').changed === false
    };
    result.exportControl = exportControl;
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    clearPlaylist(null, 'seed-playlist');
    window.confirm = originalConfirm;
    result.cleared = S.myPlaylists.find(item => item.id === 'seed-playlist')?.trackIds.length === 0;
    result.linkedMixEmpty = resolvePlaylistTrackIds(playlist).length === 0;
    return result;
  })()`);
  if (mixed.optionCount !== 3 || mixed.type !== 'smart' || mixed.strategy !== 'harmonic' || mixed.resolved < 3 || !mixed.readOnly || !mixed.exportControl || !mixed.cleared || !mixed.linkedMixEmpty) throw new Error(`Harmonic mix smoke failed: ${JSON.stringify(mixed)}`);
  const sidebarDeleted = await win.webContents.executeJavaScript(`(() => {
    S.myPlaylists.push({id:'sidebar-delete',name:'Delete From Sidebar',description:'',art:'',type:'manual',smartRules:null,trackIds:[],createdAt:2,updatedAt:2});
    renderPlaylistSidebar();
    const button = document.querySelector('[data-local-playlist="sidebar-delete"] .sidebar-playlist-delete');
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    button?.click();
    window.confirm = originalConfirm;
    return { buttonFound:Boolean(button), removed:!S.myPlaylists.some(item => item.id === 'sidebar-delete') };
  })()`);
  if (!sidebarDeleted.buttonFound || !sidebarDeleted.removed) throw new Error(`Sidebar playlist delete smoke failed: ${JSON.stringify(sidebarDeleted)}`);
  const contextRemoved = await win.webContents.executeJavaScript(`(() => {
    S.tracks = [{id:'context-track',title:'Context Track',artist:'Test',album:'Test',src:'local',dur:'1:00',filePath:${JSON.stringify(path.join(root, 'index.html'))}}];
    S.myPlaylists = [{id:'context-playlist',name:'Context Playlist',description:'',art:'',type:'manual',smartRules:null,trackIds:['context-track'],createdAt:1,updatedAt:1}];
    S.activePlaylistId = 'context-playlist';
    S.view = 'library';
    renderLibrary();
    const button = document.querySelector('#track-list tr[data-track-id="context-track"] button[title="Track actions"]');
    button.click();
    const menuRect = document.getElementById('track-menu').getBoundingClientRect();
    const menuVisible = !document.getElementById('track-menu').classList.contains('hidden');
    const removeVisible = !document.getElementById('remove-from-playlist-action').classList.contains('hidden');
    const finderVisible = !document.getElementById('show-in-finder-action').classList.contains('hidden');
    document.getElementById('remove-from-playlist-action').click();
    return { menuVisible, removeVisible, finderVisible, menuOnscreen:menuRect.left >= 0 && menuRect.top >= 0 && menuRect.right <= innerWidth && menuRect.bottom <= innerHeight, removed:S.myPlaylists[0].trackIds.length === 0 };
  })()`);
  if (!contextRemoved.menuVisible || !contextRemoved.removeVisible || !contextRemoved.finderVisible || !contextRemoved.menuOnscreen || !contextRemoved.removed) throw new Error(`Playlist action menu smoke failed: ${JSON.stringify(contextRemoved)}`);
  const sources = [wavBase64(220), wavBase64(330)];
  const analyzed = await win.webContents.executeJavaScript(`(async () => {
    const toBlobUrl = encoded => URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded), char => char.charCodeAt(0))], { type:'audio/wav' }));
    const track = { id:'smoke-analysis', title:'Analyze Me', artist:'Test', album:'Test', src:'local', fileUrl:toBlobUrl(${JSON.stringify(sources[0])}), secs:1.2, dur:'0:01' };
    S.tracks = [track];
    S.myPlaylists = [{ id:'smoke-playlist', name:'Smoke Playlist', type:'manual', trackIds:[], createdAt:1, updatedAt:1 }];
    addTracksToPlaylist('smoke-playlist', [track.id]);
    const deadline = Date.now() + 10000;
    while (!isTrackAnalysisComplete(track) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    const stored = loadAnalysisCache()[track.id];
    track.bpm = null; track.key = null; track.moodBar = []; track.analysisStatus = 'idle';
    applyTrackAnalysis(track);
    renderMoodBar(track);
    return { complete:isTrackAnalysisComplete(track), stored:Boolean(stored), moodLength:track.moodBar.length, canvasWidth:document.getElementById('mood-bar').width };
  })()`);
  if (!analyzed.complete || !analyzed.stored || analyzed.moodLength !== 1000 || analyzed.canvasWidth !== 1000) throw new Error(`Automatic analysis cache smoke failed: ${JSON.stringify(analyzed)}`);
  const selectedLocal = await win.webContents.executeJavaScript(`(() => {
    S.localTracks = [
      {id:'select-a',title:'Select A',artist:'Test',album:'Test',src:'local',dur:'1:00'},
      {id:'select-b',title:'Select B',artist:'Test',album:'Test',src:'local',dur:'1:00'},
      {id:'select-c',title:'Select C',artist:'Test',album:'Test',src:'local',dur:'1:00'}
    ];
    S.tracks = [...S.localTracks];
    S.view = 'local';
    renderLocalTracks();
    const first = document.querySelector('[data-track-id="select-a"]');
    const last = document.querySelector('[data-track-id="select-c"]');
    first.dispatchEvent(new MouseEvent('click', { ctrlKey:true, bubbles:true }));
    last.dispatchEvent(new MouseEvent('click', { shiftKey:true, bubbles:true }));
    const shiftSelected = S.localSelectedTrackIds.size;
    setLocalTrackSelection([]);
    document.dispatchEvent(new KeyboardEvent('keydown', { code:'KeyA', key:'a', ctrlKey:true, bubbles:true }));
    return {
      shiftSelected,
      selected:S.localSelectedTrackIds.size,
      highlighted:document.querySelectorAll('#local-track-list tr.selected-track').length,
      dragged:localTrackIdsForDrag('select-b')
    };
  })()`);
  if (selectedLocal.shiftSelected !== 3 || selectedLocal.selected !== 3 || selectedLocal.highlighted !== 3 || selectedLocal.dragged.join(',') !== 'select-a,select-b,select-c') throw new Error(`Local multi-select smoke failed: ${JSON.stringify(selectedLocal)}`);
  await win.webContents.executeJavaScript(`(() => {
    const toBlobUrl = encoded => URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded), char => char.charCodeAt(0))], { type:'audio/wav' }));
    S.settings.crossfade = false;
    S.tracks = [
      { id:'smoke-1', title:'Smoke One', artist:'Test', album:'Test', src:'local', fileUrl:toBlobUrl(${JSON.stringify(sources[0])}), secs:1.2, dur:'0:01', bpm:120, moodBar:Array.from({length:1000},()=>[40,80,120]), analysisStatus:'complete' },
      { id:'smoke-2', title:'Smoke Two', artist:'Test', album:'Test', src:'local', fileUrl:toBlobUrl(${JSON.stringify(sources[1])}), secs:1.2, dur:'0:01', bpm:120, moodBar:Array.from({length:1000},()=>[40,80,120]), analysisStatus:'complete' }
    ];
    loadTrack(0, ['smoke-1','smoke-2']);
  })()`);
  await new Promise(resolve => setTimeout(resolve, 500));
  const preloaded = await win.webContents.executeJavaScript(`({ status:preloadState.status, trackId:preloadState.trackId })`);
  await win.webContents.executeJavaScript(`(() => { const audio = activeAudio === 'A' ? audioA : audioB; audio.dispatchEvent(new Event('ended')); })()`);
  await new Promise(resolve => setTimeout(resolve, 300));
  const transitioned = await win.webContents.executeJavaScript(`(() => { const audio = activeAudio === 'A' ? audioA : audioB; return { loadedTrackId:S.loadedTrackId, activeSourceIsBlob:audio.src.startsWith('blob:'), currentTime:audio.currentTime, duration:audio.duration, paused:audio.paused, playing:S.playing }; })()`);
  if (!['loading','ready'].includes(preloaded.status) || preloaded.trackId !== 'smoke-2' || transitioned.loadedTrackId !== 'smoke-2') throw new Error(`Preload playback smoke failed: ${JSON.stringify({ preloaded, transitioned })}`);
  await win.webContents.executeJavaScript(`(() => {
    const recovery = { ...S.tracks.find(track => track.id === 'smoke-2'), id:'recovery', title:'Recovery' };
    S.tracks = [{ id:'broken', title:'Broken', artist:'Test', album:'Test', src:'local', fileUrl:'blob:missing', dur:'0:01' }, recovery];
    S.localTracks = [...S.tracks];
    S.queue = BlendBaseQueue.create(['broken','recovery'], 'broken');
    S.loadedTrackId = 'broken';
    S.trackIdx = 0;
    S.failedTrackIds.clear();
    const audio = activeAudio === 'A' ? audioA : audioB;
    audio.loadedTrackId = 'broken';
    handlePlaybackFailure('broken', 'smoke');
  })()`);
  await new Promise(resolve => setTimeout(resolve, 300));
  const recovered = await win.webContents.executeJavaScript(`({ loadedTrackId:S.loadedTrackId, failed:S.failedTrackIds.has('broken'), marked:S.tracks[0].playbackStatus === 'error', unavailableRow:Boolean(document.querySelector('[data-track-id="broken"].unavailable-track')) })`);
  if (recovered.loadedTrackId !== 'recovery' || !recovered.failed || !recovered.marked || !recovered.unavailableRow) throw new Error(`Playback recovery smoke failed: ${JSON.stringify(recovered)}`);
  const health = await win.webContents.executeJavaScript(`(() => {
    S.missingLocalPaths = ['Smoke Library/gone.flac'];
    navigateTo('health');
    const summary = BlendBaseLibraryHealth.summarize(libraryHealthIssues());
    return { ...summary, statCount:document.querySelectorAll('#health-summary .health-stat').length, badge:Number(document.getElementById('health-badge').textContent), visible:!document.getElementById('view-health').classList.contains('hidden') };
  })()`);
  if (!health.visible || health.statCount !== 4 || health.missing !== 1 || health.playback !== 1 || health.badge !== health.total) throw new Error(`Library health smoke failed: ${JSON.stringify(health)}`);
  await new Promise(resolve => setTimeout(resolve, 120));
  fs.writeFileSync(screenshotPath, (await win.webContents.capturePage()).toPNG());
  console.log(JSON.stringify({ opened, compactEq, settingsLayout, playableAiff, created, mixed, sidebarDeleted, contextRemoved, analyzed, selectedLocal, preloaded, transitioned: transitioned.loadedTrackId, recovered, health, screenshotPath }));
  win.destroy();
  fs.rmSync(smokeProfile, { recursive: true, force: true });
}

app.whenReady().then(run).then(() => app.quit()).catch(error => {
  console.error(error.stack || error);
  fs.rmSync(smokeProfile, { recursive: true, force: true });
  app.exit(1);
});
