# MCP SuperAssistant 中文适配器说明文档

## 概述

MCP SuperAssistant 是一个 Chrome 扩展，将模型上下文协议 (MCP) 工具集成到各种 AI 平台中。本文档详细说明了新增的三个中文 AI 平台适配器：

- **通义千问 (Qwen)** - 阿里云推出的大语言模型
- **DeepSeek** - 深度求索推出的大语言模型
- **豆包 (Doubao)** - 字节跳动推出的大语言模型

---

## 新增适配器列表

### 1. 通义千问适配器 (QwenAdapter)

**文件位置**: `pages/content/src/plugins/adapters/qwenchat.adapter.ts`

**支持的域名**:
- `chat.qwen.ai`
- `qwen.ai`

**功能特性**:
- ✅ 文本插入: 支持将 MCP 工具执行结果插入到聊天输入框
- ✅ 表单提交: 支持点击发送按钮或使用 Enter 键提交消息
- ✅ 文件附件: 支持通过拖放、文件输入或剪贴板方式附加文件
- ✅ MCP 弹窗集成: 在聊天界面自动注入 MCP 控制按钮
- ✅ 暗色/亮色主题支持: 自动适配通义千问的主题
- ✅ 动态选择器: 支持多种 UI 元素选择器，提高兼容性

**核心实现**:
- 使用 `textarea.message-input-textarea` 作为主要输入框选择器
- 支持 `omni-button-content-btn` 和 `message-input-right-button-send` 等多种发送按钮选择器
- 实现了智能的按钮插入点查找逻辑，确保 MCP 按钮显示在正确位置
- 注入了符合通义千问设计风格的自定义 CSS 样式

**版本**: 2.0.0

---

### 2. DeepSeek 适配器 (DeepSeekAdapter)

**文件位置**: `pages/content/src/plugins/adapters/deepseek.adapter.ts`

**支持的域名**:
- `chat.deepseek.com`

**功能特性**:
- ✅ 文本插入: 支持 textarea 和 contenteditable 两种输入框类型
- ✅ 表单提交: 支持按钮点击和 Enter 键两种提交方式
- ✅ 文件附件: 支持直接文件输入和拖放模拟两种方式
- ✅ MCP 弹窗集成: 自动在 DeepSeek 界面注入 MCP 控制按钮
- ✅ 自定义按钮样式: 深度适配 DeepSeek 的 `ds-atom-button` 设计系统
- ✅ URL 追踪: 自动检测页面变化并重新注入 UI

**核心实现**:
- 使用 `textarea[spellcheck="false"]` 等多种选择器定位输入框
- 支持 `button[aria-label*="Send"]` 和 `button.send-button` 等发送按钮
- 实现了复杂的按钮插入点查找逻辑，支持 `.ec4f5d61` 等动态类名容器
- 注入了完整的 CSS 样式，包括暗色模式支持

**版本**: 2.0.0

---

### 3. 豆包适配器 (DoubaoAdapter)

**文件位置**: `pages/content/src/plugins/adapters/doubao.adapter.ts`

**支持的域名**:
- `doubao.com`
- `www.doubao.com`

**功能特性**:
- ✅ 文本插入: 支持 textarea 和 contenteditable 两种输入框类型
- ✅ 表单提交: 支持按钮点击和 Enter 键两种提交方式，包含按钮状态检查
- ✅ 文件附件: 支持拖放模拟、文件输入和剪贴板三种方式
- ✅ MCP 弹窗集成: 自动在豆包界面注入 MCP 控制按钮
- ✅ 自定义按钮样式: 深度适配字节跳动的设计系统
- ✅ 暗色/亮色主题支持: 自动适配豆包的主题设置
- ✅ 响应式设计: 适配不同屏幕尺寸

**核心实现**:
- 使用 `textarea[data-testid="chat_input_textarea"]` 等多种选择器定位输入框
- 支持 `button[data-testid="chat_send_button"]` 和 `button.primary-button` 等发送按钮
- 实现了智能的按钮插入点查找逻辑，支持 `.chat-input-actions` 等容器
- 注入了完整的 CSS 样式，包括暗色模式、高对比度模式和减少动画模式支持

**版本**: 1.0.0 (新增)

---

## 适配器架构说明

### 基类继承

所有适配器都继承自 `BaseAdapterPlugin` 基类，该基类提供了以下核心功能：

```typescript
export abstract class BaseAdapterPlugin implements AdapterPlugin {
  // 生命周期方法
  initialize(context: PluginContext): Promise<void>;  // 初始化
  activate(): Promise<void>;                          // 激活
  deactivate(): Promise<void>;                        // 停用
  cleanup(): Promise<void>;                           // 清理

  // 核心功能方法 (可选实现)
  insertText?(text: string, options?: ...): Promise<boolean>;
  submitForm?(options?: ...): Promise<boolean>;
  attachFile?(file: File, options?: ...): Promise<boolean>;

  // 工具方法
  isSupported(): boolean | Promise<boolean>;
  getStatus(): 'active' | 'inactive' | 'error' | ...;
}
```

### 适配器能力 (AdapterCapability)

每个适配器声明其支持的能力：

```typescript
type AdapterCapability =
  | 'text-insertion'    // 文本插入
  | 'form-submission'   // 表单提交
  | 'file-attachment'   // 文件附件
  | 'url-navigation'    // URL 导航
  | 'element-selection' // 元素选择
  | 'screenshot-capture' // 截图捕获
  | 'dom-manipulation'; // DOM 操作
```

### 插件类型 (PluginType)

```typescript
type PluginType = 
  | 'sidebar'          // 侧边栏插件
  | 'website-adapter'  // 网站适配器 (本项目的适配器类型)
  | 'core-ui'          // 核心 UI 插件
  | 'extension';       // 扩展插件
```

---

## 核心功能实现

### 1. 文本插入 (insertText)

**功能**: 将文本插入到 AI 平台的聊天输入框中。

**实现流程**:
1. 查找聊天输入框元素
2. 聚焦输入框
3. 根据输入框类型执行不同的插入逻辑：
   - **Textarea 类型**: 直接设置 `value` 属性，触发 `input` 和 `change` 事件
   - **ContentEditable 类型**: 使用 `document.execCommand('insertText')` 模拟输入
4. 发送执行完成事件

**关键代码示例 (豆包适配器)**:
```typescript
async insertText(text: string, options?: { targetElement?: HTMLElement }): Promise<boolean> {
  // 1. 查找或获取目标元素
  let targetElement: HTMLElement | null = options?.targetElement || null;
  
  if (!targetElement) {
    const selectors = this.selectors.CHAT_INPUT.split(', ');
    for (const selector of selectors) {
      targetElement = document.querySelector(selector.trim()) as HTMLElement;
      if (targetElement) break;
    }
  }

  // 2. 聚焦元素
  targetElement.focus();

  // 3. 根据元素类型插入文本
  if (targetElement instanceof HTMLTextAreaElement) {
    targetElement.value = textToEnter;
    targetElement.selectionStart = targetElement.selectionEnd = textToEnter.length;
  } else if (this.isContentEditableElement(targetElement)) {
    // 使用 execCommand 模拟用户输入
    document.execCommand('insertText', false, text);
  }

  // 4. 触发事件
  targetElement.dispatchEvent(new InputEvent('input', { bubbles: true }));
  targetElement.dispatchEvent(new Event('change', { bubbles: true }));

  return true;
}
```

### 2. 表单提交 (submitForm)

**功能**: 提交当前聊天输入框中的内容。

**实现流程**:
1. 查找发送按钮元素
2. 检查按钮状态 (是否禁用、是否可见)
3. 如果按钮不可用，使用 Enter 键作为备用方案
4. 点击按钮或模拟 Enter 键事件

**关键代码示例 (豆包适配器)**:
```typescript
async submitForm(options?: { formElement?: HTMLFormElement }): Promise<boolean> {
  // 1. 查找发送按钮
  let submitButton: HTMLButtonElement | null = null;
  const selectors = this.selectors.SUBMIT_BUTTON.split(', ');
  
  for (const selector of selectors) {
    submitButton = document.querySelector(selector.trim()) as HTMLButtonElement;
    if (submitButton) break;
  }

  // 2. 检查按钮状态
  if (submitButton) {
    const isDisabled =
      submitButton.disabled ||
      submitButton.getAttribute('disabled') !== null ||
      submitButton.getAttribute('aria-disabled') === 'true' ||
      submitButton.classList.contains('disabled');

    if (isDisabled) {
      // 等待按钮变为可用或使用备用方案
      return this.submitWithEnterKey();
    }

    // 3. 点击按钮
    submitButton.click();
    return true;
  }

  // 4. 备用方案：使用 Enter 键
  return this.submitWithEnterKey();
}
```

### 3. 文件附件 (attachFile)

**功能**: 将文件附加到聊天中。

**实现策略** (优先级从高到低):

#### 策略 1: 拖放模拟 (Drag & Drop Simulation)
最常用的方式，模拟用户将文件拖放到输入框区域。

```typescript
private async attachFileViaDragDrop(file: File): Promise<boolean> {
  // 1. 查找拖放目标区域
  const dropTarget = document.querySelector(this.selectors.DROP_ZONE) as HTMLElement;
  
  // 2. 创建 DataTransfer 对象
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);

  // 3. 模拟完整的拖放事件序列
  const dragEnterEvent = new DragEvent('dragenter', {
    bubbles: true,
    cancelable: true,
    dataTransfer: dataTransfer,
  });

  const dragOverEvent = new DragEvent('dragover', { /* ... */ });
  const dropEvent = new DragEvent('drop', { /* ... */ });

  // 4. 按顺序触发事件
  dropTarget.dispatchEvent(dragEnterEvent);
  await new Promise(resolve => setTimeout(resolve, 50));
  dropTarget.dispatchEvent(dragOverEvent);
  await new Promise(resolve => setTimeout(resolve, 50));
  dropTarget.dispatchEvent(dropEvent);

  return true;
}
```

#### 策略 2: 文件输入 (File Input)
直接操作文件输入元素。

```typescript
private async attachFileViaInput(file: File): Promise<boolean> {
  const fileInput = document.querySelector(this.selectors.FILE_INPUT) as HTMLInputElement;
  
  if (fileInput) {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    fileInput.files = dataTransfer.files;
    
    // 触发 change 事件
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  
  return false;
}
```

#### 策略 3: 剪贴板 (Clipboard)
将文件复制到剪贴板，让用户手动粘贴。

```typescript
private async attachFileViaClipboard(file: File): Promise<boolean> {
  await navigator.clipboard.write([
    new ClipboardItem({
      [file.type]: file,
    }),
  ]);
  
  // 聚焦输入框，方便用户粘贴
  const chatInput = document.querySelector(this.selectors.CHAT_INPUT) as HTMLElement;
  if (chatInput) chatInput.focus();
  
  return true;
}
```

### 4. MCP 弹窗集成

**功能**: 在 AI 平台界面注入 MCP 控制按钮，让用户可以控制 MCP 功能。

**实现流程**:
1. 查找合适的按钮插入点
2. 创建 MCP 弹窗容器元素
3. 注入自定义 CSS 样式
4. 渲染 React 组件 (MCPPopover)
5. 监听 DOM 变化，必要时重新注入

**关键代码示例**:
```typescript
private injectMCPPopover(insertionPoint: { container: Element; insertAfter: Element | null }): void {
  // 1. 检查是否已存在
  if (document.getElementById('mcp-popover-container')) {
    return;
  }

  // 2. 注入样式
  this.injectDoubaoButtonStyles();

  // 3. 创建容器
  const reactContainer = document.createElement('div');
  reactContainer.id = 'mcp-popover-container';
  reactContainer.style.display = 'inline-flex';

  // 4. 插入到正确位置
  const { container, insertAfter } = insertionPoint;
  if (insertAfter && insertAfter.parentNode === container) {
    container.insertBefore(reactContainer, insertAfter.nextSibling);
  } else {
    container.appendChild(reactContainer);
  }

  // 5. 渲染 React 组件
  this.renderMCPPopover(reactContainer);
}
```

### 5. 状态管理器 (ToggleStateManager)

**功能**: 管理 MCP 功能的开关状态，与 Zustand stores 集成。

**核心状态**:
- `mcpEnabled`: MCP 功能是否启用
- `autoInsert`: 是否自动插入工具执行结果
- `autoSubmit`: 是否自动提交消息
- `autoExecute`: 是否自动执行工具调用

**实现示例**:
```typescript
private createToggleStateManager() {
  const context = this.context;
  
  return {
    getState: () => {
      // 从 UI store 获取状态
      const uiState = context.stores.ui;
      return {
        mcpEnabled: uiState?.mcpEnabled ?? false,
        autoInsert: uiState?.preferences?.autoSubmit ?? false,
        autoSubmit: uiState?.preferences?.autoSubmit ?? false,
        autoExecute: false,
      };
    },

    setMCPEnabled: (enabled: boolean) => {
      // 更新 UI store
      if (context.stores.ui?.setMCPEnabled) {
        context.stores.ui.setMCPEnabled(enabled, 'mcp-popover-toggle');
      }
      
      // 同时控制侧边栏可见性
      const sidebarManager = (window as any).activeSidebarManager;
      if (sidebarManager) {
        enabled ? sidebarManager.show() : sidebarManager.hide();
      }
    },

    // ... 其他状态设置方法
  };
}
```

---

## 注册机制

### 适配器工厂注册

适配器使用**延迟初始化 (Lazy Initialization)** 模式，只有在访问对应域名时才会被实例化。

**注册位置**: `pages/content/src/plugins/plugin-registry.ts`

**注册示例**:
```typescript
// 注册豆包适配器工厂
this.registerAdapterFactory({
  name: 'doubao-adapter',
  version: '1.0.0',
  type: 'website-adapter',
  hostnames: ['doubao.com'],
  capabilities: ['text-insertion', 'form-submission', 'file-attachment'],
  create: () => new DoubaoAdapter(),
  config: {
    id: 'doubao-adapter',
    name: 'Doubao Adapter',
    description: 'Specialized adapter for ByteDance Doubao...',
    version: '1.0.0',
    enabled: true,
    priority: 5,
    settings: {
      logLevel: 'info',
      urlCheckInterval: 1000,
    },
  },
});
```

### 主机名匹配机制

插件注册表会根据当前页面的主机名自动选择对应的适配器。

**匹配流程**:
1. 监听 `app:site-changed` 事件
2. 获取当前主机名
3. 遍历所有已注册的适配器工厂
4. 使用字符串包含或正则表达式匹配主机名
5. 选择最佳匹配的适配器（根据匹配长度和优先级）
6. 延迟实例化并激活该适配器

**匹配规则**:
```typescript
// 字符串匹配: 检查当前主机名是否包含适配器的主机名字符串
if (typeof hostname === 'string') {
  if (currentHost.includes(hostname)) {
    match = true;
    matchLength = hostname.length;
  }
}
// 正则表达式匹配: 使用 RegExp.test() 方法
else {
  if (hostname.test(currentHost)) {
    match = true;
    matchLength = hostname.source.length;
  }
}

// 评分 = 匹配长度 + 配置优先级
const score = matchLength + (config.priority || 0);
```

---

## 目录结构

```
pages/content/src/plugins/
├── adapters/                          # 适配器目录
│   ├── base.adapter.ts               # 适配器基类 (核心)
│   ├── default.adapter.ts            # 默认适配器
│   ├── doubao.adapter.ts             # 豆包适配器 (新增)
│   ├── deepseek.adapter.ts           # DeepSeek 适配器
│   ├── qwenchat.adapter.ts           # 通义千问适配器
│   ├── gemini.adapter.ts             # Gemini 适配器
│   ├── chatgpt.adapter.ts            # ChatGPT 适配器
│   ├── ...                            # 其他适配器
│   └── index.ts                       # 适配器导出文件
├── plugin-registry.ts                 # 插件注册表 (核心)
├── plugin-types.ts                    # 类型定义
├── plugin-context.ts                  # 插件上下文
└── index.ts                           # 主导出文件
```

### 关键文件说明

| 文件 | 作用 |
|------|------|
| `base.adapter.ts` | 所有适配器的基类，提供生命周期管理和通用方法 |
| `plugin-registry.ts` | 管理所有适配器的注册、初始化和激活 |
| `plugin-types.ts` | 定义适配器接口、能力类型、配置类型等 |
| `adapters/index.ts` | 统一导出所有适配器 |
| `index.ts` | 插件系统的主入口 |

---

## 使用方法

### 1. 安装扩展

1. 从 Chrome Web Store 或 Firefox Add-ons 安装 MCP SuperAssistant 扩展
2. 或手动安装开发版本：
   ```bash
   # 安装依赖
   pnpm install
   
   # 构建生产版本
   pnpm build
   
   # 在浏览器中加载 dist 目录
   ```

### 2. 启动 MCP 代理服务器

创建 `config.json` 配置文件：
```json
{
  "mcpServers": {
    "desktop-commander": {
      "command": "npx",
      "args": [
        "-y",
        "@wonderwhy-er/desktop-commander"
      ]
    }
  }
}
```

启动代理服务器：
```bash
npx -y @srbhptl39/mcp-superassistant-proxy@latest --config ./config.json --outputTransport sse
```

### 3. 使用支持的平台

访问以下任意平台，扩展会自动激活：

| 平台 | URL | 适配器 |
|------|-----|--------|
| 通义千问 | https://chat.qwen.ai | QwenAdapter |
| DeepSeek | https://chat.deepseek.com | DeepSeekAdapter |
| 豆包 | https://doubao.com | DoubaoAdapter |

### 4. 连接到 MCP 服务器

1. 在支持的 AI 平台页面，MCP SuperAssistant 侧边栏会自动显示
2. 点击侧边栏中的服务器状态指示器
3. 输入本地服务器 URL（默认：`http://localhost:3006/sse`）
4. 点击 "Connect" 建立连接

### 5. 使用 MCP 功能

1. 在聊天输入框旁边会出现 "MCP" 按钮
2. 点击按钮可以：
   - 启用/禁用 MCP 功能
   - 配置自动插入 (Auto Insert)
   - 配置自动提交 (Auto Submit)
3. 使用 "Insert" 或 "Attach" 按钮添加 MCP 指令提示
4. 开始与 AI 对话，当 AI 需要使用工具时会显示工具调用卡片
5. 点击 "RUN" 按钮执行工具，或启用自动执行模式

---

## 代码风格规范

### 1. 文件结构

每个适配器文件应包含以下部分：

```typescript
// 1. 导入语句
import { BaseAdapterPlugin } from './base.adapter';
import type { AdapterCapability, PluginContext } from '../plugin-types';
import { createLogger } from '@extension/shared/lib/logger';

// 2. JSDoc 类注释
/**
 * XXX Adapter for XXX Platform
 *
 * 详细描述适配器的功能和特点
 */

// 3. Logger 实例
const logger = createLogger('XXXAdapter');

// 4. 类定义
export class XXXAdapter extends BaseAdapterPlugin {
  // 4.1 静态属性 (name, version, hostnames, capabilities)
  readonly name = 'XXXAdapter';
  readonly version = '1.0.0';
  readonly hostnames = ['example.com'];
  readonly capabilities: AdapterCapability[] = [
    'text-insertion',
    'form-submission',
    'file-attachment',
  ];

  // 4.2 私有属性 (selectors, 状态变量等)
  private readonly selectors = {
    CHAT_INPUT: 'textarea.input',
    SUBMIT_BUTTON: 'button.send',
    // ...
  };

  // 4.3 构造函数
  constructor() {
    super();
    // 实例跟踪等初始化
  }

  // 4.4 生命周期方法 (initialize, activate, deactivate, cleanup)
  async initialize(context: PluginContext): Promise<void> { /* ... */ }
  async activate(): Promise<void> { /* ... */ }
  async deactivate(): Promise<void> { /* ... */ }
  async cleanup(): Promise<void> { /* ... */ }

  // 4.5 核心功能方法 (insertText, submitForm, attachFile)
  async insertText(text: string, options?: ...): Promise<boolean> { /* ... */ }
  async submitForm(options?: ...): Promise<boolean> { /* ... */ }
  async attachFile(file: File, options?: ...): Promise<boolean> { /* ... */ }

  // 4.6 工具方法 (isSupported, supportsFileUpload 等)
  isSupported(): boolean | Promise<boolean> { /* ... */ }
  supportsFileUpload(): boolean { /* ... */ }

  // 4.7 私有辅助方法
  private setupUrlTracking(): void { /* ... */ }
  private setupStoreEventListeners(): void { /* ... */ }
  // ...
}
```

### 2. 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| 类名 | PascalCase | `DoubaoAdapter`, `QwenAdapter` |
| 方法名 | camelCase | `insertText`, `submitForm` |
| 私有属性 | camelCase | `selectors`, `lastUrl` |
| 常量 | UPPER_SNAKE_CASE | `CHAT_INPUT`, `SUBMIT_BUTTON` |
| 文件名 | kebab-case | `doubao.adapter.ts`, `qwenchat.adapter.ts` |

### 3. 日志规范

使用统一的日志系统：

```typescript
// 导入 logger
import { createLogger } from '@extension/shared/lib/logger';
const logger = createLogger('DoubaoAdapter');

// 使用 logger
this.context.logger.debug('Debug message');
this.context.logger.info('Info message');
this.context.logger.warn('Warning message');
this.context.logger.error('Error message:', error);
```

### 4. 事件发射规范

核心功能执行后需发射事件：

```typescript
// 成功时
private emitExecutionCompleted(toolName: string, parameters: any, result: any): void {
  this.context.eventBus.emit('tool:execution-completed', {
    execution: {
      id: this.generateCallId(),
      toolName,
      parameters,
      result,
      timestamp: Date.now(),
      status: 'success'
    }
  });
}

// 失败时
private emitExecutionFailed(toolName: string, error: string): void {
  this.context.eventBus.emit('tool:execution-failed', {
    toolName,
    error,
    callId: this.generateCallId(),
  });
}
```

### 5. CSS 样式规范

- 使用适配器特定的类名前缀，如 `.mcp-doubao-button-base`
- 支持暗色模式 (`@media (prefers-color-scheme: dark)`)
- 支持高对比度模式 (`@media (prefers-contrast: high)`)
- 支持减少动画模式 (`@media (prefers-reduced-motion: reduce)`)
- 支持响应式设计 (`@media (max-width: 640px)`)

---

## 新增/修改的文件列表

### 新增文件

| 文件路径 | 说明 |
|----------|------|
| `pages/content/src/plugins/adapters/doubao.adapter.ts` | 豆包适配器 (全新实现) |

### 修改文件

| 文件路径 | 修改内容 |
|----------|----------|
| `pages/content/src/plugins/plugin-registry.ts` | 添加 DoubaoAdapter 导入和注册 |
| `pages/content/src/plugins/adapters/index.ts` | 添加 QwenAdapter 和 DoubaoAdapter 导出 |
| `pages/content/src/plugins/index.ts` | 添加 QwenAdapter 和 DoubaoAdapter 导出 |

---

## 测试建议

### 1. 功能测试

对于每个适配器，建议测试以下功能：

#### 文本插入测试
- [ ] 在空输入框中插入文本
- [ ] 在已有内容的输入框中插入文本（应换行追加）
- [ ] 验证文本正确插入后，输入框能正常响应

#### 表单提交测试
- [ ] 点击发送按钮提交
- [ ] 使用 Enter 键提交（备用方案）
- [ ] 测试按钮禁用状态下的处理

#### 文件附件测试
- [ ] 拖放方式附加文件
- [ ] 文件输入方式附加文件
- [ ] 剪贴板方式附加文件（备用方案）

#### MCP 弹窗测试
- [ ] MCP 按钮正确显示在界面上
- [ ] 点击按钮能正常切换 MCP 状态
- [ ] 页面刷新/导航后按钮能重新注入

### 2. 兼容性测试

- [ ] 测试不同浏览器 (Chrome, Firefox)
- [ ] 测试暗色/亮色主题切换
- [ ] 测试不同屏幕尺寸
- [ ] 测试页面导航后的适配器重激活

### 3. 调试技巧

#### 开启调试日志
在浏览器控制台中：
```javascript
// 查看插件系统调试信息
(window as any).__pluginSystem?.getRegistry().then(registry => {
  console.log(registry.getDebugInfo());
});
```

#### 手动触发弹窗注入
```javascript
// 获取活动的适配器
const activePlugin = (window as any).__pluginSystem?.getRegistry().then(registry => {
  const plugin = registry.getActivePlugin();
  // 手动注入弹窗
  if (plugin?.injectMCPPopoverManually) {
    plugin.injectMCPPopoverManually();
  }
});
```

---

## 常见问题

### Q1: 为什么适配器没有自动激活？

**可能原因**:
1. 主机名匹配失败
2. 页面 URL 不符合支持的模式
3. 插件注册表未正确初始化

**排查方法**:
1. 检查浏览器控制台的日志输出
2. 确认当前页面 URL 与适配器的 `hostnames` 和 URL 模式匹配
3. 验证适配器已正确注册到 `plugin-registry.ts`

### Q2: MCP 按钮没有显示？

**可能原因**:
1. 按钮插入点查找失败
2. DOM 观察者未正确设置
3. 页面还未完全加载

**排查方法**:
1. 检查 `findButtonInsertionPoint()` 方法中的选择器
2. 验证页面加载完成后再查找插入点
3. 检查是否有 DOM 变化导致按钮被移除

### Q3: 文本插入后没有反应？

**可能原因**:
1. 事件触发不完整
2. 输入框类型判断错误
3. 框架响应式更新问题

**排查方法**:
1. 确保触发了 `input` 和 `change` 事件
2. 检查是 `textarea` 还是 `contenteditable` 元素
3. 对于 React/Vue 等框架，可能需要触发特定的合成事件

### Q4: 文件附件失败？

**可能原因**:
1. 文件输入元素查找失败
2. DataTransfer API 兼容性问题
3. 拖放目标区域不正确

**排查方法**:
1. 检查文件输入元素的选择器
2. 验证 DataTransfer API 在当前浏览器中可用
3. 尝试不同的拖放目标区域选择器

---

## 未来优化方向

### 1. 配置系统增强
- 支持远程配置更新 CSS 选择器
- 添加适配器特定的设置面板
- 支持用户自定义选择器

### 2. 错误处理增强
- 添加更详细的错误日志
- 实现自动重试机制
- 添加用户友好的错误提示

### 3. 性能优化
- 优化 DOM 观察者的性能
- 实现选择器缓存机制
- 减少不必要的 DOM 查询

### 4. 测试覆盖
- 添加单元测试
- 添加端到端测试
- 添加兼容性测试矩阵

---

## 参考资源

- [MCP SuperAssistant 官方文档](https://mcpsuperassistant.ai/)
- [Model Context Protocol (MCP) 官方文档](https://modelcontextprotocol.io/)
- [Chrome Extensions 开发文档](https://developer.chrome.com/docs/extensions/)
- [TypeScript 手册](https://www.typescriptlang.org/docs/)

---

## 版本历史

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| 1.0.0 | 2026-04-21 | 新增豆包适配器 (DoubaoAdapter) |
| 2.0.0 | - | 通义千问适配器 (QwenAdapter) 已存在 |
| 2.0.0 | - | DeepSeek 适配器 (DeepSeekAdapter) 已存在 |

---

## 许可证

本项目遵循 MIT 许可证。详情请参阅 [LICENSE](../LICENSE) 文件。
