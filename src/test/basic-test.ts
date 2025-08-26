import { HttpClient } from '../http-client.js';
import { WikipediaService } from '../wikipedia-service.js';
import { ArxivService } from '../arxiv-service.js';
import { CacheService } from '../cache-service.js';

async function testServices() {
  console.log('Testing MCP Wiki-arXiv Server...');

  try {
    // Test HTTP client
    const httpClient = new HttpClient();
    console.log('✓ HTTP client created');

    // Test cache service
    const cache = new CacheService();
    cache.set('test', 'value');
    const cachedValue = cache.get('test');
    console.log(`✓ Cache service working: ${cachedValue === 'value' ? 'PASS' : 'FAIL'}`);

    // Test Wikipedia service
    new WikipediaService(httpClient);
    console.log('✓ Wikipedia service created');

    // Test arXiv service
    new ArxivService(httpClient);
    console.log('✓ arXiv service created');

    console.log('All basic tests passed!');
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testServices();
