self.onmessage = ({ data: [pattern, text] }) => {
  try {
    const matches = [];
    for (const match of text.matchAll(new RegExp(pattern, "gu"))) {
      matches.push({
        index: match.index,
        value: match[0],
        groups: match.slice(1),
      });
      if (matches.length === 500) break;
    }
    postMessage(matches);
  } catch (e) {
    postMessage(e.message);
  }
};
