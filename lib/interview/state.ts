import type { ChatMessage } from "@/lib/interview/types";

export type InterviewPhase =
  | "opening"
  | "questioning"
  | "followup"
  | "wrapup";

const PHASE_INSTRUCTION: Record<InterviewPhase, string> = {
  opening:
    "当前阶段：开场。请只做一句简短自我介绍并说明面试目的，然后提出第一个问题。",
  questioning:
    "当前阶段：提问。请围绕岗位和简历提出递进的新问题，每次只问一个。",
  followup:
    "当前阶段：追问。请针对上一轮回答继续深挖，要求给出具体例子、数据和结果。",
  wrapup:
    "当前阶段：收尾。请给出一句礼貌总结，并提示候选人可以点击「结束并生成复盘报告」。"
};

/**
 * 根据当前对话推导面试阶段。
 * 这是无状态的显式状态机：每次请求按消息历史判断，避免多实例部署下的会话同步问题。
 */
export function derivePhase(messages: ChatMessage[]): InterviewPhase {
  const userCount = messages.filter((message) => message.role === "user").length;
  const assistantCount = messages.filter(
    (message) => message.role === "assistant"
  ).length;

  const lastUser =
    [...messages]
      .reverse()
      .find((message) => message.role === "user")?.content ?? "";

  if (/结束|复盘|就这样|差不多了|先到这里/.test(lastUser)) {
    return "wrapup";
  }

  if (userCount === 0 && assistantCount === 0) {
    return "opening";
  }

  if (userCount <= 1) {
    return "questioning";
  }

  return "followup";
}

export function phaseInstruction(phase: InterviewPhase): string {
  return PHASE_INSTRUCTION[phase];
}
