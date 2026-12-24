import { analyzeImage } from "@/lib/ai/vision";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// 让视觉模型输出结构化字段，便于前端直接展示。
const VISION_PROMPT =
  "请识别这张图片中的招聘岗位 JD 内容，忽略水印和无关背景。只输出一个 JSON，字段为：岗位名称、工作职责、任职要求、加分项。若某字段不存在则填空字符串。";

// 把模型返回的 JSON 整理成更适合填入文本框的段落。
function formatVisionResult(raw: string): string {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");

  if (start !== -1 && end > start) {
    try {
      const data = JSON.parse(raw.slice(start, end + 1));
      const lines = [
        data["岗位名称"] ? `岗位名称：${data["岗位名称"]}` : "",
        data["工作职责"] ? `工作职责：${data["工作职责"]}` : "",
        data["任职要求"] ? `任职要求：${data["任职要求"]}` : "",
        data["加分项"] ? `加分项：${data["加分项"]}` : ""
      ].filter(Boolean);
      if (lines.length > 0) return lines.join("\n\n");
    } catch {
      // JSON 解析失败时退回原始文本
    }
  }

  return raw.trim();
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return Response.json({ error: "请上传图片" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json(
        { error: "图片不能超过 10MB，请压缩后重试" },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mime = file.type || "image/png";
    const dataUrl = `data:${mime};base64,${base64}`;

    const raw = await analyzeImage(dataUrl, VISION_PROMPT);
    const text = formatVisionResult(raw);

    if (!text) {
      return Response.json({ error: "未识别到有效内容" }, { status: 422 });
    }

    return Response.json({ text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "识别失败";
    return Response.json({ error: message }, { status: 500 });
  }
}
