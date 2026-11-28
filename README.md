最近不少节点被风控搞得很烦，ChatGPT 经常无痕偷换模型、降级或者限制功能。随手搓了个油猴脚本，用来抓包对比请求模型和服务端实际回包的模型 tag，看看有没有被偷换路由。

### 安装地址

[![一键安装](https://img.shields.io/badge/Tampermonkey-一键安装-black?style=for-the-badge&logo=tampermonkey)](https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js)

* 国内镜像：[jsDelivr 安装链接](https://fastly.jsdelivr.net/gh/EpochTX/OpenAIsm@main/Checker.user.js)
* 仓库源码：[EpochTX/OpenAIsm](https://github.com/EpochTX/OpenAIsm)

### 说明

1. 装好 Tampermonkey，点上面的按钮直接装。
2. 刷新 ChatGPT，检测器默认以小胶囊显示，发送消息后原地更新状态，不会自动展开。
3. 点击胶囊展开，点击减号或按 Esc 收起；支持鼠标/触屏拖动及位置记忆。
4. v1.8.1 延续简洁风格并完成稳定性优化：无 Logo、无复杂渐变，保留轻量悬浮胶囊与紧凑信息卡片，修复 `gen_title` / `prepare` 误判、流末尾分片刷新与陈旧遥测竞态，并大幅降低流式输出期间的解析开销。
5. 脚本管理器可通过安装地址检查更新；已有安装可使用 Tampermonkey 的检查更新功能。

注意：模型标识一致或不同仅反映捕获到的字段，不能单独证明模型能力或实际推理质量。

---

### ChatGPT / Gemini 右键快捷入口

[![一键安装](https://img.shields.io/badge/Tampermonkey-安装快捷入口-black?style=for-the-badge&logo=tampermonkey)](https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/ChatSwitcher.user.js)

* 国内镜像：[jsDelivr 安装链接](https://fastly.jsdelivr.net/gh/EpochTX/OpenAIsm@main/ChatSwitcher.user.js)
* 源码：[ChatSwitcher.user.js](https://github.com/EpochTX/OpenAIsm/blob/main/ChatSwitcher.user.js)

**使用方法**

1. 安装脚本并刷新 ChatGPT。
2. 在左侧栏「新聊天」按钮上点击鼠标右键。
3. 选择 **ChatGPT** 或 **Gemini**，会在新标签页打开对应网站。
4. 按 Esc 或点击菜单外部即可关闭菜单。

**交互特点**

- 默认不显示常驻面板，不占用页面空间；只有右键「新聊天」时才出现菜单。
- 不改变「新聊天」原本的左键行为，也不影响其他位置的浏览器右键菜单。
- 自动识别中英文按钮名称，支持浅色/深色主题。
- 菜单会根据鼠标位置自动调整，避免超出屏幕边缘。

有 bug 随时回帖反馈。
