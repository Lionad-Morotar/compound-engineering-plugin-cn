---
name: gemini-imagegen
description: 当使用 Gemini API (Nano Banana Pro) 生成和编辑图像时应使用此 skill。适用于根据文本提示词创建图像、编辑现有图像、应用风格迁移、生成带文字的 Logo、创建贴纸、产品样机或任何图像生成/处理任务。支持文生图、图像编辑、多轮优化以及从多张参考图像合成。
---

# Gemini 图像生成 (Nano Banana Pro)

使用 Google 的 Gemini API 生成和编辑图像。必须设置环境变量 `GEMINI_API_KEY`。

## 默认模型

| 模型 | 分辨率 | 最佳适用 |
|------|--------|----------|
| `gemini-3-pro-image-preview` | 1K-4K | 所有图像生成（默认） |

**注意：** 始终使用此 Pro 模型。仅在明确要求时才使用其他模型。

## 快速参考

### 默认设置
- **模型:** `gemini-3-pro-image-preview`
- **分辨率:** 1K（默认，选项：1K, 2K, 4K）
- **宽高比:** 1:1（默认）

### 可用宽高比
`1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `4:5`, `5:4`, `9:16`, `16:9`, `21:9`

### 可用分辨率
`1K` (默认), `2K`, `4K`

## 核心 API 模式

```python
import os
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

# 基础生成 (1K, 1:1 - 默认值)
response = client.models.generate_content(
    model="gemini-3-pro-image-preview",
    contents=["Your prompt here"],
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
    ),
)

for part in response.parts:
    if part.text:
        print(part.text)
    elif part.inline_data:
        image = part.as_image()
        image.save("output.png")
```

## 自定义分辨率与宽高比

```python
from google.genai import types

response = client.models.generate_content(
    model="gemini-3-pro-image-preview",
    contents=[prompt],
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
        image_config=types.ImageConfig(
            aspect_ratio="16:9",  # 宽屏格式
            image_size="2K"       # 更高分辨率
        ),
    )
)
```

### 分辨率示例

```python
# 1K (默认) - 快速，适合预览
image_config=types.ImageConfig(image_size="1K")

# 2K - 质量与速度平衡
image_config=types.ImageConfig(image_size="2K")

# 4K - 最高质量，较慢
image_config=types.ImageConfig(image_size="4K")
```

### 宽高比示例

```python
# 正方形 (默认)
image_config=types.ImageConfig(aspect_ratio="1:1")

# 横向宽屏
image_config=types.ImageConfig(aspect_ratio="16:9")

# 超宽全景
image_config=types.ImageConfig(aspect_ratio="21:9")

# 纵向
image_config=types.ImageConfig(aspect_ratio="9:16")

# 照片标准
image_config=types.ImageConfig(aspect_ratio="4:3")
```

## 编辑图像

将现有图像与文本提示词一起传入：

```python
from PIL import Image

img = Image.open("input.png")
response = client.models.generate_content(
    model="gemini-3-pro-image-preview",
    contents=["Add a sunset to this scene", img],
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
    ),
)
```

## 多轮优化

使用聊天进行迭代编辑：

```python
from google.genai import types

chat = client.chats.create(
    model="gemini-3-pro-image-preview",
    config=types.GenerateContentConfig(response_modalities=['TEXT', 'IMAGE'])
)

response = chat.send_message("Create a logo for 'Acme Corp'")
# 保存第一张图像...

response = chat.send_message("Make the text bolder and add a blue gradient")
# 保存优化后的图像...
```

## 提示词最佳实践

### 写实场景
包含相机细节：镜头类型、光线、角度、氛围。
> "A photorealistic close-up portrait, 85mm lens, soft golden hour light, shallow depth of field"

### 风格化艺术
明确指定风格：
> "A kawaii-style sticker of a happy red panda, bold outlines, cel-shading, white background"

### 图像中的文字
明确说明字体风格和位置：
> "Create a logo with text 'Daily Grind' in clean sans-serif, black and white, coffee bean motif"

### 产品样机
描述灯光设置和表面：
> "Studio-lit product photo on polished concrete, three-point softbox setup, 45-degree angle"

## 高级功能

### Google Search  grounding
基于实时数据生成图像：

```python
response = client.models.generate_content(
    model="gemini-3-pro-image-preview",
    contents=["Visualize today's weather in Tokyo as an infographic"],
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
        tools=[{"google_search": {}}]
    )
)
```

### 多张参考图像（最多 14 张）
组合多个来源的元素：

```python
response = client.models.generate_content(
    model="gemini-3-pro-image-preview",
    contents=[
        "Create a group photo of these people in an office",
        Image.open("person1.png"),
        Image.open("person2.png"),
        Image.open("person3.png"),
    ],
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
    ),
)
```

## 重要：文件格式与媒体类型

**关键：** Gemini API 默认返回 JPEG 格式的图像。保存时，请始终使用 `.jpg` 扩展名，以避免媒体类型不匹配。

```python
# 正确 - 使用 .jpg 扩展名 (Gemini 返回 JPEG)
image.save("output.jpg")

# 错误 - 会导致 "Image does not match media type" 错误
image.save("output.png")  # 创建了扩展名为 PNG 的 JPEG 文件！
```

### 转换为 PNG（如需要）

如果你确实需要 PNG 格式：

```python
from PIL import Image

# 使用 Gemini 生成
for part in response.parts:
    if part.inline_data:
        img = part.as_image()
        # 通过显式指定格式转换为 PNG
        img.save("output.png", format="PNG")
```

### 验证图像格式

使用 `file` 命令检查实际格式与扩展名是否一致：

```bash
file image.png
# 如果输出显示 "JPEG image data" - 请重命名为 .jpg！
```

## 备注

- 所有生成的图像都包含 SynthID 水印
- Gemini 默认返回 **JPEG 格式** - 请始终使用 `.jpg` 扩展名
- 纯图像模式 (`responseModalities: ["IMAGE"]`) 无法与 Google Search grounding 一起使用
- 对于编辑，以对话方式描述更改——模型理解语义遮罩
- 默认使用 1K 分辨率以获得速度；在质量关键时使用 2K/4K
