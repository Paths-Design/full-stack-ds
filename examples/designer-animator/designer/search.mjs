/**
 * Rank a record the way the icon catalog ranks an icon.
 *
 * The name is the only field that accepts a close spelling. Tags and the
 * category match only when the query actually occurs in them. The same word
 * scores lower later in the list. An exact tag still outranks a name prefix,
 * because an exact word stacks the shape bonuses.
 */

const SPLIT = /[^a-zA-Z0-9]/;

/** The shorter word must be at least this fraction of the longer to be a close spelling. */
const MIN_LENGTH_RATIO = 0.75;

export function searchTokens(value) {
  return value.toLowerCase().split(SPLIT).filter(Boolean);
}

/** One-row edit distance. Substitute, insert, and delete each cost 1. */
export function levenshtein(longer, shorter) {
  const row = Array(longer.length + 1).fill(0);
  for (let i = 0; i <= shorter.length; i += 1) {
    let diagonal = i;
    for (let j = 0; j <= longer.length; j += 1) {
      if (i === 0) {
        row[j] = j;
      } else if (j > 0) {
        let cost = row[j - 1];
        if (shorter[i - 1] !== longer[j - 1]) {
          cost = Math.min(cost, diagonal, row[j]) + 1;
        }
        row[j - 1] = diagonal;
        diagonal = cost;
      }
    }
    if (i > 0) row[longer.length] = diagonal;
  }
  return row[longer.length];
}

function similarity(queryToken, candidate) {
  let longer = queryToken;
  let shorter = candidate;
  if (queryToken.length < candidate.length) {
    longer = candidate;
    shorter = queryToken;
  }
  if (longer.length === 0) return 1;
  // A misspelling keeps roughly the word's length. Edit distance is at least the
  // length gap, so a word buried in extra letters would otherwise pass as close.
  if (shorter.length / longer.length < MIN_LENGTH_RATIO) return 0;
  return (longer.length - levenshtein(longer, shorter)) / longer.length;
}

/**
 * Score `query` against one record. Zero means no match.
 *
 * A literal hit adds `matchCount / wordLength`, half the word's position in
 * the name-then-tags-then-category list, and shape bonuses that stack: exact
 * +2, prefix +0.8, contains +0.6, suffix +0.4. A close spelling counts only
 * for a name word the query is not already inside, and only above 0.5
 * similarity, weighted toward the earlier words of the name. A repeated name
 * word is dropped before that check, so a tag is never treated as a name.
 *
 * The name with spaces removed takes the same shape bonuses when the query
 * is that whole name. A close spelling of the whole name, also above 0.5,
 * is added on its own, so "buton" prefers Button to Button Group.
 */
export function rankRecord(query, record) {
  const queryTokens = [...new Set(searchTokens(query))];
  if (queryTokens.length === 0) return 0;

  const nameTokens = searchTokens(record.name);
  const tagTokens = record.tags.flatMap((tag) => searchTokens(tag));
  const categoryTokens = searchTokens(record.category);

  const fields = [];
  const seen = new Set();
  let nameFieldCount = 0;
  for (const part of nameTokens) {
    if (seen.has(part)) continue;
    seen.add(part);
    fields.push(part);
    nameFieldCount += 1;
  }
  for (const part of [...tagTokens, ...categoryTokens]) {
    if (seen.has(part)) continue;
    seen.add(part);
    fields.push(part);
  }

  let rank = 0;
  for (const queryToken of queryTokens) {
    fields.forEach((candidate, index) => {
      const matchCount = candidate.split(queryToken).length - 1;
      const parts = [];

      if (matchCount === 0 && index < nameFieldCount) {
        const closeness = similarity(queryToken, candidate);
        const nameWeight = (nameTokens.length - index) / nameTokens.length;
        if (closeness > 0.5) parts.push(closeness * nameWeight);
      }

      if (matchCount > 0) {
        const fieldWeight = (fields.length - index) / fields.length;
        parts.push(matchCount / candidate.length + fieldWeight / 2);
        if (candidate === queryToken) parts.push(2);
        if (candidate.startsWith(queryToken)) parts.push(0.8);
        if (candidate.includes(queryToken)) parts.push(0.6);
        if (candidate.endsWith(queryToken)) parts.push(0.4);
      }

      rank += parts.reduce((sum, score) => sum + score, 0);
    });
  }

  // The whole name, spaces removed. "button" is the name Button and not the
  // name Button Group. "buttongroup" is the whole name Button Group. A close
  // spelling of that whole string prefers the name it is actually near.
  const collapsedQuery = query.toLowerCase().replace(new RegExp(SPLIT, 'g'), '');
  const collapsedName = record.name.toLowerCase().replace(new RegExp(SPLIT, 'g'), '');
  if (collapsedQuery && collapsedName && collapsedQuery === collapsedName) {
    rank += 2 + 0.8 + 0.6 + 0.4 + 0.5;
  } else if (collapsedQuery && collapsedName) {
    const closeness = similarity(collapsedQuery, collapsedName);
    if (closeness > 0.5) rank += closeness;
  }

  return rank;
}

export function search(records, query, describe) {
  if (!query.trim()) return records;
  return records
    .map((item) => ({ item, score: rankRecord(query, describe(item)) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
}

export function describeLayer(layer) {
  return {
    name: layer.label,
    tags: [
      layer.element,
      layer.content,
      layer.variant,
      layer.status,
      layer.intent,
      layer.level,
      layer.direction,
    ].filter(Boolean),
    category: layer.type,
  };
}
