/* Math Wiz Aya · quiz-gated lesson player
   الشرح بيقف كل ١٥ دقيقة بسؤال اختيار من متعدد، والفيديو ميكملش غير بعد
   ما الطالب يختار الإجابة الصحيحة. مفيش زرار تخطي.

   الأسئلة لكل حصة في MWA_QUIZZES تحت، بالـ YouTube video ID:
   - t: الثانية اللي يظهر فيها السؤال (اختياري). من غير t الأسئلة بتيجي
     تلقائياً بعد ١٥ دقيقة، ٣٠ دقيقة، ٤٥ دقيقة...
   - a: رقم الإجابة الصحيحة (0 = أول اختيار). */
const MWA_QUIZ_INTERVAL = 900;
/* الأسئلة بتتقرا أولاً من لوحة ميس آية (Supabase · جدول quiz_questions).
   MWA_QUIZZES تحت هي النسخة الاحتياطية لو النت أو الجدول مرد */
const MWA_SB_URL="https://xsmywimhlcnmyrkxjndy.supabase.co";
const MWA_SB_KEY="sb_publishable_FgraVC4XAhhnF8kWZlwrQQ_vTwArRVD";
const MWA_MAX_TRIES = 2;
const MWA_QUIZZES = {
  "aDgtnaSx_fI": [ /* Lesson 1: Decimals to the thousandths place · Grade 5 */
    {q:"In the number 6.482, which digit is in the thousandths place?", choices:["6","4","2","8"], a:2},
    {q:'How do we write "three and forty-five thousandths" as a decimal?', choices:["3.45","3.045","3.0045","0.345"], a:1},
    {q:"Which number is the greatest?", choices:["0.6","0.58","0.506","0.085"], a:0},
    {q:"What is 4.3567 rounded to the nearest hundredth?", choices:["4.35","4.36","4.37","4.40"], a:1}
  ]
};

const MWAQuiz=(()=>{
  /* تظبيط شكل كارت السؤال على الشاشات الصغيرة */
  const st=document.createElement("style");
  st.textContent=".qz .card{justify-content:safe center;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}"
    +".qz .card.shielded>*{visibility:hidden;pointer-events:none}"
    +".qz .card.shielded:before{content:'السؤال مخفي مؤقتاً · ارجع للصفحة عشان تكمل';visibility:visible;position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#6b3df0;font-weight:800;padding:20px;text-align:center}"
    +"@media(max-width:640px){.qz{padding:0}.qz .box{height:100vh;max-height:100vh;border-radius:0}.qz .box.asking .stage{flex:1;aspect-ratio:auto;min-height:0}.qz .qtop{padding:12px 14px;font-size:14px}}"
    +"@media(max-height:760px){.qz .card{padding:14px}.qz .card h3{font-size:17px;margin-bottom:10px}.qz .card .pill{margin-bottom:8px;font-size:12px}.qz .opts{gap:8px}.qz .opts button{padding:9px 14px;font-size:15px}.qz .msg{margin-top:8px;min-height:20px}}"
    +"@media print{.qz{display:none!important}}";
  document.head.appendChild(st);
  let player=null,timer=null,checks=[],cur=0,busy=false,vid="",apiLoading=false,remoteQs=null;
  const $=id=>document.getElementById(id);
  /* للتجربة السريعة: افتح الصفحة بـ ?qztest=10 يخلي أول سؤال يظهر بعد ١٠ ثواني */
  const testT=(()=>{const m=location.search.match(/qztest=(\d+)/);return m?+m[1]:0})();

  function loadApi(cb){
    if(window.YT&&YT.Player)return cb();
    if(!apiLoading){apiLoading=true;const s=document.createElement("script");s.src="https://www.youtube.com/iframe_api";document.head.appendChild(s);}
    const w=setInterval(()=>{if(window.YT&&YT.Player){clearInterval(w);cb();}},200);
  }
  const box=()=>document.querySelector(".qz .box");
  /* حماية السؤال من النسخ والتصوير قدر الإمكان: إخفاء لو الطالب ساب الصفحة،
     ومنع القائمة والنسخ والطباعة. (مفيش موقع يقدر يمنع الاسكرين شوت نفسه) */
  const shield=on=>{const c=$("qzCard");if(c)c.classList.toggle("shielded",!!on&&c.classList.contains("on"));};
  /* عدّاد المحاولات محفوظ في المتصفح عشان تحديث الصفحة ميصفّرهوش */
  const tkey=q=>"mwaq:"+vid+":"+q.q.slice(0,40);
  const getTries=q=>{try{return +localStorage.getItem(tkey(q))||0}catch(e){return 0}};
  const setTries=(q,n)=>{try{n?localStorage.setItem(tkey(q),n):localStorage.removeItem(tkey(q))}catch(e){}};
  function fetchQs(id){
    return new Promise(res=>{
      let done=false;const fin=v=>{if(!done){done=true;res(v)}};
      setTimeout(()=>fin(null),4000);
      try{
        fetch(MWA_SB_URL+"/rest/v1/quiz_questions?select=question,choices,answer,at_minute,sort&video_id=eq."+encodeURIComponent(id)+"&order=sort.asc",{headers:{apikey:MWA_SB_KEY}})
          .then(r=>r.ok?r.json():null)
          .then(rows=>{
            if(!Array.isArray(rows)||!rows.length)return fin(null);
            const out=rows.filter(r=>r&&r.question&&Array.isArray(r.choices)&&r.choices.length>1&&r.answer>=0&&r.answer<r.choices.length)
              .map(r=>({q:r.question,choices:r.choices.map(String),a:+r.answer,t:r.at_minute!=null&&r.at_minute!==""?Math.round(+r.at_minute*60):undefined}));
            fin(out.length?out:null);
          }).catch(()=>fin(null));
      }catch(e){fin(null)}
    });
  }
  function open(id,title){
    vid=id;cur=0;busy=false;remoteQs=null;
    $("qzTitle").textContent=title||"الحصة";
    $("qzCard").classList.remove("on");
    $("qzMsg").textContent="";
    $("qz").classList.add("on");
    document.body.style.overflow="hidden";
    const z=$("qz");
    z.oncontextmenu=e=>e.preventDefault();
    z.oncopy=e=>e.preventDefault();
    document.addEventListener("visibilitychange",shieldVis);
    window.addEventListener("blur",shieldOn);
    window.addEventListener("focus",shieldOff);
    window.addEventListener("beforeprint",shieldOn);
    window.addEventListener("afterprint",shieldOff);
    fetchQs(id).then(r=>{remoteQs=r;if(vid===id&&$("qz").classList.contains("on"))loadApi(start);});
  }
  const shieldVis=()=>shield(document.hidden);
  const shieldOn=()=>shield(true);
  const shieldOff=()=>shield(false);
  function start(){
    if(player){try{player.destroy();}catch(e){}player=null;}
    $("qzPlayerWrap").innerHTML='<div id="qzPlayer"></div>';
    player=new YT.Player("qzPlayer",{videoId:vid,width:"100%",height:"100%",
      playerVars:{rel:0,fs:0,disablekb:1,modestbranding:1,iv_load_policy:3,autoplay:1,origin:location.origin},
      events:{onReady:onReady,onStateChange:onState}});
  }
  function onReady(){
    const dur=player.getDuration()||1e9;
    const qs=(remoteQs||MWA_QUIZZES[vid]||[]).slice();
    checks=qs.map((q,i)=>({t:typeof q.t==="number"?q.t:MWA_QUIZ_INTERVAL*(i+1),q:q}))
             .filter(c=>c.t<dur-4).sort((a,b)=>a.t-b.t);
    if(!checks.length&&qs.length)checks=[{t:Math.max(20,dur-8),q:qs[0]}];
    if(testT)checks=checks.map((c,i)=>({t:testT*(i+1),q:c.q}));
    dots();
    try{player.playVideo();}catch(e){}
    clearInterval(timer);timer=setInterval(tick,500);
  }
  function onState(ev){if(ev.data===0){clearInterval(timer);endCard();}}
  function tick(){
    if(busy||!player||!player.getCurrentTime)return;
    if(cur>=checks.length)return;
    const t=player.getCurrentTime(),c=checks[cur];
    if(t>=c.t-0.25){busy=true;player.pauseVideo();if(t>c.t+2)player.seekTo(c.t,true);showQ(c.q);}
  }
  function dots(){
    $("qzDots").innerHTML=checks.map((c,i)=>'<i class="'+(i<cur?"done":i===cur?"now":"")+'"></i>').join("");
  }
  function showQ(q){
    $("qzPill").textContent="سؤال سريع قبل ما نكمل";
    $("qzPill").style.display="";
    $("qzHint").style.display="";
    $("qzQ").textContent=q.q;
    $("qzMsg").textContent="";$("qzMsg").className="msg";
    const ob=$("qzOpts");ob.innerHTML="";
    let tries=getTries(q);
    q.choices.forEach((ch,i)=>{
      const b=document.createElement("button");b.type="button";b.textContent=ch;
      b.onclick=()=>{
        const m=$("qzMsg");
        if(i===q.a){
          b.classList.add("ok");setTries(q,0);
          Array.prototype.forEach.call(ob.children,x=>{x.disabled=true;});
          m.textContent="برافو! إجابة صحيحة";m.className="msg ok";
          setTimeout(()=>{cur++;dots();$("qzCard").classList.remove("on");box().classList.remove("asking");busy=false;try{player.playVideo();}catch(e){}},1200);
        }else{
          b.classList.add("no");b.disabled=true;
          tries++;setTries(q,tries);
          if(tries>=MWA_MAX_TRIES){
            Array.prototype.forEach.call(ob.children,(x,k)=>{x.disabled=true;if(k===q.a)x.classList.add("ok");});
            m.textContent="الإجابة الصح هي: "+q.choices[q.a]+" · هنرجّعك للشرح اللي قبل السؤال عشان تسمعه تاني";m.className="msg no";
            setTries(q,0);
            setTimeout(()=>{
              const back=cur>0?checks[cur-1].t:0;
              $("qzCard").classList.remove("on");box().classList.remove("asking");
              try{player.seekTo(Math.max(0,back),true);player.playVideo();}catch(e){}
              busy=false;
            },4500);
          }else{
            m.textContent="إجابة غلط، باقي محاولة واحدة. فكّر كويس";m.className="msg no";
          }
        }
      };
      ob.appendChild(b);
    });
    dots();
    box().classList.add("asking");
    $("qzCard").classList.add("on");
  }
  function endCard(){
    busy=true;
    $("qzPill").textContent="الحصة خلصت";
    $("qzHint").style.display="none";
    $("qzQ").textContent="أحسنت! خلّصت الشرح كله";
    $("qzMsg").textContent="";$("qzMsg").className="msg";
    const ob=$("qzOpts");ob.innerHTML="";
    const b=document.createElement("button");b.type="button";b.textContent="إنهاء";b.onclick=close;ob.appendChild(b);
    box().classList.add("asking");
    $("qzCard").classList.add("on");
  }
  function close(){
    clearInterval(timer);
    if(player){try{player.destroy();}catch(e){}player=null;}
    $("qz").classList.remove("on");
    document.body.style.overflow="";
    $("qzCard").classList.remove("on");
    document.removeEventListener("visibilitychange",shieldVis);
    window.removeEventListener("blur",shieldOn);
    window.removeEventListener("focus",shieldOff);
    window.removeEventListener("beforeprint",shieldOn);
    window.removeEventListener("afterprint",shieldOff);
  }
  const bind=()=>{const c=$("qzClose");if(c)c.onclick=close;};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
  return {open:open,close:close};
})();
