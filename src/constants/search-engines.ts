export const SEARCH_ENGINES = [
  { name: 'Google', domain: 'google.com', iconBackground: '#E8F0FE' },
  { name: 'DuckDuckGo', domain: 'duckduckgo.com', iconBackground: '#FFF0E6' },
  { name: 'Bing', domain: 'bing.com', iconBackground: '#E6F3FF' },
  { name: 'Wikipedia', domain: 'wikipedia.org', iconBackground: '#E8EAED' },
  { name: 'Perplexity', domain: 'perplexity.ai', iconBackground: '#E8F5F0' },
  { name: 'ChatGPT', domain: 'chatgpt.com', iconBackground: '#E5F4F1' },
  { name: 'Startpage', domain: 'startpage.com', iconBackground: '#EAF2FF' },
  { name: 'Brave Search', domain: 'search.brave.com', iconBackground: '#FFF0E2' },
  { name: 'Ecosia', domain: 'ecosia.org', iconBackground: '#EAF5E8' },
  { name: 'Yahoo', domain: 'search.yahoo.com', iconBackground: '#F1EAFE' },
] as const;

export type SearchEngine = (typeof SEARCH_ENGINES)[number]['name'];

export function isSearchEngine(value: string): value is SearchEngine {
  return SEARCH_ENGINES.some((engine) => engine.name === value);
}

export function searchEngineUrl(query: string, searchEngine: SearchEngine) {
  const encodedQuery = encodeURIComponent(query);
  switch (searchEngine) {
    case 'Google': return `https://www.google.com/search?q=${encodedQuery}`;
    case 'DuckDuckGo': return `https://duckduckgo.com/?q=${encodedQuery}`;
    case 'Bing': return `https://www.bing.com/search?q=${encodedQuery}`;
    case 'Wikipedia': return `https://en.wikipedia.org/w/index.php?search=${encodedQuery}`;
    case 'Perplexity': return `https://www.perplexity.ai/search?q=${encodedQuery}`;
    case 'ChatGPT': return `https://chatgpt.com/?q=${encodedQuery}`;
    case 'Startpage': return `https://www.startpage.com/sp/search?query=${encodedQuery}`;
    case 'Brave Search': return `https://search.brave.com/search?q=${encodedQuery}`;
    case 'Ecosia': return `https://www.ecosia.org/search?q=${encodedQuery}`;
    case 'Yahoo': return `https://search.yahoo.com/search?p=${encodedQuery}`;
  }
}
