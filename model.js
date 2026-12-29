/* V2 demonstration domain model. All names, locations, procedures and data are fictional. */
(function(global){
'use strict';
const TYPES=Object.freeze([
 {code:'FIR',name:'火災／煙霧',level:'重大',units:['護理組','工務組','保全組']},
 {code:'FAC',name:'設施異常',level:'一般',units:['工務組']},
 {code:'MED',name:'人員傷病／受困',level:'緊急',units:['醫療組','護理組','急診組']},
 {code:'SEC',name:'暴力及安全事件',level:'緊急',units:['保全組','行政組']},
 {code:'CYB',name:'資訊安全事件',level:'緊急',units:['資訊組','行政組']},
 {code:'HAZ',name:'化學品洩漏',level:'重大',units:['護理組','工務組','保全組']},
 {code:'NAT',name:'天然災害',level:'重大',units:['護理組','醫療組','工務組','行政組','急診組','保全組']},
 {code:'CAP',name:'醫療量能警示',level:'緊急',units:['護理組','急診組','行政組']},
 {code:'OTH',name:'其他事件',level:'一般',units:['行政組']}
]);
const BUILDINGS=['A 棟','B 棟','C 棟'], FLOORS=['1F','2F','3F','4F'];
const TEAMS=['護理組','醫療組','工務組','行政組','急診組','資訊組','保全組'];
const typeOf=v=>TYPES.find(t=>t.code===v||t.name===v)||TYPES.find(t=>t.name===({'暴力事件':'暴力及安全事件','資安事件':'資訊安全事件','量能警示':'醫療量能警示','其他':'其他事件'}[v]))||TYPES[8];
const ymd=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]).reduce((a,[k,v])=>(a[k]=v,a),{});
const day=(date=new Date())=>{const p=ymd(date);return p.year+p.month+p.day};
const clock=(d=new Date())=>new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
const roster=()=>{const sizes=[35,20,15,15,15,10,10],prefix=['N','M','E','A','ER','IT','S'],names=['王小明','李小安','陳小華','林小文','張小心','黃小新','吳小守'];return TEAMS.flatMap((team,i)=>Array.from({length:sizes[i]},(_,j)=>({id:prefix[i]+String(j+1).padStart(3,'0'),name:j===0?names[i]:team+'演練員工'+String(j+1).padStart(2,'0'),team})))};
const employee=(d,id=d.staffId)=>d.roster.find(x=>x.id===id);
function initial(base,now=new Date()){
 const d=structuredClone(base);d.version=2;d.roster=roster();d.staffId='N001';d.reportRole=employee(d).team;d.level='平時監控';d.response=null;d.safety={};d.responseHistory=[];d.notifications=[];d.inspections=[];d.counters={};d.taskSeq=0;d.logs=[];d.checked=false;d.readAlerts=false;
 const historic=new Date(now.getTime()-24*60*60*1000),stamp=day(historic),oldToNew={};
 d.events=d.events.map((e,i)=>{const t=typeOf(e.type),id=t.code+'-'+stamp+String(i+1).padStart(3,'0');oldToNew[e.id]=id;const loc=i===0?['B 棟','3F']:i===1?['A 棟','1F']:['A 棟','2F'];return {...e,id,code:t.code,type:t.name,level:e.level==='注意'?t.level:e.level,building:loc[0],floor:loc[1],loc:loc.join(' '),owners:[e.owner],status:e.status==='待確認'?'待處理':e.status,day:stamp,reporterId:'N001',reporter:'王小明',drill:true,history:[{text:'建立展示範例',actor:'系統',at:stamp+' '+e.time}]};});
 d.counters[stamp]=d.events.length;
 d.tasks=d.tasks.map(t=>{const member=d.roster.find(x=>x.team===t.role);return {...t,id:'T-'+String(++d.taskSeq).padStart(4,'0'),event:oldToNew[t.event],kind:'一般任務',loc:d.events.find(e=>e.id===oldToNew[t.event])?.loc||'未指定',members:[{id:member.id,status:t.status,note:'',arrived:false}],status:t.status}});
 syncPeople(d);return d;
}
function syncPeople(d){
 const prior=d.people||[];d.people=TEAMS.map(team=>{const group=d.roster.filter(p=>p.team===team),previous=prior.find(p=>p.team===team);const eligible=d.response?group.filter(p=>d.response.targetIds.includes(p.id)):[];return{team,total:eligible.length,safe:eligible.filter(p=>d.safety[p.id]?.status==='平安').length,help:eligible.filter(p=>d.safety[p.id]?.status==='需要協助').length,available:Math.min(group.length,previous?.available??5),hours:previous?.hours??6}});
}
function stats(d){const targets=d.response?.targetIds||[];const safe=targets.filter(id=>d.safety[id]?.status==='平安').length,help=targets.filter(id=>d.safety[id]?.status==='需要協助').length;return{total:targets.length,safe,help,pending:targets.length-safe-help}}
function nextEventId(d,code,now=new Date()){
 const stamp=day(now),max=d.events.reduce((n,e)=>{const m=/^[A-Z]{3}-(\d{8})(\d{3})$/.exec(e.id);return m&&m[1]===stamp?Math.max(n,Number(m[2])):n},Number(d.counters[stamp]||0));
 if(max>=999)throw new Error('今日事件流水號已達 999，請勿建立重複編號。');
 d.counters[stamp]=max+1;return code+'-'+stamp+String(max+1).padStart(3,'0');
}
function addHistory(e,text,actor,now=new Date()){e.history.push({text,actor,at:day(now)+' '+clock(now)})}
function addNotice(d,kind,title,detail,recipients=['全院'],ref=null,now=new Date()){d.notifications.unshift({id:'N-'+(d.notifications.length+1)+'-'+now.getTime(),kind,title,detail,recipients,ref,time:clock(now),readBy:[]})}
function createEvent(d,v,now=new Date()){
 const type=typeOf(v.type), owners=[...new Set(v.owners||type.units)].filter(x=>TEAMS.includes(x));
 if(!owners.length)throw new Error('請至少勾選一個通知單位');
 if(!BUILDINGS.includes(v.building)||!FLOORS.includes(v.floor))throw new Error('請選擇正確棟別與樓層');
 if(!String(v.title||'').trim())throw new Error('請輸入事件標題');
 const user=employee(d), id=nextEventId(d,type.code,now), e={id,code:type.code,type:type.name,title:String(v.title).trim(),building:v.building,floor:v.floor,loc:v.building+' '+v.floor,detail:String(v.detail||'').trim(),level:v.level||type.level,owners,owner:owners.join('、'),desc:String(v.desc||'').trim(),injury:v.injury||'尚未確認',status:'待處理',time:clock(now),day:day(now),reporterId:v.reporterId===null?null:user.id,reporter:v.reporterId===null?'指揮中心':user.name,drill:true,history:[],source:v.source||'快速通報',photo:v.photo||null};
 addHistory(e,'建立事件，通知 '+owners.join('、'),e.reporter,now);d.events.unshift(e);
 addNotice(d,'事件通報',e.title,e.id+' · '+e.loc,owners,e.id,now);return e;
}
function transitionEvent(d,id,to,now=new Date()){
 const e=d.events.find(x=>x.id===id);if(!e)throw new Error('找不到事件');
 const expected=e.status==='待處理'?'處理中':e.status==='處理中'?'已結案':null;
 if(to!==expected)throw new Error('請依 待處理 → 處理中 → 已結案 順序操作');
 if(to==='已結案'&&d.tasks.some(t=>t.event===id&&t.status!=='完成'))throw new Error('尚有關聯任務未完成，無法結案');
 e.status=to;addHistory(e,'事件狀態更新：'+to,'指揮中心',now);
 addNotice(d,'事件更新',e.title,e.id+' · '+to,[...e.owners,...(e.reporterId?[e.reporterId]:[])],e.id,now);return e;
}
function makeTask(d,v,now=new Date()){
 const e=d.events.find(x=>x.id===v.event);if(!e||e.status==='已結案')throw new Error('請選擇尚未結案事件');
 if(!String(v.title||'').trim())throw new Error('請輸入任務名稱');
 const support=v.kind==='人力支援', group=d.roster.filter(x=>x.team===v.role), count=support?Number(v.count||1):1;
 if(!Number.isInteger(count)||count<1||count>group.length)throw new Error('指派人數超過模擬單位名單');
 let members=v.memberId?group.filter(x=>x.id===v.memberId):group;
 if(v.memberId&&(count!==1||members.length!==1))throw new Error('個人指派僅能指定一人');
 members=members.slice(0,count);if(members.length!==count)throw new Error('請選擇有效人員');
 const t={id:'T-'+String(++d.taskSeq).padStart(4,'0'),event:e.id,title:String(v.title).trim(),role:v.role,kind:support?'人力支援':'一般任務',loc:v.loc||e.loc,status:'待接收',time:clock(now),members:members.map(x=>({id:x.id,status:support?'待接受':'待接收',note:'',arrived:false}))};
 d.tasks.unshift(t);addHistory(e,'派送任務 '+t.title+'（'+t.role+'）','指揮中心',now);addNotice(d,'任務派送',t.title,t.event+' · '+t.loc,t.members.map(m=>m.id),t.id,now);return t;
}
function taskCounts(t){return{total:t.members.length,accepted:t.members.filter(m=>!['待接受','待接收'].includes(m.status)).length,arrived:t.members.filter(m=>m.arrived).length,done:t.members.filter(m=>m.status==='完成').length}}
function updateMember(d,taskId,memberId,to,note='',now=new Date()){
 const t=d.tasks.find(x=>x.id===taskId),m=t?.members.find(x=>x.id===memberId);if(!m)throw new Error('此人員未被指派任務');if(t.status==='完成')throw new Error('此任務已完成');
 const flow=t.kind==='人力支援'?{'待接受':['待報到'],'待報到':['已報到'],'已報到':['完成'],'需支援':m.arrived?['已報到']:['待報到']}: {'待接收':['收到'],'收到':['處理中'],'處理中':['完成'],'需支援':['處理中']};
 const allowed=flow[m.status]||[];if(!allowed.includes(to)&&!(to==='需支援'&&!['完成','需支援','待接受','待接收'].includes(m.status)))throw new Error('請依任務流程操作');
 m.status=to;m.note=String(note||'');m.updated=clock(now);if(to==='已報到')m.arrived=true;
 const counts=taskCounts(t);t.status=counts.done===counts.total?'完成':t.members.some(x=>x.status==='需支援')?'需支援':counts.accepted===0?'待接收':t.kind==='一般任務'&&m.status==='收到'?'收到':'處理中';
 const e=d.events.find(x=>x.id===t.event);addHistory(e,employee(d,memberId).name+'：'+t.title+' → '+to,employee(d,memberId).name,now);return t;
}
function startResponse(d,label,eventId=null,now=new Date()){
 if(d.response)d.responseHistory.unshift({...d.response,reports:structuredClone(d.safety),endedAt:clock(now)});
 d.response={id:'R-'+now.getTime(),label,eventId,active:true,targetIds:d.roster.map(x=>x.id),startedAt:clock(now),day:day(now)};d.safety={};syncPeople(d);addNotice(d,'演練啟動',label,'請至「我的」回報平安狀態',['全院'],eventId,now);return d.response;
}
function endResponse(d){if(d.response)d.response.active=false}
function setSafety(d,id,status,now=new Date()){
 if(!d.response?.active||!d.response.targetIds.includes(id))throw new Error('目前沒有適用的應變回報');
 if(!['平安','需要協助'].includes(status))throw new Error('無效回報狀態');
 const p=employee(d,id);if(!p)throw new Error('找不到員工');
 const prev=d.safety[id];if(prev?.status===status)return false;
 d.safety[id]={id,name:p.name,team:p.team,status,at:clock(now)};
 syncPeople(d);if(status==='需要協助')addNotice(d,'安全警示',p.name+' 需要協助',p.id+' · '+p.team,['管理端'],id,now);
 else if(prev?.status==='需要協助')addNotice(d,'安全更新',p.name+' 已更新為平安',p.id+' · '+p.team,['管理端'],id,now);
 return true;
}
const SCENARIOS={
 fire:{name:'火災演練',type:'FIR',title:'A 棟 2F 煙霧異常（演練）',building:'A 棟',floor:'2F',desc:'模擬煙霧異常通報，供院方展示操作流程。',tasks:[{title:'A 棟人力支援',role:'護理組',kind:'人力支援',count:5},{title:'模擬設施狀況回報',role:'工務組',kind:'一般任務'}]},
 quake:{name:'地震演練',type:'NAT',title:'B 棟 3F 地震後狀況確認（演練）',building:'B 棟',floor:'3F',desc:'模擬地震後院區狀態，供演練追蹤。',tasks:[{title:'院區狀況回報',role:'護理組',kind:'一般任務'},{title:'設備巡檢回報',role:'工務組',kind:'一般任務'}]},
 power:{name:'停電演練',type:'FAC',level:'重大',title:'C 棟 1F 電力中斷（演練）',building:'C 棟',floor:'1F',desc:'模擬電力異常，供演練追蹤。',tasks:[{title:'工務人力支援',role:'工務組',kind:'人力支援',count:3},{title:'模擬照護狀況回報',role:'護理組',kind:'一般任務'}]}
};
function startDrill(d,key,now=new Date()){const s=SCENARIOS[key];if(!s)throw new Error('未知情境');const e=createEvent(d,{...s,reporterId:null,source:'一鍵演練'},now);d.level='第二級應變';startResponse(d,s.name,e.id,now);for(const t of s.tasks)makeTask(d,{...t,event:e.id,loc:e.loc},now);if(key==='power'){const p=d.facilities.find(f=>f.name==='電力系統');if(p){p.status='異常';p.value=e.loc+' · 演練異常'};d.inspections.unshift({device:'電力系統',code:'DRILL-POWER',loc:e.loc,status:'異常',note:'模擬停電',event:e.id,by:'指揮中心',at:clock(now)})}return e}
const api={TYPES,TEAMS,BUILDINGS,FLOORS,SCENARIOS,typeOf,day,clock,initial,employee,stats,syncPeople,nextEventId,createEvent,transitionEvent,makeTask,updateMember,taskCounts,startResponse,endResponse,setSafety,startDrill,addNotice,addHistory};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.V2=api;
})(typeof globalThis!=='undefined'?globalThis:this);
