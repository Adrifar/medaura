/* Contador de visitas Mindspyre: anônimo (código aleatório do navegador, sem nome, e-mail ou IP); só o autor vê, no painel do Opus */
(function () {
  var APP = 'medaura', API = 'https://opus.mindspyre.com/api/visita';
  var ativo = /(^|\.)(mindspyre\.com|hemosmart\.pro)$/.test(location.hostname);
  function dia() { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function vid() {
    var v = get('ms_vid');
    if (v && v.charAt(0) === '"') { try { v = JSON.parse(v); } catch (e) {} }
    if (!v || !/^[a-z0-9]{16,40}$/.test(v)) {
      var b = new Uint8Array(20); if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b); else for (var i = 0; i < 20; i++) b[i] = Math.random() * 256;
      v = Array.prototype.map.call(b, function (x) { return (x % 36).toString(36); }).join(''); set('ms_vid', v);
    }
    return v;
  }
  function enviar(ev) {
    try { fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ app: APP, vid: vid(), ev: ev }) }).catch(function () {}); } catch (e) {}
  }
  window.MSVisita = {
    // "usou" de verdade (partida, requisição, consulta…): uma vez por dia por navegador
    uso: function () { if (!ativo || get('ms_vis_uso_' + APP) === dia()) return; set('ms_vis_uso_' + APP, dia()); enviar('mesa'); },
  };
  if (!ativo) return;
  try { if (sessionStorage.getItem('ms_vis_' + APP) === dia()) return; sessionStorage.setItem('ms_vis_' + APP, dia()); } catch (e) {}
  enviar('visita');
})();
