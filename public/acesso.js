// MedAura — acesso: vitrine livre, login por código no e-mail, teste de 3 dias e Pix de R$ 39,90 (acesso por 1 ano, renovável)
(function () {
  'use strict';
  var API = 'https://opus.mindspyre.com/api';
  var APP = 'medaura';
  var PRECO = 39.90;
  var el = document.getElementById('acesso');
  var $ = function (id) { return document.getElementById(id); };
  var ls = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  var instalado = function () { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; };
  var reais = function (n) { return 'R$ ' + Number(n).toFixed(2).replace('.', ','); };
  var pendente = null;          // seção que a pessoa tentou abrir antes de liberar
  var testeDisp = false;

  // estado guardado no aparelho: { pago: bool, ate: ms do fim do acesso (do ano pago ou do teste; sem ate = sem prazo), expirado: bool }
  function estado() { var e = ls.get('medaura_acesso') || {}; if (e.vitalicio) { e.pago = true; } return e; }
  function liberado() { var e = estado(); return e.pago ? (!e.ate || Date.now() < e.ate) : !!(e.ate && Date.now() < e.ate); }
  var data = function (ms) { return new Date(ms).toLocaleDateString('pt-BR'); };
  function textoAno(ate) { return ate ? 'Seu acesso está ativo até ' + data(ate) + '.' : 'Seu acesso está ativo.'; }
  function diasRestantes() { var e = estado(); return e.ate ? Math.max(0, Math.ceil((e.ate - Date.now()) / 864e5)) : 0; }
  function redesenhar() { if (typeof window.render === 'function') window.render(); }

  function passo(n) {
    el.querySelectorAll('section[data-passo]').forEach(function (s) { s.hidden = s.dataset.passo !== n; });
    el.classList.add('aberto'); el.scrollTop = 0;
  }
  function fechar() { el.classList.remove('aberto'); pararEspera(); }
  $('acFechar').addEventListener('click', fechar);
  el.addEventListener('click', function (ev) { if (ev.target === el) fechar(); });

  function post(caminho, corpo, tk) {
    var h = { 'Content-Type': 'application/json' }; if (tk) h.Authorization = 'Bearer ' + tk;
    return fetch(API + '/' + caminho, { method: 'POST', headers: h, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { j.status = r.status; throw j; } return j; }); });
  }
  function api(caminho, corpo) {
    var s = ls.get('medaura_conta'); if (!s || !s.token) return Promise.reject('sem sessão');
    return post(caminho, corpo, s.token).catch(function (er) {
      if (er && er.status === 401) { ls.del('medaura_conta'); ls.del('medaura_acesso'); redesenhar(); throw 'sem sessão'; }
      throw er;
    });
  }
  // confere no servidor: pagou? está no teste? ainda pode testar?
  function conferir(extra) {
    var corpo = { app: APP, instalado: instalado() }; if (extra) Object.keys(extra).forEach(function (k) { corpo[k] = extra[k]; });
    return api('app-entrar', corpo).then(function (j) {
      testeDisp = !!j.teste_disponivel; $('acTesteBox').hidden = !testeDisp;
      if (j.apoiador) ls.set('medaura_acesso', { pago: true, ate: j.valido_ate || null });
      else if (j.teste_ate) ls.set('medaura_acesso', { ate: j.teste_ate });
      else if (j.expirado) ls.set('medaura_acesso', { expirado: true });
      else ls.del('medaura_acesso');
      redesenhar();
      return j;
    });
  }
  function mostrarConta() { var s = ls.get('medaura_conta'); $('acContaEmail').textContent = s ? s.email : ''; }
  function liberou(titulo, texto, selo) {
    if (window.MSVisita) MSVisita.uso();
    $('acObrigadoTit').textContent = titulo; $('acObrigadoTxt').textContent = texto; $('acSelo').textContent = selo;
    passo('obrigado');
  }
  function irPendente() { fechar(); var p = pendente; pendente = null; if (p && typeof window.go === 'function') window.go(p); else redesenhar(); }
  $('acEntrarApp').addEventListener('click', irPendente);

  // 1. e-mail
  $('acFormEmail').addEventListener('submit', function (e) {
    e.preventDefault(); var b = e.target.querySelector('button'), email = $('acEmail').value.trim().toLowerCase();
    $('acErroEmail').textContent = '';
    if (!navigator.onLine) { $('acErroEmail').textContent = 'Conecte-se à internet para entrar.'; return; }
    b.disabled = true;
    post('app-codigo', { app: APP, email: email })
      .then(function () { ls.set('medaura_email_pend', email); $('acEmailMostra').textContent = email; $('acCodigo').value = ''; passo('codigo'); contagem(60); setTimeout(function () { $('acCodigo').focus(); }, 50); })
      .catch(function (er) {
        if (er && er.espera && ls.get('medaura_email_pend') === email) { $('acEmailMostra').textContent = email; passo('codigo'); contagem(er.espera); return; }
        $('acErroEmail').textContent = (er && er.erro) || 'Não foi possível enviar o código. Confira o e-mail e tente de novo.';
      })
      .finally(function () { b.disabled = false; });
  });
  // 2. código
  $('acFormCodigo').addEventListener('submit', function (e) {
    e.preventDefault(); var b = e.target.querySelector('button[type=submit]'); $('acErroCodigo').textContent = ''; b.disabled = true;
    post('app-verificar', { app: APP, email: ls.get('medaura_email_pend'), codigo: $('acCodigo').value })
      .then(function (j) {
        ls.set('medaura_conta', { email: j.email, token: j.token }); mostrarConta();
        return conferir().then(function (r) {
          if (r.apoiador) liberou('Bem-vindo de volta!', textoAno(r.valido_ate), '✓ ACESSO LIBERADO');
          else if (r.teste_ate) liberou('Seu teste continua', 'Faltam ' + diasRestantes() + ' dia(s) do seu teste grátis.', '🎁 TESTE GRÁTIS');
          else passo('comprar');
        });
      })
      .catch(function (er) { $('acErroCodigo').textContent = (er && er.erro) || 'Não foi possível conferir o código. Tente de novo.'; })
      .finally(function () { b.disabled = false; });
  });
  $('acTrocar').addEventListener('click', function () { $('acCodigo').value = ''; passo('email'); });
  var relogio = null;
  function contagem(seg) {
    var s = seg || 60, b = $('acReenviar'); clearInterval(relogio); b.disabled = true; b.textContent = 'Reenviar código (' + s + 's)';
    relogio = setInterval(function () { s--; if (s <= 0) { clearInterval(relogio); b.disabled = false; b.textContent = 'Reenviar código'; } else b.textContent = 'Reenviar código (' + s + 's)'; }, 1000);
  }
  $('acReenviar').addEventListener('click', function () {
    var b = this; b.disabled = true; $('acErroCodigo').textContent = '';
    post('app-codigo', { app: APP, email: ls.get('medaura_email_pend') })
      .then(function () { $('acCodigo').value = ''; $('acErroCodigo').textContent = 'Novo código enviado. Use o do e-mail mais recente.'; contagem(60); })
      .catch(function (er) { $('acErroCodigo').textContent = (er && er.erro) || 'Não foi possível reenviar agora.'; contagem((er && er.espera) || 30); });
  });

  // 3. teste de 3 dias
  $('acTeste').addEventListener('click', function () {
    var b = this; b.disabled = true; $('acMsgCompra').textContent = '';
    conferir({ usar_teste: true }).then(function (r) {
      if (r.apoiador) liberou('Bem-vindo de volta!', textoAno(r.valido_ate), '✓ ACESSO LIBERADO');
      else if (r.teste_ate) liberou('Teste de 3 dias liberado!', 'Use o MedAura completo até ' + new Date(r.teste_ate).toLocaleDateString('pt-BR') + '. Seus estudos ficam salvos neste aparelho.', '🎁 TESTE GRÁTIS');
      else $('acMsgCompra').textContent = 'Seu teste grátis já foi usado neste e-mail.';
    }).catch(function (er) { if (er === 'sem sessão') passo('email'); else $('acMsgCompra').textContent = 'Sem conexão para começar o teste agora.'; })
      .finally(function () { b.disabled = false; });
  });

  // 4. Pix
  var espera = null;
  function pararEspera() { if (espera) { clearInterval(espera); espera = null; } }
  $('acGerar').addEventListener('click', function () {
    var b = this; $('acErroCompra').textContent = '';
    if (!navigator.onLine) { $('acErroCompra').textContent = 'Conecte-se à internet para gerar o Pix.'; return; }
    b.disabled = true;
    api('colaborar', { app: APP, valor: PRECO }).then(function (j) {
      if (j.ja_liberado) { ls.set('medaura_acesso', { pago: true, ate: j.valido_ate || null }); redesenhar(); liberou('Acesso já liberado', j.valido_ate ? 'Este e-mail já tem acesso até ' + data(j.valido_ate) + '. A renovação abre 30 dias antes do vencimento.' : 'Este e-mail já tem acesso liberado.', '✓ ACESSO LIBERADO'); return; }
      $('acValorPix').textContent = reais(j.valor);
      $('acQr').src = 'data:image/png;base64,' + j.qr_base64; $('acCopia').value = j.pix_copia_cola || '';
      passo('pix'); pararEspera(); var t0 = Date.now();
      espera = setInterval(function () {
        if (Date.now() - t0 > 30 * 60e3) { pararEspera(); $('acEsperaTxt').textContent = 'O Pix expirou. Volte e gere outro.'; return; }
        fetch(API + '/status-colaboracao?ref=' + encodeURIComponent(j.referencia)).then(function (r) { return r.json(); })
          .then(function (s) {
            if (s.status === 'approved') {
              pararEspera(); redesenhar();
              liberou('Pagamento confirmado!', 'O MedAura está liberado por 1 ano, neste e em outros aparelhos com o mesmo e-mail.', '✓ ACESSO POR 1 ANO');
              conferir().catch(function () {});
            }
          }).catch(function () {});
      }, 4000);
    }).catch(function (er) {
      if (er === 'sem sessão') { passo('email'); return; }
      $('acErroCompra').textContent = (er && er.erro) || 'Não foi possível gerar o Pix agora.';
    }).finally(function () { b.disabled = false; });
  });
  $('acJaPaguei').addEventListener('click', function () {
    var b = this; b.disabled = true; $('acErroCompra').textContent = '';
    conferir().then(function (r) {
      if (r.apoiador) liberou('Pagamento confirmado!', textoAno(r.valido_ate), '✓ ACESSO POR 1 ANO');
      else $('acErroCompra').textContent = 'Ainda não encontramos pagamento para ' + ((ls.get('medaura_conta') || {}).email || 'este e-mail') + '.';
    }).catch(function () { $('acErroCompra').textContent = 'Sem conexão para conferir agora.'; })
      .finally(function () { b.disabled = false; });
  });
  $('acVoltarPix').addEventListener('click', function () { pararEspera(); passo('comprar'); });
  $('acCopiar').addEventListener('click', function () {
    var c = $('acCopia'); c.select();
    (navigator.clipboard ? navigator.clipboard.writeText(c.value) : Promise.resolve(document.execCommand('copy')))
      .then(function () { $('acCopiar').textContent = 'Código copiado!'; setTimeout(function () { $('acCopiar').textContent = 'Copiar código Pix'; }, 2500); });
  });
  function sair() { pararEspera(); ls.del('medaura_conta'); ls.del('medaura_acesso'); $('acEmail').value = ''; redesenhar(); }
  $('acSair').addEventListener('click', function () { sair(); passo('email'); });

  window.ACESSO = {
    liberado: liberado,
    abrir: function (secao) {
      pendente = secao || null; $('acMsgCompra').textContent = '';
      if (!ls.get('medaura_conta')) { passo('email'); return; }
      mostrarConta(); passo('comprar');
      if (navigator.onLine) conferir().then(function (r) { if (r.liberado) irPendente(); }).catch(function (er) { if (er === 'sem sessão') passo('email'); });
    },
    faixa: function () {},
    faixaHTML: function () {
      var e = estado();
      if (e.pago && liberado()) { if (!e.ate) return ''; var dr = Math.ceil((e.ate - Date.now()) / 864e5); if (dr > 30) return ''; return '<div class="faixa-teste"><span>⏳ Seu acesso vence em <b>' + data(e.ate) + '</b>. Renove para continuar estudando.</span><button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Renovar por R$ 39,90</button></div>'; }
      if (e.expirado || (e.pago && !liberado())) return '<div class="faixa-teste"><span>🔒 Seu ano de acesso terminou. <b>Renove</b> com o Pix e continue de onde parou.</span><button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Renovar por R$ 39,90</button></div>';
      if (liberado()) { var d = diasRestantes(); return '<div class="faixa-teste"><span>🎁 Teste grátis: <b>falta' + (d === 1 ? '' : 'm') + ' ' + d + ' dia' + (d === 1 ? '' : 's') + '</b>. Gostou? Libere por 1 ano.</span><button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Liberar por R$ 39,90</button></div>'; }
      if (ls.get('medaura_conta')) return '<div class="faixa-teste"><span>🔒 Seu acesso ao app completo terminou. <b>Libere por 1 ano</b> com o Pix.</span><button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Liberar por R$ 39,90</button></div>';
      return '<div class="faixa-teste"><span>Você está na vitrine do MedAura. <b>Teste o app completo por 3 dias grátis.</b></span><button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Começar teste grátis</button></div>';
    },
    contaHTML: function () {
      var s = ls.get('medaura_conta'), e = estado();
      if (!s) return '<p>Você ainda não entrou. <button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">Entrar e testar 3 dias grátis</button></p>';
      var st = e.pago && liberado() ? (e.ate ? '✓ Acesso até ' + data(e.ate) : '✓ Acesso liberado') : e.expirado || e.pago ? '🔒 Acesso vencido' : liberado() ? '🎁 Teste grátis até ' + new Date(e.ate).toLocaleDateString('pt-BR') : '🔒 Sem acesso ativo';
      return '<p><b>' + s.email.replace(/[<>&]/g, '') + '</b><br>' + st + '</p><div class="row" style="margin-top:10px">' + (e.pago && liberado() && (!e.ate || e.ate - Date.now() > 30 * 864e5) ? '' : '<button class="btn btn-grad btn-sm" onclick="ACESSO.abrir()">' + (e.pago || e.expirado ? 'Renovar' : 'Liberar') + ' por R$ 39,90</button>') + '<button class="btn btn-soft btn-sm" onclick="ACESSO.sair()">Sair desta conta</button></div>';
    },
    sair: function () { if (confirm('Sair desta conta neste aparelho? Seus estudos continuam salvos aqui.')) { sair(); if (typeof window.go === 'function') window.go('inicio'); } },
  };

  // ao abrir: com conta, confere o acesso no servidor (sem travar quem está offline)
  if (ls.get('medaura_conta') && navigator.onLine) {
    window.addEventListener('load', function () { conferir().catch(function () {}); });
  }
})();
