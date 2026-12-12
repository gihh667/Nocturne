(() => {
  const $=selector=>document.querySelector(selector), store=window.NocturneStore, ui=window.NocturneCatalogUI;
  function render(){
    const query=$('#completedSearch').value.trim().toLocaleLowerCase('pt-BR');
    let list=store.read().works.filter(w=>w.status==='completed');
    if(query) list=list.filter(w=>[w.title,w.altTitle,w.scan,...(w.genres||[])].join(' ').toLocaleLowerCase('pt-BR').includes(query));
    const sort=$('#completedSort').value;
    if(sort==='az') list.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
    else if(sort==='za') list.sort((a,b)=>b.title.localeCompare(a.title,'pt-BR'));
    else if(sort==='updated') list.sort((a,b)=>new Date(b.updatedAt||0)-new Date(a.updatedAt||0));
    else list.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
    $('#completedGrid').innerHTML=list.map(ui.workCard).join('');
    $('#completedCount').textContent=list.length;
    $('#completedEmpty').hidden=list.length>0;
    $('#completedEmpty h3').textContent=query?'Nenhuma obra encontrada':'Nenhuma obra concluída';
    $('#completedEmpty p').textContent=query?'Tente outro termo de pesquisa.':'Quando você marcar uma obra como concluída no ADM, ela aparecerá somente nesta página.';
  }
  $('#completedSearch').addEventListener('input',render);$('#completedSort').addEventListener('change',render);
  window.addEventListener('nocturne:changed',render);window.addEventListener('storage',e=>{if(e.key===store.storageKey)render();});render();
})();