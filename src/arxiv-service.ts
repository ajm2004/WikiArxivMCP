import { XMLParser } from 'fast-xml-parser';
import { HttpClient } from './http-client.js';
import { ArxivPaper, ArxivPaperSchema } from './schemas.js';

export class ArxivService {
  private httpClient: HttpClient;
  private xmlParser: XMLParser;
  private baseUrl = 'https://export.arxiv.org/api/query';

  constructor(httpClient: HttpClient) {
    this.httpClient = httpClient;
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
    });
  }

  async searchPapers(query: string, maxResults: number = 10): Promise<ArxivPaper[]> {
    const encodedQuery = encodeURIComponent(query);
    const url = `${this.baseUrl}?search_query=all:${encodedQuery}&start=0&max_results=${Math.min(maxResults, 20)}`;

    try {
      console.log(`🔬 ArXiv search: "${query}" (max: ${maxResults})`);
      console.log(`🌐 ArXiv URL: ${url}`);
      
      const xmlText = await this.httpClient.getText(url);
      const parsed = this.xmlParser.parse(xmlText);

      const feed = parsed.feed;
      if (!feed || !feed.entry) {
        console.log('📭 No ArXiv entries found');
        return [];
      }

      // Handle single entry vs array of entries
      const entries = Array.isArray(feed.entry) ? feed.entry : [feed.entry];
      const results: ArxivPaper[] = [];

      console.log(`📊 Processing ${entries.length} ArXiv entries`);

      for (const entry of entries) {
        try {
          const authors = this.extractAuthors(entry.author);
          const pdfLink = this.extractPdfLink(entry.link);
          
          const paper = ArxivPaperSchema.parse({
            id: this.extractArxivId(entry.id),
            title: this.cleanText(entry.title),
            authors,
            summary: this.cleanText(entry.summary),
            pdf: pdfLink,
          });

          // Validate this is actually an ArXiv paper
          if (!paper.id || (!paper.id.match(/^\d{4}\.\d{4,5}/) && !paper.id.includes('arxiv.org'))) {
            console.warn(`⚠️  Skipping invalid ArXiv ID: ${paper.id}`);
            continue;
          }

          results.push(paper);
        } catch (error) {
          // Skip invalid entries
          console.warn('⚠️  Invalid arXiv entry:', error);
        }
      }

      console.log(`✅ ArXiv search completed: ${results.length} valid papers found`);
      return results;
    } catch (error) {
      console.error('❌ arXiv search error:', error);
      throw new Error(`arXiv search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getPaperById(arxivId: string): Promise<ArxivPaper> {
    // Clean the ID - remove arXiv: prefix if present and handle URLs
    const cleanId = this.cleanArxivId(arxivId);
    const url = `${this.baseUrl}?id_list=${cleanId}`;

    try {
      const xmlText = await this.httpClient.getText(url);
      const parsed = this.xmlParser.parse(xmlText);

      const feed = parsed.feed;
      if (!feed || !feed.entry) {
        throw new Error(`Paper not found: ${arxivId}`);
      }

      const entry = Array.isArray(feed.entry) ? feed.entry[0] : feed.entry;
      const authors = this.extractAuthors(entry.author);
      const pdfLink = this.extractPdfLink(entry.link);

      const paper = ArxivPaperSchema.parse({
        id: this.extractArxivId(entry.id),
        title: this.cleanText(entry.title),
        authors,
        summary: this.cleanText(entry.summary),
        pdf: pdfLink,
      });

      return paper;
    } catch (error) {
      console.error('arXiv paper fetch error:', error);
      throw new Error(`arXiv paper fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private extractAuthors(authorData: any): string[] {
    if (!authorData) return [];
    
    const authors = Array.isArray(authorData) ? authorData : [authorData];
    return authors.map((author: any) => {
      if (typeof author === 'string') return author;
      if (author.name) return author.name;
      if (author['#text']) return author['#text'];
      return 'Unknown Author';
    });
  }

  private extractPdfLink(linkData: any): string | undefined {
    if (!linkData) return undefined;
    
    const links = Array.isArray(linkData) ? linkData : [linkData];
    
    for (const link of links) {
      if (link['@_type'] === 'application/pdf' || link['@_title'] === 'pdf') {
        return link['@_href'];
      }
    }
    
    return undefined;
  }

  private extractArxivId(idUrl: string): string {
    // Extract ID from URLs like "http://arxiv.org/abs/2306.00001v1"
    const match = idUrl.match(/(?:arxiv\.org\/abs\/|arxiv:)([0-9]{4}\.[0-9]{4,5}(?:v[0-9]+)?)/);
    return match ? match[1]! : idUrl;
  }

  private cleanArxivId(id: string): string {
    // Remove common prefixes and clean up the ID
    return id.replace(/^(arxiv:|https?:\/\/arxiv\.org\/abs\/)/i, '');
  }

  private cleanText(text: string): string {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').trim();
  }
}
