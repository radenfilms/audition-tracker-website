(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ATStoryLanguage = api;
})(typeof self !== "undefined" ? self : this, function () {
  const BLOCKED = [
    "ahole", "aholes", "apeshit", "arse", "arsehole", "arseholes", "arses",
    "ass", "asses", "asshat", "asshats", "asshole", "assholes", "asswipe", "asswipes", "azzhole",
    "badass", "badasses", "bastard", "bastards", "batshit", "beaner", "beaners",
    "bellend", "bellends", "beotch", "biatch", "biotch", "bitch", "bitchass",
    "bitched", "bitches", "bitching", "bitchy", "blowjob", "blowjobs", "bollocks",
    "boob", "boobs", "bstrd", "bullshit", "bullshits", "bullshitted", "bullshitting", "buttfuck",
    "cameljockey", "chickenshit", "chink", "chinks", "clusterfuck", "cnt", "cnts",
    "cock", "cockhead", "cocks", "cocksucker", "cocksuckers", "cocksucking",
    "coon", "coons", "crap", "crappy", "cum", "cumming", "cums", "cumshot",
    "cunt", "cuntface", "cunts",
    "damn", "damned", "dammit", "darkie", "darkies", "dck", "dcks",
    "dick", "dickbag", "dickbags", "dickhead", "dickheads", "dicks", "dickwad", "dickwads", "dickweed",
    "dildo", "dildos", "dipshit", "dipshits", "dogshit",
    "douche", "douchebag", "douchebags", "douches", "douchey",
    "dumbass", "dumbasses", "dyke", "dykes",
    "facking", "fag", "faggot", "faggots", "fags", "fatass",
    "fck", "fcked", "fcker", "fckin", "fcking", "fckn",
    "fking", "fkn", "fuck", "fuckboi", "fuckboy", "fuckboys", "fucked", "fucker", "fuckers",
    "fuckface", "fuckfaces", "fuckhead", "fuckheads", "fucking", "fuckoff", "fucks",
    "fuckup", "fuckups", "fuckwit", "fuckwits", "fuk", "fuked", "fuker", "fukin", "fuking", "fukkin", "fvck", "fvcking",
    "gook", "gooks", "gtfo",
    "handjob", "handjobs", "horseshit",
    "incest",
    "jackass", "jackasses", "jizz",
    "kike", "kikes", "kissass", "knobend", "knobhead", "knobheads", "kys",
    "lardass",
    "milf", "mindfuck", "minger", "mofo", "mofos",
    "motherfucker", "motherfuckers", "motherfucking",
    "negro", "negroes", "negros", "nigga", "niggas", "nigger", "niggers", "nonce", "nonces",
    "paedo", "paedophile", "paedophiles", "paki", "pakis", "pedo", "pedophile", "pedophiles",
    "phuck", "phucked", "phucking", "pillock", "pillocks",
    "piss", "pissed", "pisshead", "pissheads", "pissing", "pissoff",
    "porn", "porno", "pornography", "prck", "prcks", "prick", "pricks", "pssy", "pussies", "pussy",
    "raghead", "ragheads", "rape", "raped", "rapes", "raping", "rapist", "rapists",
    "redskin", "redskins", "retard", "retarded", "retards", "rimjob",
    "scumbag", "scumbags", "shag", "shagged", "shagging", "shemale",
    "shit", "shite", "shites", "shithead", "shitheads", "shithole", "shitholes",
    "shits", "shitshow", "shitstain", "shitstorm", "shitted", "shitting", "shitty", "sht", "shyt",
    "skank", "skanks", "skanky", "skullfuck", "slag", "slags", "slut", "sluts", "sluttish", "slutty",
    "smartass", "smartasses", "sonofabitch", "spastic", "spastics", "spic", "spics", "stfu",
    "tit", "tits", "titties", "titty", "tosser", "tossers", "towelhead", "towelheads",
    "trannies", "tranny", "twat", "twatface", "twats", "twatwaffle",
    "wank", "wanked", "wanker", "wankers", "wanking", "wankstain",
    "wetback", "wetbacks", "whore", "whores", "whoring", "wtf",
    "zipperhead"
  ];

  // Unambiguous stems that do not occur inside legitimate English words.
  const SUBSTRING_STEMS = [
    "fuck", "fvck", "phuck", "motherf",
    "nigger", "nigga", "faggot",
    "asshole", "arsehole", "bullshit", "horseshit", "dipshit", "shithead", "shithole",
    "dickhead", "cocksuck", "wanker", "bellend", "knobhead", "douchebag",
    "bitch", "whore", "pedophil", "paedophil"
  ];

  // Masked / censored swears such as f*ck, f**king, s**t, c*nt, a**hole, b*tch, d*ck, p*ssy.
  const CENSORED_PATTERNS = [
    /\bf[*#_@$!]{1,3}c?k\w*\b/i,
    /\bs[*#_@$!]{1,2}t\w*\b/i,
    /\bsh[*#_@$!]t\w*\b/i,
    /\bb[*#_@$!]{1,2}t?ch\w*\b/i,
    /\bc[*#_@$!]{1,2}nt\w*\b/i,
    /\ba[*#_@$!]{1,2}hole\w*\b/i,
    /\bd[*#_@$!]ck\w*\b/i,
    /\bp[*#_@$!]ss(?:y|ies|ed|ing)?\b/i,
    /\bw[*#_@$!]nk\w*\b/i,
    /\bn[*#_@$!]{1,2}gg(?:er|a)s?\b/i,
    /\bf[*#_@$!]ggot\w*\b/i
  ];

  const PHRASE_PATTERNS = [
    /\bkill\s+your\s*self\b/i,
    /\bson\s+of\s+a\s+b\w*tch\b/i
  ];

  const BLOCKED_SET = {};
  BLOCKED.forEach(function (word) { BLOCKED_SET[word] = true; });

  const LEET = {
    "0": "o",
    "1": "i",
    "3": "e",
    "4": "a",
    "5": "s",
    "7": "t",
    "@": "a",
    "$": "s",
    "!": "i"
  };

  function stripUnicodeTricks(value) {
    let text = String(value || "");
    if (typeof text.normalize === "function") {
      text = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    }
    return text.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "");
  }

  function normalizeLeet(value) {
    return stripUnicodeTricks(value)
      .toLowerCase()
      .replace(/[013457@$!]/g, function (ch) { return LEET[ch] || ch; })
      .replace(/['’`]/g, "");
  }

  function expandRepeats(word) {
    const one = word.replace(/(.)\1{2,}/g, "$1");
    const two = word.replace(/(.)\1{2,}/g, "$1$1");
    return one === two ? [one] : [one, two];
  }

  function tokensFrom(value) {
    const raw = normalizeLeet(value)
      .replace(/([a-z])[*#_]+(?=[a-z])/g, "$1")
      .split(/[^a-z]+/)
      .filter(Boolean);
    const out = [];
    raw.forEach(function (token) {
      expandRepeats(token).forEach(function (variant) {
        out.push(variant);
      });
    });
    return out;
  }

  function joinedSingles(value) {
    const raw = normalizeLeet(value)
      .split(/[^a-z]+/)
      .filter(Boolean);
    const joined = [];
    let run = "";
    raw.forEach(function (token) {
      if (token.length === 1) {
        run += token;
        return;
      }
      if (run.length > 1) joined.push(run);
      run = "";
    });
    if (run.length > 1) joined.push(run);
    return joined;
  }

  function containsBlockedLanguage(value) {
    const cleaned = stripUnicodeTricks(value);
    if (!cleaned.trim()) return false;

    for (let i = 0; i < CENSORED_PATTERNS.length; i += 1) {
      if (CENSORED_PATTERNS[i].test(cleaned)) return true;
    }
    for (let i = 0; i < PHRASE_PATTERNS.length; i += 1) {
      if (PHRASE_PATTERNS[i].test(cleaned)) return true;
    }

    const candidates = tokensFrom(cleaned).concat(joinedSingles(cleaned));
    for (let i = 0; i < candidates.length; i += 1) {
      const token = candidates[i];
      if (BLOCKED_SET[token]) return true;
      for (let j = 0; j < SUBSTRING_STEMS.length; j += 1) {
        if (token.indexOf(SUBSTRING_STEMS[j]) !== -1) return true;
      }
    }
    return false;
  }

  return {
    containsBlockedLanguage: containsBlockedLanguage
  };
});
