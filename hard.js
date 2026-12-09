/* Harder, unseen-style examples. Run with: node tests/hard.js */
var E = require('../engine.js');
var spam = [
  "Hi Rahul, I saw your profile. We have a part time opportunity, earn 3000 daily by liking videos. Message us on Telegram to start.",
  "Dear user, your electricity will be disconnected tonight at 9:30 pm because last month's bill was not updated. Call our officer 98XXXXXX immediately.",
  "Sir, your Aadhaar is linked to illegal parcel. Police case will be filed. Pay the fine now to avoid arrest.",
  "Final reminder: your Google Drive storage is full. Upgrade now to avoid losing your photos. https://drive-storage-upgrade.top/google",
  "Hello friend, I have a business opportunity that needs a trustworthy partner. 40% of $8.2 million is yours. Contact me privately.",
  "Your Apple ID has been locked for security reasons. Verify now: https://appleid-support.verify-login.xyz",
  "Dear customer, your HDFC credit card reward points worth Rs 9,840 will expire today. Redeem now at hdfc-rewards-claim.cfd",
  "p@ssw0rd expir3d. C1ick h3re to upd@te your acc0unt n0w.",
  "Exclusive: CRYPTO TRADING SIGNALS, 300% GUARANTEED PROFIT. JOIN VIP GROUP TODAY ONLY!!!",
  "Package delivery failed. Re-schedule at https://india-post-redelivery.sbs/track and pay Rs 25 customs fee."
];
var ham = [
  "Dear students, the Data Structures assignment is due on Monday. Submit it on the college portal. Regards, Dept of CSE.",
  "Your Swiggy order is on the way and will arrive in 20 minutes. Enjoy your meal!",
  "Google: Your verification code is 123456. Don't share this code with anyone.",
  "Hi Chandan, thanks for applying. We would like to schedule a quick call on Thursday at 3 pm. Does that work?",
  "Reminder from the library: your reserved book is available for pickup until Friday.",
  "Your electricity bill for October is Rs 1,240. You can pay it on the official website before the due date, 5 December.",
  "LinkedIn: Priya Nair accepted your connection request. View her profile.",
  "Congratulations on your selection to the college hackathon! Please confirm your team name by Wednesday.",
  "Sale ends tonight: 20% off all notebooks at our campus store. Unsubscribe any time.",
  "Attached is the signed offer letter as a PDF. Please review it and send it back by next Friday."
];
var bad = 0;
spam.forEach(function (t) { var r = E.analyze(t); if (r.verdict === 'ok') { bad++; console.log('MISSED SPAM (' + r.score + '): ' + t.slice(0, 80)); } });
ham.forEach(function (t) { var r = E.analyze(t); if (r.verdict !== 'ok') { bad++; console.log('FALSE ALARM ' + r.verdict + ' (' + r.score + '): ' + t.slice(0, 80)); } });
console.log('Correct: ' + (spam.length + ham.length - bad) + ' of ' + (spam.length + ham.length));
