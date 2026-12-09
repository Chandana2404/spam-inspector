/* Spam Inspector app logic. Everything runs in the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var E = window.SpamEngine;
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  var SPAM_EX = "From: \"SBI Support\" <sbi.helpdesk2026@gmail.com>\nSubject: URGENT!!! Your account has been suspended\n\nDear Customer,\n\nYour account will be blocked within 24 hours. Update your KYC now: http://sbi-kyc-update.xyz/login\n\nShare your OTP to confirm. A small processing fee must be sent by UPI. Keep this strictly confidential.";
  var OK_EX = "From: Prof. Rao <rao@college.ac.in>\nSubject: Lab record submission\n\nHi Priya,\n\nThe lab record for this semester is due next Tuesday. Please bring the printed copy to the department office. The agenda for Monday's meeting is attached.\n\nRegards,\nProf. Rao";

  var LABEL = { spam: 'Spam', suspicious: 'Suspicious', ok: 'Not spam', none: 'No message yet' };
  var SUMMARY = {
    spam: 'Several strong spam signals. Do not click links, open attachments or reply.',
    suspicious: 'Some warning signs. Check the sender through a channel you already trust before acting.',
    ok: 'No strong spam signals. Still be careful with unexpected links.'
  };
  var ADVICE = {
    spam: ['Do not click any link or open any attachment.', 'Never share an OTP, PIN, password or card details. Real banks never ask for them.', 'Do not reply. Block the sender and mark it as spam.', 'If you already acted on it, change the password and call your bank. In India call 1930 or use cybercrime.gov.in.'],
    suspicious: ['Do not click links in the message. Open the company website or app yourself.', 'Check the sender address letter by letter.', 'If it mentions money or an account, call the official number printed on your card or on the real website.'],
    ok: ['Nothing alarming was found. Stay careful with unexpected links and attachments.', 'If something still feels wrong, trust that and verify with the sender directly.']
  };

  var state = { text: '', result: null, source: 'text' };

  /* ---------- theme ---------- */
  var root = document.documentElement;
  var savedTheme = store.get('si-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') root.setAttribute('data-theme', savedTheme);
  $('themeBtn').addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next); store.set('si-theme', next);
  });

  /* ---------- rendering ---------- */
  function li(parent, text, cls) { var el = document.createElement('li'); el.textContent = text; if (cls) el.className = cls; parent.appendChild(el); return el; }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function dangerousCombos(r) {
    var has = function (cat) { return r.signals.some(function (s) { return s.category === cat && s.points > 0; }); };
    var out = [];
    if (r.signals.some(function (s) { return /asks for passwords/i.test(s.label); }) && r.links.some(function (l) { return l.flags.length; }))
      out.push('Asks for a password, OTP or details and points to a risky link. This is the classic phishing pattern.');
    if (has('Pressure') && has('Payment')) out.push('Rushes you and asks for a payment or fee. Scammers use urgency so you pay before thinking.');
    if (has('Bait') && has('Payment')) out.push('Offers a prize or easy money but wants a fee first. Real prizes never cost money.');
    if (has('Pressure') && has('Phishing')) out.push('Threatens you with a deadline or a blocked account to push you into acting.');
    return out;
  }

  function render() {
    var text = state.text;
    var r = state.result = text.trim() ? E.analyze(text) : null;
    var result = $('result');
    ['combos', 'cats', 'links', 'hdrs', 'advice'].forEach(function (id) { clear($(id)); });
    if (!r) {
      result.dataset.verdict = 'none'; $('stamp').textContent = LABEL.none; $('pct').textContent = '0'; $('fill').style.width = '0%';
      $('summary').textContent = 'Add a message to see how it scores.'; $('conf').textContent = '';
      ['resultActions', 'comboWrap', 'catWrap', 'noSignals', 'linkWrap', 'hdrWrap', 'annotWrap', 'adviceWrap'].forEach(function (id) { $(id).hidden = true; });
      return;
    }
    var v = r.verdict, bad = r.signals.filter(function (s) { return s.points > 0; });
    result.dataset.verdict = v;
    $('stamp').textContent = LABEL[v];
    $('pct').textContent = r.score;
    $('fill').style.width = Math.max(r.score, 2) + '%';
    $('summary').textContent = bad.length ? SUMMARY[v] : 'No spam warning signs were found. ' + SUMMARY.ok;
    var words = text.trim().split(/\s+/).length;
    $('conf').textContent = words < 8 ? 'Very short message, so this result is less certain. Paste the full email for a better check.' : (state.source === 'photo' || state.source === 'camera' ? 'Based on text read from your photo. Fix any misread words above and the result updates.' : '');
    $('resultActions').hidden = false;

    var combos = dangerousCombos(r);
    $('comboWrap').hidden = !combos.length;
    combos.forEach(function (c) { li($('combos'), c); });

    /* group signals by category */
    var cats = {}, order = [];
    r.signals.forEach(function (s) { var c = s.category || 'Other'; if (!cats[c]) { cats[c] = { pts: 0, items: [] }; order.push(c); } cats[c].pts += s.points; cats[c].items.push(s); });
    order.sort(function (a, b) { return cats[b].pts - cats[a].pts; });
    $('catWrap').hidden = !r.signals.length; $('noSignals').hidden = !!bad.length;
    order.forEach(function (c) {
      var item = document.createElement('li'), head = document.createElement('div'), ul = document.createElement('ul');
      head.className = 'head';
      var name = document.createElement('span'); name.textContent = c;
      var pts = document.createElement('span'); pts.className = 'pts' + (cats[c].pts < 0 ? ' neg' : ''); pts.textContent = (cats[c].pts > 0 ? '+' : '') + cats[c].pts;
      head.appendChild(name); head.appendChild(pts); item.appendChild(head);
      cats[c].items.forEach(function (s) {
        var l = document.createElement('li');
        l.textContent = s.label + (s.count > 1 ? ' (x' + s.count + ')' : '') + (s.sample ? ': ' : '');
        if (s.sample) { var code = document.createElement('code'); code.textContent = s.sample.length > 60 ? s.sample.slice(0, 60) + '...' : s.sample; l.appendChild(code); }
        ul.appendChild(l);
      });
      item.appendChild(ul); $('cats').appendChild(item);
    });

    /* links */
    $('linkWrap').hidden = !r.links.length;
    r.links.forEach(function (l) {
      var item = document.createElement('li'), code = document.createElement('code');
      code.textContent = l.url.length > 80 ? l.url.slice(0, 80) + '...' : l.url; item.appendChild(code);
      if (l.flags.length) l.flags.forEach(function (f) { var s = document.createElement('span'); s.className = 'flag'; s.textContent = f; item.appendChild(s); });
      else { var ok = document.createElement('div'); ok.className = 'clean'; ok.textContent = 'No obvious problem with this link, but verify it before opening.'; item.appendChild(ok); }
      $('links').appendChild(item);
    });

    /* sender and attachments */
    var hdr = [];
    if (r.sender) hdr.push(r.sender.flags.length ? 'Sender ' + r.sender.address + ': ' + r.sender.flags.join(', ') + '.' : 'Sender ' + r.sender.address + ': nothing unusual in the address.');
    r.signals.filter(function (s) { return s.category === 'Attachment'; }).forEach(function (s) { hdr.push('Risky file type mentioned: ' + s.sample + '. Do not open it.'); });
    $('hdrWrap').hidden = !hdr.length;
    hdr.forEach(function (h) { li($('hdrs'), h); });

    /* highlighted text */
    var box = $('annot'); clear(box);
    var pos = 0;
    r.ranges.forEach(function (rg) {
      if (rg.s > pos) box.appendChild(document.createTextNode(text.slice(pos, rg.s)));
      var m = document.createElement('mark'); m.textContent = text.slice(rg.s, rg.e); box.appendChild(m); pos = rg.e;
    });
    if (pos < text.length) box.appendChild(document.createTextNode(text.slice(pos)));
    $('annotWrap').hidden = false;

    ADVICE[v].forEach(function (a) { li($('advice'), a); });
    $('adviceWrap').hidden = false;
  }

  var timer = null;
  function setText(t, source) { state.text = t; state.source = source || 'text'; clearTimeout(timer); timer = setTimeout(render, 200); }

  /* ---------- tabs ---------- */
  var tabNames = ['text', 'photo', 'camera', 'voice'];
  function showTab(name) {
    tabNames.forEach(function (n) {
      var on = n === name, t = $('tab-' + n);
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      $('panel-' + n).hidden = !on;
    });
    if (name !== 'camera') stopCam();
    if (name !== 'voice') stopMic();
    if (name === 'text') { $('imgBlock').hidden = true; setText($('msg').value, 'text'); }
    if (name === 'voice') setText($('voiceText').value, 'voice');
    if ((name === 'photo' || name === 'camera') && hasImage) { $('imgBlock').hidden = false; setText($('ocrText').value, name); }
    if ((name === 'photo' || name === 'camera') && !hasImage) { $('imgBlock').hidden = true; }
  }
  tabNames.forEach(function (n, i) {
    $('tab-' + n).addEventListener('click', function () { showTab(n); });
    $('tab-' + n).addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      var nx = tabNames[(i + d + tabNames.length) % tabNames.length]; showTab(nx); $('tab-' + nx).focus();
    });
  });

  /* ---------- text tab ---------- */
  $('msg').addEventListener('input', function () { $('exNote').hidden = true; setText(this.value, 'text'); });
  function loadExample(t) { $('msg').value = t; $('exNote').hidden = false; setText(t, 'text'); }
  $('exSpam').addEventListener('click', function () { loadExample(SPAM_EX); });
  $('exOk').addEventListener('click', function () { loadExample(OK_EX); });
  $('clearText').addEventListener('click', function () { $('msg').value = ''; $('exNote').hidden = true; setText('', 'text'); $('msg').focus(); });

  /* ---------- photo: shrink first, then read with Tesseract (loaded only when the user agrees) ---------- */
  var hasImage = false, imgBlob = null, imgUrl = null, ocrBusy = false;
  var TESS_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

  function shrink(file, max) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
        var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('encode')); }, 'image/jpeg', 0.9);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  function setImage(file, from) {
    $('ocrErr').hidden = true;
    if (!file) return;
    if (!/^image\//.test(file.type)) { showErr('That file is not an image. Choose a JPEG, PNG or WebP.'); return; }
    if (file.size > 25 * 1024 * 1024) { showErr('That image is over 25 MB. Choose a smaller one.'); return; }
    shrink(file, 1800).then(function (b) {
      imgBlob = b; if (imgUrl) URL.revokeObjectURL(imgUrl); imgUrl = URL.createObjectURL(b);
      $('prev').src = imgUrl; hasImage = true; $('imgBlock').hidden = false; $('ocrText').value = ''; state.source = from;
      setText('', from);
      if (store.get('si-ocr') === 'yes') runOcr(); else { $('ocrConsent').hidden = false; $('ocrProgWrap').hidden = true; }
    }).catch(function () { showErr('That image could not be opened. Try a JPEG or PNG.'); });
  }
  function showErr(t) { $('imgBlock').hidden = false; $('ocrErr').textContent = t; $('ocrErr').hidden = false; }

  $('file').addEventListener('change', function (e) { setImage(e.target.files[0], 'photo'); e.target.value = ''; });
  $('camFallback').addEventListener('change', function (e) { stopCam(); setImage(e.target.files[0], 'camera'); e.target.value = ''; });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { setImage(e.dataTransfer.files[0], 'photo'); });
  $('imgRemove').addEventListener('click', function () {
    hasImage = false; imgBlob = null; $('prev').removeAttribute('src'); $('ocrText').value = ''; $('imgBlock').hidden = true; $('ocrErr').hidden = true; setText('', 'photo');
  });
  $('ocrText').addEventListener('input', function () { setText(this.value, state.source); });
  $('ocrGo').addEventListener('click', function () { store.set('si-ocr', 'yes'); runOcr(); });

  function loadTess() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = TESS_SRC; s.onload = res; s.onerror = function () { rej(new Error('load')); }; document.head.appendChild(s);
    });
  }
  function runOcr() {
    if (ocrBusy || !imgBlob) return;
    ocrBusy = true; $('ocrConsent').hidden = true; $('ocrErr').hidden = true; $('ocrProgWrap').hidden = false;
    $('ocrStatus').textContent = 'Loading the photo reader...'; $('ocrProg').value = 0;
    var worker;
    loadTess().then(function () {
      return window.Tesseract.createWorker('eng', 1, { logger: function (m) {
        if (m.status === 'recognizing text') { $('ocrStatus').textContent = 'Reading the text...'; $('ocrProg').value = Math.round(m.progress * 100); }
        else if (/loading|initializ/.test(m.status)) { $('ocrStatus').textContent = 'Getting ready (' + m.status + ')...'; if (typeof m.progress === 'number') $('ocrProg').value = Math.round(m.progress * 100); }
      } });
    }).then(function (w) { worker = w; return worker.recognize(imgBlob); }).then(function (r) {
      var t = (r.data.text || '').replace(/[ \t]+\n/g, '\n').trim();
      $('ocrText').value = t; setText(t, state.source);
      if (!t) showErr('No readable text was found. Try a sharper photo with the text filling the frame, or type the message in the Text tab.');
      return worker.terminate();
    }).catch(function () {
      showErr('The photo reader could not load. This needs an internet connection the first time. You can type the text yourself in the box below.');
      store.set('si-ocr', 'no'); $('ocrConsent').hidden = false;
    }).then(function () { ocrBusy = false; $('ocrProgWrap').hidden = true; });
  }

  /* ---------- live camera ---------- */
  var stream = null, facing = 'environment';
  function stopCam() {
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    $('cam').srcObject = null; $('camWrap').hidden = true; $('camStart').hidden = false; $('camShot').hidden = true; $('camFlip').hidden = true; $('camStop').hidden = true;
  }
  function startCam() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { $('camMsg').textContent = 'This browser cannot open the camera here. Use the phone camera link below instead.'; return; }
    stopCam();
    md.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 } }, audio: false }).then(function (s) {
      stream = s; var v = $('cam'); v.srcObject = s; v.play();
      $('camWrap').hidden = false; $('camStart').hidden = true; $('camShot').hidden = false; $('camFlip').hidden = false; $('camStop').hidden = false;
      $('camMsg').textContent = 'Fill the frame with the email text, hold steady, then tap Take photo.';
    }).catch(function (e) {
      $('camMsg').textContent = e && e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in your browser settings, or use the phone camera link below.' : 'The camera could not start. Use the phone camera link below instead.';
    });
  }
  $('camStart').addEventListener('click', startCam);
  $('camStop').addEventListener('click', stopCam);
  $('camFlip').addEventListener('click', function () { facing = facing === 'environment' ? 'user' : 'environment'; startCam(); });
  $('camShot').addEventListener('click', function () {
    var v = $('cam'); if (!v.videoWidth) return;
    var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(function (b) { stopCam(); if (b) setImage(new File([b], 'shot.jpg', { type: 'image/jpeg' }), 'camera'); $('camMsg').textContent = 'Photo taken. Retake it with Start camera if the text looks blurry.'; }, 'image/jpeg', 0.92);
  });

  /* ---------- voice ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, listening = false, wantMic = false;
  var CMD = { check: /\b(check|analy[sz]e|scan|result)\s*$/i, read: /\bread (the )?result\s*$/i, clear: /\b(clear|start over|reset)\s*$/i };
  if (!SR) { $('micBtn').disabled = true; $('voiceNote').textContent = 'Voice typing is not supported in this browser. Use Chrome or Edge, or type in the Text tab.'; }
  function setMic(on) { listening = on; $('micBtn').setAttribute('aria-pressed', on ? 'true' : 'false'); $('micBtn').textContent = on ? 'Stop listening' : 'Start speaking'; }
  function stopMic() { wantMic = false; if (rec) { try { rec.stop(); } catch (e) {} } setMic(false); }
  function startMic() {
    if (!SR) return;
    rec = new SR(); rec.lang = $('voiceLang').value; rec.continuous = true; rec.interimResults = true;
    var base = $('voiceText').value;
    rec.onresult = function (ev) {
      var fin = '', interim = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) { var tr = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += tr; else interim += tr; }
      if (fin) {
        var f = fin.trim();
        if (CMD.read.test(f)) { speakResult(); return; }
        if (CMD.clear.test(f) && f.split(/\s+/).length <= 3) { base = ''; $('voiceText').value = ''; setText('', 'voice'); return; }
        if (CMD.check.test(f) && f.split(/\s+/).length <= 3) { setText($('voiceText').value, 'voice'); render(); return; }
        base = (base + ' ' + f).replace(/\s+/g, ' ').trim();
      }
      $('voiceText').value = (base + ' ' + interim).trim(); setText($('voiceText').value, 'voice');
    };
    rec.onerror = function (e) {
      var m = { 'not-allowed': 'Microphone permission was denied. Allow it in your browser settings.', 'network': 'Voice typing needs an internet connection in this browser. You can type instead.', 'no-speech': 'No speech heard. Try again closer to the microphone.', 'audio-capture': 'No microphone was found.' };
      $('voiceNote').textContent = m[e.error] || 'Voice typing stopped. Tap Start speaking to try again.';
      if (e.error === 'not-allowed' || e.error === 'audio-capture' || e.error === 'network') wantMic = false;
    };
    rec.onend = function () { if (wantMic) { try { rec.start(); return; } catch (e) {} } setMic(false); };
    wantMic = true; try { rec.start(); setMic(true); $('voiceNote').textContent = 'Listening. Say "check" to analyse, "read result" to hear it, "clear" to start over.'; } catch (e) { wantMic = false; }
  }
  $('micBtn').addEventListener('click', function () { listening ? stopMic() : startMic(); });
  $('voiceText').addEventListener('input', function () { setText(this.value, 'voice'); });
  $('voiceClear').addEventListener('click', function () { $('voiceText').value = ''; setText('', 'voice'); });
  $('voiceLang').addEventListener('change', function () { if (listening) { stopMic(); startMic(); } });

  /* ---------- read result aloud, copy report ---------- */
  function reportText() {
    var r = state.result; if (!r) return '';
    var lines = ['Spam Inspector result: ' + LABEL[r.verdict] + ' (' + r.score + '% spam likelihood)', SUMMARY[r.verdict], ''];
    r.signals.filter(function (s) { return s.points > 0; }).slice(0, 8).forEach(function (s) { lines.push('- ' + s.label + (s.count > 1 ? ' (x' + s.count + ')' : '')); });
    return lines.join('\n');
  }
  function speakResult() {
    var r = state.result; if (!r || !window.speechSynthesis) return;
    var top = r.signals.filter(function (s) { return s.points > 0; }).slice(0, 3).map(function (s) { return s.label; }).join('. ');
    var u = new SpeechSynthesisUtterance('This message looks like ' + (r.verdict === 'ok' ? 'not spam' : r.verdict) + '. ' + SUMMARY[r.verdict] + (top ? ' Main warning signs: ' + top + '.' : ''));
    u.lang = $('voiceLang').value.indexOf('hi') === 0 ? 'en-IN' : $('voiceLang').value;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  }
  if (!window.speechSynthesis) $('speakBtn').hidden = true;
  $('speakBtn').addEventListener('click', speakResult);
  $('copyBtn').addEventListener('click', function () {
    var t = reportText(), b = this;
    function done(ok) { b.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(function () { b.textContent = 'Copy report'; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); }); else done(false);
  });

  /* ---------- offline support ---------- */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });

  loadExample(SPAM_EX);
  render();
})();
