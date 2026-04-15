import { describe, expect, test } from "bun:test"
import {
  resolveClaudeFamilyAlias,
  normalizeModelWithProvider,
  addProviderPrefix,
  CLAUDE_FAMILY_ALIASES,
} from "../src/utils/model"

describe("resolveClaudeFamilyAlias", () => {
  test("将裸别名解析为完整的 Claude 模型名称", () => {
    expect(resolveClaudeFamilyAlias("haiku")).toBe("claude-haiku-4-5")
    expect(resolveClaudeFamilyAlias("sonnet")).toBe("claude-sonnet-4-6")
    expect(resolveClaudeFamilyAlias("opus")).toBe("claude-opus-4-6")
  })

  test("非别名模型名称原样通过", () => {
    expect(resolveClaudeFamilyAlias("claude-sonnet-4-20250514")).toBe("claude-sonnet-4-20250514")
    expect(resolveClaudeFamilyAlias("gpt-5.4")).toBe("gpt-5.4")
    expect(resolveClaudeFamilyAlias("anthropic/claude-opus")).toBe("anthropic/claude-opus")
  })
})

describe("addProviderPrefix", () => {
  test("为 Claude 模型添加 anthropic/ 前缀", () => {
    expect(addProviderPrefix("claude-sonnet-4-6")).toBe("anthropic/claude-sonnet-4-6")
    expect(addProviderPrefix("claude-haiku-4-5")).toBe("anthropic/claude-haiku-4-5")
  })

  test("为 OpenAI 模型添加 openai/ 前缀", () => {
    expect(addProviderPrefix("gpt-5.4")).toBe("openai/gpt-5.4")
    expect(addProviderPrefix("o3-mini")).toBe("openai/o3-mini")
  })

  test("为 Google 模型添加 google/ 前缀", () => {
    expect(addProviderPrefix("gemini-2.0")).toBe("google/gemini-2.0")
  })

  test("为 Qwen 模型添加 qwen/ 前缀", () => {
    expect(addProviderPrefix("qwen-max")).toBe("qwen/qwen-max")
    expect(addProviderPrefix("qwen-3.5-plus")).toBe("qwen/qwen-3.5-plus")
  })

  test("为 MiniMax 模型添加 minimax/ 前缀", () => {
    expect(addProviderPrefix("minimax-m2.7")).toBe("minimax/minimax-m2.7")
    expect(addProviderPrefix("minimax-m2.5-highspeed")).toBe("minimax/minimax-m2.5-highspeed")
    expect(addProviderPrefix("MiniMax-M2.7")).toBe("minimax/MiniMax-M2.7")
  })

  test("未知模型默认使用 anthropic/ 前缀", () => {
    expect(addProviderPrefix("some-model")).toBe("anthropic/some-model")
  })

  test("已带前缀的模型原样通过", () => {
    expect(addProviderPrefix("anthropic/claude-opus")).toBe("anthropic/claude-opus")
    expect(addProviderPrefix("openai/gpt-5.4")).toBe("openai/gpt-5.4")
    expect(addProviderPrefix("google/gemini-2.0")).toBe("google/gemini-2.0")
  })
})

describe("normalizeModelWithProvider", () => {
  test("解析裸别名并添加提供者前缀", () => {
    expect(normalizeModelWithProvider("sonnet")).toBe("anthropic/claude-sonnet-4-6")
    expect(normalizeModelWithProvider("haiku")).toBe("anthropic/claude-haiku-4-5")
    expect(normalizeModelWithProvider("opus")).toBe("anthropic/claude-opus-4-6")
  })

  test("为完整 Claude 模型名称添加提供者前缀", () => {
    expect(normalizeModelWithProvider("claude-sonnet-4-20250514")).toBe("anthropic/claude-sonnet-4-20250514")
  })

  test("已带前缀的模型原样通过", () => {
    expect(normalizeModelWithProvider("anthropic/claude-opus")).toBe("anthropic/claude-opus")
    expect(normalizeModelWithProvider("google/gemini-2.0")).toBe("google/gemini-2.0")
  })
})

describe("导出的常量", () => {
  test("CLAUDE_FAMILY_ALIASES 覆盖全部三个层级", () => {
    expect(Object.keys(CLAUDE_FAMILY_ALIASES)).toEqual(["haiku", "sonnet", "opus"])
  })
})
