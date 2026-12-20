/**
 * Easily editable server-side moderation list for Polytechnic Strangers.
 *
 * Terms are matched case-insensitively with word-boundary protection for ASCII
 * words and automatic tolerance for repeated letters (e.g. "scaaam", "fuuuck").
 * Matched spans are replaced with "***" before delivery.
 */

export const BLOCKED_WORDS: readonly string[] = [
  // English abusive, explicit & sexual solicitation terms
  'fuck',
  'fucker',
  'fucking',
  'motherfucker',
  'bitch',
  'bastard',
  'asshole',
  'dick',
  'pussy',
  'cunt',
  'slut',
  'whore',
  'porn',
  'porno',
  'nude',
  'nudes',
  'sex',
  'sext',
  'sexting',
  'sexchat',
  'sex chat',
  'horny',
  'boobs',
  'tits',
  'blowjob',
  'handjob',
  'masturbate',
  'camgirl',
  'cam girl',
  'onlyfans',
  'sugar daddy',
  'sugar baby',
  'escort',
  'paid sex',
  'paid fun',
  'paid chat',
  'paid call',
  'paid vc',
  'paid service',
  'paid girl',
  'paid meet',
  'paid video',
  'video call service',

  // Banglish abusive, explicit & sexual solicitation terms
  'magi',
  'khanki',
  'madarchod',
  'madarchot',
  'choda',
  'chudi',
  'chuda',
  'chod',
  'chudbo',
  'chudbi',
  'chudachudi',
  'chuda chudi',
  'bokachoda',
  'bainchod',
  'harami',
  'shala',
  'kuttar baccha',
  'besha',
  'beshya',
  'nengta',
  'nangta',
  'bessa',
  'baal',
  'bal',
  'heda',
  'gud',
  'dhon',
  'chush',
  'randi',
  'sex korbo',
  'sex korbi',
  'sex video',
  'buk dekhao',
  'kapor kholo',
  'kapor khul',
  'raat katabo',
  'gopon kotha',
  'paid adda',

  // Bengali script abusive, explicit & sexual solicitation terms
  'মাগী',
  'খানকি',
  'মাদারচোদ',
  'চোদা',
  'চুদ',
  'চুদবো',
  'চুদবি',
  'চোদাচুদি',
  'বোকাচোদা',
  'বাইনচোদ',
  'হারামি',
  'বেশ্যা',
  'কুত্তার বাচ্চা',
  'নগ্ন',
  'ন্যাংটা',
  'যৌন',
  'সেক্স',
  'সেক্স চ্যাট',
  'নুড',
  'নুডস',
  'হর্নি',
  'পেইড সার্ভিস',
  'পেইড ভিডিও',
  'পেইড কল',
  'বুক দেখাও',
  'কাপড় খোল',
  'রাত কাটাবো',
  'বাঁল',
  'হাদা',

  // Spam, scam & betting terms (English, Banglish & Bengali)
  '1xbet',
  'melbet',
  'bet365',
  'betway',
  'baji',
  'baji live',
  'babu88',
  'jeebuzz',
  'mostbet',
  'linebet',
  'parimatch',
  'casino',
  'gambling',
  'betting',
  'juwa',
  'jua',
  'taka income',
  'earn money fast',
  'free income',
  'inbox me',
  'জুয়া',
  'বেটিং',
  'ক্যাসিনো',
  'সহজে টাকা',
  'ইনকাম করুন',
];

/**
 * Obfuscated creep & sexual solicitation regexes (leetspeak, symbol insertion,
 * spaced letters like "s*x", "s.e.x", "s3x", "h0rny", "n*de", "p0rn", "s*xchat").
 * Each matched span is replaced with "***" and counted as a high-severity strike.
 */
export const OBFUSCATED_CREEP_PATTERNS: readonly RegExp[] = [
  // s*x, s.e.x, s_e_x, s-e-x, s 3 x, s3x, s@x, s$x, sexchat, s*xchat, s3xchat
  /(?<![a-z0-9])s[\s.*_~-]*[e3*@$\u00e9][\s.*_~-]*x(?:[\s.*_~-]*(?:chat|c4t|t|ting|y|video|call|korbo|korbi))?(?![a-z0-9])/gi,
  // h*rny, h0rny, h.o.r.n.y
  /(?<![a-z0-9])h[\s.*_~-]*[o0*@][\s.*_~-]*r[\s.*_~-]*n[\s.*_~-]*y(?![a-z0-9])/gi,
  // n*de, nud3, n.u.d.e, n*des
  /(?<![a-z0-9])n[\s.*_~-]*[u*v][\s.*_~-]*d[\s.*_~-]*[e3*@]s?(?![a-z0-9])/gi,
  // p*rn, p0rn, p.o.r.n
  /(?<![a-z0-9])p[\s.*_~-]*[o0*@][\s.*_~-]*r[\s.*_~-]*n(?:o)?(?![a-z0-9])/gi,
  // f*ck, f.u.c.k, f@ck, fu*k
  /(?<![a-z0-9])f[\s.*_~-]*[u*@v][\s.*_~-]*[c*k][\s.*_~-]*k(?:ing|er|ed)?(?![a-z0-9])/gi,
  // b*tch, b1tch, b!tch
  /(?<![a-z0-9])b[\s.*_~-]*[i1!*][\s.*_~-]*t[\s.*_~-]*c[\s.*_~-]*h(?![a-z0-9])/gi,
  // d*ck, d1ck, p*ssy, b00bs, b**bs
  /(?<![a-z0-9])d[\s.*_~-]*[i1!*][\s.*_~-]*c[\s.*_~-]*k(?![a-z0-9])/gi,
  /(?<![a-z0-9])p[\s.*_~-]*[u*@][\s.*_~-]*s[\s.*_~-]*s[\s.*_~-]*y(?![a-z0-9])/gi,
  /(?<![a-z0-9])b[\s.*_~-]*[o0*]{2}[\s.*_~-]*b[\s.*_~-]*s?(?![a-z0-9])/gi,
  // Banglish obfuscated ch*da, ch*di, m*gi, kh*nki, n*ngta
  /(?<![a-z0-9])ch[\s.*_~-]*[u0*o][\s.*_~-]*d(?:a|i|bo|bi)?(?![a-z0-9])/gi,
  /(?<![a-z0-9])m[\s.*_~-]*[a@*4][\s.*_~-]*g[\s.*_~-]*[i1!](?![a-z0-9])/gi,
  /(?<![a-z0-9])kh[\s.*_~-]*[a@*4][\s.*_~-]*n[\s.*_~-]*k[\s.*_~-]*[i1!](?![a-z0-9])/gi,
  // Obfuscated "p a i d" / "p@id" / "pa1d" when paired with solicitation context
  /(?<![a-z0-9])p[\s.*_~-]*[a@4*][\s.*_~-]*[i1!*][\s.*_~-]*d[\s.*_~-]*(?:fun|vc|call|chat|girl|meet|service|sex|s\*x|s3x|video|show|cam|night|adda)(?![a-z0-9])/gi,
];

/**
 * Medium-risk / suggestive solicitation patterns that activate the recipient's
 * Auto-Blur Shield ("Potentially inappropriate — Tap to view or Report").
 * Designed to avoid false positives on regular Polytechnic academic chat.
 */
export const MEDIUM_RISK_BLUR_PATTERNS: readonly RegExp[] = [
  /\bpaid\b(?!\s+(?:my|the|for|semester|exam|tuition|hostel|mess|form|board|registration|fee|fees|bill|rent|internship|job|freelance|project|course|software|tool))/i,
  /\b(?:send|show)\s+(?:me\s+)?(?:ur|your\s+)?(?:pic|pics|photo|photos|selfie|body|face)\b/i,
  /\b(?:pic|chobi|photo)\s+(?:dao|de|debe|diba|pathao)\b/i,
  /\b(?:video\s*call|vc\s*(?:korba|korbo|koro|lagbe|diba)|cam\s*show)\b/i,
  /\b(?:what\s+are\s+you\s+wearing|alone\s+in\s+(?:room|hostel|home)|come\s+to\s+my\s+room)\b/i,
  /\b(?:fwb|hook\s*up|hookup|one\s*night|kiss\s*me|bra|panty|panties|boob)\b/i,
  /\b(?:taka\s+dibo|bkash\s+korbo|nagad\s+korbo|koto\s+taka\s+niba)\b/i,
  /(?:ছবি\s*দাও|পিক\s*দাও|ভিডিও\s*কল|একলা\s*আছো|বিকাশ\s*করবো|টাকা\s*দিবো|পেইড)/u,
];
