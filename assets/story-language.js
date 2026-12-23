(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ATStoryLanguage = api;
})(typeof self !== "undefined" ? self : this, function () {
  const BLOCKED = [
    "arse", "arses", "arsehole", "arseholes", "ass", "asses", "asshole", "assholes",
    "bastard", "bastards", "bitch", "bitches", "bollocks", "cock", "cocks", "crap",
    "cunt", "cunts", "damn", "damned", "dick", "dicks", "dickhead", "dickheads",
    "fag", "fags", "faggot", "faggots", "fuck", "fucks", "fucked", "fucker", "fuckers",
    "fucking", "motherfucker", "motherfuckers", "motherfucking", "nigger", "niggers",
    "nigga", "niggas", "piss", "pissed", "pissing", "prick", "pricks", "pussy", "pussies",
    "shit", "shits", "shitty", "shitting", "slut", "sluts", "twat", "twats", "wank",
    "wanker", "wankers", "whore", "whores",
    "fck", "fcking", "fuk", "fuking", "facking", "fvck", "sht", "btch", "bitching"
  ];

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

  function squashRepeats(word) {
    return word.replace(/(.)\1{2,}/g, "$1");
  }

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[013457@$!]/g, function (ch) { return LEET[ch] || ch; })
      .replace(/['’`]/g, "");
  }

  function tokensFrom(value) {
    return normalize(value)
      .replace(/([a-z])[*#_]+(?=[a-z])/g, "$1")
      .split(/[^a-z]+/)
      .filter(Boolean)
      .map(squashRepeats);
  }

  function joinedSingles(tokens) {
    const joined = [];
    let run = "";
    tokens.forEach(function (token) {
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
    const tokens = tokensFrom(value);
    const candidates = tokens.concat(joinedSingles(tokens));
    const blocked = {};
    BLOCKED.forEach(function (word) { blocked[word] = true; });
    return candidates.some(function (token) { return !!blocked[token]; });
  }

  return {
    containsBlockedLanguage: containsBlockedLanguage
  };
});
