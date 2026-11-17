import fs from "node:fs/promises";
import path from "node:path";

const API_KEY = process.env.GLM_API_KEY || process.env.EMBEDDING_API_KEY;
const BASE_URL =
  process.env.EMBEDDING_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
const MODEL = process.env.EMBEDDING_MODEL || "embedding-3";
const REQUESTED_DIMENSIONS = Number(process.env.EMBEDDING_DIMENSIONS || 1024);
const BATCH_SIZE = 16;

if (!API_KEY) {
  console.error("缺少 GLM_API_KEY 或 EMBEDDING_API_KEY 环境变量");
  process.exit(1);
}

const root = process.cwd();
const bankPath = path.join(root, "data/question-bank.json");
const outputPath = path.join(root, "data/question-embeddings.json");
const bank = JSON.parse(await fs.readFile(bankPath, "utf8"));

function questionText(question) {
  return [
    question.question,
    ...question.skills,
    ...question.keywords,
    ...question.points,
    ...question.job,
    question.category
  ].join("；");
}

async function requestEmbeddings(texts, withDimensions) {
  const body = {
    model: MODEL,
    input: texts
  };
  if (withDimensions) body.dimensions = REQUESTED_DIMENSIONS;

  const res = await fetch(`${BASE_URL}/embeddings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Embedding API ${res.status}: ${text.slice(0, 600)}`);
  }

  const data = await res.json();
  const items = data.data;
  if (!Array.isArray(items) || items.length !== texts.length) {
    throw new Error("Embedding API 返回格式异常");
  }

  return items
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

async function embedBatch(texts) {
  try {
    return await requestEmbeddings(texts, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("400")) throw error;
    console.warn("dimensions 参数不被支持，改为默认维度重试");
    return requestEmbeddings(texts, false);
  }
}

const items = [];
for (let i = 0; i < bank.length; i += BATCH_SIZE) {
  const batch = bank.slice(i, i + BATCH_SIZE);
  const vectors = await embedBatch(batch.map(questionText));
  batch.forEach((question, index) => {
    items.push({ id: question.id, embedding: vectors[index] });
  });
  console.log(`已向量化 ${Math.min(i + BATCH_SIZE, bank.length)}/${bank.length}`);
  await new Promise((resolve) => setTimeout(resolve, 300));
}

const dimensions = items[0]?.embedding?.length ?? REQUESTED_DIMENSIONS;
const output = {
  model: MODEL,
  dimensions,
  generatedAt: new Date().toISOString(),
  items
};

await fs.writeFile(outputPath, JSON.stringify(output), "utf8");
console.log(`完成：${items.length} 道题，维度 ${dimensions}`);
