// Cyberpunk Remastered LAN server. Run: node server.js
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path');
const clients=new Map();
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(u.pathname==='/events'){
    const id=u.searchParams.get('id');
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
    res.write('\n');clients.set(id,res);
    req.on('close',()=>clients.delete(id));
  }else if(u.pathname==='/send'&&req.method==='POST'){
    let b='';
    req.on('data',c=>{b+=c;if(b.length>2000)req.destroy()});
    req.on('end',()=>{
      try{const m=JSON.parse(b);
        for(const[id,c]of clients)if(id!==m.from&&(!m.to||m.to===id))c.write('data: '+JSON.stringify(m)+'\n\n');
      }catch(e){}
      res.end();
    });
  }else{
    const page=fs.readFileSync(path.join(__dirname,'neon-breach.html'),'utf8').replace('<head>','<head><script>window.LAN=1</script>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page);
  }
}).listen(8080,'0.0.0.0',()=>{
  console.log('This PC: http://localhost:8080');
  for(const list of Object.values(os.networkInterfaces()))for(const n of list)
    if(n.family==='IPv4'&&!n.internal)console.log('Friends on your network: http://'+n.address+':8080');
});
