import fs from "node:fs/promises";
import path from "node:path";

const API_KEY = process.env.GLM_API_KEY || process.env.EMBEDDING_API_KEY;
const BASE_URL =
  process.env.EMBEDDING_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
const MODEL = process.env.EMBEDDING_MODEL || "embedding-3";

if (!API_KEY) {
  console.error("缺少 GLM_API_KEY 或 EMBEDDING_API_KEY");
  process.exit(1);
}

const root = process.cwd();
const bank = JSON.parse(
  await fs.readFile(path.join(root, "data/question-bank.json"), "utf8")
);
const embeddings = JSON.parse(
  await fs.readFile(path.join(root, "data/question-embeddings.json"), "utf8")
);

const query =
  process.argv.slice(2).join(" ") ||
  "我是前端开发，会 React 和性能优化，想找前端岗位";

const ROLE_KEYWORDS = [
  { role: "前端", terms: ["前端", "react", "vue", "页面", "组件", "web"] },
  { role: "后端", terms: ["后端", "服务端", "接口", "数据库", "java", "spring", "go"] },
  { role: "AI", terms: ["ai", "大模型", "llm", "rag", "agent", "机器学习", "深度学习"] },
  { role: "算法", terms: ["算法", "模型", "推理", "训练"] },
  { role: "数据", terms: ["数据分析", "数据仓库", "埋点", "指标", "用户画像"] },
  { role: "测试", terms: ["测试", "用例", "qa", "自动化测试"] },
  { role: "运维", terms: ["运维", "部署", "docker", "k8s", "ci/cd"] },
  { role: "安全", terms: ["安全", "xss", "csrf", "漏洞", "渗透"] },
  { role: "移动端", terms: ["移动端", "小程序", "android", "ios", "app"] },
  { role: "产品", terms: ["产品经理", "需求分析", "用户增长", "原型"] }
];

function roleBoost(question, text) {
  const lower = text.toLowerCase();
  for (const { role, terms } of ROLE_KEYWORDS) {
    if (terms.some((term) => lower.includes(term)) && question.job.includes(role)) {
      return 0.08;
    }
  }
  return 0;
}

function cosine(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const res = await fetch(`${BASE_URL}/embeddings`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${API_KEY}`
  },
  body: JSON.stringify({
    model: MODEL,
    input: query,
    dimensions: embeddings.dimensions
  })
});

if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}

const data = await res.json();
const queryVector = data.data[0].embedding;
const byId = new Map(
  embeddings.items.map((item) => [item.id, item.embedding])
);

const scored = bank
  .map((question) => {
    let keywordHits = 0;
    for (const keyword of question.keywords) {
      if (query.toLowerCase().includes(keyword.toLowerCase())) keywordHits++;
    }
    const personaBoost = question.persona.includes("technical") ? 0.05 : 0;
    const score =
      cosine(queryVector, byId.get(question.id)) * 0.85 +
      Math.min(keywordHits, 5) * 0.06 +
      personaBoost +
      roleBoost(question, query);
    return { question, score };
  })
  .sort((a, b) => b.score - a.score)
  .slice(0, 8);

console.log(`查询：${query}\n`);
for (const item of scored) {
  console.log(
    `${item.score.toFixed(3)}  ${item.question.id}  ${item.question.job.join("/")}  ${item.question.question}`
  );
}
