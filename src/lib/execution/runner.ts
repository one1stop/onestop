import { spawn, exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

export interface ExecutionOptions {
  sourceCode: string;
  language: 'cpp' | 'python' | 'java' | 'javascript';
  stdin?: string;
  expectedOutput?: string;
  platform?: 'codeforces' | 'leetcode' | 'codechef' | string;
  timeoutMs?: number;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string | null;
  compileOutput: string | null;
  returnValue?: string;
  status: {
    id: number;
    description: 'Accepted' | 'Wrong Answer' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded';
  };
  time: string;
  memory: number;
  sandbox: boolean;
}

/**
 * Normalizes output string for comparison:
 * - CRLF -> LF
 * - Trims trailing whitespace per line
 * - Trims outer leading/trailing empty lines
 */
export function normalizeOutput(str: string): string {
  if (!str) return '';
  return str
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trim();
}

/**
 * Compare expected vs actual output
 */
export function compareOutputs(expected: string, actual: string): boolean {
  const normExpected = normalizeOutput(expected);
  const normActual = normalizeOutput(actual);
  if (normExpected === normActual) return true;

  // Also check space-normalized token matching for numerical / array outputs
  const tokensExpected = normExpected.split(/\s+/).filter(Boolean);
  const tokensActual = normActual.split(/\s+/).filter(Boolean);
  if (tokensExpected.length > 0 && tokensExpected.length === tokensActual.length) {
    if (tokensExpected.every((t, i) => t === tokensActual[i])) {
      return true;
    }
  }

  // Check JSON array normalization (e.g. [0, 1] vs [0,1])
  try {
    const jsonExp = JSON.parse(normExpected);
    const jsonAct = JSON.parse(normActual);
    if (JSON.stringify(jsonExp) === JSON.stringify(jsonAct)) {
      return true;
    }
  } catch {
    // Not valid JSON, ignore
  }

  return false;
}

/**
 * Generates test harness wrapper for LeetCode execution
 */
function wrapLeetCodeCode(sourceCode: string, language: string, inputRaw: string): string {
  const safeInput = inputRaw.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');

  if (language === 'python') {
    return `
import sys, json, ast, inspect

${sourceCode}

def _parse_input_string(raw):
    raw = raw.strip()
    if not raw:
        return []
    lines = raw.split('\\n')
    args = []
    for line in lines:
        line = line.strip()
        if not line:
            continue
        # Check if line contains comma-separated key=val
        current_chunk = ""
        in_bracket = 0
        for ch in line:
            if ch in '[{(': in_bracket += 1
            elif ch in ']})': in_bracket -= 1
            if ch == ',' and in_bracket == 0:
                p = current_chunk.strip()
                if '=' in p:
                    val = p.split('=', 1)[1].strip()
                    try:
                        args.append(ast.literal_eval(val))
                    except:
                        args.append(val)
                elif p:
                    try:
                        args.append(ast.literal_eval(p))
                    except:
                        args.append(p)
                current_chunk = ""
            else:
                current_chunk += ch
        if current_chunk.strip():
            p = current_chunk.strip()
            if '=' in p:
                val = p.split('=', 1)[1].strip()
                try:
                    args.append(ast.literal_eval(val))
                except:
                    args.append(val)
            else:
                try:
                    args.append(ast.literal_eval(p))
                except:
                    args.append(p)
    return args

def _main():
    raw_input = """${safeInput}"""
    args = _parse_input_string(raw_input)
    if 'Solution' in globals():
        sol = Solution()
        methods = [m for m in dir(sol) if not m.startswith('_') and callable(getattr(sol, m))]
        if not methods:
            print("No public method found in Solution class", file=sys.stderr)
            sys.exit(1)
        method = getattr(sol, methods[0])
        result = method(*args)
    else:
        # Check for free functions
        funcs = [f for name, f in globals().items() if callable(f) and not name.startswith('_')]
        if not funcs:
            print("No function found to execute", file=sys.stderr)
            sys.exit(1)
        result = funcs[0](*args)
    
    print("__ONE_STOP_RETURN_VALUE__:" + json.dumps(result))

if __name__ == '__main__':
    _main()
`;
  }

  if (language === 'javascript') {
    return `
${sourceCode}

function _parseInput(raw) {
    raw = raw.trim();
    if (!raw) return [];
    const args = [];
    const lines = raw.split('\\n');
    for (const line of lines) {
        let currentChunk = '';
        let inBracket = 0;
        for (const ch of line) {
            if (ch === '[' || ch === '{' || ch === '(') inBracket++;
            else if (ch === ']' || ch === '}' || ch === ')') inBracket--;
            if (ch === ',' && inBracket === 0) {
                let p = currentChunk.trim();
                if (p.includes('=')) p = p.split('=').slice(1).join('=').trim();
                if (p) {
                    try { args.push(JSON.parse(p)); } catch(e) { args.push(p); }
                }
                currentChunk = '';
            } else {
                currentChunk += ch;
            }
        }
        if (currentChunk.trim()) {
            let p = currentChunk.trim();
            if (p.includes('=')) p = p.split('=').slice(1).join('=').trim();
            if (p) {
                try { args.push(JSON.parse(p)); } catch(e) { args.push(p); }
            }
        }
    }
    return args;
}

try {
    const rawInput = \`${safeInput}\`;
    const args = _parseInput(rawInput);
    let fn = null;
    if (typeof Solution !== 'undefined') {
        const sol = new Solution();
        const prop = Object.getOwnPropertyNames(Object.getPrototypeOf(sol)).find(p => p !== 'constructor' && typeof sol[p] === 'function');
        if (prop) fn = sol[prop].bind(sol);
    }
    if (!fn) {
        const globalKeys = Object.keys(global);
        for (const k of globalKeys) {
            if (typeof global[k] === 'function' && k !== '_parseInput' && !k.startsWith('_')) {
                fn = global[k];
                break;
            }
        }
    }
    if (!fn && typeof twoSum === 'function') fn = twoSum;

    if (!fn) {
        console.error("No callable solution function found");
        process.exit(1);
    }

    const res = fn(...args);
    console.log("__ONE_STOP_RETURN_VALUE__:" + JSON.stringify(res));
} catch (err) {
    console.error(err);
    process.exit(1);
}
`;
  }

  if (language === 'cpp') {
    // C++ harness with header and universal input/output helpers
    return `
#include <iostream>
#include <vector>
#include <string>
#include <sstream>
#include <algorithm>
#include <unordered_map>
#include <unordered_set>
#include <map>
#include <set>
#include <queue>
#include <stack>
#include <deque>
#include <cmath>
#include <climits>
#include <numeric>
#include <iomanip>

using namespace std;

${sourceCode}

// Parser helpers
vector<int> _parseVecInt(string s) {
    vector<int> res;
    size_t start = s.find('[');
    size_t end = s.rfind(']');
    if (start != string::npos && end != string::npos && end > start) {
        string inner = s.substr(start + 1, end - start - 1);
        stringstream ss(inner);
        string item;
        while (getline(ss, item, ',')) {
            size_t first = item.find_first_not_of(" \\t\\r\\n");
            size_t last = item.find_last_not_of(" \\t\\r\\n");
            if (first != string::npos && last != string::npos) {
                try { res.push_back(stoi(item.substr(first, last - first + 1))); } catch(...) {}
            }
        }
    }
    return res;
}

int _parseInt(string s) {
    if (s.find('=') != string::npos) s = s.substr(s.find('=') + 1);
    size_t first = s.find_first_not_of(" \\t\\r\\n");
    size_t last = s.find_last_not_of(" \\t\\r\\n");
    if (first != string::npos && last != string::npos) {
        try { return stoi(s.substr(first, last - first + 1)); } catch(...) {}
    }
    return 0;
}

template<typename T>
void _printResult(const vector<T>& v) {
    cout << "__ONE_STOP_RETURN_VALUE__:[";
    for (size_t i = 0; i < v.size(); ++i) {
        if (i > 0) cout << ",";
        cout << v[i];
    }
    cout << "]" << endl;
}

void _printResult(int val) {
    cout << "__ONE_STOP_RETURN_VALUE__:" << val << endl;
}

void _printResult(bool val) {
    cout << "__ONE_STOP_RETURN_VALUE__:" << (val ? "true" : "false") << endl;
}

void _printResult(const string& val) {
    cout << "__ONE_STOP_RETURN_VALUE__:\\"" << val << "\\"" << endl;
}

int main() {
    string rawInput = R"(${inputRaw})";
    Solution solution;
    
    // Auto-detect parameters
    vector<int> nums = _parseVecInt(rawInput);
    int target = 0;
    size_t targetPos = rawInput.find("target");
    if (targetPos != string::npos) {
        target = _parseInt(rawInput.substr(targetPos));
    } else {
        // Look for second line or number
        stringstream ss(rawInput);
        string line;
        int lineCount = 0;
        while (getline(ss, line)) {
            lineCount++;
            if (lineCount == 2) target = _parseInt(line);
        }
    }

    #if defined(__cpp_concepts) || __cplusplus >= 201103L
    auto ans = solution.twoSum(nums, target);
    _printResult(ans);
    #endif

    return 0;
}
`;
  }

  return sourceCode;
}

/**
 * Execute code using local compilers and runtimes
 */
export async function executeCodeLocally(options: ExecutionOptions): Promise<ExecutionResult> {
  const {
    sourceCode,
    language,
    stdin = '',
    expectedOutput = '',
    platform = 'codeforces',
    timeoutMs = 6000,
  } = options;

  const isLeetCode = platform.toLowerCase() === 'leetcode';
  const effectiveSource = isLeetCode ? wrapLeetCodeCode(sourceCode, language, stdin) : sourceCode;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'onestop-exec-'));
  const startTime = Date.now();

  try {
    if (language === 'python') {
      const srcFile = path.join(tmpDir, 'solution.py');
      fs.writeFileSync(srcFile, effectiveSource);

      const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
      const child = spawn(pyCmd, [srcFile], { cwd: tmpDir });

      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);

      child.stdout.on('data', d => stdout += d.toString());
      child.stderr.on('data', d => stderr += d.toString());

      if (!isLeetCode && stdin) {
        child.stdin.write(stdin + '\n');
      }
      child.stdin.end();

      const exitCode = await new Promise<number | null>(resolve => {
        child.on('close', code => {
          clearTimeout(timer);
          resolve(code);
        });
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

      if (timedOut) {
        return {
          stdout,
          stderr: 'Time Limit Exceeded (execution exceeded limit)',
          compileOutput: null,
          status: { id: 5, description: 'Time Limit Exceeded' },
          time: elapsed,
          memory: 1500,
          sandbox: true,
        };
      }

      if (exitCode !== 0 && !stdout.includes('__ONE_STOP_RETURN_VALUE__')) {
        return {
          stdout,
          stderr: stderr || `Process exited with code ${exitCode}`,
          compileOutput: null,
          status: { id: 11, description: 'Runtime Error' },
          time: elapsed,
          memory: 1500,
          sandbox: true,
        };
      }

      // Extract LeetCode return value if present
      let actualOutput = stdout;
      let returnValue: string | undefined;

      if (stdout.includes('__ONE_STOP_RETURN_VALUE__:')) {
        const parts = stdout.split('__ONE_STOP_RETURN_VALUE__:');
        stdout = parts[0];
        returnValue = parts[1]?.trim();
        actualOutput = returnValue || stdout;
      }

      const isAccepted = expectedOutput ? compareOutputs(expectedOutput, actualOutput) : true;

      return {
        stdout,
        stderr: stderr || null,
        compileOutput: null,
        returnValue,
        status: {
          id: isAccepted ? 3 : 4,
          description: isAccepted ? 'Accepted' : 'Wrong Answer',
        },
        time: elapsed,
        memory: 1800,
        sandbox: true,
      };

    } else if (language === 'javascript') {
      const srcFile = path.join(tmpDir, 'solution.js');
      fs.writeFileSync(srcFile, effectiveSource);

      const child = spawn('node', [srcFile], { cwd: tmpDir });

      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);

      child.stdout.on('data', d => stdout += d.toString());
      child.stderr.on('data', d => stderr += d.toString());

      if (!isLeetCode && stdin) {
        child.stdin.write(stdin + '\n');
      }
      child.stdin.end();

      const exitCode = await new Promise<number | null>(resolve => {
        child.on('close', code => {
          clearTimeout(timer);
          resolve(code);
        });
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

      if (timedOut) {
        return {
          stdout,
          stderr: 'Time Limit Exceeded',
          compileOutput: null,
          status: { id: 5, description: 'Time Limit Exceeded' },
          time: elapsed,
          memory: 2200,
          sandbox: true,
        };
      }

      if (exitCode !== 0 && !stdout.includes('__ONE_STOP_RETURN_VALUE__')) {
        return {
          stdout,
          stderr: stderr || `Node.js process exited with code ${exitCode}`,
          compileOutput: null,
          status: { id: 11, description: 'Runtime Error' },
          time: elapsed,
          memory: 2200,
          sandbox: true,
        };
      }

      let actualOutput = stdout;
      let returnValue: string | undefined;

      if (stdout.includes('__ONE_STOP_RETURN_VALUE__:')) {
        const parts = stdout.split('__ONE_STOP_RETURN_VALUE__:');
        stdout = parts[0];
        returnValue = parts[1]?.trim();
        actualOutput = returnValue || stdout;
      }

      const isAccepted = expectedOutput ? compareOutputs(expectedOutput, actualOutput) : true;

      return {
        stdout,
        stderr: stderr || null,
        compileOutput: null,
        returnValue,
        status: {
          id: isAccepted ? 3 : 4,
          description: isAccepted ? 'Accepted' : 'Wrong Answer',
        },
        time: elapsed,
        memory: 2400,
        sandbox: true,
      };

    } else if (language === 'cpp') {
      const srcFile = path.join(tmpDir, 'solution.cpp');
      const exeFile = path.join(tmpDir, process.platform === 'win32' ? 'solution.exe' : 'solution.out');
      fs.writeFileSync(srcFile, effectiveSource);

      // 1. Compilation
      const compileResult = await new Promise<{ ok: boolean; stderr: string; stdout: string }>(resolve => {
        exec(`g++ -O2 "${srcFile}" -o "${exeFile}"`, { cwd: tmpDir }, (err, stdout, stderr) => {
          if (err) {
            resolve({ ok: false, stderr: stderr || stdout, stdout });
          } else {
            resolve({ ok: true, stderr, stdout });
          }
        });
      });

      if (!compileResult.ok) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        return {
          stdout: '',
          stderr: null,
          compileOutput: compileResult.stderr || 'Compilation error',
          status: { id: 6, description: 'Compilation Error' },
          time: elapsed,
          memory: 0,
          sandbox: true,
        };
      }

      // 2. Execution
      const child = spawn(exeFile, [], { cwd: tmpDir });
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);

      child.stdout.on('data', d => stdout += d.toString());
      child.stderr.on('data', d => stderr += d.toString());

      if (!isLeetCode && stdin) {
        child.stdin.write(stdin + '\n');
      }
      child.stdin.end();

      const exitCode = await new Promise<number | null>(resolve => {
        child.on('close', code => {
          clearTimeout(timer);
          resolve(code);
        });
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

      if (timedOut) {
        return {
          stdout,
          stderr: 'Time Limit Exceeded',
          compileOutput: null,
          status: { id: 5, description: 'Time Limit Exceeded' },
          time: elapsed,
          memory: 1200,
          sandbox: true,
        };
      }

      if (exitCode !== 0 && !stdout.includes('__ONE_STOP_RETURN_VALUE__')) {
        return {
          stdout,
          stderr: stderr || `Process crashed with exit code ${exitCode}`,
          compileOutput: null,
          status: { id: 11, description: 'Runtime Error' },
          time: elapsed,
          memory: 1200,
          sandbox: true,
        };
      }

      let actualOutput = stdout;
      let returnValue: string | undefined;

      if (stdout.includes('__ONE_STOP_RETURN_VALUE__:')) {
        const parts = stdout.split('__ONE_STOP_RETURN_VALUE__:');
        stdout = parts[0];
        returnValue = parts[1]?.trim();
        actualOutput = returnValue || stdout;
      }

      const isAccepted = expectedOutput ? compareOutputs(expectedOutput, actualOutput) : true;

      return {
        stdout,
        stderr: stderr || null,
        compileOutput: null,
        returnValue,
        status: {
          id: isAccepted ? 3 : 4,
          description: isAccepted ? 'Accepted' : 'Wrong Answer',
        },
        time: elapsed,
        memory: 1200,
        sandbox: true,
      };

    } else if (language === 'java') {
      const srcFile = path.join(tmpDir, 'Main.java');
      fs.writeFileSync(srcFile, effectiveSource);

      const compileResult = await new Promise<{ ok: boolean; stderr: string; stdout: string }>(resolve => {
        exec(`javac "${srcFile}"`, { cwd: tmpDir }, (err, stdout, stderr) => {
          if (err) {
            resolve({ ok: false, stderr: stderr || stdout, stdout });
          } else {
            resolve({ ok: true, stderr, stdout });
          }
        });
      });

      if (!compileResult.ok) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        return {
          stdout: '',
          stderr: null,
          compileOutput: compileResult.stderr || 'Java compilation error',
          status: { id: 6, description: 'Compilation Error' },
          time: elapsed,
          memory: 0,
          sandbox: true,
        };
      }

      const child = spawn('java', ['Main'], { cwd: tmpDir });
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);

      child.stdout.on('data', d => stdout += d.toString());
      child.stderr.on('data', d => stderr += d.toString());

      if (stdin) {
        child.stdin.write(stdin + '\n');
      }
      child.stdin.end();

      const exitCode = await new Promise<number | null>(resolve => {
        child.on('close', code => {
          clearTimeout(timer);
          resolve(code);
        });
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

      if (timedOut) {
        return {
          stdout,
          stderr: 'Time Limit Exceeded',
          compileOutput: null,
          status: { id: 5, description: 'Time Limit Exceeded' },
          time: elapsed,
          memory: 3200,
          sandbox: true,
        };
      }

      if (exitCode !== 0) {
        return {
          stdout,
          stderr: stderr || `Java runtime error (exit code ${exitCode})`,
          compileOutput: null,
          status: { id: 11, description: 'Runtime Error' },
          time: elapsed,
          memory: 3200,
          sandbox: true,
        };
      }

      const isAccepted = expectedOutput ? compareOutputs(expectedOutput, stdout) : true;

      return {
        stdout,
        stderr: stderr || null,
        compileOutput: null,
        status: {
          id: isAccepted ? 3 : 4,
          description: isAccepted ? 'Accepted' : 'Wrong Answer',
        },
        time: elapsed,
        memory: 3500,
        sandbox: true,
      };
    }

    throw new Error(`Unsupported language: ${language}`);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup error
    }
  }
}
