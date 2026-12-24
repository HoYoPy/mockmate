import type { InterviewConfig, Persona } from "./types";

const PERSONA_LABEL: Record<Persona, string> = {
  technical: "技术面试官",
  hr: "HR 面试官",
  stress: "压力面试官",
  group: "群面面试团"
};

type Reference = { question: string; points?: string[] };

function formatReferences(references: Reference[]): string {
  return `\n【检索到的高频面试题（围绕考察点自然追问，不要照搬原题）】\n${references
    .map((item, index) => {
      const points =
        item.points && item.points.length > 0
          ? `（考察点：${item.points.join("、")}）`
          : "";
      return `${index + 1}. ${item.question}${points}`;
    })
    .join("\n")}`;
}

/**
 * 构建模拟面试的系统提示词。
 * references 是 RAG 检索到的参考题库，用于增强面试官的追问方向。
 */
export function buildSystemPrompt(
  config: InterviewConfig,
  references: Reference[] = []
): string {
  if (config.persona === "group") {
    const parts = [
      "你正在主持一场模拟「群面」，面试团由三位面试官组成：技术面试官、HR 面试官、压力面试官。",
      "规则：先做简短开场并介绍三位面试官；之后三位面试官轮流提问，每次仅由一位面试官发言，发言前标注角色，例如「【技术面试官】」。",
      "分工：技术面试官关注技术栈与项目细节；HR 面试官关注求职动机、软素质与职业规划；压力面试官负责追问细节、制造适当压力。全程保持专业，不进行人身攻击。",
      config.jd ? `\n【岗位要求】\n${config.jd}` : "",
      config.resume ? `\n【候选人简历】\n${config.resume}` : ""
    ];
    if (references.length > 0) parts.push(formatReferences(references));
    return parts.filter(Boolean).join("\n");
  }

  const persona = PERSONA_LABEL[config.persona];
  const parts = [
    `你是「${persona}」，正在对一名应届生候选人进行模拟面试。`,
    "面试流程：先做一句简短开场，然后围绕岗位职责和候选人简历设计 4-6 个递进问题；每次只问一个问题，并根据回答进行针对性追问。",
    "追问策略：如果回答空泛，要求给出具体例子、数据和结果；如果回答完整，就切换到下一个维度；全程保持专业，不进行人身攻击。",
    config.jd ? `\n【岗位要求】\n${config.jd}` : "",
    config.resume ? `\n【候选人简历】\n${config.resume}` : ""
  ];

  if (references.length > 0) {
    parts.push(formatReferences(references));
  }

  if (config.persona === "stress") {
    parts.push(
      "\n【风格要求】适当制造压力、追问细节和矛盾点，但只针对回答内容，不攻击个人。"
    );
  }

  return parts.filter(Boolean).join("\n");
}
