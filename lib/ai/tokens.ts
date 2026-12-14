/**
 * 轻量 token 估算：
 * 中文按“一个汉字约 1 token”，英文/数字按“一个单词约 1.3 token”粗略估算。
 * 用于成本观测和单次输出预算，不追求精确，精确统计可接入 tiktoken 或服务端 usage。
 */
export function estimateTokens(text: string): number {
  const chinese = (text.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  const latinWords = (text.match(/[a-zA-Z0-9]+/g) ?? []).length;
  return Math.ceil(chinese + latinWords * 1.3);
}
