import { HttpClient } from './http-client.js';
import { WikipediaSearchResult, WikipediaPage, WikipediaSearchResultSchema, WikipediaPageSchema } from './schemas.js';

export class WikipediaService {
  private httpClient: HttpClient;
  private baseUrl = 'https://en.wikipedia.org';

  constructor(httpClient: HttpClient) {
    this.httpClient = httpClient;
  }

  async searchTitles(query: string): Promise<WikipediaSearchResult[]> {
    const encodedQuery = encodeURIComponent(query);
    // Increase Wikipedia limit to make results more distinct from ArXiv
    const url = `${this.baseUrl}/w/rest.php/v1/search/title?q=${encodedQuery}&limit=8`;

    try {
      console.log(`📚 Wikipedia search: "${query}"`);
      console.log(`🌐 Wikipedia URL: ${url}`);
      
      const response = await this.httpClient.getJson<any>(url);
      
      if (!response.pages || !Array.isArray(response.pages)) {
        console.log('📭 No Wikipedia pages found');
        return [];
      }

      console.log(`📊 Processing ${response.pages.length} Wikipedia pages`);

      const results: WikipediaSearchResult[] = [];
      
      for (const page of response.pages) {
        try {
          const result = WikipediaSearchResultSchema.parse({
            title: page.title || '',
            description: page.description || page.excerpt || '',
            url: `${this.baseUrl}/wiki/${encodeURIComponent(page.title || '')}`,
          });
          results.push(result);
        } catch (error) {
          // Skip invalid entries
          console.warn('⚠️  Invalid Wikipedia search result:', error);
        }
      }

      console.log(`✅ Wikipedia search completed: ${results.length} valid results found`);
      return results;
    } catch (error) {
      console.error('❌ Wikipedia search error:', error);
      throw new Error(`Wikipedia search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getPageSummary(title: string): Promise<WikipediaPage> {
    const encodedTitle = encodeURIComponent(title);
    const url = `${this.baseUrl}/api/rest_v1/page/summary/${encodedTitle}`;

    try {
      const response = await this.httpClient.getJson<any>(url);
      
      const result = WikipediaPageSchema.parse({
        title: response.title || title,
        extract: response.extract || '',
        url: response.content_urls?.desktop?.page || `${this.baseUrl}/wiki/${encodedTitle}`,
      });

      return result;
    } catch (error) {
      console.error('Wikipedia page fetch error:', error);
      throw new Error(`Wikipedia page fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
