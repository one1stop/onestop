import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { executeCodeLocally } from '@/lib/execution/runner';

// Map Judge0 language IDs and language names to standard key
function normalizeLanguage(langId: string | number): 'cpp' | 'python' | 'java' | 'javascript' {
  const str = String(langId).toLowerCase();
  if (str === '75' || str === '54' || str.includes('cpp') || str.includes('c++')) return 'cpp';
  if (str === '71' || str === '70' || str.includes('python') || str.includes('py')) return 'python';
  if (str === '62' || str.includes('java') && !str.includes('script')) return 'java';
  if (str === '93' || str === '63' || str.includes('javascript') || str.includes('js') || str.includes('node')) return 'javascript';
  return 'cpp';
}

export async function POST(request: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const {
      sourceCode,
      languageId,
      stdin,
      expectedOutput,
      platform,
      problemId,
    } = await request.json();

    if (!sourceCode || !languageId) {
      return NextResponse.json(
        { error: 'Source code and language ID are required' },
        { status: 400 }
      );
    }

    // Decode base64 strings if provided as base64
    const decode = (val: any) => {
      if (!val) return '';
      try {
        const decoded = Buffer.from(val, 'base64').toString('utf8');
        // If re-encoding matches, it was base64
        if (Buffer.from(decoded, 'utf8').toString('base64') === val) {
          return decoded;
        }
      } catch {
        // Not base64
      }
      return String(val);
    };

    const decodedSource = decode(sourceCode);
    const decodedStdin = decode(stdin);
    const decodedExpected = decode(expectedOutput);
    const langKey = normalizeLanguage(languageId);

    const apiKey = process.env.RAPIDAPI_JUDGE0_KEY;
    const apiHost = process.env.RAPIDAPI_JUDGE0_HOST || 'judge0-extra-clean.p.rapidapi.com';

    // If Judge0 API key is set and not a LeetCode function-mode request, we can use Judge0
    if (apiKey && platform !== 'leetcode') {
      try {
        const url = `https://${apiHost}/submissions?base64_encoded=true&wait=true`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-rapidapi-key': apiKey,
            'x-rapidapi-host': apiHost,
          },
          body: JSON.stringify({
            source_code: Buffer.from(decodedSource).toString('base64'),
            language_id: parseInt(String(languageId)) || 75,
            stdin: decodedStdin ? Buffer.from(decodedStdin).toString('base64') : '',
            expected_output: decodedExpected ? Buffer.from(decodedExpected).toString('base64') : '',
          }),
        });

        if (res.ok) {
          const data = await res.json();
          return NextResponse.json({
            stdout: data.stdout || null,
            stderr: data.stderr || null,
            compile_output: data.compile_output || null,
            status: {
              id: data.status?.id || 3,
              description: data.status?.description || 'Accepted',
            },
            time: data.time || '0.00',
            memory: data.memory || 0,
            sandbox: false,
          });
        }
      } catch (judgeErr) {
        console.warn('Judge0 failed, falling back to local compiler execution:', judgeErr);
      }
    }

    // Execute via local compiler engine (supports C++, Python, Java, JS with LeetCode harness)
    const result = await executeCodeLocally({
      sourceCode: decodedSource,
      language: langKey,
      stdin: decodedStdin,
      expectedOutput: decodedExpected,
      platform: platform || 'codeforces',
    });

    return NextResponse.json({
      stdout: result.stdout ? Buffer.from(result.stdout).toString('base64') : null,
      stderr: result.stderr ? Buffer.from(result.stderr).toString('base64') : null,
      compile_output: result.compileOutput ? Buffer.from(result.compileOutput).toString('base64') : null,
      returnValue: result.returnValue ? Buffer.from(result.returnValue).toString('base64') : undefined,
      status: result.status,
      time: result.time,
      memory: result.memory,
      sandbox: result.sandbox,
    });
  } catch (error: any) {
    console.error('Test runner execution error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
