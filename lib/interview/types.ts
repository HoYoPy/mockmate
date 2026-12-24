// 面试相关共享类型定义。

// 面试官风格：技术 / HR / 压力 / 群面。
export type Persona = "technical" | "hr" | "stress" | "group";

// 一次面试的配置：风格 + 简历 + 岗位 JD。
export interface InterviewConfig {
  persona: Persona;
  resume: string;
  jd: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  time?: string;
}

// 复盘报告五维评分键。
export type ReportDimensionKey =
  | "technical"
  | "project"
  | "communication"
  | "fit"
  | "soft";

export interface ReportDimension {
  key: ReportDimensionKey;
  label: string;
  score: number;
  comment: string;
}

export interface InterviewReport {
  totalScore: number;
  summary: string;
  dimensions: ReportDimension[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
}

export interface Question {
  id: string;
  category: string;
  job: string[];
  persona: Persona[];
  skills: string[];
  difficulty: number;
  keywords: string[];
  question: string;
  points: string[];
}

export interface GapAnalysis {
  matchScore: number;
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  likelyQuestions: string[];
  suggestions: string[];
}

export interface HistoryRecord {
  date: string;
  totalScore: number;
  dimensions: { key: ReportDimensionKey; label: string; score: number }[];
}
