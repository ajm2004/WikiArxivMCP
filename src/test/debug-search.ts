import { HttpClient } from '../http-client.js';
import { WikipediaService } from '../wikipedia-service.js';
import { ArxivService } from '../arxiv-service.js';

async function debugSearchComparison() {
  console.log('🔍 Debugging search comparison issue...');
  
  const httpClient = new HttpClient();
  const wikipediaService = new WikipediaService(httpClient);
  const arxivService = new ArxivService(httpClient);
  
  const testQuery = 'quantum computing';
  
  try {
    console.log('\n=== Wikipedia Results ===');
    const wikiResults = await wikipediaService.searchTitles(testQuery);
    console.log(`Found ${wikiResults.length} Wikipedia results:`);
    wikiResults.forEach((result, index) => {
      console.log(`${index + 1}. Title: "${result.title}"`);
      console.log(`   Description: "${result.description}"`);
      console.log(`   URL: ${result.url}`);
      console.log();
    });

    console.log('\n=== ArXiv Results ===');
    const arxivResults = await arxivService.searchPapers(testQuery, 5);
    console.log(`Found ${arxivResults.length} ArXiv results:`);
    arxivResults.forEach((result, index) => {
      console.log(`${index + 1}. Title: "${result.title}"`);
      console.log(`   Authors: ${result.authors.join(', ')}`);
      console.log(`   ID: ${result.id}`);
      console.log(`   Summary: ${result.summary.substring(0, 100)}...`);
      if (result.pdf) console.log(`   PDF: ${result.pdf}`);
      console.log();
    });

    // Check for duplicate titles
    console.log('\n=== Duplicate Analysis ===');
    const wikiTitles = wikiResults.map(r => r.title.toLowerCase());
    const arxivTitles = arxivResults.map(r => r.title.toLowerCase());
    
    const duplicates = wikiTitles.filter(title => 
      arxivTitles.some(arxivTitle => arxivTitle === title)
    );
    
    if (duplicates.length > 0) {
      console.log(`⚠️  Found ${duplicates.length} duplicate titles:`);
      duplicates.forEach(title => console.log(`  - "${title}"`));
    } else {
      console.log('✅ No duplicate titles found between Wikipedia and ArXiv results');
    }

    // Check if results are the same count
    if (wikiResults.length === arxivResults.length) {
      console.log(`\n⚠️  Same result count detected (${wikiResults.length})`);
      console.log('This might indicate the issue mentioned by the user.');
    } else {
      console.log(`\n✅ Different result counts: Wikipedia ${wikiResults.length}, ArXiv ${arxivResults.length}`);
    }

  } catch (error) {
    console.error('❌ Debug test failed:', error);
  }
}

debugSearchComparison();
