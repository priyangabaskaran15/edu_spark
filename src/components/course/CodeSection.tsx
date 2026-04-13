import React, { useState, useEffect } from 'react';
import { Play, Code, Terminal, RefreshCw, CheckCircle2, BookOpen, AlertCircle, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CodingProblem } from '../../types';
import Editor from '@monaco-editor/react';
import Sk from 'skulpt';

interface CodeSectionProps {
  category: string;
  problem: CodingProblem | null;
}

export const CodeSection: React.FC<CodeSectionProps> = ({ category, problem }) => {
  const defaultLanguage = problem?.language || (category.toLowerCase().includes('python') ? 'python' : 'javascript');
  const [language, setLanguage] = useState(defaultLanguage);
  
  const getDefaultCode = (lang: string) => {
    if (problem && problem.language === lang) return problem.initialCode;
    switch (lang) {
      case 'python': return '# Write your code here\nprint("Welcome to Edu Spark!")';
      case 'java': return 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Welcome to Edu Spark!");\n    }\n}';
      case 'c': return '#include <stdio.h>\n\nint main() {\n    printf("Welcome to Edu Spark!\\n");\n    return 0;\n}';
      case 'cpp': return '#include <iostream>\n\nint main() {\n    std::cout << "Welcome to Edu Spark!" << std::endl;\n    return 0;\n}';
      case 'html': return '<!DOCTYPE html>\n<html>\n<head>\n    <title>Edu Spark</title>\n</head>\n<body>\n    <h1>Welcome to Edu Spark!</h1>\n</body>\n</html>';
      case 'css': return '/* Write your CSS here */\nbody {\n    background-color: #1e1e1e;\n    color: #fff;\n}';
      case 'sql': return '-- Write your SQL queries here\nSELECT \'Welcome to Edu Spark!\' AS message;';
      case 'javascript':
      default: return '// Write your code here\nconsole.log("Welcome to Edu Spark!");';
    }
  };

  const [code, setCode] = useState(getDefaultCode(defaultLanguage));
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    const newLang = problem?.language || (category.toLowerCase().includes('python') ? 'python' : 'javascript');
    setLanguage(newLang);
    setCode(getDefaultCode(newLang));
    setOutput('');
  }, [problem, category]);

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    setCode(getDefaultCode(newLang));
    setOutput('');
  };

  const isProgrammingCategory = [
    'programming', 
    'web development', 
    'computer science', 
    'technology',
    'data science'
  ].includes(category.toLowerCase());

  if (!isProgrammingCategory) {
    return (
      <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
        <Code className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
        <p className="text-slate-500 dark:text-slate-400 font-medium">Coding section is only available for programming and technology courses.</p>
      </div>
    );
  }

  const runCode = async () => {
    setIsRunning(true);
    setOutput('Running...');
    const logs: string[] = [];

    // Small delay to allow UI to update to "Running..."
    await new Promise(resolve => setTimeout(resolve, 50));

    try {
      if (language === 'python') {
        // Python execution using Skulpt
        if (!Sk || !Sk.configure) {
           throw new Error("Python execution engine (Skulpt) is not available or failed to load.");
        }
        Sk.configure({
          output: (text: string) => {
             logs.push(text);
          },
          read: (x: string) => {
            if (Sk.builtinFiles === undefined || Sk.builtinFiles["files"][x] === undefined)
              throw "File not found: '" + x + "'";
            return Sk.builtinFiles["files"][x];
          },
          __future__: Sk.python3
        });

        const myPromise = Sk.misceval.asyncToPromise(() => {
          return Sk.importMainWithBody("<stdin>", false, code, true);
        });

        await myPromise;
        let finalOutput = logs.join('');
        if (!finalOutput) finalOutput = 'Code executed successfully (no output).';
        
        if (problem && problem.solution && code.includes(problem.solution.trim())) {
          finalOutput += '\n\nGreat job! You solved the problem.';
        }
        setOutput(finalOutput);

      } else if (language === 'javascript') {
        // JavaScript execution
        const customConsole = {
          log: (...args: any[]) => {
            logs.push(args.map(arg => {
              if (typeof arg === 'object' && arg !== null) {
                try {
                  return JSON.stringify(arg, null, 2);
                } catch (e) {
                  return String(arg);
                }
              }
              return String(arg);
            }).join(' '));
          },
          error: (...args: any[]) => {
            logs.push('Runtime Error: ' + args.join(' '));
          },
          warn: (...args: any[]) => {
            logs.push('Warning: ' + args.join(' '));
          }
        };

        const customPrompt = (msg?: string) => {
           return window.prompt(msg || "Input required:") || "";
        };

        // Capture standard output just in case
        const originalConsoleLog = console.log;
        const originalConsoleError = console.error;
        const originalConsoleWarn = console.warn;
        
        console.log = customConsole.log;
        console.error = customConsole.error;
        console.warn = customConsole.warn;

        try {
          // Execute code safely using eval to capture the last expression's value
          const execute = () => {
            const console = customConsole;
            const prompt = customPrompt;
            const print = customConsole.log;
            // We use direct eval so it executes in this local scope
            return eval(code);
          };
          
          const result = execute();
          
          if (result !== undefined) {
            let resultStr = String(result);
            if (typeof result === 'object' && result !== null) {
              try {
                resultStr = JSON.stringify(result, null, 2);
              } catch (e) {
                resultStr = String(result);
              }
            }
            logs.push(resultStr);
          }
          
          let finalOutput = logs.join('\n');
          if (!finalOutput) finalOutput = 'Code executed successfully (no output).';
          
          if (problem && problem.solution && code.includes(problem.solution.trim())) {
            finalOutput += '\n\nGreat job! You solved the problem.';
          }
          
          setOutput(finalOutput);
        } finally {
          // Restore console
          console.log = originalConsoleLog;
          console.error = originalConsoleError;
          console.warn = originalConsoleWarn;
        }
      } else if (language === 'html') {
        const blob = new Blob([code], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setOutput('HTML opened in a new tab for preview.');
      } else if (language === 'css') {
        setOutput('CSS is a styling language and cannot be executed standalone. Try using it within an HTML file.');
      } else {
        setOutput(`Execution for ${language.toUpperCase()} requires a backend environment, which is currently not configured in this browser-only version.\n\nThis editor provides syntax highlighting and formatting for ${language.toUpperCase()}, but you will need to run this code in a local IDE or a backend-supported environment.`);
      }
    } catch (err: any) {
      let errorMsg = 'Unknown Error';
      if (err) {
        errorMsg = err.message || err.toString();
      }
      
      if (language === 'python') {
        if (errorMsg.includes('IndentationError')) {
          errorMsg = 'Indentation Error: ' + errorMsg;
        } else if (errorMsg.includes('IndexError')) {
          errorMsg = 'Runtime Error (Array Out of Bound): ' + errorMsg;
        } else if (errorMsg.includes('SyntaxError')) {
          errorMsg = 'Compiler Error (Syntax Error): ' + errorMsg;
        } else if (!errorMsg.startsWith('Runtime Error')) {
          errorMsg = 'Runtime Error: ' + errorMsg;
        }
      } else {
        if (err instanceof SyntaxError) {
          errorMsg = `Compiler Error: ${errorMsg}`;
        } else if (!errorMsg.startsWith('Runtime Error') && !errorMsg.startsWith('Compiler Error')) {
          errorMsg = `Runtime Error: ${errorMsg}`;
        }
      }
      
      const finalOutput = logs.length > 0 
        ? logs.join('\n') + '\n\n' + errorMsg 
        : errorMsg;
        
      setOutput(finalOutput);
    } finally {
      setIsRunning(false);
    }
  };

  const resetCode = () => {
    setCode(getDefaultCode(language));
    setOutput('');
  };

  return (
    <div className="space-y-6">
      {problem && (
        <div className="bg-emerald-50 dark:bg-emerald-900/20 p-6 rounded-3xl border border-emerald-100 dark:border-emerald-900/30 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-emerald-900 dark:text-emerald-100">{problem.title}</h3>
          </div>
          <p className="text-sm text-emerald-800 dark:text-emerald-300 leading-relaxed">
            {problem.description}
          </p>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6 h-[500px]">
        {/* Editor */}
        <div className="bg-[#1e1e1e] rounded-3xl overflow-hidden border border-slate-800 flex flex-col shadow-2xl">
          <div className="px-4 py-3 bg-[#2d2d2d] border-b border-[#404040] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Code className="w-4 h-4 text-emerald-400" />
              <div className="relative">
                <select
                  value={language}
                  onChange={handleLanguageChange}
                  className="appearance-none bg-[#1e1e1e] border border-[#404040] text-slate-300 text-xs font-bold uppercase tracking-wider rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                  <option value="c">C</option>
                  <option value="cpp">C++</option>
                  <option value="html">HTML</option>
                  <option value="css">CSS</option>
                  <option value="sql">SQL</option>
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <button
              onClick={resetCode}
              className="p-1.5 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-white/5"
              title="Reset Code"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 relative">
            <Editor
              height="100%"
              language={language}
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
                padding: { top: 16, bottom: 16 },
                scrollBeyondLastLine: false,
                smoothScrolling: true,
                cursorBlinking: "smooth",
                cursorSmoothCaretAnimation: "on",
                formatOnPaste: true,
              }}
            />
          </div>
          <div className="p-4 bg-[#2d2d2d] border-t border-[#404040] flex justify-end">
            <button
              onClick={runCode}
              disabled={isRunning}
              className="px-6 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50"
            >
              {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              Run Code
            </button>
          </div>
        </div>

        {/* Output */}
        <div className="bg-[#1e1e1e] rounded-3xl overflow-hidden border border-[#404040] flex flex-col shadow-2xl">
          <div className="px-4 py-3 bg-[#2d2d2d] border-b border-[#404040] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Output Console</span>
            </div>
            {output && (
              <button
                onClick={() => setOutput('')}
                className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors px-2 py-1 rounded hover:bg-white/5"
              >
                Clear
              </button>
            )}
          </div>
          <div className={`flex-1 p-6 font-mono text-sm whitespace-pre-wrap overflow-auto ${
            output.startsWith('Error') || output.includes('Error:') || output.includes('Exception') 
              ? 'text-red-400' 
              : 'text-slate-300'
          }`}>
            {output || <span className="text-slate-500 italic">Run your code to see the output here...</span>}
          </div>
          {output && (
            <div className={`p-4 border-t flex items-center gap-2 text-xs font-bold ${
              output.startsWith('Error') || output.includes('Error:') || output.includes('Exception')
                ? 'bg-red-900/20 border-red-900/30 text-red-400'
                : 'bg-emerald-900/20 border-emerald-900/30 text-emerald-400'
            }`}>
              {output.startsWith('Error') || output.includes('Error:') || output.includes('Exception') ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {output.startsWith('Error') || output.includes('Error:') || output.includes('Exception') ? 'Execution Failed' : 'Execution Finished'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
