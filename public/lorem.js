const LOREM_WORDS = `lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur`.split(' ');

export function getLoremWordCount(search = '') {
  const rawValue = new URLSearchParams(search).get('words');
  if (rawValue === null || !/^\d+$/.test(rawValue)) return 50;
  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value < 1) return 50;
  return Math.min(value, 500);
}

export function makeLorem(wordCount) {
  const words = Array.from({ length: wordCount }, (_, index) => LOREM_WORDS[index % LOREM_WORDS.length]);
  if (!words.length) return '';
  words[0] = words[0][0].toUpperCase() + words[0].slice(1);
  return `${words.join(' ')}.`;
}
