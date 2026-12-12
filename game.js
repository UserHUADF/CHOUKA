'use strict';

const $ = selector => document.querySelector(selector);
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const safe = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pct = n => n > 0 && n < .0001 ? '<0.0001%' : Number(n.toFixed(4)) + '%';
const { ranks, odds, validate, draw } = DrawEngine;
const colors = { SSR:'#ffcf72', SR:'#d79bff', R:'#7dcaff', N:'#90dec4' };
const stars = rank => `<span class="stars">${'★'.repeat(5 - ranks.indexOf(rank))}</span>`;
const arts = Array.from({length:12}, (_, i) => 'assets/' + (i+1) + '.webp');
const names = ['伊芙琳','烬羽','弥露','夜岚','蔷薇','凌霜','绯月','曦禾','洛恩','绮蓝','露娜','阿澈'];
const titles = ['星之咏者','赤焰王子','林间圣女','幽夜占星师','花语使','霜雪之子','落日舞姬','晨曦歌者','追风旅人','潮汐领航员','月光魔女','山野行者'];
const defaultRates = {SSR:3,SR:12,R:35,N:50};
const initial = {
  pool:{
    rates:{...defaultRates}, pity:80,
    cards:names.map((name,i) => ({id:'c'+i,name,title:titles[i],art:i,weight:1,rank:i<4?'SSR':i<7?'SR':i<10?'R':'N'}))
  },
  total:0,misses:0,owned:{},history:[],sound:true
};
const key = 'astral-wish-v1';
const panel = $('#panel'), reveal = $('#reveal'), notice = $('#notice');
let state = initial;
let temporary = false;
const temporaryMessage = '浏览器无法保存，当前进度仅在本次打开时有效';
let timer;
function tell(message) {
  (panel.open ? panel : reveal.open ? reveal : document.body).append(notice);
  notice.textContent = message;
  notice.classList.add('visible');
  clearTimeout(timer);
  timer = setTimeout(() => notice.classList.remove('visible'), 2400);
}
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && !validate(saved.pool)) state = saved;
} catch { tell('无法读取本地存档，本次从初始卡池开始'); }

function persist(next) {
  try {
    localStorage.setItem(key,JSON.stringify(next));
    temporary = false;
  } catch (err) {
    if (err.name === 'QuotaExceededError' && next.pool !== state.pool) {
      tell('本地空间不足，卡池未保存。请减少上传的图片。');
      return false;
    }
    temporary = true;
    if (!reveal.open && !panel.open) tell(temporaryMessage);
  }
  state = next;
  return true;
}

function picture(card) {
  return `<img src="${typeof card.art === 'number' ? arts[card.art] : safe(card.art)}" alt="" draggable="false">`;
}
function cardHTML(card,extra='') {
  return `<button class="card ${card.rank}" data-id="${card.id}" aria-label="${safe(card.name)} ${card.rank}">
    ${picture(card)}<b class="badge">${card.rank}</b>${extra}
    <span class="cardText">${stars(card.rank)}<strong>${safe(card.name)}</strong></span></button>`;
}
function home() {
  const {pool,misses,total,sound} = state;
  const visible = pool.cards.filter(c => c.weight && pool.rates[c.rank]).sort((a,b) => ranks.indexOf(a.rank)-ranks.indexOf(b.rank));
  $('#featured').innerHTML = visible.slice(0,4).map(c => `<button class="portrait ${c.rank}" title="${safe(c.name)} · ${pct(odds(pool,c))}" data-id="${c.id}" aria-label="查看${safe(c.name)}">${picture(c)}<b>${c.rank}</b></button>`).join('');
  $('#guarantee').innerHTML = pool.pity ? `最多再祈愿 <b>${Math.max(1,pool.pity-misses)}</b> 次必得 <b>SSR</b>` : '保底已关闭 · 每次祈愿独立抽取';
  const lead = visible.find(c => c.id === 'c0' && c.art === 0);
  const hero = $('#heroName');
  hero.hidden = !lead;
  if (lead) {
    hero.className = lead.rank;
    hero.dataset.id = lead.id;
    hero.innerHTML = `${stars(lead.rank)}<span class="flex"><span>${safe(lead.title ? lead.title+' · ' : '')}${safe(lead.name)}</span>${icon('next')}</span>`;
  }
  $('#total').textContent = total.toLocaleString();
  updateUtility($('#volume'),sound?'sound':'mute',sound?'关闭音效':'开启音效');
}

function updateUtility(btn, id, action) {
  btn.title = action;
  btn.setAttribute('aria-label',action);
  btn.innerHTML = icon(id);
}
$('#fullscreen').hidden = !document.fullscreenEnabled;
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { tell('当前浏览器不支持全屏'); }
};
document.onfullscreenchange = () => updateUtility($('#fullscreen'),document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'退出全屏':'全屏');
$('#quick').checked = false;
$('#volume').onclick = () => {
  persist({...state,sound:!state.sound});
  home();
  if (state.sound) chime([660,990]);
};
$('#lights').innerHTML = Array.from({length:52},() => `<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;width:${2+Math.random()*8}px;animation-delay:-${Math.random()*8}s"></i>`).join('');
$('#homeTab').onclick = () => {
  $('#featured').animate([{filter:'brightness(1)'},{filter:'brightness(1.4)'},{filter:'brightness(1)'}],450);
  $('[data-draw="1"]').focus();
};
$('main').onclick = event => {
  const target = event.target.closest('button');
  if (target?.dataset.draw) summon(Number(target.dataset.draw));
  else if (target?.dataset.id) details(target.dataset.id);
};

let audio;
function chime(notes) {
  if (!state.sound || !window.AudioContext) return;
  audio ||= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  notes.forEach((freq,i) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    const start = audio.currentTime + i*.105;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(.065,start+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.65);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start+.7);
  });
}

function summon(n) {
  const result = draw(state.pool,state.misses,n);
  const owned = {...state.owned}, time = Date.now();
  const pulls = result.cards.map((c,i) => {
    owned[c.id] = (owned[c.id] || 0) + 1;
    return {name:c.name,rank:c.rank,first:owned[c.id]===1,num:state.total+i+1,time};
  });
  if (!reveal.open) reveal.showModal();
  persist({...state,owned,total:state.total+n,misses:result.misses,history:[...pulls.slice().reverse(),...state.history].slice(0,300)});
  home();
  const best = ranks.find(r => result.cards.some(c => c.rank===r));
  reveal.style.setProperty('--tint',colors[best]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = result.cards.map((card,i) => `<div class="flip ${card.rank}">
    <i class="aura"></i><div class="turning"><div class="seal">${icon('compass')}</div>
    ${cardHTML(card,pulls[i].first?'<small>NEW</small>':'')}</div></div>`).join('');
  reveal.innerHTML = `<canvas></canvas>
    <div class="results" hidden inert>
      <h2>祈愿结果</h2>
      <div class="spread ${n===1?'single':''}">${list}</div>
      <div class="actions"><button class="btn" id="leave">返回</button><button class="btn primary" id="again">${icon('spark')}${n===1?'再抽一次':'再抽十次'}</button></div>
    </div>
    <button id="skipNow">跳过 ${icon('next')}</button>`;
  const results = $('.results'), canvas = $('#reveal canvas'), skip = $('#skipNow');
  let stop, stopSound, timeout, finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    stop?.();
    stopSound?.();
    reveal.getAnimations({subtree:true}).forEach(a => a.cancel());
    canvas.remove();
    skip.remove();
    results.hidden = results.inert = false;
    reveal.oncancel = null;
    if (temporary) tell(temporaryMessage);
    $('#leave').onclick = () => reveal.close();
    $('#again').onclick = () => summon(n);
    $('.spread').onclick = event => {
      const target = event.target.closest('[data-id]');
      if (target) details(target.dataset.id,null,true);
    };
    chime(best==='SSR'?[523,659,784,1046,1318]:[523,659,784]);
    $('#leave').focus({preventScroll:true});
  }
  if ($('#quick').checked) return finish();
  skip.onclick = finish;
  skip.focus({preventScroll:true});
  reveal.oncancel = e => { e.preventDefault(); finish(); };
  function deal() {
    results.hidden = false;
    if (!reduced) canvas.animate([{opacity:1},{opacity:0}],{duration:520,fill:'forwards'});
    dealCards(results, reduced, i => {
      if (!finished) chime(result.cards[i].rank==='SSR' ? [880,1318] : [[440,554,659,830,988][i%5]]);
    }).onfinish = finish;
  }
  if (reduced) return deal();
  stop = playWish(canvas,best,result.cards);
  timeout = setTimeout(deal,3550);
  if (state.sound && window.AudioContext) {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    stopSound = wishSound(audio,best);
  }
}

function showPanel(title,body,foot='',back=null) {
  panel.innerHTML = `<div class="panelHead"><h2 id="panelTitle">${title}</h2><button class="close" aria-label="关闭">${icon('cross')}</button></div>
    <div class="content">${body}</div>${foot?`<div class="panelFoot">${foot}</div>`:''}`;
  const close = back || (() => panel.close());
  $('.close').onclick = close;
  panel.oncancel = event => {event.preventDefault();close();};
  panel.onclick = event => {
    if (event.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) close();
  };
  if (!panel.open) panel.showModal();
  $('.content').scrollTop = 0;
}

function details(id,back=null,inResults=false) {
  const c = state.pool.cards.find(card => card.id===id);
  if (!c) return;
  showPanel('卡牌详情',`<div class="details ${c.rank}"><div class="sample">${cardHTML(c)}</div>
    <div><div class="kicker">${safe(c.title || c.rank)}</div><h3>${safe(c.name)}</h3>
    <p>基础概率 <b>${pct(odds(state.pool,c))}</b></p><p>累计获得 <b>${state.owned[c.id]||0} 张</b></p>
    ${inResults?'':`<button class="btn" id="editThis">${icon('pen')}编辑卡牌</button>`}</div></div>`,'',back);
  if(!inResults) $('#editThis').onclick = () => {openSettings('cards');editCard(id);};
}

function gallery() {
  const list = state.pool.cards.slice().sort((a,b) => ranks.indexOf(a.rank)-ranks.indexOf(b.rank));
  const count = list.filter(c => state.owned[c.id]).length;
  showPanel('卡牌图鉴',`<div class="line"><span>已收集 <strong>${count} / ${list.length}</strong></span><button class="textBtn" id="manage">${icon('cards')}自定义卡牌</button></div>
    <div class="catalog">${list.map(c => `<div>${cardHTML(c)}<div class="under">${state.owned[c.id]?`已获得 × ${state.owned[c.id]}`:'未获得'}</div></div>`).join('')}</div>`);
  $('#manage').onclick = () => openSettings('cards');
  $('.catalog').onclick = event => {
    const card = event.target.closest('[data-id]');
    if (card) details(card.dataset.id,gallery);
  };
}
$('#gallery').onclick = gallery;
$('#log').onclick = () => {
  const rows = state.history.map(h => `<div class="row ${h.rank}"><span>#${h.num}</span><b>${h.rank}</b><strong>${safe(h.name)}${h.first?'<em>NEW</em>':''}</strong><time>${new Date(h.time).toLocaleString('zh-CN',{hour12:false})}</time></div>`).join('');
  showPanel('抽卡记录',`<div class="line"><span>累计祈愿 <strong>${state.total}</strong> 次</span><small>保留最近 300 抽</small></div>
    ${rows || '<div class="empty">'+icon('history')+'还没有抽卡记录<br>完成祈愿后，可在这里回顾结果。</div>'}`);
};
home();

let draft;
const dirty = () => JSON.stringify(draft) !== JSON.stringify(state.pool);
const readNumber = input => input.value.trim() === '' ? NaN : Number(input.value);
const numeric = n => Number.isFinite(n) ? n : '';
function openSettings(tab) {
  draft = structuredClone(state.pool);
  settings(tab);
}
$('#rates').onclick = () => openSettings('rates');
$('#custom').onclick = () => openSettings('cards');

function settings(tab) {
  const isRates = tab === 'rates';
  const tabs = `<div class="tabs"><button id="editRates" class="${isRates?'selected':''}">概率与保底</button>
    <button id="editCards" class="${isRates?'':'selected'}">自定义卡牌</button></div>`;
  const footer = `<div id="validation" aria-live="polite"></div><button class="btn primary" id="save">保存设置</button>`;
  showPanel('卡池设置',tabs+`<div id="settingsBody"></div>`,footer,() => {
    if (!dirty() || confirm('放弃未保存的卡池修改？')) panel.close();
  });
  $('#editRates').onclick = () => settings('rates');
  $('#editCards').onclick = () => settings('cards');
  $('#save').onclick = () => {
    if (validate(draft) || !persist({...state,pool:draft})) return;
    panel.close();
    home();
    tell(temporary ? temporaryMessage : '卡池设置已保存');
  };
  if (isRates) ratesPage();
  else cardsPage();
  updateValidation();
}

function updateValidation() {
  const error = validate(draft);
  $('#validation').textContent = error || (dirty() ? '修改尚未保存' : '');
  $('#validation').classList.toggle('error',!!error);
  $('#save').disabled = !!error;
}

function ratesPage() {
  $('#settingsBody').innerHTML = `<div class="line"><b>稀有度基础概率</b><span>合计 <strong id="sum"></strong></span></div>
    ${ranks.map(r => `<div class="rate ${r}"><b>${r}</b><input type="range" min="0" max="100" step="0.01" aria-label="${r} 概率滑块">
      <input type="number" aria-label="${r} 概率" min="0" max="100" step="any" value="${numeric(draft.rates[r])}"> %</div>`).join('')}
    <div class="line"><button class="textBtn" id="defaults">恢复默认概率和保底</button><button class="textBtn" id="balance">按比例调至 100%</button></div>
    <div class="pity"><label class="line" for="pity"><b>SSR 保底抽数</b><input id="pity" type="number" min="0" step="1" value="${numeric(draft.pity)}"></label>
    <p>设为 0 关闭保底。达到设定抽数时必出 SSR，抽中后重新计数。单抽和十连共用进度，已连续 ${state.misses} 抽未出 SSR。</p></div>
    <p class="hint">先按概率抽取稀有度，再按同级权重抽卡。可在「自定义卡牌」中调整单张卡的权重。</p>`;
  const sum = () => ranks.reduce((acc,r) => acc + draft.rates[r],0);
  function refresh() {
    const total = sum();
    $('#sum').textContent = Number.isFinite(total) ? Number(total.toFixed(10)) + '%' : '—';
    $('#balance').disabled = !Number.isFinite(total) || total<=0 || ranks.some(r => draft.rates[r]<0);
    updateValidation();
  }
  document.querySelectorAll('.rate').forEach((row,i) => {
    const [slider,num] = row.querySelectorAll('input');
    function sync() {
      draft.rates[ranks[i]] = readNumber(num);
      slider.value = num.value || 0;
      slider.style.setProperty('--part',slider.value+'%');
      refresh();
    }
    slider.oninput = () => {num.value = slider.value;sync();};
    num.oninput = sync;
    sync();
  });
  $('#pity').oninput = e => {draft.pity=readNumber(e.target);refresh();};
  $('#balance').onclick = () => {
    const total = sum();
    const largest = ranks.reduce((a,b) => draft.rates[a]>draft.rates[b]?a:b);
    for (const r of ranks) draft.rates[r] = +(draft.rates[r]/total*100).toFixed(6);
    draft.rates[largest] = +(100-sum()+draft.rates[largest]).toFixed(6);
    ratesPage();
  };
  $('#defaults').onclick = () => {
    draft.rates = {...defaultRates};
    draft.pity = 80;
    ratesPage();
  };
}

function cardsPage() {
  $('#settingsBody').innerHTML = `<div class="line"><b>卡池 · ${draft.cards.length} 张</b><button class="btn primary" id="add">${icon('plus')}新增卡牌</button></div>
    <p class="hint">权重为 0 的卡不会被抽中。同级两张卡的权重若为 3 和 1，各占该级概率的 75% 和 25%。下表不含保底。</p>
    <div class="manage headRow"><span>卡牌</span><span>权重</span><span>基础概率</span><span>编辑</span></div>
    ${draft.cards.map(c => `<div class="manage ${c.rank}"><button class="face" data-edit="${c.id}">${picture(c)}<span>${safe(c.name)}<b>${c.rank}</b></span></button>
      <input type="number" step="any" min="0" value="${numeric(c.weight)}" aria-label="${safe(c.name)}的权重"><span class="chance"></span>
      <button data-edit="${c.id}" aria-label="编辑${safe(c.name)}">${icon('pen')}</button></div>`).join('')}`;
  $('#add').onclick = () => editCard();
  document.querySelectorAll('[data-edit]').forEach(button => button.onclick = () => editCard(button.dataset.edit));
  const chances = document.querySelectorAll('.chance');
  function refresh() {
    chances.forEach((cell,i) => {
      const c = draft.cards[i], rate = odds(draft,c);
      cell.textContent = Number.isFinite(rate) && rate>=0 && c.weight>=0 ? pct(rate) : '—';
    });
    updateValidation();
  }
  document.querySelectorAll('.manage input').forEach((input,i) => {
    input.oninput = () => {draft.cards[i].weight=readNumber(input);refresh();};
  });
  refresh();
}

async function readArt(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = Math.min(img.width,img.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(540,size);
    canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',.86);
  } finally { URL.revokeObjectURL(url); }
}

function editCard(id) {
  const card = id ? {...draft.cards.find(c => c.id === id)} :
    {id:crypto.randomUUID(),name:'',rank:'SSR',title:'',art:0,weight:1};
  const back = () => settings('cards');
  showPanel(id?'编辑卡牌':'新增卡牌',`<div class="editor">
    <div class="sample" id="preview"></div>
    <div class="fields">
      <label>卡牌名称<input id="name" maxlength="12" placeholder="最多 12 个字" value="${safe(card.name)}"></label>
      <label>称号（选填）<input id="title" maxlength="12" placeholder="如星之咏者" value="${safe(card.title)}"></label>
      <div class="paired"><label>稀有度<select id="rank">${ranks.map(r => `<option ${r===card.rank?'selected':''}>${r}</option>`).join('')}</select></label>
      <label>同级权重<input id="weight" type="number" min="0" step="any" value="${numeric(card.weight)}"></label></div>
    </div></div>
    <div class="line"><b>卡面插画</b><label class="textBtn upload">上传图片<input id="upload" type="file" accept="image/*"></label></div>
    <div class="artList">${arts.map((src,i) => `<button aria-label="插画 ${i+1}"><img alt="" src="${src}"></button>`).join('')}</div>
    <p class="hint">上传图片将居中裁切，仅保存在此浏览器中。完成编辑后，请在卡池设置中保存。</p>`,
    `${id?'<button class="danger" id="remove">删除卡牌</button>':''}<button class="btn" id="back">取消</button><button class="btn primary" id="done">完成编辑</button>`,back);
  const artButtons = document.querySelectorAll('.artList button');
  function preview() {
    card.name = $('#name').value.trim();
    card.rank = $('#rank').value;
    card.title = $('#title').value.trim();
    card.weight = readNumber($('#weight'));
    $('#preview').innerHTML = cardHTML({...card,name:card.name||'未命名'});
    artButtons.forEach((b,i) => b.classList.toggle('chosen',i===card.art));
  }
  preview();
  $('.fields').oninput = preview;
  artButtons.forEach((b,i) => b.onclick = () => {card.art=i;preview();});
  const upload = $('#upload'), done = $('#done');
  upload.onchange = async () => {
    if (!upload.files.length) return;
    done.disabled = upload.disabled = true;
    try {
      const art = await readArt(upload.files[0]);
      if (upload.isConnected) {card.art=art;preview();}
    } catch {tell('图片读取失败，请尝试 JPG 或 PNG 图片');}
    finally {done.disabled = upload.disabled = false;upload.value='';}
  };
  $('#back').onclick = back;
  if (id) $('#remove').onclick = () => {
    if (!confirm(`从卡池中移除「${card.name}」？历史抽卡记录会保留。`)) return;
    draft.cards = draft.cards.filter(c => c.id!==id);
    back();
  };
  done.onclick = () => {
    preview();
    if (!card.name) return tell('请填写卡牌名称');
    if (!Number.isFinite(card.weight)||card.weight<0) return tell('请输入非负权重');
    if (id) draft.cards[draft.cards.findIndex(c => c.id===id)] = card;
    else draft.cards.unshift(card);
    back();
  };
}
