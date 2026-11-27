最近不少节点被风控搞得很烦，ChatGPT 经常无痕偷换模型、降级或者限制功能。随手搓了个油猴脚本，用来抓包对比请求模型和服务端实际回包的模型 tag，看看有没有被偷换路由。

### 安装地址

[![一键安装](https://img.shields.io/badge/Tampermonkey-一键安装-black?style=for-the-badge&logo=tampermonkey)](https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js)

* 国内镜像：[jsDelivr 安装链接](https://fastly.jsdelivr.net/gh/EpochTX/OpenAIsm@main/Checker.user.js)
* 仓库源码：[EpochTX/OpenAIsm](https://github.com/EpochTX/OpenAIsm)

### 说明

1. 装好 Tampermonkey，点上面的按钮直接装。
2. 刷新 ChatGPT，检测器默认以小胶囊显示，发送消息后原地更新状态，不会自动展开。
3. 点击胶囊展开，点击减号或按 Esc 收起；支持鼠标/触屏拖动及位置记忆。
4. v1.5 支持浅色/深色主题，展示请求模型、思考强度与服务端模型标识。
5. 脚本管理器可通过安装地址检查更新；已有安装可使用 Tampermonkey 的检查更新功能。

注意：模型标识一致或不同仅反映捕获到的字段，不能单独证明模型能力或实际推理质量。

有 bug 随时回帖反馈。
