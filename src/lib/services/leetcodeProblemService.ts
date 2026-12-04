import { connectToDatabase } from '@/lib/db';
import LeetcodeProblem, { ILeetcodeProblem } from '@/models/LeetcodeProblem';

// In-Memory HashMap Cache: O(1) Fast Lookup by Question Number (e.g. 1 -> Two Sum)
const leetcodeProblemMap = new Map<number, any>();
let isCacheInitialized = false;
let initPromise: Promise<void> | null = null;
let lastSyncTimestamp: Date | null = null;
let syncInProgress = false;

const LEETCODE_ALL_PROBLEMS_API = 'https://leetcode.com/api/problems/all/';
const LEETCODE_GQL_URL = 'https://leetcode.com/graphql';

export interface LeetcodeCatalogueItem {
  questionNo: number;
  title: string;
  slug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  url: string;
  isPremium: boolean;
  source: 'leetcode';
}

/**
 * Data Source Abstraction: Fetch the complete available LeetCode catalogue from external source.
 */
export async function fetchAllProblemsCatalogue(): Promise<LeetcodeCatalogueItem[]> {
  try {
    const res = await fetch(LEETCODE_ALL_PROBLEMS_API, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
        'Referer': 'https://leetcode.com',
      },
      // Cache for 10 minutes at fetch level
      next: { revalidate: 600 },
    });

    if (!res.ok) {
      throw new Error(`LeetCode API returned HTTP status ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    const statPairs = data.stat_status_pairs || [];
    const problems: LeetcodeCatalogueItem[] = [];

    for (const item of statPairs) {
      if (!item.stat || item.stat.frontend_question_id === undefined) continue;

      const questionNo = parseInt(item.stat.frontend_question_id, 10);
      if (isNaN(questionNo)) continue;

      const title = item.stat.question__title || `Problem ${questionNo}`;
      const slug = item.stat.question__title_slug || `problem-${questionNo}`;
      const level = item.difficulty?.level;
      const difficulty = level === 1 ? 'Easy' : level === 2 ? 'Medium' : level === 3 ? 'Hard' : 'Medium';
      const isPremium = Boolean(item.paid_only);
      const url = `https://leetcode.com/problems/${slug}`;

      problems.push({
        questionNo,
        title,
        slug,
        difficulty,
        url,
        isPremium,
        source: 'leetcode',
      });
    }

    // Sort by questionNo ascending
    problems.sort((a, b) => a.questionNo - b.questionNo);
    return problems;
  } catch (err: any) {
    console.error('[LeetCode Sync] Failed to fetch catalogue from API:', err.message);
    throw err;
  }
}

/**
 * Fetch detailed problem content (statement, official codeSnippets, sample test cases) via LeetCode GraphQL.
 */
export async function fetchProblemDetailsFromLeetCode(slug: string): Promise<any> {
  const query = `
    query getQuestion($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionId
        questionFrontendId
        title
        content
        difficulty
        isPaidOnly
        topicTags {
          name
        }
        codeSnippets {
          lang
          langSlug
          code
        }
        sampleTestCase
        exampleTestcaseList
      }
    }
  `;

  try {
    const res = await fetch(LEETCODE_GQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
        'Referer': 'https://leetcode.com',
      },
      body: JSON.stringify({
        query,
        variables: { titleSlug: slug.toLowerCase().trim() },
      }),
    });

    if (!res.ok) {
      throw new Error(`LeetCode GraphQL error: ${res.statusText}`);
    }

    const { data } = await res.json();
    if (!data || !data.question) {
      return null;
    }

    const q = data.question;

    // Map official snippets by language slug
    const codeSnippets: Record<string, string> = {};
    if (Array.isArray(q.codeSnippets)) {
      for (const snip of q.codeSnippets) {
        const langSlug = snip.langSlug?.toLowerCase();
        if (langSlug === 'cpp' || langSlug === 'c++') codeSnippets['cpp'] = snip.code;
        else if (langSlug === 'python3' || langSlug === 'python') codeSnippets['python'] = snip.code;
        else if (langSlug === 'java') codeSnippets['java'] = snip.code;
        else if (langSlug === 'javascript' || langSlug === 'typescript') codeSnippets['javascript'] = snip.code;
      }
    }

    // Parse sample test cases from problem statement HTML
    const sampleTestCases: Array<{ id: number; name: string; input: string; expectedOutput: string }> = [];
    const content = q.content || '';

    if (content) {
      try {
        const cheerio = await import('cheerio');
        const $ = cheerio.load(content);
        $('pre').each((i, el) => {
          const text = $(el).text();
          const inputMatch = text.match(/Input:\s*([\s\S]*?)(?:Output:|$)/i);
          const outputMatch = text.match(/Output:\s*([\s\S]*?)(?:Explanation:|$)/i);
          if (inputMatch) {
            sampleTestCases.push({
              id: i + 1,
              name: `Sample Case ${i + 1}`,
              input: inputMatch[1].trim(),
              expectedOutput: outputMatch ? outputMatch[1].trim() : '',
            });
          }
        });
      } catch {
        // Fallback to example testcase list
      }
    }

    // Fallback if no pre blocks matched
    if (sampleTestCases.length === 0) {
      const rawSamples =
        q.exampleTestcaseList && q.exampleTestcaseList.length > 0
          ? q.exampleTestcaseList
          : q.sampleTestCase
          ? [q.sampleTestCase]
          : [];

      rawSamples.forEach((inputStr: string, idx: number) => {
        sampleTestCases.push({
          id: idx + 1,
          name: `Sample Case ${idx + 1}`,
          input: inputStr.trim(),
          expectedOutput: '',
        });
      });
    }

    const topicTags = (q.topicTags || []).map((t: any) => t.name);

    return {
      title: q.title,
      difficulty: q.difficulty || 'Medium',
      isPremium: Boolean(q.isPaidOnly),
      statement: content,
      codeSnippets,
      sampleTestCases,
      topicTags,
    };
  } catch (err: any) {
    console.error(`[LeetCode Service] Error fetching details for slug "${slug}":`, err.message);
    return null;
  }
}

/**
 * Synchronize all LeetCode problems into MongoDB Atlas with bulk operations,
 * avoiding duplicates, and refreshing the in-memory Map cache.
 */
export async function syncProblems(): Promise<{
  totalRetrieved: number;
  upsertedCount: number;
  modifiedCount: number;
  totalInDatabase: number;
  timestamp: Date;
}> {
  if (syncInProgress) {
    console.log('[LeetCode Sync] Sync already in progress, skipping duplicate request.');
    return {
      totalRetrieved: leetcodeProblemMap.size,
      upsertedCount: 0,
      modifiedCount: 0,
      totalInDatabase: leetcodeProblemMap.size,
      timestamp: lastSyncTimestamp || new Date(),
    };
  }

  syncInProgress = true;
  console.log('[LeetCode Sync] Starting synchronization...');

  try {
    await connectToDatabase();

    const problems = await fetchAllProblemsCatalogue();
    console.log(`[LeetCode Sync] Retrieved ${problems.length} problems from LeetCode source.`);

    if (problems.length === 0) {
      throw new Error('Retrieved 0 problems from LeetCode source. Aborting sync.');
    }

    // Bulk upsert operations to safely update existing records and insert new records
    const bulkOps = problems.map((p) => ({
      updateOne: {
        filter: { questionNo: p.questionNo },
        update: {
          $set: {
            title: p.title,
            slug: p.slug,
            difficulty: p.difficulty,
            url: p.url,
            isPremium: p.isPremium,
            source: 'leetcode',
            lastSyncedAt: new Date(),
          },
          $setOnInsert: {
            statement: '',
            constraints: [],
            examples: [],
            codeSnippets: {},
            sampleTestCases: [],
            topicTags: [],
          },
        },
        upsert: true,
      },
    }));

    const bulkResult = await LeetcodeProblem.bulkWrite(bulkOps, { ordered: false });
    const upsertedCount = bulkResult.upsertedCount || 0;
    const modifiedCount = bulkResult.modifiedCount || 0;

    console.log(`[LeetCode Sync] Upserted: ${upsertedCount} new problems, Updated: ${modifiedCount} existing records.`);

    // Rebuild the in-memory Map
    await rebuildInMemoryMap();

    lastSyncTimestamp = new Date();
    console.log(`[LeetCode Sync] Completed successfully. Total problems in Map: ${leetcodeProblemMap.size}`);

    return {
      totalRetrieved: problems.length,
      upsertedCount,
      modifiedCount,
      totalInDatabase: leetcodeProblemMap.size,
      timestamp: lastSyncTimestamp,
    };
  } catch (err: any) {
    console.error('[LeetCode Sync] Failed:', err.message);
    throw err;
  } finally {
    syncInProgress = false;
  }
}

/**
 * Rebuild the in-memory HashMap from MongoDB Atlas.
 */
async function rebuildInMemoryMap(): Promise<void> {
  await connectToDatabase();
  const allDocs = await LeetcodeProblem.find({}, {
    questionNo: 1,
    title: 1,
    slug: 1,
    difficulty: 1,
    url: 1,
    isPremium: 1,
    statement: 1,
    codeSnippets: 1,
    sampleTestCases: 1,
    topicTags: 1,
    lastSyncedAt: 1,
  }).lean();

  leetcodeProblemMap.clear();
  for (const doc of allDocs) {
    leetcodeProblemMap.set(doc.questionNo, doc);
  }
  isCacheInitialized = true;
}

/**
 * Initialize the in-memory Map on startup or first request.
 * If database is empty, performs the initial synchronization automatically.
 */
export async function initLeetcodeCache(): Promise<void> {
  if (isCacheInitialized && leetcodeProblemMap.size > 0) {
    return;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      await connectToDatabase();
      const count = await LeetcodeProblem.countDocuments();

      if (count === 0) {
        console.log('[LeetCode Service] Database collection is empty. Performing initial catalogue synchronization...');
        await syncProblems();
      } else {
        console.log(`[LeetCode Service] Loading ${count} LeetCode problems from MongoDB into in-memory cache...`);
        await rebuildInMemoryMap();
        console.log(`[LeetCode Service] Cache loaded successfully (${leetcodeProblemMap.size} problems).`);
      }
    } catch (err: any) {
      console.error('[LeetCode Service] Error during cache initialization:', err.message);
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

/**
 * High-performance O(1) LeetCode Problem Lookup by Numeric ID.
 * Resolves questionNo (e.g. 1) to problem details with on-demand statement/snippet hydration.
 */
export async function getProblemByNumber(questionNo: number): Promise<any | null> {
  if (!questionNo || isNaN(questionNo) || questionNo <= 0) {
    return null;
  }

  await initLeetcodeCache();

  // 1. Fast lookup from in-memory Map
  let problem = leetcodeProblemMap.get(questionNo);

  // 2. Cache Fallback: Query MongoDB if not in current Map
  if (!problem) {
    await connectToDatabase();
    problem = await LeetcodeProblem.findOne({ questionNo }).lean();
    if (problem) {
      leetcodeProblemMap.set(questionNo, problem);
    }
  }

  // 3. If still not found, try sync fallback (e.g. if problem is newly published)
  if (!problem) {
    try {
      const allProblems = await fetchAllProblemsCatalogue();
      const foundInSource = allProblems.find((p) => p.questionNo === questionNo);
      if (foundInSource) {
        await LeetcodeProblem.updateOne(
          { questionNo: foundInSource.questionNo },
          {
            $set: {
              title: foundInSource.title,
              slug: foundInSource.slug,
              difficulty: foundInSource.difficulty,
              url: foundInSource.url,
              isPremium: foundInSource.isPremium,
              source: 'leetcode',
              lastSyncedAt: new Date(),
            },
          },
          { upsert: true }
        );
        problem = await LeetcodeProblem.findOne({ questionNo }).lean();
        if (problem) {
          leetcodeProblemMap.set(questionNo, problem);
        }
      }
    } catch (err) {
      // Ignore source fetch error if offline
    }
  }

  if (!problem) {
    return null;
  }

  // 4. Hydrate statement and codeSnippets on-demand if missing and problem is not premium
  const needsHydration = !problem.statement || !problem.codeSnippets || Object.keys(problem.codeSnippets).length === 0;

  if (needsHydration && !problem.isPremium && problem.slug) {
    try {
      const details = await fetchProblemDetailsFromLeetCode(problem.slug);
      if (details) {
        await LeetcodeProblem.updateOne(
          { questionNo },
          {
            $set: {
              statement: details.statement || '',
              codeSnippets: details.codeSnippets || {},
              sampleTestCases: details.sampleTestCases || [],
              topicTags: details.topicTags || problem.topicTags || [],
              difficulty: details.difficulty || problem.difficulty,
              isPremium: details.isPremium ?? problem.isPremium,
              lastSyncedAt: new Date(),
            },
          }
        );

        problem = {
          ...problem,
          statement: details.statement || '',
          codeSnippets: details.codeSnippets || {},
          sampleTestCases: details.sampleTestCases || [],
          topicTags: details.topicTags || problem.topicTags || [],
          difficulty: details.difficulty || problem.difficulty,
          isPremium: details.isPremium ?? problem.isPremium,
        };

        leetcodeProblemMap.set(questionNo, problem);
      }
    } catch (err: any) {
      console.warn(`[LeetCode Service] On-demand detail hydration failed for problem #${questionNo}:`, err.message);
    }
  }

  return problem;
}

/**
 * Returns cache and synchronization statistics.
 */
export function getLeetcodeSyncStats() {
  return {
    totalProblemsInCache: leetcodeProblemMap.size,
    isCacheInitialized,
    lastSyncTimestamp,
    syncInProgress,
  };
}
