import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

import {
  createClient,
  getModelConfigs,
  runWithFallback
} from "@/lib/ai/client";
import { guardOutput, guardUserInput, llmModerate } from "@/lib/ai/guard";
import { estimateTokens } from "@/lib/ai/tokens";
import { runAgentLoop } from "@/lib/interview/agent";
import { buildSystemPrompt } from "@/lib/interview/prompts";
import { derivePhase, phaseInstruction } from "@/lib/interview/state";
import { retrieveQuestions } from "@/lib/rag";
import type { ChatMessage, InterviewConfig } from "@/lib/interview/types";

export const runtime = "nodejs";

const MAX_OUTPUT_CHARS = 3000;
const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache",
  Connection: "keep-alive"
};

const AGENT_INSTRUCTION =
  "你可以按需调用工具来规范面试流程：先用 evaluate_answer 评估上一轮回答，再用 pick_next_question 从题库选题，覆盖足够维度后用 finish_interview 收尾。每次只输出一个问题，不要一次问多个。";

function encodeSSE(text: string): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(text)}\n\n`);
}

// 把一段完整文本按小块转成 SSE 事件，前端可保持流式渲染体验。
function streamText(text: string): Response {
  const encoder = new TextEncoder();
  const safe = guardOutput(text);
  const output = safe.text.slice(0, MAX_OUTPUT_CHARS);
  const estimatedTokens = estimateTokens(output);
  const chunkSize = 3;

  console.log(
    `[chat:agent] chars=${output.length} estimated_tokens=${estimatedTokens}`
  );

  const readable = new ReadableStream({
    async start(controller) {
      for (let i = 0; i < output.length; i += chunkSize) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(output.slice(i, i + chunkSize))}\n\n`)
        );
      }
      controller.close();
    }
  });

  return new Response(readable, {
    headers: { ...SSE_HEADERS, "X-Estimated-Tokens": String(estimatedTokens) }
  });
}

// Agent 不可用时，回退到普通模型流式补全；同样使用 SSE 协议。
async function streamFallback(
  history: ChatCompletionMessageParam[]
): Promise<Response> {
  for (const config of getModelConfigs()) {
    const client = createClient(config);
    try {
      const stream = await client.chat.completions.create({
        model: config.model,
        stream: true,
        temperature: 0.7,
        messages: history
      });

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          try {
            let total = 0;
            let accumulated = "";
            for await (const chunk of stream) {
              const delta = chunk.choices[0]?.delta?.content ?? "";
              if (!delta) continue;
              const safe = guardOutput(delta);
              if (safe.safe && total + safe.text.length <= MAX_OUTPUT_CHARS) {
                controller.enqueue(encodeSSE(safe.text));
                total += safe.text.length;
                accumulated += safe.text;
              }
            }
            console.log(
              `[chat:fallback] chars=${total} estimated_tokens=${estimateTokens(accumulated)}`
            );
          } catch (error) {
            controller.error(error);
          } finally {
            controller.close();
          }
        }
      });

      return new Response(readable, { headers: SSE_HEADERS });
    } catch {
      // 当前模型失败，尝试下一个 fallback
    }
  }

  throw new Error("所有模型均不可用");
}

/**
 * 面试对话主入口：
 * 1. 内容安全过滤；
 * 2. RAG 检索并注入提示词；
 * 3. 优先走工具调用 Agent；
 * 4. Agent 失败时回退到普通流式对话。
 */
export async function POST(req: Request) {
  try {
    const { messages, config } = (await req.json()) as ChatRequestBody;
    const safeConfig: InterviewConfig = config ?? {
      persona: "technical",
      resume: "",
      jd: ""
    };

    const references = await retrieveQuestions(safeConfig);
    const phase = derivePhase(messages);
    const system = [
      buildSystemPrompt(safeConfig, references),
      phaseInstruction(phase),
      AGENT_INSTRUCTION
    ].join("\n\n");
    console.log(`[chat:phase] ${phase}`);

    const guardedMessages: ChatMessage[] = [];
    for (const message of messages) {
      if (message.role === "user") {
        const guarded = guardUserInput(message.content);
        if (!guarded.safe) {
          return Response.json({ error: guarded.reason }, { status: 400 });
        }
        guardedMessages.push({ role: "user", content: guarded.text });
      } else {
        guardedMessages.push(message);
      }
    }

    // LLM 二次审核（默认开启，可用 ENABLE_LLM_MODERATION=false 关闭）。
    if (process.env.ENABLE_LLM_MODERATION !== "false") {
      const lastUser = [...guardedMessages]
        .reverse()
        .find((message) => message.role === "user");
      if (lastUser) {
        const moderated = await llmModerate(lastUser.content);
        if (!moderated.safe) {
          return Response.json({ error: moderated.reason }, { status: 400 });
        }
        lastUser.content = moderated.text;
      }
    }

    const history: ChatCompletionMessageParam[] = [
      { role: "system", content: system },
      ...guardedMessages.map(
        (m) =>
          ({ role: m.role, content: m.content }) as ChatCompletionMessageParam
      )
    ];

    let finalText: string | null = null;
    try {
      finalText = await runWithFallback((client, model) =>
        runAgentLoop(client, model, history, references)
      );
    } catch {
      finalText = null;
    }

    if (finalText) {
      return streamText(finalText);
    }

    return await streamFallback(history);
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知错误";
    return Response.json({ error: message }, { status: 500 });
  }
}

interface ChatRequestBody {
  messages: ChatMessage[];
  config: InterviewConfig;
}
