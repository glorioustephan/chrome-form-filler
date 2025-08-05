class FormRecorder {
  constructor() {
    this.isRecording = false;
    this.recordedData = [];
    this.originalValues = new Map();
    this.init();
  }

  init() {
    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'startRecording':
          this.startRecording();
          sendResponse({ success: true });
          break;
        case 'stopRecording':
          const data = this.stopRecording();
          sendResponse({ success: true, data });
          break;
        case 'fillForm':
          const result = this.fillForm(request.data);
          sendResponse(result);
          break;
        case 'getRecordingState':
          sendResponse({ isRecording: this.isRecording });
          break;
      }
      return true; // Keep message channel open for async response
    });
  }

  startRecording() {
    this.isRecording = true;
    this.recordedData = [];
    this.originalValues.clear();

    // Store original values of all form elements
    this.storeOriginalValues();

    // Add event listeners to form elements
    this.addFormListeners();

    // Show visual recording indicator
    this.showRecordingIndicator();

    // Update extension badge
    this.updateExtensionBadge('REC');

    console.log('Form recording started');
  }

  stopRecording() {
    this.isRecording = false;

    // Remove event listeners
    this.removeFormListeners();

    // Hide visual recording indicator
    this.hideRecordingIndicator();

    // Clear extension badge
    this.updateExtensionBadge('');

    // Process recorded data to remove duplicates and clean up
    const cleanedData = this.cleanRecordedData();

    console.log('Form recording stopped. Recorded data:', cleanedData);
    return cleanedData;
  }

  storeOriginalValues() {
    const formElements = this.getAllFormElements();
    formElements.forEach((element) => {
      const selector = this.generateSelector(element);
      this.originalValues.set(selector, this.getElementValue(element));
    });
  }

  addFormListeners() {
    // Add listeners for various form events
    document.addEventListener('input', this.handleFormInput.bind(this), true);
    document.addEventListener('change', this.handleFormChange.bind(this), true);
    document.addEventListener('click', this.handleFormClick.bind(this), true);
    document.addEventListener('submit', this.handleFormSubmit.bind(this), true);
  }

  removeFormListeners() {
    document.removeEventListener(
      'input',
      this.handleFormInput.bind(this),
      true,
    );
    document.removeEventListener(
      'change',
      this.handleFormChange.bind(this),
      true,
    );
    document.removeEventListener(
      'click',
      this.handleFormClick.bind(this),
      true,
    );
    document.removeEventListener(
      'submit',
      this.handleFormSubmit.bind(this),
      true,
    );
  }

  handleFormInput(event) {
    if (!this.isRecording) return;

    const element = event.target;
    if (this.isFormElement(element)) {
      this.recordElementInteraction(element, 'input');
    }
  }

  handleFormChange(event) {
    if (!this.isRecording) return;

    const element = event.target;
    if (this.isFormElement(element)) {
      this.recordElementInteraction(element, 'change');
    }
  }

  handleFormClick(event) {
    if (!this.isRecording) return;

    const element = event.target;
    if (
      this.isFormElement(element) &&
      (element.type === 'checkbox' || element.type === 'radio')
    ) {
      this.recordElementInteraction(element, 'click');
    }
  }

  handleFormSubmit(event) {
    if (!this.isRecording) return;

    const form = event.target;
    if (form.tagName.toLowerCase() === 'form') {
      // Check if any of our recorded elements belong to this form
      const hasRecordedElementsInForm = this.recordedData.some(item => {
        const element = document.querySelector(item.selector);
        return element && form.contains(element);
      });

      if (hasRecordedElementsInForm) {
        // Stop recording and auto-save the form data
        const cleanedData = this.stopRecording();
        
        if (cleanedData && cleanedData.length > 0) {
          // Generate a default name based on the form or page
          const formName = this.generateFormName(form);
          
          // Send message to popup/background to save the data
          chrome.runtime.sendMessage({
            action: 'autoSaveForm',
            name: formName,
            data: cleanedData,
            url: window.location.href
          });

          // Show notification to user
          this.showAutoSaveNotification(formName);
        }
      }
    }
  }

  recordElementInteraction(element, eventType) {
    const selector = this.generateSelector(element);
    const value = this.getElementValue(element);
    const originalValue = this.originalValues.get(selector);

    // Only record if value has changed from original
    if (value !== originalValue) {
      const existingIndex = this.recordedData.findIndex(
        (item) => item.selector === selector,
      );

      const recordData = {
        selector: selector,
        value: value,
        type: element.type || element.tagName.toLowerCase(),
        name: element.name || '',
        id: element.id || '',
        placeholder: element.placeholder || '',
        eventType: eventType,
        timestamp: Date.now(),
      };

      if (existingIndex >= 0) {
        // Update existing record
        this.recordedData[existingIndex] = recordData;
      } else {
        // Add new record
        this.recordedData.push(recordData);
      }
    }
  }

  fillForm(formData) {
    let filledCount = 0;
    let totalCount = formData.length;

    formData.forEach((item) => {
      const elements = document.querySelectorAll(item.selector);

      elements.forEach((element) => {
        if (this.setElementValue(element, item.value, item.type)) {
          filledCount++;

          // Trigger events to ensure the page reacts to the filled values
          this.triggerEvents(element);
        }
      });
    });

    return {
      success: true,
      filledCount: filledCount,
      totalCount: totalCount,
    };
  }

  setElementValue(element, value, type) {
    try {
      switch (type) {
        case 'checkbox':
          element.checked =
            value === true || value === 'true' || value === 'on';
          break;
        case 'radio':
          if (element.value === value) {
            element.checked = true;
          }
          break;
        case 'select':
        case 'select-one':
          element.value = value;
          break;
        case 'select-multiple':
          if (Array.isArray(value)) {
            Array.from(element.options).forEach((option) => {
              option.selected = value.includes(option.value);
            });
          }
          break;
        default:
          element.value = value;
          break;
      }
      return true;
    } catch (error) {
      console.error('Error setting element value:', error);
      return false;
    }
  }

  triggerEvents(element) {
    // Trigger input and change events to ensure the page reacts
    const events = ['input', 'change', 'blur'];
    events.forEach((eventType) => {
      const event = new Event(eventType, { bubbles: true, cancelable: true });
      element.dispatchEvent(event);
    });
  }

  getAllFormElements() {
    return document.querySelectorAll(
      'input:not([type="submit"]):not([type="button"]):not([type="reset"]), ' +
        'textarea, select',
    );
  }

  isFormElement(element) {
    const tagName = element.tagName.toLowerCase();
    if (tagName === 'input') {
      const type = element.type.toLowerCase();
      return !['submit', 'button', 'reset', 'image'].includes(type);
    }
    return ['textarea', 'select'].includes(tagName);
  }

  getElementValue(element) {
    const type = element.type
      ? element.type.toLowerCase()
      : element.tagName.toLowerCase();

    switch (type) {
      case 'checkbox':
        return element.checked;
      case 'radio':
        return element.checked ? element.value : null;
      case 'select-multiple':
        return Array.from(element.selectedOptions).map(
          (option) => option.value,
        );
      default:
        return element.value;
    }
  }

  generateSelector(element) {
    // Try to generate the most specific and reliable selector

    // 1. Try ID first (most reliable)
    if (element.id) {
      return `#${CSS.escape(element.id)}`;
    }

    // 2. Try name attribute
    if (element.name) {
      const tagName = element.tagName.toLowerCase();
      const selector = `${tagName}[name="${CSS.escape(element.name)}"]`;

      // If there are multiple elements with the same name, add type or index
      const similarElements = document.querySelectorAll(selector);
      if (similarElements.length === 1) {
        return selector;
      } else if (element.type) {
        const typeSelector = `${selector}[type="${element.type}"]`;
        const typedElements = document.querySelectorAll(typeSelector);
        if (typedElements.length === 1) {
          return typeSelector;
        }
      }

      // Add index if still not unique
      const index = Array.from(similarElements).indexOf(element);
      return `${selector}:nth-of-type(${index + 1})`;
    }

    // 3. Try class-based selector
    if (element.className) {
      const classes = element.className.split(' ').filter((cls) => cls.trim());
      if (classes.length > 0) {
        const classSelector = `${element.tagName.toLowerCase()}.${classes
          .map((cls) => CSS.escape(cls))
          .join('.')}`;
        const classElements = document.querySelectorAll(classSelector);
        if (classElements.length === 1) {
          return classSelector;
        }
      }
    }

    // 4. Fall back to nth-child selector
    return this.getNthChildSelector(element);
  }

  getNthChildSelector(element) {
    const path = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      const tagName = current.tagName.toLowerCase();
      const parent = current.parentElement;

      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (child) => child.tagName.toLowerCase() === tagName,
        );
        const index = siblings.indexOf(current) + 1;
        path.unshift(`${tagName}:nth-of-type(${index})`);
      } else {
        path.unshift(tagName);
      }

      current = parent;

      // Stop at form or body to keep selectors reasonable
      if (tagName === 'form' || tagName === 'body') {
        break;
      }
    }

    return path.join(' > ');
  }

  cleanRecordedData() {
    // Remove duplicates and filter out empty values
    const cleanData = [];
    const seenSelectors = new Set();

    // Sort by timestamp to get the latest value for each selector
    const sortedData = [...this.recordedData].sort(
      (a, b) => b.timestamp - a.timestamp,
    );

    sortedData.forEach((item) => {
      if (!seenSelectors.has(item.selector) && this.isValidValue(item.value)) {
        seenSelectors.add(item.selector);
        // Remove timestamp before saving
        const { timestamp, eventType, ...cleanItem } = item;
        cleanData.push(cleanItem);
      }
    });

    return cleanData.reverse(); // Return in original order
  }

  isValidValue(value) {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string' && value.trim() === '') return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  }

  showRecordingIndicator() {
    // Remove existing indicator if present
    this.hideRecordingIndicator();

    // Create recording indicator
    const indicator = document.createElement('div');
    indicator.id = 'form-filler-recording-indicator';
    indicator.innerHTML = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        background: #ef4444;
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 999999;
        display: flex;
        align-items: center;
        gap: 8px;
        animation: slideInRight 0.3s ease;
      ">
        <div style="
          width: 8px;
          height: 8px;
          background: white;
          border-radius: 50%;
          animation: pulse 2s infinite;
        "></div>
        Recording Form Interactions
      </div>
      <style>
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      </style>
    `;

    document.body.appendChild(indicator);
  }

  hideRecordingIndicator() {
    const existing = document.getElementById('form-filler-recording-indicator');
    if (existing) {
      existing.remove();
    }
  }

  updateExtensionBadge(text) {
    try {
      chrome.runtime.sendMessage({
        action: 'updateBadge',
        text: text
      });
    } catch (error) {
      // Ignore errors if popup is closed
    }
  }

  generateFormName(form) {
    // Try to get a meaningful name for the form
    if (form.name) {
      return `${form.name} Form`;
    }
    if (form.id) {
      return `${form.id} Form`;
    }
    
    // Look for form title or heading
    const heading = form.querySelector('h1, h2, h3, legend');
    if (heading && heading.textContent.trim()) {
      return heading.textContent.trim();
    }
    
    // Look for submit button text
    const submitBtn = form.querySelector('input[type="submit"], button[type="submit"], button:not([type])');
    if (submitBtn && submitBtn.textContent.trim()) {
      return `${submitBtn.textContent.trim()} Form`;
    }
    
    // Fallback to page title or domain
    const pageTitle = document.title.trim();
    if (pageTitle) {
      return `${pageTitle} Form`;
    }
    
    return `Form from ${window.location.hostname}`;
  }

  showAutoSaveNotification(formName) {
    // Remove existing notification if present
    const existingNotification = document.getElementById('form-filler-auto-save-notification');
    if (existingNotification) {
      existingNotification.remove();
    }

    // Create auto-save notification
    const notification = document.createElement('div');
    notification.id = 'form-filler-auto-save-notification';
    notification.innerHTML = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 999999;
        display: flex;
        align-items: center;
        gap: 8px;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
      ">
        <div style="
          width: 8px;
          height: 8px;
          background: white;
          border-radius: 50%;
        "></div>
        Form data auto-saved as "${formName}"
      </div>
    `;

    document.body.appendChild(notification);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.remove();
      }
    }, 4000);
  }
}

// Initialize the form recorder
new FormRecorder();
