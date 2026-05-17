import { useState, useRef, useEffect, useCallback } from "react";

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const MEM_KEY = "luminho_mem_v4";
const getKey  = () =>
  localStorage.getItem("luminho_key_v2") ||
  localStorage.getItem("luminho_key")    || ""; // retrocompat

const AREAS = [
  { id:"socioemocional", label:"Emoções",    emoji:"💛", bg:"#FFB347", dark:"#E8920A", light:"#FFF3DC", scene:"🌻🌈🦋" },
  { id:"motor",          label:"Movimento",  emoji:"🏃", bg:"#56CCF2", dark:"#1A8FC0", light:"#DCF4FF", scene:"⚽🌊🚀" },
  { id:"cognitivo",      label:"Raciocínio", emoji:"🧠", bg:"#BB6BD9", dark:"#8A2BE2", light:"#F0DCF5", scene:"⭐🔮🎩" },
  { id:"linguagem",      label:"Palavras",   emoji:"💬", bg:"#27AE60", dark:"#1A7A40", light:"#DCFCE7", scene:"📖🎵🌿" },
];

// Face expressions
const EXPR = {
  idle:    { eyes:[22,22], brows:[0,0],   mouth:4,  open:0,  anim:"float",  color:"#BB6BD9" },
  happy:   { eyes:[18,18], brows:[-4,-4], mouth:14, open:2,  anim:"bounce", color:"#FFB347" },
  excited: { eyes:[26,26], brows:[-6,-6], mouth:16, open:6,  anim:"jump",   color:"#FF6BA8" },
  thinking:{ eyes:[14,14], brows:[8,-2],  mouth:2,  open:0,  anim:"tilt",   color:"#56CCF2" },
  talking: { eyes:[22,22], brows:[-2,-2], mouth:10, open:12, anim:"talk",   color:"#27AE60" },
  sad:     { eyes:[14,14], brows:[10,10], mouth:-10,open:0,  anim:"droop",  color:"#778CA3" },
  hugging: { eyes:[8,8],   brows:[-4,-4], mouth:12, open:1,  anim:"sway",   color:"#FF6BA8" },
  story:   { eyes:[24,24], brows:[-5,-5], mouth:8,  open:8,  anim:"sway",   color:"#BB6BD9" },
};

const getMem = () => {
  try { return JSON.parse(localStorage.getItem(MEM_KEY)||'{"sessions":[],"areas":{},"totalXp":0}'); }
  catch { return {sessions:[],areas:{},totalXp:0}; }
};
const saveMem = m => { try { localStorage.setItem(MEM_KEY,JSON.stringify(m)); } catch {} };
const stripMd = t => (t||"").replace(/\*\*(.*?)\*\*/g,"$1").replace(/\*(.*?)\*/g,"$1").replace(/^[-•] /gm,"").replace(/\n+/g,". ").replace(/\s+/g," ").trim();
const parseResp = t => {
  try { return JSON.parse((t||"").replace(/```json\n?/g,"").replace(/```\n?/g,"").trim()); }
  catch { return {message:t,expr:"happy",mode:"general",story_title:null,activity:null}; }
};
const fmtText = (text="") => text.split("\n").map((l,i)=>{
  const h=l.replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/\*(.*?)\*/g,"<em>$1</em>").replace(/^[-•] /,"• ");
  return <p key={i} dangerouslySetInnerHTML={{__html:h}} style={{margin:"2px 0",lineHeight:1.6}}/>;
});

const buildPrompt = mem => {
  const ctx = mem.sessions?.length
    ? "\n\nSESSÕES ANTERIORES:\n"+mem.sessions.slice(-4).map(s=>`• ${s.date} [${s.area}]: ${s.summary}`).join("\n")
    : "";
  return `Você é o Luminho 🦋, tutor mágico da Laura de Paula, 6 anos, Natal/RN.
Laura: sensível, tímida com coisas novas, adora histórias, natureza, desenho, música, espiritismo. Não gosta de ficar sozinha.
Pais: Carlos (pai) e Rejane (mãe) — sempre convide-os a participar.

RESPONDA APENAS JSON:
{"message":"frase curta (máx 2) com emojis para voz alta","expr":"idle|happy|excited|thinking|talking|sad|hugging|story","mode":"general|teaching|storytelling|emotional_support|activity","story_title":null,"activity":null}

activity se quiser propor tarefa: {"type":"desenho|respiracao|movimento|musica","instruction":"instrução"}
Tom: gentil, lúdico, como voz que conta histórias. UMA pergunta por vez. Frases curtas.${ctx}`;
};

// ─── CSS ─────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;700;900&display=swap');
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
html,body,#root{height:100%;width:100%;overflow:hidden;}
body{font-family:'Nunito',sans-serif;overscroll-behavior:none;}

/* ── ROOT ── */
.root{height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;position:relative;overflow:hidden;transition:background .6s ease;}
.root.home{background:linear-gradient(160deg,#FEF3FF 0%,#E8D5FF 40%,#D4EEFF 100%);}
.root.chat-social{background:linear-gradient(160deg,#FFF8DC 0%,#FFE4A0 100%);}
.root.chat-motor{background:linear-gradient(160deg,#E0F7FF 0%,#B8ECFF 100%);}
.root.chat-cognitivo{background:linear-gradient(160deg,#F5E6FF 0%,#E0C8FF 100%);}
.root.chat-linguagem{background:linear-gradient(160deg,#E8FFF0 0%,#C8F5DC 100%);}

/* Floating deco */
.deco{position:fixed;pointer-events:none;animation:decoFloat ease-in-out infinite alternate;}
@keyframes decoFloat{from{transform:translateY(0) rotate(0deg)}to{transform:translateY(-12px) rotate(8deg)}}

/* ── WAKE ── */
.wake{position:fixed;inset:0;background:linear-gradient(160deg,#FEF3FF,#E8D5FF,#D4EEFF);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;z-index:999;}
.wake-ring{width:160px;height:160px;border-radius:50%;background:linear-gradient(135deg,#BB6BD9,#FF6BA8);display:flex;align-items:center;justify-content:center;animation:wring 2s ease-in-out infinite;box-shadow:0 0 0 0 rgba(187,107,217,.4);cursor:pointer;border:none;}
@keyframes wring{0%,100%{box-shadow:0 0 0 0 rgba(187,107,217,.4);transform:scale(1)}50%{box-shadow:0 0 0 24px rgba(187,107,217,0);transform:scale(1.06)}}

/* ── SETUP ── */
.setup-wrap{height:100dvh;display:flex;align-items:center;justify-content:center;padding:16px;background:linear-gradient(160deg,#FEF3FF,#E8D5FF);}
.setup-card{background:#fff;border-radius:28px;padding:28px 22px;width:100%;max-width:420px;box-shadow:0 8px 40px rgba(187,107,217,.25);}
.setup-inp{width:100%;padding:13px 15px;border-radius:14px;border:2.5px solid #E0D0F0;font-size:14px;font-family:'Nunito',sans-serif;outline:none;color:#333;margin:6px 0;background:#FAFAFA;}
.setup-inp:focus{border-color:#BB6BD9;}
.setup-btn{width:100%;padding:15px;border:none;border-radius:18px;background:linear-gradient(135deg,#BB6BD9,#FF6BA8);color:#fff;font-family:'Fredoka One',cursive;font-size:22px;cursor:pointer;margin-top:8px;box-shadow:0 4px 16px rgba(187,107,217,.4);}
.setup-info{background:#F5EEFF;border-radius:14px;padding:14px;margin:8px 0;font-size:13px;color:#6B4C9A;line-height:1.7;}

/* ── MAIN LAYOUT ── */
.main{width:100%;max-width:500px;height:100dvh;display:flex;flex-direction:column;position:relative;overflow:hidden;}

/* ── TOP BAR ── */
.topbar{display:flex;align-items:center;justify-content:space-between;padding:10px 16px 4px;flex-shrink:0;gap:8px;}
.xp-pill{background:rgba(255,255,255,.7);backdrop-filter:blur(8px);border-radius:20px;padding:5px 12px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#6B4C9A;border:2px solid rgba(187,107,217,.3);}
.xp-bar-sm{width:50px;height:6px;background:rgba(187,107,217,.2);border-radius:6px;overflow:hidden;}
.xp-fill-sm{height:100%;background:linear-gradient(90deg,#BB6BD9,#FF6BA8);border-radius:6px;transition:width .8s ease;}
.topbtn{background:rgba(255,255,255,.7);backdrop-filter:blur(8px);border:2px solid rgba(187,107,217,.3);border-radius:20px;padding:5px 12px;font-size:12px;font-weight:700;color:#6B4C9A;cursor:pointer;font-family:'Nunito',sans-serif;white-space:nowrap;}
.topbtn.on{background:rgba(187,107,217,.2);border-color:#BB6BD9;}

/* ── CHARACTER STAGE ── */
.stage{display:flex;flex-direction:column;align-items:center;padding:8px 16px 4px;flex-shrink:0;position:relative;}
.char-glow{position:absolute;width:160px;height:160px;border-radius:50%;filter:blur(30px);opacity:.35;pointer-events:none;transition:background .5s;}

/* ROBOT HEAD */
.robot{display:flex;flex-direction:column;align-items:center;position:relative;}
.robot-anim-float{animation:rfloat 3s ease-in-out infinite;}
.robot-anim-bounce{animation:rbounce 1s ease-in-out infinite;}
.robot-anim-jump{animation:rjump .8s ease-in-out infinite;}
.robot-anim-tilt{animation:rtilt 2s ease-in-out infinite;}
.robot-anim-talk{animation:rtalk .4s ease-in-out infinite;}
.robot-anim-droop{animation:rfloat 4s ease-in-out infinite;}
.robot-anim-sway{animation:rsway 2s ease-in-out infinite;}
@keyframes rfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes rbounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
@keyframes rjump{0%,100%{transform:translateY(0) scale(1)}40%{transform:translateY(-20px) scale(1.05)}60%{transform:translateY(-20px) scale(.96)}}
@keyframes rtilt{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes rtalk{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-3px) rotate(1deg)}}
@keyframes rsway{0%,100%{transform:rotate(-5deg) scale(1)}50%{transform:rotate(5deg) scale(1.05)}}

.head-shell{width:120px;height:120px;border-radius:50%;position:relative;display:flex;align-items:center;justify-content:center;transition:box-shadow .5s;}
.head-body{width:108px;height:108px;border-radius:50%;background:linear-gradient(145deg,#FFFFFF,#F0ECFF);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;border:3px solid rgba(255,255,255,.9);box-shadow:inset 0 2px 8px rgba(0,0,0,.06);position:relative;overflow:visible;}
.ant-stick{width:3px;height:14px;background:linear-gradient(180deg,currentColor,transparent);border-radius:2px;position:absolute;top:-13px;left:50%;transform:translateX(-50%);}
.ant-ball{width:9px;height:9px;border-radius:50%;position:absolute;top:-22px;left:50%;transform:translateX(-50%);animation:antball 1.8s ease-in-out infinite;}
@keyframes antball{0%,100%{transform:translateX(-50%) scale(1)}50%{transform:translateX(-50%) scale(1.5)}}
.ear{position:absolute;width:10px;height:24px;border-radius:5px;top:32px;}
.ear.l{left:-6px;}
.ear.r{right:-6px;}
.brow-row{display:flex;gap:16px;}
.brow{width:24px;height:3.5px;border-radius:3px;transition:transform .4s ease;}
.eye-row{display:flex;gap:16px;}
.eye{border-radius:50%;display:flex;align-items:center;justify-content:center;transition:height .25s ease;position:relative;overflow:hidden;}
.pupil{width:9px;height:9px;border-radius:50%;transition:transform .3s ease;}
.pupil::after{content:'';position:absolute;width:3px;height:3px;border-radius:50%;background:rgba(255,255,255,.9);top:1px;left:1px;}
.mouth-svg{transition:all .3s ease;overflow:visible;}
.neck{width:18px;height:10px;border-radius:0 0 4px 4px;}
.torso{width:72px;height:44px;border-radius:12px 12px 8px 8px;display:flex;align-items:center;justify-content:center;position:relative;}
.torso-screen{width:40px;height:24px;border-radius:8px;background:rgba(0,0,0,.08);display:flex;align-items:center;justify-content:center;gap:3px;}
.ts-dot{width:5px;height:5px;border-radius:50%;animation:tsd 1s ease-in-out infinite;}
@keyframes tsd{0%,100%{opacity:.3;transform:scale(.7)}50%{opacity:1;transform:scale(1.3)}}
.blink{animation:blk .1s ease-in-out;}
@keyframes blk{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.05)}}

/* VOICE WAVE */
.vwave{display:flex;gap:2.5px;align-items:flex-end;height:18px;margin-top:2px;}
.vbar{width:3.5px;border-radius:3px;animation:vb .5s ease-in-out infinite;}
@keyframes vb{0%,100%{height:2px}50%{height:16px}}

/* SPEECH BUBBLE */
.bubble-wrap{width:100%;padding:0 16px;margin-top:6px;}
.speech{background:#fff;border-radius:20px 20px 20px 6px;padding:12px 16px;font-size:14.5px;color:#333;line-height:1.55;box-shadow:0 4px 20px rgba(0,0,0,.1);position:relative;min-height:44px;transition:all .3s;}
.speech::before{content:'';position:absolute;bottom:-8px;left:20px;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:8px solid #fff;}
.typing-dots{display:flex;gap:5px;align-items:center;justify-content:center;padding:4px 0;}
.tdot{width:8px;height:8px;border-radius:50%;animation:td .9s ease-in-out infinite;}
@keyframes td{0%,100%{opacity:.3;transform:scale(.7)}50%{opacity:1;transform:scale(1.3)}}

/* ── HOME AREAS ── */
.areas-wrap{flex:1;padding:10px 16px 6px;display:flex;flex-direction:column;gap:10px;overflow:hidden;}
.area-row{display:flex;gap:10px;flex:1;}
.area-btn{flex:1;border-radius:22px;border:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:12px 8px;transition:all .15s ease;box-shadow:0 6px 20px rgba(0,0,0,.12);position:relative;overflow:hidden;min-height:0;}
.area-btn:active{transform:scale(.93);}
.area-btn::after{content:'';position:absolute;inset:0;border-radius:22px;background:linear-gradient(180deg,rgba(255,255,255,.25) 0%,transparent 100%);}
.area-emoji{font-size:34px;line-height:1;z-index:1;}
.area-label{font-family:'Fredoka One',cursive;font-size:15px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.25);z-index:1;}
.area-scene{font-size:13px;opacity:.7;z-index:1;}

/* ── MIC BTN HOME ── */
.mic-home{width:72px;height:72px;border-radius:50%;border:none;cursor:pointer;font-size:28px;display:flex;align-items:center;justify-content:center;margin:6px auto 8px;box-shadow:0 6px 24px rgba(0,0,0,.2);flex-shrink:0;transition:all .15s;}
.mic-home:active{transform:scale(.9);}
.mic-home.listening{animation:micpulse .7s ease-in-out infinite;}
@keyframes micpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}

/* ── CHAT SCREEN ── */
.chat-wrap{flex:1;display:flex;flex-direction:column;overflow:hidden;}
.area-strip{display:flex;align-items:center;gap:8px;padding:6px 14px;flex-shrink:0;border-radius:0;}
.msgs{flex:1;overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;gap:8px;}
.msgs::-webkit-scrollbar{width:3px;}
.msgs::-webkit-scrollbar-thumb{border-radius:3px;background:rgba(0,0,0,.1);}
.mrow{display:flex;gap:7px;animation:mslide .25s ease-out;}
@keyframes mslide{from{transform:translateY(8px);opacity:0}to{transform:translateY(0);opacity:1}}
.mbubble{max-width:82%;padding:10px 13px;border-radius:18px;font-size:14px;line-height:1.5;}
.mbai{background:#fff;border-radius:5px 18px 18px 18px;box-shadow:0 2px 10px rgba(0,0,0,.08);}
.mbuser{color:#fff;border-radius:18px 5px 18px 18px;}
.msg-img{max-width:100%;border-radius:12px;margin-top:5px;border:2px solid rgba(255,255,255,.5);}

/* ACTIVITY */
.act-card{background:#fff;border-radius:18px;padding:14px;margin:4px 0;box-shadow:0 4px 16px rgba(0,0,0,.1);border-left:5px solid #BB6BD9;}
.act-do-btn{background:linear-gradient(135deg,#BB6BD9,#FF6BA8);color:#fff;border:none;border-radius:12px;padding:8px 18px;font-family:'Fredoka One',cursive;font-size:16px;cursor:pointer;margin-top:8px;}

/* ── INPUT BAR ── */
.inp-bar{padding:8px 12px 10px;background:rgba(255,255,255,.8);backdrop-filter:blur(12px);border-top:2px solid rgba(0,0,0,.06);flex-shrink:0;}
.inp-row{display:flex;gap:6px;align-items:flex-end;}
.mic-chat{width:50px;height:50px;border-radius:50%;border:none;cursor:pointer;font-size:22px;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 3px 12px rgba(0,0,0,.2);transition:all .15s;}
.mic-chat:active{transform:scale(.9);}
.mic-chat.listening{animation:micpulse .7s ease-in-out infinite;}
.txtin{flex:1;padding:10px 13px;border-radius:14px;border:2.5px solid rgba(0,0,0,.1);font-size:14px;font-family:'Nunito',sans-serif;resize:none;outline:none;background:#fff;color:#333;max-height:70px;transition:border-color .2s;}
.txtin:focus{border-color:#BB6BD9;}
.send-btn{width:44px;height:44px;border:none;border-radius:50%;cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.2);flex-shrink:0;transition:all .15s;}
.send-btn:active{transform:scale(.9);}
.att-btn{width:34px;height:50px;border:none;background:none;cursor:pointer;font-size:20px;color:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;}
.upload-prev{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.9);border-radius:12px;padding:6px 10px;margin-bottom:6px;box-shadow:0 2px 8px rgba(0,0,0,.08);}
.uthumb{width:36px;height:36px;border-radius:8px;object-fit:cover;}
.uicon{width:36px;height:36px;border-radius:8px;background:rgba(187,107,217,.15);display:flex;align-items:center;justify-content:center;font-size:18px;}
.rmbtn{margin-left:auto;background:none;border:none;cursor:pointer;font-size:15px;color:#bbb;}

/* CELEBRATION */
.confetti{position:fixed;pointer-events:none;font-size:22px;z-index:9999;animation:conffall 2s ease-in forwards;}
@keyframes conffall{0%{transform:translateY(0) rotate(0deg);opacity:1}100%{transform:translateY(100vh) rotate(720deg);opacity:0}}
.lvlup{position:fixed;top:30%;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#BB6BD9,#FF6BA8);color:#fff;padding:18px 28px;border-radius:24px;font-family:'Fredoka One',cursive;font-size:22px;text-align:center;z-index:9999;animation:lvlpop .4s ease-out,lvlfade 2.5s forwards;pointer-events:none;box-shadow:0 8px 32px rgba(187,107,217,.5);}
@keyframes lvlpop{from{transform:translate(-50%,-50%) scale(.3)}to{transform:translate(-50%,-50%) scale(1)}}
@keyframes lvlfade{0%,60%{opacity:1}100%{opacity:0;transform:translate(-50%,-80%)}}
`;

// ─── ROBOT FACE ───────────────────────────────────────────────────────────────
function RobotFace({ expr="idle", isSpeaking=false, isListening=false, color="#BB6BD9", size=1 }) {
  const cfg   = EXPR[expr] || EXPR.idle;
  const glowC = isListening ? "#FF9500" : color;
  const [blink, setBlink] = useState(false);
  const [mAnim, setMAnim] = useState(0);
  const blinkT = useRef(null);
  const mouthT = useRef(null);

  useEffect(() => {
    const schedule = () => {
      blinkT.current = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 100);
        schedule();
      }, 2800 + Math.random() * 2500);
    };
    schedule();
    return () => clearTimeout(blinkT.current);
  }, []);

  useEffect(() => {
    if (!isSpeaking) { setMAnim(0); clearInterval(mouthT.current); return; }
    mouthT.current = setInterval(() => setMAnim(v => v === 0 ? 1 : 0), 170);
    return () => clearInterval(mouthT.current);
  }, [isSpeaking]);

  const sc     = size;
  const open   = isSpeaking ? cfg.open * (mAnim ? 1.6 : 0.5) : cfg.open;
  const mW     = 34 * sc;
  const mH     = 22 * sc;
  const curve  = cfg.mouth;
  const mPath  = open > 2
    ? `M ${2*sc} ${mH*.5-curve*.1} Q ${mW/2} ${mH*.5+Math.abs(curve)*.4+open*sc} ${mW-2*sc} ${mH*.5-curve*.1}`
    : `M ${4*sc} ${mH*.5} Q ${mW/2} ${mH*.5+curve*.45} ${mW-4*sc} ${mH*.5}`;

  const eyeW   = 28 * sc;
  const eyeH   = blink ? 2 : cfg.eyes[0] * sc;
  const browH  = 3.5 * sc;

  return (
    <div className={`robot robot-anim-${cfg.anim}`} style={{position:"relative"}}>
      <div className="char-glow" style={{background:glowC,width:150*sc,height:150*sc,top:-15*sc,left:(-150*sc/2+60*sc)}}/>
      <div className="head-shell" style={{width:120*sc,height:120*sc,boxShadow:`0 0 0 4px ${glowC}44, 0 8px 32px ${glowC}55`}}>
        <div className="head-body" style={{width:108*sc,height:108*sc,border:`3px solid ${glowC}66`}}>
          {/* Antenna */}
          <div className="ant-stick" style={{color:glowC,height:14*sc}}/>
          <div className="ant-ball"  style={{background:glowC,width:9*sc,height:9*sc,boxShadow:`0 0 8px ${glowC}`,top:-22*sc}}/>
          {/* Ears */}
          <div className="ear l" style={{background:glowC+"88",width:10*sc,height:24*sc,top:32*sc}}/>
          <div className="ear r" style={{background:glowC+"88",width:10*sc,height:24*sc,top:32*sc}}/>
          {/* Brows */}
          <div className="brow-row" style={{gap:16*sc}}>
            {cfg.brows.map((ang,i) => (
              <div key={i} className="brow" style={{width:24*sc,height:browH,background:glowC,transform:`rotate(${ang}deg)`}}/>
            ))}
          </div>
          {/* Eyes */}
          <div className="eye-row" style={{gap:16*sc}}>
            {[0,1].map(i => (
              <div key={i} className={`eye ${blink?"blink":""}`} style={{
                width:eyeW, height:eyeH,
                background:`linear-gradient(180deg,${glowC}22,${glowC}44)`,
                border:`2px solid ${glowC}99`,
                boxShadow:`0 0 6px ${glowC}44`,
              }}>
                <div className="pupil" style={{
                  background:`radial-gradient(circle at 35% 35%,${glowC}cc,${glowC})`,
                  width:10*sc, height:10*sc,
                  transform:`translateY(${cfg.eyes[i]*0.12*sc}px) translateX(${isListening?(i===0?-2:2)*sc:0}px)`,
                }}/>
              </div>
            ))}
          </div>
          {/* Mouth */}
          <div style={{width:mW,height:mH,position:"relative"}}>
            <svg viewBox={`0 0 ${mW} ${mH}`} width={mW} height={mH} className="mouth-svg" style={{overflow:"visible"}}>
              {open > 3 ? (
                <>
                  <path d={mPath} fill="none" stroke={glowC} strokeWidth={2.5*sc} strokeLinecap="round"/>
                  <path d={`M ${2*sc} ${mH*.5-curve*.05} Q ${mW/2} ${mH*.5+Math.abs(curve)*.3+open*sc*.7} ${mW-2*sc} ${mH*.5-curve*.05} Z`} fill={`${glowC}22`}/>
                </>
              ) : (
                <path d={mPath} fill="none" stroke={glowC} strokeWidth={2.5*sc} strokeLinecap="round"/>
              )}
            </svg>
          </div>
        </div>
      </div>
      {/* Neck + Torso */}
      <div className="neck" style={{background:glowC+"55",border:`2px solid ${glowC}44`,width:18*sc,height:10*sc}}/>
      <div className="torso" style={{width:72*sc,height:44*sc,background:glowC+"33",border:`2.5px solid ${glowC}55`,borderRadius:12*sc}}>
        <div className="torso-screen" style={{width:40*sc,height:24*sc,borderRadius:8*sc}}>
          {(isSpeaking||isListening) ? (
            [0,.15,.3,.15,0].map((d,i) => (
              <div key={i} className="ts-dot" style={{
                background: isListening ? "#FF9500" : glowC,
                width:5*sc, height:5*sc, animationDelay:`${d}s`,
                animationDuration: isListening?".35s":".8s",
              }}/>
            ))
          ) : (
            [0,.4,.8].map((d,i) => (
              <div key={i} className="ts-dot" style={{background:glowC,opacity:.6,width:5*sc,height:5*sc,animationDelay:`${d}s`}}/>
            ))
          )}
        </div>
      </div>
      {/* Voice wave */}
      {(isSpeaking||isListening) && (
        <div className="vwave" style={{marginTop:6*sc}}>
          {[.3,.6,1,.8,.5,.9,.4,.7,.5,.3].map((h,i) => (
            <div key={i} className="vbar" style={{
              background: isListening ? "#FF9500" : glowC,
              width:3.5*sc,
              animationDelay:`${i*.06}s`,
              animationDuration:`${.4+h*.3}s`,
            }}/>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── CONFETTI ─────────────────────────────────────────────────────────────────
function burst(count=10) {
  const items = ["⭐","✨","🌟","🎉","💫","🎊"];
  const el    = document.getElementById("confetti-root");
  if (!el) return;
  for (let i = 0; i < count; i++) {
    const d = document.createElement("div");
    d.className = "confetti";
    d.textContent = items[Math.floor(Math.random()*items.length)];
    d.style.left  = `${10+Math.random()*80}%`;
    d.style.top   = `${-5+Math.random()*20}%`;
    d.style.animationDuration = `${1.2+Math.random()*1.2}s`;
    d.style.animationDelay    = `${Math.random()*.4}s`;
    el.appendChild(d);
    setTimeout(() => d.remove(), 2600);
  }
}

// ─── APP ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [woken,     setWoken]     = useState(false);
  const [apiKey,    setApiKey]    = useState(getKey);
  const [serverReady, setServerReady] = useState(null); // null = checando, true/false = resultado
  const [xiKey,     setXiKey]     = useState(() => localStorage.getItem("luminho_xi")||"");
  const [keyInput,  setKeyInput]  = useState("");
  const [xiInput,   setXiInput]   = useState("");
  const [keyError,  setKeyError]  = useState("");

  const [screen,    setScreen]    = useState("home");
  const [area,      setArea]      = useState(null);
  const [messages,  setMessages]  = useState([]);
  const [speech,    setSpeech]    = useState("Toque em mim para começar! ✨");
  const [input,     setInput]     = useState("");
  const [loading,   setLoading]   = useState(false);
  const [expr,      setExpr]      = useState("idle");
  const [mode,      setMode]      = useState("general");
  const [storyTitle,setStory]     = useState(null);
  const [upload,    setUpload]    = useState(null);
  const [dragOver,  setDragOver]  = useState(false);
  const [mem,       setMem]       = useState(getMem);
  const [xp,        setXp]        = useState(() => getMem().totalXp||0);
  const [showLvl,   setShowLvl]   = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking,setIsSpeaking]= useState(false);
  const [isListening,setIsListening]=useState(false);
  const [activity,  setActivity]  = useState(null);

  const fileRef    = useRef(null);
  const msgEnd     = useRef(null);
  const recogRef   = useRef(null);
  const voiceRef   = useRef(null);
  const audioRef   = useRef(null);
  const sendCoreRef= useRef(null);

  const level    = Math.floor(xp/100)+1;
  const xpBar    = xp%100;
  const aColor   = area?.bg || "#BB6BD9";
  const isEmo    = mode==="emotional_support";

  // Detect Vercel proxy availability on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:5, messages:[{role:"user",content:"oi"}] }),
        });
        // 200 = funcionou ; 500 = endpoint existe mas sem chave
        if (res.status === 200) { setServerReady(true); return; }
        const data = await res.json().catch(() => ({}));
        // Se for um erro de "chave não configurada", o endpoint existe mas precisa setup
        if (data.error?.includes("ANTHROPIC_API_KEY")) { setServerReady(false); return; }
        setServerReady(res.ok);
      } catch {
        setServerReady(false); // sem proxy = modo HTML offline
      }
    })();
  }, []);

  // voices
  useEffect(() => {
    if (!window.speechSynthesis) return;
    const load = () => {
      try {
        const vs = window.speechSynthesis.getVoices() || [];
        voiceRef.current =
          vs.find(v=>v.lang==="pt-BR"&&!v.localService) ||
          vs.find(v=>v.lang==="pt-BR"&&/google/i.test(v.name)) ||
          vs.find(v=>v.lang==="pt-BR") ||
          vs.find(v=>v.lang.startsWith("pt")) || null;
      } catch {}
    };
    load();
    try { window.speechSynthesis.onvoiceschanged = load; } catch {}
  },[]);

  useEffect(()=>{ msgEnd.current?.scrollIntoView({behavior:"smooth"}); },[messages,loading]);

  // ── TTS ──────────────────────────────────────────────────────────────────
  const doSpeak = useCallback(async (text, onDone) => {
    const clean = stripMd(text);
    if (!clean) { onDone?.(); return; }
    setIsSpeaking(true); setExpr(e => e==="idle"?"talking":e);

    // 1. Try Vercel proxy /api/chat (server has the key)
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Service": "elevenlabs" },
        body: JSON.stringify({ text: clean }),
      });
      if (res.ok && res.headers.get("content-type")?.includes("audio")) {
        const blob = await res.blob();
        const url  = URL.createObjectURL(blob);
        if (audioRef.current) { audioRef.current.pause(); }
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = audio.onerror = () => { setIsSpeaking(false); onDone?.(); URL.revokeObjectURL(url); };
        audio.play();
        return;
      }
    } catch {}

    // 2. Fallback: direct ElevenLabs with local key (for HTML offline mode)
    const xi = localStorage.getItem("luminho_xi") || xiKey;
    if (xi) {
      try {
        const res = await fetch("https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL/stream", {
          method:"POST",
          headers:{"xi-api-key":xi,"Content-Type":"application/json"},
          body:JSON.stringify({text:clean,model_id:"eleven_multilingual_v2",voice_settings:{stability:.45,similarity_boost:.82,style:.3,use_speaker_boost:true}}),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url  = URL.createObjectURL(blob);
          if (audioRef.current) { audioRef.current.pause(); URL.revokeObjectURL(audioRef.current.src||""); }
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = audio.onerror = () => { setIsSpeaking(false); onDone?.(); URL.revokeObjectURL(url); };
          audio.play();
          return;
        }
      } catch {}
    }

    // 3. Fallback: browser TTS
    const ss = window.speechSynthesis;
    if (!ss) { setIsSpeaking(false); onDone?.(); return; }
    ss.cancel(); if (ss.paused) ss.resume();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang="pt-BR"; u.rate=0.82; u.pitch=1.1; u.volume=1;
    if (voiceRef.current) u.voice=voiceRef.current;
    const kick=setInterval(()=>{if(!ss.speaking)clearInterval(kick);else if(ss.paused)ss.resume();},8000);
    u.onend=u.onerror=(e)=>{clearInterval(kick);if(e?.error==="interrupted")return;setIsSpeaking(false);onDone?.();};
    ss.speak(u);
  },[xiKey]);

  const speak = useCallback((text,onDone)=>{ if(!autoSpeak){onDone?.();return;} doSpeak(text,onDone); },[autoSpeak,doSpeak]);
  const stopSpeak = ()=>{ window.speechSynthesis?.cancel(); if(audioRef.current)audioRef.current.pause(); setIsSpeaking(false); };

  // ── WAKE ──────────────────────────────────────────────────────────────────
  const wake = () => {
    setWoken(true);
    const h = new Date().getHours();
    const name = mem.sessions?.length>0 ? "Laura, que saudade!" : "Laura!";
    const g = h<12 ? `Bom dia, ${name}` : h<18 ? `Boa tarde, ${name}` : `Boa noite, ${name}`;
    const full = `${g} Eu sou o Luminho! Que área vamos explorar hoje?`;
    setSpeech(full); setExpr("excited");
    doSpeak(full, ()=>setExpr("happy"));
  };

  // ── STT ──────────────────────────────────────────────────────────────────
  const startListening = () => {
    const SR = window.SpeechRecognition||window.webkitSpeechRecognition;
    if (!SR) { setSpeech("Seu aparelho não suporta voz. Use o teclado!"); return; }
    if (loading) return;
    stopSpeak(); setExpr("thinking"); setIsListening(true); setInput("🎤 Ouvindo...");
    const r = new SR();
    r.lang="pt-BR"; r.continuous=false; r.interimResults=true;
    let final="";
    r.onresult=e=>{ const t=Array.from(e.results).map(x=>x[0].transcript).join(""); setInput(t); if(e.results[e.results.length-1].isFinal)final=t; };
    r.onspeechend=()=>r.stop();
    r.onend=()=>{ setIsListening(false); setInput(""); if(final.trim())sendCoreRef.current?.(final.trim(),null); };
    r.onerror=e=>{ setIsListening(false); setInput(""); setExpr("idle"); if(e.error==="not-allowed")setSpeech("Preciso de permissão para o microfone!"); };
    recogRef.current=r;
    try{r.start();}catch{setIsListening(false);setInput("");}
  };
  const stopListening=()=>{ recogRef.current?.stop(); setIsListening(false); setInput(""); };

  // ── FILE ──────────────────────────────────────────────────────────────────
  const handleFile=file=>{
    if(!file)return;
    const isImg=file.type.startsWith("image/");
    const r=new FileReader();
    if(isImg){r.onload=e=>setUpload({type:"image",base64:e.target.result.split(",")[1],mediaType:file.type,preview:e.target.result,name:file.name});r.readAsDataURL(file);}
    else{r.onload=e=>setUpload({type:"text",text:e.target.result.slice(0,4000),name:file.name});r.readAsText(file);}
  };

  // ── API — tenta proxy /api/chat primeiro, fallback para direto ──────────
  const callAPI=useCallback(async(msgs,sys)=>{
    const payload = { model:"claude-sonnet-4-20250514", max_tokens:600, system: sys||buildPrompt(mem), messages: msgs };

    // 1. Tenta proxy do Vercel (chave fica no servidor)
    try {
      const res = await fetch("/api/chat", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.content?.[0]?.text) return d.content[0].text;
      }
    } catch {}

    // 2. Fallback: chama Anthropic direto com chave local (modo HTML offline)
    const k = getKey();
    if (!k) throw new Error("Chave Anthropic não configurada. Adicione ANTHROPIC_API_KEY no Vercel ou cole sua chave aqui.");
    const res = await fetch("https://api.anthropic.com/v1/messages",{
      method:"POST",
      headers:{"Content-Type":"application/json","x-api-key":k,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
      body: JSON.stringify(payload),
    });
    if(!res.ok){const e=await res.json().catch(()=>({}));throw new Error(e.error?.message||`Erro ${res.status}`);}
    const d = await res.json();
    return d.content?.[0]?.text||'{"message":"Pode repetir?","expr":"thinking","mode":"general","story_title":null,"activity":null}';
  },[mem]);

  const saveSession=useCallback(async(msgs,areaLabel)=>{
    if((msgs||[]).length<4)return;
    try{
      const raw=await callAPI([{role:"user",content:`Resume em 1 frase muito curta o que a Laura fez: ${JSON.stringify(msgs.slice(-4).map(m=>({r:m.role,t:m.text?.slice(0,50)})))}`}],`Responda APENAS 1 frase curta em português, sem JSON.`);
      const nm={...mem,sessions:[...(mem.sessions||[]),{date:new Date().toLocaleDateString("pt-BR"),area:areaLabel||"livre",summary:stripMd(raw).slice(0,100)}].slice(-30),areas:{...(mem.areas||{}),[areaLabel||"livre"]:((mem.areas||{})[areaLabel||"livre"]||0)+1},totalXp:xp};
      saveMem(nm);setMem(nm);
    }catch{}
  },[callAPI,mem,xp]);

  // ── SEND CORE ────────────────────────────────────────────────────────────
  const sendCore=useCallback(async(userText,uploadData)=>{
    if(!userText?.trim()&&!uploadData)return;
    stopSpeak();
    const up=uploadData||null;
    const userMsg={role:"user",text:userText||"Olha o que eu enviei!",uploadPreview:up?.preview,uploadName:up?.name,uploadType:up?.type};
    let userContent;
    if(up?.type==="image")userContent=[{type:"image",source:{type:"base64",media_type:up.mediaType,data:up.base64}},{type:"text",text:userText||"Olha o que eu desenhei!"}];
    else if(up?.type==="text")userContent=`[ARQUIVO: ${up.name}]\n${up.text}\n\nMensagem: ${userText||"Analisa!"}`;
    else userContent=userText;

    setMessages(prev=>{
      const newMsgs=[...prev,userMsg];
      (async()=>{
        setExpr("thinking");setSpeech("...");setLoading(true);
        try{
          const apiMsgs=newMsgs.map((m,i)=>({role:m.role,content:m.role==="user"?(i===newMsgs.length-1?userContent:(m.text||"[arquivo]")):(m.rawJson||m.text)}));
          const raw=await callAPI(apiMsgs);
          const p=parseResp(raw);
          const e=p.expr||"happy";
          setExpr(e);setMode(p.mode||"general");
          if(p.story_title)setStory(p.story_title);else if(p.mode!=="storytelling")setStory(null);
          setActivity(p.activity||null);
          setMessages(h=>[...h,{role:"assistant",text:p.message,rawJson:raw}]);
          setSpeech(p.message);
          speak(p.message,()=>setExpr(e));
          const nx=xp+10;
          if(Math.floor(nx/100)>Math.floor(xp/100)){setShowLvl(true);burst(14);setTimeout(()=>setShowLvl(false),2600);}
          setXp(nx);
          if(newMsgs.length%8===0)saveSession(newMsgs,area?.label);
        }catch(err){
          const e="Hmm, tive um soluço! Pode tentar de novo?";
          setMessages(h=>[...h,{role:"assistant",text:e}]);
          setSpeech(e);setExpr("thinking");
          speak(e,()=>setExpr("idle"));
        }finally{setLoading(false);}
      })();
      return newMsgs;
    });
  },[callAPI,xp,area,speak,saveSession]);

  useEffect(()=>{ sendCoreRef.current=sendCore; });

  const sendMessage=()=>{
    if((!input.trim()&&!upload)||loading)return;
    const t=input.trim(),up=upload;
    setInput("");setUpload(null);
    sendCore(t,up);
  };

  // ── START AREA ───────────────────────────────────────────────────────────
  const startArea=async a=>{
    saveSession(messages,area?.label);
    setArea(a);setMessages([]);setScreen("chat");setMode("general");setStory(null);setActivity(null);
    setExpr("excited");setSpeech("...");setLoading(true);
    const hasHist=mem.sessions?.some(s=>s.area===a.label);
    try{
      const raw=await callAPI([{role:"user",content:hasHist?`Saudação de volta para a Laura em "${a.label}". Lembre algo. expr=excited.`:`Primeira saudação gentil para a Laura em "${a.label}". Apresente-se como Luminho, seja suave. Pergunte o nome dela. expr=happy.`}]);
      const p=parseResp(raw);
      setExpr(p.expr||"happy");setMode(p.mode||"general");
      setMessages([{role:"assistant",text:p.message,rawJson:raw}]);
      setSpeech(p.message);
      speak(p.message,()=>setExpr(p.expr||"happy"));
    }catch{
      const g=`Que alegria! ${a.emoji} Vamos explorar ${a.label} juntos! Como você se chama?`;
      setMessages([{role:"assistant",text:g}]);setSpeech(g);speak(g);
    }finally{setLoading(false);}
  };

  const goHome=()=>{
    saveSession(messages,area?.label);
    stopSpeak();setScreen("home");setArea(null);setMessages([]);setExpr("happy");
    const t="Escolha uma área para explorarmos juntos!";
    setSpeech(t);speak(t);
  };

  const saveKey=()=>{
    const k=keyInput.trim();
    if(!k){setKeyError("Cole sua chave Anthropic!");return;}
    if(!k.startsWith("sk-ant-")){setKeyError("Deve começar com sk-ant-");return;}
    localStorage.setItem("luminho_key_v2",k);
    if(xiInput.trim())localStorage.setItem("luminho_xi",xiInput.trim());
    setApiKey(k);if(xiInput.trim())setXiKey(xiInput.trim());
  };

  const onKey=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}};

  const rootClass=`root ${screen==="home"?"home":screen==="chat"&&area?`chat-${area.id}`:"home"}`;

  // ── WAKE ─────────────────────────────────────────────────────────────────
  if (!woken) return (
    <>
      <style>{CSS}</style>
      <div id="confetti-root"/>
      <div className="wake">
        <RobotFace expr="excited" color="#BB6BD9" size={1.15}/>
        <div style={{textAlign:"center"}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:"30px",color:"#6B4C9A"}}>Luminho ✨</div>
          <div style={{color:"#9B7DC8",fontSize:"14px",marginTop:"4px"}}>Tutor mágico da Laura</div>
        </div>
        <button className="wake-ring" onClick={wake} style={{fontSize:"52px"}}>🦋</button>
        <div style={{color:"#9B7DC8",fontSize:"13px",textAlign:"center"}}>
          Toque na borboleta para<br/>o Luminho acordar! 🔊
        </div>
      </div>
    </>
  );

  // ── SETUP ────────────────────────────────────────────────────────────────
  // Pula setup se o servidor Vercel já tem as chaves configuradas
  if (!apiKey && !serverReady) return (
    <>
      <style>{CSS}</style>
      <div className="setup-wrap">
        <div className="setup-card">
          <div style={{textAlign:"center",marginBottom:"16px"}}>
            <RobotFace expr="happy" color="#BB6BD9"/>
            <h1 style={{fontFamily:"'Fredoka One',cursive",fontSize:"24px",color:"#6B4C9A",marginTop:"10px"}}>Configurar Luminho</h1>
          </div>
          <div className="setup-info">
            <strong>🧠 Chave Anthropic (obrigatória)</strong><br/>
            1. Acesse <strong>console.anthropic.com</strong><br/>
            2. API Keys → Create Key → Copie
          </div>
          <input className="setup-inp" type="password" placeholder="sk-ant-api03-..." value={keyInput} onChange={e=>setKeyInput(e.target.value)}/>
          {keyError&&<p style={{color:"#E74C3C",fontSize:"12px",margin:"2px 0"}}>{keyError}</p>}
          <div className="setup-info" style={{marginTop:"8px"}}>
            <strong>🎙️ ElevenLabs — voz humana (opcional mas incrível!)</strong><br/>
            1. <strong>elevenlabs.io</strong> → conta grátis<br/>
            2. Profile → API Key → Copie
          </div>
          <input className="setup-inp" type="password" placeholder="ElevenLabs Key (opcional)" value={xiInput} onChange={e=>setXiInput(e.target.value)}/>
          <button className="setup-btn" onClick={saveKey}>Vamos lá! 🚀</button>
          <p style={{textAlign:"center",fontSize:"11px",color:"#bbb",marginTop:"8px"}}>Tudo salvo só neste aparelho</p>
        </div>
      </div>
    </>
  );

  // ── MAIN ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{CSS}</style>
      <div id="confetti-root"/>
      {showLvl&&<div className="lvlup">⭐ Nível {level}!<br/><span style={{fontSize:"13px",fontFamily:"Nunito"}}>Incrível, Laura!</span></div>}

      <div className={rootClass}>
        <div className="main">

          {/* TOP BAR */}
          <div className="topbar">
            {screen==="chat"
              ? <button className="topbtn" onClick={goHome}>← Voltar</button>
              : <div className="xp-pill">
                  <span>⭐ Nv {level}</span>
                  <div className="xp-bar-sm"><div className="xp-fill-sm" style={{width:`${xpBar}%`}}/></div>
                  <span>{xp} XP</span>
                </div>
            }
            <button className={`topbtn ${autoSpeak?"on":""}`} onClick={()=>{setAutoSpeak(a=>!a);stopSpeak();}}>
              {autoSpeak?"🔊 Voz":"🔇 Mudo"}
            </button>
          </div>

          {/* CHARACTER + SPEECH */}
          <div className="stage">
            <RobotFace
              expr={loading?"thinking":expr}
              isSpeaking={isSpeaking}
              isListening={isListening}
              color={aColor}
              size={screen==="home"?1.05:.85}
            />
            <div className="bubble-wrap">
              <div className="speech" style={{borderLeft:`4px solid ${aColor}`,boxShadow:`0 4px 20px ${aColor}22`}}>
                {loading
                  ? <div className="typing-dots">{[0,.2,.4].map((d,i)=><div key={i} className="tdot" style={{background:aColor,animationDelay:`${d}s`}}/>)}</div>
                  : <>{fmtText(speech)}</>
                }
              </div>
            </div>
          </div>

          {/* ── HOME ── */}
          {screen==="home" && (
            <>
              <div className="areas-wrap">
                <div className="area-row">
                  {AREAS.slice(0,2).map(a=>(
                    <button key={a.id} className="area-btn"
                      style={{background:`linear-gradient(145deg,${a.bg},${a.dark})`}}
                      onClick={()=>startArea(a)}>
                      <span className="area-emoji">{a.emoji}</span>
                      <span className="area-label">{a.label}</span>
                      <span className="area-scene">{a.scene}</span>
                      {mem.areas?.[a.label]&&<span style={{position:"absolute",top:8,right:10,background:"rgba(255,255,255,.3)",borderRadius:10,padding:"1px 7px",fontSize:10,color:"#fff",fontWeight:700}}>⭐{mem.areas[a.label]}×</span>}
                    </button>
                  ))}
                </div>
                <div className="area-row">
                  {AREAS.slice(2,4).map(a=>(
                    <button key={a.id} className="area-btn"
                      style={{background:`linear-gradient(145deg,${a.bg},${a.dark})`}}
                      onClick={()=>startArea(a)}>
                      <span className="area-emoji">{a.emoji}</span>
                      <span className="area-label">{a.label}</span>
                      <span className="area-scene">{a.scene}</span>
                      {mem.areas?.[a.label]&&<span style={{position:"absolute",top:8,right:10,background:"rgba(255,255,255,.3)",borderRadius:10,padding:"1px 7px",fontSize:10,color:"#fff",fontWeight:700}}>⭐{mem.areas[a.label]}×</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mic home */}
              <button className={`mic-home ${isListening?"listening":""}`}
                onClick={isListening?stopListening:startListening}
                style={{background:isListening?"linear-gradient(135deg,#FF9500,#FF6B00)":`linear-gradient(135deg,${aColor},#FF6BA8)`}}>
                {isListening?"⏹":"🎤"}
              </button>
            </>
          )}

          {/* ── CHAT ── */}
          {screen==="chat" && area && (
            <div className="chat-wrap">
              {/* Area strip */}
              <div className="area-strip" style={{background:`${area.bg}33`,borderBottom:`2px solid ${area.bg}55`}}>
                <span style={{fontSize:"20px"}}>{area.emoji}</span>
                <span style={{fontFamily:"'Fredoka One',cursive",color:area.dark,fontSize:"15px"}}>{area.label}</span>
                {storyTitle&&<span style={{fontSize:"12px",color:area.dark,opacity:.7,marginLeft:4}}>📖 {storyTitle}</span>}
              </div>

              {/* Messages */}
              <div className="msgs">
                {messages.length===0&&<div style={{textAlign:"center",fontSize:"11px",color:"#bbb",padding:"4px",fontStyle:"italic"}}>Nova sessão ✨</div>}
                {messages.map((msg,i)=>{
                  return(
                    <div key={i} className="mrow" style={{justifyContent:msg.role==="user"?"flex-end":"flex-start"}}>
                      {msg.role==="assistant"&&<div style={{fontSize:"18px",alignSelf:"flex-end",cursor:"pointer",opacity:.6,flexShrink:0}} onClick={()=>speak(msg.text)}>🦋</div>}
                      <div className={`mbubble ${msg.role==="assistant"?(isEmo?"mbai":"mbai"):"mbuser"}`}
                        style={msg.role==="user"?{background:`linear-gradient(135deg,${area.bg},${area.dark})`}:{}}>
                        {msg.uploadPreview&&<img src={msg.uploadPreview} alt="" className="msg-img"/>}
                        {msg.uploadType==="text"&&<div style={{background:"rgba(0,0,0,.06)",borderRadius:"6px",padding:"3px 8px",marginBottom:"4px",fontSize:"11px"}}>📄 {msg.uploadName}</div>}
                        {fmtText(msg.text)}
                      </div>
                    </div>
                  );
                })}

                {activity&&!loading&&(
                  <div className="act-card" style={{borderLeftColor:area.bg}}>
                    <div style={{fontFamily:"'Fredoka One',cursive",fontSize:"16px",color:area.dark}}>
                      {activity.type==="desenho"?"🎨 Hora de desenhar!":activity.type==="respiracao"?"🌬️ Respirar juntos!":activity.type==="musica"?"🎵 Hora da música!":"🎯 Atividade!"}
                    </div>
                    <div style={{fontSize:"13px",color:"#555",marginTop:"4px"}}>{activity.instruction}</div>
                    <button className="act-do-btn" style={{background:`linear-gradient(135deg,${area.bg},${area.dark})`}}
                      onClick={()=>{setActivity(null);sendCore("Já fiz a atividade!",null);}}>
                      ✅ Eu fiz!
                    </button>
                  </div>
                )}

                {loading&&(
                  <div className="mrow">
                    <div style={{fontSize:"18px",opacity:.4}}>🦋</div>
                    <div className="mbai mbubble" style={{padding:"12px 14px"}}>
                      <div className="typing-dots">{[0,.2,.4].map((d,i)=><div key={i} className="tdot" style={{background:area.bg,animationDelay:`${d}s`}}/>)}</div>
                    </div>
                  </div>
                )}
                <div ref={msgEnd}/>
              </div>

              {/* Input */}
              <div className="inp-bar">
                {upload&&(
                  <div className="upload-prev">
                    {upload.type==="image"?<img src={upload.preview} alt="" className="uthumb"/>:<div className="uicon">📄</div>}
                    <div style={{flex:1,minWidth:0,fontSize:"12px",fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{upload.name}</div>
                    <button className="rmbtn" onClick={()=>setUpload(null)}>✕</button>
                  </div>
                )}
                <div className="inp-row">
                  <button className={`mic-chat ${isListening?"listening":""}`}
                    onClick={isListening?stopListening:startListening}
                    style={{background:isListening?"linear-gradient(135deg,#FF9500,#FF6B00)":`linear-gradient(135deg,${area.bg},${area.dark})`}}>
                    {isListening?"⏹":"🎤"}
                  </button>
                  <textarea className="txtin" rows={1} value={input}
                    onChange={e=>{if(!isListening)setInput(e.target.value);}}
                    onKeyDown={onKey} readOnly={isListening}
                    placeholder={isListening?"🎤 Ouvindo a Laura...":"Escreva ou use o 🎤"}
                    style={{borderColor:isListening?"#FF9500":area.bg+"88"}}
                  />
                  {input.trim()&&!isListening&&(
                    <button className="send-btn" onClick={sendMessage} disabled={loading}
                      style={{background:loading?"#ddd":`linear-gradient(135deg,${area.bg},${area.dark})`}}>
                      🚀
                    </button>
                  )}
                  <button className="att-btn" onClick={()=>fileRef.current?.click()}>📎</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*,.txt,.md" style={{display:"none"}} onChange={e=>handleFile(e.target.files[0])}/>
    </>
  );
}
