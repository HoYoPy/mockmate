import questionBank from "@/data/question-bank.json";
import embeddingsJson from "@/data/question-embeddings.json";

import type { InterviewConfig, Question } from "@/lib/interview/types";
import type { RetrievedQuestion } from "@/lib/rag/vector-retriever";

interface EmbeddingItem {
  id: string;
  embedding: number[];
}

interface EmbeddingData {
  model: string;
  dimensions: number;
  generatedAt: string;
  items: EmbeddingItem[];
}

const embeddingsData = embeddingsJson as unknown as EmbeddingData;

const API_KEY = process.env.GLM_API_KEY || process.env.EMBEDDING_API_KEY;
const BASE_URL =
  process.env.EMBEDDING_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
const MODEL = process.env.EMBEDDING_MODEL || "embedding-3";

// 同一份简历/JD 在一次会话中会被多次检索，缓存查询向量避免重复调用 embedding API。
const queryEmbeddingCache = new Map<string, number[]>();

// 岗位角色词：查询里出现对应词时，提升该岗位题目的排序。
const ROLE_KEYWORDS: { role: string; terms: string[] }[] = [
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

function roleBoost(question: Question, queryText: string): number {
  const lower = queryText.toLowerCase();
  for (const { role, terms } of ROLE_KEYWORDS) {
    const matched = terms.some((term) => lower.includes(term));
    if (matched && question.job.includes(role)) {
      return 0.08;
    }
  }
  return 0;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const length = Math.min(a.length, b.length);

  for (let i = 0; i < length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function requestEmbedding(
  text: string,
  withDimensions: boolean
): Promise<number[]> {
  if (!API_KEY) {
    throw new Error("缺少 GLM_API_KEY / EMBEDDING_API_KEY");
  }

  const body: Record<string, unknown> = {
    model: MODEL,
    input: text
  };
  if (withDimensions && embeddingsData.dimensions > 0) {
    body.dimensions = embeddingsData.dimensions;
  }

  const res = await fetch(`${BASE_URL}/embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Embedding API ${res.status}: ${detail.slice(0, 300)}`);
  }

  const data = await res.json();
  const vector = data?.data?.[0]?.embedding;
  if (!Array.isArray(vector)) {
    throw new Error("Embedding API 返回格式异常");
  }
  return vector as number[];
}

async function embedQuery(text: string): Promise<number[]> {
  try {
    return await requestEmbedding(text, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("400")) throw error;
    const vector = await requestEmbedding(text, false);
    if (
      embeddingsData.dimensions > 0 &&
      vector.length !== embeddingsData.dimensions
    ) {
      throw new Error(
        `Embedding 维度不一致：题库 ${embeddingsData.dimensions}，查询 ${vector.length}`
      );
    }
    return vector;
  }
}

/**
 * 语义向量检索：
 * 题库 embedding 离线预计算并随项目打包；运行时只对“简历 + JD”调用一次 embedding API，
 * 再与题库向量做余弦相似度，并叠加关键词命中和面试官风格权重。
 */
export async function retrieveQuestionsSemantic(
  config: InterviewConfig,
  limit = 6
): Promise<RetrievedQuestion[]> {
  if (embeddingsData.items.length === 0) {
    throw new Error("题库 embedding 尚未生成");
  }

  const queryText = [config.resume, config.jd].filter(Boolean).join("\n");
  if (!queryText.trim()) {
    throw new Error("简历和 JD 为空，无法语义检索");
  }

  const cacheKey = `${config.resume}::${config.jd}`;
  let queryVector = queryEmbeddingCache.get(cacheKey);
  if (!queryVector) {
    queryVector = await embedQuery(queryText);
    if (queryEmbeddingCache.size >= 20) {
      queryEmbeddingCache.clear();
    }
    queryEmbeddingCache.set(cacheKey, queryVector);
  }
  const byId = new Map(
    embeddingsData.items.map((item) => [item.id, item.embedding])
  );

  const scored = (questionBank as Question[])
    .map((question) => {
      const embedding = byId.get(question.id);
      if (!embedding) return { question, score: 0 };

      const similarity = cosine(queryVector, embedding);
      let keywordHits = 0;
      for (const keyword of question.keywords) {
        if (queryText.toLowerCase().includes(keyword.toLowerCase())) {
          keywordHits += 1;
        }
      }

      const personaMatches =
        config.persona === "group" || question.persona.includes(config.persona);
      const personaBoost = personaMatches ? 0.05 : 0;
      const jobBoost = roleBoost(question, queryText);
      const score =
        similarity * 0.85 +
        Math.min(keywordHits, 5) * 0.06 +
        personaBoost +
        jobBoost;

      return { question, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => ({
    id: entry.question.id,
    category: entry.question.category,
    question: entry.question.question,
    points: entry.question.points,
    score: entry.score
  }));
}
