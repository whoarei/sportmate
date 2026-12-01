# SportMate · 运动助手

SportMate 收集可以在手机浏览器里使用的运动工具和训练内容。项目首页列出已发布的内容，每个工具也可以通过自己的地址直接打开。

## 当前功能

| 运动工具 | 能做什么 |
| --- | --- |
| [绳律 · 跳绳训练](docs/tools/jump-rope/) | 手机摄像头计数、60 秒定时、落地提示音、每 10 跳语音报数、成绩修正和本机记录 |

打开跳绳训练后允许使用摄像头，将手机靠稳并让头和双脚都入镜。站稳后网页自动倒数。每次起跳并落地计一跳，空跳也可能计入，双摇按一次起跳计算。摄像头画面和成绩在当前设备上处理。

## 仓库结构

`docs/index.html` 是运动助手首页，也是 GitHub Pages 的入口。跳绳工具及其识别模型位于 `docs/tools/jump-rope/`，对应的动作测试位于 `tests/jump-rope/`。新增工具时可以在 `docs/tools/` 下建立独立目录。动作说明、训练指南等内容可以直接作为页面发布，由首页链接。

## 本地运行

用 Python 3 在仓库根目录启动静态服务器。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

在同一台电脑打开 `http://localhost:8000/`。手机摄像头测试请通过 HTTPS 访问。

使用 Node.js 20 或更高版本运行跳绳计数测试。

```sh
node --test tests/jump-rope/detector.test.mjs
```

## 发布到 GitHub Pages

在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，指定 `main` 和 `/docs` 后保存。部署完成后用该页面显示的 HTTPS 地址访问。

## 跳绳识别组件

绳律使用 MediaPipe Tasks Vision `0.10.22-rc.20250304` 和 Pose Landmarker Lite（float16，第 1 版）。识别运行时和模型随工具一起分发。[MediaPipe 文档](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) · [随附许可证](docs/tools/jump-rope/lib/LICENSE)
