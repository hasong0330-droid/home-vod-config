// Each published file contains one site's fixed public catalogue and host list.
const site = {"name":"闪电","api":"https://sdzyapi.com/api.php/provide/vod/","classes":[{"type_id":"6","type_name":"动作片"},{"type_id":"7","type_name":"喜剧片"},{"type_id":"8","type_name":"爱情片"},{"type_id":"9","type_name":"科幻片"},{"type_id":"10","type_name":"恐怖片"},{"type_id":"11","type_name":"剧情片"},{"type_id":"12","type_name":"战争片"},{"type_id":"62","type_name":"4K电影"},{"type_id":"70","type_name":"邵氏电影"},{"type_id":"71","type_name":"Netflix电影"},{"type_id":"13","type_name":"国产剧"},{"type_id":"14","type_name":"欧美剧"},{"type_id":"23","type_name":"海外剧"},{"type_id":"19","type_name":"泰剧"},{"type_id":"16","type_name":"日剧"},{"type_id":"15","type_name":"韩剧"},{"type_id":"17","type_name":"港剧"},{"type_id":"18","type_name":"台剧"},{"type_id":"72","type_name":"Netflix自制剧"},{"type_id":"29","type_name":"国产动漫"},{"type_id":"30","type_name":"日韩动漫"},{"type_id":"31","type_name":"欧美动漫"},{"type_id":"39","type_name":"动画片"},{"type_id":"45","type_name":"海外动漫"},{"type_id":"44","type_name":"港台动漫"},{"type_id":"55","type_name":"伦理"},{"type_id":"56","type_name":"港台三级"},{"type_id":"57","type_name":"韩国伦理"},{"type_id":"58","type_name":"西方伦理"},{"type_id":"59","type_name":"日本伦理"}],"adult":["55","56","57","58","59"],"media":["v1.qqqrst.com","v10.qqqrst.com","v11.qqqrst.com","v12.qqqrst.com","v13.qqqrst.com","v14.qqqrst.com","v15.qqqrst.com","v16.qqqrst.com","v2.qqqrst.com","v3.qqqrst.com","v4.qqqrst.com","v5.qqqrst.com","v6.qqqrst.com","v7.qqqrst.com","v8.qqqrst.com","v9.qqqrst.com"],"pictures":["shandianpic.vip"],"search":false,"pageDetail":false};
const json = JSON.stringify;
const cache = new Map();
const categories = new Map(site.classes.map(c=>[c.type_id,c.type_name]));
const media = new Set(site.media);
const pictures = new Set(site.pictures);
function clean(v,n) {
  return String(v || '').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().slice(0,n);
}
function safe(url,hosts) {
  const m = /^https:\/\/([a-z0-9.-]+)\/[\w./%~+\u3400-\u9fff-]+$/.exec(url);
  return m && hosts.has(m[1]) && !/(\.\.|%2e|%2f|%5c)/i.test(url);
}
function stream(url) {
  return safe(url,media) && url.endsWith('.m3u8');
}
async function fetchText(url,cap) {
  const get = typeof req==='function' ? req : http;
  const r = await get(url,{timeout:5500,headers:{'User-Agent':'YSC-Catalog/1.0'}});
  const s = typeof r==='string' ? r : r.content;
  if(typeof s!=='string' || s.length>cap) throw Error('来源返回异常');
  return s.trim();
}
function convert(v,page) {
  const sid=String(v.vod_id), tid=String(v.type_id), title=clean(v.vod_name,120);
  if(!/^\d{1,12}$/.test(sid) || !title || categories.get(tid)!==v.type_name || !categories.has(tid)) return;
  const id=site.pageDetail && page ? [tid,page,sid].join('-') : sid;
  if(/短剧|微短|漫剧|解说|预告片|抢先版|枪版|电影剪辑|演唱会/.test([title,v.vod_class,v.vod_remarks].join(' '))) return;
  const lines=[];
  for(const raw of String(v.vod_play_url || '').split('$$$')) {
    const eps=[];
    for(const ep of raw.split('#')) {
      const [name,url]=ep.split('$');
      if(!url || !stream(url) || /预告|解说|花絮|特辑/.test(name)) continue;
      eps.push((clean(name,45)||'正片')+'$'+encodeURI(url).replace(/%25([a-f0-9]{2})/ig,'%$1'));
    }
    if(eps.length) lines.push(eps);
  }
  if(!lines.length) return;
  lines.sort((a,b)=>b.length-a.length);
  const pic=String(v.vod_pic || '');
  const brief={vod_id:id,type_id:tid,type_name:v.type_name,vod_name:title+'【'+site.name+'】',
    vod_year:clean(v.vod_year,4),vod_remarks:site.name+' · '+(clean(v.vod_remarks,24)||'清晰度待核'),
    vod_pic:safe(pic,pictures) && !site.adult.includes(tid) ? pic : ''};
  const full=Object.assign({},brief,{vod_actor:clean(v.vod_actor,130),vod_director:clean(v.vod_director,80),
    vod_area:clean(v.vod_area,30),vod_lang:clean(v.vod_lang,30),vod_content:clean(v.vod_content,540),
    vod_play_from:lines.map((_,i)=>site.name+(i?' '+(i+1):'')+' · 清晰度待核').join('$$$'),
    vod_play_url:lines.map(line=>line.join('#')).join('$$$')});
  cache.set(id,{full,time:Date.now()});
  if(cache.size>80) cache.delete(cache.keys().next().value);
  return brief;
}
async function load(params) {
  const data=JSON.parse(await fetchText(site.api+'?ac=detail&'+params,6000000));
  if(!Array.isArray(data.list)) throw Error('来源暂时不可用');
  return data;
}
const empty=json({page:1,pagecount:1,limit:20,total:0,list:[]});
async function browse(tid,pg,word) {
  const page=Math.max(1,parseInt(pg,10)||1);
  const data=await load((word?'wd='+encodeURIComponent(word):'t='+tid)+'&pg='+page);
  if(Number(data.page)!==page) return empty;
  const list=data.list.filter(x=>word || String(x.type_id)===tid).map(x=>convert(x,page)).filter(Boolean);
  return json({page,pagecount:Number(data.pagecount)||1,limit:Number(data.limit)||20,total:Number(data.total)||0,list});
}
// Prefer 1080p, then 1440p and 2160p. Keep unlabelled VOD playlists.
async function play(flag,id) {
  const url=String(id);
  const result=u=>json({parse:0,url:u});
  if(!stream(url)) return result('');
  const body=await fetchText(url,1800000);
  if(!body.startsWith('#EXTM3U')) throw Error('线路失效，请切换来源');
  if(!body.includes('#EXT-X-STREAM-INF:')) {
    if(body.includes('#EXT-X-ENDLIST') && body.includes('#EXTINF:')) return result(url);
    throw Error('没有完整的点播清单');
  }
  const rows=body.split(/\r?\n/).map(s=>s.trim()).filter(Boolean), options=[];
  let unknown=false;
  for(let i=0;i+1<rows.length;i++){
    if(!rows[i].startsWith('#EXT-X-STREAM-INF:')) continue;
    const m=/RESOLUTION=(\d+)x(\d+)/i.exec(rows[i]);
    if(!m) {unknown=true;continue;}
    const h=Number(m[2]);
    if(![1080,1440,2160].includes(h) || Number(m[1])<1280) continue;
    const path=rows[i+1];
    const link=path.startsWith('https://') ? path : path.startsWith('/') ?
      url.split('/').slice(0,3).join('/')+path : url.slice(0,url.lastIndexOf('/')+1)+path;
    if(stream(link) && !rows[i].includes('AUDIO=')) options.push([h,link]);
    else unknown=true;
  }
  if(options.length) return result(options.sort((a,b)=>a[0]-b[0])[0][1]);
  if(unknown) return result(url);
  throw Error('本集没有指定的高清档位，请换来源');
}
const spider={
  init(){return '{}';},
  home(){return json({class:site.classes,filters:{}});},
  homeVod(){return browse(site.classes[0].type_id,1);},
  category(tid,pg){return categories.has(String(tid)) ? browse(String(tid),pg) : empty;},
  search(wd,quick,pg){
    const term=clean(wd,100);
    return site.search && term ? browse('',pg,term) : empty;
  },
  async detail(ids){
    const list=[];
    for(const id of (Array.isArray(ids)?ids:[ids]).map(String)){
      const ref=site.pageDetail && /^(\d{1,6})-(\d{1,7})-(\d{1,12})$/.exec(id);
      if(!ref && !/^\d{1,12}$/.test(id)) continue;
      let entry=cache.get(id);
      if(!entry || Date.now()-entry.time>180000){
        if(ref && !categories.has(ref[1])) continue;
        const sid=ref ? ref[3] : id;
        let row;
        if(ref) row=(await load('t='+ref[1]+'&pg='+ref[2])).list.find(x=>String(x.vod_id)===sid);
        if(!row) row=(await load('ids='+sid)).list.find(x=>String(x.vod_id)===sid);
        if(!row || !convert(row,ref && ref[2])) continue;
        entry=cache.get(id);
      }
      list.push(entry.full);
    }
    return json({list});
  },
  play
};
export function __jsEvalReturn(){return spider;}
export default spider;
