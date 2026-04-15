import { describe, expect, test, beforeAll, afterAll } from "bun:test"
import { promises as fs } from "fs"
import path from "path"
import os from "os"

const SCRIPT = path.join(
  process.cwd(),
  "plugins",
  "compound-engineering",
  "skills",
  "ce-demo-reel",
  "scripts",
  "capture-demo.py",
)

async function run(
  ...args: string[]
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(["python3", SCRIPT, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const exitCode = await proc.exited
  const stdout = await new Response(proc.stdout).text()
  const stderr = await new Response(proc.stderr).text()
  return { exitCode, stdout, stderr }
}

/** 创建一个最小有效 PNG（1x1 像素，纯色）。 */
function createTestPng(color: [number, number, number]): Buffer {
  const [r, g, b] = color

  // 原始 RGB 像素数据：1 行，过滤字节 0，然后是 RGB
  const rawData = Buffer.from([0, r, g, b])

  // 使用 zlib 压缩
  const compressed = Bun.deflateSync(rawData, { level: 0 })
  const cmf = 0x78
  const flg = 0x01
  let s1 = 1
  let s2 = 0
  for (const byte of rawData) {
    s1 = (s1 + byte) % 65521
    s2 = (s2 + s1) % 65521
  }
  const adler32 = Buffer.alloc(4)
  adler32.writeUInt32BE((s2 << 16) | s1)
  const zlibData = Buffer.concat([Buffer.from([cmf, flg]), compressed, adler32])

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const typeB = Buffer.from(type, "ascii")
    const body = Buffer.concat([typeB, data])
    const crc = crc32(body)
    const crcB = Buffer.alloc(4)
    crcB.writeUInt32BE(crc >>> 0)
    return Buffer.concat([len, body, crcB])
  }

  // IHDR: 1x1, 8-bit RGB（颜色类型 2）
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = 8  // bit depth
  ihdr[9] = 2  // color type: RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlibData),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

// --- 预检 ---

describe("capture-evidence.py", () => {
  describe("preflight", () => {
    test("返回包含工具可用性的 JSON", async () => {
      const { exitCode, stdout } = await run("preflight")
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result).toHaveProperty("agent_browser")
      expect(result).toHaveProperty("vhs")
      expect(result).toHaveProperty("silicon")
      expect(result).toHaveProperty("ffmpeg")
      expect(result).toHaveProperty("ffprobe")
      expect(typeof result.ffmpeg).toBe("boolean")
    })
  })

  // --- 检测 ---

  describe("detect", () => {
    let tmpDir: string

    beforeAll(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "evidence-detect-"))
    })

    afterAll(async () => {
      if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true })
    })

    test("从包含 react 的 package.json 检测 web-app", async () => {
      const dir = path.join(tmpDir, "webapp")
      await fs.mkdir(dir)
      await fs.writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ dependencies: { react: "^18.0.0" } }),
      )
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("web-app")
    })

    test("从包含 bin 字段的 package.json 检测 cli-tool", async () => {
      const dir = path.join(tmpDir, "clitool")
      await fs.mkdir(dir)
      await fs.writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ bin: { mycli: "./cli.js" } }),
      )
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("cli-tool")
    })

    test("从 electron 依赖检测 desktop-app", async () => {
      const dir = path.join(tmpDir, "electron")
      await fs.mkdir(dir)
      await fs.writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ devDependencies: { electron: "^28.0.0", react: "^18.0.0" } }),
      )
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("desktop-app")
    })

    test("当 manifest 存在但没有 web/CLI 信号时检测为 library", async () => {
      const dir = path.join(tmpDir, "lib")
      await fs.mkdir(dir)
      await fs.writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ name: "my-utils", version: "1.0.0" }),
      )
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("library")
    })

    test("当没有 manifest 时检测为 text-only", async () => {
      const dir = path.join(tmpDir, "textonly")
      await fs.mkdir(dir)
      await fs.writeFile(path.join(dir, "README.md"), "# Hello")
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("text-only")
    })

    test("electron 优先级高于 web-app", async () => {
      const dir = path.join(tmpDir, "electron-react")
      await fs.mkdir(dir)
      await fs.writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ dependencies: { react: "^18.0.0" }, devDependencies: { electron: "^28.0.0" } }),
      )
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("desktop-app")
    })

    test("从包含 rails 的 Gemfile 检测 web-app", async () => {
      const dir = path.join(tmpDir, "rails")
      await fs.mkdir(dir)
      await fs.writeFile(path.join(dir, "Gemfile"), 'gem "rails", "~> 7.0"')
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("web-app")
    })

    test("从包含 cmd/ 目录的 go.mod 检测 cli-tool", async () => {
      const dir = path.join(tmpDir, "gocli")
      await fs.mkdir(dir)
      await fs.writeFile(path.join(dir, "go.mod"), "module example.com/mycli\n\ngo 1.21")
      await fs.mkdir(path.join(dir, "cmd"))
      const { exitCode, stdout } = await run("detect", "--repo-root", dir)
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.type).toBe("cli-tool")
    })
  })

  // --- 推荐 ---

  describe("recommend", () => {
    const allTools = '{"agent_browser":true,"vhs":true,"silicon":true,"ffmpeg":true,"ffprobe":true}'
    const noTools = '{"agent_browser":false,"vhs":false,"silicon":false,"ffmpeg":false,"ffprobe":false}'

    test("有 browser + ffmpeg 的 web-app 推荐 browser-reel", async () => {
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "web-app", "--change-type", "states", "--tools", allTools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.recommended).toBe("browser-reel")
    })

    test("有 motion + vhs 的 cli-tool 推荐 terminal-recording", async () => {
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "cli-tool", "--change-type", "motion", "--tools", allTools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.recommended).toBe("terminal-recording")
    })

    test("有 states + silicon 的 cli-tool 推荐 screenshot-reel", async () => {
      const tools = '{"agent_browser":false,"vhs":false,"silicon":true,"ffmpeg":true,"ffprobe":true}'
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "cli-tool", "--change-type", "states", "--tools", tools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.recommended).toBe("screenshot-reel")
    })

    test("library 始终推荐 static-screenshots", async () => {
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "library", "--change-type", "states", "--tools", allTools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.recommended).toBe("static-screenshots")
    })

    test("没有可用工具时始终回退到 static-screenshots", async () => {
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "cli-tool", "--change-type", "motion", "--tools", noTools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.recommended).toBe("static-screenshots")
    })

    test("available 列表仅包含拥有对应工具的层级", async () => {
      const tools = '{"agent_browser":false,"vhs":true,"silicon":false,"ffmpeg":true,"ffprobe":true}'
      const { exitCode, stdout } = await run(
        "recommend", "--project-type", "cli-tool", "--change-type", "motion", "--tools", tools,
      )
      expect(exitCode).toBe(0)
      const result = JSON.parse(stdout.trim())
      expect(result.available).toContain("terminal-recording")
      expect(result.available).toContain("static-screenshots")
      expect(result.available).not.toContain("browser-reel")
      expect(result.available).not.toContain("screenshot-reel")
    })
  })

  // --- stitch 参数校验 ---

  describe("stitch arg validation", () => {
    test("不带参数的 stitch 失败", async () => {
      const { exitCode, stderr } = await run("stitch")
      expect(exitCode).not.toBe(0)
    })

    test("缺少帧文件时 stitch 失败", async () => {
      const { exitCode, stderr } = await run(
        "stitch", "out.gif", "/tmp/nonexistent-frame-abc123.png",
      )
      expect(exitCode).toBe(1)
      expect(stderr).toContain("Frame not found")
    })

    test("缺少文件时 upload 失败", async () => {
      const { exitCode, stderr } = await run(
        "upload", "/tmp/nonexistent-file-abc123.gif",
      )
      expect(exitCode).toBe(1)
      expect(stderr).toContain("File not found")
    })
  })

  // --- stitch 集成（需要 ffmpeg） ---

  describe("stitch integration", () => {
    let tmpDir: string
    let hasFFmpeg: boolean

    beforeAll(async () => {
      const proc = Bun.spawn(["which", "ffmpeg"], {
        stdout: "pipe",
        stderr: "pipe",
      })
      hasFFmpeg = (await proc.exited) === 0

      if (!hasFFmpeg) return

      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "evidence-test-"))

      const red = createTestPng([255, 0, 0])
      const green = createTestPng([0, 255, 0])
      const blue = createTestPng([0, 0, 255])

      await fs.writeFile(path.join(tmpDir, "frame1.png"), red)
      await fs.writeFile(path.join(tmpDir, "frame2.png"), green)
      await fs.writeFile(path.join(tmpDir, "frame3.png"), blue)
    })

    afterAll(async () => {
      if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true })
    })

    test("将帧拼接为 GIF", async () => {
      if (!hasFFmpeg) {
        console.log("Skipping: ffmpeg not available")
        return
      }

      const output = path.join(tmpDir, "output.gif")
      const { exitCode, stdout } = await run(
        "stitch", "--duration", "0.5", output,
        path.join(tmpDir, "frame1.png"),
        path.join(tmpDir, "frame2.png"),
      )

      expect(exitCode).toBe(0)
      expect(stdout).toContain("Stitching 2 frames")
      expect(stdout).toContain("Created:")

      const stat = await fs.stat(output)
      expect(stat.size).toBeGreaterThan(0)

      const header = Buffer.alloc(6)
      const fh = await fs.open(output, "r")
      await fh.read(header, 0, 6)
      await fh.close()
      expect(header.toString("ascii").startsWith("GIF")).toBe(true)
    })

    test("将 3 帧拼接为 GIF", async () => {
      if (!hasFFmpeg) {
        console.log("Skipping: ffmpeg not available")
        return
      }

      const output = path.join(tmpDir, "output3.gif")
      const { exitCode, stdout } = await run(
        "stitch", "--duration", "0.5", output,
        path.join(tmpDir, "frame1.png"),
        path.join(tmpDir, "frame2.png"),
        path.join(tmpDir, "frame3.png"),
      )

      expect(exitCode).toBe(0)
      expect(stdout).toContain("Stitching 3 frames")
    })

    test("未指定 --duration 时使用默认时长", async () => {
      if (!hasFFmpeg) {
        console.log("Skipping: ffmpeg not available")
        return
      }

      const output = path.join(tmpDir, "output-default-dur.gif")
      const { exitCode, stdout } = await run(
        "stitch", output,
        path.join(tmpDir, "frame1.png"),
        path.join(tmpDir, "frame2.png"),
      )

      expect(exitCode).toBe(0)
      expect(stdout).toContain("Created:")
    })
  })
})
