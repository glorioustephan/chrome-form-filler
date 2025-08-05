class FormFiller {
  constructor() {
    this.isRecording = false;
    this.recordedData = [];
    this.init();
  }

  async init() {
    this.bindEvents();
    await this.loadSavedForms();
    await this.checkRecordingState();
  }

  bindEvents() {
    document
      .getElementById('recordBtn')
      .addEventListener('click', () => this.startRecording());
    document
      .getElementById('stopBtn')
      .addEventListener('click', () => this.stopRecording());
    document
      .getElementById('refreshBtn')
      .addEventListener('click', () => this.loadSavedForms());
  }

  async startRecording() {
    this.isRecording = true;
    this.recordedData = [];

    // Update UI
    this.updateRecordingUI(true);

    // Send message to content script to start recording
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    chrome.tabs.sendMessage(tab.id, { action: 'startRecording' });
  }

  async stopRecording() {
    this.isRecording = false;

    // Update UI
    this.updateRecordingUI(false);

    // Get recorded data from content script
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'stopRecording',
    });

    if (response && response.data && response.data.length > 0) {
      this.showSaveDialog(response.data);
    } else {
      this.showNotification('No form interactions recorded', 'warning');
    }
  }

  showSaveDialog(recordedData) {
    const formName = prompt('Enter a name for this form data:');
    if (formName && formName.trim()) {
      this.saveFormData(formName.trim(), recordedData);
    }
  }

  async saveFormData(name, data) {
    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};

      const formId = Date.now().toString();
      savedForms[formId] = {
        id: formId,
        name: name,
        data: data,
        url: await this.getCurrentUrl(),
        createdAt: new Date().toISOString(),
        fieldCount: data.length,
      };

      await chrome.storage.local.set({ savedForms });
      await this.loadSavedForms();
      this.showNotification(
        `Saved "${name}" with ${data.length} fields`,
        'success',
      );
    } catch (error) {
      console.error('Error saving form data:', error);
      this.showNotification('Error saving form data', 'error');
    }
  }

  async getCurrentUrl() {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    return tab.url;
  }

  async loadSavedForms() {
    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};
      this.renderFormsList(Object.values(savedForms));
    } catch (error) {
      console.error('Error loading saved forms:', error);
    }
  }

  renderFormsList(forms) {
    const formsList = document.getElementById('formsList');

    if (forms.length === 0) {
      formsList.innerHTML = `
                <div class="empty-state">
                    <svg class="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                    </svg>
                    <p>No saved forms yet</p>
                    <p class="hint">Click "Record" to save form data</p>
                </div>
            `;
      return;
    }

    formsList.innerHTML = forms
      .map((form) => this.renderFormItem(form))
      .join('');
    this.bindFormItemEvents();
  }

  renderFormItem(form) {
    const createdDate = new Date(form.createdAt).toLocaleDateString();
    const domain = this.extractDomain(form.url);

    return `
            <div class="form-item" data-form-id="${form.id}">
                <div class="form-item-header">
                    <div class="form-name" data-editable="true">${form.name}</div>
                    <div class="form-actions">
                        <button class="btn-icon edit-btn" title="Edit name">
                            <svg class="icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                            </svg>
                        </button>
                        <button class="btn-icon delete-btn" title="Delete">
                            <svg class="icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="form-meta">
                    ${form.fieldCount} fields • ${domain} • ${createdDate}
                </div>
                <div class="form-controls">
                    <button class="btn-small btn-fill fill-btn">
                        <svg class="icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        Fill Form
                    </button>
                </div>
            </div>
        `;
  }

  bindFormItemEvents() {
    // Fill form buttons
    document.querySelectorAll('.fill-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const formId = e.target.closest('.form-item').dataset.formId;
        this.fillForm(formId);
      });
    });

    // Edit buttons
    document.querySelectorAll('.edit-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const formItem = e.target.closest('.form-item');
        const formId = formItem.dataset.formId;
        this.editFormName(formId, formItem);
      });
    });

    // Delete buttons
    document.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const formId = e.target.closest('.form-item').dataset.formId;
        this.deleteForm(formId);
      });
    });
  }

  async fillForm(formId) {
    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};
      const form = savedForms[formId];

      if (!form) {
        this.showNotification('Form data not found', 'error');
        return;
      }

      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'fillForm',
        data: form.data,
      });

      if (response && response.success) {
        this.showNotification(
          `Filled ${response.filledCount} fields`,
          'success',
        );
      } else {
        this.showNotification('Some fields could not be filled', 'warning');
      }
    } catch (error) {
      console.error('Error filling form:', error);
      this.showNotification('Error filling form', 'error');
    }
  }

  editFormName(formId, formItem) {
    const nameElement = formItem.querySelector('.form-name');
    const currentName = nameElement.textContent;

    nameElement.innerHTML = `
            <input type="text" class="edit-input" value="${currentName}" />
            <div class="edit-actions">
                <button class="btn-small btn-save">Save</button>
                <button class="btn-small btn-cancel">Cancel</button>
            </div>
        `;

    const input = nameElement.querySelector('.edit-input');
    const saveBtn = nameElement.querySelector('.btn-save');
    const cancelBtn = nameElement.querySelector('.btn-cancel');

    input.focus();
    input.select();

    const save = async () => {
      const newName = input.value.trim();
      if (newName && newName !== currentName) {
        await this.updateFormName(formId, newName);
      }
      nameElement.textContent = newName || currentName;
    };

    const cancel = () => {
      nameElement.textContent = currentName;
    };

    saveBtn.addEventListener('click', save);
    cancelBtn.addEventListener('click', cancel);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
      if (e.key === 'Escape') cancel();
    });
  }

  async updateFormName(formId, newName) {
    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};

      if (savedForms[formId]) {
        savedForms[formId].name = newName;
        await chrome.storage.local.set({ savedForms });
        this.showNotification('Form name updated', 'success');
      }
    } catch (error) {
      console.error('Error updating form name:', error);
      this.showNotification('Error updating form name', 'error');
    }
  }

  async deleteForm(formId) {
    if (!confirm('Are you sure you want to delete this form data?')) {
      return;
    }

    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};

      delete savedForms[formId];
      await chrome.storage.local.set({ savedForms });
      await this.loadSavedForms();
      this.showNotification('Form data deleted', 'success');
    } catch (error) {
      console.error('Error deleting form:', error);
      this.showNotification('Error deleting form', 'error');
    }
  }

  extractDomain(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return 'Unknown';
    }
  }

  showNotification(message, type = 'info') {
    // Simple notification - could be enhanced with a proper notification system
    console.log(`${type.toUpperCase()}: ${message}`);

    // You could add a toast notification here
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: ${
              type === 'success'
                ? '#10b981'
                : type === 'error'
                ? '#ef4444'
                : '#3b82f6'
            };
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 14px;
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;

    document.body.appendChild(notification);
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  async checkRecordingState() {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'getRecordingState',
      });

      if (response && response.isRecording) {
        this.isRecording = true;
        this.updateRecordingUI(true);
        this.showNotification(
          'Recording is active! Click Stop when finished.',
          'info',
        );
      }
    } catch (error) {
      // Content script might not be loaded yet, ignore
    }
  }

  updateRecordingUI(isRecording) {
    if (isRecording) {
      document.getElementById('recordBtn').style.display = 'none';
      document.getElementById('stopBtn').style.display = 'flex';
      document.getElementById('recordingStatus').style.display = 'block';
    } else {
      document.getElementById('recordBtn').style.display = 'flex';
      document.getElementById('stopBtn').style.display = 'none';
      document.getElementById('recordingStatus').style.display = 'none';
    }
  }
}

// Initialize the form filler when the popup loads
document.addEventListener('DOMContentLoaded', () => {
  new FormFiller();
});
