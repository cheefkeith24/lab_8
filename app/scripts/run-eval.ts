import { appendFile, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { generateMeal } from "../lib/meal-ai";

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { fields.push(field); field = ""; }
    else field += char;
  }
  fields.push(field);
  return fields;
}

const root = process.cwd();
const csvPath = resolve(root, "specs/ai-eval.csv");
const resultsPath = resolve(root, "specs/ai-eval-results.md");
const rows = (await readFile(csvPath, "utf8")).trim().split(/\r?\n/).slice(1)
  .filter(Boolean).map(parseCsvLine);
if (!process.env.ANTHROPIC_API_KEY || !process.env.ANTHROPIC_MODEL) {
  throw new Error("Set ANTHROPIC_API_KEY and ANTHROPIC_MODEL in your local environment before running the eval.");
}

let passed = 0;
let inputTokens = 0;
let outputTokens = 0;
const details: string[] = [];
for (const [id, input, expected, check] of rows) {
  const ingredients = input.split("|").map((item) => item.trim()).filter(Boolean);
  try {
    const { suggestion, usage } = await generateMeal(ingredients);
    inputTokens += usage.input_tokens;
    outputTokens += usage.output_tokens;
    const actual = suggestion.mealType;
    const ok = check === "exact match" && actual === expected;
    if (ok) passed++;
    details.push(`| ${id} | ${ok ? "PASS" : "FAIL"} | ${expected} | ${actual} |`);
    console.log(`${ok ? "PASS" : "FAIL"} ${id}: expected ${expected}; got ${actual}`);
  } catch (error) {
    details.push(`| ${id} | FAIL | ${expected} | error: ${error instanceof Error ? error.message : "unknown"} |`);
    console.log(`FAIL ${id}: request or validation error`);
  }
}
const date = new Date().toISOString().slice(0, 10);
let promptCommit = "unavailable";
try { promptCommit = execFileSync("git", ["rev-parse", "HEAD:app/prompts/meal-suggestion.md"], { cwd: root, encoding: "utf8" }).trim(); } catch { /* Prompt may not have been committed yet. */ }
const score = `${passed}/${rows.length} (${rows.length ? ((passed / rows.length) * 100).toFixed(1) : "0.0"}%)`;
console.log(`\nScore: ${score}; tokens: ${inputTokens} input, ${outputTokens} output`);
const report = `\n## Eval run — ${date}\n\n- Prompt commit: \`${promptCommit}\`\n- Score: **${score}**\n- Token usage: ${inputTokens} input, ${outputTokens} output\n- Note: label this run (baseline, prompt revision, or adversarial) and describe any prompt changes after reviewing the cases.\n\n| ID | Result | Expected | Actual |\n|---|---|---|---|\n${details.join("\n")}\n`;
await appendFile(resultsPath, report, "utf8");