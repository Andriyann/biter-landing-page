'use strict';

const statusForm = document.querySelector('.tracking-form');
const ticketCode = statusForm.elements.code;
const checkButton = statusForm.querySelector('button');
const feedback = document.querySelector('.tracking-feedback');
const statusResult = document.querySelector('.tracking-result');
const statusTitle = document.getElementById('tracking-result-title');
const statusDescription = document.querySelector('.tracking-description');
const bench = document.querySelector('.tracking-bench');
const progress = document.querySelector('.tracking-progress');
const steps = document.querySelectorAll('.tracking-steps button');
const phaseDetail = document.getElementById('tracking-phase-detail');
const contactLink = document.querySelector('.tracking-help a');
const contactPrompt = document.querySelector('.tracking-help p');
const contactNumber = String(window.BITER_CONFIG?.whatsapp || '').replace(/\D/g, '');
const whatsappBase = /^[1-9]\d{7,14}$/.test(contactNumber) ? 'https://wa.me/' + contactNumber : '';

const statusCopy = {
  received: ['Diterima', 'Perangkat sudah diterima di BITER.', 'received'],
  working: ['Dikerjakan', 'Perangkat sedang ditangani oleh teknisi BITER.', 'working'],
  waiting_parts: ['Menunggu sparepart', 'Pengerjaan menunggu komponen yang dibutuhkan.', 'working'],
  finished: ['Selesai', 'Hubungi BITER untuk konfirmasi pengambilan perangkat.', 'finished'],
  ready: ['Siap diambil', 'Perangkat siap diambil di BITER.', 'finished'],
  collected: ['Sudah diambil', 'Pengambilan perangkat sudah tercatat.', 'finished'],
  cancelled: ['Dibatalkan', 'Servis dibatalkan. Hubungi BITER jika ada pertanyaan.'],
};
const phaseCopy = {
  received: 'BITER mencatat perangkat dan memberikan kode tiket.',
  working: 'Teknisi memeriksa perangkat, menyiapkan komponen, dan mengerjakan servis.',
  finished: 'BITER menyelesaikan pengerjaan dan mengatur pengambilan perangkat.',
};
const lookupErrors = {
  400: 'Periksa kode tiket pada nota.',
  404: 'Tiket tidak ditemukan. Periksa kembali kode pada nota atau hubungi BITER.',
  429: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.',
};
const unavailable = 'Status belum bisa diakses. Coba lagi atau hubungi BITER.';
let feedbackText = '';
let currentStatus = '';
let selectedPhase = '';
let matchedCode = '';

function renderStatus() {
  feedback.textContent = translate(feedbackText);
  bench.dataset.state = checkButton.disabled ? 'searching' : currentStatus;
  contactPrompt.textContent = translate(matchedCode && whatsappBase
    ? 'Butuh bantuan atau ingin menambahkan nomor WhatsApp?'
    : 'Butuh bantuan dengan tiketmu?');
  if (whatsappBase) {
    const message = translate('Halo BITER, saya ingin menanyakan tiket servis {code}. Jika nomor WhatsApp ini belum tercatat, mohon bantu tambahkan.');
    contactLink.href = matchedCode ? whatsappBase + '?text=' + encodeURIComponent(message.replace('{code}', () => matchedCode)) : whatsappBase;
    contactLink.target = '_blank';
    contactLink.rel = 'noopener noreferrer';
  }
  statusResult.hidden = !currentStatus;
  if (currentStatus) {
    const [title, description, phase] = statusCopy[currentStatus];
    statusTitle.textContent = translate(title);
    statusDescription.textContent = translate(description);
    progress.hidden = !phase;
    if (phase) {
      const selection = selectedPhase || phase;
      phaseDetail.textContent = translate(phaseCopy[selection]);
      for (const step of steps) {
        const isCurrent = step.dataset.phase === phase;
        step.setAttribute('aria-pressed', String(step.dataset.phase === selection));
        if (isCurrent) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      }
    }
  }
}

document.addEventListener('biter-language', renderStatus);
for (const step of steps) {
  step.addEventListener('click', () => {
    selectedPhase = step.dataset.phase;
    renderStatus();
  });
}
statusForm.addEventListener('input', () => {
  feedbackText = '';
  currentStatus = '';
  matchedCode = '';
  renderStatus();
});

checkButton.disabled = false;
renderStatus();
statusForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (checkButton.disabled) return;

  const code = ticketCode.value.trim();
  checkButton.disabled = ticketCode.readOnly = true;
  currentStatus = '';
  matchedCode = '';
  selectedPhase = '';
  feedbackText = 'Mencari status servis…';
  renderStatus();
  try {
    const response = await fetch('https://biter-dashboard.my.id/api/service-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ code }),
    });
    if (response.ok) {
      const { status } = await response.json();
      if (!Object.hasOwn(statusCopy, status)) throw new Error('Unknown status');
      currentStatus = status;
      matchedCode = code;
      feedbackText = '';
    } else {
      feedbackText = lookupErrors[response.status] || unavailable;
    }
  } catch {
    feedbackText = unavailable;
  } finally {
    checkButton.disabled = ticketCode.readOnly = false;
    renderStatus();
    if (currentStatus) statusResult.focus();
  }
});
