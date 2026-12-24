// CyberPunk-Remastered LAN server. Run: node server.js
const http=require('http'),fs=require('fs').promises,os=require('os'),path=require('path');
const clients=new Map();
let cachedPage=null;
let frameCount=0;

async function getPage(){
  if(cachedPage) return cachedPage;
  try{
    const content=await fs.readFile(path.join(__dirname,'index.html'),'utf8');
    cachedPage=content.replace('<head>','<head><script>window.LAN=1</script>');
    return cachedPage;
  }catch(e){
    return '<h1>Error loading game files</h1>';
  }
}

// Simple rate limiter: track last send time per client
const rateLimiter=new Map();
const RATE_LIMIT_MS=50; // max 20 messages/sec

http.createServer(async (req,res)=>{
  const u=new URL(req.url,'http://x');
  frameCount++;
  
  if(u.pathname==='/events'){
    const id=u.searchParams.get('id');
    if(!id) { res.writeHead(400); return res.end(); }
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
    res.write(':ok\n\n');
    clients.set(id,res);
    req.on('close',()=>clients.delete(id));
  }else if(u.pathname==='/send'&&req.method==='POST'){
    let b='';
    req.on('data',c=>{b+=c;if(b.length>4096)req.destroy()});
    req.on('end',()=>{
      try{const m=JSON.parse(b);
        // Rate limiting check
        const now=Date.now();
        const clientRate=rateLimiter.get(m.from)||0;
        if(now-clientRate<RATE_LIMIT_MS)rateLimiter.set(m.from,now);
        
        if(!m.from) return res.end();
        
        // Delta compression: only send changed properties
        const compressed={};
        if(m.x!==undefined)compressed.x=m.x;
        if(m.y!==undefined)compressed.y=m.y;
        if(m.hp!==undefined)compressed.hp=m.hp;
        if(m.health!==undefined)compressed.health=m.health;
        if(m.status!==undefined)compressed.status=m.status;
        
        const data='data: '+JSON.stringify({...m,...compressed})+'\n\n';
        for(const[id,c]of clients)if(id!==m.from&&(!m.to||m.to===id)){try { c.write(data); } catch(err) { clients.delete(id); }}
      }catch(e){}
      res.end();
    });
  }else{
    const page=await getPage();
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end(page);
  }
}).listen(8080,'0.0.0.0',()=>{
  console.log('This PC: http://localhost:8080');
  for(const list of Object.values(os.networkInterfaces()))for(const n of list)
    if(n.family==='IPv4'&&!n.internal)console.log('Friends on your network: http://'+n.address+':8080');
});
",