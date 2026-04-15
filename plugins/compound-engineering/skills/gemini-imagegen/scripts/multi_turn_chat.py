#!/usr/bin/env python3
"""
使用 Gemini API 进行交互式多轮图像生成和优化。

用法:
    python multi_turn_chat.py [--model MODEL] [--output-dir DIR]

这会启动一个交互式会话，你可以在其中:
- 根据提示词生成图像
- 通过对话迭代优化图像
- 加载现有图像进行编辑
- 随时保存图像

命令:
    /save [filename]  - 保存当前图像
    /load <path>      - 将图像加载到对话中
    /clear            - 开始新的对话
    /quit             - 退出

环境变量:
    GEMINI_API_KEY - 必需的 API 密钥
"""

import argparse
import os
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image
from google import genai
from google.genai import types


class ImageChat:
    """用于图像生成和优化的交互式聊天会话。"""

    def __init__(
        self,
        model: str = "gemini-2.5-flash-image",
        output_dir: str = ".",
    ):
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise EnvironmentError("GEMINI_API_KEY environment variable not set")

        self.client = genai.Client(api_key=api_key)
        self.model = model
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

        self.chat = None
        self.current_image = None
        self.image_count = 0

        self._init_chat()

    def _init_chat(self):
        """初始化或重置聊天会话。"""
        config = types.GenerateContentConfig(
            response_modalities=["TEXT", "IMAGE"]
        )
        self.chat = self.client.chats.create(
            model=self.model,
            config=config,
        )
        self.current_image = None

    def send_message(self, message: str, image: Image.Image | None = None) -> tuple[str | None, Image.Image | None]:
        """发送消息和可选的图像，返回响应文本和图像。"""
        contents = []
        if message:
            contents.append(message)
        if image:
            contents.append(image)

        if not contents:
            return None, None

        response = self.chat.send_message(contents)

        text_response = None
        image_response = None

        for part in response.parts:
            if part.text is not None:
                text_response = part.text
            elif part.inline_data is not None:
                image_response = part.as_image()
                self.current_image = image_response

        return text_response, image_response

    def save_image(self, filename: str | None = None) -> str | None:
        """将当前图像保存到文件。"""
        if self.current_image is None:
            return None

        if filename is None:
            self.image_count += 1
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"image_{timestamp}_{self.image_count}.png"

        filepath = self.output_dir / filename
        self.current_image.save(filepath)
        return str(filepath)

    def load_image(self, path: str) -> Image.Image:
        """从磁盘加载图像。"""
        img = Image.open(path)
        self.current_image = img
        return img


def main():
    parser = argparse.ArgumentParser(
        description="Interactive multi-turn image generation",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    parser.add_argument(
        "--model", "-m",
        default="gemini-2.5-flash-image",
        choices=["gemini-2.5-flash-image", "gemini-3-pro-image-preview"],
        help="Model to use"
    )
    parser.add_argument(
        "--output-dir", "-o",
        default=".",
        help="Directory to save images"
    )

    args = parser.parse_args()

    try:
        chat = ImageChat(model=args.model, output_dir=args.output_dir)
    except Exception as e:
        print(f"Error initializing: {e}", file=sys.stderr)
        sys.exit(1)

    print(f"Gemini Image Chat ({args.model})")
    print("Commands: /save [name], /load <path>, /clear, /quit")
    print("-" * 50)

    while True:
        try:
            user_input = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye!")
            break

        if not user_input:
            continue

        # 处理命令
        if user_input.startswith("/"):
            parts = user_input.split(maxsplit=1)
            cmd = parts[0].lower()
            arg = parts[1] if len(parts) > 1 else None

            if cmd == "/quit":
                print("Goodbye!")
                break

            elif cmd == "/clear":
                chat._init_chat()
                print("Conversation cleared.")
                continue

            elif cmd == "/save":
                path = chat.save_image(arg)
                if path:
                    print(f"Image saved to: {path}")
                else:
                    print("No image to save.")
                continue

            elif cmd == "/load":
                if not arg:
                    print("Usage: /load <path>")
                    continue
                try:
                    chat.load_image(arg)
                    print(f"Loaded: {arg}")
                    print("You can now describe edits to make.")
                except Exception as e:
                    print(f"Error loading image: {e}")
                continue

            else:
                print(f"Unknown command: {cmd}")
                continue

        # 向模型发送消息
        try:
            # 如果我们已加载图像且这是第一条消息，则将其包含在内
            image_to_send = None
            if chat.current_image and not chat.chat.history:
                image_to_send = chat.current_image

            text, image = chat.send_message(user_input, image_to_send)

            if text:
                print(f"\nGemini: {text}")

            if image:
                # 自动保存
                path = chat.save_image()
                print(f"\n[Image generated: {path}]")

        except Exception as e:
            print(f"\nError: {e}")


if __name__ == "__main__":
    main()
