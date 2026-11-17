import questionBank from "@/data/question-bank.json";

import { retrieveQuestionsSemantic } from "@/lib/rag/embedding-retriever";
import { retrieveQuestions as retrieveLexical } from "@/lib/rag/vector-retriever";
import type { InterviewConfig, Question } from "@/lib/interview/types";

/**
 * 优先使用语义 embedding 检索；
 * 如果 embedding 接口不可用、题库向量缺失或维度不一致，则自动回退到 TF-IDF。
 */
export async function retrieveQuestions(
  config: InterviewConfig,
  limit = 6
) {
  try {
    const semantic = await retrieveQuestionsSemantic(config, limit);
    if (semantic.length > 0) {
      return semantic;
    }
  } catch (error) {
    console.warn(
      "[rag] 语义检索失败，回退到 TF-IDF：",
      error instanceof Error ? error.message : error
    );
  }

  return retrieveLexical(config, questionBank as Question[], limit);
}
