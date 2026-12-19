const fs=require('fs'),{chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});
try{
const p=await b.newPage();await p.goto(require('url').pathToFileURL(process.cwd()+'/Thumbnail.html').href)
await p.exposeFunction('save',(name,data)=>fs.appendFileSync('play-qa/'+name,Buffer.from(data,'base64')))
fs.writeFileSync('play-qa/wide.h264','')
await p.evaluate(async()=>{
const v=document.createElement('video');v.muted=true;v.src='Radius-Meet-Your-Turn.mp4';await new Promise(r=>v.onloadeddata=r)
const c=document.createElement('canvas');c.width=1920;c.height=1080;const g=c.getContext('2d')
let data=[],err;const encoder=new VideoEncoder({output:a=>{let bytes=new Uint8Array(a.byteLength);a.copyTo(bytes);for(let i=0;i<bytes.length;i+=24000)data.push(String.fromCharCode(...bytes.slice(i,i+24000)))},error:e=>err=e})
encoder.configure({codec:'avc1.420028',width:1920,height:1080,bitrate:6500000,framerate:30,avc:{format:'annexb'},hardwareAcceleration:'prefer-software'})
for(let i=0;i<660;i++){
if(err)throw err
let t=i/30;await new Promise(r=>{v.onseeked=r;v.currentTime=t+.005})
let k=t<2.9?0:t<6.6?1:t<11.1?2:t<15.1?3:t<20?4:5
let [a,h]=[['Chat while','you play.'],['Make your','move.'],['Race to','the top.'],['Roll a six','in Ludo.'],['Send a','3D gift.'],['Your turn','to play.']][k]
let bg=g.createLinearGradient(0,0,1900,900);bg.addColorStop(0,'#210d26');bg.addColorStop(1,'#6b1737');g.fillStyle=bg;g.fillRect(0,0,1920,1080)
g.fillStyle='#ff5b45';g.beginPath();g.arc(1490,540,590+16*Math.sin(t*2),0,7);g.fill()
g.save();g.shadowBlur=46;g.shadowColor='#25052199';g.fillStyle='#190f18';g.beginPath();g.roundRect(1190,37,520,1006,53);g.fill();g.restore()
g.save();g.beginPath();g.roundRect(1200,47,500,986,43);g.clip();g.drawImage(v,96,116,528,1042,1200,47,500,986);g.restore()
g.fillStyle='#fff4db';g.font='bold 79px Georgia';g.fillText('RadiusMeet',130,192)
g.font='150px "Arial Black"';g.fillText(a,118,523,950);g.fillStyle='#ffb677';g.fillText(h,118,694,950)
for(let j=0;j<6;j++){g.fillStyle=j===k?'#ff7051':'#ffffff44';g.fillRect(135+j*93,890,75,10)}
if([32,250,540].includes(i))await save(i+'.jpg',c.toDataURL('image/jpeg',.8).split(',')[1])
let frame=new VideoFrame(c,{timestamp:Math.round(i*1e6/30)});encoder.encode(frame,{keyFrame:i%60===0});frame.close()
if(i%30===29){await encoder.flush();await save('wide.h264',btoa(data.join('')));data=[]}
}
encoder.close()
})
}finally{await b.close()}
})()
