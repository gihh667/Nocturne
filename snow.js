function criarFloco() {
  const floco = document.createElement('div');
  floco.className = 'floco-neve';
  floco.textContent = '❄';
  
  floco.style.left = Math.random() * 100 + 'vw';
  floco.style.fontSize = (Math.random() * 14 + 10) + 'px';
  // A linha de opacity foi removida aqui para o fade do CSS funcionar
  
  const duracao = Math.random() * 4 + 4;
  floco.style.animationDuration = duracao + 's';

  document.body.appendChild(floco);
  setTimeout(() => floco.remove(), duracao * 1000);
}

setInterval(criarFloco, 180);
