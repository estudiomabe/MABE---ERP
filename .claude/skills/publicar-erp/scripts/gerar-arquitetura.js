/* node gerar-arquitetura.js <url-da-copia> <saida.md>
   Gera o ARQUITETURA.md a partir do próprio ERP (textoArquitetura()), num Chrome invisível. Não carrega dados nem
   grava nada: o texto é só a descrição do sistema. A cópia precisa estar servida (servidor de teste na porta 8123),
   por exemplo: cp index.html teste-md.html; node gerar-arquitetura.js http://localhost:8123/teste-md.html ARQUITETURA.md */
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const [url,saida]=process.argv.slice(2);
if(!url||!saida){console.log('uso: node gerar-arquitetura.js <url> <saida.md>');process.exit(1);}
const porta=9861+Math.floor(Math.random()*50);
const perfil=path.join(os.tmpdir(),'erp-arq-'+porta);fs.rmSync(perfil,{recursive:true,force:true});
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+porta,'--user-data-dir='+perfil,'--no-first-run','--disable-extensions','about:blank'],{stdio:'ignore'});
const esp=ms=>new Promise(r=>setTimeout(r,ms));
const fim=c=>{chrome.kill();setTimeout(()=>{try{fs.rmSync(perfil,{recursive:true,force:true});}catch(e){}process.exit(c);},800);};
(async()=>{let aba;for(let i=0;i<80&&!aba;i++){try{aba=(await (await fetch('http://localhost:'+porta+'/json')).json()).find(t=>t.type==='page');}catch(e){}if(!aba)await esp(250);}
 if(!aba)throw new Error('o Chrome não abriu');
 const ws=new WebSocket(aba.webSocketDebuggerUrl);let id=0;const pend={};
 ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id]){pend[j.id](j);delete pend[j.id];}};
 await new Promise(r=>ws.onopen=r);
 const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
 await cmd('Page.enable');await cmd('Runtime.enable');
 await cmd('Page.navigate',{url});
 let pronto=false;for(let i=0;i<60&&!pronto;i++){await esp(1000);const t=await cmd('Runtime.evaluate',{expression:"typeof textoArquitetura==='function'&&document.readyState==='complete'",returnByValue:true});pronto=!!(t.result&&t.result.result&&t.result.result.value);}
 if(!pronto)throw new Error('a página não carregou');
 const r=await cmd('Runtime.evaluate',{expression:'textoArquitetura()',returnByValue:true});
 if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,600));
 const txt=r.result.result.value;if(typeof txt!=='string'||txt.length<1000)throw new Error('texto vazio');
 fs.writeFileSync(saida,txt);console.log('ARQUITETURA.md',txt.length);ws.close();fim(0);
})().catch(e=>{console.log('ERRO',e.message);fim(1);});
