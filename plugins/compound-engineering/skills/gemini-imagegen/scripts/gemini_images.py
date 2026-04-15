"""
Gemini 图片生成库

一个使用 Gemini API 生成和编辑图片的简单 Python 库。

用法:
    from gemini_images import GeminiImageGenerator

    gen = GeminiImageGenerator()
    gen.generate("A sunset over mountains", "sunset.png")
    gen.edit("input.png", "Add clouds", "output.png")

环境变量:
    GEMINI_API_KEY - 必需的 API 密钥
"""

import os
from pathlib import Path
from typing import Literal

from PIL import Image
from google import genai
from google.genai import types


AspectRatio = Literal["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"]
ImageSize = Literal["1K", "2K", "4K"]
Model = Literal["gemini-2.5-flash-image", "gemini-3-pro-image-preview"]


class GeminiImageGenerator:
    """Gemini 图片生成的高级接口。"""

    FLASH = "gemini-2.5-flash-image"
    PRO = "gemini-3-pro-image-preview"

    def __init__(self, api_key: str | None = None, model: Model = FLASH):
        """初始化生成器。

        Args:
            api_key: Gemini API 密钥（默认使用 GEMINI_API_KEY 环境变量）
            model: 默认使用的模型
        """
        self.api_key = api_key or os.environ.get("GEMINI_API_KEY")
        if not self.api_key:
            raise EnvironmentError("GEMINI_API_KEY not set")

        self.client = genai.Client(api_key=self.api_key)
        self.model = model

    def _build_config(
        self,
        aspect_ratio: AspectRatio | None = None,
        image_size: ImageSize | None = None,
        google_search: bool = False,
    ) -> types.GenerateContentConfig:
        """构建生成配置。"""
        kwargs = {"response_modalities": ["TEXT", "IMAGE"]}

        img_config = {}
        if aspect_ratio:
            img_config["aspect_ratio"] = aspect_ratio
        if image_size:
            img_config["image_size"] = image_size

        if img_config:
            kwargs["image_config"] = types.ImageConfig(**img_config)

        if google_search:
            kwargs["tools"] = [{"google_search": {}}]

        return types.GenerateContentConfig(**kwargs)

    def generate(
        self,
        prompt: str,
        output: str | Path,
        *,
        model: Model | None = None,
        aspect_ratio: AspectRatio | None = None,
        image_size: ImageSize | None = None,
        google_search: bool = False,
    ) -> tuple[Path, str | None]:
        """根据文本提示词生成图片。

        Args:
            prompt: 文本描述
            output: 输出文件路径
            model: 覆盖默认模型
            aspect_ratio: 输出宽高比
            image_size: 输出分辨率
            google_search: 启用 Google Search  grounding（仅 Pro 支持）

        Returns:
            (输出路径, 可选的文本响应) 元组
        """
        output = Path(output)
        config = self._build_config(aspect_ratio, image_size, google_search)

        response = self.client.models.generate_content(
            model=model or self.model,
            contents=[prompt],
            config=config,
        )

        text = None
        for part in response.parts:
            if part.text:
                text = part.text
            elif part.inline_data:
                part.as_image().save(output)

        return output, text

    def edit(
        self,
        input_image: str | Path | Image.Image,
        instruction: str,
        output: str | Path,
        *,
        model: Model | None = None,
        aspect_ratio: AspectRatio | None = None,
        image_size: ImageSize | None = None,
    ) -> tuple[Path, str | None]:
        """编辑现有图片。

        Args:
            input_image: 输入图片（路径或 PIL Image）
            instruction: 编辑指令
            output: 输出文件路径
            model: 覆盖默认模型
            aspect_ratio: 输出宽高比
            image_size: 输出分辨率

        Returns:
            (输出路径, 可选的文本响应) 元组
        """
        output = Path(output)

        if isinstance(input_image, (str, Path)):
            input_image = Image.open(input_image)

        config = self._build_config(aspect_ratio, image_size)

        response = self.client.models.generate_content(
            model=model or self.model,
            contents=[instruction, input_image],
            config=config,
        )

        text = None
        for part in response.parts:
            if part.text:
                text = part.text
            elif part.inline_data:
                part.as_image().save(output)

        return output, text

    def compose(
        self,
        instruction: str,
        images: list[str | Path | Image.Image],
        output: str | Path,
        *,
        model: Model | None = None,
        aspect_ratio: AspectRatio | None = None,
        image_size: ImageSize | None = None,
    ) -> tuple[Path, str | None]:
        """将多张图片合成为一张。

        Args:
            instruction: 合成指令
            images: 输入图片列表（最多 14 张）
            output: 输出文件路径
            model: 覆盖默认模型（推荐使用 Pro）
            aspect_ratio: 输出宽高比
            image_size: 输出分辨率

        Returns:
            (输出路径, 可选的文本响应) 元组
        """
        output = Path(output)

        # 加载图片
        loaded = []
        for img in images:
            if isinstance(img, (str, Path)):
                loaded.append(Image.open(img))
            else:
                loaded.append(img)

        config = self._build_config(aspect_ratio, image_size)
        contents = [instruction] + loaded

        response = self.client.models.generate_content(
            model=model or self.PRO,  # Pro recommended for composition
            contents=contents,
            config=config,
        )

        text = None
        for part in response.parts:
            if part.text:
                text = part.text
            elif part.inline_data:
                part.as_image().save(output)

        return output, text

    def chat(self) -> "ImageChat":
        """启动一个交互式聊天会话，用于迭代优化。"""
        return ImageChat(self.client, self.model)


class ImageChat:
    """用于迭代图片生成的多轮聊天会话。"""

    def __init__(self, client: genai.Client, model: Model):
        self.client = client
        self.model = model
        self._chat = client.chats.create(
            model=model,
            config=types.GenerateContentConfig(response_modalities=["TEXT", "IMAGE"]),
        )
        self.current_image: Image.Image | None = None

    def send(
        self,
        message: str,
        image: Image.Image | str | Path | None = None,
    ) -> tuple[Image.Image | None, str | None]:
        """发送消息，并可选择附带一张图片。

        Returns:
            (生成的图片或 None, 文本响应或 None) 元组
        """
        contents = [message]
        if image:
            if isinstance(image, (str, Path)):
                image = Image.open(image)
            contents.append(image)

        response = self._chat.send_message(contents)

        text = None
        img = None
        for part in response.parts:
            if part.text:
                text = part.text
            elif part.inline_data:
                img = part.as_image()
                self.current_image = img

        return img, text

    def reset(self):
        """重置聊天会话。"""
        self._chat = self.client.chats.create(
            model=self.model,
            config=types.GenerateContentConfig(response_modalities=["TEXT", "IMAGE"]),
        )
        self.current_image = None
