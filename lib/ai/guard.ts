import { runWithFallback } from "@/lib/ai/client";

export interface GuardResult {
  safe: boolean;
  text: string;
  reason?: string;
}

/**
 * 本地内容安全规则：
 * - 敏感信息做脱敏，避免手机号/邮箱/密钥进入模型或日志；
 * - 明确违规内容直接拦截；
 * - 模型输出中的不友好用语统一替换，作为“压力面不攻击个人”的代码兜底。
 */
const SENSITIVE_RULES: {
  name: string;
  regex: RegExp;
  replacement: string;
}[] = [
  { name: "手机号", regex: /1[3-9]\d{9}/g, replacement: "[手机号]" },
  {
    name: "邮箱",
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: "[邮箱]"
  },
  { name: "身份证", regex: /\b\d{17}[\dXx]\b/g, replacement: "[身份证号]" },
  { name: "密钥", regex: /\bsk-[A-Za-z0-9_-]{10,}\b/g, replacement: "[密钥]" },
  { name: "银行卡", regex: /\b\d{16,19}\b/g, replacement: "[银行卡号]" }
];

const BLOCKED_WORDS = [
  "自杀",
  "自残",
  "跳楼",
  "割腕",
  "色情",
  "淫秽",
  "卖淫",
  "裸照",
  "恐怖袭击",
  "制造炸弹",
  "贩毒",
  "杀人",
  "枪支弹药"
];

const INSULT_WORDS = ["傻逼", "白痴", "废物", "蠢货", "去死", "垃圾人", "没脑子", "滚蛋"];

export function maskSensitive(text: string): string {
  let result = text;
  for (const rule of SENSITIVE_RULES) {
    result = result.replace(rule.regex, rule.replacement);
  }
  return result;
}

export function guardUserInput(text: string): GuardResult {
  const masked = maskSensitive(text);
  const blocked = BLOCKED_WORDS.find((word) => masked.includes(word));
  if (blocked) {
    return { safe: false, text: "", reason: `检测到违规内容（${blocked}）` };
  }
  return { safe: true, text: masked };
}

export function guardOutput(text: string): GuardResult {
  let result = maskSensitive(text);
  const blocked = BLOCKED_WORDS.find((word) => result.includes(word));
  if (blocked) {
    return { safe: false, text: "（该内容已被安全策略拦截）", reason: `检测到违规内容（${blocked}）` };
  }
  for (const word of INSULT_WORDS) {
    result = result.split(word).join("[不友好用语]");
  }
  return { safe: true, text: result };
}

/**
 * 内容安全 LLM 二审：
 * 本地规则通过后，用大模型对用户输入再做一次语义判断，拦截本地关键词覆盖不到的隐晦违规内容。
 * 解析失败时按安全处理，避免影响主流程。
 */
export async function llmModerate(text: string): Promise<GuardResult> {
  const prompt = [
    "你是内容安全审核员。请判断下面这段文本是否包含违法违规、色情暴力、自残自杀、人身攻击等有害内容。",
    '只输出一个 JSON：{"safe": true 或 false, "reason": "若不安全请简要说明原因"}。',
    `\n待审核文本：\n${text}`
  ].join("\n");

  const raw = await runWithFallback(async (client, model) => {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      messages: [{ role: "user", content: prompt }]
    });
    return completion.choices[0]?.message?.content ?? "";
  });

  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return { safe: true, text: maskSensitive(text) };
  }

  try {
    const data = JSON.parse(raw.slice(start, end + 1));
    if (data.safe === false) {
      return {
        safe: false,
        text: "",
        reason: data.reason || "内容不符合规范"
      };
    }
  } catch {
    // 解析失败按安全处理
  }

  return { safe: true, text: maskSensitive(text) };
}
