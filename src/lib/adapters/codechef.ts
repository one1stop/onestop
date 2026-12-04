import * as cheerio from 'cheerio';
import { NormalizedStats } from './github';

export async function fetchCodeChefStats(handle: string): Promise<NormalizedStats> {
  const url = `https://www.codechef.com/users/${handle}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
    },
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`CodeChef user "${handle}" not found`);
    }
    throw new Error(`CodeChef scrape error: ${res.statusText}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  // Check if user doesn't exist
  if ($('title').text().includes('Page not found') || html.includes('User does not exist')) {
    throw new Error(`CodeChef user "${handle}" not found`);
  }

  // 1. Current Rating
  const ratingText = $('.rating-number').first().text().trim();
  const rating = ratingText ? parseInt(ratingText) : null;

  // 2. Max Rating
  const maxRatingHeader = $('.rating-header').text();
  const maxRatingMatch = maxRatingHeader.match(/Highest Rating\s+(\d+)/i);
  const maxRating = maxRatingMatch ? parseInt(maxRatingMatch[1]) : rating;

  // 3. Global Rank (from page Title - very robust!)
  const titleText = $('title').text();
  const globalRankMatch = titleText.match(/global rank (\d+)/i);
  const globalRank = globalRankMatch ? globalRankMatch[1] : null;

  // 4. Stars
  const starText = $('.rating-star').text().trim() || '';

  // 5. Problems Solved (Regex match on page source)
  const solvedMatch = html.match(/Total Problems Solved:\s*(\d+)/i);
  const problemsSolved = solvedMatch ? parseInt(solvedMatch[1]) : 0;

  // 6. Contests Attended
  const contestsMatch = html.match(/Contests\s*\((\d+)\)/i);
  const contestsAttended = contestsMatch ? parseInt(contestsMatch[1]) : 0;

  const rank = globalRank ? `Global Rank: ${globalRank} (${starText})` : starText || 'User';

  return {
    handle,
    rating,
    maxRating,
    rank,
    problemsSolved,
    contestsAttended,
    lastUpdated: new Date(),
  };
}

export async function fetchCodeChefSubmissions(handle: string): Promise<any[]> {
  const url = `https://www.codechef.com/users/${handle}`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
      },
    });

    if (!res.ok) return [];

    const html = await res.text();
    const $ = cheerio.load(html);
    const submissions: any[] = [];

    // Parse links from section.problems-solved
    const links = $('section.problems-solved').find('a');

    links.each((i, el) => {
      const href = $(el).attr('href') || '';
      const text = $(el).text().trim();

      if (text && href) {
        const parts = href.split('/');
        const problemCode = parts[parts.length - 1].split(',')[0] || text;
        const problemUrl = href.startsWith('http') ? href : `https://www.codechef.com${href}`;

        // Exclude links that are not problems (e.g. status lists)
        if (href.includes('/problems/') || href.includes('/status/')) {
          submissions.push({
            problemId: problemCode,
            problemName: text,
            problemUrl,
            verdict: 'Accepted',
            language: 'Unknown',
            submittedAt: new Date(),
          });
        }
      }
    });

    return submissions.slice(0, 15);
  } catch (error) {
    console.error('Error fetching CodeChef submissions:', error);
    return [];
  }
}
