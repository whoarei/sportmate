# RopeBeat · 绳律

用手机前置摄像头完成 60 秒双脚跳绳训练。站稳后网页自动倒数，识别到一次完整起跳和落地后计一跳。打开训练声音时，每跳播放一声短音，每 10 跳语音报数。训练结束后可以修正成绩，记录保存在当前浏览器。

## 使用

用手机浏览器打开已部署的 HTTPS 页面，点「开始训练」并允许摄像头权限。将手机靠稳，退到头和双脚都在取景框内。可以用「试听」确认媒体音量。画面在设备上处理，模型和识别运行时随站点分发。

计数依据是身体起落。双摇会按一次起跳计算，空跳也可能计入。离开画面时计数暂停，本组 60 秒计时继续。

## 本地运行

用 Python 3 从仓库根目录启动静态服务器。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

在同一台电脑上打开 `http://localhost:8000/`。手机摄像头测试请通过 HTTPS 访问。

## 运行计数测试

使用 Node.js 20 或更高版本运行模拟动作测试。

```sh
node --test tests/detector.test.mjs
```

## 发布到 GitHub Pages

在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，指定 `main` 和 `/docs` 后保存。部署完成后，打开该页面显示的 HTTPS 地址。

## 识别组件

识别使用 MediaPipe Tasks Vision `0.10.22-rc.20250304` 和 Pose Landmarker Lite（float16，第 1 版）。网页代码、界面资源、识别模型和 WebAssembly 运行时位于 `docs/`。

- [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
- [随附的 MediaPipe 许可证](docs/lib/LICENSE)
