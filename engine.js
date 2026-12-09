/* Spam Inspector detection engine.
   Pure JavaScript, no dependencies. Runs in the browser (window.SpamEngine) and in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpamEngine = factory();
})(this, function () {
  'use strict';

  var SHORTENERS = 'bit\\.ly|tinyurl\\.com|t\\.co|goo\\.gl|cutt\\.ly|is\\.gd|rb\\.gy|shorturl\\.at|ow\\.ly|tiny\\.cc';
  var TLDS = 'xyz|top|click|loan|win|icu|buzz|monster|rest|cyou|sbs|cfd|bond|vip|cam|gq|cf|tk|ml|ga';
  var LOW_TRUST_TLD = new RegExp('\\.(' + TLDS + '|zip|mov)$', 'i');
  var FREEMAIL = /^(gmail\.com|yahoo\.com|yahoo\.in|outlook\.com|hotmail\.com|rediffmail\.com|proton\.me|protonmail\.com|mail\.com|aol\.com)$/i;

  /* Brands that scammers imitate, with the domains that really belong to them. */
  var BRANDS = {
    paypal: ['paypal.com', 'paypal.me'],
    amazon: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.ca', 'amazonaws.com', 'amazon.com.au'],
    google: ['google.com', 'google.co.in', 'googleapis.com', 'googleusercontent.com', 'goo.gl'],
    microsoft: ['microsoft.com', 'microsoftonline.com', 'live.com', 'outlook.com'],
    apple: ['apple.com', 'icloud.com'],
    netflix: ['netflix.com'],
    facebook: ['facebook.com', 'fb.com', 'fb.me'],
    instagram: ['instagram.com'],
    whatsapp: ['whatsapp.com', 'whatsapp.net'],
    linkedin: ['linkedin.com'],
    paytm: ['paytm.com'],
    phonepe: ['phonepe.com'],
    flipkart: ['flipkart.com'],
    irctc: ['irctc.co.in', 'irctc.com'],
    sbi: ['sbi.co.in', 'onlinesbi.sbi', 'onlinesbi.com', 'sbicard.com'],
    hdfc: ['hdfcbank.com', 'hdfc.com', 'hdfclife.com'],
    icici: ['icicibank.com', 'icicilombard.com', 'iciciprulife.com'],
    dhl: ['dhl.com'],
    fedex: ['fedex.com'],
    incometax: ['incometax.gov.in'],
    epfo: ['epfindia.gov.in', 'epfindia.com']
  };
  var LONG_BRANDS = { paypal: 1, amazon: 1, google: 1, microsoft: 1, netflix: 1, facebook: 1, instagram: 1, whatsapp: 1, linkedin: 1, paytm: 1, phonepe: 1, flipkart: 1 };

  var RULES = [
    { label: 'Pressure to act fast', cat: 'Pressure', weight: 14,
      re: /\b(urgent(ly)?|immediately|act now|right away|last chance|final (notice|warning|reminder)|expires?( today| soon| in)?|within \d+ (hours?|hrs?|days?|minutes?)|limited time|hurry|don'?t (delay|miss)|before it'?s too late)\b/gi },
    { label: 'Prize, lottery or free-money bait', cat: 'Bait', weight: 24,
      re: /\b(you('ve| have)? (just )?won|you are (a |the )?(lucky )?winner|lottery|jackpot|congratulations[,!]? you|claim your (prize|reward|gift|money)|free (gift|money|cash|iphone|vacation)|cash (reward|prize)|inheritance|unclaimed (funds|money)|million (dollars|usd|rupees|pounds))\b|₹\s?[\d,]{7,}|\$\s?[\d,]{6,}/gi },
    { label: 'Asks for passwords, codes or personal details', cat: 'Phishing', weight: 24,
      re: /\b(verify your (account|identity|details|email|information)|confirm your (account|identity|password|details|information)|update your (account|payment|billing|kyc|details|information)|(account|apple id|icloud|card|wallet|profile|sim) (has been |is |was |will be )?(suspended|locked|blocked|limited|deactivated|closed|restricted)|verify (it )?(now|here)|(share|send|enter|provide|reply with|tell us|give us) (me |us )?(your |the )?(otp|one[- ]time (password|code)|cvv|pin|password|aadhaar|pan|card number|ssn)|log ?in (here|now)|sign in to (avoid|keep|restore|secure))\b/gi },
    { label: 'Money transfer or untraceable payment', cat: 'Payment', weight: 22,
      re: /\b(wire transfer|western union|moneygram|gift cards?|bitcoin|crypto(currency)?|usdt|bank (details|account number)|processing fee|advance fee|registration fee|clearing fee|send (me )?money|beneficiary|pay (via|by|through|using) (upi|bitcoin|crypto|gift card))\b/gi },
    { label: 'Generic greeting', cat: 'Style', weight: 8,
      re: /\b(dear (customer|user|member|friend|sir\/madam|sir or madam|account holder|beloved|valued|client|winner)|hello friend|hi friend|dearest)\b/gi },
    { label: 'Pushy call to click or open', cat: 'Pressure', weight: 10,
      re: /\b(click (here|below|the link|now|this link)|tap (here|the link)|open the attachment|download (now|the attachment)|follow this link)\b/gi },
    { label: 'Get-rich or product pitch', cat: 'Bait', weight: 20,
      re: /\b(viagra|cialis|miracle (cure|pill)|lose \d+ ?(kg|lbs|pounds)|make money (fast|online|from home)|no experience (needed|required)|guaranteed (income|returns|profit)|double your (money|income)|risk[- ]free|100% (free|guaranteed)|passive income)\b/gi },
    { label: 'Job or task-scam wording', cat: 'Bait', weight: 22,
      re: /\b(part[- ]time (job|opportunity|work)|work from home|(message|contact|dm) (us|me) on (telegram|whatsapp)|earn (up to )?(\u20B9|rs\.?|inr|\$)?\s?\d[\d,]*\s*(daily|everyday)|liking (videos|posts)|earn (up to )?(₹|rs\.?|inr|\$)?\s?\d[\d,]*\s*(\/|per|a)\s*(day|hour|week)|(complete|do) (simple )?tasks? (and|&) (earn|get paid)|telegram (group|channel|id)|contact (us |me )?on whatsapp)\b/gi },
    { label: 'Secrecy or confidential-deal pitch', cat: 'Bait', weight: 12,
      re: /\b(strictly confidential|keep this (a )?(secret|private)|do not (tell|share this with) anyone|business proposal|next of kin|dear beloved)\b/gi },
    { label: 'Delivery fee or customs trick', cat: 'Phishing', weight: 14,
      re: /\b(parcel|package|courier|delivery|shipment)\b[^.\n]{0,60}\b(on hold|held|failed|undelivered|could not be delivered|couldn'?t be delivered|customs|redelivery|re-delivery|unpaid|release fee|pay (a |the )?(small )?(release |delivery |customs )?fee)\b/gi },
    { label: 'Refund, tax or utility threat', cat: 'Phishing', weight: 14,
      re: /\b(tax refund|refund (is )?(pending|waiting|available|approved)|income tax (department|notice)|electricity (will be|is going to be) (cut|disconnected)|your sim (will be|is) (blocked|deactivated))\b/gi },
    { label: 'Threat of police, arrest or court', cat: 'Pressure', weight: 20,
      re: /\b(police case|arrest( warrant)?|legal action|court (notice|summons)|cyber ?crime (case|branch)|illegal (parcel|activity|transaction)|aadhaar (is )?linked|pay the fine)\b/gi },
    { label: 'Tech-support scam wording', cat: 'Phishing', weight: 24,
      re: /\b(your (computer|pc|laptop|device|phone) (is|has been) (infected|hacked|compromised)|virus (detected|alert|found)|call (microsoft|apple|windows|tech(nical)?) support|remote access|anydesk|teamviewer|ultraviewer)\b/gi },
    { label: 'Storage-full or account-closing scare', cat: 'Phishing', weight: 18,
      re: /\b(storage (is )?(full|almost full)|(upgrade|renew) now to avoid (losing|deletion|suspension)|(icloud|google drive|gmail) storage)\b/gi },
    { label: 'Cold sales pitch for SEO or followers', cat: 'Bait', weight: 22,
      re: /\b(rank your (website|site)|#1 on google|seo (services|backlinks|package)|backlinks|buy (followers|likes|subscribers|traffic)|increase your (traffic|sales|followers)|guaranteed (rankings?|traffic))\b/gi },
    { label: 'Huge sum or secret partner offer', cat: 'Bait', weight: 20,
      re: /\d{1,3} ?% of (the )?(\$|usd ?|\u20B9|rs\.? ?)[\d.,]+ ?(million|billion|crore|lakh)?|(\$|usd ?|\u20B9|rs\.? ?)[\d.,]+ ?(million|billion|crore|lakh)|\btrustworthy (partner|person)\b|\bcontact me privately\b/gi },
    { label: 'Hindi or Hinglish scam wording', cat: 'Phishing', weight: 20,
      re: /\b(turant|jaldi se|abhi click|inaam|inam (jeeta|mila)|lottery (jeeti|lagi)|aapka (khata|account) (band|block|suspend)|khata band|kyc update kar(o|ein)|paise bhejiye|apna otp|otp share kar(ein|o))\b|\u0916\u093E\u0924\u093E (\u092C\u0902\u0926|\u092C\u094D\u0932\u0949\u0915)|\u0915\u0947\u0935\u093E\u0908\u0938\u0940|\u0913\u091F\u0940\u092A\u0940|\u0907\u0928\u093E\u092E|\u0932\u0949\u091F\u0930\u0940|\u0924\u0941\u0930\u0902\u0924|\u0905\u092D\u0940 (\u0915\u094D\u0932\u093F\u0915|\u0905\u092A\u0921\u0947\u091F)/gi },
    { label: 'Risky attachment type', cat: 'Attachment', weight: 16,
      re: /\b[\w\- ]+\.(exe|scr|vbs|bat|cmd|apk|iso|jar|msi|js|zip|rar|html?)\b(?=[\s.,;)]|$)/gi },
    { label: 'Promotional wording', cat: 'Style', weight: 8,
      re: /\b(\d{1,2}0? ?% off|flat \d+ ?% off|big sale|mega sale|discount code|coupon|promo code|limited offer|shop now|buy now|exclusive (deal|offer)|best price)\b/gi },
    { label: 'Bulk-mail footer', cat: 'Style', weight: 5,
      re: /\b(unsubscribe|opt[- ]out|you are receiving this (email|message)|view (this email )?in (your )?browser)\b/gi }
  ];

  var GOOD = [
    { label: 'Addressed to you by name', weight: -6, re: /\b(hi|hello|hey|dear) [A-Z][a-z]{2,}\b(?!\s+(customer|user|member|friend|sir|winner|client))/g },
    { label: 'Everyday work or study context', weight: -6, re: /\b(meeting|agenda|assignment|lecture|minutes of|semester|lab record|timetable|syllabus|deadline for the project|standup|sprint)\b/gi },
    { label: 'Normal order or booking notice', weight: -6, re: /\b(order (confirmation|#\s?\d+|number)|your receipt|tracking number|booking (confirmation|id)|invoice (no|number|#))\b/gi }
  ];

  function norm(s) { return String(s).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l'); }

  function hostOf(url) {
    var m = /^(?:https?:\/\/)?([^\/\s?#]+)/i.exec(url);
    if (!m) return '';
    var h = m[1];
    var at = h.lastIndexOf('@');
    if (at > -1) h = h.slice(at + 1);
    return h.replace(/:\d+$/, '').toLowerCase();
  }

  function registrable(host) {
    var l = host.split('.');
    if (l.length <= 2) return host;
    var t2 = l.slice(-2).join('.');
    if (/^(co|com|org|net|gov|ac|edu|nic)\.[a-z]{2}$/.test(t2)) return l.slice(-3).join('.');
    return t2;
  }

  /* Which brand does this host name imitate (if any)? */
  function imitatedBrand(host) {
    var reg = registrable(host);
    var tokens = norm(host).split(/[.\-_]/);
    for (var b in BRANDS) {
      var legit = BRANDS[b].indexOf(reg) > -1;
      if (legit) continue;
      for (var i = 0; i < tokens.length; i++) {
        var t = tokens[i];
        if (!t) continue;
        if (t === b || t === b + 'id' || (LONG_BRANDS[b] && t.indexOf(b) === 0 && t.length <= b.length + 12)) return b;
      }
    }
    return null;
  }

  function analyzeLinks(text, add, ranges) {
    var re = new RegExp('(?:https?:\\/\\/|www\\.|\\b(?:' + SHORTENERS + ')\\/|\\b[a-z0-9][a-z0-9\\-]*(?:\\.[a-z0-9\\-]+)*\\.(?:' + TLDS + ')\\b)[^\\s<>"\')\\]]*', 'gi');
    var m, links = [], count = { short: [], ip: [], tld: [], at: [], puny: [], brand: [], deep: [] };
    while ((m = re.exec(text)) && links.length < 40) {
      var url = m[0].replace(/[.,;:!?]+$/, '');
      var host = hostOf(url);
      var flags = [];
      if (new RegExp('^(?:' + SHORTENERS + ')$', 'i').test(host)) { flags.push('Shortened link'); count.short.push(url); }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { flags.push('Raw IP address'); count.ip.push(url); }
      if (LOW_TRUST_TLD.test(host)) { flags.push('Low-trust domain ending'); count.tld.push(url); }
      if (/^(?:https?:\/\/)?[^\/]*@/i.test(url)) { flags.push('Hidden destination (@ in link)'); count.at.push(url); }
      if (host.indexOf('xn--') > -1) { flags.push('Look-alike characters in domain'); count.puny.push(url); }
      var brand = imitatedBrand(host);
      if (brand) { flags.push('Imitates ' + brand); count.brand.push(url); }
      if (host.split('.').length >= 5) { flags.push('Unusually long host name'); count.deep.push(url); }
      links.push({ url: url, host: host, flags: flags });
      if (flags.length) ranges.push({ s: m.index, e: m.index + url.length });
    }
    function sig(list, label, pts) { if (list.length) add(label, pts * Math.min(1.5, 1 + 0.25 * (list.length - 1)), list.length, list[0], 'Link'); }
    sig(count.brand, 'Link imitates a well-known brand', 26);
    sig(count.short, 'Shortened or hidden link', 16);
    sig(count.ip, 'Link points to a raw IP address', 20);
    sig(count.tld, 'Link on a low-trust domain', 12);
    sig(count.at, 'Link hides its real destination', 20);
    sig(count.puny, 'Link uses look-alike characters', 20);
    sig(count.deep, 'Link with an unusually long host name', 6);
    if (links.length >= 3) add('Many links in one message', 8, links.length, links.length + ' links', 'Link');
    return links;
  }

  function analyzeSender(text, add) {
    var m = /^\s*from:\s*(.+)$/im.exec(text);
    if (!m) return null;
    var line = m[1];
    var am = /([\w.+\-]+)@((?:[\w\-]+\.)+[a-z]{2,})/i.exec(line);
    if (!am) return null;
    var local = am[1].toLowerCase(), domain = am[2].toLowerCase();
    var display = line.replace(/<[^>]*>/g, ' ').replace(am[0], ' ');
    var words = norm(display + ' ' + local).split(/[^a-z0-9]+/);
    var reg = registrable(domain), found = null;
    for (var b in BRANDS) {
      if (BRANDS[b].indexOf(reg) > -1) continue;
      for (var i = 0; i < words.length; i++) {
        if (words[i] === b || (LONG_BRANDS[b] && words[i].indexOf(b) === 0)) { found = b; break; }
      }
      if (found) break;
    }
    var flags = [];
    if (found) { add('Sender name imitates a known brand', 24, 1, found + ' from ' + domain, 'Sender'); flags.push('imitates ' + found); }
    else if (FREEMAIL.test(domain) && /(bank|support|helpdesk|security|care|service|lottery|payments?|official|admin|accounts?|team|claims?|compliance)/i.test(display + ' ' + local)) {
      add('Official-sounding sender on a free mail service', 12, 1, am[0], 'Sender'); flags.push('official name on free mail');
    }
    if (/\d{6,}/.test(local)) { add('Sender address is mostly random digits', 6, 1, am[0], 'Sender'); flags.push('digit-heavy address'); }
    return { address: am[0], domain: domain, flags: flags };
  }

  function analyze(input) {
    var text = String(input || '').slice(0, 20000);
    var signals = [], ranges = [], raw = 0;
    function add(label, pts, count, sample, cat) {
      raw += pts;
      signals.push({ label: label, points: Math.round(pts), count: count, sample: sample || '', category: cat || '' });
    }

    /* Same-length copy with number/symbol swaps undone (p@ssw0rd -> password), so rules still match disguised words. */
    var leet = 0;
    var dec = text.replace(/[A-Za-z0-9@$]{3,}/g, function (tok) {
      if (!/[A-Za-z][0-9@$][A-Za-z]/.test(tok)) return tok;
      var letters = (tok.match(/[A-Za-z]/g) || []).length, odd = (tok.match(/[0-9@$]/g) || []).length;
      if (letters < 2 || odd > letters / 2) return tok;
      if (tok.length >= 4) leet++;
      return tok.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[@]/g, 'a').replace(/\$/g, 's');
    });
    if (leet >= 3) add('Letters swapped for numbers or symbols', 12, leet, leet + ' words', 'Style');

    RULES.forEach(function (r) {
      var re = new RegExp(r.re.source, r.re.flags), m, n = 0, first = '';
      while ((m = re.exec(dec)) && n < 50) {
        if (!m[0].length) { re.lastIndex++; continue; }
        n++; if (!first) first = text.slice(m.index, m.index + m[0].length);
        ranges.push({ s: m.index, e: m.index + m[0].length });
      }
      if (n) add(r.label, r.weight * Math.min(1.7, 1 + 0.35 * (n - 1)), n, first, r.cat);
    });

    var links = analyzeLinks(text, add, ranges);
    var sender = analyzeSender(text, add);

    var bare = text.replace(/(?:https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').trim();
    if (links.length && bare.length < 70) add('Message is little more than a link', 8, 1, '', 'Style');

    var letters = text.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 25 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.4) add('Mostly capital letters', 10, 1, '', 'Style');
    var ex = (text.match(/!/g) || []).length;
    if (ex >= 3) add('Repeated exclamation marks', 8, ex, ex + ' in total', 'Style');

    /* Signals that point to a normal message. */
    GOOD.forEach(function (g) {
      var re = new RegExp(g.re.source, g.re.flags), m, n = 0, first = '';
      while ((m = re.exec(text)) && n < 5) { if (!m[0].length) { re.lastIndex++; continue; } n++; if (!first) first = m[0]; }
      if (n) add(g.label, g.weight, n, first, 'Reassuring');
    });
    if (!links.length && /\b(\d{4,8}) is your (otp|one[- ]time password|verification code|login code)\b/i.test(text)) {
      add('Looks like a normal one-time code message', -10, 1, '', 'Reassuring');
    }

    raw = Math.max(0, raw);
    var score = Math.round(100 / (1 + Math.exp(-(raw - 30) / 10)));
    signals.sort(function (a, b) { return b.points - a.points; });
    ranges.sort(function (a, b) { return a.s - b.s || (b.e - b.s) - (a.e - a.s); });
    var clean = [], end = -1;
    ranges.forEach(function (r) { if (r.s >= end) { clean.push(r); end = r.e; } });

    return { score: score, verdict: verdictFor(score), signals: signals, ranges: clean, links: links, sender: sender, raw: raw };
  }

  function verdictFor(score) { return score >= 60 ? 'spam' : score >= 30 ? 'suspicious' : 'ok'; }

  return { analyze: analyze, verdictFor: verdictFor };
});
