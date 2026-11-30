export interface TopicOutlineItem {
  title: string;
  subtopics: string[];
}

export const TOPIC_OUTLINE_VERSION = 3;

const MAX_TOPICS = 30;
const MAX_SUBTOPICS_PER_TOPIC = 20;
const SMALL_TITLE_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);
const SENTENCE_VERBS = new Set([
  "allows", "are", "became", "becomes", "begins", "can", "causes", "contains", "consists", "could",
  "describes", "does", "explains", "forms", "gives", "has", "have", "helps", "includes", "increases",
  "involves", "is", "leads", "makes", "means", "might", "must", "occurs", "produces", "provides",
  "refers", "results", "shows", "should", "uses", "was", "were", "will",
]);
const EXPLICIT_HEADING_NUMBERS = new Set([
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "first", "second", "third", "fourth", "fifth",
]);
const ADMINISTRATIVE_HEADING = /^(?:course\s+(?:code|title|level|status|goal|rationale|writer|content\s+outline|guide|time)\b|course-level\s+learning\s+outcomes\b|related\s+courses\b|estimated\s+course\s+time\b|item\s+details\b|activity\s+time\b|faculty\b|department\b|semester\b|main\s+content\b|lecture\s+note\b|how\s+to\s+use\b|tutor[- ]marked\s+assignment\b|suggested\s+weekly\s+study\s+schedule\b|phase\s+\d+\s*:\s*course\s+guide\b)/i;
const GENERIC_SECTION_HEADINGS = new Set([
  "introduction",
  "learning outcomes",
  "learning objectives",
  "word list",
  "glossary",
  "main content",
  "unit summary",
  "summary",
  "conclusion",
]);

function isSentenceLike(line: string) {
  const words = line.match(/[A-Za-z]+/g) ?? [];
  return words.some((word, index) => index > 0 && SENTENCE_VERBS.has(word.toLowerCase()));
}

function isTitleCaseHeading(line: string) {
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 8 || isSentenceLike(line)) return false;
  return words.every((word, index) => {
    if (index > 0 && SMALL_TITLE_WORDS.has(word.toLowerCase())) return true;
    return /^[A-Z0-9][A-Za-z0-9'’&/():-]*$/.test(word);
  });
}

function isFormulaLike(line: string) {
  return /[=×÷±∑√^<>∫]/u.test(line) || /\b\d+(?:\.\d+)?\s*x\s*\d+(?:\.\d+)?\b/i.test(line);
}

function isPlausibleNumberedHeading(title: string, number: string, marker: string | undefined) {
  const words = title.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
  if (!words.some((word) => word.length >= 3) || isFormulaLike(title) || isSentenceLike(title)) return false;

  const hierarchical = number.includes(".");
  if (!marker && !hierarchical) {
    const singleWordHeading = /^[A-Z][A-Za-z'’-]{2,}$/.test(title);
    if (!isTitleCaseHeading(title) && !singleWordHeading) return false;
    if (Number(number) > 9 && words.length === 1) return false;
  }
  return true;
}

function isAllCapsHeading(line: string) {
  const letters = line.replace(/[^A-Za-z]/g, "");
  const words = line.split(/\s+/);
  const alphaWords = line.match(/[A-Za-z]+/g) ?? [];
  return letters.length >= 3
    && letters === letters.toUpperCase()
    && words.length <= 8
    && !(alphaWords.length === 1 && /\d/.test(line))
    && !isSentenceLike(line)
    && !/^(?:fig(?:ure)?|table)\s*\d+\b/i.test(line);
}

function cleanHeading(value: string) {
  return value
    .replace(/^[\s.:;)\]-]+|[\s.:;(\[-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractTopicOutline(text: string): TopicOutlineItem[] {
  const topics: TopicOutlineItem[] = [];
  const topicIndexes = new Map<string, number>();
  const subtopicIndexes = new Map<string, Set<string>>();
  const numberedTopicByRoot = new Map<string, TopicOutlineItem>();

  const addTopic = (title: string): TopicOutlineItem | undefined => {
    const cleanTitle = cleanHeading(title);
    if (!cleanTitle || cleanTitle.length > 120) return undefined;
    const key = cleanTitle.toLocaleLowerCase();
    const existingIndex = topicIndexes.get(key);
    if (existingIndex !== undefined) return topics[existingIndex];
    if (topics.length >= MAX_TOPICS) return undefined;

    const topic = { title: cleanTitle, subtopics: [] };
    topics.push(topic);
    topicIndexes.set(key, topics.length - 1);
    subtopicIndexes.set(key, new Set());
    return topic;
  };

  const addSubtopic = (topic: TopicOutlineItem, title: string) => {
    const cleanTitle = cleanHeading(title);
    const key = topic.title.toLocaleLowerCase();
    const seen = subtopicIndexes.get(key);
    if (!cleanTitle || cleanTitle.length > 120 || !seen || topic.subtopics.length >= MAX_SUBTOPICS_PER_TOPIC) return;
    const normalized = cleanTitle.toLocaleLowerCase();
    if (normalized === key || seen.has(normalized)) return;
    seen.add(normalized);
    topic.subtopics.push(cleanTitle);
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, " ").trim();
    if (!line || line.length > 120 || /[.!?]$/.test(line)) continue;
    if (
      ADMINISTRATIVE_HEADING.test(line)
      || /\bpage\s+\d+\b|\buniversity\s+of\b/i.test(line)
      || /^[A-Z]{2,}\s+\d{2,}$/i.test(line)
      || GENERIC_SECTION_HEADINGS.has(cleanHeading(line).toLocaleLowerCase())
      || /^(?:page\s+\d+|fig(?:ure)?\s*\d+\b|table\s+\d+\b|table\s+of\s+contents\b|list\s+of\s+(?:figures|tables)\b|references|bibliography|contents|index)\b/i.test(line)
    ) continue;

    const numbered = line.match(/^(\d+(?:\.\d+)*)([.)])?\s+(.+)$/);
    if (numbered) {
      const title = cleanHeading(numbered[3]);
      if (!title || title.length > 120 || !isPlausibleNumberedHeading(title, numbered[1], numbered[2])) continue;

      const levels = numbered[1].split(".");
      if (levels.length === 1) {
        const topic = addTopic(title);
        if (topic) numberedTopicByRoot.set(levels[0], topic);
      } else {
        const parent = numberedTopicByRoot.get(levels[0]);
        if (parent) addSubtopic(parent, title);
        else addTopic(title);
      }
      continue;
    }

    const explicit = line.match(/^(chapter|unit|section|module|part|lesson)\s+([\w.-]+)(?:\s*[:\-–]\s*|\s+)?(.*)$/i);
    if (explicit) {
      const identifier = explicit[2].toLowerCase();
      const isNumberedHeading = /^\d+(?:\.\d+)*$/.test(identifier)
        || /^[ivxlcdm]+$/i.test(identifier)
        || EXPLICIT_HEADING_NUMBERS.has(identifier);
      if (!isNumberedHeading) continue;
      const title = cleanHeading(
        (explicit[3] || `${explicit[1]} ${explicit[2]}`)
          .replace(/\s*\((?:addresses?\s+lo\d*\b|suggested reading time\b)[^)]*\).*$/i, "")
          .replace(/\s*\|\s*suggested reading time\b.*$/i, ""),
      );
      const topic = addTopic(title);
      if (topic && /^\d+$/.test(explicit[2])) numberedTopicByRoot.set(explicit[2], topic);
      continue;
    }

    if (isAllCapsHeading(line) || isTitleCaseHeading(line)) addTopic(line);
  }

  return topics;
}
