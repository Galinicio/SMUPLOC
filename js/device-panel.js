/**
 * Ficha digital do dispositivo identificado por QR Code.
 * Interface funcional com dados locais existentes; preparada para receber a API SMUP.
 * Não inventa telemetria nem certificados ausentes.
 */
const DevicePanelModule = {
  equipamento: null,
  pagina: 0,
  paginas: [
    { id: 'resumo', nome: 'Resumo', icone: '▦' },
    { id: 'monitoramento', nome: 'Monitoramento', icone: '◉' },
    { id: 'graficos', nome: 'Gráficos', icone: '⌁' },
    { id: 'notificacoes', nome: 'Notificações', icone: '♧' },
    { id: 'calibracao', nome: 'Calibração', icone: '▤' },
    { id: 'localizacao', nome: 'Localização', icone: '⌖' }
  ],

  valor(obj, chaves) {
    for (const chave of chaves) {
      const partes = chave.split('.');
      let atual = obj;
      for (const parte of partes) atual = atual && atual[parte];
      if (atual !== undefined && atual !== null && atual !== '') return atual;
    }
    return null;
  },

  texto(valor, fallback = 'Não informado') {
    if (valor === undefined || valor === null || valor === '') return fallback;
    if (typeof valor === 'object') return fallback;
    return String(valor);
  },

  abrir(equipamento) {
    if (!equipamento) return false;
    this.equipamento = equipamento;
    this.pagina = 0;
    if (typeof QRScannerModule !== 'undefined') QRScannerModule.pararLoop();
    const toast = document.getElementById('toast-info');
    if (toast) toast.style.display = 'none';
    const overlay = document.getElementById('device-detail-overlay');
    if (!overlay) return false;
    overlay.hidden = false;
    document.body.classList.add('device-detail-open');
    const nome = equipamento.nome || equipamento.id || 'Dispositivo SMUP';
    document.getElementById('device-detail-title').textContent = nome;
    const ambiente = typeof State !== 'undefined' ? State.obterAmbienteAtual() : null;
    document.getElementById('device-detail-subtitle').textContent =
      [equipamento.tipo, equipamento.id ? 'ID: ' + equipamento.id : '', equipamento.setor, ambiente && ambiente.unidade].filter(Boolean).join(' · ');
    const status = document.getElementById('device-detail-live-status');
    status.textContent = equipamento.tipoIdentificadoAutomaticamente && equipamento.identificacaoIndividualDisponivel === false
      ? 'Tipo reconhecido automaticamente · falta identificar esta unidade individualmente'
      : (equipamento.dadosVinculados === false ? 'QR reconhecido · cadastro ainda não vinculado' : (this.valor(equipamento, ['status', 'estado', 'monitoramento.status']) || 'Identificado pelo QR Code'));
    this.renderizar();
    return true;
  },

  fechar() {
    const overlay = document.getElementById('device-detail-overlay');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('device-detail-open');
    this.equipamento = null;
    if (typeof QRScannerModule !== 'undefined') QRScannerModule.iniciarLoop();
  },

  anterior() { this.irPara(Math.max(0, this.pagina - 1)); },
  proxima() { this.irPara(Math.min(this.paginas.length - 1, this.pagina + 1)); },
  irPara(indice) {
    this.pagina = Math.max(0, Math.min(this.paginas.length - 1, indice));
    this.renderizar();
  },

  criarLinha(rotulo, valor) {
    const linha = document.createElement('div');
    linha.className = 'device-detail-row';
    const label = document.createElement('span');
    label.textContent = rotulo;
    const dado = document.createElement('strong');
    dado.textContent = this.texto(valor);
    linha.append(label, dado);
    return linha;
  },

  criarAviso(texto) {
    const aviso = document.createElement('p');
    aviso.className = 'device-detail-empty';
    aviso.textContent = texto;
    return aviso;
  },

  urlSegura(valor) {
    if (!valor || typeof valor !== 'string') return null;
    try {
      const url = new URL(valor, window.location.href);
      return url.protocol === 'https:' ? url.href : null;
    } catch (_) { return null; }
  },

  renderizarTelemetriaDemo(conteudo, somenteGrafico = false) {
    const medidas = [
      {id:'temperatura',nome:'Temperatura',valor:4.2,unidade:'°C',min:2.8,max:5.1,faixa:'2 a 8 °C'},
      {id:'umidade',nome:'Umidade relativa',valor:48.6,unidade:'%',min:42,max:58,faixa:'40 a 60%'},
      {id:'tensao',nome:'Tensão elétrica',valor:221.4,unidade:'V',min:216,max:229,faixa:'210 a 230 V'},
      {id:'sinal',nome:'Sinal de comunicação',valor:96.8,unidade:'%',min:89,max:100,faixa:'Acima de 90%'}
    ];
    let selecionada=this.medidaDemoSelecionada||'temperatura';
    const desenhar=()=>{
      const m=medidas.find(x=>x.id===selecionada)||medidas[0],canvas=conteudo.querySelector('.device-demo-chart');
      if(!canvas)return;
      const w=Math.max(280,canvas.clientWidth||520),h=190,dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
      const vals=Array.from({length:24},(_,i)=>m.valor+Math.sin(i*.63)*((m.max-m.min)*.13)+Math.cos(i*.27)*((m.max-m.min)*.06));
      const lo=Math.min(...vals)-.3,hi=Math.max(...vals)+.3;
      ctx.strokeStyle='#284c60';ctx.beginPath();ctx.moveTo(12,h-28);ctx.lineTo(w-8,h-28);ctx.stroke();
      ctx.strokeStyle='#25c7ee';ctx.lineWidth=2.5;ctx.beginPath();
      vals.forEach((v,i)=>{const x=12+i/(vals.length-1)*(w-24),y=12+(hi-v)/(hi-lo)*(h-52);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
      ctx.fillStyle='#8baebd';ctx.font='10px sans-serif';ctx.fillText('24 AMOSTRAS HISTÓRICAS SIMULADAS',12,h-8);
      const nome=conteudo.querySelector('.device-demo-history-heading strong');if(nome)nome.textContent='Histórico · '+m.nome;
      const faixa=conteudo.querySelector('.device-demo-range');if(faixa)faixa.textContent='Atual: '+m.valor+' '+m.unidade+' · Mín.: '+m.min+' '+m.unidade+' · Máx.: '+m.max+' '+m.unidade+' · Faixa ilustrativa: '+m.faixa;
    };
    if(!somenteGrafico){
      const grade=document.createElement('div');grade.className='device-demo-metrics';
      medidas.forEach(m=>{const b=document.createElement('button');b.type='button';b.className='device-demo-metric'+(m.id===selecionada?' ativa':'');
        const small=document.createElement('small');small.textContent=m.nome;const strong=document.createElement('strong');strong.textContent=m.valor.toFixed(1)+' '+m.unidade;
        const em=document.createElement('em');em.textContent='ABRIR HISTÓRICO ↗';b.append(small,strong,em);
        b.addEventListener('click',()=>{selecionada=m.id;this.medidaDemoSelecionada=m.id;grade.querySelectorAll('button').forEach(x=>x.classList.remove('ativa'));b.classList.add('ativa');desenhar()});grade.appendChild(b)});
      conteudo.appendChild(grade);
    }else{
      const seletor=document.createElement('div');seletor.className='device-demo-selectors';
      medidas.forEach(m=>{const b=document.createElement('button');b.type='button';b.textContent=m.nome;if(m.id===selecionada)b.classList.add('ativa');b.addEventListener('click',()=>{selecionada=m.id;this.medidaDemoSelecionada=m.id;seletor.querySelectorAll('button').forEach(x=>x.classList.remove('ativa'));b.classList.add('ativa');desenhar()});seletor.appendChild(b)});conteudo.appendChild(seletor);
    }
    const painel=document.createElement('section');painel.className='device-demo-history';
    const head=document.createElement('div');head.className='device-demo-history-heading';
    const nome=document.createElement('strong');const tag=document.createElement('span');tag.textContent='DEMONSTRAÇÃO';head.append(nome,tag);
    const canvas=document.createElement('canvas');canvas.className='device-demo-chart';canvas.setAttribute('aria-label','Gráfico histórico demonstrativo');
    const faixa=document.createElement('p');faixa.className='device-demo-range';painel.append(head,canvas,faixa);conteudo.appendChild(painel);
    conteudo.appendChild(this.criarAviso('Dados fictícios para demonstração visual. Não são leituras reais nem estão conectados à Nuvem SMUP.'));
    desenhar();
  },

  renderizar() {
    const eq = this.equipamento;
    if (!eq) return;
    const pagina = this.paginas[this.pagina];
    const tabs = document.getElementById('device-detail-tabs');
    const conteudo = document.getElementById('device-detail-content');
    tabs.replaceChildren();
    this.paginas.forEach((item, indice) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = indice === this.pagina ? 'ativa' : '';
      botao.textContent = item.icone + ' ' + item.nome;
      botao.setAttribute('aria-current', indice === this.pagina ? 'page' : 'false');
      botao.addEventListener('click', () => this.irPara(indice));
      tabs.appendChild(botao);
    });
    conteudo.replaceChildren();
    const titulo = document.createElement('h3');
    titulo.textContent = pagina.nome;
    conteudo.appendChild(titulo);

    if (pagina.id === 'resumo') {
      const dados = [
        ['Nome', eq.nome], ['Identificador único', eq.id], ['Tipo', eq.tipo],
        ['Cliente', eq.cliente], ['Unidade', eq.unidade], ['Prédio / andar', eq.andar],
        ['Setor', eq.setor], ['Ambiente', eq.ambiente || eq.local]
      ];
      dados.forEach(([rotulo, valor]) => conteudo.appendChild(this.criarLinha(rotulo, valor)));
      if (eq.tipoIdentificadoAutomaticamente && eq.dadosVinculados === false) {
        conteudo.appendChild(this.criarAviso(
          'Reconhecemos a categoria deste dispositivo, mas o QR não identifica esta unidade individualmente. O cadastro provisório exige confirmação para evitar duplicidades.'
        ));
        if (State.perfilAtual === 'cliente') {
          conteudo.appendChild(this.criarAviso('O cadastro de ativos é restrito aos perfis de administrador e técnico.'));
        } else {
          const cadastrar = document.createElement('button');
          cadastrar.type = 'button';
          cadastrar.className = 'device-detail-primary';
          cadastrar.textContent = 'Cadastrar esta unidade provisoriamente';
          cadastrar.addEventListener('click', () => {
            if (typeof QRScannerModule !== 'undefined') QRScannerModule.cadastrarAssinatura(eq);
          });
          conteudo.appendChild(cadastrar);
        }
      }
    } else if (pagina.id === 'monitoramento') {
      conteudo.appendChild(this.criarAviso('Painel de demonstração por equipamento · valores simulados das grandezas monitoradas.'));
      this.renderizarTelemetriaDemo(conteudo, false);
    } else if (pagina.id === 'graficos') {
      this.renderizarTelemetriaDemo(conteudo, true);
    } else if (pagina.id === 'notificacoes') {
      const alertas = this.valor(eq, ['notificacoes', 'alertas', 'alarmas']);
      if (!Array.isArray(alertas) || !alertas.length) {
        conteudo.appendChild(this.criarAviso('Nenhuma notificação foi disponibilizada para este dispositivo. A consulta de alarmes depende da integração com a Nuvem SMUP.'));
      } else {
        alertas.forEach(alerta => {
          const item = document.createElement('div');
          item.className = 'device-detail-alert';
          item.textContent = typeof alerta === 'string' ? alerta : [alerta.tipo, alerta.data, alerta.hora, alerta.descricao].filter(Boolean).join(' · ');
          conteudo.appendChild(item);
        });
      }
    } else if (pagina.id === 'calibracao') {
      const certificado = this.valor(eq, ['certificadoCalibracao', 'certificado', 'calibracao']);
      const registro = certificado && typeof certificado === 'object' ? certificado : {};
      const certificadoDireto = typeof certificado === 'string' ? certificado : null;
      const dados = [
        ['Número do certificado', this.valor(registro, ['numero', 'numeroCertificado']) || this.valor(eq, ['numeroCertificado'])],
        ['Laboratório responsável', this.valor(registro, ['laboratorio', 'responsavel']) || this.valor(eq, ['laboratorioCalibracao'])],
        ['Data da calibração', this.valor(registro, ['data', 'dataCalibracao']) || this.valor(eq, ['dataCalibracao'])],
        ['Validade / próxima calibração', this.valor(registro, ['validade', 'proximaCalibracao']) || this.valor(eq, ['validadeCalibracao'])]
      ];
      dados.forEach(([rotulo, valor]) => conteudo.appendChild(this.criarLinha(rotulo, valor)));
      const url = this.urlSegura(certificadoDireto || this.valor(registro, ['url', 'arquivo', 'pdf']) || this.valor(eq, ['certificadoUrl', 'certificadoPDF']));
      if (url) {
        const link = document.createElement('a');
        link.className = 'device-detail-document';
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Abrir certificado de calibração (PDF)';
        conteudo.appendChild(link);
      } else {
        conteudo.appendChild(this.criarAviso('O certificado ainda não está anexado a este cadastro. Quando a SMUP disponibilizar o documento ou sua URL oficial, ele aparecerá aqui.'));
      }
    } else if (pagina.id === 'localizacao') {
      [
        ['Cliente', eq.cliente], ['Unidade', eq.unidade], ['Andar', eq.andar],
        ['Setor', eq.setor], ['Ambiente', eq.ambiente || eq.local],
        ['Posição X (m)', eq.posicionado !== false ? eq.x : null],
        ['Posição Z (m)', eq.posicionado !== false ? eq.z : null]
      ].forEach(([rotulo, valor]) => conteudo.appendChild(this.criarLinha(rotulo, valor)));
      if (eq.posicionado !== false) {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'device-detail-primary';
        botao.textContent = 'Mostrar na planta e orientar até aqui';
        botao.addEventListener('click', () => {
          this.fechar();
          if (typeof ScannerModule !== 'undefined') ScannerModule.selecionar(eq.id);
        });
        conteudo.appendChild(botao);
      } else {
        conteudo.appendChild(this.criarAviso('Este dispositivo ainda não possui posição cadastrada na planta.'));
      }
    }

    document.getElementById('device-detail-page-count').textContent = (this.pagina + 1) + ' / ' + this.paginas.length;
    document.getElementById('device-detail-prev').disabled = this.pagina === 0;
    document.getElementById('device-detail-next').disabled = this.pagina === this.paginas.length - 1;
  }
};

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && DevicePanelModule.equipamento) DevicePanelModule.fechar();
});
