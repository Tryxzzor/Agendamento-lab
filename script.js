    gsap.registerPlugin(ScrollTrigger);
    document.addEventListener('DOMContentLoaded', () => {
      document.querySelectorAll('.space-card').forEach(el => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
    });

    /* ─── DADOS CENTRAIS ─── */
    const TODOS_HORARIOS = ['07:20', '08:10', '09:00', '09:20', '10:10', '11:00', '12:00', '13:20', '14:10', '15:00', '15:20', '16:10', '17:00'];
    const HORARIOS_INTERVALO = new Set(['09:00', '12:00', '15:00']);
    const iconMap = { 'Lab. Línguas': '🗣️', 'Lab. Informática': '💻', 'Auditório': '🎭' };
    const tipoMap = { 'Lab. Línguas': 'g', 'Lab. Informática': 'g', 'Auditório': 'o' };
    const ESPACOS_INFO = {
      'Lab. Línguas': { emoji: '🗣️', bg: 'green-bg', desc: '24 estações multimídia com fones, projetor e software de idiomas. Ideal para aulas de inglês, espanhol e comunicação oral.', chips: ['24 estações', 'Projetor', 'Wi-Fi', 'Ar-condicionado'] },
      'Lab. Informática': { emoji: '💻', bg: 'orange-bg', desc: '24 computadores com acesso à internet, projetor multimídia e quadro digital. Ideal para aulas práticas de tecnologia.', chips: ['24 PCs', 'Projetor', 'Wi-Fi', 'Ar-condicionado'] },
      'Auditório': { emoji: '🎭', bg: 'dark-bg', desc: 'Capacidade para 200 pessoas, palco equipado, sistema de som profissional, telão e cabine de iluminação.', chips: ['200 lugares', 'Som profissional', 'Palco', 'Acessível'] },
    };

    /* ─── PERSISTÊNCIA (localStorage) ─── */
    function carregarReservas() {
      try { return JSON.parse(localStorage.getItem('amf_reservas') || '[]'); } catch (e) { return []; }
    }
    function salvarReservas() {
      localStorage.setItem('amf_reservas', JSON.stringify(reservas));
    }

    let reservas = carregarReservas();

    /* ─── APROVAÇÃO AUTOMÁTICA/MANUAL ─── */
    let modoAprovacaoManual = JSON.parse(localStorage.getItem('amf_approval_manual') || 'false');
    function salvarModoAprovacao() { localStorage.setItem('amf_approval_manual', JSON.stringify(modoAprovacaoManual)); }

    /* ─── USUÁRIOS ─── */
    const ADMIN_EMAIL = 'admin@amf.gov.br';
    const ADMIN_SENHA = 'admin123';
    // Professores cadastrados dinamicamente via localStorage
    function carregarUsuariosCadastrados() {
      try { return JSON.parse(localStorage.getItem('amf_usuarios') || '{}'); } catch (e) { return {}; }
    }
    function salvarUsuariosCadastrados() {
      localStorage.setItem('amf_usuarios', JSON.stringify(usuariosCadastrados));
    }
    let usuariosCadastrados = carregarUsuariosCadastrados();
    let usuarioAtual = null;

    // Restaurar sessão salva
    (() => {
      const saved = localStorage.getItem('amf_sessao');
      if (saved) {
        try {
          const u = JSON.parse(saved);
          usuarioAtual = u;
          document.getElementById('loginOverlay').classList.add('hidden');
          setTimeout(() => { document.getElementById('loginOverlay').style.display = 'none'; }, 400);
          atualizarUIUsuario();
        } catch (e) { localStorage.removeItem('amf_sessao'); }
      }
    })();

    function tentarLogin() {
      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const senha = document.getElementById('loginSenha').value;
      const lembrar = document.getElementById('lembrarMe').checked;
      const err = document.getElementById('loginError');
      err.classList.remove('show');
      if (!email || !senha) { err.textContent = 'Preencha todos os campos.'; err.classList.add('show'); return; }

      if (email === ADMIN_EMAIL && senha === ADMIN_SENHA) {
        usuarioAtual = { email, nome: 'Administrador', role: 'admin' };
      } else if (usuariosCadastrados[email]) {
        const u = usuariosCadastrados[email];
        if (u.senha !== senha) { err.textContent = 'Senha incorreta.'; err.classList.add('show'); return; }
        usuarioAtual = { email, nome: u.nome, role: 'professor', senha: u.senha };
      } else {
        err.textContent = 'Conta não encontrada. Crie uma conta primeiro.'; err.classList.add('show'); return;
      }

      if (lembrar) { localStorage.setItem('amf_sessao', JSON.stringify(usuarioAtual)); }
      else { localStorage.removeItem('amf_sessao'); }

      document.getElementById('loginOverlay').classList.add('hidden');
      atualizarUIUsuario();
      renderReservas();
      renderCalendario();
      setTimeout(() => { document.getElementById('loginOverlay').style.display = 'none'; }, 400);
      showToast(`Bem-vindo(a), ${usuarioAtual.nome.split(' ')[0]}! 👋`, 'success');
      agendarTodosLembretes();
    }
    document.getElementById('loginSenha').addEventListener('keydown', e => { if (e.key === 'Enter') tentarLogin(); });

    /* ─── TROCA DE ABAS LOGIN/CADASTRO ─── */
    function switchAuthTab(tab) {
      const isEntrar = tab === 'entrar';
      document.getElementById('tabEntrar').classList.toggle('active', isEntrar);
      document.getElementById('tabCadastro').classList.toggle('active', !isEntrar);
      document.getElementById('painelEntrar').style.display = isEntrar ? '' : 'none';
      document.getElementById('painelCadastro').style.display = isEntrar ? 'none' : '';
      const errLogin = document.getElementById('loginError');
      const errCad = document.getElementById('cadError');
      if (errLogin) errLogin.classList.remove('show');
      if (errCad) errCad.classList.remove('show');
    }

    function tentarCadastro() {
      const nome = document.getElementById('cadNome').value.trim();
      const email = document.getElementById('cadEmail').value.trim().toLowerCase();
      const senha = document.getElementById('cadSenha').value;
      const senha2 = document.getElementById('cadSenha2').value;
      const lembrar = document.getElementById('lembrarMeCad').checked;
      const err = document.getElementById('cadError');
      err.classList.remove('show');

      if (!nome || !email || !senha || !senha2) { err.textContent = 'Preencha todos os campos.'; err.classList.add('show'); return; }
      if (!email.includes('@')) { err.textContent = 'Digite um e-mail válido.'; err.classList.add('show'); return; }
      if (email === ADMIN_EMAIL) { err.textContent = 'Este e-mail não pode ser cadastrado.'; err.classList.add('show'); return; }
      if (senha.length < 4) { err.textContent = 'A senha deve ter pelo menos 4 caracteres.'; err.classList.add('show'); return; }
      if (senha !== senha2) { err.textContent = 'As senhas não coincidem.'; err.classList.add('show'); return; }
      if (usuariosCadastrados[email]) { err.textContent = 'Este e-mail já está cadastrado. Faça login.'; err.classList.add('show'); return; }

      usuariosCadastrados[email] = { nome, senha };
      salvarUsuariosCadastrados();
      usuarioAtual = { email, nome, role: 'professor', senha };

      if (lembrar) localStorage.setItem('amf_sessao', JSON.stringify(usuarioAtual));
      else localStorage.removeItem('amf_sessao');

      document.getElementById('loginOverlay').classList.add('hidden');
      atualizarUIUsuario();
      renderReservas();
      renderCalendario();
      setTimeout(() => { document.getElementById('loginOverlay').style.display = 'none'; }, 400);
      showToast(`Conta criada! Bem-vindo(a), ${nome.split(' ')[0]}! 🎉`, 'success');
    }

    function atualizarUIUsuario() {
      if (!usuarioAtual) return;
      const initials = usuarioAtual.nome.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase();
      document.getElementById('userAvatar').textContent = initials;
      document.getElementById('userBadgeName').textContent = usuarioAtual.nome.split(' ')[0];
      document.getElementById('udName').textContent = usuarioAtual.nome;
      document.getElementById('udEmail').textContent = usuarioAtual.email;
      document.getElementById('udAdminBtn').style.display = usuarioAtual.role === 'admin' ? '' : 'none';
      // Auto-preencher formulário de agendamento
      const nomeInput = document.getElementById('nome');
      const emailInput = document.getElementById('email');
      if (nomeInput && !nomeInput.value) nomeInput.value = usuarioAtual.nome;
      if (emailInput && !emailInput.value) emailInput.value = usuarioAtual.email;
    }

    /* ─── DROPDOWN ─── */
    function toggleUserDropdown() {
      document.getElementById('userDropdown').classList.toggle('open');
    }
    function closeDropdown() {
      document.getElementById('userDropdown').classList.remove('open');
    }
    document.addEventListener('click', e => {
      const wrap = document.getElementById('userDropdownWrap');
      if (wrap && !wrap.contains(e.target)) closeDropdown();
    });

    /* ─── SAIR DA CONTA ─── */
    function sairDaConta() {
      localStorage.removeItem('amf_sessao');
      usuarioAtual = null;
      const ov = document.getElementById('loginOverlay');
      ov.style.display = '';
      ov.classList.remove('hidden');
      document.getElementById('loginEmail').value = '';
      document.getElementById('loginSenha').value = '';
      document.getElementById('loginError').classList.remove('show');
      renderReservas();
      showToast('Sessão encerrada.', 'success');
    }

    /* ─── EDITAR PERFIL ─── */
    function abrirEditarPerfil() {
      if (!usuarioAtual) return;
      document.getElementById('profileNome').value = usuarioAtual.nome;
      document.getElementById('profileEmail').value = usuarioAtual.email;
      document.getElementById('profileSenha').value = '';
      document.getElementById('profileModalOverlay').classList.add('open');
    }
    function fecharEditarPerfil() {
      document.getElementById('profileModalOverlay').classList.remove('open');
    }
    function salvarPerfil() {
      const novoNome = document.getElementById('profileNome').value.trim();
      const novaSenha = document.getElementById('profileSenha').value;
      if (!novoNome) { showToast('O nome não pode ser vazio.', 'error'); return; }
      usuarioAtual.nome = novoNome;
      if (novaSenha) { usuarioAtual.senha = novaSenha; }
      // Atualizar no cadastro de usuários
      if (usuarioAtual.role === 'professor') {
        if (!usuariosCadastrados[usuarioAtual.email]) usuariosCadastrados[usuarioAtual.email] = {};
        usuariosCadastrados[usuarioAtual.email].nome = novoNome;
        if (novaSenha) usuariosCadastrados[usuarioAtual.email].senha = novaSenha;
        salvarUsuariosCadastrados();
      }
      // Atualizar sessão salva
      if (localStorage.getItem('amf_sessao')) localStorage.setItem('amf_sessao', JSON.stringify(usuarioAtual));
      atualizarUIUsuario();
      fecharEditarPerfil();
      showToast('Perfil atualizado com sucesso!', 'success');
    }

    /* ─── FEEDBACK ─── */
    let feedbackReservaId = null, feedbackStars = 0;
    function abrirFeedbackModal(id) {
      const r = reservas.find(r => r.id === id); if (!r) return;
      feedbackReservaId = id; feedbackStars = r.feedbackNota || 0;
      document.getElementById('feedbackReservaInfo').textContent = `${r.icon} ${r.espaco} — ${r.data} às ${r.horas[0]}`;
      document.getElementById('feedbackTexto').value = r.feedbackTexto || '';
      setStarRating(feedbackStars, false);
      document.getElementById('feedbackModalOverlay').classList.add('open');
    }
    function fecharFeedbackModal() {
      document.getElementById('feedbackModalOverlay').classList.remove('open');
      feedbackReservaId = null;
    }
    function setStarRating(val, save = true) {
      if (save) feedbackStars = val;
      document.querySelectorAll('.star-btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.val) <= val);
      });
    }
    function enviarFeedback() {
      if (feedbackStars === 0) { showToast('Selecione uma avaliação (1-5 estrelas).', 'error'); return; }
      const r = reservas.find(r => r.id === feedbackReservaId); if (!r) return;
      r.feedbackNota = feedbackStars;
      r.feedbackTexto = document.getElementById('feedbackTexto').value.trim();
      r.feedbackPor = usuarioAtual.nome;
      r.feedbackEm = timestampBR();
      salvarReservas();
      fecharFeedbackModal();
      renderReservas();
      showToast('Feedback enviado! Obrigado 🌟', 'success');
    }

    function mostrarPerfil() { toggleUserDropdown(); }

    /* ─── THEME ─── */
    function toggleTheme() {
      const html = document.documentElement;
      const dark = html.getAttribute('data-theme') === 'dark';
      html.setAttribute('data-theme', dark ? 'light' : 'dark');
      document.getElementById('themeIcon').textContent = dark ? '🌙' : '☀️';
      document.getElementById('themeLabel').textContent = dark ? 'Escuro' : 'Claro';
      localStorage.setItem('amf_theme', dark ? 'light' : 'dark');
    }
    // Restore theme
    (() => {
      const saved = localStorage.getItem('amf_theme');
      if (saved === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('themeIcon').textContent = '☀️';
        document.getElementById('themeLabel').textContent = 'Claro';
      }
    })();

    /* ─── HELPERS ─── */
    function hojeStr() { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; }
    function isoParaBR(iso) { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }
    function brParaISO(br) { const [d, m, a] = br.split('/'); return `${a}-${m}-${d}`; }
    function calcFim(hora, numAulas) { const [hh, mm] = hora.split(':').map(Number); const t = hh * 60 + mm + numAulas * 50; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }
    function timestampBR() { return new Date().toLocaleString('pt-BR'); }

    function horariosReservados(espaco, dataBR, excluirId = null) {
      const set = new Set();
      reservas.filter(r => r.espaco === espaco && r.data === dataBR && r.status !== 'cancelado' && r.id !== excluirId)
        .forEach(r => { r.horas.forEach(h => set.add(h)); });
      return set;
    }

    /* ─── TOAST ─── */
    function showToast(msg, type = 'success') {
      const t = document.getElementById('toast');
      document.getElementById('toastMsg').textContent = msg;
      document.getElementById('toastIcon').textContent = type === 'success' ? '✅' : '⚠️';
      t.className = `toast ${type} show`;
      setTimeout(() => t.classList.remove('show'), 4000);
    }

    /* ─── NAVBAR ─── */
    window.addEventListener('scroll', () => { document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 20); });
    const hamburger = document.getElementById('hamburger');
    const mobileMenu = document.getElementById('mobileMenu');
    hamburger.addEventListener('click', () => { const open = hamburger.classList.toggle('open'); mobileMenu.classList.toggle('open', open); hamburger.setAttribute('aria-expanded', open); });
    mobileMenu.querySelectorAll('a').forEach(a => { a.addEventListener('click', () => { hamburger.classList.remove('open'); mobileMenu.classList.remove('open'); hamburger.setAttribute('aria-expanded', 'false'); }); });

    /* ─── GSAP ANIMATIONS ─── */
    const heroTL = gsap.timeline({ defaults: { ease: 'power3.out' } });
    heroTL
      .from('.hero-badge', { y: 20, opacity: 0, duration: .6 })
      .from('.hero-title', { y: 40, opacity: 0, duration: .8 }, '-=.3')
      .from('.hero-sub', { y: 30, opacity: 0, duration: .6 }, '-=.4')
      .from('.hero-ctas', { y: 20, opacity: 0, duration: .5 }, '-=.3')
      .from('.hc-1', { y: 60, opacity: 0, duration: .7, rotate: -3 }, '-=.3')
      .from('.hc-2', { x: -40, opacity: 0, duration: .6 }, '-=.3')
      .from('.hc-3', { y: 30, opacity: 0, duration: .5 }, '-=.2');

    ScrollTrigger.create({
      trigger: '.stats-bar', start: 'top 80%', once: true, onEnter: () => {
        // Garantir que os valores estejam atualizados antes de animar
        atualizarHeroCards();
        document.querySelectorAll('.stat-num').forEach(el => {
          const target = +el.dataset.target;
          const sufixo = el.id === 'statSatisfacao' ? '%' : '';
          gsap.to({ val: 0 }, { val: target, duration: 1.8, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(this.targets()[0].val) + sufixo; } });
        });
      }
    });
    gsap.utils.toArray('.fade-up').forEach((el, i) => { gsap.from(el, { scrollTrigger: { trigger: el, start: 'top 100%', once: true }, y: 40, opacity: 0, duration: .7, delay: i * .12, ease: 'power3.out' }); });
    setTimeout(() => { document.querySelectorAll('.fade-up,.fade-in').forEach(el => { el.style.opacity = '1'; el.style.transform = 'none'; }); }, 2000);
    gsap.utils.toArray('.space-card').forEach((el, i) => {
      gsap.fromTo(el, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .7, delay: i * .15, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 102%', once: true, onEnter: () => { el.style.opacity = '1'; } } });
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) { el.style.opacity = '1'; el.style.transform = 'none'; }
    });
    gsap.from('.form-container', { scrollTrigger: { trigger: '.form-container', start: 'top 80%', once: true }, y: 60, opacity: 0, duration: .9, ease: 'power3.out' });
    gsap.from('.contact-card', { scrollTrigger: { trigger: '.contact-card', start: 'top 80%', once: true }, x: 40, opacity: 0, duration: .8, ease: 'power3.out' });
    gsap.utils.toArray('.faq-item').forEach((el, i) => { gsap.from(el, { scrollTrigger: { trigger: el, start: 'top 88%', once: true }, x: -30, opacity: 0, duration: .5, delay: i * .08, ease: 'power2.out' }); });
    gsap.to('.hc-1', { y: -10, duration: 2.5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    gsap.to('.hc-2', { y: 8, duration: 3, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: .5 });
    gsap.to('.hc-3', { y: -6, duration: 2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 });
    window.addEventListener('load', () => ScrollTrigger.refresh());

    /* ─── HERO CARDS ─── */
    let statsJaAnimados = false;
    function animarStatNumero(el, valorFinal, sufixo = '') {
      const valorAtual = parseInt(el.textContent) || 0;
      if (valorAtual === valorFinal) return;
      gsap.to({ val: valorAtual }, {
        val: valorFinal, duration: 1.2, ease: 'power2.out',
        onUpdate: function () { el.textContent = Math.round(this.targets()[0].val) + sufixo; }
      });
    }

    function atualizarHeroCards() {
      const hoje = hojeStr();
      const slotList = document.querySelector('.slot-list');
      const horariosExibidos = ['07:20', '08:10', '10:10', '13:20'];
      const reservasHoje = reservas.filter(r => r.data === hoje && r.status !== 'cancelado');
      const ocupadosHoje = new Set(reservasHoje.flatMap(r => r.horas));
      if (slotList) {
        slotList.innerHTML = horariosExibidos.map(h => {
          const occ = ocupadosHoje.has(h);
          return `<div class="slot-item"><span class="slot-dot ${occ ? 'orange' : 'green'}"></span>${h} – ${occ ? 'Reservado' : 'Livre'}</div>`;
        }).join('');
      }
      const total = reservasHoje.length;
      const hc3 = document.querySelector('.hc-3 .t2');
      if (hc3) hc3.textContent = total === 0 ? 'Nenhuma reserva' : total === 1 ? '1 reserva' : `${total} reservas`;
      if (total > 0) {
        const prox = [...reservasHoje].sort((a, b) => a.horas[0].localeCompare(b.horas[0]))[0];
        const sn = document.querySelector('.hc-1 .space-name');
        const tm = document.querySelector('.hc-1 .time');
        if (sn) sn.textContent = prox.espaco;
        if (tm) tm.textContent = prox.horas[0];
      } else {
        const sn = document.querySelector('.hc-1 .space-name');
        const tm = document.querySelector('.hc-1 .time');
        if (sn) sn.textContent = 'o próximo agendamento';
        if (tm) tm.textContent = '—';
      }

      // Calcular valores reais das stats
      const totalAtivos = reservas.filter(r => r.status !== 'cancelado').length;
      const totalFeedbacks = reservas.filter(r => r.feedbackNota);
      const mediaSatisfacao = totalFeedbacks.length > 0
        ? Math.round(totalFeedbacks.reduce((s, r) => s + r.feedbackNota, 0) / totalFeedbacks.length * 20)
        : 99;

      // Atualizar data-target com valores reais
      const elAgend = document.getElementById('statAgendamentos');
      const elSatis = document.getElementById('statSatisfacao');
      if (elAgend) {
        elAgend.dataset.target = totalAtivos;
        animarStatNumero(elAgend, totalAtivos);
      }
      if (elSatis) {
        elSatis.dataset.target = mediaSatisfacao;
        animarStatNumero(elSatis, mediaSatisfacao, '%');
      }
    }

    /* ─── STATUS ESPAÇOS ─── */
    function atualizarStatusEspacos() {
      const hoje = hojeStr();
      const espacos = [
        { nome: 'Lab. Línguas', seletor: '[aria-label="Laboratório de Línguas"] .availability' },
        { nome: 'Lab. Informática', seletor: '[aria-label="Laboratório de Informática"] .availability' },
        { nome: 'Auditório', seletor: '[aria-label="Auditório"] .availability' },
      ];
      const LIVRES = TODOS_HORARIOS.filter(h => !HORARIOS_INTERVALO.has(h));
      espacos.forEach(({ nome, seletor }) => {
        const el = document.querySelector(seletor); if (!el) return;
        const occ = horariosReservados(nome, hoje);
        const livres = LIVRES.filter(h => !occ.has(h));
        const dot = el.querySelector('.dot-avail');
        if (livres.length === 0) { el.className = 'availability busy'; dot.className = 'dot-avail orange'; el.childNodes[el.childNodes.length - 1].textContent = ' Lotado hoje'; }
        else if (occ.size > 0) { el.className = 'availability busy'; dot.className = 'dot-avail orange'; el.childNodes[el.childNodes.length - 1].textContent = ` ${occ.size} horário(s) ocupado(s)`; }
        else { el.className = 'availability avail'; dot.className = 'dot-avail green'; el.childNodes[el.childNodes.length - 1].textContent = ' Disponível agora'; }
      });
    }

    /* ─── SLOTS ─── */
    let selectedTimes = [];
    function atualizarSlots() {
      const espaco = document.getElementById('espaco').value;
      const dataVal = document.getElementById('data').value;
      if (!espaco || !dataVal) return;
      const dataBR = isoParaBR(dataVal);
      const occ = horariosReservados(espaco, dataBR);
      selectedTimes = [];
      atualizarBadge();
      // Verificar se é hoje para bloquear horários passados
      const hojeISO = new Date().toISOString().split('T')[0];
      const isHoje = dataVal === hojeISO;
      const agora = new Date();
      const minutoAtual = agora.getHours() * 60 + agora.getMinutes();

      document.querySelectorAll('.time-slot').forEach(btn => {
        const h = btn.dataset.time;
        btn.classList.remove('selected', 'selected-2', 'ocupado', 'passado');
        btn.removeAttribute('disabled'); btn.removeAttribute('aria-disabled'); btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', h);
        if (HORARIOS_INTERVALO.has(h)) { btn.classList.add('intervalo'); btn.setAttribute('disabled', ''); btn.setAttribute('aria-disabled', 'true'); return; }
        if (occ.has(h)) { btn.classList.add('ocupado'); btn.setAttribute('disabled', ''); btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-label', `${h} – ocupado`); return; }
        // Bloquear horários passados no dia atual
        if (isHoje) {
          const [hh, mm] = h.split(':').map(Number);
          const minutoSlot = hh * 60 + mm;
          if (minutoSlot <= minutoAtual) {
            btn.classList.add('passado'); btn.setAttribute('disabled', ''); btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-label', `${h} – horário passado`); return;
          }
        }
      });
      document.querySelectorAll('.time-slot:not(.ocupado):not(.intervalo):not(.passado)').forEach(btn => {
        btn.onclick = () => {
          const h = btn.dataset.time;
          if (selectedTimes.includes(h)) { selectedTimes = selectedTimes.filter(t => t !== h); }
          else if (selectedTimes.length < 2) { selectedTimes.push(h); selectedTimes.sort(); }
          else { showToast('Máximo de 2 horários.', 'error'); return; }
          atualizarVisualizacaoSlots(); atualizarBadge();
        };
        btn.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } };
      });
    }
    function atualizarVisualizacaoSlots() {
      document.querySelectorAll('.time-slot:not(.ocupado):not(.intervalo)').forEach(btn => {
        const h = btn.dataset.time;
        btn.classList.remove('selected', 'selected-2'); btn.setAttribute('aria-pressed', 'false');
        if (selectedTimes[0] === h) { btn.classList.add('selected'); btn.setAttribute('aria-pressed', 'true'); }
        else if (selectedTimes[1] === h) { btn.classList.add('selected-2'); btn.setAttribute('aria-pressed', 'true'); }
      });
    }
    function atualizarBadge() {
      const badge = document.getElementById('aulasBadge');
      const hint = document.getElementById('slotsHint');
      const dur = document.getElementById('duracaoDisplay');
      if (selectedTimes.length === 2) { badge.classList.add('show'); hint.textContent = `✅ ${selectedTimes[0]} e ${selectedTimes[1]} selecionados`; if (dur) dur.textContent = '2 aulas (100 minutos)'; }
      else if (selectedTimes.length === 1) { badge.classList.remove('show'); hint.textContent = `✅ ${selectedTimes[0]} selecionado. Clique em outro para 2ª aula.`; if (dur) dur.textContent = '1 aula (50 minutos)'; }
      else { badge.classList.remove('show'); hint.textContent = 'Clique em um horário para selecionar.'; if (dur) dur.textContent = 'Selecione 1 ou 2 horários acima'; }
    }
    document.getElementById('espaco').addEventListener('change', atualizarSlots);
    document.getElementById('data').addEventListener('change', atualizarSlots);
    function preencherEspaco(espaco) {
      document.getElementById('espaco').value = espaco; atualizarSlots();
      document.getElementById('agendar').scrollIntoView({ behavior: 'smooth', block: 'start' });
      gsap.fromTo('.form-container', { scale: .98 }, { scale: 1, duration: .4, ease: 'back.out(2)' });
    }
    const dataInput = document.getElementById('data');
    const hoje2 = new Date();
    const hoje2Str = hoje2.toISOString().split('T')[0];
    dataInput.min = hoje2Str;
    dataInput.value = hoje2Str;
    dataInput.addEventListener('input', () => {
      if (dataInput.value < hoje2Str) {
        dataInput.value = hoje2Str;
        showToast('Não é possível agendar para datas passadas.', 'error');
      }
    });

    /* ─── RENDER RESERVAS ─── */
    function renderReservas() {
      const list = document.getElementById('reservasList');

      // Sem login: nada
      if (!usuarioAtual) {
        list.innerHTML = `<div style="text-align:center;color:var(--text-sub);padding:48px 0;font-size:.95rem;">Faça login para ver seus agendamentos.</div>`;
        return;
      }

      const isAdmin = usuarioAtual.role === 'admin';

      // Ativas = não canceladas E não expiradas
      // Expiradas do próprio usuário = reservas confirmadas cujo horário passou (para feedback/falta)
      const naoCanc = reservas.filter(r => r.status !== 'cancelado');
      const ativas = naoCanc.filter(r => !reservaExpirou(r));
      const expiradas = naoCanc.filter(r => reservaExpirou(r) && (isAdmin || r.email === usuarioAtual.email));

      if (ativas.length === 0 && expiradas.length === 0) {
        list.innerHTML = `<div style="text-align:center;color:var(--text-sub);padding:48px 0;font-size:.95rem;">
      Nenhum agendamento encontrado.
      <a href="#agendar" style="color:var(--green);font-weight:600;">Fazer primeiro agendamento →</a>
    </div>`;
        atualizarTituloReservas();
        return;
      }

      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);

      // Separar: minhas reservas primeiro, depois as de outros
      const minhas = ativas.filter(r => r.email === usuarioAtual.email);
      const outros = ativas.filter(r => r.email !== usuarioAtual.email);
      const ordenadas = isAdmin ? ativas : [...minhas, ...outros];

      // Função para gerar card HTML
      function gerarCard(r, expirou = false) {
        const numAulas = r.horas.length;
        const horaFim = calcFim(r.horas[0], numAulas);
        const horasStr = r.horas.length > 1 ? `${r.horas[0]} e ${r.horas[1]}` : r.horas[0];
        const isOwner = usuarioAtual.email === r.email;
        const canEdit = !expirou && (isAdmin || isOwner);
        const isOutro = !isOwner && !isAdmin;

        const metaEdita = r.editadoPor ? `<div class="reserva-meta">✏️ Editado por ${r.editadoPor} em ${r.editadoEm}</div>` : '';
        const metaCancela = r.canceladoPor ? `<div class="reserva-meta">❌ Cancelado por ${r.canceladoPor} em ${r.canceladoEm}${r.cancelMotivo ? ` — "${r.cancelMotivo}"` : ''}.</div>` : '';

        const feedbackBtn = (isOwner && expirou && r.status === 'confirmado')
          ? `<button class="btn-feedback-visible" onclick="abrirFeedbackModal(${r.id})" title="Dar feedback da aula">${r.feedbackNota ? '⭐ ' + '★'.repeat(r.feedbackNota) + ' Editar' : '⭐ Avaliar aula'}</button>`
          : '';
        const faltaBtn = (isOwner && expirou && r.status === 'confirmado' && !r.faltaJustificativa)
          ? `<button class="btn-falta-visible" onclick="abrirFaltaModal(${r.id})" title="Justificar falta">⚠️ Justificar falta</button>`
          : (r.faltaJustificativa && expirou ? `<span style="font-size:.72rem;color:var(--text-muted);font-style:italic;display:inline-flex;align-items:center;gap:4px;">✅ Falta justificada</span>` : '');
        const faltaMeta = r.faltaJustificativa ? `<div class="reserva-meta">⚠️ Falta justificada em ${r.faltaRegistradaEm}: "${r.faltaJustificativa}"</div>` : '';

        const cardStyle = expirou
          ? 'opacity:.65;border-left:4px solid #aaa;'
          : isOutro
            ? 'border-left:4px solid var(--orange);background:var(--orange-pale);opacity:.92;'
            : isOwner
              ? 'border-left:4px solid var(--green);'
              : '';

        const ocupadoBanner = isOutro
          ? `<div style="display:inline-flex;align-items:center;gap:5px;background:var(--orange);color:#fff;font-size:.7rem;font-weight:700;padding:3px 10px;border-radius:99px;margin-bottom:6px;">🚫 HORÁRIO OCUPADO</div>`
          : '';

        const nomeExibido = isAdmin ? r.nome
          : isOwner ? `${r.nome} <span style="background:var(--green-pale);color:var(--green);font-size:.7rem;font-weight:700;padding:2px 8px;border-radius:99px;">Você</span>`
            : `${r.nome} <span style="background:var(--orange-pale);color:var(--orange);font-size:.7rem;font-weight:700;padding:2px 8px;border-radius:99px;">Outro prof.</span>`;

        const statusLabel = expirou
          ? `<span class="reserva-status" style="background:#e8e8e8;color:#888;">📁 Concluída</span>`
          : `<span class="reserva-status ${r.status}">${r.status === 'confirmado' ? 'Confirmado' : '⏳ Pendente'}</span>`;

        const semBadge = r.semestre ? `<span class="semestre-badge">📅 Semestral</span>` : '';
        return `<article class="reserva-card" style="${cardStyle}" aria-label="Reserva de ${r.espaco} em ${r.data}">
      <div class="reserva-icon ${r.tipo}" aria-hidden="true">${r.icon}</div>
      <div class="reserva-info">
        ${ocupadoBanner}
        <div class="reserva-space">${r.espaco}${semBadge}</div>
        <div class="reserva-time">📅 ${r.data} — ⏰ ${horasStr}</div>
        <div class="reserva-end">🏁 Término: ${horaFim} &nbsp;·&nbsp; ${numAulas === 2 ? '2 aulas (100 min)' : '1 aula (50 min)'}</div>
        <div class="reserva-user">👤 ${r.turma} &nbsp;·&nbsp; ${nomeExibido}</div>
        ${isAdmin || isOwner ? metaEdita + metaCancela : ''}
        ${r.feedbackNota && (isAdmin || isOwner) ? `<div class="reserva-meta">💬 Feedback: ${'⭐'.repeat(r.feedbackNota)}${r.feedbackTexto ? ` — "${r.feedbackTexto}"` : ''}</div>` : ''}
        ${isAdmin || isOwner ? faltaMeta : ''}
      </div>
      <div class="reserva-actions">
        ${statusLabel}
        ${feedbackBtn || faltaBtn ? `<div class="reserva-actions-row">${feedbackBtn}${faltaBtn}</div>` : ''}
        ${canEdit ? `<div class="reserva-actions-row">
          <button class="btn-edit" onclick="abrirEditModal(${r.id})" aria-label="Editar reserva">✏️ Editar</button>
          <button class="btn-cancel" onclick="pedirCancelamento(${r.id})" aria-label="Cancelar reserva">Cancelar</button>
        </div>` : (!expirou ? `<span style="font-size:.72rem;color:var(--text-muted);font-style:italic;">Somente leitura</span>` : '')}
      </div>
    </article>`;
      }

      let html = '';

      if (!isAdmin && minhas.length > 0) {
        html += `<div style="font-family:var(--font-h);font-size:.82rem;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:.07em;margin:0 0 10px 4px;">📌 Minhas reservas</div>`;
      }

      ordenadas.forEach((r, idx) => {
        if (!isAdmin && idx === minhas.length && outros.length > 0) {
          html += `<div style="font-family:var(--font-h);font-size:.82rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em;margin:20px 0 10px 4px;padding-top:12px;border-top:1px solid var(--border);">🔒 Reservados por outros professores</div>`;
        }
        html += gerarCard(r, false);
      });

      // Seção de reservas expiradas (histórico)
      // Admin: filtros completos (7/15/30/90 dias)
      // Usuário normal: apenas últimas 24h ficam visíveis automaticamente após expirar
      const expiradas12hVisiveis = expiradas.filter(r => !reservaExpiradaHa12h(r)); // recentes (<12h): sempre visível
      const expiradas12h = expiradas.filter(r => reservaExpiradaHa12h(r)); // passadas >12h

      let todasExpiradas, totalArquivados;
      if (isAdmin) {
        // Admin vê tudo com filtros de período
        const expiiradasFiltradas = expiradas12h.filter(r => reservaDentroFiltroHistorico(r));
        totalArquivados = expiradas12h.filter(r => !reservaDentroFiltroHistorico(r)).length;
        todasExpiradas = [...expiradas12hVisiveis, ...expiiradasFiltradas];
      } else {
        // Usuário normal: só vê as últimas 24h (após 12h expirar, desaparecem do histórico)
        const limite24h = Date.now() - (24 * 60 * 60 * 1000);
        const expiradas24h = expiradas12h.filter(r => {
          try {
            const [d, m, a] = r.data.split('/');
            const ultimaHora = r.horas[r.horas.length - 1];
            const [hh, mm] = ultimaHora.split(':').map(Number);
            const termino = new Date(Number(a), Number(m)-1, Number(d), hh, mm + 50, 0);
            return termino.getTime() >= limite24h;
          } catch(e) { return false; }
        });
        todasExpiradas = [...expiradas12hVisiveis, ...expiradas24h];
        totalArquivados = expiradas12h.length - expiradas24h.length;
      }

      if (todasExpiradas.length > 0 || expiradas12h.length > 0) {
        html += `<div style="font-family:var(--font-h);font-size:.82rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em;margin:28px 0 10px 4px;padding-top:16px;border-top:2px dashed var(--border);">
          📁 Histórico — aulas concluídas
          <span style="font-size:.72rem;font-weight:400;text-transform:none;margin-left:8px;font-family:var(--font-b);">Avalie suas aulas ou justifique faltas</span>
        </div>`;
        if (isAdmin) {
          html += `<div class="historico-filtros">
            <span class="hf-label">Ver:</span>
            <button class="btn-hf ${historicoFiltro === 7 ? 'active' : ''}" onclick="setHistoricoFiltro(7)">7 dias</button>
            <button class="btn-hf ${historicoFiltro === 15 ? 'active' : ''}" onclick="setHistoricoFiltro(15)">15 dias</button>
            <button class="btn-hf ${historicoFiltro === 30 ? 'active' : ''}" onclick="setHistoricoFiltro(30)">30 dias</button>
            <button class="btn-hf ${historicoFiltro === 90 ? 'active' : ''}" onclick="setHistoricoFiltro(90)">90 dias</button>
          </div>`;
        } else if (todasExpiradas.length === 0 && expiradas12h.length > 0) {
          html += `<div class="historico-aviso">⏳ Suas aulas concluídas ficam visíveis por até 24h após o término.</div>`;
        }
        todasExpiradas.forEach(r => { html += gerarCard(r, true); });
        if (isAdmin && totalArquivados > 0) {
          html += `<div class="historico-arquivado-info">📦 <strong>${totalArquivados}</strong> registro(s) arquivado(s) fora do período selecionado. Escolha "90 dias" para ver mais.</div>`;
        }
      }

      list.innerHTML = html;
      atualizarHeroCards();
      atualizarTituloReservas();
    }

    function atualizarTituloReservas() {
      const tagEl = document.getElementById('reservasSectionTag');
      const titleEl = document.getElementById('reservasSectionTitle');
      const subEl = document.getElementById('reservasSectionSub');
      if (!tagEl) return;
      if (usuarioAtual && usuarioAtual.role === 'admin') {
        tagEl.textContent = 'Todas as reservas';
        titleEl.innerHTML = 'Todas as reservas<br>do sistema';
        subEl.textContent = 'Visualize e gerencie todos os agendamentos como administrador.';
      } else {
        tagEl.textContent = 'Reservas';
        titleEl.innerHTML = 'Suas reservas e<br>horários ocupados';
        subEl.textContent = 'Veja seus agendamentos e os horários já reservados por outros professores.';
      }
    }

    /* ─── CANCELAMENTO COM JUSTIFICATIVA ─── */
    let cancelandoId = null;
    function pedirCancelamento(id) {
      cancelandoId = id;
      document.getElementById('cancelReason').value = '';
      document.getElementById('cancelModalOverlay').classList.add('open');
    }
    function fecharCancelModal() {
      document.getElementById('cancelModalOverlay').classList.remove('open');
      cancelandoId = null;
    }
    function confirmarCancelamento() {
      const motivo = document.getElementById('cancelReason').value.trim();
      if (!motivo) { showToast('Informe a justificativa do cancelamento.', 'error'); return; }
      const r = reservas.find(r => r.id === cancelandoId);
      if (r) {
        r.status = 'cancelado';
        r.cancelMotivo = motivo;
        r.canceladoPor = usuarioAtual ? usuarioAtual.nome : 'Usuário';
        r.canceladoEm = timestampBR();
        salvarReservas();
        fecharCancelModal();
        renderReservas();
        atualizarSlots();
        atualizarStatusEspacos();
        atualizarHeroCards();
        renderCalendario();
        showToast('Reserva cancelada com sucesso.', 'success');
      }
    }

    /* ─── MODAL CONFIRMAÇÃO ─── */
    function fecharModal() { document.getElementById('modalOverlay').classList.remove('open'); document.body.style.overflow = ''; }
    document.getElementById('modalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { fecharModal(); fecharEditModal(); fecharEmailModal(); fecharSpaceModal(); fecharCancelModal(); fecharEditarPerfil(); fecharFeedbackModal(); fecharFaltaModal(); fecharEsqueciSenha(); fecharSemesterModal(); fecharDiaModal(); } });
    document.getElementById('faltaModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharFaltaModal(); });
    document.getElementById('profileModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharEditarPerfil(); });
    document.getElementById('feedbackModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharFeedbackModal(); });

    /* ─── EMAIL MODAL ─── */
    function mostrarEmailModal(reserva) {
      const numAulas = reserva.horas.length;
      const horaFim = calcFim(reserva.horas[0], numAulas);
      document.getElementById('emailSubject').textContent = `Assunto: Reserva — ${reserva.espaco} em ${reserva.data}`;
      document.getElementById('emailNome').textContent = reserva.nome;
      document.getElementById('emailEspaco').textContent = reserva.espaco;
      document.getElementById('emailData').textContent = reserva.data;
      document.getElementById('emailHora').textContent = reserva.horas[0];
      document.getElementById('emailFim').textContent = horaFim;
      document.getElementById('emailDuracao').textContent = numAulas === 1 ? '1 aula (50 min)' : '2 aulas (100 min)';
      document.getElementById('emailTurma').textContent = reserva.turma;
      document.getElementById('emailStatus').textContent = reserva.status === 'confirmado' ? '✅ Confirmado' : '⏳ Aguardando aprovação';
      document.getElementById('emailModalOverlay').classList.add('open');
    }
    function fecharEmailModal() { document.getElementById('emailModalOverlay').classList.remove('open'); }
    document.getElementById('emailModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharEmailModal(); });

    /* ─── SPACE MODAL ─── */
    function abrirSpaceModal(nome) {
      const info = ESPACOS_INFO[nome]; if (!info) return;
      const img = document.getElementById('spaceModalImg');
      img.className = 'space-modal-img ' + info.bg; img.textContent = info.emoji;
      document.getElementById('spaceModalName').textContent = nome;
      document.getElementById('spaceModalDesc').textContent = info.desc;
      document.getElementById('spaceModalChips').innerHTML = info.chips.map(c => `<span class="chip">${c}</span>`).join('');
      document.getElementById('spaceModalAgendar').onclick = () => { fecharSpaceModal(); preencherEspaco(nome); };
      document.getElementById('spaceModalOverlay').classList.add('open');
    }
    function fecharSpaceModal() { document.getElementById('spaceModalOverlay').classList.remove('open'); }
    document.getElementById('spaceModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharSpaceModal(); });

    /* ─── SUBMIT FORM ─── */
    document.getElementById('agendaForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!usuarioAtual) { showToast('Faça login para agendar.', 'error'); return; }
      const nome = document.getElementById('nome').value.trim();
      const email = document.getElementById('email').value.trim();
      const turma = document.getElementById('turma').value.trim();
      const espaco = document.getElementById('espaco').value;
      const dataVal = document.getElementById('data').value;
      if (!nome || !email || !turma || !espaco || !dataVal) { showToast('Preencha todos os campos obrigatórios.', 'error'); return; }
      if (selectedTimes.length === 0) { showToast('Selecione pelo menos um horário.', 'error'); return; }
      const dataBR = isoParaBR(dataVal);
      const occ = horariosReservados(espaco, dataBR);
      if (selectedTimes.some(h => occ.has(h))) { showToast('Conflito de horário. Escolha outro.', 'error'); atualizarSlots(); return; }

      const statusNovo = modoAprovacaoManual ? 'pendente' : 'confirmado';
      const novaReserva = {
        id: Date.now(), espaco, data: dataBR, horas: [...selectedTimes], hora: selectedTimes[0],
        turma, nome, email, status: statusNovo,
        icon: iconMap[espaco] || '📅', tipo: tipoMap[espaco] || 'g',
        criadoEm: timestampBR(), criadoPor: usuarioAtual.nome
      };
      reservas.unshift(novaReserva);
      salvarReservas();
      // Agendar lembrete 15 min antes
      if (novaReserva.status === 'confirmado') agendarLembrete(novaReserva);
      renderReservas();
      atualizarSlots();
      atualizarStatusEspacos();
      atualizarHeroCards();
      renderCalendario();
      this.reset();
      dataInput.value = new Date().toISOString().split('T')[0];
      selectedTimes = []; atualizarBadge();
      // Re-preencher nome e e-mail
      if (usuarioAtual) {
        document.getElementById('nome').value = usuarioAtual.nome;
        document.getElementById('email').value = usuarioAtual.email;
      }

      // Modal sucesso
      const icon = document.getElementById('modalIcon');
      const title = document.getElementById('modalTitle');
      const desc = document.getElementById('modalDesc');
      if (statusNovo === 'pendente') {
        icon.textContent = '⏳'; title.textContent = 'Agendamento enviado para aprovação!';
        desc.textContent = 'Sua reserva está pendente e será avaliada pelo administrador. Você será notificado.';
      } else {
        icon.textContent = '🎉'; title.textContent = 'Agendamento confirmado!';
        desc.textContent = 'Seu espaço foi reservado com sucesso. Lembre-se de chegar com 5 minutos de antecedência.';
      }
      document.getElementById('modalOverlay').classList.add('open');
      document.body.style.overflow = 'hidden';
      setTimeout(() => { mostrarEmailModal(novaReserva); }, 400);
    });

    /* ─── EDIT MODAL ─── */
    let editingId = null, editSelectedTimes = [];
    function abrirEditModal(id) {
      const r = reservas.find(r => r.id === id); if (!r) return;
      editingId = id; editSelectedTimes = [...r.horas];
      document.getElementById('editEspaco').value = r.espaco;
      document.getElementById('editData').value = brParaISO(r.data);
      document.getElementById('editTurma').value = r.turma;
      popularEditSlots(r.espaco, r.data, id);
      document.getElementById('editModalOverlay').classList.add('open');
    }
    function fecharEditModal() { document.getElementById('editModalOverlay').classList.remove('open'); editingId = null; editSelectedTimes = []; }
    document.getElementById('editModalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) fecharEditModal(); });
    document.getElementById('editEspaco').addEventListener('change', () => {
      const dataISO = document.getElementById('editData').value;
      if (dataISO) { editSelectedTimes = []; popularEditSlots(document.getElementById('editEspaco').value, isoParaBR(dataISO), editingId); }
    });
    document.getElementById('editData').addEventListener('change', () => {
      editSelectedTimes = []; popularEditSlots(document.getElementById('editEspaco').value, isoParaBR(document.getElementById('editData').value), editingId);
    });
    function popularEditSlots(espaco, dataBR, excluirId) {
      const occ = horariosReservados(espaco, dataBR, excluirId);
      const grid = document.getElementById('editSlotsGrid');
      grid.innerHTML = TODOS_HORARIOS.map(h => {
        if (HORARIOS_INTERVALO.has(h)) return `<div class="edit-slot intervalo">${h}</div>`;
        const isOcc = occ.has(h);
        const isSel1 = editSelectedTimes[0] === h, isSel2 = editSelectedTimes[1] === h;
        const cls = isOcc ? 'ocupado' : isSel1 ? 'selected' : isSel2 ? 'selected-2' : '';
        return `<div class="edit-slot ${cls}" data-time="${h}" onclick="${isOcc ? '' : 'toggleEditSlot(this)'}">${h}</div>`;
      }).join('');
      atualizarEditHint();
    }
    function toggleEditSlot(el) {
      const h = el.dataset.time;
      if (editSelectedTimes.includes(h)) { editSelectedTimes = editSelectedTimes.filter(t => t !== h); }
      else if (editSelectedTimes.length < 2) { editSelectedTimes.push(h); editSelectedTimes.sort(); }
      else { showToast('Máximo de 2 horários.', 'error'); return; }
      document.querySelectorAll('.edit-slot:not(.ocupado):not(.intervalo)').forEach(s => {
        const sh = s.dataset.time; s.classList.remove('selected', 'selected-2');
        if (editSelectedTimes[0] === sh) s.classList.add('selected');
        else if (editSelectedTimes[1] === sh) s.classList.add('selected-2');
      });
      atualizarEditHint();
    }
    function atualizarEditHint() {
      const hint = document.getElementById('editHint');
      if (editSelectedTimes.length === 0) hint.textContent = 'Selecione 1 ou 2 horários';
      else if (editSelectedTimes.length === 1) hint.textContent = `✅ ${editSelectedTimes[0]} — clique em outro para 2 aulas`;
      else hint.textContent = `✅ ${editSelectedTimes[0]} e ${editSelectedTimes[1]} (2 aulas, 100 min)`;
    }
    function salvarEdicao() {
      if (editSelectedTimes.length === 0) { showToast('Selecione pelo menos 1 horário.', 'error'); return; }
      const r = reservas.find(r => r.id === editingId); if (!r) return;
      const novoEspaco = document.getElementById('editEspaco').value;
      const novaData = isoParaBR(document.getElementById('editData').value);
      const novaTurma = document.getElementById('editTurma').value.trim();
      const occ = horariosReservados(novoEspaco, novaData, editingId);
      if (editSelectedTimes.some(h => occ.has(h))) { showToast('Conflito de horário.', 'error'); return; }
      r.espaco = novoEspaco; r.data = novaData; r.turma = novaTurma || r.turma;
      r.horas = [...editSelectedTimes]; r.hora = editSelectedTimes[0];
      r.icon = iconMap[novoEspaco] || '📅'; r.tipo = tipoMap[novoEspaco] || 'g';
      r.editadoPor = usuarioAtual ? usuarioAtual.nome : 'Usuário';
      r.editadoEm = timestampBR();
      salvarReservas();
      fecharEditModal();
      renderReservas();
      atualizarSlots();
      atualizarStatusEspacos();
      atualizarHeroCards();
      renderCalendario();
      showToast('Agendamento atualizado com sucesso!', 'success');
    }

    /* ══════════════════════════
       CALENDÁRIO VISUAL
    ══════════════════════════ */
    let calYear = new Date().getFullYear(), calMonth = new Date().getMonth();
    let calFiltroEspaco = 'todos';
    const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    // Feriados nacionais brasileiros (DD/MM fixos + alguns móveis de 2024-2027)
    const FERIADOS = {
      '01/01': 'Ano Novo', '21/04': 'Tiradentes', '01/05': 'Dia do Trabalho',
      '07/09': 'Independência', '12/10': 'N. Sra. Aparecida', '02/11': 'Finados',
      '15/11': 'Proclamação da República', '25/12': 'Natal', '20/11': 'Consciência Negra',
      // Páscoa e Carnaval variam — incluindo anos próximos
      '31/03/2024': 'Páscoa', '12/02/2024': 'Carnaval', '13/02/2024': 'Carnaval',
      '18/04/2025': 'Paixão de Cristo', '20/04/2025': 'Páscoa', '03/03/2025': 'Carnaval', '04/03/2025': 'Carnaval',
      '03/04/2026': 'Paixão de Cristo', '05/04/2026': 'Páscoa', '16/02/2026': 'Carnaval', '17/02/2026': 'Carnaval',
    };
    function getFeriado(d, m, a) {
      const ddmm = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
      const ddmmaa = `${ddmm}/${a}`;
      return FERIADOS[ddmmaa] || FERIADOS[ddmm] || null;
    }

    function setCalFilter(espaco) {
      calFiltroEspaco = espaco;
      document.querySelectorAll('.cal-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.space === espaco));
      renderCalendario();
    }
    function navCalendario(dir) {
      const hoje = new Date();
      const novoMes = calMonth + dir;
      const novoAno = novoMes > 11 ? calYear + 1 : novoMes < 0 ? calYear - 1 : calYear;
      const novoMesAdj = novoMes > 11 ? 0 : novoMes < 0 ? 11 : novoMes;
      // Não permitir voltar mais de 3 meses para não poluir a interface
      const limiteAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 3, 1);
      if (novoAno < limiteAnterior.getFullYear() || (novoAno === limiteAnterior.getFullYear() && novoMesAdj < limiteAnterior.getMonth())) {
        showToast('Não é possível navegar para datas tão antigas.', 'error');
        return;
      }
      calMonth = novoMesAdj; calYear = novoAno;
      renderCalendario();
    }
    function renderCalendario() {
      document.getElementById('calMonth').textContent = `${MESES[calMonth]} ${calYear}`;
      const grid = document.getElementById('calGrid');
      const primeiroDia = new Date(calYear, calMonth, 1).getDay();
      const diasNoMes = new Date(calYear, calMonth + 1, 0).getDate();
      const diasMesAnterior = new Date(calYear, calMonth, 0).getDate();
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      let cells = '';
      // Dias do mês anterior
      for (let i = primeiroDia - 1; i >= 0; i--) {
        cells += `<div class="cal-day other-month past"><div class="day-num">${diasMesAnterior - i}</div></div>`;
      }
      // Dias do mês atual
      for (let d = 1; d <= diasNoMes; d++) {
        const dateStr = `${String(d).padStart(2, '0')}/${String(calMonth + 1).padStart(2, '0')}/${calYear}`;
        const dataAtual = new Date(calYear, calMonth, d);
        const isHoje = dataAtual.getTime() === hoje.getTime();
        const isPast = dataAtual < hoje;
        const feriado = getFeriado(d, calMonth + 1, calYear);
        const eventos = reservas.filter(r => {
          if (r.status === 'cancelado') return false;
          if (calFiltroEspaco !== 'todos' && r.espaco !== calFiltroEspaco) return false;
          return r.data === dateStr;
        });
        let eventosHTML = '';
        if (feriado) eventosHTML += `<div class="feriado-tag" title="${feriado}">🎉 ${feriado}</div>`;
        eventos.slice(0, 3).forEach(ev => {
          const cls = ev.semestre ? 'semestre' : ev.status === 'confirmado' ? 'conf' : 'pend';
          const tag = ev.semestre ? '📅' : '';
          eventosHTML += `<div class="cal-event ${cls}" title="${ev.espaco} — ${ev.horas.join(', ')} — ${ev.nome}${ev.semestre ? ' (Semestral)' : ''}">${tag}${ev.icon} ${ev.horas[0]}</div>`;
        });
        if (eventos.length > 2) eventosHTML += `<div class="cal-event more">+${eventos.length - 2}</div>`;
        const classes = ['cal-day', isHoje ? 'today' : '', isPast ? 'past' : '', feriado ? 'feriado' : ''].filter(Boolean).join(' ');
        const clickable = !isPast;
        cells += `<div class="${classes}"${clickable ? ` onclick="verDia('${dateStr}')"` : ''} title="${feriado ? '🎉 ' + feriado : ''}">
      <div class="day-num">${d}</div>
      ${eventosHTML}
    </div>`;
      }
      // Completar grid
      const total = primeiroDia + diasNoMes;
      const resto = (7 - (total % 7)) % 7;
      for (let i = 1; i <= resto; i++) {
        cells += `<div class="cal-day other-month"><div class="day-num">${i}</div></div>`;
      }
      grid.innerHTML = cells;
    }

    function verDia(dateStr) {
      const eventos = reservas.filter(r => r.data === dateStr && r.status !== 'cancelado');
      if (eventos.length === 0) { showToast(`Nenhuma reserva em ${dateStr}.`, 'success'); return; }
      const lista = eventos.map(r => `• ${r.icon} ${r.espaco} — ${r.horas.join(' e ')} — ${r.nome} (${r.turma})`).join('\n');
      alert(`📅 Reservas em ${dateStr}:\n\n${lista}`);
    }

    /* ══════════════════════════
       PAINEL ADMIN
    ══════════════════════════ */
    let adminTabAtual = 'todas';

    function abrirAdmin() {
      if (!usuarioAtual || usuarioAtual.role !== 'admin') { showToast('Acesso negado.', 'error'); return; }
      document.getElementById('adminUserName').textContent = usuarioAtual.nome;
      renderAdmin();
      atualizarToggleApproval();
      document.getElementById('adminOverlay').classList.add('open');
    }
    function fecharAdmin() { document.getElementById('adminOverlay').classList.remove('open'); }

    function toggleApprovalMode() {
      modoAprovacaoManual = !modoAprovacaoManual;
      salvarModoAprovacao();
      atualizarToggleApproval();
      showToast(`Aprovação ${modoAprovacaoManual ? 'manual' : 'automática'} ativada.`, 'success');
    }
    function atualizarToggleApproval() {
      const toggle = document.getElementById('approvalToggle');
      const label = document.getElementById('approvalLabel');
      toggle.classList.toggle('on', modoAprovacaoManual);
      label.textContent = modoAprovacaoManual ? 'Manual (ativo)' : 'Automático';
    }

    function adminTab(tab) {
      adminTabAtual = tab;
      document.querySelectorAll('.admin-tab').forEach(b => {
        const txt = b.textContent;
        const match =
          (tab === 'todas' && txt.includes('Todas')) ||
          (tab === 'pendente' && txt.includes('Pendentes')) ||
          (tab === 'confirmado' && txt.includes('Confirmadas')) ||
          (tab === 'cancelado' && txt.includes('Canceladas')) ||
          (tab === 'historico' && txt.includes('Histórico')) ||
          (tab === 'semestre' && txt.includes('Semestrais')) ||
          (tab === 'feedbacks' && txt.includes('Feedbacks')) ||
          (tab === 'relatorios' && txt.includes('Relatórios'));
        b.classList.toggle('active', match);
      });
      if (tab === 'feedbacks') renderAdminFeedbacks();
      else if (tab === 'semestre') renderAdminSemestre();
      else if (tab === 'relatorios') renderAdminRelatorio();
      else renderAdminTable();
    }

    /* ─── Helper: reserva expirou? ─── */
    function reservaExpirou(r) {
      if (r.status !== 'confirmado') return false;
      try {
        const [d, m, a] = r.data.split('/');
        const ultimaHora = r.horas[r.horas.length - 1];
        const [hh, mm] = ultimaHora.split(':').map(Number);
        // Término = hora do último slot + 50 min
        const termino = new Date(Number(a), Number(m) - 1, Number(d), hh, mm + 50, 0);
        return new Date() > termino;
      } catch (e) { return false; }
    }

    function renderAdmin() {
      const total = reservas.length;
      const ativas = reservas.filter(r => r.status !== 'cancelado' && !reservaExpirou(r)).length;
      const pendentes = reservas.filter(r => r.status === 'pendente').length;
      const canceladas = reservas.filter(r => r.status === 'cancelado').length;
      const historico = reservas.filter(r => reservaExpirou(r)).length;
      const totalFeedbacks = reservas.filter(r => r.feedbackNota).length;
      document.getElementById('adminStats').innerHTML = `
    <div class="admin-stat"><span class="as-num">${total}</span><span class="as-label">Total de reservas</span></div>
    <div class="admin-stat"><span class="as-num">${ativas}</span><span class="as-label">Ativas</span></div>
    <div class="admin-stat warn"><span class="as-num">${pendentes}</span><span class="as-label">Pendentes</span></div>
    <div class="admin-stat"><span class="as-num">${canceladas}</span><span class="as-label">Canceladas</span></div>
    <div class="admin-stat"><span class="as-num" style="color:var(--text-muted);">${historico}</span><span class="as-label">No histórico</span></div>
    <div class="admin-stat"><span class="as-num" style="color:#f5a623;">${totalFeedbacks}</span><span class="as-label">Feedbacks</span></div>
  `;
      if (adminTabAtual === 'feedbacks') renderAdminFeedbacks();
      else renderAdminTable();
    }

    function renderAdminTable() {
      const agora = new Date();

      // "todas" e abas de status excluem o histórico (reservas expiradas)
      // "historico" mostra apenas as expiradas
      let filtradas;
      if (adminTabAtual === 'historico') {
        filtradas = reservas.filter(r => reservaExpirou(r));
      } else if (adminTabAtual === 'todas') {
        filtradas = reservas.filter(r => !reservaExpirou(r));
      } else {
        filtradas = reservas.filter(r => r.status === adminTabAtual && !reservaExpirou(r));
      }

      if (filtradas.length === 0) {
        document.getElementById('adminTableWrap').innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted);">${adminTabAtual === 'historico' ? 'Nenhuma reserva no histórico ainda.' : 'Nenhuma reserva encontrada.'}</div>`;
        return;
      }
      const rows = filtradas.map(r => {
        const expirou = reservaExpirou(r);
        const statusBadge = expirou
          ? `<span class="badge-hist">📁 Concluída</span>`
          : r.status === 'confirmado' ? `<span class="badge-conf">Confirmada</span>`
            : r.status === 'pendente' ? `<span class="badge-pend">Pendente</span>`
              : `<span class="badge-canc">Cancelada</span>`;
        const acoes = (!expirou && r.status === 'pendente')
          ? `<button class="btn-approve" onclick="aprovarReserva(${r.id})">Aprovar</button><button class="btn-reject" onclick="rejeitarReserva(${r.id})">Rejeitar</button>`
          : '—';
        const metaCancel = r.cancelMotivo ? `<br><small style="color:var(--text-muted);">Motivo: ${r.cancelMotivo} (${r.canceladoPor})</small>` : '';
        const metaEdit = r.editadoPor ? `<br><small style="color:var(--text-muted);">Editado: ${r.editadoPor}</small>` : '';
        const feedbackCol = r.feedbackNota
          ? `${'⭐'.repeat(r.feedbackNota)}<br><small style="color:var(--text-muted);font-style:italic;">${r.feedbackTexto || ''}</small>`
          : '<span style="color:var(--text-muted);font-size:.75rem;">Sem feedback</span>';
        return `<tr>
      <td>${r.icon} <strong>${r.espaco}</strong></td>
      <td>${r.data}</td>
      <td>${r.horas.join(' + ')}</td>
      <td>${r.nome}<br><small style="color:var(--text-muted);">${r.email}</small></td>
      <td>${r.turma}</td>
      <td>${statusBadge}${metaCancel}${metaEdit}</td>
      <td>${feedbackCol}</td>
      <td>${acoes}</td>
    </tr>`;
      }).join('');
      document.getElementById('adminTableWrap').innerHTML = `
    <div style="overflow-x:auto;">
    <table class="admin-table">
      <thead><tr>
        <th>Espaço</th><th>Data</th><th>Horário</th><th>Professor</th><th>Turma</th><th>Status</th><th>Feedback</th><th>Ações</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  `;
    }

    /* ─── ADMIN FEEDBACKS ─── */
    function renderAdminFeedbacks() {
      const comFeedback = reservas.filter(r => r.feedbackNota);
      const wrap = document.getElementById('adminTableWrap');

      if (comFeedback.length === 0) {
        wrap.innerHTML = `<div style="text-align:center;padding:60px 0;color:var(--text-muted);">
          <div style="font-size:2.5rem;margin-bottom:12px;">⭐</div>
          <strong style="font-size:1rem;">Nenhum feedback registrado ainda.</strong>
          <p style="font-size:.85rem;margin-top:6px;">Os feedbacks aparecerão aqui após os professores avaliarem suas aulas.</p>
        </div>`;
        return;
      }

      // Stats resumo
      const media = comFeedback.reduce((s, r) => s + r.feedbackNota, 0) / comFeedback.length;
      const dist = [1, 2, 3, 4, 5].map(n => ({ nota: n, qtd: comFeedback.filter(r => r.feedbackNota === n).length }));
      const statsHTML = `
        <div class="feedback-stats-bar">
          <div class="feedback-stat">
            <span class="fs-num">${media.toFixed(1)}</span>
            <span class="fs-label">Média geral ⭐</span>
          </div>
          <div class="feedback-stat">
            <span class="fs-num">${comFeedback.length}</span>
            <span class="fs-label">Total de feedbacks</span>
          </div>
          ${dist.map(d => `<div class="feedback-stat">
            <span class="fs-num" style="font-size:1.2rem;">${'⭐'.repeat(d.nota)}</span>
            <span class="fs-label">${d.qtd} avaliação${d.qtd !== 1 ? 'ões' : ''}</span>
          </div>`).join('')}
        </div>`;

      // Cards de feedback, mais recentes primeiro
      const ordenados = [...comFeedback].sort((a, b) => (b.feedbackEm || '').localeCompare(a.feedbackEm || ''));
      const cardsHTML = ordenados.map(r => `
        <div class="feedback-card">
          <div class="feedback-card-header">
            <div class="feedback-card-space">${r.icon} ${r.espaco}</div>
            <div class="feedback-stars">${'⭐'.repeat(r.feedbackNota)}</div>
          </div>
          <div class="feedback-card-meta">
            👤 <strong>${r.nome}</strong> &nbsp;·&nbsp; 📅 ${r.data} às ${r.horas[0]}
            ${r.feedbackEm ? `&nbsp;·&nbsp; 🕐 ${r.feedbackEm}` : ''}
          </div>
          ${r.feedbackTexto ? `<div class="feedback-card-text">"${r.feedbackTexto}"</div>` : `<div style="font-size:.78rem;color:var(--text-muted);font-style:italic;">Sem comentário escrito.</div>`}
        </div>`).join('');

      wrap.innerHTML = `
        <div class="admin-section-title" style="margin-top:8px;">⭐ Feedbacks das aulas</div>
        ${statsHTML}
        <div class="feedback-cards-grid">${cardsHTML}</div>`;
    }

    function aprovarReserva(id) {
      const r = reservas.find(r => r.id === id); if (!r) return;
      r.status = 'confirmado';
      r.editadoPor = usuarioAtual.nome; r.editadoEm = timestampBR();
      salvarReservas();
      agendarLembrete(r);
      renderAdmin();
      renderReservas();
      renderCalendario();
      showToast('Reserva aprovada!', 'success');
    }
    function rejeitarReserva(id) {
      const motivo = prompt('Informe o motivo da rejeição:');
      if (motivo === null) return;
      const r = reservas.find(r => r.id === id); if (!r) return;
      r.status = 'cancelado';
      r.cancelMotivo = motivo || 'Rejeitado pelo administrador';
      r.canceladoPor = usuarioAtual.nome; r.canceladoEm = timestampBR();
      salvarReservas();
      renderAdmin();
      renderReservas();
      renderCalendario();
      showToast('Reserva rejeitada.', 'success');
    }


    /* ══════════════════════════════════════
       AGENDAMENTO POR SEMESTRE
    ══════════════════════════════════════ */
    let smSelectedTimes = [];

    function abrirSemesterModal() {
      if (!usuarioAtual) { showToast('Faça login para agendar por semestre.', 'error'); return; }
      const hoje = new Date().toISOString().split('T')[0];
      document.getElementById('smDataInicio').min = hoje;
      document.getElementById('smDataFim').min = hoje;
      document.getElementById('smDataInicio').value = hoje;
      // Fim padrão: 6 meses à frente
      const fim = new Date(); fim.setMonth(fim.getMonth() + 6);
      document.getElementById('smDataFim').value = fim.toISOString().split('T')[0];
      smSelectedTimes = [];
      popularSmSlots();
      document.querySelectorAll('.dia-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('smPreview').textContent = 'Preencha os campos acima para ver a prévia.';
      document.getElementById('smSlotsHint').textContent = 'Selecione 1 ou 2 horários';
      document.getElementById('smEspaco').value = '';
      document.getElementById('smTurma').value = '';
      document.getElementById('semesterModalOverlay').classList.add('open');
    }

    function fecharSemesterModal() {
      document.getElementById('semesterModalOverlay').classList.remove('open');
    }
    // Direct listener - script runs at end of body
    (function() {
      const ov = document.getElementById('semesterModalOverlay');
      if (ov) ov.addEventListener('click', e => { if (e.target === e.currentTarget) fecharSemesterModal(); });
    })();

    function popularSmSlots() {
      const grid = document.getElementById('smSlotsGrid');
      if (!grid) return;
      grid.innerHTML = TODOS_HORARIOS.map(h => {
        if (HORARIOS_INTERVALO.has(h)) return `<div class="edit-slot intervalo">${h}</div>`;
        const isSel = smSelectedTimes.includes(h);
        return `<div class="edit-slot ${isSel ? 'selected' : ''}" data-time="${h}" onclick="toggleSmSlot(this)">${h}</div>`;
      }).join('');
    }

    function toggleSmSlot(el) {
      const h = el.dataset.time;
      if (smSelectedTimes.includes(h)) {
        smSelectedTimes = smSelectedTimes.filter(t => t !== h);
        el.classList.remove('selected');
      } else {
        smSelectedTimes.push(h); smSelectedTimes.sort();
        el.classList.add('selected');
      }
      const hint = document.getElementById('smSlotsHint');
      if (smSelectedTimes.length === 0) hint.textContent = 'Nenhum horário selecionado';
      else hint.textContent = `✅ ${smSelectedTimes.length} horário(s): ${smSelectedTimes.join(', ')}`;
      atualizarSmPreview();
    }

    // Delegated event listener for dia-btn (they're in a modal)
    document.addEventListener('click', e => {
      if (e.target.classList.contains('dia-btn')) {
        e.target.classList.toggle('active');
        atualizarSmPreview();
      }
    });

    function getDiasAtivos() {
      return Array.from(document.querySelectorAll('.dia-btn.active')).map(b => parseInt(b.dataset.dia));
    }

    function gerarDatasAulas(inicio, fim, diasSemana) {
      const datas = [];
      const cur = new Date(inicio + 'T12:00:00');
      const end = new Date(fim + 'T12:00:00');
      while (cur <= end) {
        if (diasSemana.includes(cur.getDay())) {
          datas.push(`${String(cur.getDate()).padStart(2,'0')}/${String(cur.getMonth()+1).padStart(2,'0')}/${cur.getFullYear()}`);
        }
        cur.setDate(cur.getDate() + 1);
      }
      return datas;
    }

    function atualizarSmPreview() {
      const espaco = document.getElementById('smEspaco').value;
      const inicio = document.getElementById('smDataInicio').value;
      const fim = document.getElementById('smDataFim').value;
      const dias = getDiasAtivos();
      const NOMES_DIAS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
      const preview = document.getElementById('smPreview');
      if (!espaco || !inicio || !fim || dias.length === 0 || smSelectedTimes.length === 0) {
        preview.textContent = 'Preencha todos os campos para ver a prévia.';
        return;
      }
      if (fim < inicio) { preview.textContent = '⚠️ A data de fim deve ser após o início.'; return; }
      const datas = gerarDatasAulas(inicio, fim, dias);
      const diasStr = dias.map(d => NOMES_DIAS[d]).join(', ');
      const horasStr = smSelectedTimes.length <= 2 ? smSelectedTimes.join(' e ') : smSelectedTimes.slice(0,-1).join(', ') + ' e ' + smSelectedTimes[smSelectedTimes.length-1];
      preview.innerHTML = `📚 <strong>${datas.length} aulas</strong> serão agendadas em ${espaco}<br>
        📆 Período: ${isoParaBR(inicio)} a ${isoParaBR(fim)}<br>
        📅 Dias: ${diasStr} — ⏰ ${horasStr}${datas.length > 0 ? `<br>📌 Primeira: ${datas[0]} · Última: ${datas[datas.length-1]}` : ''}`;
    }

    // Delegated input listeners for semester modal fields
    ['smEspaco','smDataInicio','smDataFim'].forEach(id => {
      document.addEventListener('change', e => {
        if (e.target && e.target.id === id) atualizarSmPreview();
      });
      document.addEventListener('input', e => {
        if (e.target && e.target.id === id) atualizarSmPreview();
      });
    });

    function confirmarAgendamentoSemestre() {
      const espaco = document.getElementById('smEspaco').value;
      const turma = document.getElementById('smTurma').value.trim();
      const inicio = document.getElementById('smDataInicio').value;
      const fim = document.getElementById('smDataFim').value;
      const dias = getDiasAtivos();

      if (!espaco) { showToast('Selecione o espaço.', 'error'); return; }
      if (!turma) { showToast('Informe a turma/disciplina.', 'error'); return; }
      if (!inicio || !fim) { showToast('Informe as datas de início e fim.', 'error'); return; }
      if (fim < inicio) { showToast('A data de fim deve ser após o início.', 'error'); return; }
      if (dias.length === 0) { showToast('Selecione pelo menos um dia da semana.', 'error'); return; }
      if (smSelectedTimes.length === 0) { showToast('Selecione pelo menos um horário.', 'error'); return; }

      const datas = gerarDatasAulas(inicio, fim, dias);
      if (datas.length === 0) { showToast('Nenhuma aula encontrada no período informado.', 'error'); return; }
      if (datas.length > 60) {
        if (!confirm(`Serão criadas ${datas.length} reservas. Deseja continuar?`)) return;
      }

      // Verificar conflitos antes de criar
      const conflitos = [];
      datas.forEach(dataBR => {
        const occ = horariosReservados(espaco, dataBR);
        smSelectedTimes.forEach(h => { if (occ.has(h)) conflitos.push(`${dataBR} – ${h}`); });
      });
      if (conflitos.length > 0) {
        const msg = conflitos.length <= 3 ? conflitos.join(', ') : `${conflitos.length} datas com conflito`;
        if (!confirm(`Atenção: ${msg} já estão ocupados e serão pulados. Continuar?`)) return;
      }

      const statusNovo = modoAprovacaoManual ? 'pendente' : 'confirmado';
      let criadas = 0;
      const grupoId = `sem_${Date.now()}`;

      datas.forEach(dataBR => {
        const occ = horariosReservados(espaco, dataBR);
        const horasLivres = smSelectedTimes.filter(h => !occ.has(h));
        if (horasLivres.length === 0) return;
        const nova = {
          id: Date.now() + Math.random(),
          espaco, data: dataBR,
          horas: [...horasLivres], hora: horasLivres[0],
          turma, nome: usuarioAtual.nome, email: usuarioAtual.email,
          status: statusNovo,
          icon: iconMap[espaco] || '📅', tipo: tipoMap[espaco] || 'g',
          criadoEm: timestampBR(), criadoPor: usuarioAtual.nome,
          semestre: true, grupoSemestre: grupoId
        };
        reservas.unshift(nova);
        criadas++;
        if (nova.status === 'confirmado') agendarLembrete(nova);
      });

      salvarReservas();
      fecharSemesterModal();
      renderReservas();
      atualizarSlots();
      atualizarStatusEspacos();
      atualizarHeroCards();
      renderCalendario();
      showToast(`✅ ${criadas} aulas agendadas com sucesso!`, 'success');
    }

    /* ══════════════════════════════════════
       HISTÓRICO — AUTO-OCULTAR 12H + FILTROS
    ══════════════════════════════════════ */
    let historicoFiltro = 30; // dias padrão

    function setHistoricoFiltro(dias) {
      historicoFiltro = dias;
      renderReservas();
    }

    function reservaExpiradaHa12h(r) {
      if (r.status !== 'confirmado') return false;
      try {
        const [d, m, a] = r.data.split('/');
        const ultimaHora = r.horas[r.horas.length - 1];
        const [hh, mm] = ultimaHora.split(':').map(Number);
        const termino = new Date(Number(a), Number(m)-1, Number(d), hh, mm + 50, 0);
        const diff = (new Date() - termino) / (1000 * 60 * 60);
        return diff > 12;
      } catch(e) { return false; }
    }

    function reservaDentroFiltroHistorico(r) {
      if (historicoFiltro === 0) return true; // arquivado — não mostrar
      try {
        const [d, m, a] = r.data.split('/');
        const data = new Date(Number(a), Number(m)-1, Number(d));
        const limiteMs = Date.now() - (historicoFiltro * 24 * 60 * 60 * 1000);
        return data.getTime() >= limiteMs;
      } catch(e) { return true; }
    }

    /* ══════════════════════════════════════
       CALENDÁRIO — DIA MODAL (novo)
    ══════════════════════════════════════ */
    let diaModalDataAtual = null;

    function verDia(dateStr) {
      diaModalDataAtual = dateStr;
      const eventos = reservas.filter(r => r.data === dateStr && r.status !== 'cancelado');
      document.getElementById('diaModalTitulo').innerHTML = `📅 ${dateStr}`;
      const content = document.getElementById('diaModalContent');
      if (eventos.length === 0) {
        content.innerHTML = `<div class="dia-nenhum">Nenhuma reserva neste dia.<br><small>Clique em "Agendar neste dia" para reservar.</small></div>`;
      } else {
        content.innerHTML = eventos.map(ev => {
          const horaFim = calcFim(ev.horas[0], ev.horas.length);
          const isSemestre = ev.semestre ? `<span class="semestre-badge">📅 Semestral</span>` : '';
          const statusColor = ev.status === 'confirmado' ? 'var(--green)' : 'var(--orange)';
          return `<div class="dia-evento-item">
            <div class="dia-evento-icon">${ev.icon}</div>
            <div class="dia-evento-info">
              <div class="dia-evento-espaco">${ev.espaco}${isSemestre}</div>
              <div class="dia-evento-detalhe">
                ⏰ ${ev.horas.join(' e ')} → ${horaFim}<br>
                👤 ${ev.nome} · ${ev.turma}<br>
                <span style="color:${statusColor};font-weight:600;font-size:.75rem;">${ev.status === 'confirmado' ? '✅ Confirmado' : '⏳ Pendente'}</span>
              </div>
            </div>
          </div>`;
        }).join('');
      }
      document.getElementById('diaModalOverlay').classList.add('open');
    }

    function fecharDiaModal() {
      document.getElementById('diaModalOverlay').classList.remove('open');
    }
    (function() {
      const ov2 = document.getElementById('diaModalOverlay');
      if (ov2) ov2.addEventListener('click', e => { if (e.target === e.currentTarget) fecharDiaModal(); });
    })();

    /* ══════════════════════════════════════
       EXPORTAÇÃO DE RELATÓRIOS (PDF / Excel)
    ══════════════════════════════════════ */
    function exportarExcel(dados, nomeArquivo) {
      const cabecalhos = ['Espaço','Data','Horários','Professor','E-mail','Turma','Status','Semestral','Feedback'];
      const linhas = dados.map(r => [
        r.espaco, r.data, r.horas.join(', '), r.nome, r.email, r.turma,
        r.status === 'confirmado' ? 'Confirmado' : r.status === 'pendente' ? 'Pendente' : 'Cancelado',
        r.semestre ? 'Sim' : 'Não',
        r.feedbackNota ? `${r.feedbackNota} estrelas${r.feedbackTexto ? ' — ' + r.feedbackTexto : ''}` : 'Sem feedback'
      ]);
      const csvContent = [cabecalhos, ...linhas]
        .map(row => row.map(cel => `"${String(cel || '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = nomeArquivo + '.csv';
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
      showToast('📊 Relatório exportado (.csv / Excel)!', 'success');
    }

    function exportarPDF(dados, titulo) {
      const printWin = window.open('', '_blank', 'width=900,height=700');
      if (!printWin) { showToast('Habilite pop-ups para exportar PDF.', 'error'); return; }
      const rows = dados.map(r => `
        <tr>
          <td>${r.icon || ''} ${r.espaco}</td>
          <td>${r.data}</td>
          <td>${r.horas.join(' + ')}</td>
          <td>${r.nome}<br><small>${r.email}</small></td>
          <td>${r.turma}</td>
          <td class="status-${r.status}">${r.status === 'confirmado' ? '✅ Confirmado' : r.status === 'pendente' ? '⏳ Pendente' : '❌ Cancelado'}</td>
          <td>${r.semestre ? '📅 Sim' : '—'}</td>
          <td>${r.feedbackNota ? '⭐'.repeat(r.feedbackNota) : '—'}</td>
        </tr>`).join('');
      printWin.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
        <title>${titulo}</title>
        <style>
          body{font-family:Arial,sans-serif;font-size:11px;padding:20px;color:#111;}
          h1{font-size:18px;color:#1A7A4A;margin-bottom:4px;}
          .meta{font-size:10px;color:#666;margin-bottom:16px;}
          table{width:100%;border-collapse:collapse;}
          th{background:#1A7A4A;color:#fff;padding:8px 10px;text-align:left;font-size:10px;}
          td{padding:7px 10px;border-bottom:1px solid #ddd;font-size:10px;}
          tr:nth-child(even) td{background:#f7f8f5;}
          .status-confirmado{color:#1A7A4A;font-weight:700;}
          .status-pendente{color:#F56B1E;font-weight:700;}
          .status-cancelado{color:#c00;font-weight:700;}
          .footer{margin-top:20px;font-size:9px;color:#aaa;text-align:center;}
        </style></head><body>
        <h1>🎓 ${titulo}</h1>
        <div class="meta">Escola Antônio Mota Filho — Gerado em ${new Date().toLocaleString('pt-BR')} — Total: ${dados.length} registros</div>
        <table>
          <thead><tr><th>Espaço</th><th>Data</th><th>Horários</th><th>Professor</th><th>Turma</th><th>Status</th><th>Semestral</th><th>Feedback</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="footer">Sistema AMF — Agendamento de Espaços Escolares</div>
        <script>window.onload=function(){window.print();}<\/script>
        </body></html>`);
      printWin.document.close();
    }

    function exportarRelatorio(formato) {
      const filtroEspaco = document.getElementById('relFiltroEspaco')?.value || 'todos';
      const filtroStatus = document.getElementById('relFiltroStatus')?.value || 'todos';
      const filtroPeriodo = document.getElementById('relFiltroPeriodo')?.value || '0';
      let dados = [...reservas];
      if (filtroEspaco !== 'todos') dados = dados.filter(r => r.espaco === filtroEspaco);
      if (filtroStatus !== 'todos') dados = dados.filter(r => r.status === filtroStatus);
      if (filtroPeriodo !== '0') {
        const dias = parseInt(filtroPeriodo);
        const limite = Date.now() - dias * 24 * 60 * 60 * 1000;
        dados = dados.filter(r => {
          try {
            const [d, m, a] = r.data.split('/');
            return new Date(Number(a), Number(m)-1, Number(d)).getTime() >= limite;
          } catch(e) { return true; }
        });
      }
      dados.sort((a, b) => b.data.split('/').reverse().join('').localeCompare(a.data.split('/').reverse().join('')));
      if (dados.length === 0) { showToast('Nenhum dado para exportar com os filtros selecionados.', 'error'); return; }
      const titulo = `Relatório AMF — ${dados.length} registros`;
      if (formato === 'excel') exportarExcel(dados, 'Relatorio_AMF');
      else exportarPDF(dados, titulo);
    }

    /* ══════════════════════════════════════
       ADMIN — ABAS SEMESTRE E RELATÓRIO
    ══════════════════════════════════════ */
    function renderAdminSemestre() {
      const wrap = document.getElementById('adminTableWrap');
      const grupos = {};
      reservas.filter(r => r.semestre && r.grupoSemestre).forEach(r => {
        if (!grupos[r.grupoSemestre]) grupos[r.grupoSemestre] = [];
        grupos[r.grupoSemestre].push(r);
      });
      const keys = Object.keys(grupos);
      if (keys.length === 0) {
        wrap.innerHTML = `<div style="text-align:center;padding:60px 0;color:var(--text-muted);">
          <div style="font-size:2.5rem;margin-bottom:12px;">📅</div>
          <strong>Nenhum agendamento semestral ainda.</strong>
          <p style="font-size:.85rem;margin-top:8px;">Use o botão "Agendar por Semestre" no formulário para criar reservas recorrentes.</p>
        </div>`;
        return;
      }
      const cards = keys.map(k => {
        const grupo = grupos[k];
        grupo.sort((a, b) => a.data.split('/').reverse().join('').localeCompare(b.data.split('/').reverse().join('')));
        const primeira = grupo[0], ultima = grupo[grupo.length-1];
        const espaco = primeira.espaco, turma = primeira.turma, prof = primeira.nome;
        const ativas = grupo.filter(r => r.status !== 'cancelado').length;
        return `<div class="semestre-card">
          <div class="semestre-card-header">
            <div class="semestre-card-title">${primeira.icon} ${espaco}</div>
            <span class="semestre-badge">📅 ${grupo.length} aulas</span>
          </div>
          <div class="semestre-card-meta">
            👤 ${prof} · ${turma}<br>
            📆 ${primeira.data} → ${ultima.data}<br>
            ✅ ${ativas} ativas · ${grupo.length - ativas} canceladas
          </div>
          <div class="semestre-card-actions">
            <button class="btn-del-semestre" onclick="cancelarGrupoSemestre('${k}')">🗑️ Cancelar grupo</button>
          </div>
        </div>`;
      }).join('');
      wrap.innerHTML = `<div style="margin-bottom:12px;font-size:.85rem;color:var(--text-muted);">${keys.length} grupo(s) de reservas semestrais</div>
        <div class="semestre-reservas-grid">${cards}</div>`;
    }

    function cancelarGrupoSemestre(grupoId) {
      if (!confirm('Cancelar todas as aulas futuras deste grupo semestral?')) return;
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      let canceladas = 0;
      reservas.forEach(r => {
        if (r.grupoSemestre !== grupoId || r.status === 'cancelado') return;
        try {
          const [d, m, a] = r.data.split('/');
          const dataR = new Date(Number(a), Number(m)-1, Number(d));
          if (dataR >= hoje) {
            r.status = 'cancelado';
            r.cancelMotivo = 'Grupo semestral cancelado pelo administrador';
            r.canceladoPor = usuarioAtual.nome;
            r.canceladoEm = timestampBR();
            canceladas++;
          }
        } catch(e) {}
      });
      salvarReservas();
      renderAdmin();
      renderReservas();
      renderCalendario();
      showToast(`${canceladas} aulas futuras canceladas.`, 'success');
    }

    function renderAdminRelatorio() {
      const wrap = document.getElementById('adminTableWrap');
      wrap.innerHTML = `
        <div class="relatorio-section">
          <div class="relatorio-header">
            <h3>📊 Relatório de Agendamentos</h3>
            <div class="relatorio-btns">
              <button class="btn-export excel" onclick="exportarRelatorio('excel')">📊 Exportar Excel (.csv)</button>
              <button class="btn-export pdf" onclick="exportarRelatorio('pdf')">🖨️ Exportar PDF</button>
            </div>
          </div>
          <div class="relatorio-filtros">
            <select id="relFiltroEspaco">
              <option value="todos">Todos os espaços</option>
              <option>Lab. Línguas</option>
              <option>Lab. Informática</option>
              <option>Auditório</option>
            </select>
            <select id="relFiltroStatus">
              <option value="todos">Todos os status</option>
              <option value="confirmado">Confirmados</option>
              <option value="pendente">Pendentes</option>
              <option value="cancelado">Cancelados</option>
            </select>
            <select id="relFiltroPeriodo">
              <option value="0">Todo o período</option>
              <option value="7">Últimos 7 dias</option>
              <option value="15">Últimos 15 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
            </select>
          </div>
          <p style="font-size:.82rem;color:var(--text-muted);">
            Selecione os filtros acima e clique em <strong>Exportar</strong> para gerar o relatório. Total no sistema: <strong>${reservas.length}</strong> registros.
          </p>
          <div style="margin-top:20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px;">
            ${[
              {label:'Total de reservas', val: reservas.length, color: 'var(--green)'},
              {label:'Confirmadas', val: reservas.filter(r=>r.status==='confirmado').length, color: 'var(--green)'},
              {label:'Pendentes', val: reservas.filter(r=>r.status==='pendente').length, color: 'var(--orange)'},
              {label:'Canceladas', val: reservas.filter(r=>r.status==='cancelado').length, color: '#dc3545'},
              {label:'Semestrais', val: reservas.filter(r=>r.semestre).length, color: 'var(--green)'},
              {label:'Com feedback', val: reservas.filter(r=>r.feedbackNota).length, color: '#f5a623'},
            ].map(s => `<div class="admin-stat"><span class="as-num" style="color:${s.color}">${s.val}</span><span class="as-label">${s.label}</span></div>`).join('')}
          </div>
        </div>`;
    }




    /* ─── SUPORTE FORM ─── */
    document.getElementById('supportForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const nome = document.getElementById('supportNome').value.trim();
      const email = document.getElementById('supportEmail').value.trim();
      const msg = document.getElementById('supportMsg').value.trim();
      const key = document.getElementById('supportAccessKey').value;
      if (!nome || !email || !msg) { showToast('Preencha todos os campos.', 'error'); return; }
      const btn = document.getElementById('supportBtn');
      btn.textContent = 'Enviando...'; btn.disabled = true;
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ access_key: key, subject: '[AMF Suporte] Nova mensagem do site', from_name: 'Sistema AMF — Suporte', name: nome, email, message: msg, replyto: email })
        });
        const data = await res.json();
        if (data.success) {
          document.querySelector('.contact-card').innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:32px;text-align:center;"><div style="font-size:2.8rem;">✅</div><strong style="font-family:var(--font-h);font-size:1.2rem;color:var(--text-main);">Mensagem enviada!</strong><p style="color:var(--text-sub);font-size:.9rem;line-height:1.6;">Obrigado, <strong>${nome}</strong>! Retornaremos em até 24h.</p><button onclick="location.reload()" style="background:var(--green);color:#fff;border:none;border-radius:99px;padding:10px 28px;cursor:pointer;font-family:var(--font-b);font-weight:600;margin-top:4px;">Enviar outra</button></div>`;
          showToast('✅ Mensagem enviada!', 'success');
        } else { throw new Error(data.message); }
      } catch (err) { showToast('Erro ao enviar. Verifique sua conexão.', 'error'); btn.textContent = 'Enviar mensagem'; btn.disabled = false; }
    });

    /* ─── FAQ ─── */
    document.querySelectorAll('.faq-q').forEach(q => {
      q.addEventListener('click', function () {
        const item = this.parentElement;
        const isOpen = item.classList.contains('open');
        document.querySelectorAll('.faq-item').forEach(i => { i.classList.remove('open'); i.querySelector('.faq-q').setAttribute('aria-expanded', 'false'); i.querySelector('.faq-a').setAttribute('aria-hidden', 'true'); });
        if (!isOpen) { item.classList.add('open'); this.setAttribute('aria-expanded', 'true'); item.querySelector('.faq-a').setAttribute('aria-hidden', 'false'); }
      });
      q.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); q.click(); } });
    });

    /* ─── SMOOTH SCROLL ─── */
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', function (e) {
        const target = document.querySelector(this.getAttribute('href')); if (!target) return;
        e.preventDefault();
        window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
      });
    });

    /* ─── ESQUECEU SENHA ─── */
    function abrirEsqueciSenha() {
      document.getElementById('esqueciEmail').value = document.getElementById('loginEmail').value || '';
      document.getElementById('esqueciPasso1').style.display = '';
      document.getElementById('esqueciPasso2').style.display = 'none';
      document.getElementById('esqueciError1').classList.remove('show');
      document.getElementById('esqueciError2').classList.remove('show');
      document.getElementById('esqueciOverlay').style.display = 'flex';
    }
    function fecharEsqueciSenha() {
      document.getElementById('esqueciOverlay').style.display = 'none';
    }
    function verificarEmailEsqueci() {
      const email = document.getElementById('esqueciEmail').value.trim().toLowerCase();
      const err = document.getElementById('esqueciError1');
      err.classList.remove('show');
      if (!email) { err.textContent = 'Digite seu e-mail.'; err.classList.add('show'); return; }
      if (email === ADMIN_EMAIL) { err.textContent = 'A senha do administrador não pode ser redefinida aqui.'; err.classList.add('show'); return; }
      if (!usuariosCadastrados[email]) { err.textContent = 'E-mail não encontrado. Verifique ou crie uma conta.'; err.classList.add('show'); return; }
      // E-mail encontrado
      document.getElementById('esqueciPasso1').style.display = 'none';
      document.getElementById('esqueciPasso2').style.display = '';
      document.getElementById('esqueciNovaSenha').value = '';
      document.getElementById('esqueciNovaSenha2').value = '';
    }
    function redefinirSenha() {
      const email = document.getElementById('esqueciEmail').value.trim().toLowerCase();
      const nova = document.getElementById('esqueciNovaSenha').value;
      const nova2 = document.getElementById('esqueciNovaSenha2').value;
      const err = document.getElementById('esqueciError2');
      err.classList.remove('show');
      if (nova.length < 4) { err.textContent = 'A senha deve ter pelo menos 4 caracteres.'; err.classList.add('show'); return; }
      if (nova !== nova2) { err.textContent = 'As senhas não coincidem.'; err.classList.add('show'); return; }
      usuariosCadastrados[email].senha = nova;
      salvarUsuariosCadastrados();
      // Se for o usuário logado, atualizar sessão
      if (usuarioAtual && usuarioAtual.email === email) {
        usuarioAtual.senha = nova;
        if (localStorage.getItem('amf_sessao')) localStorage.setItem('amf_sessao', JSON.stringify(usuarioAtual));
      }
      fecharEsqueciSenha();
      showToast('Senha redefinida com sucesso! Faça login com a nova senha.', 'success');
    }

    /* ─── JUSTIFICAR FALTA ─── */
    let faltaReservaId = null;
    function abrirFaltaModal(id) {
      faltaReservaId = id;
      document.getElementById('faltaReason').value = '';
      document.getElementById('faltaModalOverlay').classList.add('open');
    }
    function fecharFaltaModal() {
      document.getElementById('faltaModalOverlay').classList.remove('open');
      faltaReservaId = null;
    }
    function confirmarFalta() {
      const motivo = document.getElementById('faltaReason').value.trim();
      if (!motivo) { showToast('Informe a justificativa da falta.', 'error'); return; }
      const r = reservas.find(r => r.id === faltaReservaId);
      if (r) {
        r.faltaJustificativa = motivo;
        r.faltaRegistradaEm = timestampBR();
        r.faltaRegistradaPor = usuarioAtual ? usuarioAtual.nome : 'Usuário';
        salvarReservas();
        fecharFaltaModal();
        renderReservas();
        showToast('Justificativa de falta registrada com sucesso.', 'success');
      }
    }

    /* ─── EMAILJS CONFIG ─── */
    // Chaves EmailJS — substitua pelos seus dados em https://www.emailjs.com
    const EMAILJS_SERVICE_ID = 'service_b99f07t';   // ID do serviço (Gmail, Outlook etc.)
    const EMAILJS_TEMPLATE_ID = 'template_zfllrz8'; // ID do template
    const EMAILJS_PUBLIC_KEY = 'L5EZ7Zv7KcvXJpaD0';   // Chave pública da conta

    function inicializarEmailJS() {
      if (typeof emailjs !== 'undefined') {
        emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
      }
    }

    async function enviarEmailLembrete(reserva) {
      if (typeof emailjs === 'undefined') return;
      if (!reserva.email) return;

      const params = {
        to_name: reserva.nome,
        to_email: reserva.email,          // ← destinatário real
        espaco: reserva.espaco,
        data: reserva.data,
        horario: reserva.horas[0],
        hora_fim: calcFim(reserva.horas[0], reserva.horas.length),
        turma: reserva.turma || '—',
        reply_to: 'noreply@amf.edu.br',
      };

      try {
        await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params);
        console.log(`✅ Lembrete enviado para ${reserva.email}`);
      } catch (err) {
        console.warn('EmailJS erro:', err);
      }
    }

    /* ─── SISTEMA DE LEMBRETES (15 min antes) ─── */
    let lembreteTimers = {};
    function agendarLembrete(reserva) {
      const [d, m, a] = reserva.data.split('/');
      const [hh, mm] = reserva.horas[0].split(':').map(Number);
      const dataHoraReserva = new Date(Number(a), Number(m) - 1, Number(d), hh, mm, 0);
      const dataHoraLembrete = new Date(dataHoraReserva.getTime() - 15 * 60 * 1000);
      const agora = new Date();
      const msAteAviso = dataHoraLembrete.getTime() - agora.getTime();

      if (msAteAviso <= 0) return; // horário já passou

      if (lembreteTimers[reserva.id]) clearTimeout(lembreteTimers[reserva.id]);

      lembreteTimers[reserva.id] = setTimeout(async () => {
        // 1) Notificação nativa do browser
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('⏰ Lembrete de reserva — AMF', {
            body: `Sua reserva no ${reserva.espaco} começa em 15 minutos! (${reserva.horas[0]})`,
          });
        }

        // 2) Toast na tela (caso o usuário esteja online)
        showToast(`⏰ Lembrete: ${reserva.espaco} começa em 15 minutos!`, 'success');

        // 3) E-mail real para o endereço cadastrado
        await enviarEmailLembrete(reserva);
      }, msAteAviso);
    }

    function agendarTodosLembretes() {
      if (!usuarioAtual) return;
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      reservas.filter(r => r.status === 'confirmado' && (r.email === usuarioAtual.email || usuarioAtual.role === 'admin')).forEach(r => {
        try {
          const [d, m, a] = r.data.split('/');
          const dataR = new Date(Number(a), Number(m) - 1, Number(d));
          if (dataR >= hoje) agendarLembrete(r);
        } catch (e) { }
      });
    }

    // Pedir permissão de notificação
    function pedirPermissaoNotificacao() {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }

    /* ─── INIT ─── */
    renderReservas();
    renderCalendario();
    atualizarHeroCards();
    atualizarStatusEspacos();
    atualizarToggleApproval();
    pedirPermissaoNotificacao();
    inicializarEmailJS();
    agendarTodosLembretes();
