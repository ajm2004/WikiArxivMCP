import { HttpClient } from '../http-client.js';
import { WikipediaService } from '../wikipedia-service.js';
import { ArxivService } from '../arxiv-service.js';

async function testLiveAPIs() {
  console.log('Testing live API integration...');
  console.log('Note: This test makes real HTTP requests to Wikipedia and arXiv');

  const httpClient = new HttpClient();
  const wikipediaService = new WikipediaService(httpClient);
  const arxivService = new ArxivService(httpClient);

  try {
    // Test Wikipedia search
    console.log('\n🔍 Testing Wikipedia search...');
    const wikiResults = await wikipediaService.searchTitles('quantum computing');
    console.log(`✓ Found ${wikiResults.length} Wikipedia results`);
    if (wikiResults.length > 0) {
      console.log(`  First result: "${wikiResults[0]?.title}"`);
    }

    // Test Wikipedia page fetch
    if (wikiResults.length > 0 && wikiResults[0]) {
      console.log('\n📄 Testing Wikipedia page fetch...');
      const page = await wikipediaService.getPageSummary(wikiResults[0].title);
      console.log(`✓ Fetched page: "${page.title}"`);
      console.log(`  Extract length: ${page.extract.length} characters`);
    }

    // Test arXiv search
    console.log('\n🔬 Testing arXiv search...');
    const arxivResults = await arxivService.searchPapers('quantum computing', 3);
    console.log(`✓ Found ${arxivResults.length} arXiv results`);
    if (arxivResults.length > 0) {
      console.log(`  First result: "${arxivResults[0]?.title}"`);
      console.log(`  Authors: ${arxivResults[0]?.authors.join(', ')}`);
    }

    // Test arXiv paper fetch by ID
    if (arxivResults.length > 0 && arxivResults[0]) {
      console.log('\n📚 Testing arXiv paper fetch by ID...');
      const paper = await arxivService.getPaperById(arxivResults[0].id);
      console.log(`✓ Fetched paper: "${paper.title}"`);
      console.log(`  ID: ${paper.id}`);
    }

    console.log('\n🎉 All live API tests passed!');
  } catch (error) {
    console.error('\n❌ Live API test failed:', error);
    process.exit(1);
  }
}

// Only run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testLiveAPIs();
}
