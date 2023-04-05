import { BaseAdapterPlugin } from './base.adapter';
import type { AdapterCapability, PluginContext } from '../plugin-types';
import { createLogger } from '@extension/shared/lib/logger';

/**
 * Doubao Adapter for ByteDance Doubao (doubao.com)
 *
 * This adapter provides specialized functionality for interacting with ByteDance Doubao's
 * chat interface, including text insertion, form submission, and file attachment capabilities.
 *
 * Migrated from the legacy adapter system to the new plugin architecture.
 * Maintains compatibility with existing functionality while integrating with Zustand stores.
 */

const logger = createLogger('DoubaoAdapter');

export class DoubaoAdapter extends BaseAdapterPlugin {
  readonly name = 'DoubaoAdapter';
  readonly version = '1.0.0';
  readonly hostnames = ['doubao.com', 'www.doubao.com'];
  readonly capabilities: AdapterCapability[] = [
    'text-insertion',
    'form-submission',
    'file-attachment',
    'dom-manipulation'
  ];

  private readonly selectors = {
    CHAT_INPUT: 'textarea[data-testid="chat_input_textarea"], textarea.chat-input, textarea[placeholder*="输入"], textarea[placeholder*="问"], div[contenteditable="true"]',
    SUBMIT_BUTTON: 'button[data-testid="chat_send_button"], button.send-button, button[aria-label*="发送"], button.primary-button, div.send-btn button',
    FILE_UPLOAD_BUTTON: 'button[aria-label*="上传"], button[aria-label*="文件"], button.upload-button, input[type="file"]',
    FILE_INPUT: 'input[type="file"][multiple], input[type="file"]',
    MAIN_PANEL: '.chat-container, .main-content, .conversation-container, .chat-interface',
    DROP_ZONE: '.chat-input-container, .input-area, .message-input, .chat-input, .file-drop-area, textarea[data-testid="chat_input_textarea"]',
    FILE_PREVIEW: '.file-preview, .attachment-preview, .uploaded-file, .file-list',
    BUTTON_INSERTION_CONTAINER: '.chat-input-actions, .input-actions, .actions-wrapper, .input-toolbar, .toolbar-left',
    FALLBACK_INSERTION: '.input-area, .chat-input-container, .message-input-wrapper, .chat-input-wrapper'
  };

  private lastUrl: string = '';
  private urlCheckInterval: NodeJS.Timeout | null = null;

  private mcpPopoverContainer: HTMLElement | null = null;
  private mutationObserver: MutationObserver | null = null;
  private popoverCheckInterval: NodeJS.Timeout | null = null;

  private storeEventListenersSetup: boolean = false;
  private domObserversSetup: boolean = false;
  private uiIntegrationSetup: boolean = false;

  private static instanceCount = 0;
  private instanceId: number;

  private adapterStylesInjected: boolean = false;

  constructor() {
    super();
    DoubaoAdapter.instanceCount++;
    this.instanceId = DoubaoAdapter.instanceCount;
    logger.debug(`Instance #${this.instanceId} created. Total instances: ${DoubaoAdapter.instanceCount}`);
  }

  async initialize(context: PluginContext): Promise<void> {
    if (this.currentStatus === 'initializing' || this.currentStatus === 'active') {
      this.context?.logger.warn(
        `Doubao adapter instance #${this.instanceId} already initialized or active, skipping re-initialization`,
      );
      return;
    }

    await super.initialize(context);
    this.context.logger.debug(`Initializing Doubao adapter instance #${this.instanceId}...`);

    this.lastUrl = window.location.href;
    this.setupUrlTracking();

    this.setupStoreEventListeners();
  }

  async activate(): Promise<void> {
    if (this.currentStatus === 'active') {
      this.context?.logger.warn(`Doubao adapter instance #${this.instanceId} already active, skipping re-activation`);
      return;
    }

    await super.activate();
    this.context.logger.debug(`Activating Doubao adapter instance #${this.instanceId}...`);

    this.injectDoubaoButtonStyles();

    this.setupDOMObservers();
    this.setupUIIntegration();

    this.context.eventBus.emit('adapter:activated', {
      pluginName: this.name,
      timestamp: Date.now()
    });
  }

  async deactivate(): Promise<void> {
    if (this.currentStatus === 'inactive' || this.currentStatus === 'disabled') {
      this.context?.logger.warn('Doubao adapter already inactive, skipping deactivation');
      return;
    }

    await super.deactivate();
    this.context.logger.debug('Deactivating Doubao adapter...');

    this.cleanupUIIntegration();
    this.cleanupDOMObservers();

    this.storeEventListenersSetup = false;
    this.domObserversSetup = false;
    this.uiIntegrationSetup = false;

    this.context.eventBus.emit('adapter:deactivated', {
      pluginName: this.name,
      timestamp: Date.now()
    });
  }

  async cleanup(): Promise<void> {
    await super.cleanup();
    this.context.logger.debug('Cleaning up Doubao adapter...');

    if (this.urlCheckInterval) {
      clearInterval(this.urlCheckInterval);
      this.urlCheckInterval = null;
    }

    if (this.popoverCheckInterval) {
      clearInterval(this.popoverCheckInterval);
      this.popoverCheckInterval = null;
    }

    const styleElement = document.getElementById('mcp-doubao-button-styles');
    if (styleElement) {
      styleElement.remove();
      this.adapterStylesInjected = false;
    }

    this.cleanupUIIntegration();
    this.cleanupDOMObservers();

    this.storeEventListenersSetup = false;
    this.domObserversSetup = false;
    this.uiIntegrationSetup = false;
  }

  async insertText(text: string, options?: { targetElement?: HTMLElement }): Promise<boolean> {
    this.context.logger.debug(
      `Attempting to insert text into Doubao chat input: ${text.substring(0, 50)}${text.length > 50 ? '...' : ''}`,
    );

    let targetElement: HTMLElement | null = null;

    if (options?.targetElement) {
      targetElement = options.targetElement;
    } else {
      const selectors = this.selectors.CHAT_INPUT.split(', ');
      for (const selector of selectors) {
        targetElement = document.querySelector(selector.trim()) as HTMLElement;
        if (targetElement) {
          this.context.logger.debug(`Found chat input using selector: ${selector.trim()}`);
          break;
        }
      }
    }

    if (!targetElement) {
      this.context.logger.error('Could not find Doubao chat input element');
      this.emitExecutionFailed('insertText', 'Chat input element not found');
      return false;
    }

    try {
      const originalValue = this.getElementContent(targetElement);

      targetElement.focus();

      const textToEnter = originalValue ? originalValue + '\n\n' + text : text;

      if (targetElement instanceof HTMLTextAreaElement) {
        targetElement.value = textToEnter;
        targetElement.selectionStart = targetElement.selectionEnd = textToEnter.length;
      } else if (this.isContentEditableElement(targetElement)) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(targetElement);
        range.collapse(false);
        selection?.removeAllRanges();
        selection?.addRange(range);

        if (originalValue && originalValue.trim() !== '') {
          document.execCommand('insertText', false, '\n\n');
        }
        document.execCommand('insertText', false, text);
      } else {
        (targetElement as any).value = textToEnter;
      }

      targetElement.dispatchEvent(new InputEvent('input', { bubbles: true }));
      targetElement.dispatchEvent(new Event('change', { bubbles: true }));

      this.emitExecutionCompleted(
        'insertText',
        { text },
        {
          success: true,
          originalLength: originalValue.length,
          newLength: text.length,
          totalLength: textToEnter.length,
        },
      );

      this.context.logger.debug(
        `Text inserted successfully. Original: ${originalValue.length}, Added: ${text.length}, Total: ${textToEnter.length}`,
      );
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.context.logger.error(`Error inserting text into Doubao chat input: ${errorMessage}`);
      this.emitExecutionFailed('insertText', errorMessage);
      return false;
    }
  }

  private isContentEditableElement(element: HTMLElement): boolean {
    return (
      element.isContentEditable ||
      element.getAttribute('contenteditable') === 'true' ||
      element.hasAttribute('contenteditable')
    );
  }

  private getElementContent(element: HTMLElement): string {
    if (this.isContentEditableElement(element)) {
      return element.textContent || element.innerText || '';
    } else {
      return (element as HTMLInputElement | HTMLTextAreaElement).value || '';
    }
  }

  async submitForm(options?: { formElement?: HTMLFormElement }): Promise<boolean> {
    this.context.logger.debug('Attempting to submit Doubao chat input');

    let submitButton: HTMLButtonElement | null = null;
    const selectors = this.selectors.SUBMIT_BUTTON.split(', ');

    for (const selector of selectors) {
      submitButton = document.querySelector(selector.trim()) as HTMLButtonElement;
      if (submitButton) {
        this.context.logger.debug(`Found submit button using selector: ${selector.trim()}`);
        break;
      }
    }

    if (!submitButton) {
      const chatInput = document.querySelector(this.selectors.CHAT_INPUT.split(', ')[0].trim()) as HTMLTextAreaElement;
      if (chatInput) {
        submitButton = chatInput.closest('form')?.querySelector('button[type="submit"]') as HTMLButtonElement;
        if (submitButton) {
          this.context.logger.debug('Found submit button near chat input');
        }
      }
    }

    if (submitButton) {
      try {
        const isDisabled =
          submitButton.disabled ||
          submitButton.getAttribute('disabled') !== null ||
          submitButton.getAttribute('aria-disabled') === 'true' ||
          submitButton.classList.contains('disabled');

        if (isDisabled) {
          this.context.logger.warn('Doubao submit button is disabled, waiting for it to be enabled');

          const maxWaitTime = 5000;
          const startTime = Date.now();

          while (Date.now() - startTime < maxWaitTime) {
            await new Promise(resolve => setTimeout(resolve, 300));

            const stillDisabled =
              submitButton!.disabled ||
              submitButton!.getAttribute('disabled') !== null ||
              submitButton!.getAttribute('aria-disabled') === 'true' ||
              submitButton!.classList.contains('disabled');

            if (!stillDisabled) {
              break;
            }
          }

          const finallyDisabled =
            submitButton.disabled ||
            submitButton.getAttribute('disabled') !== null ||
            submitButton.getAttribute('aria-disabled') === 'true' ||
            submitButton.classList.contains('disabled');

          if (finallyDisabled) {
            this.context.logger.warn('Submit button remained disabled, falling back to Enter key');
            return this.submitWithEnterKey();
          }
        }

        const rect = submitButton.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          this.context.logger.warn('Doubao submit button is not visible, falling back to Enter key');
          return this.submitWithEnterKey();
        }

        submitButton.click();

        this.emitExecutionCompleted(
          'submitForm',
          {
            formElement: options?.formElement?.tagName || 'unknown',
          },
          {
            success: true,
            method: 'submitButton.click',
            buttonSelector: selectors.find(s => document.querySelector(s.trim()) === submitButton),
          },
        );

        this.context.logger.debug('Doubao chat input submitted successfully via button click');
        return true;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.context.logger.error(`Error clicking submit button: ${errorMessage}, falling back to Enter key`);
        return this.submitWithEnterKey();
      }
    } else {
      this.context.logger.warn('Could not find Doubao submit button, falling back to Enter key');
      return this.submitWithEnterKey();
    }
  }

  private async submitWithEnterKey(): Promise<boolean> {
    try {
      const chatInput = document.querySelector(this.selectors.CHAT_INPUT.split(', ')[0].trim()) as HTMLTextAreaElement;
      if (!chatInput) {
        this.emitExecutionFailed('submitForm', 'Chat input element not found for Enter key fallback');
        return false;
      }

      chatInput.focus();

      const enterEvents = ['keydown', 'keypress', 'keyup'];
      for (const eventType of enterEvents) {
        chatInput.dispatchEvent(
          new KeyboardEvent(eventType, {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true,
          }),
        );
      }

      const form = chatInput.closest('form') as HTMLFormElement;
      if (form) {
        this.context.logger.debug('Submitting form as additional fallback');
        form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      }

      this.emitExecutionCompleted(
        'submitForm',
        {},
        {
          success: true,
          method: 'enterKey+formSubmit',
        },
      );

      this.context.logger.debug('Doubao chat input submitted successfully via Enter key');
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.context.logger.error(`Error submitting with Enter key: ${errorMessage}`);
      this.emitExecutionFailed('submitForm', errorMessage);
      return false;
    }
  }

  async attachFile(file: File, options?: { inputElement?: HTMLInputElement }): Promise<boolean> {
    this.context.logger.debug(`Attempting to attach file: ${file.name} (${file.size} bytes, ${file.type})`);

    try {
      if (!file || file.size === 0) {
        this.emitExecutionFailed('attachFile', 'Invalid file: file is empty or null');
        return false;
      }

      if (!this.supportsFileUpload()) {
        this.emitExecutionFailed('attachFile', 'File upload not supported on current page');
        return false;
      }

      const success1 = await this.attachFileViaDragDrop(file);
      if (success1) {
        this.emitExecutionCompleted(
          'attachFile',
          {
            fileName: file.name,
            fileType: file.type,
            fileSize: file.size,
          },
          {
            success: true,
            method: 'drag-drop',
          },
        );
        this.context.logger.debug(`File attached successfully via drag-drop: ${file.name}`);
        return true;
      }

      const success2 = await this.attachFileViaInput(file);
      if (success2) {
        this.emitExecutionCompleted(
          'attachFile',
          {
            fileName: file.name,
            fileType: file.type,
            fileSize: file.size,
          },
          {
            success: true,
            method: 'file-input',
          },
        );
        this.context.logger.debug(`File attached successfully via input: ${file.name}`);
        return true;
      }

      const success3 = await this.attachFileViaClipboard(file);
      this.emitExecutionCompleted(
        'attachFile',
        {
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        },
        {
          success: success3,
          method: 'clipboard',
        },
      );

      if (success3) {
        this.context.logger.debug(`File copied to clipboard for manual paste: ${file.name}`);
      } else {
        this.context.logger.warn(`All file attachment methods failed for: ${file.name}`);
      }

      return success3;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.context.logger.error(`Error attaching file to Doubao: ${errorMessage}`);
      this.emitExecutionFailed('attachFile', errorMessage);
      return false;
    }
  }

  private async attachFileViaInput(file: File): Promise<boolean> {
    try {
      const selectors = this.selectors.FILE_INPUT.split(', ');
      let fileInput: HTMLInputElement | null = null;

      for (const selector of selectors) {
        fileInput = document.querySelector(selector.trim()) as HTMLInputElement;
        if (fileInput) {
          this.context.logger.debug(`Found file input using selector: ${selector.trim()}`);
          break;
        }
      }

      if (!fileInput) {
        this.context.logger.debug('No file input element found');
        return false;
      }

      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInput.files = dataTransfer.files;

      const changeEvent = new Event('change', { bubbles: true });
      fileInput.dispatchEvent(changeEvent);

      return true;
    } catch (error) {
      this.context.logger.debug(`File input method failed: ${error}`);
      return false;
    }
  }

  private async attachFileViaDragDrop(file: File): Promise<boolean> {
    try {
      const dropZoneSelectors = [
        this.selectors.DROP_ZONE,
        this.selectors.CHAT_INPUT,
      ];

      let dropTarget: HTMLElement | null = null;
      
      for (const selector of dropZoneSelectors) {
        const individualSelectors = selector.split(', ');
        for (const individualSelector of individualSelectors) {
          dropTarget = document.querySelector(individualSelector.trim()) as HTMLElement;
          if (dropTarget) {
            this.context.logger.debug(`Found drop target using selector: ${individualSelector.trim()}`);
            break;
          }
        }
        if (dropTarget) break;
      }

      if (!dropTarget) {
        this.context.logger.debug('No drop target found for drag-drop');
        return false;
      }

      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);

      const dragEnterEvent = new DragEvent('dragenter', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dataTransfer,
      });

      const dragOverEvent = new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dataTransfer,
      });

      const dropEvent = new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dataTransfer,
      });

      const preventDefaultHandler = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
      };

      dropTarget.addEventListener('dragenter', preventDefaultHandler, { once: true });
      dropTarget.addEventListener('dragover', preventDefaultHandler, { once: true });
      dropTarget.addEventListener('drop', preventDefaultHandler, { once: true });

      dropTarget.dispatchEvent(dragEnterEvent);
      
      await new Promise(resolve => setTimeout(resolve, 50));
      dropTarget.dispatchEvent(dragOverEvent);
      
      await new Promise(resolve => setTimeout(resolve, 50));
      dropTarget.dispatchEvent(dropEvent);

      this.context.logger.debug(`Drag-drop events dispatched to: ${dropTarget.className || dropTarget.tagName}`);
      return true;
    } catch (error) {
      this.context.logger.debug(`Drag-drop method failed: ${error}`);
      return false;
    }
  }

  private async attachFileViaClipboard(file: File): Promise<boolean> {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          [file.type]: file,
        }),
      ]);

      const chatInput = document.querySelector(this.selectors.CHAT_INPUT.split(', ')[0].trim()) as HTMLTextAreaElement;
      if (chatInput) {
        chatInput.focus();
      }

      return true;
    } catch (error) {
      this.context.logger.debug(`Clipboard method failed: ${error}`);
      return false;
    }
  }

  isSupported(): boolean | Promise<boolean> {
    const currentHost = window.location.hostname;
    const currentUrl = window.location.href;

    this.context.logger.debug(`Checking if Doubao adapter supports: ${currentUrl}`);

    const isDoubaoHost = this.hostnames.some(hostname => {
      if (typeof hostname === 'string') {
        return currentHost.includes(hostname);
      }
      return (hostname as RegExp).test(currentHost);
    });

    if (!isDoubaoHost) {
      this.context.logger.debug(`Host ${currentHost} not supported by Doubao adapter`);
      return false;
    }

    const supportedPatterns = [
      /^https?:\/\/(?:www\.)?doubao\.com\/.*/,
      /^https?:\/\/(?:www\.)?doubao\.com$/,
    ];

    const isSupported = supportedPatterns.some(pattern => pattern.test(currentUrl));

    if (isSupported) {
      this.context.logger.debug(`Doubao adapter supports current page: ${currentUrl}`);
    } else {
      this.context.logger.debug(`URL pattern not supported: ${currentUrl}`);
    }

    return isSupported;
  }

  supportsFileUpload(): boolean {
    this.context.logger.debug('Checking file upload support for Doubao');

    const dropZoneSelectors = this.selectors.DROP_ZONE.split(', ');
    for (const selector of dropZoneSelectors) {
      const dropZone = document.querySelector(selector.trim());
      if (dropZone) {
        this.context.logger.debug(`Found drop zone with selector: ${selector.trim()}`);
        return true;
      }
    }

    const uploadButtonSelectors = this.selectors.FILE_UPLOAD_BUTTON.split(', ');
    for (const selector of uploadButtonSelectors) {
      const uploadButton = document.querySelector(selector.trim());
      if (uploadButton) {
        this.context.logger.debug(`Found upload button with selector: ${selector.trim()}`);
        return true;
      }
    }

    const fileInput = document.querySelector(this.selectors.FILE_INPUT);
    if (fileInput) {
      this.context.logger.debug('Found file input element');
      return true;
    }

    this.context.logger.debug('No file upload support detected');
    return false;
  }

  private setupUrlTracking(): void {
    if (!this.urlCheckInterval) {
      this.urlCheckInterval = setInterval(() => {
        const currentUrl = window.location.href;
        if (currentUrl !== this.lastUrl) {
          this.context.logger.debug(`URL changed from ${this.lastUrl} to ${currentUrl}`);

          if (this.onPageChanged) {
            this.onPageChanged(currentUrl, this.lastUrl);
          }

          this.lastUrl = currentUrl;
        }
      }, 1000);
    }
  }

  private setupStoreEventListeners(): void {
    if (this.storeEventListenersSetup) {
      this.context.logger.warn(`Store event listeners already set up for instance #${this.instanceId}, skipping`);
      return;
    }

    this.context.logger.debug(`Setting up store event listeners for Doubao adapter instance #${this.instanceId}`);

    this.context.eventBus.on('tool:execution-completed', (data) => {
      this.context.logger.debug('Tool execution completed:', data);
      this.handleToolExecutionCompleted(data);
    });

    this.context.eventBus.on('ui:sidebar-toggle', (data) => {
      this.context.logger.debug('Sidebar toggled:', data);
    });

    this.storeEventListenersSetup = true;
  }

  private setupDOMObservers(): void {
    if (this.domObserversSetup) {
      this.context.logger.warn(`DOM observers already set up for instance #${this.instanceId}, skipping`);
      return;
    }

    this.context.logger.debug(`Setting up DOM observers for Doubao adapter instance #${this.instanceId}`);

    this.mutationObserver = new MutationObserver((mutations) => {
      let shouldReinject = false;

      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          if (!document.getElementById('mcp-popover-container')) {
            shouldReinject = true;
          }
        }
      });

      if (shouldReinject) {
        const insertionPoint = this.findButtonInsertionPoint();
        if (insertionPoint) {
          this.context.logger.debug('MCP popover removed, attempting to re-inject');
          this.setupUIIntegration();
        }
      }
    });

    this.mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    this.domObserversSetup = true;
  }

  private setupUIIntegration(): void {
    if (this.uiIntegrationSetup) {
      this.context.logger.debug(`UI integration already set up for instance #${this.instanceId}, re-injecting for page changes`);
    } else {
      this.context.logger.debug(`Setting up UI integration for Doubao adapter instance #${this.instanceId}`);
      this.uiIntegrationSetup = true;
    }

    this.waitForPageReady().then(() => {
      this.injectMCPPopoverWithRetry();
    }).catch((error) => {
      this.context.logger.warn('Failed to wait for page ready:', error);
    });
  }

  private async waitForPageReady(): Promise<void> {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const maxAttempts = 5;
      
      const checkReady = () => {
        attempts++;
        const insertionPoint = this.findButtonInsertionPoint();
        if (insertionPoint) {
          this.context.logger.debug('Page ready for MCP popover injection');
          resolve();
        } else if (attempts >= maxAttempts) {
          this.context.logger.warn('Page ready check timed out - no insertion point found');
          reject(new Error('No insertion point found after maximum attempts'));
        } else {
          setTimeout(checkReady, 500);
        }
      };
      setTimeout(checkReady, 100);
    });
  }

  private injectMCPPopoverWithRetry(maxRetries: number = 5): void {
    const attemptInjection = (attempt: number) => {
      this.context.logger.debug(`Attempting MCP popover injection (attempt ${attempt}/${maxRetries})`);

      if (document.getElementById('mcp-popover-container')) {
        this.context.logger.debug('MCP popover already exists');
        return;
      }

      const insertionPoint = this.findButtonInsertionPoint();
      if (insertionPoint) {
        this.injectMCPPopover(insertionPoint);
      } else if (attempt < maxRetries) {
        this.context.logger.debug(`Insertion point not found, retrying in 1 second (attempt ${attempt}/${maxRetries})`);
        setTimeout(() => attemptInjection(attempt + 1), 1000);
      } else {
        this.context.logger.warn('Failed to inject MCP popover after maximum retries');
      }
    };

    attemptInjection(1);
  }

  private cleanupDOMObservers(): void {
    this.context.logger.debug('Cleaning up DOM observers for Doubao adapter');

    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }
  }

  private cleanupUIIntegration(): void {
    this.context.logger.debug('Cleaning up UI integration for Doubao adapter');

    const popoverContainer = document.getElementById('mcp-popover-container');
    if (popoverContainer) {
      popoverContainer.remove();
    }

    this.mcpPopoverContainer = null;
  }

  private handleToolExecutionCompleted(data: any): void {
    this.context.logger.debug('Handling tool execution completion in Doubao adapter:', data);

    if (!this.shouldHandleEvents()) {
      this.context.logger.debug('Doubao adapter should not handle events, ignoring tool execution event');
      return;
    }

    const uiState = this.context.stores.ui;
    if (uiState && data.execution) {
      this.context.logger.debug('Tool execution handled with new architecture integration');
    }
  }

  private findButtonInsertionPoint(): { container: Element; insertAfter: Element | null; insertBefore?: Element | null } | null {
    this.context.logger.debug('Finding button insertion point for MCP popover');

    const buttonInsertionSelectors = this.selectors.BUTTON_INSERTION_CONTAINER.split(', ');
    
    for (const selector of buttonInsertionSelectors) {
      const container = document.querySelector(selector.trim());
      if (container) {
        this.context.logger.debug(`Found button insertion container: ${selector.trim()}`);
        
        const buttons = container.querySelectorAll('button');
        if (buttons.length > 0) {
          const lastButton = buttons[buttons.length - 1];
          return { container, insertAfter: lastButton };
        }
        
        return { container, insertAfter: null };
      }
    }

    const fallbackSelectors = this.selectors.FALLBACK_INSERTION.split(', ');

    for (const selector of fallbackSelectors) {
      const container = document.querySelector(selector.trim());
      if (container) {
        this.context.logger.debug(`Found fallback insertion point: ${selector}`);
        if (container.parentElement) {
          return { container: container.parentElement, insertAfter: container };
        } else {
          return { container, insertAfter: null };
        }
      }
    }

    const submitButton = document.querySelector(this.selectors.SUBMIT_BUTTON);
    if (submitButton) {
      const container = submitButton.parentElement;
      if (container) {
        this.context.logger.debug('Found submit button container, placing MCP button to its left');
        return { container, insertAfter: null, insertBefore: submitButton };
      }
    }

    this.context.logger.debug('Could not find suitable insertion point for MCP popover');
    return null;
  }

  private injectMCPPopover(insertionPoint: { container: Element; insertAfter: Element | null; insertBefore?: Element | null }): void {
    this.context.logger.debug('Injecting MCP popover into Doubao interface');

    try {
      if (document.getElementById('mcp-popover-container')) {
        this.context.logger.debug('MCP popover already exists, skipping injection');
        return;
      }

      const reactContainer = document.createElement('div');
      reactContainer.id = 'mcp-popover-container';
      reactContainer.style.display = 'inline-flex';
      reactContainer.style.margin = '0 8px 0 0';

      const { container, insertAfter, insertBefore } = insertionPoint;

      if (insertBefore && insertBefore.parentNode === container) {
        container.insertBefore(reactContainer, insertBefore);
        this.context.logger.debug('Inserted popover container before specified element (submit button)');
      } else if (insertAfter && insertAfter.parentNode === container) {
        container.insertBefore(reactContainer, insertAfter.nextSibling);
        this.context.logger.debug('Inserted popover container after specified element');
      } else {
        container.appendChild(reactContainer);
        this.context.logger.debug('Appended popover container to container element');
      }

      this.mcpPopoverContainer = reactContainer;

      this.renderMCPPopover(reactContainer);

      this.context.logger.debug('MCP popover injected and rendered successfully');
    } catch (error) {
      this.context.logger.error('Failed to inject MCP popover:', error);
    }
  }

  private renderMCPPopover(container: HTMLElement): void {
    this.context.logger.debug('Rendering MCP popover with new architecture integration');

    try {
      import('react')
        .then(React => {
          import('react-dom/client')
            .then(ReactDOM => {
              import('../../components/mcpPopover/mcpPopover')
                .then(({ MCPPopover }) => {
                  const toggleStateManager = this.createToggleStateManager();

                  const adapterButtonConfig = {
                    className: 'mcp-doubao-button-base',
                    contentClassName: 'mcp-doubao-button-content',
                    textClassName: 'mcp-doubao-button-text',
                    activeClassName: 'mcp-button-active',
                  };

                  const root = ReactDOM.createRoot(container);
                  root.render(
                    React.createElement(MCPPopover, {
                      toggleStateManager: toggleStateManager,
                      adapterButtonConfig: adapterButtonConfig,
                      adapterName: this.name,
                    }),
                  );

                  this.context.logger.debug('MCP popover rendered successfully with new architecture');
                })
                .catch(error => {
                  this.context.logger.error('Failed to import MCPPopover component:', error);
                });
            })
            .catch(error => {
              this.context.logger.error('Failed to import ReactDOM:', error);
            });
        })
        .catch(error => {
          this.context.logger.error('Failed to import React:', error);
        });
    } catch (error) {
      this.context.logger.error('Failed to render MCP popover:', error);
    }
  }

  private createToggleStateManager() {
    const context = this.context;

    const stateManager = {
      getState: () => {
        try {
          const uiState = context.stores.ui;
          
          const mcpEnabled = uiState?.mcpEnabled ?? false;
          const autoSubmitEnabled = uiState?.preferences?.autoSubmit ?? false;

          context.logger.debug(`Getting MCP toggle state: mcpEnabled=${mcpEnabled}, autoSubmit=${autoSubmitEnabled}`);

          return {
            mcpEnabled: mcpEnabled,
            autoInsert: autoSubmitEnabled,
            autoSubmit: autoSubmitEnabled,
            autoExecute: false,
          };
        } catch (error) {
          context.logger.error('Error getting toggle state:', error);
          return {
            mcpEnabled: false,
            autoInsert: false,
            autoSubmit: false,
            autoExecute: false,
          };
        }
      },

      setMCPEnabled: (enabled: boolean) => {
        context.logger.debug(
          `Setting MCP ${enabled ? 'enabled' : 'disabled'} - controlling sidebar visibility via MCP state`,
        );

        try {
          if (context.stores.ui?.setMCPEnabled) {
            context.stores.ui.setMCPEnabled(enabled, 'mcp-popover-toggle');
            context.logger.debug(`MCP state set to: ${enabled} via UI store`);
          } else {
            context.logger.warn('UI store setMCPEnabled method not available');
            
            if (context.stores.ui?.setSidebarVisibility) {
              context.stores.ui.setSidebarVisibility(enabled, 'mcp-popover-toggle-fallback');
              context.logger.debug(`Sidebar visibility set to: ${enabled} via UI store fallback`);
            }
          }

          const sidebarManager = (window as any).activeSidebarManager;
          if (sidebarManager) {
            if (enabled) {
              context.logger.debug('Showing sidebar via activeSidebarManager');
              sidebarManager.show().catch((error: any) => {
                context.logger.error('Error showing sidebar:', error);
              });
            } else {
              context.logger.debug('Hiding sidebar via activeSidebarManager');
              sidebarManager.hide().catch((error: any) => {
                context.logger.error('Error hiding sidebar:', error);
              });
            }
          } else {
            context.logger.warn('activeSidebarManager not available on window - will rely on UI store only');
          }

          context.logger.debug(
            `MCP toggle completed: MCP ${enabled ? 'enabled' : 'disabled'}, sidebar ${enabled ? 'shown' : 'hidden'}`,
          );
        } catch (error) {
          context.logger.error('Error in setMCPEnabled:', error);
        }

        stateManager.updateUI();
      },

      setAutoInsert: (enabled: boolean) => {
        context.logger.debug(`Setting Auto Insert ${enabled ? 'enabled' : 'disabled'}`);

        if (context.stores.ui?.updatePreferences) {
          context.stores.ui.updatePreferences({ autoSubmit: enabled });
        }

        stateManager.updateUI();
      },

      setAutoSubmit: (enabled: boolean) => {
        context.logger.debug(`Setting Auto Submit ${enabled ? 'enabled' : 'disabled'}`);

        if (context.stores.ui?.updatePreferences) {
          context.stores.ui.updatePreferences({ autoSubmit: enabled });
        }

        stateManager.updateUI();
      },

      setAutoExecute: (enabled: boolean) => {
        context.logger.debug(`Setting Auto Execute ${enabled ? 'enabled' : 'disabled'}`);
        stateManager.updateUI();
      },

      updateUI: () => {
        context.logger.debug('Updating MCP popover UI');

        const popoverContainer = document.getElementById('mcp-popover-container');
        if (popoverContainer) {
          const currentState = stateManager.getState();
          const event = new CustomEvent('mcp:update-toggle-state', {
            detail: { toggleState: currentState },
          });
          popoverContainer.dispatchEvent(event);
        }
      }
    };

    return stateManager;
  }

  public injectMCPPopoverManually(): void {
    this.context.logger.debug('Manual MCP popover injection requested');
    this.injectMCPPopoverWithRetry();
  }

  public isMCPPopoverInjected(): boolean {
    return !!document.getElementById('mcp-popover-container');
  }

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

  private emitExecutionFailed(toolName: string, error: string): void {
    this.context.eventBus.emit('tool:execution-failed', {
      toolName,
      error,
      callId: this.generateCallId(),
    });
  }

  private generateCallId(): string {
    return `doubao-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }

  private checkAndRestoreSidebar(): void {
    this.context.logger.debug('Checking sidebar state after page navigation');

    try {
      const activeSidebarManager = (window as any).activeSidebarManager;
      
      if (!activeSidebarManager) {
        this.context.logger.warn('No active sidebar manager found after navigation');
        return;
      }

      this.ensureMCPPopoverConnection();
      
    } catch (error) {
      this.context.logger.error('Error checking sidebar state after navigation:', error);
    }
  }

  private ensureMCPPopoverConnection(): void {
    this.context.logger.debug('Ensuring MCP popover connection after navigation');
    
    try {
      if (!this.isMCPPopoverInjected()) {
        this.context.logger.debug('MCP popover missing after navigation, re-injecting');
        this.injectMCPPopoverWithRetry(3);
      } else {
        this.context.logger.debug('MCP popover is still present after navigation');
      }
    } catch (error) {
      this.context.logger.error('Error ensuring MCP popover connection:', error);
    }
  }

  onPageChanged?(url: string, oldUrl?: string): void {
    this.context.logger.debug(`Doubao page changed: from ${oldUrl || 'N/A'} to ${url}`);

    this.lastUrl = url;

    const stillSupported = this.isSupported();
    if (stillSupported) {
      this.injectDoubaoButtonStyles();
      
      setTimeout(() => {
        this.setupUIIntegration();
      }, 1000);

      setTimeout(() => {
        this.checkAndRestoreSidebar();
      }, 1500);
    } else {
      this.context.logger.warn('Page no longer supported after navigation');
    }

    this.context.eventBus.emit('app:site-changed', {
      site: url,
      hostname: window.location.hostname,
    });
  }

  onHostChanged?(newHost: string, oldHost?: string): void {
    this.context.logger.debug(`Doubao host changed: from ${oldHost || 'N/A'} to ${newHost}`);

    const stillSupported = this.isSupported();
    if (!stillSupported) {
      this.context.logger.warn('Doubao adapter no longer supported on this host/page');
      this.context.eventBus.emit('adapter:deactivated', {
        pluginName: this.name,
        timestamp: Date.now(),
      });
    } else {
      this.setupUIIntegration();
    }
  }

  onToolDetected?(tools: any[]): void {
    this.context.logger.debug(`Tools detected in Doubao adapter:`, tools);

    tools.forEach(tool => {
      this.context.stores.tool?.addDetectedTool?.(tool);
    });
  }

  private getDoubaoButtonStyles(): string {
    return `
      /* MCP button styling to match Doubao's design system */
      #mcp-popover-container {
        display: inline-flex;
        align-items: center;
      }
      
      .mcp-doubao-button-base {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        position: relative;
        outline: none;
        cursor: pointer;
        white-space: nowrap;
        user-select: none;
        border-radius: 8px;
        height: auto;
        padding: 6px 12px;
        gap: 6px;
        font-size: 14px;
        font-weight: 500;
        border: 1px solid transparent;
        background: transparent;
        transition: all 0.2s ease;
        color: #1f2329;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      }
      
      .mcp-doubao-button-base:hover {
        background-color: rgba(0, 0, 0, 0.04);
        border-color: rgba(0, 0, 0, 0.06);
      }
      
      .mcp-doubao-button-base:active {
        background-color: rgba(0, 0, 0, 0.08);
      }
      
      .mcp-doubao-button-base.mcp-button-active {
        color: #1677ff;
        background-color: rgba(22, 119, 255, 0.08);
        border-color: rgba(22, 119, 255, 0.2);
      }
      
      .mcp-doubao-button-base.mcp-button-active:hover {
        background-color: rgba(22, 119, 255, 0.12);
      }
      
      .mcp-doubao-button-content {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }
      
      .mcp-doubao-button-base svg,
      .mcp-doubao-button-base .anticon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      
      .mcp-doubao-button-base img {
        width: 16px;
        height: 16px;
        border-radius: 4px;
      }
      
      .mcp-doubao-button-text {
        font-size: 14px;
        font-weight: 500;
        line-height: 1.4;
      }
      
      /* Dark mode support */
      @media (prefers-color-scheme: dark) {
        .mcp-doubao-button-base {
          color: #e5e7eb;
        }
        
        .mcp-doubao-button-base:hover {
          background-color: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.08);
        }
        
        .mcp-doubao-button-base:active {
          background-color: rgba(255, 255, 255, 0.1);
        }
        
        .mcp-doubao-button-base.mcp-button-active {
          color: #4096ff;
          background-color: rgba(64, 150, 255, 0.12);
          border-color: rgba(64, 150, 255, 0.25);
        }
        
        .mcp-doubao-button-base.mcp-button-active:hover {
          background-color: rgba(64, 150, 255, 0.16);
        }
      }
      
      /* Focus states for accessibility */
      .mcp-doubao-button-base:focus-visible {
        outline: 2px solid #1677ff;
        outline-offset: 2px;
      }
      
      /* Responsive adjustments */
      @media (max-width: 640px) {
        .mcp-doubao-button-base {
          padding: 4px 8px;
          font-size: 13px;
        }
        
        .mcp-doubao-button-base svg,
        .mcp-doubao-button-base img {
          width: 14px;
          height: 14px;
          font-size: 14px;
        }
      }
    `;
  }

  private injectDoubaoButtonStyles(): void {
    if (this.adapterStylesInjected) return;

    try {
      const styleId = 'mcp-doubao-button-styles';
      const existingStyles = document.getElementById(styleId);
      if (existingStyles) existingStyles.remove();

      const styleElement = document.createElement('style');
      styleElement.id = styleId;
      styleElement.textContent = this.getDoubaoButtonStyles();
      document.head.appendChild(styleElement);

      this.adapterStylesInjected = true;
      this.context.logger.debug('Doubao button styles injected successfully');
    } catch (error) {
      this.context.logger.error('Failed to inject Doubao button styles:', error);
    }
  }
}
