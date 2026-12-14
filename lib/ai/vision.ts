/**
 * 调用智谱视觉模型（默认 GLM-4.6V-Flash）识别图片。
 * 图片以 base64 data URL 传入，模型名可通过 VISION_MODEL 覆盖。
 */
export async function analyzeImage(
  dataUrl: string,
  prompt: string
): Promise<string> {
  const apiKey = process.env.GLM_API_KEY || process.env.EMBEDDING_API_KEY;
  const baseURL =
    process.env.VISION_BASE_URL || "https://open.bigmodel.cn/api/paas/v4";
  const model = process.env.VISION_MODEL || "glm-4.6v-flash";

  if (!apiKey) {
    throw new Error("缺少 GLM_API_KEY / EMBEDDING_API_KEY");
  }

  const res = await fetch(`${baseURL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: dataUrl } }
          ]
        }
      ]
    })
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`视觉模型调用失败 ${res.status}: ${detail.slice(0, 300)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}
